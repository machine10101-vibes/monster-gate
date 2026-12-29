import * as THREE from 'three';
import { S } from '../../../data/pirates.js';
import { forge, met, tone, prof, steel, wraps, lit, poly, less, disc } from '../../forgeKit.js';
import { C, wet, fluted, rivet, noise, wrapT } from '../castleKit.js';

/**
 * The household of Castle Sangrave, on the swordsman's rig (src/entities/pirates.js) and in its units: 43 to the
 * hip, 22 more to the shoulder, +z ahead.
 *
 * Sangrave Footman     long dead and still in service: wine velvet and silver braid, a powdered wig in rolls, a lit
 *                      candlestick held up in his left hand and a sabre in his right.
 * Crimson Handmaid     black gown, white apron, a red ribbon over her eyes and red gloves to the elbow; a basin on her
 *                      right hand and a silver jug in her left, and it is not wine she throws.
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
/** Wine velvet: `u` -1 in the hollow of a fold to 1 on its crest. */
const wine = (u, k = 1) => tone(u > 0.55 ? C.velvetMid : u < -0.5 ? C.velvetLo : C.velvet, k);
const sable = (u, k = 1) => tone(u > 0.6 ? C.clothHi : u < -0.5 ? C.clothLo : C.cloth, k);
const white = (u, k = 1) => tone(u > 0.4 ? C.linenHi : u < -0.55 ? C.linenLo : C.linen, k);
const PALE = [0x9a93a2, 0xc9c2cc, 0xe9e4ea];
const HAIR = [0xb4b0b8, 0xdcd8dc, 0xfaf8f8];
const flame = (h) => lit(h > 0.6 ? 0xffffff : h > 0.25 ? C.candleHi : C.candle);
/** A candle standing at (x, y, z): wax that has run, and its flame. */
function candle(f, x, y, z, h, r = 1.25) {
  f.tube([[x, y, z], [x, y + h, z]], r, (t, q, px) => (t > 0.9 ? C.linenHi : px < x - r * 0.4 ? C.waxLo : C.wax), { curve: false });
  f.tube([[x + r * 0.9, y + h - 0.4, z], [x + r, y + h * 0.35, z]], [0.7, 0.45], () => C.wax, { curve: false });
  f.tube([[x, y + h, z], [x, y + h + 2, z], [x + 0.2, y + h + 4.4, z]], (t) => 1.25 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.75)) + 0.12, (t, q) => flame(1 - q * 0.6 - t * 0.5));
}
/** A fist in the frame of the hand itself, closed on what runs from back to front. */
function fist(f, k, paint, y = 0) {
  f.block(0, y, 0.2, 2.7, 2.5, 3.7, (x, yy, z) => paint(wrapT(z + 3.7, 1.85) < 0.42 ? 0 : yy > y + 0.6 ? 2 : 1), 1);
  f.block(-k * 1.8, y + 2.1, 1.4, 1.1, 1.1, 2.4, () => paint(2), 0.6);
}

/* ------------------------------ the Sangrave Footman ------------------------------ */

function footmanCoat() {
  const f = forge({ K, x: 13, y: [-4, 30], z: [-11, 13] });
  const R = prof([-3.6, 7.2], [1, 6.2], [9, 7.6], [18, 9.4], [22, 8], [24.4, 4.6]);
  turned(f, -3.6, 24.4, R, (y, a) => {
    const w = Math.abs(a);
    const open = 0.34 + Math.max(0, y - 10) * 0.028 + Math.max(0, 4 - y) * 0.05;
    if (w < open) return w < 0.06 ? tone(C.silverDim, 0.9) : noise(a * 9, y, 0, 2.3, 51) > 0.72 ? C.silverMid : C.linen;
    if (w < open + 0.17) return met(C.silverHi);
    // The seams at the sides, and braid across the breast.
    if (w < 1.3 && y > 5 && y < 19 && wrapT(y - 5, 4.6) < 1.15) return met(C.silverMid);
    if (Math.abs(w - 1.95) < 0.07) return C.velvetLo;
    return wine(w > 2.2 ? -0.1 : 0.2 - Math.abs(y - 14) * 0.02, w < 1.3 ? 1.06 : 0.96);
  }, { flat: 0.76 });
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) rivet(f, k * 4.7, 7 + i * 4.6, 6.6 - (i ? 0 : 0.5), 0.95);
  for (let i = 0; i < 4; i++) rivet(f, 0, 2 + i * 3.4, 5.6 + i * 0.42, 0.75, C.velvetHi, C.velvet);
  // The collar stands up behind the head.
  turned(f, 21.6, 28.4, (y) => 6.2 + (y - 21.6) * 0.16, (y, a, q) => (Math.abs(a) < 0.62 || q < 0.72 ? null : y > 27.2 || Math.abs(a) < 0.78 ? met(C.silverHi) : C.velvetLo), { flat: 0.9 });
  turned(f, 21, 26.6, 4.5, (y) => (y < 25.4 ? C.linen : C.linenHi), { flat: 0.92 });
  // Lace at the throat, fall upon fall.
  for (const [y, z, w] of [[22.6, 5.8, 3.4], [20, 7.4, 3.9], [17.2, 8.2, 3.2], [15, 8.4, 2]]) f.orb(0, y, z, w, 2, 1.8, (dx, dy) => (dy < -0.35 ? C.linenHi : wrapT(dx * 3.2, 1) < 0.28 ? C.linenLo : C.linen), 2.4);
  f.orb(0, 21.6, 9.2, 1.25, 1.5, 1, (dx, dy) => wet(0.7 - Math.hypot(dx, dy) * 0.6));
  // Epaulettes.
  for (const k of [-1, 1]) f.orb(k * 11, 22, 0, 3.6, 1.6, 4.2, (dx, dy, dz) => met(Math.hypot(dx, dz) > 0.76 ? C.silverHi : C.silver));
  return made(f);
}
function footmanHips() {
  const f = forge({ K, x: 10, y: [-10, 3], z: [-10, 10] });
  turned(f, -8, 0, prof([-8, 6.4], [-3, 7], [0, 6.6]), (y, a) => sable(foldAt(6)(y, a) * 0.8), { flat: 0.8 });
  // The points of the waistcoat.
  for (const k of [-1, 1]) f.fill(-9, -8, 2, 9, 2, 8.4, (x, y, z) => {
    const u = x * k;
    if (u < 0.3 || u > 6 || y < -3.2 - (6 - Math.abs(u - 3)) * 0.7) return null;
    const R = 6.4 * Math.sqrt(Math.max(0, 1 - (x / 8.4) ** 2));
    if (Math.abs(z - R) > 0.75) return null;
    return y < -2.2 - (6 - Math.abs(u - 3)) * 0.7 || u < 1.1 ? met(C.silverHi) : noise(x, y, 0, 2.3, 51) > 0.72 ? C.silverMid : C.linen;
  });
  return made(f);
}
/** One tail of the coat, from the small of the back to the calf. */
const footmanTail = (k) => {
  const f = forge({ K, x: 10, y: [-37, 3], z: [-7, 11] });
  f.fill(-7, -36, -6, 7, 2, 10, (x, y, z) => {
    const d = -y, t = Math.max(0, d / 35), u = x * k;
    const inner = -3.6 - t * 0.4, outer = 5.4 + t * 1.3;
    if (u < inner || u > outer) return null;
    // It comes round the hip at the top and swings out at the hem.
    const wrap = Math.max(0, (u - 1) / 5) ** 2 * (5.6 - t * 2);
    const at = -1 - t * t * 2.6 + wrap + Math.sin(u * 1.1 + 0.4) * 0.45 * t;
    const o = z - at;
    if (Math.abs(o) > 0.72) return null;
    const e = Math.min(u - inner, outer - u, 35 - d - Math.abs(u - 1) * 0.3);
    if (e < 0) return null;
    if (o > 0.1 && e > 1) return C.linenLo;
    if (e < 1.1) return met(C.silverHi);
    if (e > 2.1 && e < 2.8) return met(C.silverDim);
    return wine(Math.sin(u * 1.1 + 0.4), 1.02 - t * 0.12);
  });
  for (let i = 0; i < 2; i++) rivet(f, k * 1.2, -2 - i * 4, -2, 1.1);
  return made(f);
};
function footmanHead() {
  const f = forge({ K: 1.35, x: 13, y: [-16, 24], z: [-15, 11] });
  // A long face, a good while dead.
  f.fill(-6, -2.4, -6, 6, 13, 8, (x, y, z) => {
    const v = (y - 6) / 8.2;
    const w = 5.1 * Math.sqrt(Math.max(0, 1 - Math.abs(v) ** 2.6)) * (y < 3 ? 0.7 + (y + 2.4) * 0.055 : 1);
    const front = 5.4 - Math.max(0, -v) * 0.8 - (x / 5.2) ** 2 * 2.6;
    if (Math.abs(x) > w || z > front || z < -5) return null;
    const ax = Math.abs(x);
    if (Math.abs(y - 6.5) < 1.5 - (ax - 2.3) ** 2 * 0.3 && Math.abs(ax - 2.4) < 1.6) {
      // Sunk eyes with a coal in each.
      if (z > front - 1.1) return 0;
      return Math.abs(y - 6.3) < 0.4 && Math.abs(ax - 2.2) < 0.75 ? wet(0.5) : 0x2a1a24;
    }
    if (Math.abs(y - 1.6 + ax * 0.12) < 0.42 && ax < 2.6) return 0x5a1c28;
    if (y > 2 && y < 5 && ax > 2.6 && z > 1) return PALE[0];
    if (Math.abs(y - 8.6 - ax * 0.12) < 0.4 && ax > 0.9 && ax < 4) return PALE[0];
    return z > front - 0.7 && y > 9 ? PALE[2] : PALE[1];
  });
  f.tube([[0, 7.4, 4.8], [0, 4.6, 6.8], [0, 3.6, 5.4]], [0.75, 0.95], (t) => PALE[t > 0.7 ? 0 : 2]);
  for (const k of [-1, 1]) f.orb(k * 5.1, 5.4, -0.6, 0.9, 1.7, 1.3, () => PALE[0]);
  // The wig: swept up off the brow, three rolls over each ear, and a queue in a black bow.
  const comb = (x, y, z) => HAIR[wrapT(Math.atan2(x, 3) * 4 + y * 0.1 + z * 0.1, 1) < 0.24 ? 0 : z > 1 || y > 13 ? 2 : 1];
  f.fill(-8, 2, -9, 8, 20, 6, (x, y, z) => {
    const lift = Math.max(0, y - 8);
    const w = 6.9 * Math.sqrt(Math.max(0, 1 - Math.abs((y - 8.6) / 9.6) ** 2.6));
    const d0 = -7.6 * Math.sqrt(Math.max(0, 1 - ((y - 8) / 10.4) ** 2)), d1 = y < 10 ? -1 : 5.2 - (y - 12) ** 2 * 0.1;
    if (Math.abs(x) > w || z < d0 + (x / 7) ** 2 * 3 || z > d1 - (x / 7) ** 2 * 2.4 || (y < 3.4 && z > -3)) return null;
    return comb(x, y, z + lift * 0.2);
  });
  for (const k of [-1, 1]) for (const [y, r] of [[9.4, 2], [5.6, 2.1], [1.8, 1.9]]) {
    f.tube([[k * 7, y, -5.4], [k * 7.3, y, 2.4]], r, (t, q, x, yy, z) => (t > 0.93 || t < 0.07 ? (q < 0.36 ? HAIR[0] : q > 0.66 ? HAIR[2] : HAIR[1]) : wrapT(t * 5, 1) < 0.16 ? HAIR[0] : yy > y ? HAIR[2] : HAIR[1]), { curve: false });
  }
  f.tube([[0, 3.4, -6.4], [0, -4, -8.8], [0, -13, -8.4]], [2, 1.1], (t) => HAIR[wrapT(t * 7, 1) < 0.22 ? 0 : 1]);
  for (const k of [-1, 1]) {
    f.orb(k * 3.1, 0.8, -8.8, 3, 1.9, 1.1, (dx) => (Math.abs(dx) > 0.8 ? C.clothHi : C.clothLo));
    f.tube([[k * 0.8, 0.4, -9.2], [k * 2.2, -4.4, -9.8]], [0.9, 1.3], () => C.clothLo);
  }
  f.orb(0, 0.8, -9, 1.2, 1.3, 1.3, () => C.clothHi);
  return f.done({ size: S / 1.35 });
}
function footmanSleeve(k) {
  const f = forge({ K, x: 8, y: [-15, 6], z: [-7, 7] });
  const fold = foldAt(4, 1);
  turned(f, -14, 1, prof([-14, 3.7], [-6, 4], [1, 4.5]), (y, a) => wine(fold(y, a)));
  f.orb(0, 0.4, 0, 5, 4.2, 5, (dx, dy) => (dy > 0.3 ? met(C.silver) : wine(0.2)));
  // The fringe of the epaulette.
  turned(f, -5.6, 0.6, 5.5, (y, a, q) => (q < 0.8 || a * k < -0.7 || a * k > 3 ? null : wrapT(a * 3.6, 1) < 0.34 ? null : met(y > -0.8 ? C.silverHi : wrapT(y, 2) < 0.6 ? C.silverDim : C.silverMid)));
  return made(f);
}
const glove = (i) => [C.linenLo, C.linen, C.linenHi][i];
function footmanForearm(k, grip) {
  const f = forge({ K, x: 7, y: [-20, 4], z: [-7, 7] });
  const fold = foldAt(4, 1);
  f.orb(0, 0, 0, 3.7, 3.7, 3.7, () => C.velvetLo);
  turned(f, -9, 0, prof([-9, 3.4], [0, 3.6]), (y, a) => wine(fold(y, a)));
  // The cuff, turned back and buttoned, and lace out of it.
  turned(f, -10.4, -4.6, (y) => 4.8 + (-4.6 - y) * -0.05 + (y > -5.8 ? 0.3 : 0), (y, a) => (y > -5.6 || y < -9.4 ? met(C.silverHi) : C.linenLo));
  for (const z of [-2, 2]) rivet(f, k * 4.7, -7.4, z, 0.9);
  turned(f, -12.2, -10, (y, a) => 3.5 + (-10 - y) * 0.5 + 0.35 * Math.cos(a * 9), (y, a) => (Math.cos(a * 9) < -0.4 ? C.linenLo : C.linenHi));
  void grip;
  fist(f, k, glove, -13.6);
  return made(f);
}
function footmanThigh() {
  const f = forge({ K, x: 7, y: [-23, 3], z: [-7, 7] });
  const fold = foldAt(5, 1);
  turned(f, -21.4, 1.4, prof([-21.4, 3.7], [-12, 4.7], [-2, 5], [1.4, 3.6]), (y, a) => (Math.abs(Math.abs(a) - 1.57) < 0.13 ? met(C.silverMid) : sable(fold(y, a), 1.05)));
  return made(f);
}
function footmanShin(k) {
  const f = forge({ K, x: 7, y: [-22.4, 4], z: [-7, 11] });
  turned(f, -19, 1.4, prof([-19, 2.6], [-13, 3.1], [-6, 4.1], [-1, 3.6], [1.4, 3]), (y, a) => (Math.abs(a - k * 1.5) < 0.11 && y < -8 ? C.silverMid : tone(Math.abs(a) > 1.9 ? C.linenLo : C.linenHi, 0.98)), { cz: (y) => (y < -3 ? -0.5 : 0) });
  turned(f, -2.8, 0, 4.4, (y) => (y < -2 || y > -0.7 ? met(C.silverHi) : C.velvet));
  f.block(k * 4.2, -1.4, 0.6, 0.9, 1.5, 1.7, () => met(C.silverHi), 0.5);
  // The shoe: a red heel, a high tongue and a buckle on it.
  f.fill(-3.8, -22, -4.4, 3.8, -16.4, 9.8, (x, y, z) => {
    const w = z > 3 ? 3.3 * Math.sqrt(Math.max(0, 1 - ((z - 3) / 6.6) ** 2)) : 3.2;
    const h = z < 2 ? -17.2 : -18.2 - (z - 2) * 0.22;
    if (Math.abs(x) > w || y > h) return null;
    if (y < -20 && z < -0.6) return C.velvet;
    if (y < -20 && z < 1.2) return null;
    return y < -21.1 ? C.clothLo : z > 5 && y > -19.8 ? C.clothHi : C.cloth;
  });
  f.block(0, -17.4, 3.6, 2, 1.7, 0.8, (x, y) => (Math.abs(x) > 1.2 || Math.abs(y + 17.4) > 0.9 ? met(C.silverHi) : C.clothLo), 0.4);
  return made(f);
}
function footmanSabre() {
  const f = forge({ K: 1.5, x: [-9, 9], y: 5, z: [-9, 56] });
  f.lathe(-6.4, 4, 1.25, wraps.wind(C.velvet, C.velvetLo, 2.2));
  f.orb(0, 0, -7, 1.9, 1.9, 1.9, (dx, dy, dz) => met(dz < -0.2 ? C.silverMid : C.silverHi));
  f.lathe(3.4, 5, (z) => 3.9 - (z - 3.4) * 0.7, (z, ang, q) => met(q > 0.8 ? C.silverHi : wrapT(ang * 2.6, 1) < 0.2 ? C.silverLo : C.silver));
  f.tube([[3.4, 0, 4], [4.8, 0, -1], [3, 0, -6], [0, 0, -7]], 0.7, () => met(C.silverHi));
  f.blade({ path: [[0, 4], [1, 20], [0.4, 36], [-4.4, 53]], l: prof([0, 1.7], [0.8, 1.6], [1, 0]), r: prof([0, 1.7], [0.7, 2.1], [0.9, 1.7], [1, 0]), h: prof([0, 1], [1, 0.5]), bevel: 1.5 },
    steel({ lo: C.silverLo, base: C.silver, hi: C.silverHi, edge: 0xffffff }, { bevel: 1.1, ridge: false, coat: (p) => (p.t > 0.04 && p.t < 0.62 && Math.abs(p.s + 0.35) < 0.5 ? (wrapT(p.a, 5) < 1.4 ? met(C.silverHi) : met(C.silverLo)) : p.t > 0.86 && p.s > -0.2 ? wet(0.35) : null) }));
  return armed(f);
}
/** Five branches of silver, every candle lit. */
function footmanLights() {
  const f = forge({ K: 1.35, x: 14, y: [-9, 34], z: [-14, 14] });
  turned(f, -7.6, 12, prof([-7.6, 4.4], [-6.4, 3.6], [-4.6, 1.5], [3.4, 1.3], [5, 2.6], [6.6, 1.2], [10, 1.3], [11, 2.3], [12, 1.4]), (y, a) => met(y < -6.6 || Math.abs(y - 5) < 0.6 || y > 10.8 ? C.silverHi : wrapT(a * 1.6, 1) < 0.3 ? C.silverDim : C.silver));
  const cup = (x, y, z, h) => { turned(f, y - 1.4, y + 0.8, prof([-1.4 + y, 0.9], [y, 2.4], [y + 0.8, 2.6]), () => met(C.silverHi), { cx: x, cz: z }); candle(f, x, y + 0.6, z, h); };
  cup(0, 13, 0, 8.4);
  for (const [i, [x, z]] of [[10, 0], [-10, 0], [0, 10], [0, -10]].entries()) {
    f.tube([[0, 5, 0], [x * 0.55, 2.6, z * 0.55], [x, 5, z], [x, 9.4, z]], [1.05, 0.85], (t) => met(wrapT(t * 5, 1) < 0.22 ? C.silverHi : C.silverMid));
    cup(x, 10.6, z, [6.4, 5, 5.6, 6.8][i]);
  }
  return f.done({ size: S / 1.35 });
}

export function footmanExtras(parts, piece) {
  bare(parts, { shoulder: 12.4, hips: 4.2 });
  parts.guard = { rx: 0.1, rz: 0.12, re: -0.7, rb: -0.35, lx: -0.74, lz: 0.3, le: -1.2 };
  parts.reach = [[54, 0]];
  parts.body.add(piece('coat', footmanCoat));
  parts.head.add(piece('head', footmanHead));
  hang(parts.hip, piece, 'hips', footmanHips);
  parts.tails = SIDES.map(([k]) => hang(parts.body, piece, `tail${k}`, () => footmanTail(k), [k * 4.4, 1, -4.6]));
  for (const [k, s] of SIDES) {
    parts[`arm${s}`].add(piece(`upper${s}`, () => footmanSleeve(k)));
    parts[`elbow${s}`].add(piece(`fore${s}`, () => footmanForearm(k, k > 0)));
    parts[`leg${s}`].add(piece('thigh', footmanThigh));
    parts[`knee${s}`].add(piece(`shin${s}`, () => footmanShin(k)));
  }
  parts.sword.add(piece('sabre', footmanSabre));
  parts.upright = hang(parts.handL, piece, 'lights', footmanLights);
}

/* ------------------------------ the Crimson Handmaid ------------------------------ */

/** A bell of black cloth from the waist to the floor, and the apron over the front of it. */
function maidGown() {
  const f = forge({ K, x: 19, y: [-43.4, 3], z: [-19, 19] });
  const fold = foldAt(11, 0.6);
  const R = prof([-43, 17.4], [-34, 16], [-22, 14], [-10, 10.8], [-2, 6.6], [2, 5.6]);
  turned(f, -43, 2, (y, a) => R(y) * (1 + 0.055 * Math.min(1, -y / 20 + 0.1) * fold(y, a)), (y, a, q) => {
    if (q < 0.86 && y < -9) return 0;
    const u = fold(y, a), w = Math.abs(a), t = -y / 43;
    if (y > -0.4) return met(C.silverMid);
    // The apron, with a frill round it. It has been used.
    const half = 0.72 + 0.1 * Math.min(1, t * 2);
    if (w < half && y > -36) {
      const e = Math.min((half - w) * R(y), y + 36);
      // Where she has wiped her hands: runs of it, long and thin.
      const s1 = Math.floor((a * R(y)) / 1.7), run = noise(s1, 0, 0, 1, 61), top = -12 - noise(s1, 1, 0, 1, 62) * 12;
      if (e > 1.6 && run > 0.52 && y < top && y > top - 3 - run * 9) return y > top - 1.6 ? C.velvetMid : C.velvet;
      return e < 1.5 ? (wrapT(a * R(y) + y, 2.1) < 0.7 ? C.linenLo : C.linenHi) : white(u * 0.8);
    }
    if (y < -40.6) return u > -0.2 ? C.velvet : C.velvetLo;
    if (Math.abs(y + 37) < 0.7) return C.velvetMid;
    return sable(u, 1.06 - t * 0.1);
  }, { flat: 0.96, wide: 18.6 });
  return made(f);
}
function maidBody() {
  const f = forge({ K, x: 13, y: [-3, 28], z: [-14, 11] });
  turned(f, -2, 23.6, prof([-2, 5.8], [1.6, 5.1], [9, 6.6], [16, 8.2], [21, 7.6], [23.6, 4]), (y, a) => {
    const w = Math.abs(a);
    if (y < 1.4) return y > 0.6 ? met(C.silverHi) : C.velvet;
    if (y < 13.4 && w < 0.5 + (y - 2) * 0.034) return w > 0.42 + (y - 2) * 0.034 ? C.linenHi : wrapT(y + w * 4, 3) < 0.9 ? C.velvetHi : C.linen;
    if (w > 0.5 && w < 0.72 && y > 13) return C.linenHi;
    return sable(foldAt(7, 0.2)(y, a) * 0.8);
  }, { flat: 0.8 });
  f.orb(0, 14.6, 4, 6.6, 3.7, 3.7, (dx, dy) => (dy > 0.45 ? C.linenHi : sable(0.1)));
  // A white collar, a stone at the throat, and the bow of the apron behind.
  turned(f, 20.6, 24.6, (y) => 8.2 - (y - 20.6) * 0.95, (y, a) => (y < 21.6 ? (wrapT(a * 5, 1) < 0.3 ? C.linenLo : C.linenHi) : C.linen), { flat: 0.84 });
  turned(f, 23.6, 27, 3, (y) => (y < 24.8 ? C.velvet : PALE[1]));
  f.orb(0, 23.4, 4, 1.4, 1.6, 1.1, (dx, dy) => wet(0.8 - Math.hypot(dx, dy) * 0.6));
  for (const k of [-1, 1]) {
    f.orb(k * 5.4, 2.6, -6.8, 5.2, 3.3, 1.7, (dx, dy) => (Math.hypot(dx, dy) > 0.78 ? C.linenHi : wrapT(dx * 2.6, 1) < 0.24 ? C.linenLo : C.linen));
    f.tube([[k * 11, 22, 0], [k * 6, 23.6, 1], [k * 4, 20, 6]], 0.9, () => C.velvet);
  }
  f.orb(0, 2.6, -7.2, 1.7, 2, 1.8, () => C.linenLo);
  return made(f);
}
/** The ends of the bow, down the back of the gown. */
const maidBow = (k) => {
  const f = forge({ K, x: 5, y: [-31, 2], z: [-12, 3] });
  f.fill(-4, -30, -11, 4, 1, 2, (x, y, z) => {
    const t = -y / 30;
    const w = 2 + t * 1.3;
    if (Math.abs(x) > w || y < -29 + Math.abs(x - k) * 0.9 || Math.abs(z + t * 8.4 + Math.sin(t * 5) * 0.6) > 0.66) return null;
    return Math.abs(x) > w - 0.9 ? C.linenHi : C.linen;
  });
  return made(f);
};
function maidHead() {
  const f = forge({ K: 1.35, x: 11, y: [-4, 23], z: [-13, 11] });
  f.fill(-6, -1.6, -6, 6, 12.6, 7, (x, y, z) => {
    const v = (y - 5.8) / 7.2;
    const w = 5 * Math.sqrt(Math.max(0, 1 - Math.abs(v) ** 2.3)) * (y < 3 ? 0.62 + (y + 1.6) * 0.082 : 1);
    const front = 5 - (x / 5) ** 2 * 2.4 - Math.max(0, 2 - y) * 0.16;
    if (Math.abs(x) > w || z > front || z < -5) return null;
    const ax = Math.abs(x);
    if (Math.abs(y - 1.9) < 0.6 && ax < 1.35 - Math.abs(y - 1.9)) return C.rose;
    if (y > 2.4 && y < 4.4 && ax > 2.6 && z > 1) return PALE[1];
    return PALE[2];
  });
  f.orb(0, 4.2, 4.8, 0.7, 0.9, 1, () => PALE[2]);
  // The ribbon over her eyes, and what has run from under it.
  turned(f, 5.2, 8.4, (y, a) => 5.35 + (Math.abs(a) < 1.6 ? 0.1 : 0.4), (y) => (y > 7.8 || y < 5.8 ? C.velvetLo : wrapT(y, 1.3) < 0.4 ? C.velvet : C.velvetMid), { flat: 1.02 });
  for (const k of [-1, 1]) f.tube([[k * 2.6, 5.4, 4.7], [k * 2.7, 4, 4.4], [k * 2.6, k > 0 ? 1.4 : 2.8, 3.8]], [0.5, 0.3], () => wet(0.4));
  // Black hair parted in the middle and pinned up, a cap of lace on it.
  f.fill(-7, 2, -8, 7, 15, 5.4, (x, y, z) => {
    const d = Math.hypot(x / 6.3, (y - 7.6) / 7, (z + 0.8) / 6.4);
    if (d > 1 || (z > 0.4 && y < 9.4 - Math.abs(x) * -0.1 + (Math.abs(x) > 4.4 ? -6 : 0))) return null;
    return Math.abs(x) < 0.4 && z > 0 ? 0x4a3a44 : wrapT(Math.abs(x) + z * 0.4, 2) < 0.5 ? 0x382e3a : 0x1c161e;
  });
  f.orb(0, 8, -8.2, 4, 4, 3.6, (dx, dy) => (wrapT(Math.atan2(dy, dx) + Math.hypot(dx, dy) * 3, 1.05) < 0.28 ? 0x382e3a : 0x1c161e));
  f.fill(-9, 9, -7, 9, 21, 5, (x, y, z) => {
    // The frill stands up off the brow like a crown.
    const r = Math.hypot(x, z + 1);
    const a = Math.atan2(x, z + 1);
    if (Math.abs(a) > 2.1) return null;
    const lift = 8 - Math.abs(a) * 1.9 + Math.cos(a * 9) * 0.9;
    const h = y - 11.4 + Math.abs(a) * 1.1;
    if (h < 0 || h > lift || Math.abs(r - 6 - h * 0.16 - Math.cos(a * 9) * 0.4) > 0.75) return null;
    return h < 1.3 ? C.velvetMid : h > lift - 1 ? C.linenHi : Math.cos(a * 9) < -0.2 ? C.linenLo : C.linen;
  });
  return f.done({ size: S / 1.35 });
}
/** The ends of the ribbon, loose behind her head. */
const maidRibbon = (k) => {
  const f = forge({ K: 1.35, x: 4, y: [-23, 2], z: [-9, 2] });
  f.tube([[0, 0, 0], [k * 1.2, -7, -3.4], [k * 0.2, -14, -3.6], [k * 1.8, -21, -6]], (t) => 1.1 + t * 0.5, (t, q, x) => (wrapT(t * 5, 1) < 0.3 ? C.velvetLo : C.velvetMid), { flat: 1 });
  return f.done({ size: S / 1.35 });
};
function maidUpper(k) {
  const f = forge({ K, x: 8, y: [-15, 7], z: [-7, 7] });
  // Puffed at the shoulder, then the glove begins.
  f.orb(k * 0.6, -0.6, 0, 5.4, 5.6, 5.4, (dx, dy, dz) => sable(Math.cos(Math.atan2(dx, dz) * 5)));
  turned(f, -7, -5, 3.9, () => C.linenHi);
  turned(f, -14.4, -7, prof([-14.4, 2.8], [-11.6, 3.7], [-11, 3.2], [-7, 3.1]), (y) => (y > -8.2 ? met(C.silverHi) : y > -11.2 ? PALE[2] : y > -12.2 ? C.velvetHi : C.velvetMid));
  return made(f);
}
const redGlove = (i) => [C.velvetLo, C.velvetMid, C.velvetHi][i];
function maidForearm(k, open) {
  const f = forge({ K, x: 6, y: [-21, 6], z: [-6, 8] });
  turned(f, -12, 4.6, prof([-12, 2.1], [-6, 2.7], [0, 3.1], [2.4, 2.7], [4.6, 1]), (y, a) => (Math.abs(a - k * 0.6) < 0.3 ? C.velvetHi : wrapT(y + Math.sin(a) * 1.2, 5) < 0.6 ? C.velvetLo : C.velvetMid));
  if (open) {
    // Flat under a basin, the fingers spread.
    f.block(0, -13.6, 1, 2.6, 1.1, 3, () => C.velvetMid, 0.7);
    for (const x of [-2, 0, 2]) f.tube([[x, -13.7, 3], [x * 1.3, -13.2, 7]], [0.95, 0.7], (t) => (t > 0.7 ? C.velvetHi : C.velvetMid));
  } else fist(f, k, redGlove, -13.5);
  return made(f);
}
/** A silver jug: a narrow foot, a full body, a long lip ahead and a tall handle behind for the hand. Its handle is at the origin. */
function maidEwer() {
  const f = forge({ K: 1.35, x: 9, y: [-15, 19], z: [-5, 25] });
  const R = prof([-13, 4.6], [-11.6, 4.2], [-9.4, 1.8], [-6, 4.6], [-1, 7], [4, 5.6], [8, 3], [11, 3.2], [14, 4.4]);
  turned(f, -13, 14, (y, a) => R(y) + (y > 9 && Math.abs(a) < 0.7 ? (y - 9) * 0.9 * (1 - Math.abs(a) / 0.7) : 0), (y, a, q) => {
    if (y > 10.6 && q < 0.7) return y > 12.4 ? 0 : wet(0.6);
    if (Math.abs(y + 1) < 1) return met(C.silverHi);
    if (y < -11.8 || y > 12.8) return met(C.silverHi);
    if (Math.abs(a) < 0.2 && y > 5 && y < 12) return wet(0.5);
    return y < -1 ? met(wrapT(a * 1.9, 1) < 0.24 ? C.silverLo : C.silverMid) : fluted(a * 6, 4.4, y > 2 ? 1.05 : 1);
  }, { cz: 10, wide: 12 });
  f.tube([[0, 13, 7], [0, 15, 1.4], [0, 7, -1], [0, -3, 0.4], [0, -6, 6]], [1.2, 0.95], (t) => met(wrapT(t * 6, 1) < 0.2 ? C.silverLo : C.silverHi));
  f.orb(0, 2.4, 17, 2, 2.4, 1.4, (dx, dy) => wet(0.9 - Math.hypot(dx, dy) * 0.7));
  return f.done({ size: S / 1.35 });
}
/** The basin on her right hand, full. It is forged about the hand and stays level. */
function maidBasin() {
  const f = forge({ K: 1.35, x: 13, y: [-13, 13], z: [-2, 8] });
  f.lathe(0.6, 6.4, prof([0.6, 4.4], [2, 6.6], [4.4, 9.4], [5.6, 11.6], [6.4, 12]), (z, ang, q) => {
    if (z > 4.6 && q < 0.86) return z > 5.2 ? 0 : wet(1 - q * 0.9);
    return met(q > 0.92 && z > 5.4 ? C.silverHi : wrapT(ang * 2.2, 1) < 0.24 ? C.silverDim : C.silverMid);
  });
  return f.done({ size: S / 1.35 });
}
function maidLeg() {
  const f = forge({ K, x: 4.6, y: [-22.6, 3], z: [-5, 9] });
  turned(f, -20, 2, 2.4, () => C.clothLo);
  f.fill(-3, -22, -3.6, 3, -17, 8, (x, y, z) => {
    const w = z > 2 ? 2.7 * Math.sqrt(Math.max(0, 1 - ((z - 2) / 5.6) ** 2)) : 2.7;
    return Math.abs(x) > w || y > (z < 1 ? -17.6 : -18.8) ? null : y < -21 ? C.velvetLo : C.clothLo;
  });
  return made(f);
}

export function handmaidExtras(parts, piece) {
  bare(parts, { shoulder: 10.4, hips: 3.4 });
  // The basin level at her hip, the jug ready in the other hand.
  parts.guard = { rx: -0.12, rz: 0.34, re: -1.25, rb: 0, lx: -0.3, lz: 0.34, le: -1.05 };
  const K0 = { lean: 0.05, twist: 0, roll: 0, rr: 0, ll: 0, lr: 0, kl: 0, kr: 0, crouch: 0, hx: 0, hy: 0, ...parts.guard };
  parts.poses = {
    P0: { ...K0, hy: -0.3, lean: -0.12, twist: -0.75, lx: -0.35, lz: 0.75, le: -1.5, ll: 0.25, lr: -0.25, hx: 0.06, rx: -0.4 },
    P1: { ...K0, lean: 0.24, twist: 0.5, lx: -1.5, lz: 0.12, le: -0.1, hy: 1.15, ll: -0.2, lr: 0.3, hx: -0.05, rx: 0.05, rz: 0.6 },
  };
  parts.body.add(piece('body', maidBody));
  parts.head.add(piece('head', maidHead));
  parts.gown = hang(parts.hip, piece, 'gown', maidGown);
  parts.hobble = 0.55;
  parts.tails = [];
  for (const [k, s] of SIDES) {
    parts.tails.push(hang(parts.body, piece, `bow${k}`, () => maidBow(k), [k * 2.6, 2, -7.8], [0, 0, k * 0.12]));
    parts.tails.push(hang(parts.head, piece, `ribbon${k}`, () => maidRibbon(k), [k * 1.6, 6.6, -5.4], [0, 0, k * 0.1]));
    parts[`arm${s}`].add(piece(`upper${s}`, () => maidUpper(k)));
    parts[`elbow${s}`].add(piece(`fore${s}`, () => maidForearm(k, k > 0)));
    parts[`knee${s}`].add(piece('leg', maidLeg));
  }
  parts.sword.add(piece('basin', () => maidBasin()));
  // The basin was turned on its own axis: laid over, so that its mouth is up when the hand is level.
  parts.sword.children[parts.sword.children.length - 1].rotation.x = -Math.PI;
  parts.sword.children[parts.sword.children.length - 1].position.y = 3 * S;
  const jug = new THREE.Group();
  parts.handL.add(jug);
  jug.add(piece('ewer', maidEwer));
  jug.userData.muzzle = [0, 13, 18];
  parts.upright = parts.gun = jug;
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
