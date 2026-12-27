import { hash3, mix, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { cross, go, lerp3, sub, unit } from './cutKit.js';
import { shield, skull, IRON_DARK, ROPE_C } from './furnish.js';

/**
 * The warband's camp: huts of crossed logs under stitched hides, a palisade of sharpened trunks, the gate's beam, the
 * standard, the skull totem, the drying frame, the rack of blades. Rough timber, raw hide, rope and bone throughout.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
const LOG = [0x5c3c24, 0x4a301c, 0x6a4629, 0x553722];
const CUT = 0xa9794a;
const HIDE = [0x7d5b43, 0x8a684c, 0x6a4c38, 0x94755a, 0x5a4030];
const FUR = [0x6a5f52, 0x7a6e60, 0x544a40];
const BONE = 0xe6dcc4;
const RED = 0x92281e;
const BLACK = 0x1a120e;

/** A rough trunk from a to b with its sawn or axed ends. */
function log(K, a, b, r, k = 0, { r1 = r * 0.88, sides = 7, ends = 'ab' } = {}) {
  const f = unit(sub(b, a));
  K.turn(a, f, [[r, 0], [(r + r1) / 2 * 1.03, Math.hypot(...sub(b, a)) * 0.5, LOG[k & 3], SKIN.ROUGH], [r1, Math.hypot(...sub(b, a)), LOG[k & 3], SKIN.ROUGH]], { sides, grain: 'along', spin: (k % 5) * 0.03 });
  for (const [e, o, rr, s] of [['a', a, r, -1], ['b', b, r1, 1]]) if (ends.includes(e)) K.disc(o, go([0, 0, 0], f, s), rr, CUT, { sides, stuff: SKIN.END, spin: (k % 5) * 0.03 });
}

/** Turns of rope round a post at p, about the way `f`. */
function lash(K, p, f, r, turns = 3, color = ROPE_C) {
  const o = unit(f);
  for (let k = 0; k < turns; k++) K.turn(go(p, o, (k - (turns - 1) / 2) * r * 0.42), o, [[r, -r * 0.2], [r * 1.2, 0, shade(color, 0.92 + (k % 2) * 0.1), SKIN.ROPE], [r, r * 0.2, shade(color, 0.92 + (k % 2) * 0.1), SKIN.ROPE]], { sides: 7 });
}

/** A crossed lashing where two poles meet at p, its face to `n`. */
function knot(K, p, r, n = [0, 0, 1], color = ROPE_C) {
  const u = unit(cross(UP, n));
  for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) {
    const d = unit(go(UP, u, s));
    const o = go(p, unit(cross(d, n)), k * r * 0.45);
    K.line([go(go(o, d, -r * 1.2), n, -r * 0.3), go(o, n, r * (1.02 + (s > 0 ? 0.12 : 0))), go(go(o, d, r * 1.2), n, -r * 0.3)], r * 0.2, color, { sides: 4, ends: false });
  }
}

/** A stretch of hide pieced from skins, with stitches over its seams. `at(u, v)` for u, v in 0..1. */
function hides(K, nu, nv, at, seed, { out = UP, tones = HIDE, patch = [3, 2], torn = 0.4, stitches = true, back = 0.55 } = {}) {
  const of = (i, j) => {
    const q = Math.floor((i + (Math.floor(j / patch[1]) % 2) * 1.5) / patch[0]);
    return tones[Math.floor(hash3(q, Math.floor(j / patch[1]), seed, 690) * tones.length)];
  };
  const P = (i, j) => {
    const p = at(i / nu, j / nv);
    return j === nv && torn ? go(p, unit(sub(at(i / nu, 1), at(i / nu, 0.9))), (hash3(i, 7, seed, 691) - 0.5) * torn) : p;
  };
  K.cloth(nu, nv, P, of, { stuff: SKIN.LEATHER, seams: true, out, back, thin: 0.018 });
  if (!stitches) return;
  for (let j = 0; j < nv; j++) for (let i = 1; i < nu; i++) {
    if (of(i, j) === of(i - 1, j) || hash3(i, j, seed, 692) > 0.75) continue;
    const [a, b, c] = [P(i, j), P(i, j + 1), P(i + 1, j)];
    const n = unit(cross(sub(b, a), sub(c, a)));
    const o = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? go([0, 0, 0], n, -1) : n;
    const s = unit(cross(sub(b, a), o));
    for (const t of [0.3, 0.72]) {
      const m = go(lerp3(a, b, t), o, 0.008);
      K.bar(go(m, s, -0.035), go(go(m, s, 0.035), unit(sub(b, a)), 0.012), 0.014, 0.012, 0xcdb98e, { up: o, stuff: SKIN.ROPE, skip: 'nf' });
    }
  }
}

/** Crude orc hut: crossed logs on a rubble footing, a sagging hide roof on poles, a horned skull over the door. */
export function buildOrcHut(seed = 1, kind = 'hut') {
  const long = kind === 'long';
  const lean = kind === 'lean';
  const K = new Joiner(seed * 7 + 1);
  const W = (long ? 54 : lean ? 32 : 38) / 16;
  const D = (long ? 38 : lean ? 24 : 30) / 16;
  const H = (lean ? 14 : long ? 20 : 17) / 16;
  const [x, z] = [W / 2, D / 2];
  const doorW = (long ? 8 : 6) / 32;
  const doorH = (lean ? 10 : 13) / 16;
  // Rubble crowded against the foot.
  const round = 2 * (W + D);
  const n = Math.round(round / 0.3);
  for (let k = 0; k < n; k++) {
    const q = (i) => hash3(k, i, seed, 693);
    let t = (k / n) * round;
    let p;
    if (t < W) p = [-x + t, z];
    else if ((t -= W) < D) p = [x, z - t];
    else if ((t -= D) < W) p = [x - t, -z];
    else p = [-x, -z + (t - W)];
    if (Math.abs(p[0]) < doorW + 0.05 && p[1] > 0) continue;
    K.chunk([p[0] * 1.01, 0.06, p[1] * 1.01], [0.15 + q(1) * 0.06, 0.1 + q(2) * 0.07, 0.13 + q(3) * 0.05], [0x6e6a64, 0x5c5954, 0x7b766e][k % 3], { n: 7, seed: k + seed * 50, stuff: SKIN.STONE });
  }
  // Walls: logs laid by turns, notched over each other so their ends stand out at the corners.
  const r = 0.078;
  const rows = Math.round((H - 0.1) / (r * 1.86));
  const step = (H - 0.1) / rows;
  for (let k = 0; k < rows; k++) {
    const y = 0.12 + step * (k + 0.5);
    const e = 0.12 + hash3(k, 1, seed, 694) * 0.09;
    const wob = (hash3(k, 2, seed, 694) - 0.5) * 0.03;
    const side = k * 3 + seed;
    log(K, [-x - e, y, -z + r], [x + e, y + wob, -z + r], r, side);
    const open = y - r < doorH;
    if (open) {
      log(K, [-x - e, y, z - r], [-doorW, y, z - r], r, side + 1);
      log(K, [doorW, y, z - r], [x + e, y + wob, z - r], r, side + 2);
    } else log(K, [-x - e, y, z - r], [x + e, y - wob, z - r], r, side + 1);
    for (const s of [-1, 1]) log(K, [s * (x - r), y + step * 0.5, -z - e * 0.8], [s * (x - r), y + step * 0.5 + wob, z + e * 0.8], r, side + s + 5);
  }
  // Moss and mud packed between them.
  for (const [a, b, o] of [[[-x + r, -z + r], [x - r, -z + r], [0, 0, -1]], [[-x + r, z - r], [-doorW, z - r], [0, 0, 1]], [[doorW, z - r], [x - r, z - r], [0, 0, 1]], [[-x + r, -z], [-x + r, z], [-1, 0, 0]], [[x - r, -z], [x - r, z], [1, 0, 0]]]) {
    K.next();
    K.of(SKIN.EARTH).face([[a[0], 0.05, a[1]], [b[0], 0.05, b[1]], [b[0], H, b[1]], [a[0], H, a[1]]], o, 0x4a3b2a);
  }
  K.of();
  // Posts at the corners, leaning in, lashed at the top.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = [sx * (x + 0.09), 0, sz * (z + 0.09)];
    const t = [sx * (x + 0.03), H + 0.24, sz * (z + 0.03)];
    log(K, f, t, 0.1, sx + sz * 2 + 3 + seed);
    lash(K, lerp3(f, t, 0.8), UP, 0.1, 3);
  }
  // The roof's frame: two crossed poles at each end, a ridge, three purlins to a side.
  const rise = (lean ? 5 : 11) / 16;
  const fall = lean ? 0.28 : 0.4;
  const [ex, ez] = [x + 0.19, z + 0.19];
  const top = H + rise;
  const sagIn = (t) => Math.sin(t * Math.PI) * (lean ? 0.05 : 0.13);
  const roof = (s, u, v) => {
    const xx = v * ex;
    const t = u;
    const billow = Math.sin(v * Math.PI) * 0.05 * (1 + Math.sin(u * 9 + seed + s));
    return [s * xx, top + 0.12 - xx * fall * 1.12 - sagIn(t) * (1 - v * 0.5) - billow, -ez + u * ez * 2];
  };
  for (const e of [-1, 1]) {
    const zz = e * (ez - 0.12);
    for (const s of [-1, 1]) {
      const a = [s * (ex + 0.05), H - 0.02, zz + s * 0.045];
      const m = [0, top + 0.08, zz + s * 0.045];
      const f = unit(sub(m, a));
      log(K, a, go(m, f, long ? 0.5 : 0.36), 0.052, s + e + 4, { r1: 0.03 });
    }
    knot(K, [0, top + 0.09, zz + 0.05], 0.075, [0, 0, 1]);
  }
  log(K, [0, top + 0.04, -ez - 0.08], [0, top + 0.04, ez + 0.08], 0.05, 2);
  for (const s of [-1, 1]) {
    for (const v of [0.42, 0.86]) {
      const [a, b] = [roof(s, 0.02, v), roof(s, 0.98, v)];
      log(K, go(a, UP, -0.09), go(b, UP, -0.09), 0.04, 1 + v * 5);
    }
    hides(K, long ? 14 : 11, 6, (u, v) => roof(s, u, 0.0 + v * 1.03), seed * 3 + s, { out: [s * 0.4, 1, 0], torn: 0.16, patch: [3, 2] });
    // Weights: stones and a pole tied along the hem.
    const [a, b] = [roof(s, 0.08, 0.93), roof(s, 0.92, 0.93)];
    K.line([go(a, UP, 0.04), go(roof(s, 0.36, 0.94), UP, 0.04), go(roof(s, 0.64, 0.94), UP, 0.04), go(b, UP, 0.04)], 0.018, ROPE_C, { sides: 4 });
    for (const u of [0.2, 0.5, 0.8]) {
      const p = roof(s, u, 1.02);
      K.line([go(roof(s, u, 0.94), UP, 0.03), [p[0] + s * 0.03, p[1] - 0.05, p[2]], [p[0] + s * 0.03, p[1] - 0.22, p[2]]], 0.012, ROPE_C, { sides: 4 });
      K.chunk([p[0] + s * 0.03, p[1] - 0.27, p[2]], [0.06, 0.07, 0.06], 0x6e6a64, { n: 7, seed: u * 90, stuff: SKIN.STONE });
    }
  }
  // Fur thrown over the ridge.
  K.cloth(long ? 14 : 10, 4, (i, j) => {
    const u = i / (long ? 14 : 10);
    const s = j / 4 * 2 - 1;
    const p = roof(s < 0 ? -1 : 1, u, Math.abs(s) * (0.17 + hash3(i, j, seed, 695) * 0.05));
    return go(p, UP, 0.035);
  }, (i, j) => FUR[Math.floor(hash3(i, j, seed, 696) * 3)], { stuff: SKIN.LEATHER, out: UP });
  // Tusks along the ridge.
  const tusks = long ? 6 : 4;
  for (let k = 0; k < tusks; k++) {
    const u = (k + 0.5) / tusks;
    const p = roof(1, u, 0);
    for (const s of [-1, 1]) K.line([go(p, UP, 0.0), [p[0] + s * 0.1, p[1] + 0.12, p[2]], [p[0] + s * 0.1, p[1] + 0.26, p[2] + 0.02]], (t) => 0.034 * (1 - t) + 0.004, BONE, { sides: 5, stuff: SKIN.BONE, ends: false });
  }
  // The gables: hide laced across the front and the back.
  for (const e of [-1, 1]) {
    K.next();
    K.of(SKIN.LEATHER).face([[-x, H, e * (z - 0.02)], [x, H, e * (z - 0.02)], [0, top - 0.02, e * (z - 0.02)]], [0, 0, e], HIDE[(seed + e + 1) % 5], { rims: [1, 1, 1] });
    for (let k = 0; k < 4; k++) K.bar([-0.05 + (k % 2) * 0.1, H + 0.06 + k * rise * 0.18, e * z], [0.05 - (k % 2) * 0.1, H + 0.12 + k * rise * 0.18, e * z], 0.016, 0.016, 0xcdb98e, { stuff: SKIN.ROPE });
    K.of();
  }
  // The doorway: two posts, a lintel, a hide pulled half aside, and the skull.
  for (const s of [-1, 1]) log(K, [s * (doorW + 0.06), 0, z + 0.03], [s * (doorW + 0.03), doorH + 0.1, z + 0.03], 0.06, s + 9);
  log(K, [-doorW - 0.22, doorH + 0.08, z + 0.05], [doorW + 0.22, doorH + 0.05, z + 0.05], 0.065, 6);
  for (const s of [-1, 1]) knot(K, [s * (doorW + 0.04), doorH + 0.06, z + 0.09], 0.07);
  K.next();
  K.of(SKIN.DARK).face([[-doorW, 0.02, z - 0.1], [doorW, 0.02, z - 0.1], [doorW, doorH, z - 0.1], [-doorW, doorH, z - 0.1]], [0, 0, 1], 0x120d0a);
  K.of();
  hides(K, 5, 5, (u, v) => {
    const g = 1 - v * 0.42 + Math.max(0, v - 0.7) * 0.5;
    return [-doorW + u * doorW * 2 * Math.min(1, g), doorH + 0.03 - v * (doorH - 0.07), z + 0.05 + Math.sin(u * 8 + v * 2) * 0.028];
  }, seed + 20, { out: [0, 0, 1], torn: 0.06, patch: [2, 3], tones: [0x8a684c, 0x7d5b43] });
  K.in([0, doorH + 0.02, z + 0.1], { pitch: -0.14 }, () => skull(K, { s: long ? 0.38 : 0.3, bone: BONE, horns: 1.1, jaw: false }));
  if (long) {
    for (const s of [-1, 1]) {
      K.in([s * x * 0.62, H * 0.62, z + 0.03], s * 0.05, () => shield(K, { r: 0.22, paint: s > 0 ? RED : 0x4a3a30, boards: 4, rim: IRON_DARK, boss: 0x6a665c, sides: 11 }));
      K.box(s * x * 0.62 - 0.13, 0.42, -z - 0.012, s * x * 0.62 + 0.13, 0.68, -z + 0.03, 0x14100c, { stuff: SKIN.DARK, skip: '' });
    }
  } else if (!lean) {
    // A string of teeth and a daubed hand by the door.
    K.line([[doorW + 0.2, doorH, z + 0.09], [doorW + 0.32, doorH - 0.12, z + 0.09], [doorW + 0.48, doorH - 0.02, z + 0.09]], 0.01, ROPE_C, { sides: 4 });
    for (let k = 0; k < 4; k++) K.bar([doorW + 0.25 + k * 0.06, doorH - 0.07 - Math.sin((k / 3) * Math.PI) * 0.04, z + 0.09], [doorW + 0.25 + k * 0.06, doorH - 0.17 - Math.sin((k / 3) * Math.PI) * 0.04, z + 0.1], 0.03, 0.02, BONE, { stuff: SKIN.BONE, to: [0.15, 0.3] });
  }
  return pieces(K);
}

/** One sharpened palisade log, 2.5 m tall. The tip is the top of the model. */
export function buildOrcSpike(seed = 1) {
  const K = new Joiner(seed * 5 + 2);
  const c = LOG[seed % 4];
  const bend = (hash3(seed, 1, 1, 697) - 0.5) * 0.05;
  const sides = 8;
  K.turn([0, 0, 0], 'y', [[0.235, 0], [0.2, 0.2, shade(c, 0.9)], [0.196, 0.9, c], [0.188, 1.72, shade(c, 1.06)]], { sides, grain: 'along', stuff: SKIN.ROUGH });
  // Axed to a point in flat strokes.
  K.next();
  K.of(SKIN.WOOD, UP);
  for (let j = 0; j < sides; j++) {
    const at = (q, r, y) => [Math.cos(q) * r + bend * (y - 1.7), y, Math.sin(q) * r];
    const [a, b] = [(j / sides) * TAU, ((j + 1) / sides) * TAU];
    const y = 1.62 + hash3(j, seed, 2, 697) * 0.16;
    const m = [Math.cos((a + b) / 2), 0.4, Math.sin((a + b) / 2)];
    const o = hash3(j, seed, 3, 697);
    K.face([at(a, 0.196, y), at(b, 0.196, y), at(b, 0.09, 2.18), at(a, 0.09, 2.18)], m, shade(CUT, 0.86 + o * 0.22), { rims: [1, 1, 0, 1] });
    K.face([at(a, 0.09, 2.18), at(b, 0.09, 2.18), [bend * 0.8, 2.5, 0]], m, shade(CUT, 0.72 + o * 0.2), { rims: [0, 1, 1] });
  }
  K.of();
  for (const y of [0.42, 1.06]) for (let k = 0; k < 3; k++) K.turn([0, y + (k - 1) * 0.045, 0], 'y', [[0.19, -0.022], [0.222, 0, shade(ROPE_C, 0.86 + (k % 2) * 0.12)], [0.19, 0.022, shade(ROPE_C, 0.86 + (k % 2) * 0.12)]], { sides, stuff: SKIN.ROPE });
  // A stub of branch, a gash, and earth heaped at the foot.
  const a = seed * 2.1;
  K.turn([Math.cos(a) * 0.17, 1.32, Math.sin(a) * 0.17], [Math.cos(a), 0.5, Math.sin(a)], [[0.05, 0], [0.04, 0.1, c, SKIN.ROUGH], [0, 0.102, CUT, SKIN.END]], { sides: 6 });
  for (let k = 0; k < 6; k++) K.chunk([Math.cos(k * 1.05 + a) * 0.24, 0.03, Math.sin(k * 1.05 + a) * 0.24], [0.11, 0.075, 0.09], k % 3 ? 0x54432f : 0x6a665e, { n: 7, seed: k + seed * 9, stuff: k % 3 ? SKIN.EARTH : SKIN.STONE });
  return pieces(K);
}

/** Two sharpened stakes lashed into a standing X. */
export function buildOrcCross(seed = 1) {
  const K = new Joiner(seed * 5 + 3);
  for (const s of [-1, 1]) {
    const a = [s * 0.7, 0.02, s * 0.05];
    const b = [-s * 0.56, 1.5, s * 0.05];
    log(K, a, b, 0.075, s + 2 + seed, { r1: 0.062, ends: 'a' });
    const f = unit(sub(b, a));
    K.turn(b, f, [[0.064, 0], [0.034, 0.16, CUT, SKIN.WOOD], [0, 0.29, shade(CUT, 0.8), SKIN.WOOD]], { sides: 6, smooth: false, grain: 'along' });
  }
  knot(K, [0, 0.83, 0.05], 0.12);
  knot(K, [0, 0.83, -0.05], 0.12, [0, 0, -1]);
  K.in([0, 0.62, 0.2], { pitch: 0.1 }, () => {
    K.line([[0, 0.28, -0.05], [0, 0.18, 0]], 0.012, ROPE_C, { sides: 4 });
    skull(K, { s: 0.19, bone: BONE, jaw: false });
  });
  return pieces(K);
}

/** Gate header: a great log on its lashings, a ragged banner and a row of skulls hanging under it. Log at y 0.75 to 1. */
export function buildOrcLintel(seed = 1) {
  const K = new Joiner(seed * 5 + 4);
  K.foot = 1;
  log(K, [-1.13, 0.87, 0], [1.13, 0.87, 0], 0.13, seed);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) K.turn([s * 0.9 + (k - 1.5) * 0.045, 0.87, 0], 'x', [[0.128, -0.02], [0.155, 0, ROPE_C, SKIN.ROPE], [0.128, 0.02, ROPE_C, SKIN.ROPE]], { sides: 8 });
    K.line([[s * 0.9, 0.98, 0.02], [s * 1.02, 1.14, 0.03], [s * 0.98, 1.32, 0.06]], (t) => 0.05 * (1 - t) + 0.005, BONE, { sides: 6, stuff: SKIN.BONE, ends: false });
    K.line([[s * 0.72, 0.8, 0.1], [s * 0.72, 0.62, 0.11]], 0.012, ROPE_C, { sides: 4 });
    K.in([s * 0.72, 0.43, 0.1], s * 0.2, () => skull(K, { s: 0.2, bone: shade(BONE, 0.95) }));
  }
  const nu = 9;
  K.cloth(nu, 5, (i, j) => [(i / nu - 0.5) * 1.06, 0.8 - (j / 5) * (0.62 + (hash3(i, 1, seed, 698) - 0.5) * 0.18), 0.11 + Math.sin(i * 1.3 + j * 0.5) * 0.03 * (j / 5)], (i, j) => (j === 0 ? 0x6e1c16 : [RED, 0x8a2a22, 0xa04432][Math.floor(hash3(i >> 1, j >> 1, seed, 699) * 3)]), { out: [0, 0, 1] });
  // The band's mark: a black eye with a bone pupil, painted on.
  const z = 0.152;
  K.turn([0, 0.5, z - 0.014], 'z', [[0.17, 0], [0.165, 0.012, BLACK, SKIN.CLOTH], [0, 0.014, BLACK, SKIN.CLOTH]], { sides: 10, squash: 0.62 });
  K.turn([0, 0.5, z], 'z', [[0.075, 0], [0, 0.006, BONE, SKIN.CLOTH]], { sides: 8 });
  K.box(-0.012, 0.44, z + 0.004, 0.012, 0.56, z + 0.01, BLACK, { stuff: SKIN.CLOTH });
  return pieces(K);
}

/** Camp standard: a tall pole on a heap of stones and skulls, its cloth out before it in the wind. */
export function buildOrcBanner(seed = 1) {
  const K = new Joiner(seed * 5 + 5);
  log(K, [0, 0, 0], [0, 3.55, 0], 0.12, seed, { r1: 0.085, ends: '' });
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + seed;
    K.chunk([Math.cos(a) * 0.22, 0.07, Math.sin(a) * 0.22], [0.14, 0.13, 0.12], [0x6e6a64, 0x5a5854][k % 2], { n: 8, seed: k + seed, stuff: SKIN.STONE });
  }
  K.in([0.02, 0.16, 0.2], { yaw: 0.2 }, () => skull(K, { s: 0.3, bone: BONE, jaw: false }));
  // The yard, its ends sharpened, its lashing, and fur along it.
  log(K, [-0.62, 3.26, 0.06], [0.62, 3.26, 0.06], 0.06, seed + 1, { ends: '' });
  for (const s of [-1, 1]) K.turn([s * 0.62, 3.26, 0.06], [s, 0, 0], [[0.056, 0], [0, 0.17, CUT, SKIN.WOOD]], { sides: 6, smooth: false });
  knot(K, [0, 3.26, 0.13], 0.13);
  const nu = 9;
  const nv = 8;
  const at = (i, j) => {
    const v = j / nv;
    const low = j === nv ? (hash3(i, 3, seed, 700) - 0.4) * 0.3 : 0;
    return [(i / nu - 0.5) * 1.22 * (1 - v * 0.06), 3.2 - v * 1.38 - low, 0.14 + v * 0.17 + Math.sin(v * 5 + i * 0.75) * 0.055 * v];
  };
  K.cloth(nu, nv, at, (i, j) => (j === nv - 1 ? 0x6a1a14 : [RED, 0x9e3226, 0x86241c][Math.floor(hash3(i >> 1, j >> 1, seed, 701) * 3)]), { out: [0, 0, 1] });
  for (let k = 0; k < nu; k++) K.line([[(k / (nu - 1) - 0.5) * 1.12, 3.34, 0.03], [(k / (nu - 1) - 0.5) * 1.12, 3.27, 0.135], [(k / (nu - 1) - 0.5) * 1.12, 3.17, 0.145]], 0.014, ROPE_C, { sides: 4, ends: false });
  // Painted tusks and a slashed eye, laid on the cloth.
  const on = (x, y) => {
    const v = (3.2 - y) / 1.38;
    return [x, y, 0.158 + v * 0.17 + Math.sin(v * 5 + (x / 1.22 + 0.5) * nu * 0.75) * 0.055 * v];
  };
  K.of(SKIN.CLOTH);
  const mark = (L) => {
    K.next();
    for (let k = 1; k < L.length - 1; k++) K.face([L[0], L[k], L[k + 1]].map(([x, y]) => on(x, y)), [0, 0, 1], BLACK);
  };
  for (const s of [-1, 1]) {
    mark([[s * 0.06, 2.46], [s * 0.2, 2.42], [s * 0.34, 2.56], [s * 0.36, 2.86], [s * 0.26, 2.68], [s * 0.14, 2.6]]);
    mark([[s * 0.09, 2.8], [s * 0.22, 2.9], [s * 0.25, 3.0], [s * 0.1, 2.9]]);
  }
  mark([[-0.05, 2.36], [0.05, 2.36], [0.03, 2.72], [-0.03, 2.72]]);
  K.of();
  for (let k = 0; k < 9; k++) {
    const x = -0.5 + k * 0.125;
    K.bar([x, 3.33, 0.02], [x + 0.02, 3.44 + (k % 3) * 0.03, -0.04], 0.12, 0.05, FUR[k % 3], { stuff: SKIN.LEATHER, to: [0.4, 0.4] });
  }
  // The head: a skull with a spike through it.
  K.in([0, 3.5, 0.0], 0, () => skull(K, { s: 0.3, bone: BONE, horns: 1.2 }));
  K.turn([0, 3.76, 0], 'y', [[0.04, 0], [0.03, 0.06, IRON_DARK], [0, 0.2, 0x8a8e96]], { sides: 5, stuff: SKIN.IRON, smooth: false });
  // Trophies on a cord.
  K.line([[0.6, 3.24, 0.08], [0.61, 2.95, 0.1]], 0.012, ROPE_C, { sides: 4 });
  K.in([0.61, 2.78, 0.08], 0.3, () => skull(K, { s: 0.17, bone: shade(BONE, 0.92), jaw: false }));
  K.line([[-0.6, 3.24, 0.08], [-0.61, 2.86, 0.1]], 0.012, ROPE_C, { sides: 4 });
  for (let k = 0; k < 3; k++) K.bar([-0.61, 3.02 - k * 0.07, 0.1], [-0.61 + (k % 2 ? 0.06 : -0.06), 2.9 - k * 0.07, 0.12], 0.03, 0.02, BONE, { stuff: SKIN.BONE, to: [0.2, 0.3] });
  return pieces(K);
}

/** The stone rim. The logs and flame are added when the ring is placed. */
export function buildOrcFire(seed = 1) {
  const K = new Joiner(seed * 5 + 6);
  const n = 11;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + seed;
    const q = hash3(k, 1, seed, 702);
    K.chunk([Math.cos(a) * 0.46, 0.09, Math.sin(a) * 0.46], [0.14 + q * 0.03, 0.12 + (k % 3) * 0.035, 0.12], [0x6e6a64, 0x5a5854, 0x7c766c][k % 3], { n: 8, seed: k * 3 + seed, turn: a, stuff: SKIN.STONE });
  }
  K.turn([0, 0.012, 0], 'y', [[0.4, 0], [0.2, 0.025, 0x2a2420, SKIN.EARTH], [0, 0.03, 0x1c1816, SKIN.EARTH]], { sides: 11 });
  for (let k = 0; k < 9; k++) K.chunk([Math.cos(k * 2.4) * 0.27, 0.04, Math.sin(k * 2.4) * 0.27], 0.045, k % 2 ? 0x1e1a18 : 0x3a332e, { n: 6, seed: k, stuff: SKIN.DARK });
  // Gnawed bones thrown in the ash.
  for (const [a, l] of [[0.6, 0.24], [2.9, 0.2]]) K.rod([Math.cos(a) * 0.6, 0.04, Math.sin(a) * 0.6], [Math.cos(a + l * 2) * 0.68, 0.04, Math.sin(a + l * 2) * 0.68], 0.022, BONE, { sides: 5, stuff: SKIN.BONE });
  const ring = pieces(K);
  ring.woodFireScale = 0.72;
  return ring;
}

/** Skulls stacked on a stake, hung with cord and teeth. */
export function buildOrcTotem(seed = 1) {
  const K = new Joiner(seed * 5 + 7);
  log(K, [0, 0, 0], [0, 1.5, 0], 0.1, seed, { r1: 0.075, ends: '' });
  for (let k = 0; k < 6; k++) K.chunk([Math.cos(k * 1.05) * 0.18, 0.05, Math.sin(k * 1.05) * 0.18], [0.1, 0.08, 0.09], [0x6e6a64, 0x54432f][k % 2], { n: 7, seed: k + seed, stuff: SKIN.STONE });
  K.in([0, 1.3, 0.02], 0, () => skull(K, { s: 0.42, bone: BONE }));
  K.in([0, 1.71, 0.0], { yaw: 0.2 * (seed % 3 - 1) }, () => skull(K, { s: 0.4, bone: shade(BONE, 1.03), horns: 1.1, jaw: false }));
  log(K, [-0.24, 1.17, 0.02], [0.24, 1.2, 0.02], 0.04, seed + 2);
  knot(K, [0, 1.18, 0.07], 0.1);
  for (const s of [-1, 1]) {
    K.line([[s * 0.21, 1.18, 0.03], [s * 0.22, 0.92, 0.04]], 0.01, ROPE_C, { sides: 4 });
    for (let k = 0; k < 3; k++) K.bar([s * 0.22, 1.02 - k * 0.05, 0.04], [s * (0.22 + (k % 2 ? 0.05 : -0.04)), 0.92 - k * 0.05, 0.06], 0.028, 0.02, BONE, { stuff: SKIN.BONE, to: [0.2, 0.3] });
    K.bar([s * 0.2, 1.2, 0], [s * 0.34, 0.95, -0.05], 0.05, 0.014, [RED, 0x3a4a30][(s + 1) / 2], { stuff: SKIN.LEAF, to: [0.4, 1] });
  }
  // A band of red daubed round the stake.
  K.turn([0, 0.62, 0], 'y', [[0.09, 0], [0.098, 0.01, RED], [0.095, 0.16, RED], [0.086, 0.17, RED]], { sides: 7, stuff: SKIN.PLASTER });
  return pieces(K);
}

/** A rack of crude blades and a hide shield. */
export function buildOrcRack(seed = 1) {
  const K = new Joiner(seed * 5 + 8);
  for (const s of [-1, 1]) {
    log(K, [s * 0.66, 0, 0.09], [s * 0.6, 1.38, 0], 0.062, seed + s + 1);
    log(K, [s * 0.66, 0, -0.17], [s * 0.6, 1.1, -0.01], 0.05, seed + s + 4, { ends: 'a' });
  }
  log(K, [-0.78, 1.2, 0.02], [0.78, 1.23, 0.02], 0.055, seed + 2);
  log(K, [-0.72, 0.45, 0.07], [0.72, 0.43, 0.07], 0.045, seed + 3);
  for (const s of [-1, 1]) knot(K, [s * 0.61, 1.21, 0.08], 0.075);
  // A cleaver, a notched sword and a spiked club, leaning.
  const steel = 0x9aa0a8;
  const plate = (L, o, t, c) => {
    K.next();
    K.of(SKIN.IRON);
    K.face(L.map(([x, y]) => [x, y, o + t]), [0, 0, 1], c, { rims: L.map(() => 1) });
    K.face(L.map(([x, y]) => [x, y, o]), [0, 0, -1], shade(c, 0.8));
    const m = L.reduce((q, p) => [q[0] + p[0] / L.length, q[1] + p[1] / L.length], [0, 0]);
    L.forEach((p, k) => {
      const q = L[(k + 1) % L.length];
      K.face([[p[0], p[1], o + t], [q[0], q[1], o + t], [q[0], q[1], o], [p[0], p[1], o]], [(p[0] + q[0]) / 2 - m[0], (p[1] + q[1]) / 2 - m[1], 0], shade(c, 1.1));
    });
    K.of();
  };
  plate([[-0.5, 0.24], [-0.36, 0.2], [-0.29, 0.34], [-0.26, 0.56], [-0.3, 0.72], [-0.29, 0.86], [-0.38, 0.9], [-0.42, 0.62], [-0.46, 0.52]], 0.1, 0.03, steel);
  K.bar([-0.34, 0.86, 0.115], [-0.34, 1.32, 0.09], 0.05, 0.045, 0x5a3a22, { stuff: SKIN.ROUGH });
  lash(K, [-0.34, 1.02, 0.107], UP, 0.034, 3);
  plate([[-0.05, 0.16], [0.03, 0.26], [0.02, 0.38], [0.05, 0.42], [0.03, 0.56], [0.06, 0.62], [0.04, 0.94], [-0.09, 0.94], [-0.08, 0.3]], 0.11, 0.026, 0xb0b4bc);
  K.box(-0.15, 0.93, 0.09, 0.11, 0.99, 0.15, 0x4a4640, { stuff: SKIN.IRON });
  K.bar([-0.02, 0.99, 0.12], [-0.02, 1.28, 0.105], 0.05, 0.045, 0x4a301c, { stuff: SKIN.LEATHER });
  K.in([0.36, 0.74, 0.15], 0.0, () => shield(K, { r: 0.29, paint: 0x7d5b43, boards: 3, rim: IRON_DARK, boss: 0x6a665c, sides: 11 }));
  K.in([0.36, 0.74, 0.175], 0, () => {
    K.of(SKIN.CLOTH);
    for (const s of [-1, 1]) K.face([[s * 0.06, -0.19, 0.014], [s * 0.12, -0.22, 0.014], [s * 0.16, 0.18, 0.014], [s * 0.09, 0.2, 0.014]], [0, 0, 1], RED);
    K.of();
  });
  return pieces(K);
}

/** A hide stretched on a crooked frame, laced tight at every side. */
export function buildOrcHideFrame(seed = 1) {
  const K = new Joiner(seed * 5 + 9);
  log(K, [-0.6, 0, 0], [-0.54, 1.42, 0], 0.062, seed);
  log(K, [0.6, 0, 0], [0.55, 1.3, 0], 0.062, seed + 1);
  log(K, [-0.74, 1.24, 0.03], [0.72, 1.17, 0.03], 0.05, seed + 2);
  log(K, [-0.7, 0.24, 0.03], [0.7, 0.2, 0.03], 0.045, seed + 3);
  for (const [x, y] of [[-0.55, 1.23], [0.56, 1.18], [-0.59, 0.24], [0.59, 0.2]]) knot(K, [x, y, 0.08], 0.07);
  // The skin keeps the shape of the beast: four legs drawn out to the corners.
  const nu = 8;
  const nv = 8;
  const at = (i, j) => {
    const [u, v] = [(i / nu) * 2 - 1, (j / nv) * 2 - 1];
    const pull = 0.7 + 0.3 * Math.abs(v) ** 1.6;
    const side = 0.78 + 0.22 * Math.abs(u) ** 1.6;
    return [u * 0.45 * pull + Math.sin(v * 5 + seed) * 0.012, 0.71 - v * 0.41 * side, 0.035 + (1 - u * u) * (1 - v * v) * 0.05];
  };
  K.cloth(nu, nv, at, (i, j) => {
    const d = Math.hypot(i - 3.5, j - 3.5);
    return mix(d < 2 ? 0xa8845e : 0x8a684c, HIDE[Math.floor(hash3(i >> 1, j >> 1, seed, 703) * 5)], 0.3);
  }, { stuff: SKIN.LEATHER, out: [0, 0, 1] });
  const lace = (p, q) => K.line([p, q], 0.009, 0xcdb98e, { sides: 4, ends: false });
  for (let k = 0; k <= 4; k++) {
    const i = k * 2;
    const [a, b] = [at(i, 0), at(i, nv)];
    lace(a, [a[0] + (i / nu - 0.5) * 0.06, 1.2, 0.04]);
    lace(b, [b[0] + (i / nu - 0.5) * 0.06, 0.23, 0.04]);
    const [c, d] = [at(0, i), at(nu, i)];
    lace(c, [-0.57, c[1] + (0.5 - i / nv) * 0.05, 0.03]);
    lace(d, [0.57, d[1] + (0.5 - i / nv) * 0.05, 0.03]);
  }
  // A scraper left on the lower pole and a tail still on the hide.
  K.bar([0.0, 0.31, 0.06], [0.02, 0.12, 0.1], 0.05, 0.02, 0x6a4c38, { stuff: SKIN.LEATHER, to: [0.3, 0.6] });
  return pieces(K);
}

/** Loose bones and a skull for the yard. */
export function buildOrcBones(seed = 1) {
  const K = new Joiner(seed * 5 + 10);
  K.of(SKIN.BONE);
  const long = (x, z, a, l, r, y = 0.04) => {
    const d = [Math.cos(a) * l / 2, 0, Math.sin(a) * l / 2];
    const [p, q] = [go([x, y, z], d, -1), go([x, y + 0.02, z], d, 1)];
    K.rod(p, q, r, BONE, { sides: 6, stuff: SKIN.BONE, ends: '' });
    const s = [-Math.sin(a) * r, 0, Math.cos(a) * r];
    for (const e of [p, q]) for (const o of [-1, 1]) K.orb(go(e, s, o * 0.8), r * 1.25, shade(BONE, 1.04), { rows: 4, sides: 6, stuff: SKIN.BONE });
  };
  long(-0.1, -0.2, 0.4 + seed, 0.62, 0.032);
  long(0.05, 0.08, -0.5 + seed, 0.56, 0.03, 0.09);
  long(-0.24, 0.16, 1.3 + seed, 0.4, 0.024);
  K.in([0.24, 0.02, 0.12], { yaw: 0.5 + seed, roll: 0.24 }, () => skull(K, { s: 0.29, bone: BONE, jaw: false }));
  // Ribs still standing from the spine.
  for (let k = 0; k < 4; k++) {
    const z = -0.3 + k * 0.09;
    for (const s of [-1, 1]) K.line(Array.from({ length: 5 }, (_, i) => [-0.24 + s * Math.sin((i / 4) * 2.1) * 0.13, 0.03 + (1 - Math.cos((i / 4) * 2.1)) * 0.1, z + i * 0.008]), (t) => 0.014 - t * 0.007, shade(BONE, 0.94), { sides: 4, stuff: SKIN.BONE });
    K.orb([-0.24, 0.035, z], 0.03, BONE, { rows: 3, sides: 5, stuff: SKIN.BONE });
  }
  return pieces(K);
}
