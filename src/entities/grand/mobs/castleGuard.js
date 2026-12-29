import * as THREE from 'three';
import { S } from '../../../data/pirates.js';
import { forge, met, tone, prof, steel, poly, less, disc } from '../../forgeKit.js';
import { C, wet, fluted, rivet, noise, wrapT } from '../castleKit.js';

/**
 * The household of Castle Sangrave, on the swordsman's rig (src/entities/pirates.js) and in its units: 43 to the
 * hip, 22 more to the shoulder, +z ahead. (The Footman and the Handmaid have bodies of their own: src/entities/grand/footmanForm.js, handmaidForm.js.)
 *
 * Castle Halberdier    fluted black plate under an oxblood tabard, a slit of red in a beaked helm, a halberd twice as
 *                      long as his arm in both hands.
 */

/* ------------------------------ what they are put together with ------------------------------ */

/** Forged in the rig's own units: x across, y up, z ahead, from the joint it hangs on. */
const made = (f) => f.done({ size: S / f.K });
/** A weapon is forged lying down, its point along z and its edge to x: in the fist it points ahead, edge down. */
const armed = (f) => f.done({ turn: true, size: S / f.K });
/**
 * Turned round an upright line, `flat` as deep as it is wide: r(y, a) across, and the line may lean (`cz` of y).
 * paint(y, a, q, x, z): `a` is 0 ahead, and to either side of it up to ±π behind; `q` 0 at the line to 1 at the skin.
 */
function turned(f, y0, y1, r, paint, { cx = 0, cz = 0, flat = 1, wide = null } = {}) {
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
function hang(parent, piece, key, make, at = [0, 0, 0], rot = null) {
  const g = new THREE.Group();
  g.position.set(at[0] * S, at[1] * S, at[2] * S);
  if (rot) g.rotation.set(...rot);
  g.add(piece(key, make));
  parent.add(g);
  return g;
}
/** Takes the sailor off the rig and sets its shoulders and hips where this body has them. */
function bare(parts, { shoulder = 15, hips = 5.3 } = {}) {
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
const SIDES = [[-1, 'L'], [1, 'R']];
const K = 1.2;
const foldAt = (n, wander = 0.5) => (y, a) => Math.cos(a * n + Math.sin(y * 0.11 + a) * wander);
/** A fist in the frame of the hand itself, closed on what runs from back to front. */
function fist(f, k, paint, y = 0) {
  f.block(0, y, 0.2, 2.7, 2.5, 3.7, (x, yy, z) => paint(wrapT(z + 3.7, 1.85) < 0.42 ? 0 : yy > y + 0.6 ? 2 : 1), 1);
  f.block(-k * 1.8, y + 2.1, 1.4, 1.1, 1.1, 2.4, () => paint(2), 0.6);
}

/* ------------------------------ the Castle Halberdier ------------------------------ */

const plateOf = (x, y, z, k = 1) => { const n = noise(x, y, z, 3.8, 71); return met(tone(n > 0.76 ? C.ironMid : n < 0.14 ? C.ironLo : C.iron, k)); };
/** Black plate in flutes, `u` across them. */
const ribbed = (u, every = 4, k = 1) => { const v = wrapT(u, every); return met(tone(v < 0.8 ? C.ironLo : v > every - 0.9 ? C.ironMid : C.iron, k)); };
const ox = (u, k = 1) => tone(u > 0.5 ? C.oxHi : u < -0.5 ? C.oxLo : C.ox, k);

function halberdBody() {
  const f = forge({ K, x: 18, y: [-4, 32], z: [-15, 16] });
  turned(f, -3, 9, prof([-3, 8.8], [2, 7.8], [9, 9]), (y) => { const v = wrapT(y, 3) / 3; return met(v > 0.78 ? C.ironHi : v < 0.16 ? C.ironLo : C.iron); }, { flat: 0.8 });
  const R = prof([6.4, 8.6], [9, 10.8], [16, 13.2], [21, 12.4], [25, 7.6], [26, 6.6]);
  turned(f, 6.4, 26, (y, a) => R(y) + (Math.abs(a) < 0.5 ? (0.5 - Math.abs(a)) * 1.8 * Math.max(0, 1 - Math.abs(y - 13) / 9) : 0), (y, a) => {
    const w = Math.abs(a);
    if (y < 7.4 || y > 25) return met(C.silverHi);
    // The tabard lies over it back and front.
    if (w < 0.74 || w > 2.42) {
      const e = w < 0.74 ? 0.74 - w : w - 2.42;
      return e < 0.09 ? met(C.silverHi) : ox(foldAt(5, 0.4)(y, a) * 0.8, 1.05);
    }
    return ribbed(a * 11, 3.6, y > 18 ? 1.08 : 1);
  }, { flat: 0.82 });
  // The gorget, and a chain across the breast with the lord's own stone on it.
  turned(f, 24, 29.6, (y) => (y > 28.6 ? 7.8 : 8.6 - (y - 24) * 0.34), (y) => { const v = wrapT(y - 24, 2.4); return met(y > 28.6 || v > 1.9 ? C.silverHi : v < 0.4 ? C.ironLo : C.iron); }, { flat: 0.92 });
  f.tube([[-10.6, 21.6, 6], [-5, 18.6, 11.2], [0, 17.4, 12.4], [5, 18.6, 11.2], [10.6, 21.6, 6]], 1, (t) => met(wrapT(t * 13, 1) < 0.4 ? C.silverLo : C.silverHi));
  f.orb(0, 16.4, 12.6, 2.3, 2.7, 1.5, (dx, dy) => (Math.hypot(dx, dy) > 0.72 ? met(C.silverHi) : wet(0.9 - Math.hypot(dx, dy))));
  return made(f);
}
function halberdHips() {
  const f = forge({ K, x: 13, y: [-12, 3], z: [-12, 12] });
  turned(f, -10, 1, prof([-10, 11], [-4, 9.8], [1, 8.4]), (y, a, q) => { if (q < 0.72) return y > -2 ? met(C.ironLo) : 0; const v = wrapT(y + 10, 3.6) / 3.6; return met(v > 0.8 ? C.silverMid : v < 0.18 ? C.ironLo : C.iron); }, { flat: 0.82 });
  turned(f, -1.8, 1.6, 9.8, (y) => (y > 0.8 || y < -1 ? C.oxLo : 0x2a1a18), { flat: 0.84 });
  f.block(0, 0, 8.2, 2.6, 2.4, 1, (x, y) => met(Math.abs(x) > 1.6 || Math.abs(y) > 1.4 ? C.silverHi : C.ironLo), 0.6);
  return made(f);
}
/** The tabard below the belt: ahead (`front`) or behind, cut in a tail and hemmed with silver. */
const halberdTabard = (front) => {
  const f = forge({ K, x: 11, y: [-35, 3], z: [-5, 5] });
  const at = (x, t) => Math.sin(x * 0.66 + 0.5) * 0.7 * t - (x / 10) ** 2 * 2.4 + t * 1.4;
  f.fill(-10, -34, -5, 10, 1, 5, (x, y, z) => {
    const t = -y / 34;
    const w = 6.6 + t * 2.4;
    const foot = 33 - (Math.abs(x) < 9 ? 5.4 * Math.max(0, 1 - Math.abs(Math.abs(x) - 4.4) / 4.4) * -1 + 5.4 : 0);
    const e = Math.min(w - Math.abs(x), foot + y);
    if (e < 0 || Math.abs(z - at(x, t)) > 0.7) return null;
    if (e < 1.2) return met(C.silverHi);
    if (e > 2.2 && e < 2.9) return met(C.silverDim);
    // His lord's bat, in silver thread.
    const u = Math.abs(x) / 6, v = (y + 13) / 6;
    if (front && z > at(x, t)) {
      const top = 0.55 * Math.sin(Math.min(1, u * 1.4) * 2) - Math.max(0, u - 0.55) * 0.7, bot = -0.24 - 0.22 * Math.abs(Math.sin(u * 7.5)) + u * 0.24;
      if ((u < 1 && v < top && v > bot) || (u < 0.17 && v > -0.95 && v < 0.62)) return met(C.silverHi);
    }
    return ox(Math.sin(x * 0.66 + 0.5), 1.06 - t * 0.14);
  });
  return made(f);
};
function halberdHelm() {
  const f = forge({ K, x: 13, y: [-3, 34], z: [-24, 15] });
  // A sallet: a long tail to the nape, a keel over the top, and a visor drawn out like a beak.
  const R = prof([-2.6, 8.2], [1, 8.6], [8, 8.4], [12, 6.6], [15, 3.6], [16.4, 0.8]);
  turned(f, -2.6, 16.4, (y, a) => R(y) + (Math.abs(a) < 0.95 && y < 8.6 ? (0.95 - Math.abs(a)) * (4.6 - Math.abs(y - 3.4) * 0.52) : 0) + (Math.abs(a) > 2.2 && y < 4 ? (Math.abs(a) - 2.2) * (4 - y) * 0.7 : 0), (y, a, q) => {
    const w = Math.abs(a);
    // The slit he looks through.
    if (w < 1.12 && Math.abs(y - 8.4 + w * 0.7) < 0.72) return q > 0.8 ? 0 : wet(w < 0.7 ? 0.6 : 0.3);
    if (w < 1.12 && Math.abs(y - 8.4 + w * 0.7) < 1.55) return met(C.silverHi);
    if (w < 0.95 && y < 6.4 && w > 0.16 && wrapT(y, 2) < 0.62 && y > 0.4) return met(C.ironLo);
    if (w < 0.1 && y < 7) return met(C.ironHi);
    if (y < -1.7) return met(C.silverMid);
    if (w > 1.02 && w < 1.18 && y < 9) return met(C.ironHi);
    return ribbed(a * 8, 3.4, y > 9 ? 1.1 : 1);
  }, { wide: 14 });
  for (const k of [-1, 1]) {
    rivet(f, k * 8.7, 6, 1.4, 1.7);
    // Wings of iron swept back from the temples.
    f.fill(k < 0 ? -10.6 : 7.6, 4, -20, k < 0 ? -7.6 : 10.6, 26, 3, (x, y, z) => {
      const d = -z, u = (d + 1) / 17;
      const top = 7 + u * 15 - u * u * 1.4, bot = 6.4 + u * u * 12 + 1.1 * Math.abs(Math.sin(u * 9));
      if (u < 0 || u > 1 || y > top || y < bot || Math.abs(x - k * (8.8 + u * 0.9)) > 0.75) return null;
      return met(y > top - 1.2 ? C.silverHi : wrapT(u * 3.4, 1) < 0.18 ? C.ironHi : C.iron);
    });
  }
  f.fill(-0.9, 6, -11, 0.9, 19, 8, (x, y, z) => { const d = Math.hypot((z + 1) / 1, (y - 6) / 1.06); return d > 11.6 || d < 8 || (z > 0 && y < 13) ? null : met(d > 10.6 ? C.silverHi : C.iron); });
  f.tube([[0, 13.6, -8.4], [0, 18.6, -10]], [1.6, 2.1], () => met(C.silverHi));
  return made(f);
}
/** An oxblood plume out of the crown of it, that falls behind. */
function halberdPlume() {
  const f = forge({ K, x: 6, y: [-19, 13], z: [-22, 4] });
  for (const [x, h, back, drop, r] of [[0, 11, -9, -14, 3], [-2, 9, -10, -9, 2.4], [2, 9, -10, -9, 2.4], [0, 8, -6, -4, 2.4]]) f.tube([[0, -1, 0], [x * 0.5, h * 0.7, -2], [x, h, back * 0.6], [x * 1.4, h * 0.3, back * 1.3], [x * 1.5, drop, back * 1.7]], (t) => r * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.84)) + 0.3, (t, q, px, py, pz, side) => ox(wrapT(t * 11 + side * 0.4, 1) < 0.3 ? -1 : t < 0.35 ? 1 : 0, 1.12));
  return made(f);
}
function halberdShoulder(k) {
  const f = forge({ K, x: 13, y: [-15, 11], z: [-10, 10] });
  turned(f, -13, 1, 3.8, (y) => met(wrapT(y, 1.7) < 0.6 ? C.ironLo : C.ironMid));
  // Three lames and a ridge of silver on the topmost, that rises to a point.
  for (const [i, [y, r, t]] of [[-6.4, 5.8, 3.2], [-3, 7, 3.4], [1, 7.8, 5]].entries()) f.orb(k * (0.6 + i * 0.5), y, 0, r, t, r * 0.98, (dx, dy, dz, px) => {
    if (dy < -0.44) return dy < -0.62 ? null : met(C.silverHi);
    void px;
    return ribbed(Math.atan2(dz, dx * k) * r, 3.2, i === 2 ? 1.1 : 1);
  });
  f.tube([[k * 2, 5, 0], [k * 6, 8.4, 0], [k * 11.6, 10, 0]], [2.1, 0.3], (t) => met(t > 0.45 ? C.silverHi : C.silver));
  for (const z of [-5, 5]) f.tube([[k * 4, 3.6, z * 0.8], [k * 8.6, 6, z * 1.2]], [1.5, 0.3], (t) => met(t > 0.4 ? C.silverHi : C.silver));
  return made(f);
}
function halberdForearm(k) {
  const f = forge({ K, x: 8, y: [-12, 6], z: [-8, 8] });
  f.orb(0, 0, 0, 4.2, 4.2, 4.2, () => met(C.iron));
  f.orb(k * 1.6, 0, -2.6, 3.6, 4.2, 2.6, (dx, dy, dz) => met(Math.hypot(dx, dy) > 0.74 ? C.silverHi : C.ironMid));
  f.tube([[k * 2, 0, -4], [k * 3, 0.6, -7.6]], [1.4, 0.3], () => met(C.silverHi));
  turned(f, -11.4, -1.4, prof([-11.4, 5.4], [-9.6, 4.4], [-4, 4.8], [-1.4, 3.8]), (y, a) => (y < -10.3 || y > -2.4 ? met(C.silverHi) : Math.abs(a - k * 1.57) < 0.16 ? met(C.ironHi) : ribbed(a * 4.6, 2.9)));
  return made(f);
}
function halberdGauntlet(k) {
  const f = forge({ K, x: 6, y: [-5, 6], z: [-6, 6] });
  fist(f, k, (i) => met([C.ironLo, C.ironMid, C.ironHi][i]));
  f.block(k * 1.6, 1.2, 0, 1.8, 2.6, 3.6, (x, y, z) => met(wrapT(y, 1.7) < 0.5 ? C.ironLo : z > 2.6 ? C.silverHi : C.ironMid), 0.8);
  f.orb(0, 3.2, 0, 3.4, 2, 3.4, () => met(C.ironLo));
  return made(f);
}
function halberdThigh(k) {
  const f = forge({ K, x: 9, y: [-23, 4], z: [-8, 9] });
  turned(f, -21, 2, prof([-21, 4], [-10, 5], [2, 5]), (y) => met(wrapT(y, 1.7) < 0.6 ? C.ironLo : C.ironMid));
  turned(f, -19, -3, prof([-19, 5.2], [-12, 6], [-3, 6.4]), (y, a) => { const w = Math.abs(a - k * 0.3); return w > 1.7 ? null : y < -18 || y > -4 || w > 1.58 ? met(C.silverHi) : ribbed(a * 6, 3.2); });
  return made(f);
}
function halberdShin(k) {
  const f = forge({ K, x: 9, y: [-22.6, 6], z: [-9, 14] });
  f.orb(0, 0, 0.4, 4.6, 4.4, 4.6, () => met(C.iron));
  f.orb(0, 0.4, 4.4, 3.8, 5, 2.4, (dx, dy) => met(Math.hypot(dx, dy) > 0.74 ? C.silverHi : C.ironMid));
  f.tube([[0, 1, 6], [0, 3, 9.6]], [1.5, 0.3], () => met(C.silverHi));
  f.orb(k * 4.6, 0, 0, 1.3, 3.9, 3.4, (dx, dy, dz) => met(Math.hypot(dy, dz) > 0.7 ? C.silverHi : C.iron));
  turned(f, -19, -3, prof([-19, 4.8], [-15, 4.8], [-8, 5.8], [-3, 4.6]), (y, a) => (y < -18 || y > -4 ? met(C.silverHi) : Math.abs(a) < 0.13 ? met(C.ironHi) : ribbed(a * 5.4, 3)), { cz: -0.2 });
  // Sabatons, long and pointed.
  f.fill(-4.8, -22, -5.6, 4.8, -15.4, 13.6, (x, y, z) => {
    const w = z > 3 ? 4.3 * Math.sqrt(Math.max(0, 1 - ((z - 3) / 10.4) ** 1.5)) : 4.3;
    const h = z < 1 ? -16.2 : -17 - (z - 1) * 0.36;
    if (Math.abs(x) > w || y > h || z < -5 + Math.max(0, Math.abs(x) - 2.6)) return null;
    return y < -21 ? met(C.ironLo) : met(z > 0 && wrapT(z, 2.8) < 0.8 ? C.silverMid : C.iron);
  });
  return made(f);
}
/** The halberd: the grip for the swing at the origin, the haft on behind it to stand on. */
function halberdPole() {
  const f = forge({ K: 1.3, x: [-16, 22], y: 4, z: [-31, 82] });
  f.lathe(-30, 50, (z) => (z < -28.6 ? 1.9 : wrapT(z, 26) < 1.6 ? 1.75 : 1.3), (z, ang) => (z < -26 || wrapT(z, 26) < 1.6 ? met(C.silverHi) : wrapT(z * 0.5 + ang, 3.14) < 0.5 ? C.oxLo : 0x2c1c1e));
  for (const k of [-1, 1]) f.tube([[0, k * 1.6, 24], [0, k * 1.7, 48]], 0.8, () => met(C.ironMid));
  // An axe with the edge of a bat's wing, a spike behind it and a long point over both.
  const blade = less(poly([[0.6, 40], [6, 38], [15, 30], [18.4, 38], [19.4, 46], [18.4, 54], [15, 62], [6, 53], [0.6, 52]]), disc(8.4, 33.4, 3.6), disc(8.4, 58.4, 3.4));
  f.slab(0, 28, 20, 64, blade, (d, x) => Math.min(1.5, 0.35 + d * 0.3) * (x > 14 ? 0.8 : 1), (d, y, x, z) => {
    if (d < 0.8 && x > 11) return met(0xf4f2fa);
    if (d < 1.8) return met(C.silverHi);
    if (d < 2.6) return met(C.ironLo);
    return Math.hypot(x - 9.4, z - 46) < 2 ? wet(0.8) : ribbed(z + x * 0.2, 3.4, 1.08);
  });
  f.slab(-15, 36, 0, 54, poly([[-0.4, 41], [-5, 42.4], [-14.4, 37.6], [-6.6, 48], [-0.4, 50.6]]), (d) => Math.min(1.4, 0.35 + d * 0.4), (d) => met(d < 0.9 ? C.silverHi : C.iron));
  f.block(0, 0, 46, 2.3, 2.3, 6.6, (x, y, z) => met(Math.abs(z - 46) > 5.4 ? C.silverHi : wrapT(z, 3) < 0.7 ? C.ironLo : C.ironMid), 0.8);
  f.blade({ path: [[0, 51], [0, 66], [0, 80]], l: prof([0, 1.7], [0.2, 3.1], [1, 0]), r: prof([0, 1.7], [0.2, 3.1], [1, 0]), h: prof([0, 1.7], [1, 0.5]), bevel: 2.6, curve: false }, steel({ lo: C.ironLo, base: C.silver, hi: C.silverHi, edge: 0xffffff }, { bevel: 1 }));
  // Ribbon and a tassel under the head.
  f.lathe(33, 38.6, (z) => 2.4 - Math.abs(z - 36) * 0.2, (z, ang) => (wrapT(ang * 2 + z, 1.4) < 0.4 ? C.oxLo : C.ox));
  return armed(f);
}

export function halberdExtras(parts, piece) {
  bare(parts, { shoulder: 14.8, hips: 6 });
  parts.staff = 17;
  // On parade: the halberd upright at his side. He takes it in both hands when somebody comes.
  parts.guard = { rx: -0.42, rz: 0.06, re: -0.75, rb: -1.5, lx: 0.02, lz: 0.14, le: -0.3 };
  parts.second = { at: -16, idle: 0, out: 0.35 };
  parts.reach = [[81, 0], [62, 15], [46, 19.4]];
  const P = (o) => ({ lean: 0.05, twist: 0, roll: 0, rx: 0, rz: 0, re: 0, rb: 0, rr: 0, lx: -0.4, lz: 0.1, le: -0.8, ll: 0, lr: 0, kl: 0, kr: 0, crouch: 0, hx: 0, hy: 0, ...o });
  parts.poses = {
    O0: P({ lean: -0.2, twist: 0.3, rx: -2.35, rz: -0.34, re: -0.7, rb: -2.2, ll: 0.35, lr: -0.2, kl: 0.25, crouch: 0.1, hx: -0.1 }),
    O1: P({ lean: 0.62, twist: 0.12, rx: -1.15, rz: -0.44, re: -0.25, rb: -0.02, ll: 0.55, lr: -0.6, kr: 0.5, crouch: 0.3, hx: 0.2 }),
    S0: P({ lean: 0.05, twist: 1.0, rx: -1.15, rz: -0.3, re: -0.95, rb: -0.75, rr: -1.2, ll: 0.3, lr: -0.3, kl: 0.2, crouch: 0.14 }),
    S1: P({ lean: 0.5, twist: -0.95, rx: -0.95, rz: -0.42, re: -0.3, rb: 0.22, rr: -1.45, ll: 0.4, lr: -0.4, kl: 0.3, kr: 0.3, crouch: 0.28, hx: 0.15 }),
  };
  parts.body.add(piece('body', halberdBody));
  parts.head.add(piece('helm', halberdHelm));
  hang(parts.head, piece, 'plume', halberdPlume, [0, 17.4, -9.6]);
  hang(parts.hip, piece, 'hips', halberdHips);
  parts.clothL.add(piece('tabardF', () => halberdTabard(true)));
  parts.clothL.position.set(0, 0, 9.4 * S);
  parts.clothR.add(piece('tabardB', () => halberdTabard(false)));
  parts.clothR.position.set(0, 0, -9 * S);
  parts.clothR.children[parts.clothR.children.length - 1].rotation.y = Math.PI;
  for (const [k, s] of SIDES) {
    parts[`arm${s}`].add(piece(`shoulder${s}`, () => halberdShoulder(k)));
    parts[`elbow${s}`].add(piece(`fore${s}`, () => halberdForearm(k)));
    parts[`hand${s}`].add(piece(`hand${s}`, () => halberdGauntlet(k)));
    parts[`leg${s}`].add(piece(`thigh${s}`, () => halberdThigh(k)));
    parts[`knee${s}`].add(piece(`shin${s}`, () => halberdShin(k)));
  }
  parts.sword.add(piece('halberd', halberdPole));
}
