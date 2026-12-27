import { GRIM as C } from '../data/grimthresh.js';
import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { SKIN } from './joinery.js';
import { cross, dot, go, len3, lerp3, sub, unit } from './cutKit.js';
import { TAU, UP, along, limb, polar, ribbon, shell } from './formKit.js';
import { lantern, sack } from './furnish.js';

/**
 * What the harvest under the burned tithe barn is made of: oak the fire has eaten, sheaves and corn dollies, gourds with
 * a candle in them, crows, dead corn, sacks, scythes and flails, the red tithe cloth. sheafProps.js puts them together.
 * Drawn with a Joiner (joinery.js), `G` being the Joiner of what glows. Metres, y up; `seed` settles every choice.
 */

export const OAK = [0x74512f, 0x654628, 0x805b36];
export const STRAW = [0xc2943a, 0xd6aa4c, 0xe4c066, 0xcfa046];
export const PALE = [0xdcb866, 0xeccf84, 0xe2c274];
export const RED = [0x7e2f22, 0x92392a, 0x6c271c];
export const MUSTARD = 0xd2a436;
export const FIELD = [0x7a746a, 0x6a645c, 0x8a8478, 0x5e5850];
export const WICKER = [0x5a3818, 0x7a4f26, 0x966434, 0xb07c42];
export const IRON = 0x55504d;
export const G_ORANGE = [0x8a3a0a, 0xcc651c, 0xec8a30];
export const G_PALE = [0xa8935c, 0xdccb92, 0xf0e4b4];
export const G_GREEN = [0x33491f, 0x587438, 0x80994c];
const CORN = { lo: 0x6a5630, mid: 0x9a8248, hi: 0xb49a5a, pale: 0xcfb878, leaf: 0xa89252 };

/** Build with both joiners inside one frame. */
export const both = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));
const luck = (seed, salt) => (k, i = 0) => hash3(k, i, seed, salt);

/* ------------------------------ timber and iron ------------------------------ */

/** How dark charcoal leaves the oak: 0 is sound, 1 burned through. */
export const soot = (e) => 1 - 0.83 * e * e * (3 - 2 * e);

/**
 * A squared timber from a to b, `w` across and `h` deep, `up` the way its depth runs. `burn` (0 to 1, or (t, corner) =>)
 * is how far the fire went: it blackens, its corners are eaten back and the odd crack is still alight. Returns its
 * corners, ring by ring.
 */
export function timber(K, G, a, b, w, h, { up = UP, seed = 1, wood = OAK[seed % 3], burn = 0, sag = 0, step = 0.6, live = 0.3, ends = 'ab' } = {}) {
  const L = len3(sub(b, a));
  const f = unit(sub(b, a));
  let u = go(up, f, -dot(up, f));
  if (len3(u) < 0.05) u = go([0, 0, 1], f, -f[2]);
  u = unit(u);
  const s = cross(f, u);
  const n = burn || sag ? Math.max(1, Math.round(L / step)) : 1;
  const fire = (k, j) => clamp(typeof burn === 'function' ? burn(k / n, j) : burn, 0, 1);
  const q = luck(seed, 1201);
  const R = Array.from({ length: n + 1 }, (_, k) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y], j) => {
    const e = fire(k, j);
    const eat = 1 - e * (0.03 + q(k * 4 + j, 1) * 0.2);
    const p = go(go(a, f, (L * k) / n + (k && k < n ? (q(k * 4 + j, 2) - 0.5) * e * step * 0.5 : 0)), UP, -sag * Math.sin((Math.PI * k) / n));
    return go(go(p, s, (x * w * eat) / 2), u, (y * h * eat) / 2);
  }));
  const old = [K.stuff, K.grain];
  const outs = [go([0, 0, 0], u, -1), s, u, go([0, 0, 0], s, -1)];
  K.next();
  K.of(SKIN.WOOD, f);
  for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) {
    const i = (j + 1) % 4;
    const e = [fire(k, j), fire(k, i), fire(k + 1, i), fire(k + 1, j)];
    const m = (e[0] + e[1] + e[2] + e[3]) / 4;
    const P = [R[k][j], R[k][i], R[k + 1][i], R[k + 1][j]];
    K.face(P, outs[j], mix(wood, 0x71675f, m * 0.75), { rims: [0, 1, 0, 1], tones: e.map(soot), end: false });
    // Fire still alive in a crack.
    if (G && j && m > 0.62 && q(k * 4 + j, 3) < live) {
      const on = (t, v) => lerp3(lerp3(P[0], P[1], v), lerp3(P[3], P[2], v), t);
      const v = 0.3 + q(k * 4 + j, 4) * 0.4;
      const pts = [0.08, 0.36, 0.62, 0.94].map((t, x) => on(t, v + (q(k * 16 + j * 4 + x, 5) - 0.5) * 0.3));
      const wide = Math.min(0.03, Math.min(w, h) * 0.07);
      ribbon(G, pts, pts.map(() => outs[j]), (t) => (t < 0.02 || t > 0.98 ? 0 : wide * (0.6 + Math.sin(t * 9 + k) * 0.35)), (t, x) => (x === 1 ? C.flame : C.ember), { lift: 0.008 });
    }
  }
  K.of(SKIN.END, null);
  if (ends.includes('a')) K.face(R[0], go([0, 0, 0], f, -1), shade(wood, 1.12), { rims: [1, 1, 1, 1], tones: R[0].map((_, j) => soot(fire(0, j))) });
  if (ends.includes('b')) K.face(R[n], f, shade(wood, 1.12), { rims: [1, 1, 1, 1], tones: R[n].map((_, j) => soot(fire(n, j))) });
  [K.stuff, K.grain] = old;
  return R;
}

/** Fire damage that comes and goes along a timber, between `lo` and `hi`. */
export const patchy = (seed, lo = 0.2, hi = 1, long = 4) => (t, j) => lo + (hi - lo) * clamp((vnoise(t * long + seed * 3.1, seed * 1.7 + (j > 1 ? 0.6 : 0), 1203) - 0.33) * 3.4, 0, 1);

/** Splinters standing out of a broken end: `R` its four corners, `f` the way it points. */
export function splinters(K, R, f, seed, { n = 6, len = 0.6, color = 0x3a2a1e } = {}) {
  const q = luck(seed, 1204);
  const [w, h] = [len3(sub(R[1], R[0])), len3(sub(R[3], R[0]))];
  for (let k = 0; k < n; k++) {
    const p = lerp3(lerp3(R[0], R[1], 0.15 + q(k, 1) * 0.7), lerp3(R[3], R[2], 0.15 + q(k, 1) * 0.7), ((k + 0.5) / n) * 0.86 + 0.07);
    K.bar(go(p, f, -0.05), go(go(p, f, len * (0.35 + q(k, 2) * 0.65)), UP, (q(k, 3) - 0.5) * 0.1), w * 0.24, h * 0.17, shade(color, 0.8 + q(k, 4) * 0.7), { stuff: SKIN.WOOD, to: [0.2, 0.25], skip: 'n' });
  }
}

/** An iron band about a square post of half width `r` at height y, nailed. */
export function strap(K, [x, y, z], r, { h = 0.14, color = 0x6a3c22 } = {}) {
  const e = r + 0.025;
  K.box(x - e, y - h / 2, z - e, x + e, y + h / 2, z + e, color, { stuff: SKIN.IRON });
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const d of [-0.5, 0.5]) K.turn([x + a * e + (a ? 0 : d * r), y, z + b * e + (b ? 0 : d * r)], [a, 0, b], [[0.03, 0], [0.018, 0.022, IRON], [0, 0.026, IRON]], { sides: 5, stuff: SKIN.IRON });
}

/** An iron candle lantern hanging `drop` below (x, y, z) on a chain. */
export function lamp(K, G, [x, y, z], { w = 0.5, h = 0.8, drop = 0.35, yaw = 0, sides = 4 } = {}) {
  K.chain([[x, y, z], [x, y - drop, z]], Math.min(0.16, w * 0.3), IRON);
  both(K, G, [x, y - drop - h * 1.12, z], yaw, () => {
    lantern(K, G, { w, h, metal: 0x3d3937, cap: 0x4a4542, glass: C.flameHi, sides });
    // The candle's own light, brighter low in the panes.
    G.turn([0, 0, 0], 'y', [[w * 0.54, h * 0.16], [w * 0.565, h * 0.42, C.flameCore]], { sides: 4, spin: 0.125, smooth: false });
  });
}

/**
 * A curved blade: its back along `pts`, its ground edge `wide(t)` away toward `side`. Rusted along the back, bright where
 * it was whetted.
 */
export function blade(K, pts, wide, side, { steel = C.ironHi, seed = 1, thick = 0.014 } = {}) {
  const m = pts.length - 1;
  const n = unit(cross(sub(pts[m], pts[0]), side));
  const rows = pts.map((p, k) => {
    let s = unit(cross(n, sub(pts[Math.min(m, k + 1)], pts[Math.max(0, k - 1)])));
    if (dot(s, side) < 0) s = go([0, 0, 0], s, -1);
    const w = wide(k / m);
    return [p, go(p, s, w * 0.68), go(p, s, w)];
  });
  K.next();
  K.of(SKIN.IRON);
  for (let k = 0; k < m; k++) for (const g of [-1, 1]) {
    const [a, b] = [rows[k], rows[k + 1]];
    const o = go([0, 0, 0], n, g);
    const c = mix(steel, C.rustHi, hash3(k, seed, 1, 1205) * 0.75);
    K.face([go(a[0], o, thick), go(b[0], o, thick), go(b[1], o, thick * 0.7), go(a[1], o, thick * 0.7)], o, c, { rims: [0, 0, 0, 0] });
    K.face([go(a[1], o, thick * 0.7), go(b[1], o, thick * 0.7), b[2], a[2]], o, C.edge, { rims: [0, 0, 1, 0] });
  }
  K.of();
}

/** A scythe, its foot at the origin and its bent snath running up y: two grips, and the long blade reaching to +x and down. */
export function scythe(K, len = 4.4, { reach = len * 0.34, seed = 1 } = {}) {
  const at = (t) => [Math.sin(t * Math.PI) * -len * 0.025, t * len, Math.sin(t * Math.PI * 1.5) * len * 0.02];
  K.line(along(at, 6), 0.048, 0x8a6238, { sides: 6, stuff: SKIN.WOOD });
  for (const t of [0.4, 0.66]) {
    const p = at(t);
    K.rod(p, go(p, [0.8, 0.2, 0.55], 0.3), 0.032, 0x74502c, { sides: 5, stuff: SKIN.WOOD });
    K.turn(go(p, UP, -0.05), 'y', [[0.05, 0], [0.064, 0.015], [0.064, 0.085], [0.05, 0.1]], { sides: 6, color: IRON, stuff: SKIN.IRON });
  }
  K.turn([0, len - 0.26, 0], 'y', [[0.05, 0], [0.068, 0.02], [0.068, 0.24], [0, 0.28]], { sides: 6, color: IRON, stuff: SKIN.IRON });
  blade(K, along((t) => [0.02 + reach * (t - t * t * 0.12), len - 0.06 - reach * t * t * 0.42 + Math.sin(t * Math.PI) * 0.05, 0.03], 7), (t) => reach * 0.17 * (1 - t) ** 0.55 + 0.004, [0, -1, 0], { seed });
}

/** A sickle hung by its point at the origin: the crescent, then its handle below. */
export function sickle(K, s = 1, seed = 1) {
  blade(K, along((t) => [Math.sin(t * 2.9) * 0.44 * s, (-0.1 - (1 - Math.cos(t * 2.9)) * 0.4) * s, 0], 7), (t) => 0.12 * s * Math.sin(Math.PI * clamp(t * 0.92 + 0.06, 0, 1)) + 0.004, [-1, 0, 0], { seed });
  K.rod([0.1 * s, -0.9 * s, 0], [-0.08 * s, -1.42 * s, 0], [0.04 * s, 0.05 * s], 0x7a5630, { sides: 6, stuff: SKIN.WOOD });
}

/** A flail hung by its thong at the origin: the long staff down one side, the beater down the other. */
export function flail(K, len = 1.8) {
  K.line([[-0.06, -0.08, 0], [-0.02, 0.05, 0.03], [0.07, 0.03, 0.02], [0.12, -0.1, 0]], 0.022, 0x5a4230, { sides: 4, stuff: SKIN.LEATHER, ends: false });
  K.rod([-0.06, -0.06, 0], [-0.1, -len, 0.02], 0.036, 0x8a6238, { sides: 6, stuff: SKIN.WOOD });
  K.rod([0.13, -0.08, 0], [0.16, -len * 0.55, 0], [0.05, 0.062], 0x6a482a, { sides: 6, stuff: SKIN.WOOD });
  for (const [x, y] of [[-0.063, -0.14], [0.133, -0.16]]) K.turn([x, y, 0], 'y', [[0.04, 0], [0.068, 0.01], [0.068, 0.07], [0.04, 0.08]], { sides: 6, color: 0x4a3626, stuff: SKIN.LEATHER });
}

/* ------------------------------ straw ------------------------------ */

/** An ear of grain from p toward d. */
export function ear(K, p, d, len, r, color = C.grain) {
  K.turn(p, d, [[r * 0.35, 0], [r, len * 0.28, shade(color, 0.92)], [r * 0.8, len * 0.62, color], [0, len, C.grainHi]], { sides: 4, stuff: SKIN.STRAW, smooth: false, grain: 'along' });
}

/** A bound sheaf standing on the origin, `len` tall to its ears and `r` thick at the foot: `butt` closes its cut end. */
export function sheaf(K, { len = 1.5, r = 0.3, seed = 1, ears = 9, sides = 9, tie = 0.42, butt = false, tones = STRAW, band = C.twine } = {}) {
  const q = luck(seed, 1206);
  const neck = r * 0.58;
  const c = (j) => tones[(j * 7 + seed) % tones.length];
  K.turn([0, 0, 0], 'y', [...(butt ? [[0, len * 0.02], [r * 0.92, 0, shade(tones[0], 0.82)]] : [[r * 0.92, 0]]), [r * 0.8, len * tie * 0.5, c], [neck, len * tie, c], [r * 0.8, len * 0.68, c], [r * 0.42, len * 0.82, (j) => shade(c(j), 0.9)]], { sides, stuff: SKIN.STRAW, staves: true, grain: 'along', spin: seed * 0.137, smooth: true });
  K.line(Array.from({ length: 8 }, (_, k) => polar((k / 7) * TAU, neck + r * 0.05, len * tie + Math.sin(k * 1.8) * r * 0.05)), r * 0.075, band, { sides: 3, ends: false });
  for (let k = 0; k < ears; k++) {
    const a = k * 2.4 + seed;
    const o = Math.sqrt((k + 0.4) / ears);
    // The outer ones nod.
    const d = unit([Math.cos(a) * o * (0.7 + q(k, 1) * 0.7), 1.05 - o * (0.25 + q(k, 2) * 0.55), Math.sin(a) * o * (0.7 + q(k, 1) * 0.7)]);
    ear(K, polar(a, r * 0.72 * o, len * (0.73 + q(k, 3) * 0.05)), d, len * (0.2 + q(k, 4) * 0.08), r * 0.17, k % 2 ? C.grain : 0xe2be5c);
  }
  // Stalks that have sprung out of the band.
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + seed * 1.3;
    const p = polar(a, r * 0.8, len * (0.1 + q(k, 5) * 0.1));
    K.bar(p, go(p, [Math.cos(a) * 0.7, 0.9 - q(k, 6) * 1.5, Math.sin(a) * 0.7], r * 0.7), r * 0.05, r * 0.05, tones[k % tones.length], { stuff: SKIN.STRAW, skip: 'nf' });
  }
}

/** A sheaf hung head down on twine, its butt `drop` below `at`. */
export function hungSheaf(K, at, drop, len, r, seed) {
  K.line([at, go(at, UP, -drop * 0.5), go(at, UP, -drop - len * 0.1)], 0.016, C.twine, { sides: 3, ends: false });
  K.in(go(at, UP, -drop), { yaw: seed * 1.7, pitch: Math.PI }, () => sheaf(K, { len, r, seed, butt: true, ears: 8, sides: 8 }));
}

/** A corn dolly hung by its head at `at`, `s` metres long: a plaited figure with her arms out and a red girdle. */
export function dolly(K, at, s, seed = 1) {
  K.in(at, { yaw: (hash3(seed, 1, 1, 1207) - 0.5) * 0.5, size: s }, () => {
    K.line([[0, 0.12, 0], [0.03, 0.05, 0], [0, -0.03, 0]], 0.012, C.twine, { sides: 3, ends: false });
    const c = (j) => STRAW[(j * 3 + seed) % 4];
    K.of(SKIN.STRAW);
    K.turn([0, -0.98, 0], 'y', [[0, 0.03], [0.21, 0, shade(STRAW[0], 0.7)], [0.15, 0.22, c], [0.07, 0.46, c], [0.115, 0.6, c], [0.055, 0.7, c]], { sides: 9, staves: true, grain: 'along', stuff: SKIN.STRAW });
    K.orb([0, -0.17, 0], [0.085, 0.12, 0.08], STRAW[2], { rows: 5, sides: 7, stuff: SKIN.STRAW });
    // Plaits wound over the head, and the arms: one bundle bent through.
    K.line([[-0.085, -0.17, 0.02], [-0.05, -0.08, 0.05], [0, -0.05, 0.06], [0.05, -0.08, 0.05], [0.085, -0.17, 0.02]], 0.02, STRAW[0], { sides: 4 });
    K.line([[-0.3, -0.46, 0.03], [-0.2, -0.36, 0.03], [0, -0.315, 0.02], [0.2, -0.36, 0.03], [0.3, -0.46, 0.03]], (t) => 0.038 - Math.abs(t - 0.5) * 0.022, STRAW[1], { sides: 5, stuff: SKIN.STRAW });
    for (const [y, r, tone] of [[-0.53, 0.082, C.patchHi], [-0.29, 0.066, C.patchHi]]) K.turn([0, y, 0], 'y', [[r, 0], [r + 0.012, 0.01], [r + 0.012, 0.04], [r, 0.05]], { sides: 8, color: tone, stuff: SKIN.CLOTH });
    for (const x of [-0.02, 0.03]) K.line([[x, -0.5, 0.08], [x * 2, -0.6, 0.11], [x * 2.6, -0.72, 0.13]], 0.011, C.patchHi, { sides: 3, stuff: SKIN.CLOTH });
    for (let k = 0; k < 5; k++) ear(K, [-0.14 + k * 0.07, -0.94, 0.02], [(k - 2) * 0.16, -1, 0.1], 0.14, 0.022);
  });
}

/** Loose stalks trodden about: `n` of them within `rx` by `rz` of (x, z). */
export function strewn(K, x, z, rx, rz, n, seed, { y = 0.015, long = 0.42, tones = STRAW } = {}) {
  const q = luck(seed, 1208);
  for (let k = 0; k < n; k++) {
    const a = q(k, 1) * TAU;
    const o = Math.sqrt(q(k, 2));
    const [px, pz] = [x + Math.cos(a) * o * rx, z + Math.sin(a) * o * rz];
    const b = q(k, 3) * Math.PI;
    const l = long * (0.5 + q(k, 4) * 0.7) * 0.5;
    const [c, s] = [Math.cos(b), Math.sin(b)];
    K.next();
    K.of(SKIN.STRAW, [c, 0, s]);
    for (const e of [-1, 1]) K.face([[px - c * l, y + 0.026, pz - s * l], [px + c * l, y + 0.026, pz + s * l], [px + c * l - s * 0.02 * e, y, pz + s * l + c * 0.02 * e], [px - c * l - s * 0.02 * e, y, pz - s * l + c * 0.02 * e]], [-s * e, 1, c * e], tones[k % tones.length], { rims: [0, 0, 0, 0] });
  }
  K.of();
}

/** Grain run out on the floor: a low heap about (x, z) that thins to single corns. */
export function grain(K, x, z, r, h, seed) {
  const nu = 12;
  const q = luck(seed, 1209);
  K.of(SKIN.STRAW);
  shell(K, nu, 4, (i, j) => {
    const a = (((i % nu) + nu) % nu / nu) * TAU;
    const t = 1 - j / 4;
    const o = t * r * (0.82 + q(i % nu, 1) * 0.36);
    return [x + Math.cos(a) * o, h * Math.cos((t * Math.PI) / 2) ** 1.3 * (0.94 + q(i % nu, j + 2) * 0.12), z + Math.sin(a) * o];
  }, null, { wrap: true, smooth: 1, stuff: SKIN.STRAW, paint: (i, j) => mix(C.husk, C.grain, clamp(0.35 + j * 0.2 + (q(i % nu, j + 9) - 0.5) * 0.3, 0, 1)) });
  for (let k = 0; k < 14; k++) {
    const a = q(k, 20) * TAU;
    const o = r * (0.9 + q(k, 21) * 0.55);
    K.next();
    const p = [x + Math.cos(a) * o, 0, z + Math.sin(a) * o];
    K.face([go(p, [0.05, 0.012, 0], 1), go(p, [0, 0.03, 0.035], 1), go(p, [-0.05, 0.012, 0], 1), go(p, [0, 0.03, -0.035], 1)], UP, k % 2 ? C.grainHi : C.grain, { rims: [0, 0, 0, 0] });
  }
  K.of();
}

/* ------------------------------ corn ------------------------------ */

/** A long dead leaf from `at` toward `yaw`: it arches up, folds over and hangs, `len` along it and `w` across. */
export function husk(K, at, yaw, len, w, tone, { up = 0.9, down = -1.25, n = 4, turn = 0, stuff = SKIN.STRAW } = {}) {
  const wide = [0.5, 1, 0.86, 0.55, 0.3, 0];
  let p = at;
  K.next();
  const rows = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const e = up + (down - up) * t ** 0.85;
    const a = yaw + turn * t;
    const f = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
    const h = (k === n ? 0 : wide[Math.round(t * 4.4)]) * w * 0.5;
    // The leaf lies over a little on one side as it hangs.
    const s = unit([-Math.sin(a), Math.sin(yaw * 5) * 0.5 * t, Math.cos(a)]);
    rows.push([go(p, s, h), go(p, s, -h), f]);
    p = go(p, f, len / n);
  }
  for (let k = 0; k < n; k++) {
    const [a, b] = [rows[k], rows[k + 1]];
    const q = k === n - 1 ? [a[0], a[1], b[0]] : [a[0], a[1], b[1], b[0]];
    const face = cross(sub(a[1], a[0]), a[2]);
    const out = face[1] >= 0 ? face : go([0, 0, 0], face, -1);
    const c = shade(tone, 1.04 - k * 0.07);
    K.of(stuff, a[2]);
    K.face(q, out, c, { rims: q.map(() => 0) });
    K.face(q, go([0, 0, 0], out, -1), shade(c, 0.66), { rims: q.map(() => 0) });
  }
  K.of();
}

/** A cob from p toward d, `len` long, half out of its papery wrapping. */
export function cob(K, p, d, len = 0.45, { wrap = true, seed = 1 } = {}) {
  const f = unit(d);
  K.turn(p, f, [[len * 0.1, 0], [len * 0.16, len * 0.16, 0xc8902c], [len * 0.155, len * 0.62, C.gourdHi], [len * 0.09, len * 0.9, 0xe0a83c], [0, len, 0xe6bc5c]], { sides: 7, stuff: SKIN.ROPE, grain: 'round' });
  if (!wrap) return;
  const u = unit(cross(f, Math.abs(f[1]) > 0.8 ? [1, 0, 0] : UP));
  const v = cross(f, u);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + seed;
    const o = go(go([0, 0, 0], u, Math.cos(a)), v, Math.sin(a));
    const s = go(go([0, 0, 0], u, -Math.sin(a)), v, Math.cos(a));
    const [a0, a1, a2] = [go(p, o, len * 0.1), go(go(p, f, len * 0.42), o, len * 0.2), go(go(p, f, len * (0.62 + (k % 2) * 0.2)), o, len * 0.36)];
    const q = [[go(a0, s, len * 0.12), go(a0, s, -len * 0.12), go(a1, s, -len * 0.13), go(a1, s, len * 0.13)], [go(a1, s, len * 0.13), go(a1, s, -len * 0.13), a2]];
    K.next();
    K.of(SKIN.STRAW, f);
    for (const g of [1, -1]) for (const c of q) K.face(c, go(go([0, 0, 0], o, g), f, -0.3 * g), shade(CORN.pale, g > 0 ? 1 : 0.72), { rims: c.map(() => 0) });
  }
  K.of();
}

/** One dead stalk of corn from (x, z), `h` tall, leaning by `lx`, `lz` at its head: jointed, leaved, with its tassel. */
export function cornStalk(K, x, z, h, { lx = 0, lz = 0, r = 0.06, seed = 1, leaves = 4, long = 1.1, tassel = 4, cobs = 0 } = {}) {
  const q = luck(seed, 1210);
  const at = (t) => [x + lx * t * t, h * t, z + lz * t * t];
  const tone = [CORN.mid, CORN.hi, CORN.leaf, 0x8c7644][seed % 4];
  const joints = 4;
  const pts = [];
  for (let k = 0; k <= joints; k++) pts.push(at(k / joints));
  K.line(pts, (t) => r * (1 - t * 0.55), (t, j) => shade(tone, j % 2 ? 0.94 : 1.05), { sides: 5, stuff: SKIN.STRAW, ends: false });
  for (let k = 1; k < joints; k++) K.turn(go(at(k / joints), UP, -r * 0.3), 'y', [[r * 0.9, 0], [r * 1.25, r * 0.3], [r * 0.85, r * 0.7]], { sides: 5, color: CORN.lo, stuff: SKIN.STRAW });
  for (let k = 0; k < leaves; k++) {
    const t = 0.24 + (k / leaves) * 0.6;
    husk(K, at(t), seed * 1.9 + k * 2.6 + q(k, 1), long * (0.75 + q(k, 2) * 0.45), 0.15 + q(k, 3) * 0.07, [CORN.leaf, CORN.pale, CORN.hi][(k + seed) % 3], { up: 0.75 + q(k, 4) * 0.4, down: -1.1 - q(k, 5) * 0.4 });
  }
  for (let k = 0; k < tassel; k++) {
    const a = k * 2.4 + seed;
    const p = at(1);
    const o = k ? 0.5 + q(k, 6) * 0.4 : 0.05;
    K.line([p, go(p, [Math.cos(a) * o * 0.5, 0.6, Math.sin(a) * o * 0.5], 0.32), go(p, [Math.cos(a) * o * 1.3, 0.9 - o * 0.5, Math.sin(a) * o * 1.3], 0.5)], (t) => 0.034 - t * 0.026, k % 2 ? CORN.pale : CORN.hi, { sides: 3, stuff: SKIN.STRAW, ends: false });
  }
  for (let k = 0; k < cobs; k++) {
    const a = seed * 2.3 + k * 2.7;
    cob(K, go(at(0.46 + k * 0.12), [Math.cos(a), 0, Math.sin(a)], r * 0.7), [Math.cos(a) * 0.75, 0.8, Math.sin(a) * 0.75], 0.5, { seed: seed + k });
  }
}
export { CORN };

/* ------------------------------ gourds ------------------------------ */

/**
 * A ribbed gourd sitting at `at`, `r` its half width, `pal` its groove, its skin and its crown. `carved` cuts a grin with
 * a candle behind it into the side that looks to +z (turned by `yaw`); `flat` draws it in from front to back.
 */
export function gourd(K, G, at, r, pal, { carved = false, seed = 1, yaw = 0, tall = 0.8, flat = 1, ribs = r > 0.42 ? 10 : 8, stalk = 1 } = {}) {
  const q = luck(seed, 1211);
  const v0 = 0.17 * Math.PI;
  const base = 1 - Math.cos(v0);
  /** On the skin: `a` round it, `v` from its foot (0) over its waist to its crown (π), `lift` proud of it. */
  const spot = (a, v, lift = 0) => {
    const g = Math.abs((((a / TAU) * ribs) % 1 + 1) % 1 - 0.5) * 2;
    const s = Math.sin(v);
    const o = r * s ** 0.78 * (1 - 0.1 * g * g) * (1 + (q(1) - 0.5) * 0.14 * Math.cos(a - seed)) + lift;
    const y = r * tall * (1 - Math.cos(v) - base) - r * 0.26 * clamp((v / Math.PI - 0.72) / 0.28, 0, 1) ** 1.5 - lift * Math.cos(v);
    const [c, z] = [Math.cos(a) * o, Math.sin(a) * o * flat];
    return [at[0] + c * Math.cos(yaw) + z * Math.sin(yaw), at[1] + y, at[2] - c * Math.sin(yaw) + z * Math.cos(yaw)];
  };
  const [nu, nv] = [ribs * 2, 7];
  shell(K, nu, nv, (i, j) => spot(((((i % nu) + nu) % nu) / nu) * TAU, v0 + ((Math.PI - v0) * j) / nv), null, {
    wrap: true, smooth: 0.9, stuff: SKIN.LEAF,
    paint: (i, j) => (i % 2 ? mix(pal[1], pal[2], clamp(j / nv + (q(i, 2) - 0.5) * 0.4, 0, 1)) : mix(pal[0], pal[1], 0.2 + (j / nv) * 0.3)),
  });
  // The dried stalk, splayed where it grips the crown.
  const top = spot(0, Math.PI);
  const b = seed * 2.1;
  K.line([go(top, UP, -r * 0.03), go(top, UP, r * 0.12), go(top, [Math.cos(b) * 0.1, 0.3, Math.sin(b) * 0.1], r), go(top, [Math.cos(b) * 0.3, 0.44, Math.sin(b) * 0.3], r)], (t) => r * (t < 0.1 ? 0.2 : 0.1 - t * 0.02) * stalk, C.stalkHi, { sides: 5, stuff: SKIN.ROUGH });
  if (!carved) return;
  // Each cut is a run of slits [x, lower lip, upper lip]: its pale flesh first, then the light behind it.
  const cut = (cols, fat = 0.045) => {
    const m = cols.length - 1;
    for (let k = 0; k < m; k++) for (const [S, lift, e] of [[K, 0.016, fat], [G, 0.03, 0]]) {
      const p = ([x, lo, hi]) => [spot(Math.PI / 2 - x, lo - e, r * lift), spot(Math.PI / 2 - x, hi + e, r * lift)];
      const grow = (c, end) => (end ? [c[0] + end * e * 0.8, c[1], c[2]] : c);
      const [a0, a1] = p(grow(cols[k], k === 0 ? -1 : 0));
      const [b0, b1] = p(grow(cols[k + 1], k === m - 1 ? 1 : 0));
      const out = [Math.sin(yaw), 0, Math.cos(yaw)];
      S.next();
      if (S === K) S.of(SKIN.BARE).face([a0, b0, b1, a1], out, k % 2 ? 0xe8a850 : 0xdc9640, { rims: [0, 0, 0, 0] });
      else {
        const mid0 = lerp3(a0, a1, 0.45);
        const mid1 = lerp3(b0, b1, 0.45);
        S.face([a0, b0, mid1, mid0], out, C.flameCore);
        S.face([mid0, mid1, b1, a1], out, C.flameHi);
      }
    }
    K.of();
  };
  for (const s of [-1, 1]) {
    const E = [[0.13, 1.8, 1.86], [0.28, 1.72, 2.12], [0.43, 1.74, 2.1], [0.6, 1.86, 1.9]].map(([x, lo, hi]) => [x * s, lo, hi]);
    cut(s < 0 ? E.reverse() : E);
  }
  cut([[-0.09, 1.52, 1.54], [0, 1.48, 1.68], [0.09, 1.52, 1.54]], 0.03);
  const M = [];
  const open = (x) => 0.21 * Math.sqrt(Math.max(0, 1 - (x / 0.86) ** 2));
  const line = (x) => 1.14 + x * x * 0.42;
  const teeth = [[-0.52, -1], [-0.3, 1], [-0.02, -1], [0.27, 1], [0.5, -1]];
  const xs = [-0.84, -0.7, -0.4, -0.14, 0.12, 0.4, 0.66, 0.84];
  for (const [x, side] of teeth) for (const [d, bite] of [[-0.062, 0], [-0.052, 1], [0.052, 1], [0.062, 0]]) M.push([x + d, side, bite]);
  for (const x of xs) M.push([x, 0, 0]);
  cut(M.sort((a, b2) => a[0] - b2[0]).map(([x, side, bite]) => [x, line(x) - open(x) * (side < 0 && bite ? 0.1 : 1), line(x) + open(x) * (side > 0 && bite ? 0.1 : 1)]));
}

/* ------------------------------ crows ------------------------------ */

const CROW = [0x1c1b24, 0x2a2937, 0x3a3a52];
/** A crow at `at` looking along +z (turned by `yaw`), a metre long at size 1: folded wings, a fanned tail, an eye like a coal. */
export function crow(K, G, at, { yaw = 0, size = 1, seed = 1, bow = 0 } = {}) {
  both(K, G, at, { yaw, size, pitch: bow }, () => {
    const body = [[0, 0.21, -0.36, 0.05], [0, 0.27, -0.2, 0.115], [0, 0.32, -0.02, 0.15], [0, 0.38, 0.14, 0.135], [0, 0.47, 0.25, 0.098], [0, 0.54, 0.3, 0.09]];
    K.line(body.map((p) => p.slice(0, 3)), (t) => body[Math.round(t * 5)][3], (t, j) => CROW[(j * 2 + Math.round(t * 5)) % 3 ? 1 : 0], { sides: 7, stuff: SKIN.DARK });
    K.orb([0, 0.57, 0.325], [0.088, 0.088, 0.105], CROW[1], { rows: 5, sides: 7, stuff: SKIN.DARK });
    K.turn([0, 0.565, 0.4], [0, -0.16, 1], [[0.045, 0], [0.036, 0.09, 0x8c8274], [0, 0.23, 0x5e564c]], { sides: 5, stuff: SKIN.BONE });
    for (const s of [-1, 1]) {
      G.orb([s * 0.076, 0.595, 0.365], 0.018, C.crowEye, { rows: 3, sides: 5 });
      // The wing: its coverts, then three rows of flight feathers slipping past each other to the tail.
      for (const [k, P] of [[[0.105, 0.46, 0.16], [0.165, 0.36, 0.13], [0.17, 0.29, -0.1], [0.1, 0.4, -0.16]], [[0.17, 0.33, 0.02], [0.165, 0.24, -0.08], [0.1, 0.19, -0.5], [0.08, 0.27, -0.42], [0.12, 0.38, -0.12]], [[0.12, 0.4, -0.08], [0.15, 0.3, -0.12], [0.05, 0.215, -0.58], [0.03, 0.25, -0.5]]].entries()) {
        const lift = 0.012 * k;
        K.next();
        K.of(SKIN.LEAF, [0, -0.2, -1]).face(P.map(([x, y, z]) => [s * (x + lift), y + lift * 0.4, z]), [s, 0.45, 0], [CROW[2], CROW[1], 0x33334a][k], { rims: P.map(() => 1) });
      }
      K.of(SKIN.BONE);
      K.rod([s * 0.055, 0.22, 0.03], [s * 0.06, 0.015, 0.06], 0.014, 0x4a443c, { sides: 4, ends: '' });
      for (const a of [-0.5, 0.1, 0.6]) K.bar([s * 0.06, 0.012, 0.055], [s * 0.06 + Math.sin(a) * 0.1, 0.008, 0.06 + Math.cos(a) * 0.1], 0.016, 0.016, 0x4a443c, { to: [0.4, 0.6], skip: 'n' });
    }
    for (let k = -1; k <= 1; k++) for (const g of [1, -1]) {
      const y = 0.008 * Math.abs(k);
      K.next();
      K.of(SKIN.LEAF, [k * 0.2, -0.3, -1]).face([[k * 0.03 - 0.035, 0.235 - y, -0.32], [k * 0.03 + 0.035, 0.235 - y, -0.32], [k * 0.11 + 0.05, 0.12 - y, -0.7], [k * 0.11, 0.115 - y, -0.73], [k * 0.11 - 0.05, 0.12 - y, -0.7]], [0, g, g * -0.3], g > 0 ? CROW[1] : CROW[0], { rims: [0, 1, 1, 1, 1] });
    }
    K.of();
  });
}

/* ------------------------------ sacks and cloth ------------------------------ */

const SACK = [0xa88f68, 0x9c8460, 0xb49b72];
/** A grain sack: standing at `at` tied at its neck, or `lying` on its side with its neck toward +z (turned by `yaw`). */
export function sackAt(K, [x, y, z], r, h, { seed = 1, yaw = seed * 1.3, lying = false } = {}) {
  const o = { r, h, cloth: SACK[seed % 3], tie: C.twineLo, seed };
  if (lying) K.in([x, y + r * 0.78, z], { yaw, pitch: Math.PI / 2 - 0.06 }, () => K.in([0, -h * 0.45, 0], 0, () => sack(K, o)));
  else K.in([x, y, z], { yaw, roll: (hash3(seed, 2, 1, 1212) - 0.5) * 0.12 }, () => sack(K, o));
}

/**
 * A tithe banner of barn red in a mustard border, `w` wide and `h` long, hung from a rod whose middle is at `at`, facing
 * +z: a sheaf worked on it, its foot torn into tails.
 */
export function titheBanner(K, at, w, h, seed, { nu = 8, nv = 12, rod = true } = {}) {
  const q = luck(seed, 1213);
  const hem = (u) => 1 - (Math.floor(u * 3.999) % 2 ? 0.05 : 0.14) - q(Math.round(u * nu), 1) * 0.1;
  const spot = (u, v) => {
    const d = v * hem(u) * h;
    return [at[0] + (u - 0.5) * w * (1 - Math.sin(v * 3) * 0.03), at[1] - d, at[2] + Math.sin(u * 13 + seed) * 0.028 * w * (0.4 + v) + Math.sin(d * 1.1 + seed) * 0.03 * v];
  };
  K.cloth(nu, nv, (i, j) => spot(i / nu, j / nv), (i, j) => {
    if (j > 5 && i > 0 && i < nu - 1 && j < nv - 1 && q(i * 31 + j, 2) > 0.95) return null;
    if (j === nv - 1 && i % 3 === 2) return null;
    if (i === 0 || i === nu - 1 || j === 0) return MUSTARD;
    return shade(RED[0], (i % 2 ? 1.12 : 0.98) * (0.96 + q(i * 31 + j, 3) * 0.08) * (j > nv - 3 ? 0.8 : 1));
  }, { out: [0, 0, 1], seams: true });
  // The sheaf: stalks fanned either way from its waist, ears at their heads.
  for (let k = -2; k <= 2; k++) {
    const pts = [0.54, 0.44, 0.4, 0.32, 0.22].map((v, i) => spot(0.5 + k * 0.066 * [1.5, 0.5, 0.42, 0.9, 1.7][i], v - Math.abs(k) * (i > 3 ? -0.02 : i ? 0 : 0.012)));
    ribbon(K, pts, pts.map(() => [0, 0, 1]), (t) => w * (t > 0.72 ? 0.05 : 0.026) * (t > 0.97 ? 0.1 : 1), (t) => (t > 0.74 ? C.grainHi : MUSTARD), { stuff: SKIN.CLOTH, lift: 0.035 });
  }
  const band = [0.36, 0.5, 0.64].map((u) => spot(u, 0.42));
  ribbon(K, band, band.map(() => [0, 0, 1]), w * 0.035, RED[2], { stuff: SKIN.CLOTH, lift: 0.055 });
  if (!rod) return;
  const y = at[1] + 0.06;
  K.rod([at[0] - w * 0.62, y, at[2]], [at[0] + w * 0.62, y, at[2]], 0.05, 0x7a5630, { sides: 6, stuff: SKIN.WOOD });
  for (const e of [-1, 1]) K.turn([at[0] + e * w * 0.62, y, at[2]], [e, 0, 0], [[0.05, -0.03], [0.085, 0.02], [0.05, 0.1], [0, 0.15]], { sides: 6, color: IRON, stuff: SKIN.IRON });
  for (let k = 0; k < 4; k++) K.turn([at[0] + (k / 3 - 0.5) * w * 0.86 - 0.03, y, at[2]], 'x', [[0.052, 0], [0.072, 0.012], [0.072, 0.05], [0.052, 0.062]], { sides: 6, color: MUSTARD, stuff: SKIN.CLOTH });
}

/** Wicker plaited round a line of points: a round thing whose withies pass over and under. */
export function plait(K, pts, r, { sides = 6, tones = [WICKER[1], WICKER[3]], wild = 0.14 } = {}) {
  limb(K, pts, (t, a) => r * (1 + (Math.round(t * (pts.length - 1)) + Math.round((a / TAU) * sides)) % 2 * wild), (t, a, n, k, j) => (((k + j) % 2) ? tones[0] : tones[1]), { sides, stuff: SKIN.ROPE, smooth: 0.5, from: 0.3 });
}
