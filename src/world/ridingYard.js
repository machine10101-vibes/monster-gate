import { hash3, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { IRON_C, IRON_DARK, ROPE_C, bucket, sack, wheel } from './furnish.js';
import { cutMark } from './horseMarks.js';
import { DRESSED, GREEN, OAK, OAK2, PADDOCK, RIDING, ridingWalls } from './ridingHall.js';
import { HAY, bale, bedding, bridle, broom, gate, halter, hayHeap, hungRope, lean, pitchfork, pump, saddle, shovel, stalks, stoneTrough, trough } from './stableKit.js';

/** Round the Gilantre riding stable: its cobbled yard with everything in it, the paddock, the weathervane and the sign. */

const UP = [0, 1, 0];
const SETT = [0x8d8a84, 0x9b978f, 0x7e7a73, 0xa39f96, 0x86827a];
const DIRT = [0x86643f, 0x7f5e3b, 0x8c6b45, 0x7a5a39];
const RAIL = [0x927f66, 0x857259, 0x9a8871, 0x8a775e];
const Y = 0.02;

/* ----------------------------------------- the yard ----------------------------------------- */

function yardFloor(K, seed) {
  const { width: W, depth: D } = RIDING;
  const [ex, ez] = [10.9, 4.3];
  // Trodden earth, fraying into the grass, before the cobbles and at both ends of them.
  const straw = () => false;
  const fray = (x, z, q) => [Math.abs(x) > ex - 0.01 ? x - Math.sign(x) * q * 0.7 : x, z > ez - 0.01 ? z - q * 0.8 : z < -0.99 ? z + q * 0.4 : z];
  const o = { straw, move: fray, tones: [HAY, DIRT] };
  const sunk = (x, z) => (Math.abs(x) > ex - 0.72 || z > ez - 0.82 || z < -0.55 ? 0.1 : 0);
  bedding(K, -ex, 1.75, ex, ez, Y, { nx: 34, nz: 5, seed, edge: (x, z) => (Math.abs(x) > ex - 0.72 || z > ez - 0.82 ? 0.1 : 0), ...o });
  for (const s of [-1, 1]) bedding(K, s > 0 ? W / 2 + 0.5 : -ex, -1, s > 0 ? ex : -W / 2 - 0.5, 1.75, Y, { nx: 4, nz: 5, seed: seed + 3 + s, ...o, edge: (x, z) => (z > 1.7 && Math.abs(x) < ex - 0.72 ? 0 : sunk(x, z)) });
  // A gravel strip under the eaves' drip.
  for (const [x0, z0, x1, z1, nx, nz] of [[-W / 2 - 0.62, -D - 0.62, W / 2 + 0.62, -D - 0.1, 26, 1], [-W / 2 - 0.62, -D - 0.1, -W / 2 - 0.1, 0, 1, 12], [W / 2 + 0.1, -D - 0.1, W / 2 + 0.62, 0, 1, 12]])
    bedding(K, x0, z0, x1, z1, Y - 0.004, { nx, nz, seed: seed + 7, straw: () => false, stuff: [SKIN.EARTH, SKIN.ROUGH], tones: [DIRT, [0x8f8a80, 0x827d73, 0x989288]], move: (x, z, q) => [Math.abs(x) > W / 2 + 0.6 ? x + Math.sign(x) * (q - 0.5) * 0.24 : x, z < -D - 0.6 ? z + (q - 0.5) * 0.24 : z], edge: (x, z) => (Math.abs(x) > W / 2 + 0.45 || z < -D - 0.45 ? 0.08 : 0) });
  // Setts in staggered courses along the front, their crowns worn round.
  const [rows, h] = [7, 1.75 / 7];
  K.of(SKIN.STONE, [1, 0, 0]);
  for (let r = 0; r < rows; r++) {
    let x = -W / 2 - 0.5;
    for (let k = 0; x < W / 2 + 0.499; k++) {
      let x1 = x + 0.33 * (0.8 + hash3(k, r, seed, 731) * 0.45) * (k === 0 && r % 2 ? 0.5 : 1);
      if (x1 > W / 2 + 0.38) x1 = W / 2 + 0.5;
      const y = Y + 0.002 + hash3(k, r, seed, 732) * 0.012;
      K.next();
      K.face([[x, y, r * h], [x1, y, r * h], [x1, y, (r + 1) * h], [x, y, (r + 1) * h]], UP, SETT[Math.floor(hash3(k, r, seed, 733) * SETT.length)], { rims: [-1, -1, -1, -1], tones: [0.96, 1, 1.03, 0.99] });
      x = x1;
    }
  }
  // A kerb between the setts and the earth.
  for (let k = 0; k < 17; k++) K.box(-W / 2 - 0.5 + k + 0.005, 0, 1.7, -W / 2 + 0.5 + k - 0.005, Y + 0.035, 1.84, shade(DRESSED, 0.84 + hash3(k, 1, seed, 734) * 0.14), { stuff: SKIN.STONE, skip: k && k < 16 ? 'nbd' : 'n' });
  // Hoof prints from the doors to the paddock's gate.
  K.of(SKIN.EARTH);
  for (let k = 0; k < 15; k++) for (const s of [-1, 1]) {
    const [x, z] = [3 - k * 0.88 + s * 0.12, 2.75 + Math.sin(k * 0.7) * 0.5 + s * 0.15];
    const P = (a, r) => [x - Math.cos(a) * r, Y + 0.013, z + Math.sin(a) * r * 0.86];
    K.next();
    for (let j = 0; j < 4; j++) {
      const [a, b] = [-1.9 + j * 0.95, -1.9 + (j + 1) * 0.95];
      K.face([P(a, 0.055), P(b, 0.055), P(b, 0.095), P(a, 0.095)], UP, 0x5e452c, { rims: [0, 0, 0, 0] });
    }
  }
  K.of();
  stalks(K, -10, 1.95, 10, 3.6, 46, { y: Y + 0.006, seed: seed + 2, long: 0.34 });
}

/** The saddle on its stand beside the office, the peg rail with its tack, and oats in sacks. */
function tackOutside(K) {
  K.in([-9.3, 0.94, 1.1], 0, () => {
    const l = 0.55;
    K.box(-0.06, -0.13, -l, 0.06, 0, l, 0x7a5230, { stuff: SKIN.WOOD });
    for (const z of [-l + 0.12, l - 0.12]) {
      for (const s of [-1, 1]) K.bar([s * 0.32, -0.94, z * 1.1], [s * 0.03, -0.1, z], 0.075, 0.065, 0x6a4426, { up: [0, 0, 1], stuff: SKIN.WOOD, skip: 'nf' });
      K.box(-0.21, -0.66, z * 1.06 - 0.025, 0.21, -0.59, z * 1.06 + 0.025, 0x5c3a20, { stuff: SKIN.WOOD });
    }
    K.bar([0, -0.62, -l + 0.12], [0, -0.62, l - 0.12], 0.05, 0.07, 0x5c3a20, { up: UP, stuff: SKIN.WOOD, skip: 'nf' });
    saddle(K, l * 2);
  });
  K.in([-8.0, 1.62, -1.47], -Math.PI / 2, () => {
    K.box(-0.83, 0, 0, 0.83, 0.14, 0.05, 0x5f4029, { stuff: SKIN.WOOD, skip: 'a' });
    for (const x of [-0.55, 0, 0.55]) K.rod([x, 0.06, 0.04], [x, 0.09, 0.26], [0.022, 0.028], 0x8a6236, { sides: 6, stuff: SKIN.WOOD });
    K.in([-0.55, 0.06, 0.2], 0.1, () => bridle(K));
    K.in([0, 0.06, 0.2], -0.1, () => halter(K, 0xa8322a, 0.45));
    K.in([0.55, 0.06, 0.2], 0, () => hungRope(K, 0.22));
  });
  [[-8.56, -1.97, 0.23, 0.58, 0.3], [-8.62, -1.44, 0.22, 0.53, 1.8], [-8.52, -0.96, 0.2, 0.45, 2.6]].forEach(([x, z, r, h, a], k) => K.in([x, 0, z], a, () => sack(K, { r, h, cloth: 0xc4a673, seed: k + 2, open: k === 1 ? 0xd8c08a : null })));
}

/** A round iron ring hanging at `at`, square to x. */
function tieRing(K, at, r = 0.075) {
  K.turn([at[0], at[1] - r, at[2]], 'x', [[r - 0.024, -0.009], [r, -0.009, IRON_C], [r, 0.009, IRON_C], [r - 0.024, 0.009, IRON_C], [r - 0.024, -0.009, IRON_C]], { sides: 9, stuff: SKIN.IRON, smooth: false });
}

function hitchingRail(K) {
  for (const x of [-7, -4]) {
    K.of(SKIN.WOOD);
    K.hexa([[x - 0.12, 0, 2.38], [x + 0.12, 0, 2.38], [x + 0.12, 0, 2.62], [x - 0.12, 0, 2.62], [x - 0.09, 1.04, 2.41], [x + 0.09, 1.04, 2.41], [x + 0.09, 1.04, 2.59], [x - 0.09, 1.04, 2.59]], 0x6a4628, { skip: 'n' });
    K.next();
    K.hexa([[x - 0.12, 1.04, 2.38], [x + 0.12, 1.04, 2.38], [x + 0.12, 1.04, 2.62], [x - 0.12, 1.04, 2.62], [x - 0.02, 1.14, 2.48], [x + 0.02, 1.14, 2.48], [x + 0.02, 1.14, 2.52], [x - 0.02, 1.14, 2.52]], 0x7a5230);
    K.next();
  }
  K.of();
  K.rod([-7.2, 0.93, 2.5], [-3.8, 0.93, 2.5], 0.062, 0x8a6236, { sides: 8, stuff: SKIN.WOOD });
  for (const x of [-6.3, -5.5, -4.7]) {
    K.turn([x, 0.93, 2.5], 'x', [[0.05, -0.022], [0.072, -0.022, IRON_C], [0.072, 0.022, IRON_C], [0.05, 0.022, IRON_C]], { sides: 8, stuff: SKIN.IRON, smooth: false });
    tieRing(K, [x, 0.875, 2.5]);
  }
  K.line([[-5.5, 0.78, 2.5], [-5.47, 0.72, 2.56], [-5.49, 0.45, 2.58], [-5.45, 0.24, 2.62], [-5.4, 0.2, 2.68], [-5.38, 0.36, 2.72], [-5.36, 0.3, 2.77], [-5.34, 0.12, 2.78]], 0.016, ROPE_C, { sides: 5 });
}

function mountingBlock(K, seed) {
  const [z0, z1, x1] = [1.9, 2.8, -1.85];
  [[-3.1, 0], [-2.7, 0.25], [-2.3, 0.5]].forEach(([x, y], k) => {
    K.of(SKIN.STONE);
    const c = shade(DRESSED, 0.95 + k * 0.05);
    // Each step is dished where boots have worn it.
    K.hexa([[x, y, z0], [x1, y, z0], [x1, y, z1], [x, y, z1], [x + 0.02, y + 0.25, z0 + 0.015], [x1 - 0.01, y + 0.25, z0 + 0.015], [x1 - 0.01, y + 0.25, z1 - 0.015], [x + 0.02, y + 0.25, z1 - 0.015]], c, { skip: 'nf' });
    const zs = [z0 + 0.015, 2.12, 2.35, 2.58, z1 - 0.015];
    const dip = [0, 0.014, 0.024, 0.014, 0];
    const xb = k < 2 ? x + 0.44 : x1 - 0.01;
    K.next();
    for (let j = 0; j < 4; j++) K.face([[x + 0.02, y + 0.25 - dip[j], zs[j]], [xb, y + 0.25, zs[j]], [xb, y + 0.25, zs[j + 1]], [x + 0.02, y + 0.25 - dip[j + 1], zs[j + 1]]], UP, shade(c, 1.06), { rims: [j ? 0 : 1, 0, j < 3 ? 0 : 1, 1] });
  });
  K.of(SKIN.LEAF);
  for (let k = 0; k < 18; k++) {
    const q = (i) => hash3(k, i, seed, 735);
    const [x, z] = k % 3 ? [-3.12 + q(1) * 1.3, k % 2 ? z0 - 0.02 : z1 + 0.02] : [-3.13, z0 + q(1) * 0.9];
    K.orb([x, 0.012, z], [0.05 + q(2) * 0.05, 0.03, 0.04], [0x5a7a3a, 0x4a6a30, 0x6a8a44][k % 3], { rows: 3, sides: 5, stuff: SKIN.LEAF });
  }
  K.of();
}

function wheelbarrow(K, seed) {
  // Its wheel toward -z, its handles toward +z.
  const B = [[-0.21, 0.34, -0.52], [0.21, 0.34, -0.52], [0.25, 0.36, 0.42], [-0.25, 0.36, 0.42], [-0.29, 0.68, -0.64], [0.29, 0.68, -0.64], [0.34, 0.68, 0.5], [-0.34, 0.68, 0.5]];
  const wood = 0x7a5230;
  K.of(SKIN.WOOD);
  K.hexa(B, wood, { skip: 'f' });
  // The inside, and the rim round it.
  const I = B.map(([x, y, z], k) => [x * 0.9, y + (k < 4 ? 0.03 : 0), z + (z < 0 ? 0.04 : -0.04)]);
  for (const [a, b, c, d, n] of [[0, 1, 5, 4, [0, 0, 1]], [1, 2, 6, 5, [-1, 0, 0]], [2, 3, 7, 6, [0, 0, -1]], [3, 0, 4, 7, [1, 0, 0]]]) {
    K.face([I[a], I[b], I[c], I[d]], n, shade(wood, 0.75));
    K.face([B[c], B[d], I[d], I[c]], UP, shade(wood, 1.1));
  }
  for (const s of [-1, 1]) {
    K.bar([s * 0.17, 0.27, -0.82], [s * 0.3, 0.42, 1.0], 0.055, 0.06, shade(wood, 0.84), { up: UP, stuff: SKIN.WOOD });
    K.rod([s * 0.288, 0.406, 0.84], [s * 0.302, 0.424, 1.05], 0.034, 0x9a7148, { sides: 7, stuff: SKIN.WOOD });
    K.bar([s * 0.27, 0.38, 0.4], [s * 0.3, 0, 0.5], 0.05, 0.05, shade(wood, 0.84), { up: [1, 0, 0], stuff: SKIN.WOOD });
  }
  K.of();
  K.in([0, 0.19, -0.7], 0, () => wheel(K, { r: 0.19, wide: 0.05, spokes: 6, axis: 'x' }));
  K.rod([-0.19, 0.19, -0.7], [0.19, 0.19, -0.7], 0.018, IRON_DARK, { sides: 6, stuff: SKIN.IRON });
  K.in([0, 0.55, -0.07], 0, () => hayHeap(K, 0.24, 0.24, 0.44, seed, { n: 14, sides: 10 }));
}

function yardProps(K, seed) {
  tackOutside(K);
  hitchingRail(K);
  mountingBlock(K, seed);
  K.in([6.25, 0, 0.7], 0, () => stoneTrough(K, { l: 2.36, d: 0.86, h: 0.66 }));
  K.in([7.62, 0, 0.7], 0, () => pump(K, 1.3));
  K.in([4.72, Y, 0.62], 0.7, () => bucket(K, { r: 0.21, h: 0.4, fill: 0x4f8fb4 }));
  K.in([-3.5, Y, 3], 2, () => bucket(K, { r: 0.21, h: 0.4, fill: 0xd6b064 }));
  // Bales by the right-hand gable, and one before it with the fork standing in it.
  [[8.84, -6.3, 0, 0.03], [8.83, -5.65, 0, -0.03], [9.86, -6.32, 0, -0.05], [9.86, -5.66, 0, 0.04], [9.1, -6.12, 0.5, 0.1], [9.28, -4.73, 0, 1.52], [8.92, 0.47, 0.01, 0.06]].forEach(([x, z, y, a], k) => K.in([x, y, z], a, () => bale(K, { l: 0.98, h: 0.5, d: 0.6, seed: seed + k, n: 7 })));
  stalks(K, 8.25, -6.9, 10.5, -4.1, 44, { y: 0.004, seed: seed + 5, long: 0.36 });
  lean(K, [8.88, 0.22, 0.42], [9.22, 1.6, 0.6], () => pitchfork(K, 1.5));
  K.in([9.55, 0, -2.05], 0, () => wheelbarrow(K, seed + 9));
  lean(K, [8.52, 0, -1.26], [8.16, 1.3, -1.12], () => K.in([0, 0, 0], Math.PI / 2, () => shovel(K, 1.36)));
  lean(K, [8.42, 0, -1.62], [8.16, 1.35, -1.5], () => broom(K, 1.4));
}

/** Everything that stands about the hall as well as its walls: the building's parts that stay up. */
export function buildRidingBody(seed) {
  const [K, G, W] = [new Joiner(seed), new Joiner(seed), new Joiner(seed)];
  for (const J of [G, W]) {
    J.foot = 1;
    J.vary = 0;
  }
  yardFloor(K, seed);
  ridingWalls(K, G, W, seed);
  yardProps(K, seed);
  return pieces(K, G, W);
}

/* ----------------------------------------- the paddock ----------------------------------------- */

/** Worn ground: a patch of bare earth about (x, z), sinking away at its ragged edge. */
function patch(K, x, z, r, seed, clip = null) {
  const n = 15;
  const at = (i, q, y) => {
    const a = (i / n) * Math.PI * 2;
    const k = r * q * (0.82 + hash3(i % n, Math.round(q * 10), seed, 736) * 0.36);
    const p = [x + Math.cos(a) * k * 1.1, y, z + Math.sin(a) * k * 0.86];
    return clip ? clip(p) : p;
  };
  K.of(SKIN.EARTH);
  for (let i = 0; i < n; i++) {
    const c = (k) => DIRT[Math.floor(hash3(i, k, seed, 737) * DIRT.length)];
    K.next();
    K.face([[x, Y + 0.004, z], at(i, 0.55, Y + 0.002), at(i + 1, 0.55, Y + 0.002)], UP, c(1), { rims: [0, 0, 0] });
    K.face([at(i, 0.55, Y + 0.002), at(i, 0.85, Y - 0.004), at(i + 1, 0.85, Y - 0.004), at(i + 1, 0.55, Y + 0.002)], UP, c(2), { rims: [0, 0, 0, 0] });
    K.face([at(i, 0.85, Y - 0.004), at(i, 1.02, -0.05), at(i + 1, 1.02, -0.05), at(i + 1, 0.85, Y - 0.004)], UP, 0x7c6f42, { rims: [0, 0, 0, 0] });
  }
  K.of();
}

/** A post of the paddock's fence: hewn square, weathered to a point, or a gate's great post under a cap. */
function fencePost(K, x, z, big, k) {
  const [h, r] = big ? [1.62, 0.13] : [1.34 + hash3(k, 1, 3, 738) * 0.06, 0.092];
  const [dx, dz] = big ? [0, 0] : [(hash3(k, 2, 3, 738) - 0.5) * 0.04, (hash3(k, 3, 3, 738) - 0.5) * 0.04];
  const c = [0x7a6349, 0x6f5941, 0x826b50][k % 3];
  K.next();
  K.of(SKIN.WOOD, UP);
  const T = (y, q) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + dx * (y / h) + a * q, y, z + dz * (y / h) + b * q]);
  K.hexa([...T(0, r * 1.06), ...T(h, r)], c, { skip: 'nf' });
  K.hexa([...T(h, r), ...T(h + (big ? 0.03 : 0.09), big ? r : 0.02)], shade(c, 1.16), { skip: 'n' });
  if (big) {
    K.hexa([...T(h - 0.02, r + 0.05), ...T(h + 0.05, r + 0.05)], OAK2);
    K.next();
    K.hexa([...T(h + 0.05, r + 0.04), ...T(h + 0.15, 0.03)], shade(OAK2, 1.15), { skip: 'n' });
    for (const y of [0.42, 1.18]) K.box(x - r - 0.01, y, z - r - 0.01, x + r + 0.01, y + 0.05, z + r + 0.01, IRON_C, { stuff: SKIN.IRON, skip: 'nf' });
  }
  K.of();
}

/** Three split rails between two posts, each a little off true. */
function rails(K, ax, az, bx, bz, k) {
  [0.42, 0.82, 1.2].forEach((y, r) => {
    const q = (n) => hash3(k * 3 + r, n, 5, 739) - 0.5;
    K.bar([ax, y + q(1) * 0.06, az], [bx, y + q(2) * 0.06, bz], 0.062, 0.115 + q(3) * 0.03, shade(RAIL[(k + r) % 4], 1 + q(4) * 0.08), { up: UP, to: [0.92, 0.88 + q(5) * 0.2], stuff: SKIN.WOOD, skip: 'nf' });
  });
}

function fence(K) {
  const { hw, hd, gate: g } = PADDOCK;
  const step = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n);
  const runs = [
    step(-hw, hw, 6).map((x) => [x, -hd]), step(-hd, hd, 6).map((z) => [-hw, z]), step(-hd, hd, 6).map((z) => [hw, z]),
    [-hw, -4.6, -2.9, -g].map((x) => [x, hd]), [g, 2.9, 4.6, hw].map((x) => [x, hd]),
  ];
  const done = new Set();
  let n = 0;
  for (const run of runs) run.forEach(([x, z], k) => {
    n++;
    const id = `${x.toFixed(2)},${z.toFixed(2)}`;
    if (!done.has(id)) fencePost(K, x, z, Math.abs(x) === g && z === hd, n);
    done.add(id);
    if (k) rails(K, ...run[k - 1], x, z, n);
  });
}

/** The hay rack against the back fence: four legs, a slatted V heaped with hay, and a little roof of shingles. */
function shelteredRack(K, seed) {
  const [x0, x1, zc] = [2.5, 4.6, -PADDOCK.hd + 0.58];
  const c = 0x6f5941;
  for (const x of [x0 + 0.05, x1 - 0.05]) {
    for (const s of [-1, 1]) K.bar([x, 0, zc + s * 0.36], [x, 1.98, zc + s * 0.33], 0.09, 0.09, c, { up: [1, 0, 0], stuff: SKIN.WOOD, skip: 'nf' });
    K.bar([x, 0.55, zc - 0.36], [x, 0.55, zc + 0.36], 0.07, 0.08, c, { up: UP, stuff: SKIN.WOOD, skip: 'nf' });
    K.bar([x, 1.95, zc - 0.4], [x, 1.95, zc + 0.4], 0.08, 0.08, c, { up: UP, stuff: SKIN.WOOD });
  }
  for (const s of [-1, 1]) {
    K.bar([x0, 1.16, zc + s * 0.34], [x1, 1.16, zc + s * 0.34], 0.06, 0.08, shade(c, 1.1), { up: UP, stuff: SKIN.WOOD });
    for (let k = 1; k < 13; k++) K.bar([x0 + (2.1 * k) / 13, 0.54, zc + s * 0.03], [x0 + (2.1 * k) / 13, 1.16, zc + s * 0.32], 0.035, 0.035, shade(c, 1.25), { up: [0, 0, 1], stuff: SKIN.WOOD, skip: 'nf' });
    // The hay's flank behind the slats.
    K.next();
    K.of(SKIN.STRAW, [0.2, 1, 0]).face([[x0 + 0.08, 0.6, zc], [x1 - 0.08, 0.6, zc], [x1 - 0.08, 1.2, zc + s * 0.27], [x0 + 0.08, 1.2, zc + s * 0.27]], [0, -0.3, s], HAY[1]);
    // Boards under the shingles, and the shingles.
    const [e, r, w] = [[1.98, zc + s * 0.52], 2.2, 0.18];
    K.tiles([x0 - w, e[0], e[1]], [x1 + w, e[0], e[1]], [x1 + w, r, zc], [x0 - w, r, zc], [0x6b4a30, 0x5d3f28, 0x755338], { row: 0.19, wide: 0.24, thick: 0.03, stuff: SKIN.WOOD, seed: seed + s });
    K.next();
    K.of(SKIN.WOOD, [1, 0, 0]).face([[x0 - w, e[0] - 0.035, e[1]], [x1 + w, e[0] - 0.035, e[1]], [x1 + w, r - 0.035, zc], [x0 - w, r - 0.035, zc]], [0, -1, 0], 0x54402c);
    for (const x of [x0 - w, x1 + w]) K.bar([x, e[0] - 0.02, e[1]], [x, r - 0.02, zc], 0.04, 0.09, 0x54402c, { up: UP, stuff: SKIN.WOOD });
  }
  K.of();
  K.box(x0 - 0.19, 2.185, zc - 0.05, x1 + 0.19, 2.23, zc + 0.05, 0x54402c, { stuff: SKIN.WOOD });
  K.in([(x0 + x1) / 2, 1.08, zc], 0, () => hayHeap(K, 0.98, 0.34, 0.29, seed + 3, { n: 30, sides: 14 }));
  stalks(K, x0 - 0.3, zc + 0.2, x1 + 0.2, zc + 1.3, 40, { y: Y + 0.004, seed: seed + 4 });
}

/** Long grass standing where the horses cannot crop it, along the foot of the fence. */
function grass(K, seed) {
  const { hw, hd, gate: g } = PADDOCK;
  const greens = [0x4f7f3a, 0x5a8c40, 0x3f6a2e, 0x6a9848];
  for (let k = 0; k < 120; k++) {
    const q = (i) => hash3(k, i, seed, 740);
    const t = q(1) * 2 - 1;
    const off = (q(2) - 0.5) * 0.3;
    const [x, z] = [[t * hw, -hd + off], [-hw + off, t * hd], [hw + off, t * hd], [t * hw, hd + off]][k % 4];
    if (k % 4 === 3 && Math.abs(x) < g + 0.25) continue;
    K.next();
    for (let j = 0; j < 3; j++) {
      const a = q(3) * 6.3 + j * 2.1;
      const h = 0.13 + q(4 + j) * 0.2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const p = [x + c * 0.05, 0, z + s * 0.05];
      const tip = [p[0] + c * h * 0.4, h, p[2] + s * h * 0.4];
      K.of(SKIN.LEAF);
      for (const e of [-1, 1]) K.face([[p[0] - s * 0.026, -0.01, p[2] + c * 0.026], [p[0] + s * 0.026, -0.01, p[2] - c * 0.026], tip], [c * e, 0.5 * e, s * e], shade(greens[(k + j) % 4], 0.96 + j * 0.05), { rims: [0, 0, 0], tones: [0.76, 0.76, 1.12] });
    }
  }
  K.of();
}

/** The paddock about its own centre: worn ground, the fence with its gate open, the rack, the trough and a salt lick. */
export function buildPaddock(seed) {
  const K = new Joiner(seed + 2);
  K.footHigh = 0.3;
  const { hw, hd, gate: g } = PADDOCK;
  [[0, hd - 0.7, 1.9], [0, hd + 1.35, 1.75], [3.5, -hd + 1.7, 1.75], [-hw + 1.35, -1.3, 1.35], [-1.4, 0.6, 1.3], [1.8, -1.9, 1.35]].forEach(([x, z, r], k) => patch(K, x, z, r, seed + k));
  fence(K);
  K.in([-g + 0.19, 0.14, hd - 0.14], Math.PI / 2, () => gate(K, 2.16, 1.08, { wood: 0x927f66, bars: 5 }));
  shelteredRack(K, seed);
  K.in([-hw + 0.62, 0.02, -1.3], Math.PI / 2, () => trough(K, { l: 2.36, d: 0.62, h: 0.56, wood: 0x7a5230 }));
  // The salt lick in its holder.
  K.box(hw - 0.27, 0.8, -0.17, hw - 0.06, 0.86, 0.17, 0x6a4628, { stuff: SKIN.WOOD });
  for (const s of [-1, 1]) K.box(hw - 0.27, 0.86, s * 0.17, hw - 0.06, 0.95, s * 0.14, 0x6a4628, { stuff: SKIN.WOOD, skip: 'n' });
  K.chunk([hw - 0.16, 0.95, 0], [0.085, 0.1, 0.13], 0xe0b0ac, { n: 9, seed: seed + 3, stuff: SKIN.ICE });
  grass(K, seed);
  return pieces(K);
}

/* ------------------------------------ the weathervane and the sign ------------------------------------ */

const LETTERS = {
  N: ['X...X', 'XX..X', 'XX..X', 'X.X.X', 'X..XX', 'X..XX', 'X...X'],
  E: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
  S: ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
  W: ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
};
const VANE = 0x2a2c33;

/** The vane's fixed part: its rod, a gilded ball and the compass, from the cupola's top. North is -z. */
export function buildCompass(seed) {
  const K = new Joiner(seed + 3);
  K.foot = 1;
  K.turn([0, 0, 0], 'y', [[0.1, 0], [0.1, 0.05, VANE], [0.04, 0.12, VANE], [0.026, 0.16, VANE], [0.022, 1.55, VANE], [0, 1.57, VANE]], { sides: 8, stuff: SKIN.IRON });
  K.orb([0, 0.55, 0], 0.105, 0xe2b443, { rows: 7, sides: 12, stuff: SKIN.BRASS });
  K.orb([0, 1.6, 0], 0.055, 0xe2b443, { rows: 5, sides: 9, stuff: SKIN.BRASS });
  for (const [ch, x, z] of [['N', 0, -1], ['S', 0, 1], ['E', 1, 0], ['W', -1, 0]]) {
    K.rod([0, 0.3, 0], [x * 0.43, 0.3, z * 0.43], 0.014, VANE, { sides: 6, stuff: SKIN.IRON });
    K.orb([x * 0.1, 0.3, z * 0.1], 0.026, 0xe2b443, { rows: 3, sides: 6, stuff: SKIN.BRASS });
    // The letter stands on the arm's end, read from outside.
    const u = [z, 0, -x];
    const px = 0.03;
    for (const s of [-1, 1]) K.letters(ch, LETTERS, [x * 0.5 - s * u[0] * px * 2.5, 0.3 - px * 3.5, z * 0.5 - s * u[2] * px * 2.5], u.map((v) => v * s), UP, px, 0x3a3d46, { deep: 0.014, stuff: SKIN.IRON });
  }
  return pieces(K);
}

/** The vane's turning part: a galloping horse over an arrow, about the rod. */
export function buildVane(seed) {
  const K = new Joiner(seed + 4);
  K.foot = 1;
  K.in([0, -0.02, 0], 0, () => cutMark(K, 'gallop', 1, -0.013, 0.013, VANE, { back: true, stuff: SKIN.IRON }));
  const y = -0.31;
  K.bar([-0.7, y, 0], [0.6, y, 0], 0.024, 0.032, VANE, { stuff: SKIN.IRON });
  for (const x of [-0.27, 0.21]) K.bar([x, y, 0], [x, -0.17, 0], 0.02, 0.02, VANE, { stuff: SKIN.IRON, skip: 'nf' });
  K.turn([0, y - 0.05, 0], 'y', [[0.034, 0], [0.034, 0.3, VANE], [0, 0.31, VANE]], { sides: 7, stuff: SKIN.IRON });
  K.of(SKIN.BRASS);
  for (const s of [-1, 1]) {
    K.face([[0.55, y - 0.115, s * 0.012], [0.76, y, s * 0.004], [0.55, y + 0.115, s * 0.012], [0.6, y, s * 0.016]], [0, 0, s], 0xe2b443);
    for (let k = 0; k < 3; k++) {
      const x = -0.78 + k * 0.085;
      for (const e of [-1, 1]) K.face([[x, y + e * 0.1, s * 0.006], [x + 0.055, y + e * 0.1, s * 0.006], [x + 0.115, y, s * 0.012], [x + 0.06, y, s * 0.012]], [0, 0, s], 0xe2b443);
    }
  }
  K.of();
  return pieces(K);
}

/** The hanging sign, square to x about its centre: a green board in an oak frame with a gilded horse's head on each face. */
export function buildRidingSign(seed) {
  const K = new Joiner(seed + 5);
  K.foot = 1;
  const [w, h, t] = [0.43, 0.33, 0.026];
  for (const s of [-1, 1]) K.in([0, 0, 0], (s * Math.PI) / 2, () => {
    K.boards([-w, -h, t], [w * 2, 0, 0], [0, h * 2, 0], 4, t, (k) => shade(GREEN, 0.92 + (k % 2) * 0.1), { warp: 0, gap: 0.004, skip: 'bcdnf' });
    // A gilt line inside the frame.
    for (const e of [-1, 1]) {
      K.box(-w + 0.045, e * (h - 0.05) - 0.006, t, w - 0.045, e * (h - 0.05) + 0.006, t + 0.005, 0xd9a843, { stuff: SKIN.BRASS, skip: 'a' });
      K.box(e * (w - 0.05) - 0.006, -h + 0.05, t, e * (w - 0.05) + 0.006, h - 0.05, t + 0.005, 0xd9a843, { stuff: SKIN.BRASS, skip: 'anf' });
    }
    K.in([-0.01, 0.022, 0], 0, () => {
      cutMark(K, 'head', 0.79, t - 0.002, t + 0.018, 0xe6bb4c, { flip: true, ease: true, stuff: SKIN.BRASS });
      for (const [u, v, r] of [[0.052, 0.075, 0.017], [0.245, -0.15, 0.012]]) K.turn([-u * 0.79, v * 0.79, t + 0.018], 'z', [[r, 0], [0, 0.003, 0x24482f]], { sides: 7, stuff: SKIN.BARE });
      // Its cheek and mane, cut in.
      for (const [a, b] of [[[0.082, -0.06], [0.03, -0.088]], [[0.03, -0.088], [-0.02, -0.06]], [[-0.02, -0.06], [-0.035, -0.005]], [[-0.11, 0.105], [-0.065, 0.045]], [[-0.17, 0.02], [-0.11, -0.035]], [[-0.22, -0.075], [-0.15, -0.12]], [[-0.255, -0.18], [-0.18, -0.215]], [[-0.27, -0.285], [-0.19, -0.3]], [[0.222, -0.196], [0.25, -0.188]]]) K.bar([-a[0] * 0.79, a[1] * 0.79, t + 0.0185], [-b[0] * 0.79, b[1] * 0.79, t + 0.0185], 0.009, 0.004, 0x9a7426, { up: [0, 0, 1], stuff: SKIN.BRASS, skip: 'nf' });
    });
  });
  for (const e of [-1, 1]) {
    K.box(-0.042, e * (h + 0.025) - 0.03, -w - 0.055, 0.042, e * (h + 0.025) + 0.03, w + 0.055, OAK, { stuff: SKIN.WOOD });
    K.box(-0.036, -h, e * (w + 0.025) - 0.03, 0.036, h, e * (w + 0.025) + 0.03, OAK2, { stuff: SKIN.WOOD, grain: 'y', skip: 'nf' });
    tieRing(K, [0, 0.45, e * 0.37], 0.036);
  }
  return pieces(K);
}
