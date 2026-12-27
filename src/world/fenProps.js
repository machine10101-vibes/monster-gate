import { SKIN } from './joinery.js';
import { AMBER, TAU, WEED, along, both, crust, curve, go, hash3, lerp3, mix, pair, pick, roundAt, shade, strand, taper, tuft, weed } from './drownedKit.js';
import { limb, noise3, shell } from './formKit.js';
import { skull } from './furnish.js';
import { BEARD, BOARD, BONE, MOSS, OAK, PALE, ROPE, RUST, SODDEN, WAX, WICKER, WISP, beard, bough, cushion, eelTrap, hungLamp, luck, reeds, shelves, toadstool, winding } from './fenKit.js';

/**
 * What stands in the Drowned Fen (quagmawDen.js): the boardwalk and its lanterns, the bog oaks and their roots, reeds, foxfire,
 * what the hydra has drowned, and what grows on the banks. Each the same for every hunter: nothing here rolls dice.
 */

const UP = [0, 1, 0];

/* ------------------------------------------------ the boardwalk ------------------------------------------------ */

/**
 * A length of rotten boardwalk, 3.6 m along z and 2.6 wide, the top of its boards 0.9 over its base: split logs on stakes, boards
 * nailed across them, some gone, some broken; mooring stakes at its corners with a rope slung between, a lantern on one.
 */
export function buildBoardwalk(seed) {
  const [K, G, done] = pair(seed * 19 + 5);
  const q = luck(seed, 841);
  const TOP = 0.9;
  for (const s of [-1, 1]) {
    K.rod([s * 0.9, TOP - 0.13, -1.8], [s * 0.94, TOP - 0.14, 1.8], 0.08, shade(OAK[1], 1.1), { sides: 6, stuff: SKIN.ROUGH });
    for (const [k, z] of [-1.45, 1.35].entries()) K.rod([s * (0.94 + q(k, 20) * 0.06), -0.2, z], [s * 0.92, TOP - 0.18, z], [0.085, 0.065], SODDEN, { sides: 6, stuff: SKIN.ROUGH, ends: '' });
  }
  for (let b = 0; b < 12; b++) {
    if (q(b, 1) < 0.08) continue;
    const z = -1.65 + b * 0.3;
    const wide = 0.232 + q(b, 2) * 0.045;
    const skew = (q(b, 3) - 0.5) * 0.09;
    const L = 1.27 + q(b, 5) * 0.07;
    const y = TOP - 0.026 + (q(b, 4) - 0.5) * 0.014;
    const color = shade(pick(BOARD, b, seed), 0.88 + q(b, 6) * 0.2);
    // One in eight has given way under somebody: it ends in splinters, and its other half hangs in the water.
    const broke = q(b, 1) > 0.88;
    const s = q(b, 7) > 0.5 ? 1 : -1;
    const ends = broke ? [-s * L, s * (0.15 + q(b, 8) * 0.6)] : [-L, L];
    const at = (x, dy = 0) => [x, y + dy, z + x * skew];
    K.bar(at(ends[0], (q(b, 9) - 0.5) * 0.012), at(ends[1], broke ? -0.03 : (q(b, 10) - 0.5) * 0.012), wide, 0.05, color, { stuff: SKIN.WOOD, up: UP });
    if (broke) {
      for (let k = 0; k < 4; k++) K.bar(go(at(ends[1] - s * 0.04, -0.03), [0, 0, 1], (k - 1.5) * wide * 0.24), go(at(ends[1] + s * (0.08 + q(b, 11 + k) * 0.2), -0.05), [0, 0, 1], (k - 1.5) * wide * 0.26), wide * 0.2, 0.03, shade(color, 1.12), { stuff: SKIN.WOOD, up: UP, to: [0.2, 0.3], skip: 'n' });
      K.bar(at(s * 0.96, -0.12), [s * 0.5, 0.12, z + 0.1], wide * 0.9, 0.045, shade(color, 0.72), { stuff: SKIN.WOOD });
    }
    for (const n of [-1, 1]) if (!broke || n === -s) K.disc([n * 0.92 + (q(b, 15) - 0.5) * 0.03, y + 0.0265, z + n * 0.92 * skew], 'y', 0.017, 0x3a2c22, { sides: 5, stuff: SKIN.IRON });
    if (!broke && q(b, 12) > 0.6) cushion(K, at((q(b, 13) > 0.5 ? 1 : -1) * (L - 0.14 - q(b, 14) * 0.2), 0.03), [0.1 + q(b, 16) * 0.1, 0.08], 0.05, seed * 13 + b);
  }
  // The mooring stakes, standing out of the water past the deck.
  const tops = [];
  for (const [k, [sx, z]] of [[-1, -1], [1, -1], [-1, 0.85], [1, 0.85]].entries()) {
    if (hash3(k, seed, 8, 813) < 0.22) continue;
    const h = 1.5 + Math.round(hash3(k, seed, 9, 814) * 5) * 0.1;
    const x = sx * 1.5;
    const lean = hash3(k, seed, 10, 815) > 0.6 ? sx * 0.12 : sx * 0.02;
    const at = (y) => [x + lean * (y / h) ** 2, y, z + (q(k, 30) - 0.5) * 0.1 * (y / h)];
    limb(K, [0, 0.5, 1, 1.4].map((t) => at(-0.1 + (Math.min(1, t) * (h - 0.05)) + (t > 1 ? 0.15 : 0))), (t, a) => (0.105 - t * 0.02) * (1 + 0.07 * Math.sin(a * 3 + k)) * (t > 0.9 ? 0.72 : 1), (t, a, out, i, j) => (t < 0.32 ? shade(SODDEN, 0.9 + hash3(j, i, k, 842) * 0.4) : shade(mix(OAK[2], BOARD[0], t), 0.86 + hash3(j, i, seed + k, 842) * 0.28)), { sides: 7, stuff: SKIN.ROUGH, smooth: 0.4, capB: 0xa58f69 });
    // Rope wound about its head.
    const wind = Array.from({ length: 19 }, (_, i) => go(at(h - 0.46 + i * 0.011), [Math.cos(i * 1.05), 0, Math.sin(i * 1.05)], 0.105));
    K.line(wind, 0.019, (t, j) => shade(ROPE, j % 2 ? 0.86 : 1.06), { sides: 4 });
    tops.push([sx, z, go(at(h - 0.36), [sx, 0, 0], 0.09)]);
    weed(K, [x + sx * 0.1, 0.62, z], { n: 3, len: 0.4, w: 0.07, wide: 0.2, side: [0, 0, 1], out: [sx, 0, 0], seed: seed * 3 + k, back: true });
    if (k === seed % 4) {
      // A candle-lantern on a nail.
      const p = go(at(h - 0.1), [-sx, 0, 0], 0.19);
      K.bar(go(p, [sx, 0, 0], 0.12), go(p, [-sx, 0, 0], 0.03), 0.02, 0.02, RUST, { stuff: SKIN.IRON });
      hungLamp(K, G, p, 0.42, 0, AMBER);
    }
  }
  // The rope slung from stake to stake; where one is gone it trails off into the bog.
  for (const s of [-1, 1]) {
    const mine = tops.filter((t) => t[0] === s);
    if (mine.length === 2) K.line(along(mine[0][2], mine[1][2], 8).map((p, i) => go(p, UP, -0.3 * Math.sin((i / 8) * Math.PI))), 0.02, (t, j) => shade(ROPE, j % 2 ? 0.86 : 1.04), { sides: 4 });
    else if (mine.length) {
      const [, z, p] = mine[0];
      const w = z < 0 ? 1 : -1;
      K.line(curve([p, [p[0] + s * 0.03, 0.95, z + w * 0.2], [p[0] - s * 0.12, 0.92, z + w * 0.62], [p[0] + s * 0.06, 0.45, z + w * 0.85], [p[0] + s * 0.04, 0.1, z + w * 1]], 2), 0.02, (t, j) => shade(ROPE, (j % 2 ? 0.86 : 1.04) * (t > 0.8 ? 0.6 : 1)), { sides: 4 });
    }
  }
  return done();
}

/** A drowned lantern post, about 3.5 m high: a crooked stake of bog oak, an iron arm to +x with a lantern on it, weed and charms. */
export function buildLanternPost(seed) {
  const [K, G, done] = pair(seed * 23 + 7);
  const q = luck(seed, 843);
  const lean = (hash3(seed, 1, 1, 820) - 0.5) * 0.3;
  const pts = bough(K, [[0, -0.12, 0], [lean * 0.4 - 0.06, 1.05, 0.05], [lean, 2.2, -0.05], [lean * 1.6 + 0.04, 3.46, 0]], 0.19, 0.105, seed * 7, { flare: 0.1, water: 0.55, mossy: 0.35, cap: PALE, sides: 8 });
  const [tx, ty, tz] = pts[pts.length - 1];
  cushion(K, [tx, ty + 0.01, tz], 0.13, 0.08, seed);
  // The arm: a flat iron bar strapped to the stake, a curled brace under it, its end turned up into a hook.
  const y = ty - 0.16;
  for (const d of [0.04, -0.5]) K.turn([tx - (d < 0 ? 0.02 : 0), y + d - 0.04, tz], 'y', [[0.135, 0], [0.15, 0.01, RUST, SKIN.IRON], [0.15, 0.08, shade(RUST, 1.1), SKIN.IRON], [0.12, 0.09, RUST, SKIN.IRON]], { sides: 8 });
  K.bar([tx + 0.08, y + 0.04, tz], [tx + 0.98, y + 0.09, tz], 0.034, 0.06, RUST, { stuff: SKIN.IRON });
  K.line(curve([[tx + 0.98, y + 0.09, tz], [tx + 1.1, y + 0.13, tz], [tx + 1.13, y + 0.23, tz], [tx + 1.05, y + 0.27, tz], [tx + 1.01, y + 0.21, tz]], 2), 0.02, RUST, { sides: 5, stuff: SKIN.IRON });
  K.line(curve([[tx + 0.1, y - 0.46, tz], [tx + 0.3, y - 0.42, tz], [tx + 0.52, y - 0.2, tz], [tx + 0.66, y + 0.04, tz]], 2), 0.02, RUST, { sides: 5, stuff: SKIN.IRON });
  hungLamp(K, G, [tx + 0.96, y + 0.06, tz], 0.66, 0.24);
  beard(K, [tx + 0.44, y + 0.03, tz], 0.62, seed + 3, { n: 5, wide: 0.42, off: 0.02 });
  beard(K, [tx - 0.02, y - 0.55, tz + 0.13], 0.7, seed + 9, { n: 3, wide: 0.16 });
  // Charms on a string against whatever lies in the water: fish bones, a shell, a little bell.
  const line = [[tx - 0.13, y - 0.3, tz + 0.04], [tx - 0.2, y - 0.62, tz + 0.09], [tx - 0.17, y - 1.02, tz + 0.13]];
  K.line(line, 0.009, ROPE, { sides: 3, ends: false });
  for (let k = 0; k < 4; k++) {
    const p = lerp3(line[0], line[2], 0.36 + k * 0.2);
    K.chunk([p[0] - 0.03, p[1], p[2] + 0.02], [0.03 + q(k) * 0.02, 0.05, 0.022], k === 2 ? RUST : BONE, { stuff: k === 2 ? SKIN.IRON : SKIN.BONE, n: 6, seed: k + seed });
  }
  crust(K, roundAt([pts[2][0], 0, pts[2][2]], 0.2, 0.3, 0.78), 14, 0.04, seed);
  weed(K, [0, 0.72, 0.19], { n: 4, len: 0.55, w: 0.09, wide: 0.3, seed: seed + 1, back: true });
  tuft(K, [0, 0.42, 0], { n: 7, len: 0.42, w: 0.08, seed: seed + 5 });
  return done();
}

/* ------------------------------------------------ bog oak ------------------------------------------------ */

/** Roots that claw out round a foot at `at`, `n` of them, reaching `r` from its middle; `skip(a)` leaves some out. */
function claws(K, at, n, r, r0, seed, { rise = 0.9, from = 0.4, water = 0.5, spin = 0, skip = () => false, down = -0.25 } = {}) {
  const q = luck(seed, 844);
  for (let k = 0; k < n; k++) {
    const a = spin + ((k + (q(k, 1) - 0.5) * 0.5) / n) * TAU;
    const far = r * (0.78 + q(k, 2) * 0.4) * (skip(a) ? 0.55 : 1);
    const d = (l, y, turn = 0) => [at[0] + Math.cos(a + turn) * l, at[1] + y, at[2] + Math.sin(a + turn) * l];
    const sway = (q(k, 3) - 0.5) * 0.5;
    const pts = bough(K, [d(from, rise * (0.8 + q(k, 4) * 0.5)), d(far * 0.4, rise * 0.62), d(far * 0.72, rise * 0.26, sway * 0.5), d(far, down, sway)], r0 * (0.8 + q(k, 5) * 0.4), r0 * 0.24, seed * 5 + k, { sides: 7, n: 2, water: at[1] + water, mossy: 0.55, ridge: 0.12 });
    if (q(k, 6) > 0.5) {
      const p = pts[Math.round(pts.length * 0.55)];
      bough(K, [p, go(p, [Math.cos(a + 0.7), -0.25, Math.sin(a + 0.7)], far * 0.2), go(p, [Math.cos(a + 0.9), -0.9, Math.sin(a + 0.9)], far * 0.34)], r0 * 0.4, r0 * 0.12, seed * 9 + k, { sides: 5, n: 2, water: at[1] + water });
    }
  }
}

/**
 * An arch of bog oak over the boardwalk, 12 m wide and 8 high: two old roots climb out of the water either side, cross overhead
 * and knot there with others wound round them, hung with moss and a lantern, an eel-trap caught in the knot.
 */
export function buildRootArch(seed) {
  const [K, G, done] = pair(seed * 29 + 11);
  const q = luck(seed, 845);
  const e = seed * 0.12;
  const A = bough(K, [[-5.15, -0.3, -0.3], [-5.45 + e, 2.1, -0.18], [-4.7 + e, 4.7, 0.08], [-2.6, 6.75, 0.3], [0.3, 7.35, 0.16], [2.6, 6.55, -0.26]], 0.74, 0.27, seed * 3, { sides: 11, n: 4, flare: 0.34, twist: 9, water: 0.8, mossy: 0.6 });
  const B = bough(K, [[5.15, -0.3, 0.3], [5.5 - e, 2.2, 0.18], [4.75 - e, 4.6, -0.1], [2.7, 6.35, -0.3], [-0.2, 6.8, -0.2], [-2.7, 6.1, 0.2]], 0.72, 0.25, seed * 3 + 1, { sides: 11, n: 4, flare: 0.34, twist: -9, water: 0.8, mossy: 0.6 });
  winding(K, A, (t) => 0.74 - t * 0.4, 1.7, 0.2, 0.09, seed * 3 + 2, { from: 0.03, to: 0.9, start: 1 });
  winding(K, B, (t) => 0.72 - t * 0.4, -1.5, 0.19, 0.09, seed * 3 + 3, { from: 0.03, to: 0.92, start: 2.6 });
  winding(K, A, (t) => 0.7 - t * 0.36, -1.1, 0.12, 0.05, seed * 3 + 4, { from: 0.2, to: 0.98, start: 4 });
  for (const [s, z] of [[-1, -0.3], [1, 0.3]]) claws(K, [s * 5.15, 0, z], 7, 1.7, 0.27, seed * 7 + s, { rise: 1.1, from: 0.5, water: 0.8, skip: (a) => Math.cos(a) * s < -0.3 });
  // The knot: gnarls where they have grown into each other.
  for (const [x, y, z, r] of [[0.1, 7.0, 0.02, 0.5], [1.5, 6.86, -0.05, 0.42], [-1.4, 6.85, 0.1, 0.4]]) K.of(SKIN.ROUGH).chunk([x, y, z], [r * 1.25, r * 0.95, r], shade(OAK[1], 1.05), { n: 9, seed: seed + Math.round(x * 9), foot: 1 });
  // Rootlets feeling down for the water, moss in beards along the crown.
  for (let k = 0; k < 9; k++) {
    const x = -3.4 + k * 0.85 + (q(k, 1) - 0.5) * 0.4;
    const y = 6.5 - x * x * 0.13;
    const l = 0.7 + q(k, 2) * 1.1;
    const z = (q(k, 3) - 0.5) * 0.6;
    K.line(curve([[x, y, z], [x + 0.06, y - l * 0.4, z + 0.05], [x - 0.05, y - l * 0.8, z], [x + 0.05, y - l, z + 0.04]], 2), (t) => 0.034 * (1 - t * 0.8), shade(OAK[2], 1.05), { sides: 4, stuff: SKIN.ROUGH });
  }
  for (let k = 0; k < 13; k++) {
    const P = k % 2 ? A : B;
    const p = P[Math.round((0.36 + (k / 13) * 0.62) * (P.length - 1))];
    const s = k % 4 < 2 ? 1 : -1;
    beard(K, [p[0], p[1] - 0.12, p[2] + s * 0.3], 0.7 + q(k, 4) * 0.8, seed * 11 + k, { n: 4, wide: 0.6, w: 0.09, out: [0, 0, s] });
  }
  for (let k = 0; k < 7; k++) {
    const p = A[Math.round((0.5 + (k / 7) * 0.36) * (A.length - 1))];
    cushion(K, [p[0], p[1] + 0.3, p[2]], [0.4 + q(k, 5) * 0.2, 0.26], 0.13, seed * 5 + k);
  }
  shelves(K, G, [-4.75, 2.5, 0.42], 0.5, 0.2, 3, seed);
  shelves(K, G, [4.72, 1.9, 0.75], -0.5, 0.18, 2, seed + 3);
  shelves(K, null, [4.55, 3.5, 0.36], -0.3, 0.24, 3, seed + 5);
  hungLamp(K, G, [seed % 2 ? 0.96 : -0.96, 6.4, 0], 0.86, 0.66);
  K.in([seed % 2 ? 0.9 : -0.9, 7.55, 0], { yaw: 1.1, pitch: 0.3, roll: 0.4 }, () => eelTrap(K, [0, 0, 0], 1.3, 0.36, seed, (a, v) => a > 0.05 && a < 0.4 && v > 0.45));
  return done();
}

/**
 * A great root that comes down out of the peat roof to the water, 14 m of it: a trunk many roots have grown together into,
 * clawed out at its foot, a crown of bare limbs at its head with moss lying on them, two lanterns drowned long ago hung in it.
 */
export function buildRootColumn(seed) {
  const [K, G, done] = pair(seed * 31 + 13);
  const q = luck(seed, 846);
  const s = seed % 2 ? 1 : -1;
  const T = bough(K, [[0, -0.3, 0], [0.12 * s, 3.4, 0.16], [0.26 * s, 6.8, 0.26], [0.06 * s, 10.4, 0.02], [-0.14 * s, 13.7, -0.22]], 1.1, 0.72, seed * 5, { sides: 15, n: 6, flare: 0.5, twist: 7, ridge: 0.17, water: 0.9, mossy: 0.7 });
  winding(K, T, (t) => 1.12 - t * 0.36, 1.35, 0.27, 0.14, seed * 5 + 1, { from: 0.02, to: 0.96, start: 0.6, n: 2 });
  winding(K, T, (t) => 1.1 - t * 0.36, -1.1, 0.22, 0.1, seed * 5 + 2, { from: 0.05, to: 0.98, start: 3, n: 2 });
  claws(K, [0, 0, 0], 8, 3.1, 0.46, seed * 5 + 3, { rise: 2.7, from: 0.7, water: 0.9, spin: seed * 0.7 });
  // The crown, just under the roof.
  const at = T[T.length - 1];
  for (let j = 0; j < 8; j++) {
    const a = (j / 8) * TAU + seed * 0.9 + (q(j, 1) - 0.5) * 0.4;
    const l = 1.9 + q(j, 2) * 1.3;
    const y = 12.2 + (j % 3) * 0.5;
    const d = (r, h, t = 0) => [at[0] + Math.cos(a + t) * r, h, at[2] + Math.sin(a + t) * r];
    const L = bough(K, [d(0.4, y), d(l * 0.5, y + 0.95), d(l * 0.8, y + 1.3, 0.12), d(l, y + 1.55, 0.3)], 0.3, 0.09, seed * 13 + j, { sides: 7, n: 2, mossy: 0.8 });
    const p = L[3];
    cushion(K, [p[0], p[1] + 0.16, p[2]], [0.46, 0.34], 0.15, seed * 3 + j);
    beard(K, [p[0], p[1] - 0.1, p[2]], 1.5, seed * 17 + j, { n: 5, wide: 0.8, side: [Math.cos(a), 0, Math.sin(a)], out: [-Math.sin(a), 0, Math.cos(a)], w: 0.1 });
    const e = L[L.length - 1];
    beard(K, [e[0], e[1], e[2]], 1.2, seed * 19 + j, { n: 3, wide: 0.3, side: [Math.cos(a), 0, Math.sin(a)], out: [-Math.sin(a), 0, Math.cos(a)], w: 0.09 });
  }
  cushion(K, [at[0], at[1] - 0.02, at[2]], 0.74, 0.24, seed);
  const round = (y, a, r) => {
    const p = T[Math.round((y / 13.9) * (T.length - 1))];
    return [p[0] + Math.cos(a) * r, y, p[2] + Math.sin(a) * r];
  };
  for (let k = 0; k < 13; k++) {
    const y = 3.6 + q(k, 3) * 7.4;
    const a = q(k, 4) * TAU;
    beard(K, round(y, a, 1.02 - y * 0.022), 0.9 + q(k, 5) * 1.2, seed * 23 + k, { n: 4, wide: 0.5, w: 0.1, back: false, side: [-Math.sin(a), 0, Math.cos(a)], out: [Math.cos(a), 0, Math.sin(a)] });
  }
  for (const [y, a, n, lit] of [[2.6, 1.2, 4, 1], [4.3, 2.1, 3, 0], [3.4, 5.2, 3, 1], [5.9, 0.7, 3, 0], [6.8, 4, 2, 1]]) {
    const yaw = Math.PI / 2 - a;
    shelves(K, lit ? G : null, round(y, a, 1.06 - y * 0.02), yaw, 0.26, n, seed * 7 + n + y);
  }
  // The lanterns hang from roots that stand off the trunk.
  for (const [a, y, l, h] of [[0.2, 6.3, 1.45, 0.78], [3.55, 8.4, 1.3, 0.66]]) {
    bough(K, [round(y - 0.5, a, 0.7), round(y - 0.05, a, 1.05), round(y + 0.02, a, l)], 0.15, 0.07, seed * 3 + y, { sides: 6, n: 2 });
    hungLamp(K, G, round(y - 0.02, a, l - 0.06), h, 0.5);
  }
  crust(K, roundAt([0, 0, 0], 1.32, 0.35, 1.05), 26, 0.07, seed);
  return done();
}

/** One of the roots that vault the cavern: out of the wall at the origin, up and in to x 24, thinning, moss off its belly and lanterns. */
export function buildVaultRoot(seed) {
  const [K, G, done] = pair(seed * 37 + 17);
  const q = luck(seed, 847);
  const b = 2 + seed * 0.75;
  const sway = seed % 2 ? 0.75 : -0.75;
  const at = (t) => [(1 - t) ** 2 + 2 * t * (1 - t) * b + 24 * t * t, 2 * t * (1 - t) * 18.8 + 17.75 * t * t, 2 * t * (1 - t) * sway];
  const P = Array.from({ length: 8 }, (_, k) => at((k / 7) ** 0.9));
  const T = bough(K, P, 1.62, 0.6, seed * 7, { sides: 12, n: 4, flare: 0.8, twist: 12, ridge: 0.17, water: 0.9, mossy: 0.75 });
  winding(K, T, (t) => 1.6 - t * 0.95, 2.3, 0.36, 0.13, seed * 7 + 1, { from: 0.01, to: 0.97, start: 1.2, n: 2 });
  winding(K, T, (t) => 1.55 - t * 0.95, -1.7, 0.28, 0.1, seed * 7 + 2, { from: 0.03, to: 0.99, start: 4, n: 2 });
  claws(K, [1, 0, 0], 7, 3, 0.5, seed * 7 + 3, { rise: 2.3, from: 0.9, water: 0.9, spin: 0.3 });
  for (let k = 0; k < 14; k++) {
    const t = 0.2 + (k / 14) * 0.78;
    const p = at(t);
    const r = 1.62 - t * 1.02;
    const s = k % 2 ? 1 : -1;
    beard(K, [p[0], p[1] - r * 0.5, p[2] + s * r * 0.8], 1 + q(k, 1) * 1.8, seed * 29 + k, { n: 5, wide: 1.1, w: 0.12, out: [0, 0, s] });
    if (k % 3 === 0) K.line(curve([[p[0], p[1] - r * 0.8, p[2]], [p[0] + 0.1, p[1] - r - 0.9, p[2] + 0.1], [p[0] - 0.08, p[1] - r - 1.8, p[2]], [p[0] + 0.04, p[1] - r - 2.4 - q(k, 2), p[2] + 0.06]], 2), (u) => 0.07 * (1 - u * 0.8), shade(OAK[2], 1.05), { sides: 5, stuff: SKIN.ROUGH });
    if (t > 0.42) cushion(K, [p[0], p[1] + r * 0.86, p[2]], [0.9, r * 0.7], 0.22, seed * 3 + k);
  }
  for (const [t, drop] of [[0.325, 1.1], [0.6, 1.5], [0.875, 0.9]]) {
    const p = at(t);
    hungLamp(K, G, [p[0], p[1] - (1.62 - t * 1.02) * 0.95, p[2]], 1.05, drop);
  }
  for (const [t, a, lit] of [[0.06, 0.9, 1], [0.12, 2.2, 0], [0.16, 1.4, 1]]) {
    const p = at(t);
    shelves(K, lit ? G : null, [p[0] + Math.cos(a) * 1.4, p[1] + 0.4, p[2] + Math.sin(a) * 1.45], Math.PI / 2 - a, 0.32, 3, seed + t * 50);
  }
  return done();
}

/** A bog oak long dead, on a cage of stilt roots that claw down over the bank (its foot at y 0, their tips 1.8 below): bare limbs in moss. */
export function buildDrownedTree(seed) {
  const [K, G, done] = pair(seed * 41 + 19);
  K.foot = 1;
  const q = luck(seed, 848);
  const tw = seed % 2 ? 1 : -1;
  const T = bough(K, [[0, 0.1, 0], [tw * 0.34, 1.1, -0.2], [tw * 0.24, 2.2, -0.22], [-tw * 0.12, 3.1, 0.16], [-tw * 0.32, 3.9, 0.26]], 0.5, 0.24, seed * 9, { sides: 9, n: 3, twist: 8, ridge: 0.18, mossy: 0.55 });
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + seed * 0.9;
    const r = 1.35 + q(k, 1) * 0.95;
    const d = (l, y, t = 0) => [Math.cos(a + t) * l, y, Math.sin(a + t) * l];
    bough(K, [[tw * 0.1 + Math.cos(a) * 0.12, 0.5 + q(k, 2) * 0.6, Math.sin(a) * 0.12], d(r * 0.62, 0.5), d(r * 0.94, -0.5, 0.1), d(r, -1.85, 0.16)], 0.2, 0.09, seed * 9 + k + 1, { sides: 6, n: 2, water: -1, mossy: 0.5 });
  }
  const limbs = 5;
  for (let k = 0; k < limbs; k++) {
    const a = (k / limbs) * TAU + seed * 1.7;
    const l = 1.3 + q(k, 3) * 0.9;
    const b = T[Math.round((0.52 + (k / limbs) * 0.46) * (T.length - 1))];
    const d = (r, y, t = 0) => [b[0] + Math.cos(a + t) * r, b[1] + y, b[2] + Math.sin(a + t) * r];
    const up = 0.5 + q(k, 4) * 0.7;
    const L = bough(K, [b, d(l * 0.4, 0.1), d(l * 0.72, up * 0.4, 0.14), d(l, up, 0.05)], 0.17, 0.045, seed * 11 + k, { sides: 6, n: 2, mossy: 0.7, ridge: 0.1 });
    // Each ends in a fork.
    const e = L[L.length - 2];
    for (const t of [-0.6, 0.7]) K.line([e, [e[0] + Math.cos(a + t) * 0.26, e[1] + 0.16, e[2] + Math.sin(a + t) * 0.26], [e[0] + Math.cos(a + t * 1.4) * 0.5, e[1] + 0.42, e[2] + Math.sin(a + t * 1.4) * 0.5]], (u) => 0.045 * (1 - u * 0.75), OAK[2], { sides: 4, stuff: SKIN.ROUGH });
    for (const i of [2, 4]) beard(K, [L[i][0], L[i][1] - 0.05, L[i][2]], 0.75 + q(k, 5 + i) * 0.7, seed * 13 + k * 3 + i, { n: 3, wide: 0.42, side: [Math.cos(a), 0, Math.sin(a)], out: [-Math.sin(a), 0, Math.cos(a)], w: 0.08 });
    cushion(K, [L[3][0], L[3][1] + 0.07, L[3][2]], [0.22, 0.17], 0.08, seed * 3 + k);
  }
  for (let k = 0; k < 4; k++) {
    const p = T[2 + k * 2];
    const a = k * 2.4 + seed;
    shelves(K, k % 3 === 2 ? null : G, [p[0] + Math.cos(a) * (0.46 - k * 0.05), p[1], p[2] + Math.sin(a) * (0.46 - k * 0.05)], Math.PI / 2 - a, 0.17, 2, seed * 5 + k);
  }
  return done();
}
/** The stump of a bog oak standing in the water, most of a metre high: broken off long ago, hollow, moss in it. */
export function buildStump(seed) {
  const [K, G, done] = pair(seed * 107 + 83);
  const q = luck(seed, 869);
  const N = 12;
  // Its top is torn: higher on one side.
  const top = (a) => 0.72 + Math.cos(a - seed * 2) * 0.2 + (hash3(Math.round((a / TAU) * N) % N, 1, seed, 869) - 0.5) * 0.3;
  const r = (a, t) => (0.44 + 0.2 * (1 - t) ** 3) * (1 + 0.12 * Math.sin(a * 4 + seed));
  const wall = (k, inset) => (i, j) => {
    const a = (i / N) * TAU;
    const t = j / 4;
    return [Math.cos(a) * r(a, t) * k, -0.15 + (top(a) + 0.15) * t - inset * t, Math.sin(a) * r(a, t) * k];
  };
  shell(K, N, 4, wall(1, 0), (i, j, n) => shade(j === 0 ? SODDEN : n[1] > 0.2 ? MOSS[1] : mix(OAK[0], OAK[2], hash3(i, j >> 1, seed, 870)), 0.9 + q(i, j) * 0.22), { stuff: SKIN.ROUGH, wrap: true, smooth: 0.4 });
  shell(K, N, 2, (i, j) => {
    const a = (i / N) * TAU;
    return [Math.cos(a) * r(a, 1) * (1 - j * 0.16 - 0.001), top(a) - (j ? 0.3 : 0), Math.sin(a) * r(a, 1) * (1 - j * 0.16 - 0.001)];
  }, (i, j) => (j ? shade(OAK[0], 0.7) : shade(PALE, 0.8 + q(i, 9) * 0.3)), { stuff: SKIN.WOOD, wrap: true, smooth: 0 });
  cushion(K, [0, 0.46, 0], 0.4, 0.12, seed);
  claws(K, [0, 0, 0], 6, 1.1, 0.15, seed * 3, { rise: 0.42, from: 0.3, water: 0.2, spin: seed });
  shelves(K, seed % 2 ? G : null, [0.5, 0.4, 0.1], Math.PI / 2, 0.14, 2, seed);
  return done();
}
/** A dead snag, about 3.4 m high, for the high ground behind the banks. */
export function buildSnag(seed) {
  const [K, , done] = pair(seed * 43 + 23);
  const q = luck(seed, 849);
  const l = (q(1) - 0.5) * 0.9;
  const m = (q(2) - 0.5) * 0.9;
  const T = bough(K, [[0, -0.3, 0], [l * 0.25, 1.2, m * 0.2], [l * 0.7, 2.4, m * 0.6], [l * 0.55, 3.4, m]], 0.3, 0.1, seed * 3, { sides: 7, n: 2, flare: 0.2, ridge: 0.16, mossy: 0.4 });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + seed * 1.3;
    const b = T[2 + (k % 3)];
    const r = 0.9 + q(k, 3) * 0.9;
    const L = bough(K, [b, [b[0] + Math.cos(a) * r * 0.5, b[1] + 0.12, b[2] + Math.sin(a) * r * 0.5], [b[0] + Math.cos(a) * r, b[1] + 0.3 + q(k, 4) * 0.7, b[2] + Math.sin(a) * r]], 0.12, 0.035, seed * 5 + k, { sides: 5, n: 2, mossy: 0.7 });
    beard(K, [L[2][0], L[2][1] - 0.03, L[2][2]], 0.95, seed * 7 + k, { n: 4, wide: 0.5, side: [Math.cos(a), 0, Math.sin(a)], out: [-Math.sin(a), 0, Math.cos(a)], w: 0.08 });
    cushion(K, [L[2][0], L[2][1] + 0.05, L[2][2]], [0.24, 0.16], 0.09, seed + k);
  }
  return done();
}

/* ------------------------------------------------ what grows there ------------------------------------------------ */

/** Grave reeds and cattails, taller than a hunter by `tall`. */
export function buildReedClump(seed, tall = 1) {
  const [K, , done] = pair(seed * 47 + 29);
  K.footHigh = 0.9;
  K.foot = 0.45;
  reeds(K, [0, 0, 0], 0.62, 14 + (seed % 3) * 2, 4 + (seed % 2), 2.45 * tall, seed);
  return done();
}
/** Foxfire on wet peat: a cluster of lit toadstools, the tallest in the middle. */
export function buildFoxfire(seed) {
  const [K, G, done] = pair(seed * 53 + 31);
  K.foot = 1;
  const q = luck(seed, 850);
  const n = 6 + (seed % 3);
  cushion(K, [0, 0.01, 0], [0.5, 0.42], 0.08, seed);
  for (let k = 0; k < n; k++) {
    const a = k * 2.1 + seed;
    const r = k ? 0.14 + q(k, 1) * 0.36 : 0.02;
    const h = k ? 0.12 + q(k, 2) * 0.44 : 0.66;
    toadstool(K, G, [Math.cos(a) * r, 0.02, Math.sin(a) * r], h, 0.08 + h * 0.2, seed * 9 + k);
  }
  return done();
}
/** A drowned lantern adrift, canted over on a raft of weed: its candle still alight, or (even seeds) a wisp in it. */
export function buildFloatLantern(seed) {
  const [K, G, done] = pair(seed * 59 + 37);
  K.foot = 1;
  const q = luck(seed, 851);
  cushion(K, [0, 0.02, 0], [0.62, 0.5], 0.09, seed, [WEED[2], WEED[1], WEED[3], WEED[0]]);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + q(k, 1) * 0.5;
    const f = [Math.cos(a), 0, Math.sin(a)];
    const l = 0.55 + q(k, 2) * 0.45;
    const o = [0.34, 0.6, 0.85, 1].map((t, i) => go(go([0, 0.055 - i * 0.012, 0], f, t * l), [-f[2], 0, f[0]], Math.sin(t * 5 + k) * 0.07));
    strand(K, o, 0.1, pick(WEED, k, seed), UP, { side: [-f[2], 0, f[0]], back: false });
  }
  // Leaves of a lily that has grown round it.
  for (const [x, z, r] of [[-0.42, 0.24, 0.2], [0.4, -0.3, 0.17], [-0.12, -0.44, 0.15]]) K.disc([x, 0.05, z], 'y', r, 0x5c8c40, { sides: 9, stuff: SKIN.LEAF });
  both(K, G, [-0.05, 0.02, 0], { roll: -0.32, yaw: seed }, () => hungLamp(K, G, [0, 0.72, 0], 0.72, 0, seed % 2 ? AMBER : WISP));
  return done();
}
/** Lily leaves lying together on still water (y 0), a metre or so of them: round, notched, turned up a little at the rim; every third has a flower. */
export function buildLilyRaft(seed) {
  const [K, , done] = pair(seed * 103 + 79);
  K.foot = 1;
  const q = luck(seed, 868);
  const leaf = (x, z, r, turn, color, y) => {
    const N = 9;
    const at = (k, t, up) => {
      const a = turn + 0.24 + (k / N) * (TAU - 0.48);
      return [x + Math.cos(a) * r * t, y + up, z + Math.sin(a) * r * t];
    };
    K.next();
    for (let k = 0; k < N; k++) {
      K.face([[x, y + 0.004, z], at(k + 1, 0.86, 0.012), at(k, 0.86, 0.012)], UP, shade(color, k % 2 ? 1.04 : 0.95), { stuff: SKIN.LEAF, tones: [0.82, 1, 1] });
      K.face([at(k, 0.86, 0.012), at(k + 1, 0.86, 0.012), at(k + 1, 1, 0.034), at(k, 1, 0.034)], UP, shade(mix(color, 0x8a7a3c, 0.3), k % 2 ? 1.06 : 0.98), { stuff: SKIN.LEAF });
    }
  };
  const n = 4 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + seed;
    const d = k ? 0.3 + q(k, 1) * 0.3 : 0;
    leaf(Math.cos(a) * d, Math.sin(a) * d, 0.17 + q(k, 2) * 0.14, q(k, 3) * TAU, pick([0x4f8a3c, 0x65a04a, 0x3d7236, 0x7c9a46], k, seed), 0.004 + k * 0.006);
  }
  if (seed % 3 === 0) {
    for (const [m, r, h, c] of [[8, 0.13, 0.05, 0xe49ab8], [6, 0.08, 0.11, 0xf6ccdc]]) for (let k = 0; k < m; k++) {
      const a = (k / m) * TAU + r * 9;
      const [cs, sn] = [Math.cos(a), Math.sin(a)];
      const [f, w] = [[0.1 + cs * 0.02, 0.04, 0.08 + sn * 0.02], r * 0.34];
      const mid = [f[0] + cs * r * 0.55, 0.04 + h * 0.45, f[2] + sn * r * 0.55];
      const P = [f, [mid[0] - sn * w, mid[1], mid[2] + cs * w], [f[0] + cs * r, 0.04 + h, f[2] + sn * r], [mid[0] + sn * w, mid[1], mid[2] - cs * w]];
      K.face(P, [-cs * 0.4, 1, -sn * 0.4], c, { stuff: SKIN.CLOTH, tones: [0.8, 1, 1.08, 1] });
    }
    K.orb([0.1, 0.085, 0.08], [0.032, 0.03, 0.032], 0xe8c040, { rows: 3, sides: 6, stuff: SKIN.CLOTH });
  }
  return done();
}
/** An eel-trap lying where it was lost, 1.7 m long along z, stove in on one side. */
export function buildEelTrap(seed) {
  const [K, , done] = pair(seed * 61 + 41);
  eelTrap(K, [0, 0.4, 0], 1.68, 0.42, seed, (a, v) => a > 0.08 && a < 0.3 + seed * 0.02 && v > 0.4 && v < 0.68);
  K.line(curve([[0.3, 0.72, -0.6], [0.5, 0.4, -0.75], [0.62, 0.05, -0.5], [0.5, 0.03, -0.1], [0.74, 0.03, 0.2]], 2), 0.02, (t, j) => shade(ROPE, j % 2 ? 0.8 : 1), { sides: 4 });
  weed(K, [0.1, 0.8, 0.3], { n: 4, len: 0.6, w: 0.08, wide: 0.4, side: [0, 0, 1], out: [1, 0, 0], seed, back: true, off: 0.36 });
  tuft(K, [-0.2, 0, 0.5], { n: 6, len: 0.36, seed: seed + 2 });
  return done();
}

/* ------------------------------------------------ on the banks ------------------------------------------------ */

/** Cushions of bog moss grown together, a metre or so across. */
export function buildHummock(seed) {
  const [K, , done] = pair(seed * 67 + 43);
  K.foot = 1;
  const q = luck(seed, 852);
  const red = seed % 4 === 3;
  for (let k = 0; k < 3 + (seed % 2); k++) {
    const a = k * 2.2 + seed;
    const r = k ? 0.3 + q(k, 1) * 0.12 : 0;
    cushion(K, [Math.cos(a) * r, 0, Math.sin(a) * r], [0.28 + q(k, 2) * 0.22, 0.26 + q(k, 3) * 0.2], 0.13 + q(k, 4) * 0.17, seed * 5 + k, red && k === 0 ? [0x7a3a2c, 0x8f4c34, 0xa46444, 0x5c2c22] : k % 3 === 1 ? [0x7c8438, 0x93984a, 0xa8a860, 0x626c2c] : MOSS);
  }
  return done();
}
/** A tuft of sedge: arching blades, a few gone the colour of straw. */
export function buildSedge(seed) {
  const [K, , done] = pair(seed * 71 + 47);
  K.footHigh = 0.3;
  K.foot = 0.5;
  reeds(K, [0, 0, 0], 0.14, 11, 0, 0.8 + (seed % 3) * 0.14, seed + 40);
  return done();
}
/** Moss hung over the lip of a bank: a metre of it, the lip at the origin, hanging before a wall that faces +z. */
export function buildLipMoss(seed) {
  const [K, , done] = pair(seed * 73 + 53);
  K.foot = 1;
  const q = luck(seed, 853);
  cushion(K, [0, -0.03, 0.02], [0.42 + q(1) * 0.16, 0.24], 0.14, seed);
  beard(K, [0, -0.02, 0.2], 0.62 + q(2) * 0.4, seed, { n: 9, wide: 0.92, w: 0.09, back: false });
  beard(K, [(q(3) - 0.5) * 0.4, 0, 0.14], 1.1 + q(4) * 0.4, seed + 9, { n: 4, wide: 0.5, w: 0.08, back: false });
  return done();
}
/** Roots of bog oak that come over the lip of a bank (the origin, its wall facing +z) and down into the water 1.6 below. */
export function buildBankRoot(seed) {
  const [K, , done] = pair(seed * 79 + 59);
  K.foot = 1;
  const q = luck(seed, 854);
  const n = 1 + (seed % 3 > 0);
  for (let k = 0; k < n; k++) {
    const x = n > 1 ? (k - 0.5) * 0.5 : 0;
    const e = x + (q(k, 1) - 0.5) * 0.9;
    const r = 0.15 + q(k, 2) * 0.06;
    const out = 0.62 + q(k, 3) * 0.5;
    const P = bough(K, [[x - 0.1, -0.06, -0.7], [x, 0.06, -0.12], [x * 0.7 + e * 0.3, -0.34, 0.36], [x * 0.3 + e * 0.7, -1.02, out * 0.62], [e, -1.85, out]], r, r * 0.45, seed * 7 + k, { sides: 7, n: 2, water: -1.3, mossy: 0.22, bare: 0.1 });
    const p = P[Math.round(P.length * 0.6)];
    const s = q(k, 4) > 0.5 ? 1 : -1;
    bough(K, [p, [p[0] + s * 0.22, p[1] - 0.36, p[2] + 0.2], [p[0] + s * 0.42, -1.8, p[2] + 0.34]], r * 0.6, r * 0.28, seed * 9 + k, { sides: 5, n: 1, water: -1.3, mossy: 0.2 });
  }
  return done();
}
/** Bracket fungus on the face of a bank, at the origin and facing +z; even seeds are foxfire. */
export function buildBrackets(seed) {
  const [K, G, done] = pair(seed * 83 + 61);
  K.foot = 1;
  shelves(K, seed % 2 ? null : G, [0, 0, 0.02], 0, 0.2, 3, seed);
  shelves(K, seed % 2 ? null : G, [0.32, 0.22, 0.02], 0.2, 0.14, 2, seed + 4);
  return done();
}
const TURF = [0x4a3626, 0x5d4631, 0x6f553a, 0x3c2c20];
/** One cut turf about p, `yaw` round, `s` its half sizes: slumped, its corners gone, threads of root in it. */
function turf(K, [x, y, z], yaw, [a, h, b], seed) {
  const q = luck(seed, 855);
  const j = (k) => 1 + (q(k) - 0.5) * 0.16;
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (u, v, w) => [x + u * c + w * s, y + v, z - u * s + w * c];
  const ring = (v, k) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w], i) => at(u * a * k * j(i + v * 40), v, w * b * k * j(i + 9)));
  K.next();
  K.of(SKIN.EARTH).hexa([...ring(0, 1), ...ring(h * 2 * j(20), 0.86)], shade(pick(TURF, seed, 1), 0.86 + q(30) * 0.34), {});
}
/** Five turves laid out in a row along x to dry, 0.95 m apart. */
export function buildTurves(seed) {
  const [K, , done] = pair(seed * 89 + 67);
  K.foot = 1;
  const q = luck(seed, 856);
  for (let k = 0; k < 5; k++) {
    if (q(k, 1) > 0.88) continue;
    turf(K, [-1.9 + k * 0.95 + (q(k, 2) - 0.5) * 0.12, 0, (q(k, 3) - 0.5) * 0.12], (q(k, 4) - 0.5) * 0.34, [0.29, 0.055, 0.16], seed * 9 + k);
    if (q(k, 5) > 0.72) turf(K, [-1.9 + k * 0.95, 0.1, 0.02], 1.2 + q(k, 6) * 0.6, [0.27, 0.05, 0.15], seed * 9 + k + 50);
  }
  return done();
}
/** Turves stacked in a beehive to dry, moss on its head; the second has the spade left standing in it. */
export function buildTurfStack(seed) {
  const [K, , done] = pair(seed * 97 + 71);
  for (let c = 0; c < 6; c++) {
    const n = 8 - c;
    const r = 0.46 - c * 0.066;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + c * 0.42 + seed;
      turf(K, [Math.cos(a) * r, c * 0.165, Math.sin(a) * r], -a + Math.PI / 2, [0.2, 0.08, 0.13], seed * 31 + c * 9 + k);
    }
  }
  cushion(K, [0, 0.98, 0], 0.26, 0.14, seed);
  if (seed % 2 === 0) {
    const [f, t] = [[0.5, 0.05, 0.2], [0.72, 1.6, 0.34]];
    K.rod(lerp3(f, t, 0.26), t, 0.026, 0x9a7d54, { sides: 6, stuff: SKIN.WOOD });
    K.bar([0.62, 1.62, 0.2], [0.84, 1.62, 0.5], 0.05, 0.05, 0x8a6d48, { stuff: SKIN.WOOD });
    K.bar(f, lerp3(f, t, 0.3), 0.18, 0.02, 0x6a625a, { stuff: SKIN.IRON, up: [0.6, 0, -0.8] });
  }
  return done();
}

/* ------------------------------------------------ what lies drowned ------------------------------------------------ */

const DRIFT = [0x9a9378, 0xb0a98c, 0x7f7a63];
/** Pale things drowned in the cavern, the water a hand deep over them (0.2 m up): the ribs of a punt, a long skeleton, a fallen oak's roots. */
export function buildSunken(kind, seed) {
  const [K, , done] = pair(seed * 101 + 73);
  K.foot = 1;
  const q = luck(seed, 857);
  if (kind === 'punt') {
    K.bar([-3, 0.05, 0], [3, 0.08, 0.04], 0.26, 0.12, DRIFT[0], { stuff: SKIN.WOOD });
    const wide = (x) => 1.02 * Math.max(0, 1 - (x / 3.2) ** 4) ** 0.7;
    for (let k = 0; k < 10; k++) {
      const x = -2.6 + k * 0.58;
      for (const s of [1, -1]) {
        if (q(k, s + 2) > 0.88) continue;
        const w = wide(x);
        const up = q(k, s + 5) > 0.3 ? 0.36 + q(k, s + 8) * 0.2 : 0.14;
        K.line(curve([[x, 0.1, 0], [x, 0.13, s * w * 0.6], [x + (q(k, 7) - 0.5) * 0.1, up * 0.6, s * w * 0.94], [x + (q(k, 7) - 0.5) * 0.14, up, s * w * 1.06]], 2), (t) => 0.062 - t * 0.02, shade(DRIFT[k % 3], 0.9 + q(k, 9) * 0.2), { sides: 5, stuff: SKIN.WOOD });
      }
    }
    // Two strakes still hold on one side.
    for (const [a, b, c] of [[[-2.3, 0.2, 0.86], [1.9, 0.18, 1.04], DRIFT[1]], [[-1.2, 0.32, 0.98], [2.5, 0.26, 0.84], DRIFT[0]]]) K.bar(a, b, 0.05, 0.2, c, { stuff: SKIN.WOOD, up: UP });
    tuft(K, [-1.4, 0.05, 0.2], { n: 6, len: 0.4, seed });
    tuft(K, [1.6, 0.05, -0.4], { n: 6, len: 0.36, seed: seed + 3 });
  } else if (kind === 'ribs') {
    // A long spine, ribs arching off it, the skull at one end and the tail trailing off the other.
    const tone = (k, j) => shade(j % 2 ? BONE : mix(BONE, 0x6a7450, 0.3), 0.9 + hash3(k, j, seed, 858) * 0.2);
    for (let k = 0; k < 17; k++) {
      const x = 1.9 - k * 0.36;
      const s = k < 11 ? 1 : 1 - (k - 10) * 0.12;
      K.chunk([x, 0.1, k < 11 ? 0 : Math.sin((k - 10) * 0.8) * 0.25], [0.15 * s, 0.1 * s, 0.12 * s], tone(k, 0), { stuff: SKIN.BONE, n: 7, seed: k });
      if (k < 11) K.bar([x, 0.16, 0], [x - 0.08, 0.32, 0], 0.05, 0.07, tone(k, 1), { stuff: SKIN.BONE, to: [0.4, 0.5], skip: 'n' });
    }
    for (let k = 0; k < 8; k++) {
      const x = -1.7 + k * 0.46;
      const w = 0.7 + Math.sin(((k + 0.5) / 8) * Math.PI) * 0.52;
      for (const s of [1, -1]) if (q(k, s + 2) < 0.9) K.line(curve([[x, 0.14, s * 0.08], [x + 0.04, 0.34, s * w * 0.4], [x + 0.1, 0.4, s * w * 0.8], [x + 0.16, 0.22 + q(k, s + 6) * 0.1, s * w]], 2), (t) => 0.052 - t * 0.026, tone(k, s + 3), { sides: 5, stuff: SKIN.BONE });
    }
    // A long low skull with teeth.
    shell(K, 8, 5, (i, j) => {
      const a = (i / 8) * TAU;
      const [r, x] = [[0.2, 2.05], [0.33, 2.3], [0.3, 2.62], [0.17, 2.95], [0.13, 3.3], [0.07, 3.46]][j];
      return [x, 0.13 + Math.sin(a) * r * 0.55 + (j < 3 ? 0.06 : 0), Math.cos(a) * r];
    }, (i, j) => tone(i, j), { stuff: SKIN.BONE, wrap: true, side: -1 });
    for (const s of [1, -1]) {
      K.disc([2.52, 0.27, s * 0.16], [0, 0.8, s * 0.6], 0.075, 0x14140f, { sides: 6, stuff: SKIN.DARK });
      for (let k = 0; k < 5; k++) K.bar([2.8 + k * 0.13, 0.1, s * (0.17 - k * 0.018)], [2.82 + k * 0.13, 0.0, s * (0.2 - k * 0.018)], 0.03, 0.03, shade(BONE, 1.15), { stuff: SKIN.BONE, to: [0.2, 0.2], skip: 'n' });
    }
    tuft(K, [-0.6, 0.02, 0.5], { n: 6, len: 0.34, seed });
  } else {
    // The stump of a fallen bog oak and its roots spread on the bottom round it.
    limb(K, [[0, -0.1, 0], [0.02, 0.2, 0], [0.05, 0.46, -0.03]], (t, a) => (0.5 - t * 0.14) * (1 + 0.12 * Math.sin(a * 5 + seed)), (t, a, out, k, j) => shade(OAK[2], 0.9 + hash3(j, k, seed, 859) * 0.4), { sides: 10, stuff: SKIN.ROUGH, capB: PALE });
    cushion(K, [0.05, 0.47, -0.04], [0.3, 0.26], 0.1, seed);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + q(k, 1) * 0.5;
      const l = 2.1 + q(k, 2) * 1.3;
      const d = (r, y, t = 0) => [Math.cos(a + t) * r, y, Math.sin(a + t) * r];
      const P = bough(K, [d(0.28, 0.24), d(0.95, 0.2 + q(k, 3) * 0.16), d(l * 0.62, 0.12, 0.25), d(l, 0.02, 0.1)], 0.16, 0.05, seed * 7 + k, { sides: 6, n: 2, tones: [0x5a4a34, 0x7a6848, PALE], mossy: 0.25 });
      if (q(k, 4) > 0.4) K.line([P[4], go(P[4], [Math.cos(a - 0.7), 0.05, Math.sin(a - 0.7)], 0.4), go(P[4], [Math.cos(a - 0.9), -0.12, Math.sin(a - 0.9)], 0.8)], (t) => 0.06 * (1 - t * 0.7), PALE, { sides: 5, stuff: SKIN.ROUGH });
    }
  }
  return done();
}

/** A grave marker of weathered board at `at`, leaning: a cross, or a board with a rounded head. */
function marker(K, at, yaw, lean, h, kind, seed) {
  const c = shade(pick(DRIFT, seed, 2), 0.96 + hash3(seed, 1, 1, 860) * 0.2);
  K.in(at, { yaw, roll: lean, pitch: lean * 0.4 }, () => {
    if (kind) {
      K.box(-0.09, -0.5, -0.045, 0.09, h, 0.045, c, { stuff: SKIN.WOOD });
      K.box(-0.42, h * 0.62, -0.06, 0.42, h * 0.62 + 0.17, 0.035, shade(c, 0.9), { stuff: SKIN.WOOD });
      for (const x of [-0.05, 0.05]) K.disc([x, h * 0.62 + 0.085, 0.046], 'z', 0.014, 0x3a2c22, { sides: 5, stuff: SKIN.IRON });
      K.line([[-0.2, h * 0.7, 0.06], [-0.24, h * 0.42, 0.09], [0.02, h * 0.34, 0.1], [0.22, h * 0.46, 0.09], [0.2, h * 0.7, 0.06]], 0.014, ROPE, { sides: 4, ends: false });
    } else {
      const w = 0.27;
      K.box(-w, -0.5, -0.05, w, h * 0.74, 0.05, c, { stuff: SKIN.WOOD });
      K.turn([0, h * 0.74, -0.05], 'z', [[0, 0], [w, 0, c, SKIN.WOOD], [w, 0.1, c, SKIN.WOOD], [0, 0.1, c, SKIN.WOOD]], { sides: 14 });
      for (let k = 0; k < 3; k++) K.box(-w * 0.6, h * (0.34 + k * 0.12), 0.05, w * (0.6 - (k % 2) * 0.3), h * (0.34 + k * 0.12) + 0.025, 0.056, shade(c, 0.5), { stuff: SKIN.BARE });
    }
    cushion(K, [kind ? 0 : 0.05, kind ? h : h * 0.74 + w0, 0], [0.12, 0.07], 0.05, seed);
  });
}
const w0 = 0.26;

/**
 * The hydra's midden against the cavern's far wall, 15 m of it, its middle at the origin: a bank of peat with two punts wrecked on
 * it (one keel up and stove in, one stood on its stern), grave markers sunk before it, bones, lanterns still burning, reeds.
 */
export function buildWreck() {
  const [K, G, done] = pair(1013);
  const q = luck(1, 861);
  const high = (x, z) => {
    const d = Math.hypot(x / 7.4, z / 3.7);
    return (1 - d * d) * 2.35 + (noise3(x * 0.7, 0, z * 0.7, 880) - 0.5) * 0.8 * Math.max(0, 1 - d * 0.7) - 0.05;
  };
  // The bank: rings out from its middle, moss grown over it in patches.
  shell(K, 52, 12, (i, j) => {
    const a = (i / 52) * TAU;
    const r = ((12 - j) / 12) ** 0.85 * (1.02 + (noise3(Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4, 862) - 0.5) * 0.14);
    const [x, z] = [Math.cos(a) * 7.4 * r, Math.sin(a) * 3.7 * r];
    return [x, j === 0 ? -0.2 : high(x, z), z];
  }, (i, j, n) => {
    const a = ((i + 0.5) / 52) * TAU;
    const r = ((11.5 - j) / 12) ** 0.85;
    const [x, z] = [Math.cos(a) * 7.4 * r, Math.sin(a) * 3.7 * r];
    const luck_ = hash3(i, j, 5, 863);
    const peat = mix(0x2e241a, 0x4a3828, noise3(x * 0.8, 0, z * 0.8, 864));
    const grown = Math.min(1, Math.max(0, (noise3(x * 0.55, 3, z * 0.55, 865) + n[1] * 0.3 - 0.62) * 4.5));
    return shade(mix(j === 0 ? 0x241d16 : peat, mix(MOSS[0], MOSS[1], luck_), j ? grown * 0.85 : 0), 0.8 + luck_ * 0.16);
  }, { stuff: SKIN.EARTH, wrap: true });
  for (let k = 0; k < 16; k++) {
    const [x, z] = [(q(k, 1) - 0.5) * 11, (q(k, 2) - 0.5) * 5];
    if (Math.hypot(x / 7.4, z / 3.7) < 0.9) cushion(K, [x, high(x, z), z], [0.5 + q(k, 3) * 0.5, 0.4 + q(k, 4) * 0.3], 0.2, k + 70);
  }
  /** A punt along x, `L` long, its bottom at y 0 and up: strakes over ribs, holes where `gone(t, side, row)`. */
  const punt = (L, W2, H2, gone, seed) => {
    const N = 11;
    const half = (t) => W2 * (0.62 + 0.38 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.5);
    const lift = (t) => H2 * 0.75 * (Math.max(0, 0.2 - t) / 0.2 + Math.max(0, t - 0.8) / 0.2) ** 1.6;
    const ring = (t) => {
      const x = (t - 0.5) * L;
      const [w, y] = [half(t), lift(t)];
      return [[x, H2 + y * 0.3, -w * 1.12], [x, H2 * 0.5 + y * 0.6, -w * 1.02], [x, y, -w * 0.84], [x, y, -w * 0.42], [x, y, 0], [x, y, w * 0.42], [x, y, w * 0.84], [x, H2 * 0.5 + y * 0.6, w * 1.02], [x, H2 + y * 0.3, w * 1.12]];
    };
    for (let i = 0; i < 8; i++) for (let k = 0; k < N; k++) {
      const [t0, t1] = [k / N, (k + 1) / N];
      if (gone((t0 + t1) / 2, i)) continue;
      const [A, B] = [ring(t0), ring(t1)];
      const c = shade(pick(BOARD, i, seed), 0.72 + hash3(i, k >> 2, seed, 864) * 0.3);
      const m = lerp3(A[i], B[i + 1], 0.5);
      const out = i < 2 ? [0, -0.3, -1] : i > 5 ? [0, -0.3, 1] : [0, -1, 0];
      const P = [A[i], A[i + 1], B[i + 1], B[i]];
      K.next();
      K.grain = [1, 0, 0];
      K.face(P, out, c, { stuff: SKIN.WOOD, rims: [k ? 1 : 0.2, 0, k < N - 1 ? 1 : 0.2, 0] });
      K.face(P.map((p) => lerp3(p, [m[0], H2, 0], 0.03)), out.map((v) => -v), shade(c, 0.6), { stuff: SKIN.WOOD, rims: [1, 0, 1, 0] });
      K.grain = null;
    }
    for (let k = 1; k < N; k += 1.25) K.line(ring(k / N).map((p) => lerp3(p, [p[0], H2, 0], 0.07)), 0.05, shade(OAK[2], 1.1), { sides: 4, stuff: SKIN.WOOD });
    for (const s of [0, 8]) for (let k = 0; k < N; k++) if (!gone((k + 0.5) / N, s ? 7 : 0)) K.bar(ring(k / N)[s], ring((k + 1) / N)[s], 0.09, 0.08, BOARD[3], { stuff: SKIN.WOOD, skip: 'nf' });
    for (const t of [0, 1]) {
      const R = ring(t);
      K.face([R[0], R[2], R[6], R[8]], [t ? 1 : -1, 0, 0], BOARD[2], { stuff: SKIN.WOOD });
      K.face([R[0], R[2], R[6], R[8]].map((p) => [p[0] + (t ? -0.04 : 0.04), p[1], p[2]]), [t ? -1 : 1, 0, 0], shade(BOARD[2], 0.7), { stuff: SKIN.WOOD });
    }
  };
  // One lies keel up along the top, a hole stove in it.
  K.in([0.3, 3.55, 0.4], { yaw: -0.09, roll: Math.PI + 0.07, pitch: 0.16 }, () => punt(9.4, 1.3, 0.85, (t, i) => Math.hypot((t - 0.44) * 6.4, i - 3) < 1.7 || hash3(Math.floor(t * 11), i, 3, 865) > 0.93, 1));
  // The other stands on its stern behind, its bow in the air.
  K.in([-4.7, 1.9, -1.5], { yaw: 0.5, roll: 1.12, pitch: 0.2 }, () => punt(5.4, 0.95, 0.7, (t, i) => t < 0.5 && hash3(Math.floor(t * 11), i, 4, 865) > 0.55, 2));
  for (const [x, z, y] of [[-3.6, -0.6, 4.3], [-5.4, -1.2, 3.4]]) beard(K, [x, y, z], 1.1, x + 30, { n: 5, wide: 0.6 });
  beard(K, [2.2, 3.5, 1.72], 0.8, 5, { n: 9, wide: 2.4, back: false });
  beard(K, [-2.3, 3.5, 1.5], 0.7, 6, { n: 6, wide: 1.4, back: false });
  cushion(K, [1.9, 3.62, 0.5], [1.1, 0.5], 0.15, 7);
  // The markers of those who came before.
  for (let k = 0; k < 7; k++) {
    const x = -6.2 + k * 2.08 + (q(k, 5) - 0.5) * 0.5;
    const z = 2.75 + q(k, 6) * 1.1;
    marker(K, [x, Math.max(0.35, high(x, z)), z], (q(k, 7) - 0.5) * 0.7, (q(k, 8) - 0.5) * 0.6, 1.5 + q(k, 9) * 0.5, k % 3 !== 1, k + 1);
  }
  // Bones it has done with.
  for (const [x, z, s, yaw] of [[-2.2, 2.7, 0.36, 0.4], [3.1, 2.9, 0.32, -0.5], [0.7, 3.1, 0.3, 0.1], [5.2, 2.1, 0.4, -0.9]]) K.in([x, high(x, z) - 0.02, z], { yaw, roll: 0.2 }, () => skull(K, { s, bone: BONE, jaw: x < 1 }));
  for (let k = 0; k < 6; k++) {
    const x = 3.6 + k * 0.34;
    K.line(curve([[x, high(x, 1.6), 1.6], [x + 0.05, high(x, 2) + 0.75, 1.9], [x + 0.12, high(x, 2.4) + 0.85, 2.5], [x + 0.16, high(x, 2.9) + 0.3, 2.9]], 2), (t) => 0.06 - t * 0.03, shade(BONE, 0.88 + (k % 2) * 0.12), { sides: 5, stuff: SKIN.BONE });
  }
  // Lanterns drowned in the heap, still burning.
  for (const [x, z, lean] of [[-5.2, 0.9, 0.4], [-2.1, 2.5, -0.3], [2.9, 2.3, 0.3], [5.5, 0.6, -0.4]]) both(K, G, [x, high(x, z) - 0.08, z], { roll: lean, yaw: x }, () => hungLamp(K, G, [0, 0.8, 0], 0.8, 0));
  K.rod([0.4, 3.9, 0.3], [0.52, 5.3, 0.38], 0.05, OAK[2], { sides: 6, stuff: SKIN.ROUGH });
  K.bar([0.5, 5.2, 0.36], [0.96, 5.24, 0.42], 0.04, 0.04, RUST, { stuff: SKIN.IRON });
  hungLamp(K, G, [0.93, 5.22, 0.42], 0.74, 0.2);
  K.in([3.4, 3.95, 0.2], { yaw: 0.8, roll: 0.3 }, () => eelTrap(K, [0, 0, 0], 1.5, 0.4, 3, (a, v) => a < 0.3 && v > 0.5));
  for (const [x, z, k] of [[-6.4, 0.4, 1], [-4.1, 1.9, 2], [6.3, 0.9, 3], [4.7, -1.1, 4], [-0.6, -2.2, 5], [2, -2.1, 6], [-2.8, -1.9, 7], [6.2, -0.8, 8]]) reeds(K, [x, high(x, z), z], 0.5, 9, 3, 2.3 + q(k, 11) * 0.9, k + 90);
  return done();
}

/** A wayside shrine, 1.6 m wide and 2.4 high, facing +z: a cell of mossed stone under a roof of two boards, a wisp-candle in it, charms, stubs of candle. */
export function buildShrine() {
  const [K, G, done] = pair(1021);
  const S = [0x7a8076, 0x8a9085, 0x6b716a, 0x979c8f];
  const box = (x0, y0, z0, x1, y1, z1, k) => K.box(x0, y0, z0, x1, y1, z1, pick(S, k, 3), { stuff: SKIN.STONE });
  box(-0.62, -0.12, -0.42, 0.62, 0.16, 0.46, 1);
  K.of(SKIN.STONE).masonry(-0.48, 0.16, -0.34, 0.48, 0.84, 0.3, S, { row: 0.22, long: 0.36, out: 0.02, mortar: 0x4a4e46 });
  box(-0.55, 0.84, -0.38, 0.55, 0.94, 0.38, 2);
  // The cell: a back, two sides, an arched stone over them.
  K.box(-0.46, 0.94, -0.34, 0.46, 1.6, -0.18, 0x4c524a, { stuff: SKIN.STONE });
  for (const s of [-1, 1]) {
    K.box(s * 0.28, 0.94, -0.2, s * 0.47, 1.5, 0.28, pick(S, s + 4, 3), { stuff: SKIN.STONE });
    K.box(s * 0.265, 1.44, -0.2, s * 0.49, 1.52, 0.31, S[3], { stuff: SKIN.STONE });
  }
  const arc = Array.from({ length: 9 }, (_, k) => [Math.cos((k / 8) * Math.PI) * 0.28, 1.52 + Math.sin((k / 8) * Math.PI) * 0.26]);
  for (let k = 0; k < 8; k++) {
    const [a, b] = [arc[k], arc[k + 1]];
    const top = (p) => [p[0] * 1.72, Math.max(p[1], 1.93 - Math.abs(p[0]) * 0.1)];
    const [c, d] = [k === 0 ? [0.48, 1.52] : top(a), k === 7 ? [-0.48, 1.52] : top(b)];
    K.next();
    K.hexa([[a[0], a[1], -0.2], [b[0], b[1], -0.2], [d[0], d[1], -0.2], [c[0], c[1], -0.2], [a[0], a[1], 0.28], [b[0], b[1], 0.28], [d[0], d[1], 0.28], [c[0], c[1], 0.28]], pick(S, k, 9), { stuff: SKIN.STONE });
  }
  // The roof: boards lapped down from a ridge, moss on them.
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const [x0, x1] = [k * 0.27, k * 0.27 + 0.34];
      K.bar([s * (x0 + x1) * 0.5, 2.27 - (x0 + x1) * 0.25 + 0.02 * (2 - k), -0.5], [s * (x0 + x1) * 0.5, 2.27 - (x0 + x1) * 0.25 + 0.02 * (2 - k), 0.52], 0.36, 0.04, pick(BOARD, k + s, 4), { stuff: SKIN.WOOD, up: [s * 0.45, 0.9, 0] });
    }
    K.bar([s * 0.02, 2.28, 0.47], [s * 0.74, 1.93, 0.47], 0.05, 0.11, BOARD[2], { stuff: SKIN.WOOD });
    cushion(K, [s * 0.42, 2.12, s * 0.2], [0.24, 0.3], 0.1, s + 5);
  }
  K.bar([0, 2.33, -0.54], [0, 2.33, 0.56], 0.13, 0.07, BOARD[0], { stuff: SKIN.WOOD });
  beard(K, [0.6, 1.98, 0.5], 0.5, 3, { n: 4, wide: 0.3 });
  beard(K, [-0.55, 1.98, 0.5], 0.36, 4, { n: 3, wide: 0.24 });
  taper(K, G, [0, 0.94, 0.02], 0.2, 0.05, WISP, { size: 0.17, seed: 1 });
  taper(K, G, [0.14, 0.94, 0.12], 0.1, 0.036, AMBER, { size: 0.11, seed: 2 });
  K.orb([-0.15, 0.99, 0.1], 0.05, BONE, { rows: 4, sides: 7, stuff: SKIN.BONE });
  // A rope of charms across it.
  const rope = Array.from({ length: 9 }, (_, k) => [-0.52 + k * 0.13, 0.82 - Math.sin((k / 8) * Math.PI) * 0.16, 0.4]);
  K.line(rope, 0.014, ROPE, { sides: 4 });
  rope.slice(1, 8).forEach((p, k) => (k === 4
    ? K.turn([p[0], p[1] - 0.13, p[2]], 'y', [[0.05, 0], [0.035, 0.07, RUST, SKIN.IRON], [0, 0.1, RUST, SKIN.IRON]], { sides: 7 })
    : K.chunk([p[0], p[1] - 0.06, p[2]], [0.022, 0.045 + (k % 2) * 0.02, 0.018], k % 3 ? BONE : WICKER[1], { stuff: SKIN.BONE, n: 6, seed: k })));
  // Stubs of candle on the step and the ground, two of them alight.
  for (const [x, z, h, lit] of [[-0.42, 0.38, 0.16, 1], [-0.22, 0.42, 0.07, 0], [0.24, 0.4, 0.2, 1], [0.44, 0.36, 0.06, 0]]) taper(K, G, [x, 0.16, z], h, 0.034, lit ? AMBER : null, { size: 0.1, seed: 4 + h * 20 });
  for (const [x, z] of [[-0.5, 0.5], [0.46, 0.48], [0.56, -0.2], [-0.58, -0.1]]) cushion(K, [x, 0.0, z], [0.26, 0.2], 0.16, x * 10 + 30);
  K.chunk([0, 0.165, 0.42], [0.09, 0.012, 0.06], WAX, { stuff: SKIN.BONE, n: 8, seed: 2 });
  return done();
}

/** A seep of black bog water for the glade outside, `r` across its middle, its water at y 0.03: a rim of trodden mud, weed and duckweed on it. */
export function buildMirePool(r, seed) {
  const [K, G, done] = pair(seed * 3 + 1);
  K.foot = 1;
  const q = luck(seed, 866);
  const N = 26;
  const shore = (a) => r * (0.9 + (noise3(Math.cos(a) * 1.6, 0, Math.sin(a) * 1.6, seed) - 0.5) * 0.42);
  const ring = (k, y) => Array.from({ length: N }, (_, i) => {
    const a = (i / N) * TAU;
    return [Math.cos(a) * shore(a) * k, y, Math.sin(a) * shore(a) * k];
  });
  const R = [ring(1.13, -0.05), ring(1.05, 0.07), ring(0.97, 0.03), ring(0.72, 0.03), ring(0.36, 0.03)];
  const tone = [null, 0x4a3b29, 0x3a3022, 0x26301f, 0x18231b];
  for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) {
    const n = (i + 1) % N;
    const c = tone[j + 1];
    const m = lerp3(R[j][i], R[j + 1][n], 0.5);
    K.face([R[j][i], R[j][n], R[j + 1][n], R[j + 1][i]], [j ? 0 : m[0] * 0.2, 1, j ? 0 : m[2] * 0.2], shade(c, 0.9 + hash3(i, j, seed, 867) * 0.2), { stuff: j < 2 ? SKIN.EARTH : SKIN.MARBLE, tones: [1, 1, 0.92, 0.92], end: false });
  }
  K.face([...R[4]].reverse(), UP, 0x111b17, { stuff: SKIN.MARBLE });
  // The sheen that lies on it, and leaves of duckweed.
  for (let k = 0; k < Math.round(r * 2.4); k++) {
    const a = q(k, 1) * TAU;
    const d = Math.sqrt(q(k, 2)) * r * 0.62;
    K.disc([Math.cos(a) * d, 0.034 + k * 0.0004, Math.sin(a) * d], 'y', 0.24 + q(k, 3) * 0.36, k % 3 ? 0x25382c : 0x33503c, { sides: 11, stuff: SKIN.BARE, squash: 0.5, turn: 0.4 });
  }
  for (let k = 0; k < Math.round(r * 15); k++) {
    const a = Math.floor(q(k, 4) * 5) * 1.3 + (q(k, 5) - 0.5) * 0.8;
    const d = shore(a) * (0.94 - q(k, 6) ** 2 * 0.5);
    K.disc([Math.cos(a) * d, 0.047, Math.sin(a) * d], 'y', 0.03 + q(k, 7) * 0.035, pick([0x6c8a34, 0x86a044, 0x587828], k, seed), { sides: 6, stuff: SKIN.LEAF });
  }
  for (let k = 0; k < Math.round(4 + r * 2); k++) {
    const a = (k / Math.round(4 + r * 2)) * TAU + q(k, 8);
    const d = shore(a) * 1.04;
    const p = [Math.cos(a) * d, 0.02, Math.sin(a) * d];
    if (k % 3 === 0) K.chunk(p, [0.12 + q(k, 9) * 0.12, 0.09, 0.12], 0x6a6c5e, { stuff: SKIN.STONE, n: 8, seed: k });
    else if (k % 3 === 1) cushion(K, p, [0.2 + q(k, 9) * 0.14, 0.18], 0.13, seed + k);
    else tuft(K, p, { n: 6, len: 0.34, seed: k + seed, tones: BEARD });
  }
  // A wisp or two sitting on the water.
  for (let k = 0; k < Math.max(1, Math.round(r * 0.6)); k++) {
    const a = q(k, 10) * TAU;
    G.orb([Math.cos(a) * r * 0.5, 0.12, Math.sin(a) * r * 0.5], 0.04, WISP[2], { rows: 4, sides: 6, stuff: SKIN.BARE });
  }
  return done();
}
