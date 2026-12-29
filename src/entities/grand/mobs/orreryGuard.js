import * as THREE from 'three';
import { S } from '../../../data/pirates.js';
import { forge, met, tone, prof } from '../../forgeKit.js';
import { O, sunlight, heated, rivet, enamel, cog, star, pipe, plate, noise, wrapT } from '../orreryKit.js';

/**
 * The guard of the Starfall Orrery that is still on the swordsman's rig (src/entities/pirates.js), in its units: 43 to the hip, 22
 * more to the shoulder, +z ahead. Built by src/entities/giantModel.js and moved by src/entities/pirateAI.js.
 *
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
/** A leaf of metal and enamel in the plane across x: from (x, y, z) along `a` (0 ahead, a quarter turn up), `w` to each side at its broadest, bowed by `bend`. */
function leaf(f, [x, y, z], a, len, w, { thick = 0.8, bend = 0, col = O.night, rib = met(O.silverMid), rim = met(O.silverHi), shape = prof([0, 0.5], [0.42, 1], [0.78, 0.62], [1, 0.06]) } = {}) {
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
