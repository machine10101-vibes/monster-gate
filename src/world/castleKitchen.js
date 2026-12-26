import { archRing, block, offset, roundPath, wallRound } from './dwarfKit.js';
import { limb, shell } from './formKit.js';
import { barrel } from './furnish.js';
import { hayHeap } from './stableKit.js';
import {
  ASH, BONE, BRICK, EMBER, GILT, JET, LEAF, LINEN, MARBLE, OAK, ROSE, SILVER, SKIN, TAU, UP, VELVET, WAX, Z,
  crescent, go, h1, hash3, lerp3, links, mix, pick, pieces, sawn, shade, steps, stroke, trio, unit,
} from './castleKit.js';

/** The kitchens under Castle Sangrave: the larder's blocks and hooks, casks and ice, the scullery's shelves, its long table and its hearth. */

const [WOOD, IRON, BRASS, CLAY, CLOTH] = [SKIN.WOOD, SKIN.IRON, SKIN.BRASS, SKIN.CLAY, SKIN.CLOTH];
const X = [1, 0, 0];
const COPPER = [0x4a1e12, 0x74301a, 0xa24a28, 0xcc6e40, 0xec9a68];
const OLIVE = [0x37402c, 0x525a34, 0x6c7444, 0x8a8e58, 0xa8a878];
/** Meat: its rind, what is under it, the fat. */
const [RIND, LEAN, FAT] = [0x8a4028, 0xb8584a, 0xe6cdb4];
const TEAL = 0x2a5a4a;

/* ------------------------------------------------------------ what lies about in a larder ------------------------------------------------------------ */

/** A stoneware jar on (x, y, z): `kind` 0 with a wooden lid, 1 tied down under a cloth, 2 a jug with a handle, 3 stopped with a cork. */
function crock(K, x, y, z, r, h, ramp = BONE, kind = 0, { sides = 8 } = {}) {
  const lip = [[r * 0.72, h * 0.9, ramp[3], CLAY], [r * 0.82, h, ramp[4], CLAY]];
  const dip = ramp === MARBLE ? 0x4a68a0 : ramp[1];
  const top = [
    [[r * 0.96, h, OAK[2], WOOD], [r * 0.96, h + 0.035, OAK[4], WOOD], [r * 0.2, h + 0.04, OAK[4], WOOD], [r * 0.24, h + 0.09, OAK[5], WOOD], [0, h + 0.1, OAK[5], WOOD]],
    [[r * 0.98, h * 0.9, LINEN[1], CLOTH], [r * 0.84, h * 0.96, LINEN[3], CLOTH], [r * 0.78, h + 0.03, LINEN[4], CLOTH], [0, h + 0.05, LINEN[4], CLOTH]],
    [[r * 0.66, h, ramp[4], CLAY], [r * 0.6, h * 0.86, ramp[0], CLAY], [0, h * 0.86, 0x1a1210, SKIN.DARK]],
    [[r * 0.46, h, ramp[4], CLAY], [r * 0.46, h + 0.05, OAK[4], WOOD], [0, h + 0.055, OAK[5], WOOD]],
  ][kind];
  K.turn([x, y, z], 'y', [[r * 0.74, 0], [r * 0.97, h * 0.26, ramp[2], CLAY], [r, h * 0.55, ramp[3], CLAY], [r * 0.95, h * 0.68, dip, CLAY], ...lip, ...top], { sides, stuff: CLAY });
  if (kind === 2) K.line([[x + r * 0.7, y + h * 0.88, z], [x + r * 1.4, y + h * 0.84, z], [x + r * 1.42, y + h * 0.56, z], [x + r * 0.95, y + h * 0.4, z]], 0.02, ramp[3], { sides: 4, stuff: CLAY, ends: false });
}
/** A ham by its shank, the middle of it at the frame's origin and the bone up; `cut` shows the lean of it at the thick end. */
const ham = (K, s = 1, k = 0, cut = false) => {
  const rind = (j) => (j % 5 === k % 5 ? 0x9c5a38 : RIND);
  K.turn([0, 0, 0], 'y', [[0, -0.25 * s], ...(cut ? [[0.03 * s, -0.25 * s, BONE[4]], [0.125 * s, -0.25 * s, LEAN]] : []), [0.165 * s, -0.24 * s, FAT], [0.195 * s, -0.1 * s, rind], [0.175 * s, 0.05 * s, rind], [0.095 * s, 0.2 * s, shade(RIND, 0.84)], [0.055 * s, 0.29 * s, shade(RIND, 0.7)]], { sides: 7, stuff: SKIN.LEATHER, squash: 0.84, spin: h1(k, 3) });
  K.turn([0, 0, 0], 'y', [[0.03 * s, 0.28 * s], [0.028 * s, 0.38 * s, BONE[4]], [0.05 * s, 0.42 * s, BONE[5]], [0, 0.46 * s, BONE[5]]], { sides: 4, stuff: SKIN.BONE });
};
/** Sausages, pinched one from the next along `path(t)`: `n` of them. */
const sausages = (K, path, n, r = 0.055) => K.line(steps(n * 3, (t, k) => path((Math.floor(k / 3) + [0, 0.24, 0.76][k % 3]) / n)), (t) => (Math.round(t * n * 3) % 3 ? r : r * 0.3), (t) => (Math.floor(t * n) % 2 ? 0xa84e38 : 0x8c3a30), { sides: 4, stuff: SKIN.LEATHER, ends: false });
/** A pheasant at the frame's origin, lying with its head to +z: `cock` in green and russet, the hen brown. */
function fowl(K, cock) {
  const [back, neck] = cock ? [0x8a4a26, TEAL] : [OAK[5], BONE[1]];
  limb(K, [[0, 0.1, -0.22], [0, 0.12, -0.08], [0, 0.12, 0.08], [0, 0.09, 0.2], [0.02, 0.05, 0.32], [0.05, 0.045, 0.4], [0.07, 0.03, 0.47]], (t) => [0.05, 0.125, 0.13, 0.075, 0.036, 0.046, 0.008][Math.round(t * 6)], (t) => (t < 0.5 ? back : t < 0.6 ? LINEN[3] : t < 0.84 ? neck : GILT[4]), { sides: 6, capA: back, stuff: SKIN.LEAF });
  K.next();
  K.of(SKIN.LEAF, Z);
  for (const s of [-1, 1]) {
    // A wing folded along it, barred; the feet drawn back.
    K.face([[s * 0.1, 0.16, 0.12], [s * 0.145, 0.07, 0.08], [s * 0.12, 0.06, -0.2], [s * 0.05, 0.15, -0.26]], [s, 0.5, 0], shade(back, cock ? 0.7 : 0.8), { rims: [1, 1, 1, 0] });
    K.face([[s * 0.06, 0.13, -0.18], [s * 0.012, 0.13, -0.18], [s * 0.02, 0.05, -0.58]], [s * 0.3, 1, 0], s > 0 ? shade(back, 1.15) : back, { rims: [1, 0, 1] });
    K.bar([s * 0.05, 0.03, -0.14], [s * 0.08, 0.02, -0.34], 0.018, 0.018, GILT[3], { stuff: SKIN.BONE, skip: 'nfa' });
  }
  if (cock) K.face([[0.02, 0.085, 0.4], [0.075, 0.07, 0.39], [0.075, 0.07, 0.44]], UP, ROSE[3], {});
  K.of();
}
/** A cleaver at the frame's origin, standing on its edge along x. */
const cleaver = (K) => {
  sawn(K, [[-0.24, 0], [0.1, 0], [0.12, 0.1], [0.1, 0.25], [-0.2, 0.27], [-0.25, 0.22]], (x, y, d) => [x, y - 0.02, d], -0.014, 0.014, SILVER[3], { stuff: IRON, skip: (k) => k === 0, edge: SILVER[5] });
  K.bar([0.1, 0.17, 0], [0.38, 0.15, 0], 0.045, 0.055, OAK[2], { to: [1.2, 1.2], stuff: WOOD, skip: 'n' });
};
/** A cheese on (x, y, z); `gone` is the share of it cut out, towards the front. */
function cheese(K, x, y, z, r, h, rind, paste, gone = 0, sides = 12) {
  const [from, to] = [0.25 + gone / 2, 1.25 - gone / 2];
  K.turn([x, y, z], 'y', [[r * 0.95, 0], [r, h * 0.2, shade(rind, 0.86)], [r, h * 0.8, rind], [r * 0.94, h, shade(rind, 1.08)], [0, h, shade(rind, 1.14)]], { sides, from, to, stuff: SKIN.BONE });
  if (gone) for (const q of [from, to]) {
    const [c, s] = [Math.cos(q * TAU), Math.sin(q * TAU)];
    K.of(SKIN.BARE).face([[0, 0], [r * 0.96, 0], [r * 0.99, h * 0.5], [r * 0.94, h], [0, h]].map(([e, v]) => [x + c * e, y + v, z + s * e]), q === from ? [s, 0, -c] : [-s, 0, c], paste, { rims: [0, 1, 1, 1, 0] });
    K.of();
  }
}
/** A loaf on (x, y, z), `l` long across x or round, slashed over the top. */
function loaf(K, x, y, z, l, r, k) {
  const c = [COPPER[3], 0xc88848, 0xb8743a][k % 3];
  limb(K, steps(4, (t) => [x + (t - 0.5) * l, y + r * 0.56, z]), (t, q) => r * Math.sin(Math.min(0.97, Math.max(0.03, t)) * Math.PI) ** 0.42 * (Math.cos(q) < 0 ? 0.6 : 1), (t, q, n) => mix(shade(c, 0.76), c, Math.max(0, n[1])), { sides: 7, capA: shade(c, 0.8), capB: shade(c, 0.8), stuff: SKIN.BONE });
  for (let i = -1; i <= 1; i++) {
    const e = r * (i ? 0.82 : 1);
    stroke(K, [[i * l * 0.2 - 0.02, e * 0.45], [i * l * 0.2, 0], [i * l * 0.2 + 0.02, -e * 0.45]], 0.03, (a, b) => [x + a, y + r * 0.56 + e * (0.985 - (Math.abs(b) / e) * 0.24), z + b], UP, 0xf0d49a, { stuff: SKIN.BONE });
  }
}
/** A copper vessel on (x, y, z): `r` across its half and `h` tall, brass at its ears, a lid if it has one. */
function pan(K, x, y, z, r, h, { sides = 9, lid = false, ears = true } = {}) {
  const shut = [[r * 0.98, h, COPPER[2]], [r * 0.6, h + 0.05, COPPER[4]], [0.03, h + 0.06, COPPER[3]], [0.035, h + 0.1, GILT[4]], [0, h + 0.11, GILT[4]]];
  const open = [[r * 0.9, h - 0.005, COPPER[4]], [r * 0.84, h * 0.25, COPPER[1]], [0, h * 0.24, COPPER[1]]];
  K.turn([x, y, z], 'y', [[r * 0.9, 0], [r * 0.96, h * 0.12, COPPER[2]], [r * 0.96, h * 0.86, COPPER[3]], [r * 1.07, h, COPPER[4]], ...(lid ? shut : open)], { sides, stuff: BRASS });
  if (ears) for (const s of [-1, 1]) K.line([[x + s * r * 0.92, y + h * 0.72, z - 0.05], [x + s * (r + 0.075), y + h * 0.74, z - 0.045], [x + s * (r + 0.075), y + h * 0.74, z + 0.045], [x + s * r * 0.92, y + h * 0.72, z + 0.05]], 0.014, GILT[3], { sides: 3, stuff: BRASS, ends: false });
}
/** Boards for a table's top or a shelf, across z from z1 back to z0. */
const planking = (K, x0, x1, y, z0, z1, n, seed, { thick = 0.08, tone = 3, skip = '', both = false } = {}) => K.boards([x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], n, thick, (k) => shade(OAK[tone + (Math.floor(h1(k, seed, 70) * 2))], 0.94 + h1(k, seed, 71) * 0.12), { gap: 0.012, both, skip });

/** A butcher's block four metres by two, thick as a tree: 0 hams and cleavers, 1 game birds and a basket, 2 cheeses and the scales. */
export function buildButcher(kind = 0, seed = kind) {
  const [K, G] = trio(seed + 820);
  const top = 1.06;
  for (const x of [-1.7, 0, 1.7]) {
    for (const z of [-0.72, 0.72]) K.turn([x, 0, z], 'y', [[0.17, 0], [0.17, 0.2, OAK[1]], [0.2, 0.34, OAK[2]], [0.15, 0.4, OAK[2]], [0.2, 0.72, OAK[3]]], { sides: 4, spin: 0.125, stuff: WOOD, smooth: false, grain: 'along' });
    K.bar([x, 0.16, -0.7], [x, 0.16, 0.7], 0.12, 0.1, OAK[1], { stuff: WOOD, skip: 'nf' });
  }
  planking(K, -1.82, 1.82, 0.3, -0.8, 0.8, 5, seed + 3, { thick: 0.07, tone: 2 });
  for (let k = 0; k < 5; k++) crock(K, -1.35 + k * 0.62, 0.3, 0.5 - (k % 2) * 0.24, 0.17, 0.24, k % 2 ? BONE : COPPER, (k + seed) % 4);
  // End grain in squares, scrubbed pale and hollowed where the work is done.
  const [nx, nz] = [12, 6];
  const at = (i, j) => {
    const [x, z] = [-1.96 + (i / nx) * 3.92, -0.96 + (j / nz) * 1.92];
    const e = Math.hypot((x - 0.5) / 1.25, z / 0.78);
    return [x, top - (e < 1 ? 0.055 * (1 - e * e) : 0), z];
  };
  K.of(SKIN.END);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    K.next();
    const worn = Math.max(0, 1 - Math.hypot((i - 7) / 5, (j - 2.5) / 3));
    K.face([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], UP, mix(OAK[5], BONE[3], 0.2 + h1(i * 9 + j, seed, 1) * 0.35 + worn * 0.35), { rims: [-1, -1, -1, -1], stuff: SKIN.BARE });
  }
  K.of();
  for (const s of [-1, 1]) {
    K.box(-1.96, 0.74, s * 0.8, 1.96, top - 0.002, s * 0.96, OAK[3], { stuff: WOOD, skip: s > 0 ? 'fa' : 'fc' });
    K.box(s * 1.8, 0.74, -0.96, s * 1.965, top - 0.001, 0.96, OAK[2], { stuff: WOOD, skip: 'fac' + (s > 0 ? 'd' : 'b') });
    // Bound with iron: a strap round each end and two between.
    for (const x of [0.62, 1.86]) K.box(s * x - 0.055, 0.735, -0.975, s * x + 0.055, top + 0.008, 0.975, JET[4], { stuff: IRON });
  }
  const put = (x, z, yaw, fn) => K.in([x, top, z], yaw, fn);
  if (kind === 0) {
    K.of(CLOTH);
    shell(K, 5, 4, (i, j) => { const p = [-0.45 + (i / 5) * 1.02, 0, -0.44 + (j / 4) * 0.82]; return [p[0] + (h1(i, 5) - 0.5) * 0.06, top - 0.035 + h1(i * 5 + j, seed, 4) * 0.022, p[2] + (h1(j, 6) - 0.5) * 0.06]; }, (i, j) => ((i + j) % 4 ? LINEN[3] : LINEN[2]), { stuff: CLOTH, smooth: 0.4 });
    K.of();
    [[-1.4, -0.5, 0.2], [-1.02, 0.1, -0.35], [-1.5, 0.5, 0.05]].forEach(([x, z, t], k) => K.in([x, top + 0.17, z], { yaw: t, roll: Math.PI / 2 - 0.06 }, () => ham(K, 1.06, k, true)));
    // A round of beef, tied; what has been sliced from it.
    K.turn([0.08, top - 0.03, -0.05], 'y', [[0.24, 0], [0.28, 0.05, 0x7a2c26], [0.28, 0.19, FAT], [0.25, 0.23, 0xf0dcc8], [0, 0.23, LEAN]], { sides: 12, stuff: SKIN.LEATHER });
    for (const y of [0.06, 0.14]) K.turn([0.08, top - 0.03 + y, -0.05], 'y', [[0.276, 0], [0.292, 0.01, LINEN[2]], [0.276, 0.024, LINEN[2]]], { sides: 12, stuff: SKIN.ROPE, smooth: false });
    for (let k = 0; k < 3; k++) K.turn([0.46 + k * 0.1, top - 0.03 + k * 0.014, 0.3 - k * 0.03], 'y', [[0.13, 0], [0.13, 0.025, FAT], [0.11, 0.027, FAT], [0, 0.027, LEAN]], { sides: 8, squash: 0.7, stuff: SKIN.LEATHER });
    put(1.1, 0.42, 0.1, () => cleaver(K));
    put(1.42, -0.3, -0.7, () => cleaver(K));
    sausages(K, (t) => [0.72 + Math.sin(t * 9) * 0.1 + t * 0.62, top + 0.05, -0.7 + Math.cos(t * 9) * 0.1 * (1 - t)], 6);
  } else if (kind === 1) {
    for (let k = 0; k < 5; k++) put(-1.5 + k * 0.42, -0.2 + (k % 2) * 0.24, (h1(k, seed, 7) - 0.5) * 0.4, () => fowl(K, k % 2));
    // A basket of eggs bedded in straw.
    K.turn([1.2, top, 0.1], 'y', [[0.33, 0], [0.38, 0.1, (j) => OAK[j % 2 ? 5 : 3]], [0.42, 0.2, (j) => OAK[j % 2 ? 3 : 5]], [0.45, 0.29, (j) => OAK[j % 2 ? 5 : 3]], [0.48, 0.31, GILT[2]], [0.46, 0.35, GILT[3]], [0.4, 0.32, GILT[2]], [0.38, 0.26, GILT[2], SKIN.STRAW], [0, 0.29, GILT[3], SKIN.STRAW]], { sides: 14, stuff: SKIN.ROPE });
    for (let k = 0; k < 11; k++) { const q = 0.31 * Math.sqrt((k + 0.4) / 11); K.in([1.2 + Math.cos(k * 2.4) * q, top + 0.33, 0.1 + Math.sin(k * 2.4) * q], { yaw: k * 2, pitch: 0.9 }, () => K.orb([0, 0, 0], [0.066, 0.088, 0.066], k % 3 ? BONE[5] : 0xb8d0c0, { rows: 4, sides: 7, stuff: SKIN.BONE })); }
    K.line(steps(8, (t) => [1.2 + Math.cos(t * Math.PI) * 0.44, top + 0.31 + Math.sin(t * Math.PI) * 0.21, 0.1 + Math.sin(t * Math.PI) * 0.4]), 0.026, GILT[2], { sides: 5, stuff: SKIN.ROPE, ends: false });
    put(0.5, 0.62, 0.15, () => cleaver(K));
    // Plucked feathers.
    K.of(SKIN.LEAF);
    for (let k = 0; k < 9; k++) { const [x, z, a] = [-1.6 + h1(k, seed, 8) * 2.1, 0.45 + h1(k, seed, 9) * 0.4, h1(k, seed, 10) * TAU]; const f = [Math.cos(a), 0, Math.sin(a)]; const p = [x, top + 0.008, z]; K.next(); K.face([p, go(go(p, f, 0.08), [-f[2], 0, f[0]], 0.025), go(p, f, 0.17), go(go(p, f, 0.08), [f[2], 0, -f[0]], 0.025)], UP, [OAK[5], TEAL, BONE[4]][k % 3]); }
    K.of();
  } else {
    cheese(K, -1.3, top, -0.2, 0.42, 0.3, GILT[4], WAX[2], 0.16, 18);
    cheese(K, -1.36, top + 0.3, -0.28, 0.29, 0.22, 0xd8803c, 0xf0b868, 0, 14);
    cheese(K, -0.5, top, 0.42, 0.26, 0.2, 0x8a2430, WAX[2], 0.22, 12);
    cheese(K, 0.1, top, -0.56, 0.22, 0.28, BONE[3], WAX[3], 0, 11);
    // The wedge out of the big one, and the wire it was cut with.
    K.of(SKIN.BARE);
    const w = [[-0.86, -0.42], [-0.66, -0.06], [-0.58, -0.34]];
    K.next();
    K.face(w.map(([x, z]) => [x, top + 0.26, z]), UP, WAX[2], { rims: [1, 1, 1] });
    for (let k = 0; k < 3; k++) { const [a, b] = [w[k], w[(k + 1) % 3]]; K.face([[a[0], top, a[1]], [b[0], top, b[1]], [b[0], top + 0.26, b[1]], [a[0], top + 0.26, a[1]]], [a[0] + b[0] + 1.4, 0, a[1] + b[1] + 0.55], k === 1 ? GILT[4] : WAX[2], { rims: [0, 1, 1, 1] }); }
    K.of();
    K.line([[-0.2, top + 0.02, 0.74], [0.02, top + 0.02, 0.66], [0.2, top + 0.02, 0.78], [0.34, top + 0.02, 0.7]], 0.008, SILVER[4], { sides: 3, stuff: IRON, ends: false });
    for (const [x, z] of [[-0.24, 0.75], [0.38, 0.69]]) K.rod([x - 0.02, top + 0.025, z - 0.07], [x + 0.02, top + 0.025, z + 0.07], 0.024, OAK[4], { sides: 5, stuff: WOOD });
    // The scales: a brass foot and pillar, a beam gone down on one side, two pans on their chains.
    K.turn([1.2, top - 0.02, 0], 'y', [[0.22, 0], [0.22, 0.04, GILT[2]], [0.09, 0.09, GILT[3]], [0.045, 0.14, GILT[4]], [0.035, 0.4, GILT[3]], [0.06, 0.44, GILT[4]], [0.03, 0.48, GILT[3]], [0.026, 0.72, GILT[4]], [0.05, 0.76, GILT[4]], [0, 0.82, GILT[5]]], { sides: 9, stuff: BRASS });
    K.line([[0.76, top + 0.62, 0], [0.98, top + 0.71, 0], [1.2, top + 0.7, 0], [1.42, top + 0.78, 0], [1.64, top + 0.76, 0]], (t) => 0.03 - Math.abs(t - 0.5) * 0.03, GILT[4], { sides: 5, stuff: BRASS });
    for (const [x, y] of [[0.76, 0.24], [1.64, 0.38]]) {
      K.turn([x, top + y, 0], 'y', [[0.06, 0], [0.2, 0.055, GILT[3]], [0.17, 0.05, GILT[5]], [0.05, 0.015, GILT[4]], [0, 0.015, GILT[4]]], { sides: 10, stuff: BRASS });
      for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; K.bar([x, top + y + 0.4, 0], [x + Math.cos(a) * 0.185, top + y + 0.05, Math.sin(a) * 0.185], 0.012, 0.012, GILT[2], { stuff: BRASS, skip: 'nf' }); }
    }
    K.turn([0.76, top + 0.255, 0], 'y', [[0.08, 0], [0.08, 0.13, JET[4]], [0.03, 0.15, JET[4]], [0.04, 0.2, JET[5]], [0, 0.21, JET[5]]], { sides: 8, stuff: IRON });
    for (const [x, z, s] of [[1.72, 0.42, 0.07], [1.52, 0.5, 0.055], [1.36, 0.55, 0.04]]) K.turn([x, top, z], 'y', [[s, 0], [s, s * 1.5, JET[4]], [s * 0.4, s * 1.8, JET[4]], [s * 0.5, s * 2.4, JET[5]], [0, s * 2.5, JET[5]]], { sides: 7, stuff: IRON });
  }
  return pieces(K, G);
}

/** A rail of hooks over the floor, `l` metres of it along x at 3 m, hams and strings of sausages on some: it hangs from y 4.4. */
export function buildHookRail(seed = 1, l = 6) {
  const [K, G] = trio(seed + 840);
  const h = l / 2;
  K.box(-h, 3, -0.05, h, 3.13, 0.05, JET[4], { stuff: IRON, skip: 'f' });
  K.box(-h, 3.12, -0.12, h, 3.18, 0.12, JET[3], { stuff: IRON });
  for (const x of [-h + 0.4, 0, h - 0.4]) {
    K.box(x - 0.07, 2.98, -0.135, x + 0.07, 3.21, 0.135, JET[5], { stuff: IRON });
    links(K, [x, 3.2, 0], [x, 4.42, 0], 0.4, JET[3], { thick: 0.12 });
  }
  const n = Math.round(l / 0.56);
  for (let k = 0; k < n; k++) {
    const x = -h + 0.3 + (k / (n - 1)) * (l - 0.6);
    // A butcher's hook over the rail, its point turned up.
    K.line([[x, 3.02, 0.03], [x, 2.7, 0], [x + 0.05, 2.655, 0], [x + 0.1, 2.73, 0.01]], (t) => 0.024 * (1.2 - t * 0.7), SILVER[4], { sides: 3, stuff: IRON, ends: false });
    const d = h1(k, seed);
    const turn = h1(k, seed, 2) * TAU;
    if (d < 0.44) K.in([x, 2.68 - 0.44 * (1.15 + h1(k, seed, 1) * 0.35), 0], { yaw: turn, roll: (h1(k, seed, 3) - 0.5) * 0.1 }, () => ham(K, 1.15 + h1(k, seed, 1) * 0.35, k));
    else if (d < 0.66) sausages(K, (t) => [x + Math.sin(t * TAU) * 0.1 + 0.02, 2.68 - Math.sin(t * Math.PI) ** 0.8 * 0.85, 0.03 + Math.cos(t * Math.PI) * 0.05], 6, 0.054);
    else if (d < 0.86) {
      K.in([x, 2.24, 0], { yaw: turn * 0.2, pitch: -Math.PI / 2 }, () => K.in([0, -0.1, -0.02], Math.PI, () => fowl(K, k % 2)));
      K.bar([x - 0.03, 2.56, 0], [x + 0.03, 2.72, 0], 0.03, 0.03, LINEN[2], { stuff: SKIN.ROPE, skip: 'nf' });
    }
  }
  return pieces(K, G);
}

/** Casks: three on the floor and one on top, or (`kind` 1) two lying in a cradle with a tap in each. */
export function buildCasks(kind = 0, seed = 1) {
  const [K, G] = trio(seed + 860);
  const cask = (k, r, h, sides = 12) => barrel(K, { r, h, wood: OAK[pick([2, 3, 3, 4], k, seed, 1)], hoop: JET[4], lid: OAK[4], sides, bung: false });
  if (kind === 0) {
    const P = [[-0.52, 0, 0.18, 0.46, 0.95], [0.46, 0, 0.3, 0.44, 0.9], [0.06, 0, -0.44, 0.45, 1], [0.05, 0.98, 0.02, 0.4, 0.82]];
    P.forEach(([x, y, z, r, h], k) => {
      K.in([x, y, z], { yaw: h1(k, seed, 2) * TAU, roll: k === 3 ? 0.03 : 0 }, () => cask(k, r, h));
      // A brand on the staves that look forward.
      if (k === (seed % 2 ? 0 : 1)) K.in([x, y + h * 0.52, z], 0.1, () => crescent(K, [0, 0, r * 0.985], X, UP, 0.13, OAK[0], { deep: 0, n: 7, stuff: WOOD }));
    });
    // A cup left on the lid of one.
    K.turn([-0.62, 0.89, 0.3], 'y', [[0.05, 0], [0.065, 0.02, SILVER[2]], [0.06, 0.13, SILVER[3]], [0.05, 0.125, SILVER[4]], [0.045, 0.08, VELVET[1]], [0, 0.08, VELVET[2]]], { sides: 8, stuff: BRASS });
  } else {
    for (const [k, x] of [-0.55, 0.55].entries()) {
      K.in([x, 0.72, 0.7], { yaw: 0, pitch: Math.PI / 2 }, () => K.in([0, 0, 0], h1(k, seed, 2) * TAU, () => { K.in([0, -1.5, 0], 0, () => cask(k, 0.5, 1.5)); }));
      K.in([x, 0.72 + (k ? 0.12 : 0.1), 0.612], 0, () => crescent(K, [0, 0, 0], X, UP, 0.12, OAK[1], { deep: 0, n: 7, stuff: WOOD }));
      // The tap, a cup under it, and what has dripped.
      K.turn([x, 0.44, 0.6], Z, [[0.05, 0], [0.05, 0.05, GILT[2]], [0.032, 0.06, GILT[3]], [0.032, 0.26, GILT[3]], [0, 0.27, GILT[4]]], { sides: 7, stuff: BRASS });
      K.bar([x, 0.44, 0.81], [x, 0.33, 0.83], 0.05, 0.05, GILT[3], { to: [0.8, 0.8], stuff: BRASS, skip: 'n' });
      K.bar([x - 0.09, 0.51, 0.79], [x + 0.09, 0.51, 0.79], 0.03, 0.03, GILT[4], { stuff: BRASS });
      K.bar([x, 0.45, 0.79], [x, 0.51, 0.79], 0.03, 0.03, GILT[3], { stuff: BRASS, skip: 'nf' });
    }
    // The cradle: two beams across, and wedges between the bellies.
    for (const z of [-0.5, 0.4]) {
      K.box(-1.09, 0, z - 0.09, 1.09, 0.2, z + 0.09, OAK[1], { stuff: WOOD });
      for (const x of [-1.05, -0.02, 1.05]) sawn(K, [[-0.13, 0.2], [0.13, 0.2], [0.05, 0.44], [-0.05, 0.44]].map(([a, b]) => [x * 0.96 + a, b]), (a, b, d) => [a, b, z + d], -0.07, 0.07, OAK[2], { skip: (k) => k === 0 });
    }
    K.turn([seed % 2 ? 0.55 : -0.55, 0, 0.83], 'y', [[0.09, 0], [0.12, 0.13, OAK[3]], [0.1, 0.125, OAK[5]], [0.09, 0.08, VELVET[1]], [0, 0.08, VELVET[2]]], { sides: 9, stuff: WOOD, staves: true });
  }
  return pieces(K, G);
}

/** Blocks of ice under straw and sacking, breathing cold. */
export function buildIce(seed = 1) {
  const [K, G] = trio(seed + 880);
  const ice = [0x5a86a8, 0x84b0cc, 0xaed2e4, 0xd4ecf6];
  const S = SKIN.ICE;
  hayHeap(K, 1.12, 0.22, 0.84, seed, { n: 34, sides: 13 });
  const B = [[-0.6, 0.06, 0.1, 0.52, 0.54, 0.6], [0.52, 0.05, 0.02, 0.52, 0.5, 0.64], [-0.1, 0.6, -0.06, 0.56, 0.5, 0.5]];
  B.forEach(([x, y, z, w, h, d], k) => K.in([x, y, z], (h1(k, seed, 9) - 0.5) * 0.12, () => {
    // Sawn square, its edges melted round; paler at the corners, blue in the heart.
    const b = 0.055;
    K.next();
    K.of(S);
    const ring = (e, yy) => [[-w + e, -d + e * 2.2], [-w + e * 2.2, -d + e], [w - e * 2.2, -d + e], [w - e, -d + e * 2.2], [w - e, d - e * 2.2], [w - e * 2.2, d - e], [-w + e * 2.2, d - e], [-w + e, d - e * 2.2]].map(([p, q]) => [p, yy, q]);
    const R = [ring(0.012, 0), ring(0, h * 0.4), ring(0.02, h - b), ring(b + 0.02, h)];
    for (let q = 0; q < 3; q++) for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; const m = lerp3(R[q][i], R[q][j], 0.5); K.face([R[q][i], R[q][j], R[q + 1][j], R[q + 1][i]], [m[0] / w, q === 2 ? 0.6 : 0, m[2] / d], i % 2 ? ice[q ? 1 : 0] : ice[3], { tones: i % 2 ? [0.9, 0.9, 1.1, 1.1] : null, rims: [0, 1, q === 2 ? 1 : 0, 1] }); }
    K.face(R[3], UP, ice[2], { rims: R[3].map(() => 1) });
    K.of();
    // White cracks run into it from the saw.
    for (let c = 0; c < 2; c++) stroke(K, steps(4, (t) => [-w * 0.6 + c * w * 0.8 + t * w * 0.6 + (h1(k * 4 + c, seed, 20 + Math.round(t * 4)) - 0.5) * 0.16, 0.06 + t * (h - 0.16)]), (t) => 0.035 * (1.1 - t * 0.8), (a, q) => [a, q, d + 0.006], Z, ice[3], { stuff: S });
  }));
  // A sack thrown over the top one, hanging down before it.
  const y = 1.115;
  shell(K, 8, 8, (i, j) => { const x = -0.5 + (i / 8) * 0.8 + (h1(j, seed, 14) - 0.5) * 0.06 + j * 0.02; const f = 0.012 + Math.abs(Math.sin(i * 1.3 + seed + j * 0.3)) * 0.045; return j < 5 ? [x, y + (j ? f : 0.004), -0.5 + (h1(i, seed, 13) - 0.5) * 0.1 * (j ? 0 : 1) + j * 0.235] : [x, y - (j - 4) * 0.1 - (j === 8 ? h1(i, seed, 15) * 0.09 : 0), 0.45 + f + 0.02]; }, (i) => BONE[i === 2 || i === 5 ? 1 : 2], { stuff: CLOTH, side: 1, smooth: 0.6 });
  // The tongs that carried them.
  for (const s of [-1, 1]) K.line([[0.62 + s * 0.05, 0.6, 0.3], [0.62 - s * 0.05, 0.585, 0.08], [0.62 - s * 0.16, 0.58, -0.1], [0.62 - s * 0.04, 0.575, -0.24]], 0.018, JET[4], { sides: 4, stuff: IRON });
  return pieces(K, G);
}

/** A hide laced into its frame to dry, leaning back to a wall at -z. */
export function buildHide(seed = 1) {
  const [K, G] = trio(seed + 900);
  const lean = (y) => 0.24 - y * 0.2;
  for (const s of [-1, 1]) K.rod([s * 0.98, 0, lean(0)], [s * 0.94, 2.55, lean(2.55)], [0.075, 0.06], OAK[2], { sides: 6, stuff: SKIN.ROUGH, ends: 'b' });
  for (const y of [0.3, 2.3]) {
    K.rod([-1.08, y, lean(y)], [1.08, y, lean(y)], 0.058, OAK[3], { sides: 6, stuff: SKIN.ROUGH });
    // Lashed at the corners.
    for (const s of [-1, 1]) K.turn([s * 0.96 - 0.05, y, lean(y)], X, [[0.07, 0], [0.1, 0.02, LINEN[1]], [0.1, 0.08, LINEN[2]], [0.07, 0.1, LINEN[1]]], { sides: 6, stuff: SKIN.ROPE });
  }
  const fur = pick([[COPPER[1], COPPER[2], 0xb07850], [JET[1], JET[3], JET[4]], [BONE[1], BONE[2], BONE[3]]], seed, 3);
  // The pelt: four legs drawn out to the corners, the neck above, flanks taken in, darkest down the spine.
  const wide = (v) => 0.47 + Math.abs(v) ** 2.6 * 0.36 + (h1(Math.round(v * 5) + 6, seed, 5) - 0.5) * 0.05;
  const at = (i, j) => {
    const [u, v] = [i / 4 - 1, j / 5 - 1];
    const x = u * wide(v);
    const pull = Math.max(0, 0.5 - Math.abs(u)) * 0.34;
    const y = 1.32 + v * (0.86 - (Math.abs(v) === 1 ? pull * (v > 0 ? 0.5 : 1) : 0));
    return [x, y, lean(y) + 0.02 + (1 - Math.abs(u)) * (1 - v * v) * -0.05];
  };
  const coat = (i, j) => { const e = Math.abs(i - 4) / 4; const q = (hash3(i, j, seed, 1959) - 0.5) * 0.3; return e < 0.2 ? fur[0] : mix(mix(fur[0], fur[1], Math.min(1, e * 1.6 + q)), mix(fur[2], LINEN[3], 0.4), Math.max(0, Math.min(1, (e - 0.55) * 2.2 + q))); };
  shell(K, 8, 10, at, null, { stuff: SKIN.LEATHER, side: -1, smooth: 0.6, paint: coat });
  shell(K, 8, 5, (i, j) => go(at(i, j * 2), Z, -0.025), () => mix(fur[2], BONE[3], 0.5), { stuff: SKIN.LEATHER, side: 1, smooth: 0.6 });
  // Laced all round to the poles.
  const cord = (a, b) => K.bar(a, b, 0.022, 0.022, LINEN[3], { stuff: SKIN.ROPE, skip: 'nfa', up: Z });
  for (let k = 0; k <= 5; k++) for (const s of [-1, 1]) { const p = at(s < 0 ? 0 : 8, k * 2); const y = p[1] + (k === 0 ? -0.08 : k === 5 ? 0.08 : (k % 2 ? 0.07 : -0.05)); cord([s * 0.95, y, lean(y) + 0.02], [p[0] - s * 0.03, p[1], p[2] + 0.01]); }
  for (const i of [1, 3, 5, 7]) for (const j of [0, 10]) { const p = at(i, j); cord([p[0] * 1.06, j ? 2.3 : 0.3, lean(j ? 2.3 : 0.3) + 0.03], [p[0], p[1] + (j ? -0.03 : 0.03), p[2] + 0.01]); }
  return pieces(K, G);
}

/** Shelves on a wall, 2.6 m of them: 0 crocks and jars, 1 copper pans, 2 bottles and flasks that are lit a little, 3 loaves and cheeses. Back to -z. */
export function buildShelves(kind = 0, seed = kind) {
  const [K, G] = trio(seed + 920);
  K.boards([1.26, 0.02, 0], [0, 2.84, 0], [-2.52, 0, 0], 7, 0.04, (k) => OAK[1 + (k % 2)], { gap: 0.014, both: false, skip: 'nfbd' });
  K.next();
  K.of(WOOD).face([[-1.26, 0.02, -0.035], [1.26, 0.02, -0.035], [1.26, 2.86, -0.035], [-1.26, 2.86, -0.035]], Z, OAK[0]);
  K.of();
  for (const s of [-1, 1]) {
    K.box(s * 1.19, 0, -0.1, s * 1.33, 2.86, 0.5, OAK[3], { stuff: WOOD, grain: 'y' });
    K.turn([s * 1.26, 2.86, 0.4], 'y', [[0.05, 0], [0.03, 0.03, OAK[4]], [0.055, 0.08, OAK[4]], [0, 0.13, OAK[5]]], { sides: 6, stuff: WOOD });
  }
  const rows = [0.1, 0.78, 1.42, 2.04, 2.62];
  rows.forEach((y, r) => {
    K.box(-1.2, y - 0.08, -0.02, 1.2, y, 0.54, r === 4 ? OAK[4] : OAK[3], { stuff: WOOD, skip: r ? 'abd' : 'nabd' });
    // A pot hides whoever finds the cobweb behind it.
    for (let x = -1.08, k = 0; x < 1.12; k++) {
      const d = h1(k + r * 13, seed);
      const w = 0.13 + d * 0.07;
      const q = h1(k + r * 13, seed, 6);
      if (r === 0) { if (k < 4) crock(K, -0.9 + k * 0.6, y, 0.22, 0.22, 0.38, k % 2 ? BONE : COPPER, [1, 0, 3, 0][(k + seed) % 4], { sides: 9 }); x += 0.5; continue; }
      if (kind === 0) crock(K, x, y, 0.22, w, 0.2 + h1(k, seed, r) * 0.16, [BONE, COPPER, MARBLE, OLIVE][Math.floor(d * 4)], Math.floor(q * 4));
      else if (kind === 1) pan(K, x, y, 0.22, w * 1.05, 0.2 + d * 0.1, { lid: q > 0.45, ears: q > 0.3, sides: 8 });
      else if (kind === 2) {
        const c = [0x3f9a6a, 0xa83248, 0x5a68c0, 0xc08a30][Math.floor(d * 4)];
        const at = [x, y, 0.22];
        const [e, m] = [w * 0.72, q > 0.5 ? 0.15 : 0.2];
        // A round flask or a square-shouldered bottle, its belly lit; the neck and cork over it.
        const P = q > 0.5 ? [[e * 0.5, 0], [e * 1.15, 0.07, shade(c, 0.8)], [e * 1.1, 0.14, c], [0.045, 0.22, shade(c, 1.2)]] : [[e * 0.9, 0], [e, m, c], [0.045, m + 0.05, shade(c, 1.2)]];
        const lit = d > 0.4;
        (lit ? G : K).turn(at, 'y', P, { sides: 6, stuff: lit ? SKIN.BARE : SKIN.ICE });
        K.turn([x, y + P[P.length - 1][1], 0.22], 'y', [[0.045, 0], [0.04, 0.1, mix(c, 0xffffff, 0.35), SKIN.ICE], [0.03, 0.1, OAK[3]], [0.03, 0.15, OAK[4]], [0, 0.15, OAK[5]]], { sides: 5, stuff: WOOD });
        if (q < 0.3) K.of(CLOTH).face([[-0.045, 0.05], [0.045, 0.05], [0.045, 0.14], [-0.045, 0.14]].map(([a, b]) => [x + a, y + b, 0.22 + e + 0.004]), Z, BONE[4]);
        K.of();
      } else if (d > 0.5) loaf(K, x, y, 0.24, w * 2.1, 0.12, k); else cheese(K, x, y, 0.22, w * 1.05, 0.16, [GILT[4], 0xb87a34, 0x8a2430][Math.floor(q * 3)], WAX[2], q > 0.7 ? 0.2 : 0, 9);
      x += w * 2 + 0.08;
    }
  });
  return pieces(K, G);
}

/** Two metres of the scullery's long table, two across: 0 plates by the hundred, 1 copper and a basin, 2 dough and roots, 3 silver to be cleaned. Runs along x. */
export function buildBench(kind = 0, seed = kind) {
  const [K, G] = trio(seed + 940);
  for (const z of [-0.78, 0.78]) K.turn([0, 0, z], 'y', [[0.13, 0], [0.13, 0.32, OAK[2]], [0.08, 0.36, OAK[2]], [0.13, 0.56, OAK[3]], [0.09, 0.7, OAK[2]], [0.13, 0.76, OAK[3]], [0.13, 0.9, OAK[3]]], { sides: 6, stuff: WOOD, grain: 'along' });
  K.box(-0.07, 0.78, -0.86, 0.07, 0.92, 0.86, OAK[2], { stuff: WOOD, skip: 'f' });
  planking(K, -1, 1, 0.27, -0.8, 0.8, 5, seed + 5, { tone: 2, thick: 0.06 });
  planking(K, -1, 1, 1, -0.96, 0.96, 6, seed + 6, { tone: 3, thick: 0.12, both: true });
  const y = 1;
  const plates = (x, z, n, r = 0.2) => {
    const P = [];
    for (let k = 0; k < n; k++) P.push([r * 0.62, k * 0.075, MARBLE[1]], [r, k * 0.075 + 0.055, k % 3 ? MARBLE[4] : MARBLE[3]]);
    K.turn([x, y, z], 'y', [...P, [r * 0.72, n * 0.075 - 0.024, MARBLE[5]], [r * 0.6, n * 0.075 - 0.04, 0x4a6ab0], [0, n * 0.075 - 0.04, MARBLE[5]]], { sides: 9, stuff: SKIN.MARBLE, spin: h1(n, seed) });
  };
  if (kind === 0) {
    for (const [x, z, n] of [[-0.68, -0.6, 9], [-0.2, -0.64, 13], [0.3, -0.56, 7], [0.76, -0.62, 11], [-0.7, 0.1, 4], [0.72, 0.34, 6]]) plates(x, z, n);
    // A tub of suds, more of them in it, a clout over the side.
    K.turn([0, y, 0.4], 'y', [[0.34, 0], [0.4, 0.24, OAK[3]], [0.37, 0.245, OAK[5]], [0.35, 0.19, OAK[1]], [0, 0.19, 0x8ab4c8, SKIN.BARE]], { sides: 14, stuff: WOOD, staves: true });
    for (const t of [0.05, 0.16]) K.turn([0, y + t, 0.4], 'y', [[0.34 + t * 0.25, 0], [0.362 + t * 0.25, 0, JET[4]], [0.367 + t * 0.25, 0.035, JET[4]]], { sides: 14, stuff: IRON, smooth: false });
    for (let k = 0; k < 9; k++) K.orb([Math.cos(k * 2.4) * 0.26 * Math.sqrt(k / 9), y + 0.2, 0.4 + Math.sin(k * 2.4) * 0.26 * Math.sqrt(k / 9)], 0.05 + h1(k, 2) * 0.05, MARBLE[5], { rows: 2, sides: 6, from: 0.5, stuff: SKIN.BARE });
    K.in([-0.12, y + 0.24, 0.4], { yaw: 0.3, pitch: -0.9 }, () => K.turn([0, 0, 0], 'y', [[0.1, -0.02], [0.17, 0.02, MARBLE[4]], [0.1, 0.005, MARBLE[5]], [0, 0.005, MARBLE[5]]], { sides: 9, stuff: SKIN.MARBLE }));
    shell(K, 4, 6, (i, j) => { const x = 0.16 + i * 0.055; const c = Math.sqrt(Math.max(0, 0.385 ** 2 - x * x)); return [x, [1.17, 1.22, 1.255, 1.24, 1.16, 1.06, 1.01][j] - (i % 2) * 0.012, 0.4 + c + [-0.1, -0.05, 0, 0.035, 0.045, 0.04, 0.1][j] + (i % 2) * 0.02]; }, (i, j) => (j === 4 ? 0x7088b8 : LINEN[3]), { stuff: CLOTH, side: 1, smooth: 0.6 });
  }
  if (kind === 1) {
    pan(K, -0.6, y, -0.4, 0.32, 0.46, { sides: 14, lid: true });
    pan(K, 0.2, y, -0.56, 0.24, 0.34, { sides: 12 });
    pan(K, 0.68, y, 0.1, 0.27, 0.3, { sides: 12 });
    K.turn([-0.3, y, 0.44], 'y', [[0.24, 0], [0.32, 0.09, COPPER[3]], [0.34, 0.1, COPPER[4]], [0.3, 0.085, COPPER[4]], [0.24, 0.02, COPPER[2]], [0, 0.02, 0xd8c8b8, SKIN.BARE]], { sides: 14, stuff: BRASS });
    K.bar([0.0, y + 0.075, 0.44], [0.42, y + 0.1, 0.44], 0.06, 0.03, COPPER[2], { to: [0.8, 1], stuff: BRASS });
    for (let k = 0; k < 4; k++) {
      const x = 0.34 + k * 0.13;
      const c = k % 2 ? OAK[4] : SILVER[4];
      K.bar([x, y + 0.02, 0.56], [x + 0.02, y + 0.02, 0.86], 0.026, 0.02, c, { stuff: k % 2 ? WOOD : BRASS, skip: 'a' });
      K.turn([x - 0.003, y + 0.004, 0.5], 'y', [[0.05, 0], [0.05, 0.03, c], [0.035, 0.028, c], [0, 0.012, shade(c, 0.7)]], { sides: 7, squash: 1.3, stuff: k % 2 ? WOOD : BRASS });
    }
  }
  if (kind === 2) {
    // Flour, the dough under it, the pin.
    K.of(SKIN.BARE);
    K.face(Array.from({ length: 12 }, (_, k) => { const a = -(k / 12) * TAU; const q = 0.85 + h1(k, seed) * 0.3; return [-0.42 + Math.cos(a) * 0.48 * q, y + 0.006, -0.04 + Math.sin(a) * 0.5 * q]; }), UP, LINEN[5]);
    K.of();
    K.turn([-0.44, y, -0.02], 'y', [[0.25, 0], [0.29, 0.05, WAX[2]], [0.24, 0.13, WAX[2]], [0.12, 0.18, WAX[3]], [0, 0.185, WAX[3]]], { sides: 10, squash: 0.84, stuff: SKIN.BARE });
    K.turn([-0.86, y + 0.075, 0.42], unit([1, 0, -0.1]), [[0.02, 0], [0.03, 0.12, OAK[4]], [0.072, 0.13, OAK[5]], [0.072, 0.62, OAK[5]], [0.03, 0.63, OAK[5]], [0.02, 0.76, OAK[4]], [0, 0.76, OAK[4]]], { sides: 8, stuff: WOOD, smooth: false });
    for (let k = 0; k < 10; k++) {
      const [x, z] = [0.34 + (k % 4) * 0.17, -0.6 + Math.floor(k / 4) * 0.2];
      if (k % 3) {
        const c = pick([COPPER[4], 0xb07a94, LEAF[5]], k, seed);
        K.turn([x, y, z], 'y', [[0.03, 0], [0.08, 0.05, shade(c, 0.85)], [0.075, 0.1, c], [0.02, 0.14, c], [0, 0.2, LEAF[5]]], { sides: 6, stuff: SKIN.LEAF });
      } else {
        K.turn([x, y + 0.04, z], unit([0.1, 0, 0.24]), [[0.02, -0.02], [0.045, 0.02, 0xd87a34], [0.03, 0.16, COPPER[4]], [0, 0.26, COPPER[3]]], { sides: 5, stuff: SKIN.LEAF });
        for (const s of [-1, 1]) K.of(SKIN.LEAF).face([[x, y + 0.05, z - 0.01], [x + s * 0.05, y + 0.08, z - 0.13], [x - s * 0.01, y + 0.03, z - 0.14]], UP, LEAF[4 + (s > 0 ? 1 : 0)]);
        K.of();
      }
    }
    loaf(K, 0.58, y, 0.52, 0.52, 0.19, 0);
    K.bar([0.26, y + 0.02, 0.84], [0.5, y + 0.02, 0.84], 0.04, 0.012, SILVER[4], { to: [0.5, 1], up: UP, stuff: IRON, skip: 'a' });
    K.bar([0.14, y + 0.025, 0.84], [0.27, y + 0.025, 0.84], 0.03, 0.03, OAK[2], { up: UP, stuff: WOOD, skip: 'a' });
  }
  if (kind === 3) {
    for (const [x, z, h] of [[-0.72, -0.5, 0.7], [-0.4, -0.66, 0.5], [0.72, -0.5, 0.62]]) {
      K.turn([x, y, z], 'y', [[0.08, 0], [0.05, h * 0.07, SILVER[3]], [0.13, h * 0.28, SILVER[4]], [0.115, h * 0.45, SILVER[3]], [0.045, h * 0.7, SILVER[4]], [0.075, h * 0.94, SILVER[4]], [0.055, h, SILVER[5]], [0.02, h * 1.06, SILVER[4]], [0, h * 1.12, SILVER[5]]], { sides: 9, stuff: BRASS });
      K.line([[x + 0.05, y + h * 0.9, z], [x + 0.2, y + h * 0.84, z], [x + 0.2, y + h * 0.55, z], [x + 0.11, y + h * 0.38, z]], 0.018, SILVER[4], { sides: 4, stuff: BRASS, ends: false });
      K.bar([x - 0.1, y + h * 0.5, z], [x - 0.18, y + h * 0.88, z], 0.05, 0.05, SILVER[3], { to: [0.5, 0.5], stuff: BRASS });
    }
    K.turn([0.15, y, -0.1], 'y', [[0.26, 0], [0.34, 0.06, SILVER[3]], [0.3, 0.055, SILVER[5]], [0.24, 0.025, SILVER[4]], [0, 0.025, SILVER[3]]], { sides: 14, squash: 0.78, stuff: BRASS });
    // The cloth it is rubbed with, and a pot of rouge.
    shell(K, 5, 4, (i, j) => { const e = i % 5 && j % 4 ? 1 : 0; return [-0.8 + i * 0.12 + (h1(j, 3) - 0.5) * 0.05, y + 0.008 + e * (0.03 + h1(i * 4 + j, 5) * 0.07), 0.24 + j * 0.13 + (h1(i, 4) - 0.5) * 0.08]; }, (i, j) => VELVET[(i + j) % 3 ? 3 : 4], { stuff: CLOTH, smooth: 0.5 });
    K.turn([-0.02, y, 0.36], 'y', [[0.05, 0], [0.065, 0.05, MARBLE[3]], [0.055, 0.06, MARBLE[4]], [0, 0.05, ROSE[1]]], { sides: 7, stuff: CLAY });
    for (let k = 0; k < 8; k++) {
      const x = 0.12 + k * 0.095;
      const c = SILVER[k % 2 ? 5 : 3];
      K.bar([x, y + 0.012, 0.82], [x, y + 0.012, 0.58], 0.026, 0.012, c, { to: [0.6, 1], up: UP, stuff: BRASS, skip: 'nfa' });
      if (k % 2) K.of(BRASS).face([[x - 0.01, y + 0.02, 0.58], [x - 0.028, y + 0.02, 0.53], [x - 0.018, y + 0.02, 0.46], [x + 0.018, y + 0.02, 0.46], [x + 0.028, y + 0.02, 0.53], [x + 0.01, y + 0.02, 0.58]], UP, c, {});
      else for (const s of [-1, 0, 1]) K.of(BRASS).face([[x + s * 0.02 - 0.006, y + 0.02, 0.56], [x + s * 0.02 + 0.006, y + 0.02, 0.56], [x + s * 0.02, y + 0.02, 0.45]], UP, c);
      K.of();
    }
  }
  return pieces(K, G);
}

/** The scullery's own hearth: five metres of it, a cauldron on its crane, birds on the spit. The flames are drawn apart, at z 0.5. Back to -z. */
export function buildRange(seed = 1) {
  const [K, G] = trio(seed + 960);
  const front = 1.1;
  block(K, -2.6, 0, -0.4, 2.6, 0.16, 1.7, ASH[3], { b: 0.04 });
  const path = roundPath(1.8, 1.5, { jamb: 2, n: 10, y0: 0.16, flat: 0.5 / 1.8 });
  // Brick, laid in courses; the arch is of stone, and what is behind it black with soot.
  wallRound(K, offset(path, 0.12), -2.5, 2.5, 0.16, 2.5, front, BRICK[0], { stuff: CLAY });
  const mouth = offset(path, 0.2);
  const over = (x) => { let y = 0; for (let k = 0; k < mouth.length - 1; k++) { const [a, b] = [mouth[k], mouth[k + 1]]; if ((a[0] - x) * (b[0] - x) <= 0 && Math.abs(a[0] - b[0]) > 1e-6) y = Math.max(y, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])); } return y; };
  const brick = (r, k) => shade(BRICK[Math.floor(h1(r * 31 + k, seed, 3) * 4)], 0.92 + h1(r * 17 + k, seed, 4) * 0.2);
  K.stones([-2.5, 0.16, front], [5, 0, 0], [0, 2.34, 0], brick, { row: 0.234, long: 0.5, out: 0.022, stuff: CLAY, ends: false, hole: (a, b, c) => b + 0.18 < Math.max(over(a - 2.5), over(c - 2.5), over((a + c) / 2 - 2.5)) });
  archRing(K, path, 0.25, front - 0.3, front + 0.05, [ASH[3], ASH[4], ASH[2]], { proud: 0.02 });
  /** Bricks as they lie in a flat field between four corners (its foot A B, its head D C): one face each, joints and all. */
  const field = (A, B, C, D, out, rows, per) => {
    K.of(CLAY);
    for (let r = 0; r < rows; r++) {
      const at = (x, t) => lerp3(lerp3(A, D, t), lerp3(B, C, t), x);
      for (let k = r % 2 ? -0.5 : 0; k < per; k++) { const [x0, x1] = [Math.max(0, k / per), Math.min(1, (k + 1) / per)]; K.next(); K.face([at(x0, r / rows), at(x1, r / rows), at(x1, (r + 1) / rows), at(x0, (r + 1) / rows)], out, brick(r + 40, Math.ceil(k)), { rims: [-1, -1, -1, -1] }); }
    }
    K.of();
  };
  for (const s of [-1, 1]) field([s * 2.5, 0.16, s > 0 ? front : -0.4], [s * 2.5, 0.16, s > 0 ? -0.4 : front], [s * 2.5, 2.5, s > 0 ? -0.4 : front], [s * 2.5, 2.5, s > 0 ? front : -0.4], [s, 0, 0], 10, 3);
  const back = roundPath(1.6, 1.44, { jamb: 1, n: 8, y0: 0.16, flat: 0.42 / 1.6 });
  const deep = roundPath(1.8, 1.5, { jamb: 1, n: 8, y0: 0.16, flat: 0.5 / 1.8 });
  K.next();
  K.of(CLAY);
  K.face(back.map(([x, y]) => [x, y, -0.24]), Z, 0x140e10);
  for (let k = 0; k < deep.length - 1; k++) {
    const [a, b, c, d] = [deep[k], deep[k + 1], back[k + 1], back[k]];
    K.face([[...a, front - 0.3], [...b, front - 0.3], [...c, -0.24], [...d, -0.24]], [-(a[0] + b[0]), k > 0 && k < deep.length - 2 ? -3 : 0, 0.2], 0x2a1a18, { rims: [1, 1, 0, 1], tones: [1, 1, 0.45, 0.45] });
  }
  K.of();
  // The shelf, and the hood going back as it rises.
  block(K, -2.6, 2.5, -0.4, 2.6, 2.7, 1.4, OAK[3], { b: 0.03, stuff: WOOD, grain: 'x', skip: '' });
  for (const x of [-2.2, -0.75, 0.75, 2.2]) sawn(K, [[front, 2.5], [1.34, 2.5], [1.3, 2.4], [1.18, 2.34], [front, 2.2]], (z, y, d) => [x + d, y, z], -0.07, 0.07, OAK[2], { skip: (k) => k === 0 || k === 4 });
  const [H0, H1] = [[2.3, 1.0], [1.25, 0.25]];
  field([-H0[0], 2.7, H0[1]], [H0[0], 2.7, H0[1]], [H1[0], 4.2, H1[1]], [-H1[0], 4.2, H1[1]], [0, 0.5, 1], 7, 8);
  for (const s of [-1, 1]) field([s * H0[0], 2.7, H0[1]], [s * H0[0], 2.7, -0.4], [s * H1[0], 4.2, -0.4], [s * H1[0], 4.2, H1[1]], [s, 0.6, 0], 7, 2.5);
  K.of(CLAY).face([[-H1[0], 4.2, H1[1]], [H1[0], 4.2, H1[1]], [H1[0], 4.2, -0.4], [-H1[0], 4.2, -0.4]], UP, 0x2a1a18, {});
  K.of();
  // Embers, two logs on the dogs.
  G.of(SKIN.BARE);
  for (let k = 0; k < 26; k++) { const a = k * 2.4; const q = Math.sqrt((k + 0.5) / 26); const [x, z] = [Math.cos(a) * q * 1.4, 0.4 + Math.sin(a) * q * 0.46]; const r = 0.08 + h1(k, seed, 6) * 0.08; G.turn([x, 0.16, z], 'y', [[r, 0], [r * 0.8, r * 0.7, k % 3 ? EMBER : 0xc83a14], [0, r * 0.9, k % 4 ? EMBER : 0xffb040]], { sides: 4, smooth: false, spin: h1(k, seed, 7) }); }
  G.of();
  K.turn([0, 0.165, 0.4], 'y', [[1.5, 0], [1.3, 0.05, 0x241816], [0, 0.07, 0x3a2018]], { sides: 12, squash: 0.36, stuff: SKIN.EARTH });
  for (const [z, l] of [[0.16, 1.2], [0.6, 1.1]]) K.turn([-l, 0.42, z], unit([1, 0, 0.02]), [[0, 0], [0.12, 0, OAK[4], SKIN.END], [0.135, 0.3, OAK[1]], [0.115, l, OAK[0]], [0.13, l * 1.6, OAK[1]], [0.12, l * 2, OAK[1]], [0, l * 2, OAK[4], SKIN.END]], { sides: 7, stuff: SKIN.ROUGH });
  for (const x of [-0.9, 0.9]) { K.bar([x, 0.26, 0], [x, 0.26, 0.88], 0.06, 0.06, JET[3], { stuff: IRON }); K.line([[x, 0.16, 0.86], [x, 0.5, 0.88], [x, 0.66, 0.95], [x, 0.7, 0.88]], (t) => 0.04 * (1.1 - t * 0.5), JET[4], { sides: 5, stuff: IRON }); }
  // The crane, the cauldron on it and what is in it.
  K.rod([-1.6, 0.16, 0.36], [-1.6, 1.86, 0.36], 0.05, JET[3], { sides: 6, stuff: IRON });
  K.bar([-1.62, 1.8, 0.36], [0.1, 1.8, 0.5], 0.06, 0.08, JET[4], { up: UP, stuff: IRON });
  K.bar([-1.6, 1.3, 0.37], [-0.9, 1.78, 0.42], 0.04, 0.05, JET[4], { stuff: IRON, skip: 'nf' });
  const pot = [-0.5, 0.62, 0.46];
  K.line(steps(7, (t) => [pot[0] - Math.cos(t * Math.PI) * 0.45, 1.36 + Math.sin(t * Math.PI) * 0.4, pot[2]]), 0.022, JET[5], { sides: 4, stuff: IRON, ends: false });
  K.turn(pot, 'y', [[0.1, 0.02], [0.34, 0.1, JET[1]], [0.5, 0.34, JET[2]], [0.52, 0.5, JET[3]], [0.44, 0.7, JET[2]], [0.43, 0.76, JET[3]], [0.5, 0.82, JET[4]], [0.46, 0.84, JET[5]], [0.41, 0.77, JET[2]]], { sides: 14, stuff: IRON });
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; K.bar(go(pot, [Math.cos(a), 0, Math.sin(a)], 0.28), go(go(pot, [Math.cos(a), 0, Math.sin(a)], 0.36), UP, -0.14), 0.07, 0.07, JET[2], { to: [0.6, 0.6], stuff: IRON }); }
  G.turn([pot[0], pot[1] + 0.76, pot[2]], 'y', [[0.42, 0], [0.26, 0.012, 0x4c7a30], [0, 0.02, 0x7aa04a]], { sides: 12, stuff: SKIN.BARE });
  for (let k = 0; k < 6; k++) G.orb([pot[0] + Math.cos(k * 2.4) * 0.28 * Math.sqrt(k / 6), pot[1] + 0.77, pot[2] + Math.sin(k * 2.4) * 0.28 * Math.sqrt(k / 6)], 0.035 + h1(k, 9) * 0.035, 0xa4cc62, { rows: 2, sides: 5, from: 0.5, stuff: SKIN.BARE });
  // The spit on its two forks, a handle to it, two birds.
  K.rod([0.26, 1.1, 0.5], [1.72, 1.1, 0.5], 0.026, SILVER[2], { sides: 5, stuff: IRON });
  for (const x of [0.34, 1.52]) { K.rod([x, 0.16, 0.5], [x, 1.02, 0.5], 0.03, JET[4], { sides: 5, stuff: IRON, ends: '' }); for (const s of [-1, 1]) K.bar([x, 1, 0.5], [x, 1.18, 0.5 + s * 0.08], 0.03, 0.03, JET[4], { stuff: IRON, skip: 'n' }); }
  K.line([[1.72, 1.1, 0.5], [1.74, 1.1, 0.5], [1.74, 0.94, 0.56], [1.8, 0.94, 0.56]], 0.022, SILVER[2], { sides: 4, stuff: IRON });
  for (const x of [0.68, 1.16]) {
    limb(K, [[x - 0.2, 1.12, 0.5], [x - 0.1, 1.12, 0.5], [x + 0.04, 1.11, 0.5], [x + 0.17, 1.1, 0.5], [x + 0.22, 1.09, 0.5]], (t) => [0.05, 0.14, 0.17, 0.12, 0.04][Math.round(t * 4)], (t, q, n) => mix(COPPER[1], 0xc87a3a, Math.max(0, 0.5 + n[1] * 0.5)), { sides: 8, capA: COPPER[1], capB: COPPER[1], stuff: SKIN.LEATHER });
    for (const s of [-1, 1]) limb(K, [[x + 0.08, 1.06, 0.5 + s * 0.12], [x + 0.17, 1.13, 0.5 + s * 0.17], [x + 0.27, 1.06, 0.5 + s * 0.12]], (t) => 0.062 - t * 0.04, COPPER[2], { sides: 5, capB: BONE[4], stuff: SKIN.LEATHER });
  }
  // Ladles and skimmers from a rail, a string of onions, pots along the shelf.
  K.bar([-2.34, 2.33, front + 0.06], [-1.24, 2.33, front + 0.06], 0.03, 0.03, JET[4], { stuff: IRON });
  for (let k = 0; k < 6; k++) {
    const x = -2.2 + k * 0.17;
    const c = k % 2 ? COPPER : SILVER;
    K.bar([x, 2.38, front + 0.09], [x, 1.94, front + 0.1], 0.026, 0.016, c[3], { up: Z, stuff: BRASS, skip: 'na' });
    K.turn([x, 1.88, front + 0.06], Z, k % 3 ? [[0.03, 0], [0.075, 0.04, c[2]], [0.065, 0.05, c[4]], [0, 0.02, c[1]]] : [[0.08, 0.03], [0.08, 0.045, c[3]], [0, 0.05, c[4]]], { sides: 7, stuff: BRASS });
  }
  K.line([[2.24, 2.44, front + 0.08], [2.26, 2.1, front + 0.09], [2.23, 1.62, front + 0.08]], 0.02, GILT[2], { sides: 4, stuff: SKIN.ROPE });
  for (let k = 0; k < 7; k++) K.turn([2.24 + (k % 2 ? 0.06 : -0.06), 2.26 - k * 0.11, front + 0.1], 'y', [[0.02, -0.06], [0.075, 0, k % 2 ? 0xb86a30 : COPPER[3]], [0.02, 0.07, k % 2 ? GILT[4] : COPPER[4]]], { sides: 6, stuff: SKIN.LEAF });
  for (let k = 0; k < 9; k++) if (k !== 4) {
    const [x, h] = [-2.2 + k * 0.55, 0.24 + (k % 2) * 0.12];
    if (k % 3 === 0) pan(K, x, 2.7, 1.16, 0.16, h, { lid: k % 2 === 0, sides: 8, ears: false });
    else crock(K, x, 2.7, 1.16, 0.16, h, k % 3 === 1 ? MARBLE : BONE, k % 4, { sides: 7 });
  }
  return pieces(K, G);
}

/** Pans and skimmers hung in a row from a bar on the wall. Hung from y 0; back to -z. */
export function buildPans(seed = 1) {
  const [K, G] = trio(seed + 980);
  K.rod([-1.27, 0, 0.14], [1.27, 0, 0.14], 0.032, JET[4], { sides: 6, stuff: IRON });
  for (const s of [-1, 1]) K.bar([s * 1.2, 0, 0.14], [s * 1.2, 0.05, 0], 0.05, 0.05, JET[3], { stuff: IRON, skip: 'nf' });
  for (let k = 0; k < 5; k++) {
    const x = -1 + k * 0.5;
    const r = 0.23 - k * 0.022;
    const y = -0.48 - r;
    const c = COPPER[k % 2 ? 2 : 3];
    K.in([x, 0, 0.14], { roll: (h1(k, seed) - 0.5) * 0.09 }, () => {
      K.bar([0, 0.05, 0.01], [0, y + r, 0.02], 0.045, 0.022, JET[4], { to: [0.8, 1], up: Z, stuff: IRON, skip: 'a' });
      // Seen from inside: the wall of it, a bright lip, the worn bottom; one of them is a skimmer, all holes.
      K.turn([0, y, -0.07], Z, [[r * 0.9, 0], [r, 0.15, COPPER[2]], [r * 0.93, 0.155, COPPER[4]], [r * 0.82, 0.03, COPPER[1]], [0, 0.03, k % 2 ? COPPER[2] : 0xd8a888]], { sides: 11, stuff: BRASS });
      K.box(-0.05, y + r - 0.05, 0.075, 0.05, y + r + 0.05, 0.095, shade(c, 0.8), { stuff: BRASS, skip: 'na' });
    });
  }
  return pieces(K, G);
}
