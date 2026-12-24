import * as THREE from 'three';
import { S } from '../../../data/pirates.js';
import { forge, met, tone, prof, steel, wraps } from '../../forgeKit.js';
import { O, starlight, sunlight, heated, rivet, enamel, cog, dial, star, pipe, plate, constellation, noise, wrapT } from '../orreryKit.js';

/**
 * The guards of the Starfall Orrery, on the swordsman's rig (src/entities/pirates.js), in its units: 43 to the hip, 22
 * more to the shoulder, +z ahead. Built by src/entities/giantModel.js and moved by src/entities/pirateAI.js.
 *
 * Brass Sentinel      an empty suit that goes by clockwork: one blue glass in a brass dome, an elven crest over it, a
 *                     cog for each shoulder, a key in its back and a broad curved blade.
 * Lost Star-Reader    a robe and a hood with a night sky where the face was, charts hung round the neck, a moon on a
 *                     staff and the astrolabe the stars are thrown from.
 * The Winder          a dwarf-built boiler on sprung legs, fire behind a barred door, the mainspring in a drum on its
 *                     back, a beard of brass wire and the hammer the great springs are wound with.
 */

/* ------------------------------ what both halls' guards are put together with ------------------------------ */

/** Forged in the rig's own units: x across, y up, z ahead, from the joint it hangs on. */
export const made = (f) => f.done({ size: S / f.K });
/** A weapon is forged lying down, its point along z and its edge to x: in the fist it points ahead, edge down. */
export const armed = (f) => f.done({ turn: true, size: S / f.K });
/**
 * Turned round an upright line, `flat` as deep as it is wide: r(y, a) across, and the line may lean (`cz` of y).
 * paint(y, a, q, x, z): `a` is 0 ahead, and to either side of it up to ±π behind; `q` 0 at the line to 1 at the skin.
 */
export function turned(f, y0, y1, r, paint, { cx = 0, cz = 0, flat = 1, wide = null } = {}) {
  const R = typeof r === 'function' ? r : () => r;
  const Z = typeof cz === 'function' ? cz : () => cz;
  const col = typeof paint === 'function' ? paint : () => paint;
  let [m, z0, z1] = [wide || 0, 1e9, -1e9];
  for (let i = 0; i <= 24; i++) {
    const y = y0 + ((y1 - y0) * i) / 24;
    if (!wide) for (let a = 0; a < 8; a++) m = Math.max(m, R(y, (a * Math.PI) / 4));
    z0 = Math.min(z0, Z(y));
    z1 = Math.max(z1, Z(y));
  }
  m += 0.5;
  f.fill(cx - m, y0, z0 - m * flat, cx + m, y1, z1 + m * flat, (x, y, z) => {
    if (y < y0 || y > y1) return null;
    const [u, w] = [x - cx, (z - Z(y)) / flat];
    const a = Math.atan2(u, w), d = Math.sqrt(u * u + w * w), rr = R(y, a);
    return d <= rr ? col(y, a, d / rr, x, z) : null;
  });
}
/** Hangs a piece on a joint, in a group of its own, turned if `rot` says so. */
export function hang(parent, piece, key, make, at = [0, 0, 0], rot = null) {
  const g = new THREE.Group();
  g.position.set(at[0] * S, at[1] * S, at[2] * S);
  if (rot) g.rotation.set(...rot);
  g.add(piece(key, make));
  parent.add(g);
  return g;
}
/** Takes the sailor off the rig and sets its shoulders and hips where this body has them. */
export function bare(parts, { shoulder = 15, hips = 5.3 } = {}) {
  const strip = (group, ...keep) => {
    for (const c of [...group.children]) if (!keep.includes(c)) group.remove(c);
  };
  strip(parts.body, parts.head, parts.armL, parts.armR);
  strip(parts.head, parts.hat, parts.knot);
  for (const g of [parts.hat, parts.knot, parts.clothL, parts.clothR, parts.sword, parts.kneeL, parts.kneeR]) g.clear();
  for (const [k, s] of [[-1, 'L'], [1, 'R']]) {
    strip(parts[`arm${s}`], parts[`elbow${s}`]);
    strip(parts[`elbow${s}`], parts[`hand${s}`]);
    strip(parts[`leg${s}`], parts[`knee${s}`]);
    parts[`arm${s}`].position.x = k * shoulder * S;
    parts[`leg${s}`].position.x = k * hips * S;
  }
}
export const SIDES = [[-1, 'L'], [1, 'R']];

/* ------------------------------ the Brass Sentinel ------------------------------ */

const K = 1.2;
/** A leaf of metal and enamel in the plane across x: from (x, y, z) along `a` (0 ahead, a quarter turn up), `w` to each side at its broadest, bowed by `bend`. */
export function leaf(f, [x, y, z], a, len, w, { thick = 0.8, bend = 0, col = O.night, rib = met(O.silverMid), rim = met(O.silverHi), shape = prof([0, 0.5], [0.42, 1], [0.78, 0.62], [1, 0.06]) } = {}) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const m = len + w + Math.abs(bend);
  f.fill(x - thick, y - m, z - m, x + thick, y + m, z + m, (px, py, pz) => {
    const [dy, dz] = [py - y, pz - z];
    const t = (dz * c + dy * s) / len;
    if (t < 0 || t > 1) return null;
    const v = dy * c - dz * s - bend * t * t;
    const e = shape(t) * w - Math.abs(v);
    if (e < 0 || Math.abs(px - x) > thick * (0.55 + Math.min(1, e) * 0.45)) return null;
    return e < 0.85 ? rim : Math.abs(v) < 0.42 && t < 0.8 ? rib : col;
  });
}

function sentinelBody() {
  const f = forge({ K, x: 18, y: [-3, 31], z: [-15, 16] });
  // The waist is nothing but a shaft and its wheels: there is nobody in there.
  turned(f, -3, 11, 2.2, (y) => met(wrapT(y, 3) < 1 ? O.brassHi : O.brassDim));
  cog(f, 0, 1, 0, 6.6, { to: [0, 1, 0], thick: 1, teeth: 12, spokes: 0 });
  cog(f, 0, 4.8, 0, 4.4, { to: [0, 1, 0], thick: 1, teeth: 8, spokes: 0, col: [O.copperLo, O.copper, O.copperHi] });
  for (const k of [-1, 1]) f.tube([[k * 6, -2.4, -1], [k * 7.4, 10, -1]], 1, (t) => met(t > 0.42 && t < 0.58 ? O.brassHi : O.steelMid));
  // The cuirass: a deep bell, enamel in a frame of brass.
  const R = prof([7.6, 8.8], [9.4, 10.6], [15, 13], [20, 13.2], [24, 10.6], [26, 7.6]);
  turned(f, 7.6, 25.6, R, (y, a) => enamel(a * 12, y, 3, 0.2), { flat: 0.82 });
  turned(f, 7.6, 25.8, (y) => R(y) + 0.95, (y, a) => {
    const w = Math.abs(a);
    const side = 1.24 - Math.max(0, y - 18) * 0.05;
    if (y < 8.8 || y > 24.6) return met(O.brassHi);
    if (y < 10.4) return met(O.brass);
    if (y > 22.2) return met(y < 23.1 ? O.brassHi : O.brass);
    if (w > 2.05) return null;
    if (w > side) return w < side + 0.12 || w > 1.94 ? met(O.brassHi) : met(wrapT(y, 3.4) < 0.9 ? O.brassLo : O.brass);
    return null;
  }, { flat: 0.82 });
  // The hour on its breast.
  dial(f, 0, 16.2, 10.9, 5.8, { to: [0, 0, 1], thick: 1.5, h: 0.9, m: 0.2 });
  // The collar the dome is seated in.
  turned(f, 24.6, 28.6, (y) => (y > 27.6 ? 8.9 : y > 26 ? 7.8 : 8.8), (y) => met(y > 27.6 ? O.brassHi : y > 26 ? O.brassDim : O.brass), { flat: 0.94 });
  for (const k of [-1, 1]) {
    f.orb(k * 12.6, 21.6, 0, 4.4, 4.2, 4.8, (dx, dy, dz) => met(Math.abs(dz) < 0.16 ? O.brassHi : O.brass));
    pipe(f, [[k * 4, 10, -9.6], [k * 6.2, 15, -12], [k * 6.6, 21, -10.6], [k * 5.6, 25, -7]], 1.3, { every: 7, col: [O.copperLo, O.copper, O.copperHi] });
  }
  // Where the key goes in.
  f.fill(-4, 11.8, -13.6, 4, 19.8, -8, (x, y) => { const d = Math.hypot(x, y - 15.8); return d > 4 ? null : met(d > 3 ? O.brassHi : d > 1.6 ? O.brassDim : O.soot); });
  return made(f);
}
function sentinelHips() {
  const f = forge({ K, x: 14, y: [-13, 3], z: [-13, 13] });
  turned(f, -9.6, -1.2, prof([-9.6, 11.4], [-4, 9.8], [-1.2, 7.8]), (y, a, q) => {
    if (q < 0.76) return y > -3 ? met(O.brassLo) : 0;
    const v = wrapT(y + 9.6, 4.2) / 4.2;
    return met(v > 0.8 ? O.brassHi : v < 0.16 ? O.brassLo : O.brass);
  }, { flat: 0.86 });
  return made(f);
}
/** A petal of the skirt: a leaf of enamel in a brass rim, hung by its broad end. */
function petal(f, x, y, z, w, len, { side = 0, seed = 1 } = {}) {
  const wide = prof([0, w * 0.74], [0.36, w], [0.7, w * 0.72], [1, 0.3]);
  const [half, out] = [w + 1, 1.5];
  f.fill(side ? x - out : x - half, y - len, side ? z - half : z - out, side ? x + out : x + half, y, side ? z + half : z + out, (px, py, pz) => {
    const t = (y - py) / len;
    if (t < 0 || t > 1) return null;
    const u = side ? pz - z : px - x, d = side ? (px - x) * side : (pz - z) * Math.sign(z);
    const e = wide(t) - Math.abs(u);
    // It curls out toward its point.
    const lift = t * t * 1.1 - (u / w) ** 2 * 0.7;
    if (e < 0 || Math.abs(d - lift) > 0.62) return null;
    return e < 0.95 ? met(O.brassHi) : Math.abs(u) < 0.42 && t < 0.86 ? met(O.brass) : enamel(u + seed * 9, py, seed, 0.14);
  });
}
const sentinelSkirt = (k) => {
  const f = forge({ K, x: [Math.min(0, k * 17), Math.max(0, k * 17)], y: [-26, 0], z: [-15, 15] });
  petal(f, k * 5.6, -5, 9.6, 4.4, 18, { seed: 1 });
  petal(f, k * 5.6, -5, -9.6, 4.4, 17, { seed: 2 });
  petal(f, k * 11.6, -5, 0, 4.6, 15, { side: k, seed: 3 });
  return made(f);
};

function sentinelHead() {
  const f = forge({ K, x: 13, y: [-2, 33], z: [-19, 13] });
  const R = prof([-1.4, 6.6], [0.6, 8], [6, 8.5], [10, 7.2], [13, 4], [14.4, 1.2]);
  turned(f, -1.4, 14.4, R, (y, a, q, x, z) => {
    if (y < 0.4) return met(O.brassHi);
    return met(wrapT(a / (Math.PI / 4) + 0.5, 1) < 0.16 ? O.brassHi : O.brass);
  });
  // The brow, a band of enamel, and the one round glass.
  turned(f, 9.2, 11.2, (y) => R(y) + 0.75, (y) => (Math.abs(y - 10.2) > 0.6 ? met(O.brassHi) : O.night));
  f.fill(-5.6, -0.4, 5, 5.6, 11, 11.6, (x, y, z) => {
    const d = Math.hypot(x, y - 5.3);
    if (d > 5.4) return null;
    if (d > 3.9) return z > 10.6 - (d > 4.8 ? 1 : 0) ? null : met(d > 4.8 ? O.brassMid : O.brassHi);
    return z > 9.6 + Math.sqrt(1 - (d / 4) ** 2) * 1.7 ? null : starlight(1 - d / 4.6);
  });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; rivet(f, Math.cos(a) * 4.6, 5.3 + Math.sin(a) * 4.6, 10.4, 0.75, O.brassWhite, O.brassHi); }
  // Ears: a small wheel on each side, and an elven wing over it.
  for (const k of [-1, 1]) {
    cog(f, k * 8.6, 5, -0.4, 3.6, { to: [k, 0, 0], thick: 1, teeth: 9, spokes: 0 });
    leaf(f, [k * 9.4, 4.6, -1.4], 2.5, 9, 2.2, { col: met(O.silver), bend: -1 });
    leaf(f, [k * 9.4, 6, -0.6], 2.16, 12.5, 2.5, { col: met(O.silver), bend: -1.6 });
  }
  // The crest: leaves of enamel fanned from the nape to the brow.
  for (const [z, y, a, len] of [[-7.4, 7.6, 2.72, 12.5], [-5.4, 10.4, 2.36, 16.5], [-2.8, 12.4, 2.02, 19], [0.4, 13, 1.7, 18.5], [3.6, 11.6, 1.4, 14]]) leaf(f, [0, y - 1.4, z], a, len, 3.7, { thick: 1, bend: -1.4 });
  star(f, 0, 13.2, 8.2, 3.4, { to: [0, 0, 1], thick: 1.2, metal: true, cols: [O.silver, O.silverMid, O.silverHi] });
  return made(f);
}

const rods = (f, len, r = 2) => {
  turned(f, -len, 0, r, (y) => met(wrapT(y, 4.4) < 1 ? O.brassHi : O.brassDim));
  for (const k of [-1, 1]) f.tube([[k * (r + 0.7), -1.5, -0.8], [k * (r + 0.7), -len + 1, -0.8]], 0.85, (t) => met(t < 0.55 ? O.steelHi : O.steelMid));
};
function sentinelUpperArm(k) {
  const f = forge({ K, x: 7, y: [-15, 6], z: [-6, 6] });
  rods(f, 13, 1.9);
  f.orb(0, 0, 0, 4.3, 4.3, 4.3, (dx, dy) => met(Math.abs(dy) < 0.15 ? O.brassHi : O.brass));
  // A half sleeve over the top of it.
  turned(f, -7.6, -2.4, (y) => 4.4 + (y < -6.4 ? 0.6 : 0), (y, a) => (a * k > -0.5 && a * k < 2.9 ? (y < -6.4 || y > -3.2 ? met(O.brassHi) : O.night) : null));
  return made(f);
}
/** The wheel that turns each shoulder. */
function shoulderWheel() {
  const f = forge({ K, x: 4, y: [-13, 13], z: [-13, 13] });
  cog(f, 0, 0, 0, 11.4, { to: [1, 0, 0], thick: 1.5, teeth: 13, spokes: 6, hub: 0.34 });
  f.orb(1.2, 0, 0, 2.2, 3.6, 3.6, (dx, dy, dz, x, y, z) => (Math.hypot(dy, dz) > 0.75 ? met(O.brassHi) : Math.hypot(dy, dz) < 0.36 ? met(O.silverHi) : O.night));
  return made(f);
}
function sentinelForearm(k, fist) {
  const f = forge({ K, x: 8, y: [-19, 5], z: [-7, 8] });
  f.orb(0, 0, 0, 3.4, 3.4, 3.4, () => met(O.brassDim));
  cog(f, k * 3.1, 0, 0, 4.2, { to: [k, 0, 0], thick: 0.9, teeth: 9, spokes: 0 });
  turned(f, -11.4, -1.6, prof([-11.4, 5.4], [-9.8, 4.7], [-5, 4.1], [-1.6, 3.2]), (y, a) => {
    if (y < -10.2 || y > -2.6) return met(O.brassHi);
    return Math.abs(Math.abs(a) - 1.5) < 0.24 ? met(O.brass) : enamel(a * 4.4, y, 7 + k, 0.14);
  });
  if (fist) {
    // Closed on a hilt that runs from back to front.
    f.block(0, -14, 0.3, 3.5, 3.3, 4.1, (x, y, z, e) => {
      const n = wrapT(z + 4.1, 2.05) / 2.05;
      return n < 0.2 ? met(O.brassLo) : y > -12.2 || Math.abs(x) > 2.9 ? met(O.brassHi) : met(O.brassMid);
    }, 1.2);
    f.block(-k * 2, -11.6, 1.6, 1.5, 1.2, 2.8, () => met(O.brass), 0.8);
  } else {
    f.block(0, -13.4, 0, 3.1, 2.5, 2.1, () => met(O.brassMid), 1);
    for (const [z, len] of [[-1.7, 4.4], [0, 5], [1.7, 4.6]]) f.tube([[0, -15, z], [-k * 0.4, -17, z + 0.4], [-k * 1.6, -15 - len * 0.7, z + 0.9]], [1.15, 0.8], (t) => met(wrapT(t * 3, 1) < 0.3 ? O.brassLo : O.brassMid));
    f.tube([[-k * 2.4, -12.4, 1.6], [-k * 3, -14.6, 3], [-k * 2.6, -16.2, 3.4]], [1.2, 0.8], () => met(O.brass));
  }
  return made(f);
}
function sentinelThigh(k) {
  const f = forge({ K, x: 7.5, y: [-24, 4], z: [-7, 8] });
  rods(f, 21, 2.4);
  f.orb(0, -0.6, 0, 4, 3.6, 4, () => met(O.brassDim));
  turned(f, -18.4, -7.4, prof([-18.4, 4.5], [-12, 5.2], [-7.4, 5]), (y, a) => (Math.abs(a - k * 0.35) > 1.5 ? null : y < -17.2 || y > -8.6 || Math.abs(Math.abs(a - k * 0.35) - 1.4) < 0.14 ? met(O.brassHi) : enamel(a * 5, y, 8 + k, 0.12)), { cz: 0.4 });
  return made(f);
}
function sentinelShin(k) {
  const f = forge({ K, x: 8, y: [-22.6, 5.4], z: [-8, 13] });
  f.orb(0, 0, 0.4, 3.9, 3.9, 4.2, () => met(O.brassDim));
  // The knee, a little shield with a wheel at its side.
  f.orb(0, 0.4, 3.8, 3.3, 4.6, 2.1, (dx, dy, dz) => met(Math.hypot(dx, dy) > 0.74 ? O.brassHi : O.brassMid));
  cog(f, k * 4, 0, 0.2, 3.9, { to: [k, 0, 0], thick: 0.9, teeth: 9, spokes: 0 });
  turned(f, -18.6, -3, prof([-18.6, 5.2], [-15, 4.3], [-8, 5.2], [-3, 3.9]), (y, a) => {
    if (y < -17.4 || y > -4.2) return met(O.brassHi);
    const w = Math.abs(a);
    return w < 0.16 || Math.abs(w - 1.25) < 0.15 ? met(O.brassHi) : w > 1.25 ? met(wrapT(y, 3.4) < 0.9 ? O.brassLo : O.brass) : enamel(a * 5, y, 10 + k, 0.12);
  }, { cz: -0.2 });
  // The shoe, long in the toe.
  const len = (z) => (z > 4 ? 3.9 * Math.sqrt(Math.max(0, 1 - ((z - 4) / 8.4) ** 1.7)) : 3.9);
  f.fill(-4.4, -22, -5.4, 4.4, -15.6, 12.4, (x, y, z) => {
    const h = z < 1 ? -16.4 : -17.2 - (z - 1) * 0.36;
    const w = len(z) * (y < -21 ? 1.08 : 1 - Math.max(0, (y + 19.4) / 3.4) ** 2 * 0.45);
    if (Math.abs(x) > w || y > h || z < -4.8 + Math.max(0, (Math.abs(x) - 2.4)) * 0.9) return null;
    return y < -21 ? met(O.brassLo) : met(wrapT(z + 1, 2.9) < 0.8 && z > 0 ? O.brassHi : O.brass);
  });
  return made(f);
}
/** The key in its back, turning. */
function windingKey(r = 6.6) {
  const f = forge({ K, x: r * 2.3, y: [-r - 1.5, r + 1.5], z: [-14, 1] });
  f.tube([[0, 0, 0.6], [0, 0, -10]], 1.5, (t) => met(wrapT(t * 5, 1) < 0.3 ? O.brassHi : O.brass));
  for (const k of [-1, 1]) f.fill(k < 0 ? -r * 2.2 : 0, -r, -11.6, k < 0 ? 0 : r * 2.2, r, -8.8, (x, y, z) => {
    const d = Math.hypot((x - k * r * 0.98) / 1.08, y);
    if (d > r || d < r * 0.5) return null;
    return met(d > r - 0.9 || d < r * 0.5 + 0.7 ? O.brassHi : Math.abs(z + 10.2) > 0.9 ? O.brass : O.brassMid);
  });
  f.orb(0, 0, -10.2, 2.4, 2.4, 2.2, (dx, dy, dz) => met(dz < -0.4 ? O.silverHi : O.brassHi));
  return made(f);
}
/** Its blade: broad, curved, enamel down the back of it and a wheel for a guard. */
function sentinelBlade() {
  const f = forge({ K: 1.5, x: [-9, 11], y: 5, z: [-13, 54] });
  f.lathe(-9, 3, 1.35, wraps.wind(O.hide, O.hideLo, 2.6));
  cog(f, 0, 0, -10, 2.9, { to: [0, 0, 1], thick: 1.4, teeth: 7, spokes: 0 });
  f.blade({ path: [[0, 4], [1, 18], [0.8, 34], [-4.6, 52]], l: prof([0, 2.6], [0.6, 3], [0.86, 2.6], [1, 0]), r: prof([0, 3], [0.3, 3.8], [0.72, 6.2], [0.9, 4], [1, 0]), h: prof([0, 1.5], [0.8, 1.2], [1, 0.6]), bevel: 2.4 },
    steel({ lo: O.steel, base: O.steelMid, hi: O.steelHi, edge: 0xf4f8ff }, { bevel: 1.7, ridge: false, coat: (p) => {
      if (p.t < 0.05 || p.t > 0.86 || p.s > 1) return null;
      return p.s > 0.2 || p.d < 0.7 ? met(O.brassHi) : enamel(p.a, p.s + 40, 4, 0.5);
    } }));
  cog(f, 0, 0, 4, 5.2, { to: [0, 0, 1], thick: 1.1, teeth: 10, spokes: 0, hub: 0.4 });
  star(f, 0.6, 0, 11.4, 2.6, { to: [0, 1, 0], thick: 2.2, metal: true });
  return armed(f);
}

export function sentinelExtras(parts, piece) {
  bare(parts, { shoulder: 16.4, hips: 5.8 });
  // It carries the blade low and level, and brings it back to the same place every time.
  parts.guard = { rx: 0.12, rz: 0.16, re: -0.62, rb: 0.02, lx: 0.02, lz: 0.14, le: -0.3 };
  parts.reach = [[53, 0], [40, 6]];
  parts.body.add(piece('body', sentinelBody));
  hang(parts.hip, piece, 'hips', sentinelHips);
  parts.head.add(piece('head', sentinelHead));
  parts.key = hang(parts.body, piece, 'key', windingKey, [0, 15.8, -12.4]);
  parts.wheels = [];
  for (const [k, s] of SIDES) {
    parts[`arm${s}`].add(piece(`upper${s}`, () => sentinelUpperArm(k)));
    const w = hang(parts[`arm${s}`], piece, 'wheel', shoulderWheel, [k * 4.6, 1, 0], [0, k > 0 ? 0 : Math.PI, k * 0.26]);
    parts.wheels.push(w);
    parts[`elbow${s}`].add(piece(`fore${s}`, () => sentinelForearm(k, k > 0)));
    parts[`leg${s}`].add(piece(`thigh${s}`, () => sentinelThigh(k)));
    parts[`knee${s}`].add(piece(`shin${s}`, () => sentinelShin(k)));
    parts[`cloth${s}`].add(piece(`skirt${s}`, () => sentinelSkirt(k)));
  }
  parts.sword.add(piece('blade', sentinelBlade));
}

/* ------------------------------ the Lost Star-Reader ------------------------------ */

const VOID = 0x080b20;
/** Midnight cloth: `u` across its folds (-1 in the hollow of one to 1 on its crest), `k` brighter or darker. */
const night = (u, k = 1) => tone(u > 0.5 ? O.nightMid : u < -0.45 ? O.nightLo : O.night, k);
/** Folds round a robe: `n` of them, wandering a little as they fall. */
const foldAt = (n, wander = 0.5) => (y, a) => Math.cos(a * n + Math.sin(y * 0.11 + a) * wander);

/** The skirt of the robe, from the waist to the floor and a little along it behind. Its hem goes out into stars. */
function readerGown() {
  const f = forge({ K, x: 15, y: [-43.4, 3], z: [-20, 14] });
  const fold = foldAt(9);
  const R = prof([-43, 11.6], [-34, 9.4], [-16, 7.8], [-4, 6.6], [2, 5.6]);
  const r = (y, a) => {
    const t = Math.min(1, Math.max(0, -y / 43));
    const back = Math.max(0, (Math.abs(a) - 1.7) / 1.44);
    return R(y) * (1 + (0.03 + 0.07 * t) * fold(y, a)) + back * back * t ** 4 * 6.4;
  };
  const hem = (a) => -42.8 + Math.max(0, Math.sin(a * 6 + 1)) * 1.4;
  turned(f, -43, 2, r, (y, a, q) => {
    if (y < hem(a)) return null;
    if (q < 0.72 && y < -30) return 0;
    const t = -y / 43, u = fold(y, a), w = Math.abs(a) * R(y);
    if (t > 0.8) {
      const lit1 = noise(a * 9, y, 0, 1.7, 41) > 0.93 && u > -0.3;
      return lit1 ? starlight(noise(a * 9, y, 1, 1.7, 42)) : t > 0.9 ? VOID : O.nightLo;
    }
    if (Math.abs(t - 0.78) < 0.022) return met(O.silverMid);
    // The panel down the front of it.
    if (w < 3.4) return w > 2.5 ? met(O.silverMid) : tone(O.nightHi, y < -20 ? 0.8 : 0.9);
    return night(u);
  }, { flat: 0.86, wide: 19 });
  return made(f);
}
function readerBody() {
  const f = forge({ K, x: 13, y: [-3, 28], z: [-12, 12] });
  const fold = foldAt(10, 0.3);
  turned(f, -3, 24, prof([-3, 6.4], [1, 5.6], [10, 7], [19, 8.6], [22, 7.4], [24, 4.4]), (y, a) => {
    const w = Math.abs(a);
    if (y > -1.4 && y < 2) return y > 1.1 || y < -0.6 ? met(O.brassHi) : met(O.brass);
    // Crossed over on the breast, silver at the edge of it.
    const cross = (y - 3) * 0.052;
    if (y > 2 && a > -cross && a < -cross + 0.2) return met(O.silverHi);
    return night(fold(y, a) * (w < 0.8 ? 0.4 : 1), a < -cross && w < 1.2 ? 1.16 : 1);
  }, { flat: 0.76 });
  // The buckle: a little sun on the belt.
  star(f, 0, 0.4, 5, 3.4, { to: [0, 0, 1], points: 8, thick: 1.2, metal: true, cols: [O.brass, O.brassMid, O.brassHi] });
  // The cape over its shoulders, cut in long points.
  const hem = (a) => 11.4 + Math.abs(Math.sin(a * 2.5)) * 4.4;
  const C = prof([10, 13.4], [15, 13], [20, 11.2], [23.4, 7.6], [26, 5.4]);
  const cape = foldAt(10, 0.2);
  turned(f, 10, 26, (y, a) => C(y) * (1 + 0.035 * cape(y, a)), (y, a, q) => {
    const e = y - hem(a);
    if (e < 0 || (q < 0.84 && y < 22.6)) return null;
    if (e < 1.1) return met(O.silverHi);
    if (e < 2 || y > 24.8) return O.nightLo;
    return tone(cape(y, a) > 0.45 ? O.nightHi : cape(y, a) < -0.5 ? O.night : O.nightMid, 0.98);
  }, { flat: 0.82 });
  return made(f);
}
/** Paper strips of the sky, worn as a stole: each hangs from the collar down the front, and curls at its foot. */
function readerChart(k) {
  const f = forge({ K, x: 5, y: [-41, 3], z: [-4, 7] });
  const Z = (y) => (y > -9 ? 0 : (-9 - y) * -0.07);
  f.fill(-3, -36, -4, 3, 1, 6, (x, y, z) => {
    const zz = Z(y);
    if (Math.abs(z - zz) > 0.62 || Math.abs(x) > 2.7) return null;
    if (Math.abs(x) > 2) return O.creamLo;
    const c = Math.floor((-y + (k > 0 ? 3 : 0)) / 8.4), v = wrapT(-y + (k > 0 ? 3 : 0), 8.4);
    // One figure after another: a few stars and the line between them.
    const P = [[-1, 1.6], [1, 3.2], [-0.4, 5], [1.1, 6.8]].map(([px, py], i) => [px * (((c + i) & 1) ? 1 : -1), py]);
    for (const [px, py] of P) if (Math.abs(x - px) < 0.5 && Math.abs(v - py) < 0.5) return met(O.brass);
    return v < 0.8 ? met(O.brassHi) : noise(x, y, c, 6, 44) > 0.7 ? O.creamHi : O.cream;
  });
  f.fill(-3.4, -39.4, -3, 3.4, -35, 6.4, (x, y, z) => { const d = Math.hypot(y + 37.2, z - Z(-37) - 0.6); return d > 2 ? null : Math.abs(x) > 2.8 ? met(O.brassHi) : d < 0.8 ? O.creamLo : O.cream; });
  return made(f);
}
/** The rolled charts on its back, and the strap that holds them. */
function readerScrolls() {
  const f = forge({ K, x: 9, y: [-13, 17], z: [-5, 5] });
  for (const [x, z, len, lean] of [[-4.4, 0, 21, -0.17], [0, -1.4, 26, 0.02], [4.2, 0, 22, 0.2]]) {
    const at = (t) => [x + lean * len * (t - 0.3), -10 + len * t, z];
    f.tube([at(0), at(1)], 2.1, (t, q) => (t > 0.93 || t < 0.07 ? met(O.brassHi) : t > 0.86 || (t > 0.4 && t < 0.46) ? met(O.brassDim) : q < 0.6 ? O.creamLo : t > 0.62 ? O.creamHi : O.cream));
  }
  f.fill(-8, -3, -3.6, 8, 0.6, 3, (x, y, z) => (Math.abs(x) + Math.abs(z) * 0.5 > 7.4 ? null : y > -0.2 || y < -2.2 ? met(O.brassHi) : O.hide));
  return made(f);
}
function readerHood() {
  const f = forge({ K, x: 10, y: [-5, 29], z: [-22, 12] });
  const fold = foldAt(8, 0.4);
  // A tall hood drawn to a point that nods back. There is no face in it: only what it used to look at.
  const Z = (y) => Math.max(0, (y - 5) / 21) ** 1.7 * -12;
  const R = prof([-4.6, 9], [-1, 8.2], [5, 8.4], [11, 7], [17, 4.4], [23, 2.2], [27, 0.9]);
  const mouth = (x, y) => { const v = (y - 5.4) / 8; return Math.abs(v) >= 1 ? -1 : 5.4 * Math.sqrt(1 - Math.max(0, v) ** 1.5 - Math.max(0, -v) ** 4) - Math.abs(x); };
  turned(f, -4.6, 27, (y, a) => R(y) * (1 + 0.03 * fold(y, a) * Math.min(1, Math.abs(a))), (y, a, q, x, z) => {
    const e = z > Z(y) + 1 ? mouth(x, y) : -1;
    if (e > 1.15) return z > 3.4 ? 0 : VOID;
    if (e > 0) return met(O.silverHi);
    if (y < -3.6) return met(O.silverMid);
    return tone(fold(y, a) > 0.5 ? O.nightHi : fold(y, a) < -0.55 ? O.night : O.nightMid, y > 20 ? 0.9 : 1);
  }, { cz: Z, flat: 0.98 });
  // Two of the stars are where eyes were.
  for (const k of [-1, 1]) star(f, k * 2.1, 6.2, 3.9, 2, { to: [0, 0, 1], thick: 0.9, waist: 0.42 });
  for (const [x, y, h] of [[0.2, 10.4, 0.4], [-2.7, 9.6, 0.2], [2.9, 2.2, 0.5], [-1.2, 1.2, 0.3], [-3.3, 3.4, 0.2], [0.8, 3.4, 0.2], [2.6, 9, 0.2]]) f.orb(x, y, 3.6, 0.5, 0.5, 0.5, () => starlight(h));
  // The figures sewn on it in silver, a light at each star.
  for (const k of [-1, 1]) {
    const on = (y, a) => { const r = R(y) + 0.35; return [Math.sin(a) * r, y, Z(y) + Math.cos(a) * r * 0.98]; };
    const P = [on(1.4, k * 1.5), on(6, k * 1.86), on(9.4, k * 1.44), on(14.4, k * 1.7), on(8.2, k * 2.4), on(2.6, k * 2.6)];
    constellation(f, P, [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5]], { r: 0.95, w: 0.5, thread: O.silverHi });
  }
  return made(f);
}
/** The arm in its narrow sleeve. */
function readerUpper() {
  const f = forge({ K, x: 5, y: [-15, 4], z: [-5, 5] });
  const fold = foldAt(5, 1);
  turned(f, -14.4, 2.4, prof([-14.4, 3.5], [-6, 3.7], [0, 4], [2.4, 2.4]), (y, a) => night(fold(y, a)));
  return made(f);
}
const PALE = [0x7f93bf, 0xa9bbdd, 0xcfdcf2];
/** A long thin hand of the household, as pale as the moon by day. `closed` round a staff that runs from back to front. */
function longHand(f, k, closed, y = -13.4) {
  if (closed) {
    f.block(0, y - 0.2, 0.2, 2.5, 2.4, 3.5, (x, yy, z) => (wrapT(z + 3.5, 1.75) < 0.5 ? PALE[0] : yy > y ? PALE[2] : PALE[1]), 1);
    f.block(-k * 1.6, y + 2, 1.3, 1, 1.1, 2.2, () => PALE[2], 0.6);
    return;
  }
  f.block(0, y + 0.8, 0, 2.3, 2.6, 1.5, () => PALE[1], 0.9);
  for (const [z, len, lean] of [[-1.7, 6, -0.8], [-0.5, 7, -0.2], [0.8, 6.8, 0.5]]) f.tube([[-k * 0.2, y - 1, z], [k * 0.7, y - 1 - len * 0.55, z + lean], [-k * 0.6, y - 1 - len, z + lean * 1.4]], [0.95, 0.55], (t) => PALE[t > 0.7 ? 2 : t > 0.42 && t < 0.52 ? 0 : 1]);
  f.tube([[-k * 1.4, y + 1.4, 1], [-k * 2.4, y - 1, 2.6], [-k * 2, y - 3.4, 3.4]], [1, 0.6], (t) => PALE[t > 0.7 ? 2 : 1]);
}
function readerForearm(k, closed) {
  const f = forge({ K, x: 6, y: [-23, 4], z: [-6, 7] });
  const fold = foldAt(5, 1);
  turned(f, -11.4, 2.6, prof([-11.4, 2], [-8, 2.4], [0, 3.6], [2.6, 2.6]), (y, a) => (y < -10.2 ? met(O.brassHi) : y < -7 ? O.nightLo : night(fold(y, a))));
  longHand(f, k, closed);
  return made(f);
}
/** The long outer sleeve: open at the wrist and hanging from it to a point. It keeps hanging whichever way the arm goes. */
function readerSleeve() {
  const f = forge({ K, x: 7, y: [-34, 4], z: [-7, 7] });
  const fold = foldAt(6, 0.7);
  const L = (a) => -21 - 9 * Math.max(0, Math.cos(a - Math.PI)) ** 1.6;
  const R = prof([-32, 3.4], [-24, 5], [-10, 5.4], [0, 4.4], [3, 2.6]);
  turned(f, -31, 3, (y, a) => R(y) * (1 + 0.05 * fold(y, a)), (y, a, q) => {
    const e = y - L(a);
    if (e < 0) return null;
    if (q < 0.76 && y < 0) return 0;
    if (e < 1.2) return met(O.silverHi);
    return q < 0.86 ? tone(O.nightHi, 0.86) : e < 4.6 ? (noise(a * 5, y, 2, 1.8, 43) > 0.9 ? starlight(0.4) : O.nightLo) : night(fold(y, a));
  }, { flat: 0.62, cz: (y) => Math.min(0, (y + 2) * 0.06) });
  return made(f);
}
function readerLeg() {
  const f = forge({ K, x: 4.6, y: [-22.6, 3], z: [-5, 11] });
  turned(f, -20, 2, 2.3, () => O.nightLo);
  // A slipper with its toe turned up.
  f.fill(-3, -22, -3.6, 3, -17.4, 10, (x, y, z) => {
    const w = z > 2 ? 2.7 * Math.sqrt(Math.max(0, 1 - ((z - 2) / 7) ** 2)) : 2.7;
    const lift = z > 5 ? (z - 5) * 0.42 : 0;
    if (Math.abs(x) > w || y < -22 + lift || y > (z < 1 ? -18 : -19.4 + lift * 0.8)) return null;
    return y < -21.2 + lift ? met(O.brass) : y > -18.8 ? met(O.brassHi) : O.nightMid;
  });
  return made(f);
}
/** Its staff: silver and night, with the moon on it and a star held between her horns. */
function readerStaff() {
  const f = forge({ K: 1.4, x: [-10, 10], y: 4, z: [-28, 66] });
  f.lathe(-27.4, 44, (z) => 0.95 + (wrapT(z, 18) < 1.6 ? 0.55 : 0), (z, ang) => (z < -25 || wrapT(z, 18) < 1.6 ? met(O.silverHi) : wrapT(z * 0.5 + ang, 3.14) < 0.6 ? met(O.silverMid) : O.nightMid));
  f.lathe(15, 25, 1.3, wraps.wind(O.hide, O.hideLo, 2.4));
  f.lathe(42, 48, (z) => 1.5 + Math.sin((z - 42) / 6 * Math.PI) * 1.5, (z) => met(z > 46.6 || z < 43.2 ? O.brassHi : O.brass));
  // The crescent, its horns up, turned to be seen from ahead and behind.
  f.slab(-10, 44, 10, 66, (x, z) => Math.max(Math.hypot(x, z - 55.4) - 8.6, 6.9 - Math.hypot(x, z - 58.4)), (d) => 0.7 + Math.min(1, d) * 0.7, (d) => met(d < 0.8 ? O.silverHi : O.silver));
  star(f, 0, 0, 58.6, 5.2, { to: [0, 1, 0], thick: 1.6, waist: 0.3 });
  return f.done({ turn: true, whole: false, size: S / f.K });
}
/** The astrolabe in its left hand: rings within rings round a star. Each turns by its own clock (`parts.rings`). */
function astroRing(r, kind) {
  const f = forge({ K: 1.5, x: r + 2, y: [-r - 2, r + 2], z: [-2.5, 2.5] });
  plate(f, 0, 0, 0, r, kind ? 0.6 : 0.85, [0, 0, 1], (u, v, q, d, ang) => {
    if (d < r - 1.35) return kind && (Math.abs(u) < 0.36) ? met(O.silverMid) : null;
    return met(d > r - 0.6 || d < r - 1 ? O.brassHi : wrapT((ang / Math.PI) * (kind ? 6 : 12), 1) < 0.3 ? O.brassLo : O.brass);
  });
  if (kind) f.orb(0, r - 0.7, 0, 1.3, 1.3, 1.3, (dx, dy, dz) => (dz > 0 ? O.nightHi : O.nightMid));
  return made(f);
}
function astroHeart() {
  const f = forge({ K: 1.5, x: 5, y: [-9, 5], z: [-3, 3] });
  star(f, 0, 0, 0, 3.7, { to: [0, 0, 1], thick: 1.5, points: 8, waist: 0.3 });
  return made(f);
}
/** The foot it stands on, in the fingers. */
function astroFoot() {
  const f = forge({ K: 1.5, x: 9, y: [-3, 11], z: [-3, 3] });
  f.tube([[0, 9, 0], [0, 2.4, 0]], [1, 1.4], () => met(O.brass));
  f.tube([[-7.6, -1.6, 0], [-6, 0.8, 0], [0, 2.8, 0], [6, 0.8, 0], [7.6, -1.6, 0]], 0.75, () => met(O.brassHi));
  return made(f);
}

export function readerExtras(parts, piece) {
  bare(parts, { shoulder: 10.6, hips: 3.6 });
  parts.staff = 20;
  parts.guard = { rx: -0.34, rz: 0.3, re: -0.78, lx: -0.5, lz: 0.16, le: -1.05 };
  parts.body.add(piece('body', readerBody));
  parts.head.add(piece('hood', readerHood));
  parts.gown = hang(parts.hip, piece, 'gown', readerGown);
  parts.hobble = 0.5;
  hang(parts.body, piece, 'scrolls', readerScrolls, [0, 15.4, -10.4], [0.16, 0, 0]);
  parts.tails = SIDES.map(([k]) => hang(parts.body, piece, `chart${k}`, () => readerChart(k), [k * 4.4, 21, 8.6], [0.03, k * 0.1, k * 0.05]));
  parts.sleeves = [];
  for (const [k, s] of SIDES) {
    parts[`arm${s}`].add(piece('upper', readerUpper));
    parts[`elbow${s}`].add(piece(`fore${s}`, () => readerForearm(k, k > 0)));
    parts.sleeves.push(hang(parts[`elbow${s}`], piece, 'sleeve', readerSleeve));
    parts[`knee${s}`].add(piece('leg', readerLeg));
  }
  parts.sword.add(piece('staff', readerStaff));
  const orb = new THREE.Group();
  orb.position.set(0, -13 * S, 1.5 * S);
  orb.userData.muzzle = [0, 0, 0];
  parts.handL.add(orb);
  const foot = hang(orb, piece, 'foot', astroFoot, [0, 0, 0], [Math.PI, 0, 0]);
  void foot;
  hang(orb, piece, 'heart', astroHeart);
  parts.rings = [hang(orb, piece, 'ring0', () => astroRing(7.4, 0)), hang(orb, piece, 'ring1', () => astroRing(5.8, 1))];
  parts.gun = parts.orb = orb;
}

/* ------------------------------ the Winder ------------------------------ */

/** He stands twice a man's height, so he is carved a little coarser. */
const KW = 0.94;
/** Brass that has stood by a fire: darker than the Sentinel's, blued where it was hot. */
const boiler = (x, y, z, k = 1) => { const n = noise(x, y, z, 5, 81); return met(tone(n > 0.78 ? O.brassMid : n < 0.16 ? O.brassLo : O.brassDim, k)); };
/** Black iron with the blue of the fire in it. */
const black = (x, y, z, k = 1) => met(tone(noise(x, y, z, 6, 82) > 0.7 ? 0x4a5468 : 0x343c50, k));
const hoop = (v) => met(v > 0.7 ? O.brassHi : v < 0.2 ? O.brassLo : O.brass);
/** A coil spring round an upright line: `r` across, a turn every `every`. */
function spring(f, y0, y1, r, { every = 3.6, wire = 1.05, cx = 0, cz = 0, cols = [O.steelMid, O.steelHi] } = {}) {
  const m = r + wire;
  f.fill(cx - m, y0, cz - m, cx + m, y1, cz + m, (x, y, z) => {
    const [u, w] = [x - cx, z - cz];
    const d = Math.hypot(u, w) - r;
    const v = wrapT(y - (Math.atan2(u, w) / (Math.PI * 2)) * every, every) - every / 2;
    const q = Math.hypot(d, v);
    return q > wire ? null : met(v > 0.25 ? cols[1] : cols[0]);
  });
}

function winderBody() {
  const f = forge({ K: 0.9, x: 25, y: [-7, 34], z: [-19, 23] });
  const R = prof([-6, 13], [-2, 16], [6, 18.4], [15, 18.8], [23, 16.4], [28, 11.4], [30, 8]);
  // A boiler on two legs: staves of dark brass held in hoops.
  turned(f, -6, 30, R, (y, a) => (wrapT(a / (Math.PI / 7) + 0.5, 1) < 0.07 ? met(0x1e2434) : black(a * 15, y, 0)), { flat: 0.86 });
  for (const [y, h] of [[-4.6, 1.5], [5.4, 1.3], [22.6, 1.6]]) turned(f, y - h, y + h, (yy) => R(yy) + 0.95, (yy) => hoop((yy - y + h) / (2 * h)), { flat: 0.87 });
  for (const y of [5.4, 22.6]) for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.31, r = R(y) + 0.9; rivet(f, Math.sin(a) * r, y, Math.cos(a) * r * 0.87, 1.1, O.brassWhite, O.brassHi); }
  // The fire door, and a piece of the sun behind its bars.
  f.fill(-9, -1, 11, 9, 17, 19.6, (x, y, z) => {
    const d = Math.hypot(x, y - 8);
    if (d > 8.8) return null;
    const bow = 17.6 - (d / 8.8) ** 2 * 1.6;
    if (d > 6.7) return z > bow + 0.5 ? null : met(d > 8 || d < 7.3 ? O.brassHi : O.brass);
    const barred = Math.abs(wrapT(x + 1.75, 3.5) - 1.75) < 0.62 || Math.abs(y - 8) < 0.62;
    if (barred && z > bow - 1.6) return z > bow ? null : met(O.steelLo);
    return z > bow - 1.8 ? 0 : sunlight(1 - d / 7.4);
  });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; rivet(f, Math.cos(a) * 7.7, 8 + Math.sin(a) * 7.7, 17, 0.9, O.brassWhite, O.brassHi); }
  // The harness: two broad straps and the plate they meet on.
  for (const k of [-1, 1]) {
    f.tube([[k * 10, 28.4, 4], [k * 12.6, 24, 10.6], [k * 11.4, 14, 14.4], [k * 8.6, 4, 16.4], [k * 4, -2.6, 15.4]], 1.75, (t, q, x, y, z, side) => (Math.abs(side) > 1.15 ? O.hideLo : wrapT(t * 9, 1) < 0.16 ? met(O.brassHi) : O.woodHi));
    // Chimneys, one longer than the other.
    pipe(f, [[k * 12, 10, -11], [k * 14, 20, -12.6], [k * 13.4, 28, -10.6], [k * 12.8, k > 0 ? 33.6 : 31, -10.4]], 2.5, { every: 8, col: [O.copperLo, O.copper, O.copperHi] });
  }
  // The collar the head sits down into.
  turned(f, 27, 32, (y) => 11.6 - (y - 27) * 0.2, (y, a, q) => (q < 0.7 && y > 28 ? 0 : hoop((y - 27) / 5)), { flat: 0.94 });
  return made(f);
}
function winderHips() {
  const f = forge({ K: KW, x: 19, y: [-13, 3], z: [-16, 17] });
  turned(f, -9, -2, prof([-9, 10], [-2, 13.4]), (y) => met(wrapT(y, 2.4) < 0.7 ? O.steelLo : O.steel), { flat: 0.86 });
  turned(f, -5, 0, 15.2, (y) => (y > -0.9 || y < -4.1 ? met(O.brassHi) : O.hide), { flat: 0.87 });
  cog(f, 0, -2.6, 13.6, 5, { to: [0, 0, 1], thick: 1.4, teeth: 10, spokes: 0 });
  // A smith's apron of hide, plated.
  f.fill(-7, -13, 9, 7, -5, 14.6, (x, y, z) => {
    const at = 12.8 - Math.abs(x) * 0.14;
    if (Math.abs(z - at) > 0.9 || Math.abs(x) > 6.8 + (y + 5) * 0.16) return null;
    return y < -11.8 || Math.abs(x) > 5.4 ? met(O.brassHi) : wrapT(y + 13, 3.4) < 0.8 ? O.hideLo : O.hide;
  });
  return made(f);
}
/** The mainspring in its drum, on its back: the sound of it is the first anyone hears of him. */
function winderDrum() {
  const f = forge({ K: KW, x: 17, y: [-17, 17], z: [-11, 3] });
  plate(f, 0, 0, -3.4, 15, 3.6, [0, 0, 1], (u, v, q, d, ang) => {
    if (d > 13) return met(wrapT((ang / Math.PI) * 9, 1) < 0.5 || d < 14 ? (d < 13.7 ? O.brassHi : O.brass) : O.brassHi);
    return met(O.steelLo);
  });
  // Teeth all round it.
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; f.orb(Math.cos(a) * 15.2, Math.sin(a) * 15.2, -3.4, 1.7, 1.7, 2.6, () => met(O.brassMid), 4); }
  // The spring itself, wound from the arbor to the rim, bluer the tighter it is.
  f.fill(-13, -13, -9, 13, 13, -6, (x, y, z) => {
    const d = Math.hypot(x, y);
    if (d > 12.8 || d < 3) return null;
    const v = wrapT(d - (Math.atan2(y, x) / (Math.PI * 2)) * 2.5, 2.5);
    return v > 1.35 ? null : z > -6.6 - (d < 12 ? 0 : 0) ? met(O.steelLo) : heated(1 - d / 13, v > 0.7 ? 1.1 : 0.92);
  });
  // The square the key goes on.
  f.block(0, 0, -8, 2.2, 2.2, 2.8, (x, y, z) => met(z < -9.8 ? O.brassWhite : O.brassHi), 0.4);
  f.orb(0, 0, -7, 3.6, 3.6, 1.6, () => met(O.brass));
  return made(f);
}
function winderHead() {
  const f = forge({ K: KW, x: 14, y: [-14, 24], z: [-12, 19] });
  // A dwarf's helm, cast in one, with the face of whoever built him.
  const R = prof([-2, 9], [2, 9.6], [8, 9.2], [12, 6.8], [15, 3.4], [16.2, 1]);
  turned(f, -2, 16.2, R, (y, a) => (wrapT(a / (Math.PI / 3) + 0.5, 1) < 0.14 ? met(O.brassHi) : boiler(a * 9, y, 3, 1.18)));
  turned(f, 7.2, 10.2, (y) => R(y) + 1.1, (y) => (y > 9.4 || y < 8 ? met(O.brassHi) : O.night));
  f.fill(-7, 2.4, 5, 7, 8, 12, (x, y, z) => {
    const ax = Math.abs(x);
    if (Math.abs(ax - 3.9) < 2 && Math.abs(y - 5.1 + (ax - 3.9) * 0.3) < 1.1) return z > 7.6 ? 0 : sunlight(1 - Math.abs(ax - 3.9) * 0.3);
    return null;
  });
  // Brows, a great nose, and a moustache that is two horns of copper.
  for (const k of [-1, 1]) {
    f.tube([[k * 1, 6.6, 10.4], [k * 4.4, 8.2, 9.8], [k * 8, 6.4, 6.4]], [1.5, 0.9], () => met(O.brassHi));
    f.tube([[k * 0.8, 0.8, 11.4], [k * 5, -0.8, 11.6], [k * 9.6, 1.6, 9.4], [k * 12, 5.6, 7.6]], [2.2, 0.5], (t) => met(wrapT(t * 7, 1) < 0.2 ? O.copperLo : t > 0.6 ? O.copperHi : O.copper));
    leaf(f, [k * 9.4, 8, -1], 2.2, 12, 3, { col: met(O.silver), bend: -1.6 });
  }
  f.tube([[0, 7.4, 9.6], [0, 4.2, 12], [0, 2, 12.4]], [1.3, 2.4], (t) => met(t > 0.6 ? O.brassWhite : O.brassHi));
  f.orb(0, 15.4, 0, 2.6, 3, 2.6, (dx, dy) => (dy > 0 ? met(O.brassHi) : met(O.brass)));
  star(f, 0, 9, 10.4, 3.2, { to: [0, 0, 1], thick: 1.3, metal: true, cols: [O.silver, O.silverMid, O.silverHi] });
  return made(f);
}
/** His beard, in three plaits of copper wire with a ring on each. It hangs, whichever way he leans. */
function winderBeard() {
  const f = forge({ K: KW, x: 11, y: [-24, 3], z: [-4, 7] });
  for (const [x, len, r] of [[0, 12, 3.4], [-5.8, 8.6, 2.8], [5.8, 8.6, 2.8]]) {
    f.tube([[x * 0.7, 1, 0], [x, -len * 0.5, 1.6], [x * 1.1, -len, 0.8]], (t) => r * (1 - t * 0.3) * (0.82 + 0.18 * Math.abs(Math.sin(t * Math.PI * 4.5))), (t, q, px, py, pz, side) => met(wrapT(t * 5 + side * 0.2, 1) < 0.3 ? O.copperLo : t > 0.86 ? O.copperHi : side > 0 ? O.copperHi : O.copper));
    f.orb(x * 1.08, -len * 0.8, 1, r * 1.05, 1.5, r * 1.05, (dx, dy) => (Math.abs(dy) < 0.4 ? O.nightMid : met(O.silverHi)), 3);
  }
  return made(f);
}
function winderShoulder(k) {
  const f = forge({ K: KW, x: 14, y: [-18, 14], z: [-13, 13] });
  turned(f, -16, 0, 4.4, (y) => met(wrapT(y, 2.4) < 0.8 ? O.steelHi : O.steel));
  spring(f, -15.4, -6, 5.6, { every: 3.2, wire: 1 });
  f.orb(0, 1, 0, 10, 10.4, 10.4, (dx, dy, dz, x, y, z) => {
    if (dy < -0.62) return met(O.brassHi);
    const w = Math.atan2(dz, dy);
    return Math.abs(dz) < 0.1 || dy < -0.48 ? met(O.brassHi) : wrapT(w * 2.2, 1) < 0.1 ? met(O.brassLo) : boiler(x, y, z, 1.1);
  });
  // The wheel that lifts it.
  cog(f, k * 10, 1, 0, 8, { to: [k, 0, 0], thick: 1.6, teeth: 12, spokes: 0, hub: 0.4 });
  f.orb(k * 11.4, 1, 0, 1.6, 3.2, 3.2, (dx, dy, dz) => (Math.hypot(dy, dz) > 0.66 ? met(O.brassHi) : O.nightMid));
  return made(f);
}
function winderForearm(k) {
  const f = forge({ K: KW, x: 11, y: [-16, 8], z: [-11, 11] });
  f.orb(0, 0, 0, 5.6, 5.6, 5.6, () => met(O.brassDim));
  cog(f, k * 5.4, 0, 0, 5, { to: [k, 0, 0], thick: 1.1, teeth: 10, spokes: 0 });
  turned(f, -14.4, -1.4, prof([-14.4, 8], [-12, 7.6], [-4, 7], [-1.4, 5.4]), (y, a) => {
    if (y < -12.8 || y > -2.6) return met(O.brassHi);
    if (Math.abs(y + 7.8) < 2) return enamel(a * 7.6, y, 31 + k, 0.2);
    return Math.abs(Math.abs(y + 7.8) - 2.4) < 0.45 ? met(O.brassHi) : black(a * 7, y, 4, 1.1);
  });
  for (const z of [-1, 1]) f.tube([[k * 2, -1, z * 7], [k * 2, -13, z * 8.2]], 1.05, (t) => met(t < 0.5 ? O.steelHi : O.brass));
  return made(f);
}
function winderFist(k) {
  const f = forge({ K: KW, x: 8, y: [-7, 7], z: [-8, 8] });
  f.block(0, 0, 0, 4.4, 4, 5.4, (x, y, z) => { const n = wrapT(z + 5.4, 2.7) / 2.7; return n < 0.2 ? met(O.brassLo) : y > 2 || Math.abs(x) > 3.4 ? met(O.brassHi) : met(O.brassMid); }, 1.4);
  f.block(-k * 2.6, 3.4, 2.2, 1.9, 1.7, 3.4, () => met(O.brass), 0.9);
  f.orb(0, 4.4, 0, 4.6, 2.4, 4.6, () => met(O.steel));
  return made(f);
}
function winderThigh(k) {
  const f = forge({ K: KW, x: 12, y: [-24, 5], z: [-10, 11] });
  turned(f, -21, 0, 4.2, (y) => met(wrapT(y, 2.4) < 0.8 ? O.steelHi : O.steel));
  f.orb(0, -1, 0, 7.4, 6, 7.4, () => met(O.brassDim));
  turned(f, -18.4, -3, prof([-18.4, 7.2], [-10, 8.2], [-3, 7.4]), (y, a) => (y < -17 || y > -4.4 ? met(O.brassHi) : Math.abs(a - k * 0.3) < 0.8 ? (Math.abs(a - k * 0.3) > 0.66 ? met(O.brassHi) : enamel(a * 8, y, 33 + k, 0.16)) : black(a * 8, y, 5)), { cz: 0.4 });
  return made(f);
}
function winderShin(k) {
  const f = forge({ K: KW, x: 13, y: [-22.6, 7], z: [-12, 16] });
  f.orb(0, 0, 0.4, 6.4, 6.4, 6.4, () => met(O.brassDim));
  f.orb(0, 0.6, 5.4, 5.4, 6.4, 3.2, (dx, dy) => met(Math.hypot(dx, dy) > 0.76 ? O.brassHi : O.brass));
  star(f, 0, 0.6, 8.6, 3, { to: [0, 0, 1], thick: 1, metal: true, cols: [O.silver, O.silverMid, O.silverHi] });
  cog(f, k * 6.4, 0, 0, 5.2, { to: [k, 0, 0], thick: 1.2, teeth: 10, spokes: 0 });
  // He goes on springs.
  turned(f, -16, -4, 3.8, (y) => met(wrapT(y, 4) < 0.8 ? O.steelHi : O.steelLo));
  spring(f, -15.4, -5, 6.6, { every: 3.4, wire: 1.2 });
  turned(f, -18, -15, 8, (y) => hoop((y + 18) / 3));
  // Feet like anvils.
  f.fill(-8, -22, -9, 8, -16.4, 14.6, (x, y, z) => {
    const w = z > 5 ? 7.4 * Math.sqrt(Math.max(0, 1 - ((z - 5) / 10.4) ** 2.4)) : 7.4;
    const h = z < 3 ? -16.6 : -17 - (z - 3) * 0.28;
    if (Math.abs(x) > w || y > h || z < -8 + Math.max(0, Math.abs(x) - 5)) return null;
    if (y < -20.8) return met(O.steelLo);
    return Math.abs(x) > w - 1.2 || (z > 4 && z < 5.4) ? met(O.brassHi) : black(x, y, z, 1.1);
  });
  for (const x of [-4, 0, 4]) rivet(f, x, -18.6, 8.8 - Math.abs(x) * 0.1, 1.1, O.brassWhite, O.brassHi);
  return made(f);
}
/** The hammer he winds the great springs with: a flat face on one side, the square of a key on the other. */
function winderHammer() {
  const f = forge({ K: 1.1, x: [-20, 19], y: 10, z: [-25, 56] });
  f.lathe(-24, 40, (z) => (z < -21.6 ? 2.7 : wrapT(z, 21) < 2 ? 2.3 : 1.7), (z, ang) => (z < -21.6 || wrapT(z, 21) < 2 ? met(O.brassHi) : wrapT(z * 0.4 + ang, 3.14) < 0.7 ? O.hideLo : O.wood));
  f.block(0, 0, 44, 8.6, 7.4, 8, (x, y, z, e) => (e < 1.2 ? met(O.brassHi) : enamel(x, z, 41, 0.3)), 1.6);
  for (const y of [-1, 1]) star(f, 0, y * 7.5, 44, 5, { to: [0, y, 0], thick: 1.2, metal: false });
  // The face, banded, and scarred with use.
  f.block(11.6, 0, 44, 4, 8.8, 9.6, (x, y, z, e) => (x > 14.6 ? met(noise(z, y, 0, 2.6, 42) > 0.7 ? O.steelMid : O.steelHi) : e < 1.1 || x < 9 ? met(O.brassHi) : met(O.brass)), 1.8);
  // The key.
  f.block(-10.4, 0, 44, 2.6, 5.4, 6, (x, y, z, e) => met(e < 1.1 ? O.brassHi : O.brass), 1);
  f.block(-15, 0, 44, 3.4, 3, 3, (x, y, z, e) => met(x < -17.2 ? O.brassWhite : e < 0.9 ? O.silverHi : O.silver), 0.5);
  f.lathe(50, 55, (z) => 3 * Math.sqrt(Math.max(0.02, 1 - ((z - 50) / 5) ** 2)), () => met(O.brassHi));
  f.lathe(33.6, 37, 3.4, (z) => hoop((z - 33.6) / 3.4));
  return armed(f);
}

export function winderExtras(parts, piece) {
  bare(parts, { shoulder: 19.6, hips: 9 });
  // Long in the arm, or he could not bring both hands together over that chest.
  for (const [, s] of SIDES) { parts[`elbow${s}`].position.y = -15.6 * S; parts[`hand${s}`].position.y = -17 * S; }
  parts.head.position.set(0, 27.4 * S, 3 * S);
  // The hammer waits on his shoulder; he strikes with both hands to it.
  parts.guard = { rx: -0.5, rz: 0.1, re: -1.55, rb: -2.3, lx: 0.05, lz: 0.2, le: -0.5 };
  parts.second = { at: -13, idle: 0, out: 0.2 };
  parts.reach = [[56, 0], [54.5, 16.5], [34, 16.5]];
  parts.hobble = 0.72;
  const P = (o) => ({ lean: 0.05, twist: 0, roll: 0, rx: 0, rz: 0, re: 0, rb: 0, rr: 0, lx: -0.4, lz: 0.1, le: -0.8, ll: 0, lr: 0, kl: 0, kr: 0, crouch: 0, hx: 0, hy: 0, ...o });
  parts.poses = {
    O0: P({ lean: -0.22, twist: 0.25, rx: -2.4, rz: -0.62, re: -0.85, rb: -2.45, ll: 0.3, lr: -0.2, kl: 0.2, crouch: 0.08, hx: -0.1 }),
    O1: P({ lean: 0.6, twist: 0.1, rx: -1.05, rz: -0.72, re: -0.35, rb: 0.15, ll: 0.5, lr: -0.5, kr: 0.45, crouch: 0.28, hx: 0.15 }),
    S0: P({ lean: 0.1, twist: 1.0, rx: -0.75, rz: -0.66, re: -1.0, rb: -0.45, rr: -1.2, ll: 0.3, lr: -0.3, kl: 0.2, crouch: 0.14 }),
    S1: P({ lean: 0.5, twist: -0.9, rx: -0.85, rz: -0.74, re: -0.4, rb: 0.5, rr: -1.45, ll: 0.35, lr: -0.4, kl: 0.3, kr: 0.3, crouch: 0.26, hx: 0.12 }),
  };
  parts.body.add(piece('body', winderBody));
  parts.head.add(piece('head', winderHead));
  parts.tails = [hang(parts.head, piece, 'beard', winderBeard, [0, -1.6, 10.6])];
  hang(parts.hip, piece, 'hips', winderHips);
  parts.key = hang(parts.body, piece, 'drum', winderDrum, [0, 14, -14.6]);
  for (const [k, s] of SIDES) {
    parts[`arm${s}`].add(piece(`shoulder${s}`, () => winderShoulder(k)));
    parts[`elbow${s}`].add(piece(`fore${s}`, () => winderForearm(k)));
    parts[`hand${s}`].add(piece(`fist${s}`, () => winderFist(k)));
    parts[`leg${s}`].add(piece(`thigh${s}`, () => winderThigh(k)));
    parts[`knee${s}`].add(piece(`shin${s}`, () => winderShin(k)));
  }
  parts.sword.add(piece('hammer', winderHammer));
}
