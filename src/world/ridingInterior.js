import { hash3, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { BRASS_C, IRON_C, IRON_DARK, bucket, lantern, pot, sack } from './furnish.js';
import { paving } from './falenstineKit.js';
import { chest } from './villageProps.js';
import { cutMark } from './horseMarks.js';
import { DRESSED, GREEN, OAK, OAK2, RIDING, bench, bracket, leaf } from './ridingHall.js';
import { bale, bedding, bridle, broom, halter, hayRack, horseshoe, hungRope, lean, partition, pitchfork, pump, rake, saddle, shovel, stalks, stoneTrough } from './stableKit.js';

/**
 * Inside the Gilantre riding stable: a brick aisle across the front, the office at its left end behind a counter, three
 * boxes with their doors onto the aisle, and the feed room at the right. It is drawn only when a hunter is close.
 */

const UP = [0, 1, 0];
const Y = RIDING.floor;
const F = RIDING.stallFront;
const [OF, FD] = [RIDING.office, RIDING.feed];
/** The walls' inner faces. */
const [IX, IZ, BZ] = [RIDING.width / 2 - 0.2, -0.2, -RIDING.depth + 0.2];
const BRICK = [0x9a5a44, 0x8d5140, 0xa5644c, 0x84503f, 0x95604e];
const PLANKS = [0x8a6236, 0x7e5830, 0x94693b, 0x86603a];
const STALL = 0x7f5a35;
const LETTERS = {
  A: ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  L: ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
  P: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
  H: ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
};

/* ----------------------------------------- the floors ----------------------------------------- */

function floors(K, seed) {
  const tile = (x0, z0, x1, z1, y, c) => {
    K.next();
    K.face([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], UP, c, { rims: [-1, -1, -1, -1] });
  };
  // Bricks on edge in herringbone down the aisle, inside a border.
  const [b, x0, x1, z0, z1] = [0.2, OF, IX, F + 0.29, IZ - 0.04];
  const [nx, nz] = [Math.round((x1 - x0) / b), Math.round((z1 - z0) / b)];
  const [sx, sz] = [(x1 - x0) / nx, (z1 - z0) / nz];
  K.of(SKIN.CLAY, [1, 0, 0]);
  for (let i = -1; i < nx; i++) for (let j = -1; j < nz; j++) {
    const k = (((i - j) % 4) + 4) % 4;
    if (k === 1 || k === 2) continue;
    const [a, c, d, e] = [Math.max(0, i), Math.max(0, j), Math.min(nx, i + (k ? 1 : 2)), Math.min(nz, j + (k ? 2 : 1))];
    if (d <= a || e <= c) continue;
    tile(x0 + a * sx, z0 + c * sz, x0 + d * sx, z0 + e * sz, Y - hash3(i, j, seed, 741) * 0.006, BRICK[Math.floor(hash3(i, j, seed, 742) * BRICK.length)]);
  }
  // A drain along the stall fronts, with iron grates before the doors.
  for (let k = 0, n = 34; k < n; k++) tile(x0 + ((x1 - x0) * k) / n, F - 0.06, x0 + ((x1 - x0) * (k + 1)) / n, F + 0.13, Y, shade(DRESSED, 0.78 + hash3(k, 3, seed, 743) * 0.14));
  K.next();
  K.of(SKIN.DARK).face([[x0, Y - 0.05, F + 0.13], [x1, Y - 0.05, F + 0.13], [x1, Y - 0.05, F + 0.29], [x0, Y - 0.05, F + 0.29]], UP, 0x35302c, { rims: [0, 0, 0, 0] });
  K.of(SKIN.CLAY).face([[x0, Y - 0.05, F + 0.29], [x1, Y - 0.05, F + 0.29], [x1, Y, F + 0.29], [x0, Y, F + 0.29]], [0, 0, -1], 0x6e4234, { rims: [0, 0, 1, 0] });
  K.face([[x0, Y - 0.05, F + 0.13], [x1, Y - 0.05, F + 0.13], [x1, Y, F + 0.13], [x0, Y, F + 0.13]], [0, 0, 1], 0x6e6a62, { rims: [0, 0, 1, 0] });
  K.of();
  for (const c of RIDING.stalls) {
    for (const z of [F + 0.13, F + 0.265]) K.box(c - 0.36, Y - 0.02, z, c + 0.36, Y + 0.004, z + 0.025, IRON_C, { stuff: SKIN.IRON, skip: 'n' });
    for (let k = 0; k < 10; k++) K.box(c - 0.36 + k * 0.077, Y - 0.02, F + 0.155, c - 0.333 + k * 0.077, Y + 0.002, F + 0.265, IRON_C, { stuff: SKIN.IRON, skip: 'nac' });
  }
  // Oak boards in the office, their ends butted over the joists.
  const n = 14;
  K.of(SKIN.WOOD, [0, 0, 1]);
  for (let k = 0; k < n; k++) {
    const [p, q] = [k, k + 1].map((v) => -IX + ((OF + IX) * v) / n);
    const cuts = [BZ, ...(k % 2 ? [-6.1, -3.3] : [-7, -4.6, -1.9]), IZ];
    for (let j = 1; j < cuts.length; j++) tile(p, cuts[j - 1], q, cuts[j], Y, PLANKS[Math.floor(hash3(k, j, seed, 744) * 4)]);
  }
  K.of();
  paving(K, FD, BZ, IX, F - 0.06, Y, { size: 0.62, tones: [0x8d8678, 0x9a9384, 0x7f7a6e, 0xa39c8d], seed });
  // The threshold, hollowed by hooves.
  K.of(SKIN.STONE);
  for (let k = 0; k < 3; k++) K.box(-RIDING.door + (k * 2.5) / 3 + 0.004, 0, -0.38, -RIDING.door + ((k + 1) * 2.5) / 3 - 0.004, Y + 0.012, 0.25, shade(DRESSED, 0.92 + (k % 2) * 0.07), { skip: 'n' });
  K.of();
  // Straw in the boxes, banked up against their walls.
  const straw = [0xdcbb52, 0xd8b64c, 0xe0c058];
  RIDING.stalls.forEach((c, k) => {
    bedding(K, c - 1.54, BZ, c + 1.54, F - 0.06, Y + 0.05, { nx: 9, nz: 11, seed: seed + k * 7, straw: (x, z, q) => q > 0.12, tones: [straw, [0xc4a44c]], stuff: [SKIN.STRAW, SKIN.STRAW], edge: (x, z) => (z > F - 0.1 ? 0.05 : Math.abs(x - c) > 1.5 || z < BZ + 0.05 ? -0.2 : 0) });
    stalks(K, c - 1.35, BZ + 0.3, c + 1.35, F - 0.15, 60, { y: Y + 0.06, seed: seed + k, long: 0.36 });
  });
}

/* ----------------------------------------- the boxes ----------------------------------------- */

/** Iron bars from y0 to y1 between x0 and x1 at z, about 0.14 apart; `top(x)` gives them another height. */
function bars(K, x0, x1, z, y0, y1, top = null) {
  const n = Math.max(2, Math.round((x1 - x0) / 0.145));
  for (let k = 1; k < n; k++) {
    const x = x0 + ((x1 - x0) * k) / n;
    K.bar([x, y0, z], [x, top ? top(x) : y1, z], 0.028, 0.028, IRON_C, { stuff: SKIN.IRON, skip: 'nf' });
  }
}

/** A fixed length of stall front: a boarded panel with a capping rail, and bars above. */
function panel(K, x0, x1, z = F) {
  const n = Math.max(2, Math.round((x1 - x0) / 0.17));
  K.boards([x1, Y + 0.08, z + 0.035], [0, 1.2, 0], [x0 - x1, 0, 0], n, 0.07, (k) => shade(STALL, 0.94 + hash3(k, Math.round(x0 * 8), 2, 745) * 0.14), { warp: 0, skip: 'nfbd' });
  for (const y of [Y, 0.66]) K.box(x0, y, z - 0.06, x1, y + 0.13, z + 0.06, shade(STALL, 0.78), { stuff: SKIN.WOOD, skip: 'nbd' });
  K.box(x0, 1.3, z - 0.075, x1, 1.42, z + 0.075, OAK2, { stuff: SKIN.WOOD, skip: 'bd' });
  bars(K, x0, x1, z, 1.41, 2.38);
}

/** A box's door about x = c: its lower leaf braced and painted, steel along its top, and a grille; `yoke` dips the grille. */
function stallDoor(K, c, w, { grille = 'yoke', plate = true } = {}) {
  const h = w / 2;
  for (const s of [-1, 1]) K.box(c + s * h, Y, F - 0.085, c + s * (h + 0.12), 2.38, F + 0.085, OAK2, { stuff: SKIN.WOOD, grain: UP, skip: 'nf' });
  K.in([c, Y + 0.05, F], 0, () => {
    leaf(K, w - 0.02, 1.25, GREEN, { rails: [0, 1], t: 0.02 });
    K.box(-h + 0.03, 0.02, 0.05, h - 0.03, 0.2, 0.072, IRON_C, { stuff: SKIN.IRON, skip: 'an' });
    K.box(-h + 0.005, 1.25, -0.075, h - 0.005, 1.33, 0.075, 0x8d929a, { stuff: SKIN.IRON });
    for (const y of [0.24, 1.0]) {
      K.bar([-h + 0.0, y, 0.075], [-h + w * 0.42, y, 0.075], 0.06, 0.02, IRON_DARK, { up: [0, 0, 1], to: [0.5, 1], stuff: SKIN.IRON });
      K.rod([-h - 0.01, y - 0.05, 0.075], [-h - 0.01, y + 0.05, 0.075], 0.025, IRON_DARK, { sides: 6, stuff: SKIN.IRON });
    }
    K.bar([h - 0.2, 0.86, 0.085], [h + 0.09, 0.86, 0.085], 0.04, 0.03, IRON_C, { up: [0, 0, 1], stuff: SKIN.IRON });
    K.orb([h - 0.16, 0.86, 0.115], 0.024, BRASS_C, { rows: 3, sides: 6, stuff: SKIN.BRASS });
    if (plate) K.box(-0.13, 0.68, 0.055, 0.13, 0.8, 0.075, BRASS_C, { stuff: SKIN.BRASS, skip: 'a' });
  });
  K.in([c, Y + 0.05, F], Math.PI, () => leaf(K, w - 0.02, 1.25, shade(GREEN, 0.94), { rails: [0, 1], t: 0.02 }));
  if (!grille) return;
  const y0 = Y + 1.38;
  const top = grille === 'yoke' ? (x) => 2.3 - 0.52 * Math.max(0, Math.cos(((x - c) / (h * 0.82)) * 1.5708)) ** 0.7 : () => 2.3;
  const N = grille === 'yoke' ? 14 : 1;
  const at = (k) => c - h + 0.04 + ((w - 0.08) * k) / N;
  bars(K, c - h + 0.03, c + h - 0.03, F, y0, 0, top);
  K.line(Array.from({ length: N + 1 }, (_, k) => [at(k), Math.abs(at(k) - c) > h * 0.82 ? 2.3 : top(at(k)), F]), 0.024, IRON_DARK, { sides: 6, stuff: SKIN.IRON });
  for (const s of [-1, 1]) K.bar([c + s * (h - 0.03), y0, F], [c + s * (h - 0.03), 2.32, F], 0.04, 0.04, IRON_DARK, { stuff: SKIN.IRON });
}

function boxes(K, seed) {
  for (const x of [-1.6, 1.6]) {
    partition(K, x, BZ, F - 0.09, Y, 1.3125, { color: STALL, rail: OAK2, thick: 0.09, rows: 5, brace: false });
    const n = 24;
    for (let k = 1; k < n; k++) {
      const z = BZ + ((F - 0.09 - BZ) * k) / n;
      K.bar([x, 1.41, z], [x, 2.38, z], 0.028, 0.028, IRON_C, { stuff: SKIN.IRON, skip: 'nf' });
    }
    K.box(x - 0.07, 2.375, BZ, x + 0.07, 2.49, F - 0.06, OAK2, { stuff: SKIN.WOOD, grain: 'z', skip: 'ac' });
  }
  for (const x of [OF, FD]) partition(K, x, BZ, F - 0.09, Y, 2.4, { color: STALL, rail: OAK2, thick: 0.1, rows: 9, brace: false });
  // Posts under one long rail, a brass ball on each.
  for (const x of [OF, -1.6, 1.6, FD]) {
    K.box(x - 0.09, 0, F - 0.09, x + 0.09, 2.375, F + 0.09, OAK, { stuff: SKIN.WOOD, grain: UP, skip: 'nf' });
    K.box(x - 0.11, 0, F - 0.11, x + 0.11, Y + 0.16, F + 0.11, IRON_C, { stuff: SKIN.IRON, skip: 'n' });
    K.turn([x, 2.49, F], 'y', [[0.06, 0], [0.03, 0.03, BRASS_C], [0.035, 0.05, BRASS_C], [0.072, 0.1, BRASS_C], [0.072, 0.14, BRASS_C], [0.035, 0.19, BRASS_C], [0, 0.2, BRASS_C]], { sides: 9, stuff: SKIN.BRASS });
  }
  K.box(OF - 0.1, 2.375, F - 0.08, IX, 2.495, F + 0.08, OAK2, { stuff: SKIN.WOOD });
  RIDING.stalls.forEach((c, k) => {
    for (const s of [-1, 1]) panel(K, ...[c + s * 0.8075, c + s * 1.51].sort((a, b) => a - b));
    // The alpha looks out over its door, so that one has no grille.
    stallDoor(K, c, 1.375, { grille: c ? 'yoke' : null });
    K.box(c - 0.42, 2.5, F - 0.03, c + 0.42, 2.76, F + 0.035, OAK, { stuff: SKIN.WOOD });
    K.box(c - 0.38, 2.535, F + 0.035, c + 0.38, 2.725, F + 0.045, shade(GREEN, 0.92), { stuff: SKIN.WOOD, skip: 'a' });
    if (!c) K.letters('ALPHA', LETTERS, [c - 0.29, 2.56, F + 0.045], [1, 0, 0], UP, 0.02, 0xe6bb4c, { deep: 0.014, stuff: SKIN.BRASS });
    else {
      horseshoe(K, [c, 2.63, F + 0.045], 0.078, 1);
      for (const s of [-1, 1]) K.orb([c + s * 0.27, 2.63, F + 0.05], 0.024, BRASS_C, { rows: 3, sides: 6, stuff: SKIN.BRASS });
    }
    K.in([c - 0.9, 1.28, BZ + 0.02], 0, () => hayRack(K, 0.95, 0.6, 0.46, { wood: IRON_C, stuff: SKIN.IRON, seed: seed + k }));
    // A corner manger of oats, a bucket in its ring and a lick of salt.
    const [mx, mz] = [c + 1.54, BZ];
    const P = [[mx, mz], [mx - 0.82, mz], [mx, mz + 0.82]];
    K.next();
    K.of(SKIN.STRAW).face(P.map(([x, z]) => [x, 0.99, z]), UP, 0xd6b064, { rims: [0, 0, 0] });
    K.of(SKIN.WOOD, [1, 0, -1]).face([[P[1][0], 0.72, P[1][1]], [P[2][0], 0.72, P[2][1]], [P[2][0], 1.06, P[2][1]], [P[1][0], 1.06, P[1][1]]], [-1, 0, 1], shade(STALL, 1.08));
    K.of();
    K.bar([P[1][0] - 0.02, 1.07, P[1][1]], [P[2][0], 1.07, P[2][1] + 0.02], 0.09, 0.05, 0x8d929a, { stuff: SKIN.IRON, skip: 'nf' });
    K.bar([mx - 0.41, 0.73, mz + 0.41], [mx - 0.05, 0.25, mz + 0.05], 0.09, 0.07, shade(STALL, 0.75), { stuff: SKIN.WOOD });
    K.in([c + 1.27, 0.56, -5.9], 0.3 + k, () => bucket(K, { r: 0.17, h: 0.3, fill: 0x4f8fb4 }));
    K.bar([c + 1.56, 0.54, -5.9], [c + 1.1, 0.54, -5.9], 0.26, 0.03, IRON_C, { stuff: SKIN.IRON });
    K.box(c + 0.38, 0.86, BZ, c + 0.62, 0.9, BZ + 0.2, IRON_C, { stuff: SKIN.IRON });
    K.chunk([c + 0.5, 0.9, BZ + 0.1], [0.095, 0.13, 0.08], 0xe0b0ac, { n: 9, seed: seed + k, stuff: SKIN.ICE });
  });
  // A rug airing over the first door.
  const X = (i) => -3.55 + (0.7 * i) / 7;
  const D = [[-0.1, 0.85], [-0.096, 1.15], [-0.05, 1.475], [0.05, 1.478], [0.12, 1.2], [0.125, 0.98], [0.12, 0.8]];
  K.cloth(7, 6, (i, j) => [X(i), D[j][1] - (j === 6 || !j ? hash3(i, j, 1, 746) * 0.02 : 0), F + D[j][0] + Math.sin(i * 1.3) * (j > 3 ? 0.012 : 0.003)], (i) => (i === 1 || i === 5 ? 0xd9a843 : 0x9a2e26), { out: [0, 0.5, 1], thin: 0.02, seams: true });
}

/* ----------------------------------------- the office ----------------------------------------- */

function counter(K, G) {
  const [x0, x1, z0, z1, h] = [-5.25, -4.9, F + 0.11, -0.4, 1.0];
  K.box(x0, Y, z0, x1, h, z1, shade(STALL, 0.9), { stuff: SKIN.WOOD, skip: 'nf', grain: UP });
  K.box(x0 - 0.06, h, z0 - 0.02, x1 + 0.07, h + 0.0625, z1 + 0.05, 0x8a5a33, { stuff: SKIN.WOOD });
  // The aisle's side is framed into panels, with a rail for boots.
  for (const y of [Y, h - 0.13]) K.box(x1, y, z0, x1 + 0.04, y + 0.13, z1, OAK2, { stuff: SKIN.WOOD, grain: 'z', skip: 'dn' });
  const n = 5;
  for (let k = 0; k <= n; k++) {
    const z = z0 + 0.05 + ((z1 - z0 - 0.1) * k) / n;
    K.box(x1, Y + 0.13, z - 0.05, x1 + 0.036, h - 0.13, z + 0.05, OAK2, { stuff: SKIN.WOOD, grain: UP, skip: 'dnf' });
    if (k < n) {
      const w = (z1 - z0 - 0.1) / n;
      K.box(x1, Y + 0.24, z + 0.12, x1 + 0.016, h - 0.24, z + w - 0.12, GREEN, { stuff: SKIN.WOOD, grain: UP, skip: 'd' });
    }
  }
  K.rod([x1 + 0.12, 0.2, z0 + 0.1], [x1 + 0.12, 0.2, z1 - 0.1], 0.02, BRASS_C, { sides: 6, stuff: SKIN.BRASS });
  for (const z of [z0 + 0.3, (z0 + z1) / 2, z1 - 0.3]) K.bar([x1 + 0.03, 0.2, z], [x1 + 0.12, 0.2, z], 0.03, 0.03, BRASS_C, { stuff: SKIN.BRASS, skip: 'n' });
  const top = h + 0.0625;
  // The stable book lies open, with ink, a quill and bills beside it.
  K.in([-5.08, top, -2.4], -Math.PI / 2, () => {
    K.box(-0.27, 0, -0.17, 0.27, 0.012, 0.17, 0x6a2a22, { stuff: SKIN.LEATHER, skip: 'n' });
    K.cloth(8, 1, (i, j) => {
      const u = -1 + i / 4;
      return [u * 0.255, 0.014 + Math.sin(Math.min(1, Math.abs(u) * 1.25) * Math.PI) * 0.026 + (Math.abs(u) > 0.01 ? 0.012 : 0), (j - 0.5) * 0.31];
    }, 0xece2c8, { out: UP, thin: 0, stuff: SKIN.PLASTER });
    for (const s of [-1, 1]) for (let k = 0; k < 7; k++) K.box(s * 0.135 - 0.085, 0.041, -0.12 + k * 0.036, s * 0.135 + 0.085 - (k % 3) * 0.02, 0.0435, -0.112 + k * 0.036, 0x5a4a3c, { stuff: SKIN.BARE, skip: 'nabcd' });
  });
  K.turn([-5.12, top, -1.98], 'y', [[0.04, 0], [0.042, 0.02, 0x2a3440], [0.03, 0.05, 0x2a3440], [0.018, 0.055, 0x2a3440], [0.02, 0.07, 0x3a4450], [0, 0.066, 0x14161c]], { sides: 8, stuff: SKIN.IRON });
  K.line([[-5.12, top + 0.05, -1.98], [-5.1, top + 0.17, -1.95], [-5.05, top + 0.28, -1.9]], (t) => 0.004 + Math.sin(Math.min(1, t * 1.05) * Math.PI) * 0.017, 0xe8e2d4, { sides: 4, stuff: SKIN.CLOTH });
  [[-5.06, -1.62, 0.2], [-5.1, -1.5, -0.3], [-5.0, -1.4, 0.5]].forEach(([x, z, a], k) => K.in([x, top + 0.003 + k * 0.004, z], a, () => K.box(-0.08, 0, -0.11, 0.08, 0.004, 0.11, shade(0xe9dfc4, 1 - k * 0.05), { stuff: SKIN.PLASTER, skip: 'n' })));
  K.turn([-4.98, top, -0.62], 'y', [[0.07, 0], [0.07, 0.018, OAK2, SKIN.WOOD], [0.055, 0.02, BRASS_C], [0.052, 0.045, BRASS_C], [0.03, 0.072, BRASS_C], [0.01, 0.078, BRASS_C], [0.01, 0.095, BRASS_C], [0, 0.098, BRASS_C]], { sides: 10, stuff: SKIN.BRASS });
  K.in([-5.08, top, -3.38], Math.PI / 2, () => chest(K, { w: 0.44, d: 0.29, h: 0.27, wood: 0x4a4e56, feet: false }));
  [[0, 0, 7], [0.055, 0.03, 4], [0.01, 0.075, 9], [0.075, 0.09, 2]].forEach(([a, b, m]) => {
    K.turn([-5.02 + a, top, -2.98 + b], 'y', Array.from({ length: m + 1 }, (_, j) => [0.021 + (j % 2) * 0.002, j * 0.007, 0xe2b443]).concat([[0, m * 0.007, 0xf0cc62]]), { sides: 8, stuff: SKIN.BRASS, smooth: false });
  });
  const at = [-5.1, top, -1.0];
  K.in(at, 0.4, () => G.in(at, 0.4, () => lantern(K, G, { w: 0.2, h: 0.34 })));
  // The clerk's stool.
  K.in([-5.7, Y, -3.25], 0.3, () => {
    K.turn([0, 0.62, 0], 'y', [[0.15, 0], [0.17, 0.02, 0x8a5a33], [0.17, 0.045, 0x8a5a33], [0, 0.05, 0x9a6a3e]], { sides: 12, stuff: SKIN.WOOD });
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094;
      K.rod([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], [Math.cos(a) * 0.1, 0.63, Math.sin(a) * 0.1], [0.018, 0.024], 0x6a4426, { sides: 6, stuff: SKIN.WOOD });
      const b = a + 2.094;
      K.rod([Math.cos(a) * 0.17, 0.2, Math.sin(a) * 0.17], [Math.cos(b) * 0.17, 0.2, Math.sin(b) * 0.17], 0.013, 0x6a4426, { sides: 5, stuff: SKIN.WOOD });
    }
  });
}

/** The pot-bellied stove on its hearth, its fire door to the counter, with a kettle on it. */
function stove(K, G) {
  const [x, z] = [-7.15, F];
  K.masonry(x - 0.52, Y - 0.02, z - 0.55, x + 0.55, Y + 0.05, z + 0.55, [0x8d8678, 0x9a9384], { row: 0.07, long: 0.4, sides: 'xzZ' });
  K.of(SKIN.STONE).box(x - 0.52, Y + 0.045, z - 0.55, x + 0.55, Y + 0.06, z + 0.55, 0x99917f, { skip: 'n' });
  K.of();
  const y = Y + 0.06;
  for (let k = 0; k < 4; k++) {
    const a = 0.785 + k * 1.571;
    K.line([[x + Math.cos(a) * 0.17, y + 0.2, z + Math.sin(a) * 0.17], [x + Math.cos(a) * 0.25, y + 0.12, z + Math.sin(a) * 0.25], [x + Math.cos(a) * 0.24, y, z + Math.sin(a) * 0.24]], 0.024, IRON_DARK, { sides: 5, stuff: SKIN.IRON });
  }
  const C = 0x3a3c42;
  K.turn([x, y + 0.16, z], 'y', [[0, 0], [0.2, 0.01, C], [0.23, 0.05, C], [0.2, 0.08, C], [0.27, 0.2, C], [0.3, 0.32, C], [0.27, 0.45, C], [0.2, 0.56, C], [0.2, 0.6, shade(C, 1.2)], [0.27, 0.63, shade(C, 1.2)], [0.27, 0.67, shade(C, 1.2)], [0, 0.68, C]], { sides: 14, stuff: SKIN.IRON });
  // The door: a frame, bars, and the coals behind them.
  const dx = x + 0.285;
  K.box(dx - 0.05, y + 0.36, z - 0.13, dx + 0.025, y + 0.4, z + 0.13, C, { stuff: SKIN.IRON });
  K.box(dx - 0.05, y + 0.58, z - 0.13, dx + 0.025, y + 0.62, z + 0.13, C, { stuff: SKIN.IRON });
  for (const s of [-1, 1]) K.box(dx - 0.05, y + 0.4, z + s * 0.13, dx + 0.025, y + 0.58, z + s * 0.095, C, { stuff: SKIN.IRON, skip: 'nf' });
  G.face([[dx + 0.008, y + 0.4, z - 0.1], [dx + 0.008, y + 0.4, z + 0.1], [dx + 0.008, y + 0.58, z + 0.1], [dx + 0.008, y + 0.58, z - 0.1]], [1, 0, 0], 0xff8a2a, { rims: [0, 0, 0, 0], tones: [1.15, 1.15, 0.8, 0.8] });
  for (let k = 1; k < 5; k++) K.bar([dx + 0.017, y + 0.4, z - 0.1 + k * 0.04], [dx + 0.017, y + 0.58, z - 0.1 + k * 0.04], 0.013, 0.013, IRON_DARK, { stuff: SKIN.IRON, skip: 'nf' });
  K.orb([dx + 0.05, y + 0.49, z + 0.13], 0.022, BRASS_C, { rows: 3, sides: 6, stuff: SKIN.BRASS });
  K.line([[x - 0.1, y + 0.83, z], [x - 0.1, y + 1.8, z], [x - 0.12, y + 2.0, z], [x - 0.22, y + 2.12, z], [-IX - 0.02, y + 2.14, z]], 0.078, 0x4a4d55, { sides: 9, stuff: SKIN.IRON });
  for (const h of [1.1, 1.72]) K.turn([x - 0.1, y + h, z], 'y', [[0.078, -0.02], [0.092, -0.02, IRON_DARK], [0.092, 0.02, IRON_DARK], [0.078, 0.02, IRON_DARK]], { sides: 9, stuff: SKIN.IRON, smooth: false });
  K.turn([-IX + 0.012, y + 2.14, z], 'x', [[0.13, -0.012], [0.13, 0.008, IRON_DARK], [0.078, 0.012, IRON_DARK]], { sides: 10, stuff: SKIN.IRON });
  K.in([x + 0.11, y + 0.84, z + 0.05], 0.5, () => {
    K.turn([0, 0, 0], 'y', [[0.09, 0], [0.1, 0.03, 0x9a5a34], [0.092, 0.09, 0x9a5a34], [0.045, 0.125, 0x9a5a34], [0.045, 0.133, 0xb06a3e], [0, 0.145, 0xb06a3e]], { sides: 10, stuff: SKIN.BRASS });
    K.orb([0, 0.152, 0], 0.014, 0x2a2420, { rows: 3, sides: 6 });
    K.line([[0.08, 0.05, 0], [0.14, 0.09, 0], [0.165, 0.13, 0]], (t) => 0.02 - t * 0.009, 0x9a5a34, { sides: 6, stuff: SKIN.BRASS });
    K.line([[-0.07, 0.1, 0], [-0.075, 0.19, 0], [0, 0.23, 0], [0.075, 0.19, 0], [0.07, 0.1, 0]], 0.009, IRON_DARK, { sides: 4, stuff: SKIN.IRON });
  });
  K.in([-7.4, Y, -3.25], 0.4, () => {
    bucket(K, { r: 0.16, h: 0.26, wood: 0x3c3f46, fill: 0x1c1a1c });
    for (let k = 0; k < 7; k++) K.chunk([Math.cos(k * 2.4) * 0.03 * k ** 0.7, 0.19 + (k < 3 ? 0.05 : 0), Math.sin(k * 2.4) * 0.03 * k ** 0.7], [0.045, 0.04, 0.045], 0x232126, { n: 6, seed: k + 3 });
  });
}

/** Three saddles on the back wall, their bridles above, a rail of blankets, and the trunk they travel in. */
function tack(K) {
  [[-7.1, { hide: 0x7a4a2a, pad: 0x8e2a22 }, 0x6b3e22], [-6.25, { hide: 0x2c2a30, pad: 0x24386a, trim: 0xb9bec8 }, 0x2c2a30], [-5.4, { hide: 0xa06a3a, pad: 0x2c5a3c }, 0x8a5a30]].forEach(([x, o, hide]) => {
    K.in([x, 1.05, BZ + 0.44], 0, () => {
      K.box(-0.055, -0.12, -0.42, 0.055, 0, 0.4, OAK2, { stuff: SKIN.WOOD, grain: 'z' });
      K.box(-0.09, -0.42, -0.44, 0.09, 0.12, -0.39, OAK2, { stuff: SKIN.WOOD, grain: UP });
      K.bar([0, -0.38, -0.4], [0, -0.1, 0.14], 0.07, 0.06, OAK2, { stuff: SKIN.WOOD, skip: 'nf' });
      saddle(K, 0.8, o);
    });
    K.rod([x, 2.02, BZ], [x, 2.05, BZ + 0.17], [0.02, 0.026], 0x8a6236, { sides: 6, stuff: SKIN.WOOD });
    K.in([x, 2.03, BZ + 0.12], 0, () => bridle(K, hide));
  });
  const [bx, by] = [-5.14, 1.5];
  K.rod([bx, by, -7.3], [bx, by, -5.5], 0.032, 0x8a6236, { sides: 7, stuff: SKIN.WOOD });
  for (const z of [-7.25, -5.55]) K.bar([OF - 0.04, by, z], [bx - 0.05, by, z], 0.07, 0.09, OAK2, { stuff: SKIN.WOOD, skip: 'n' });
  [[-6.95, 0x8e2a22, 0xd9a843, 0.62], [-6.4, 0x24386a, 0xb9bec8, 0.72], [-5.85, 0x2c5a3c, 0xe6dcc4, 0.56]].forEach(([z, c, t, l], k) => {
    const D = [[-0.075, -l], [-0.07, -l * 0.45], [-0.036, 0.016], [0.036, 0.018], [0.075, -l * 0.5], [0.08, -l * 0.92]];
    K.cloth(6, 5, (i, j) => [bx + D[j][0] + Math.sin(i * 1.5 + k) * 0.01, by + 0.02 + D[j][1], z + (i / 6 - 0.5) * 0.46], (i) => (i === 1 || i === 4 ? t : c), { out: [0, 1, 0], thin: 0.02, seams: true });
  });
  K.in([-7.47, Y, -5.9], Math.PI / 2, () => chest(K, { w: 1.0, d: 0.52, h: 0.58, wood: 0x7a4a2a }));
}

/** The notice board, the shelf of jars, and the lamp by the stove. */
function officeWalls(K, G) {
  K.in([-IX + 0.055, 1.8, -2.02], Math.PI / 2, () => {
    K.boards([-0.72, -0.42, 0.03], [1.44, 0, 0], [0, 0.84, 0], 4, 0.03, (k) => shade(0xa07a4a, 0.96 + (k % 2) * 0.07), { warp: 0, skip: 'nfbdc' });
    for (const s of [-1, 1]) {
      K.box(-0.78, s * 0.42 - 0.035, 0, 0.78, s * 0.42 + 0.035, 0.055, OAK2, { stuff: SKIN.WOOD, skip: 'a' });
      K.box(s * 0.745 - 0.035, -0.385, 0, s * 0.745 + 0.035, 0.385, 0.05, OAK2, { stuff: SKIN.WOOD, grain: UP, skip: 'anf' });
    }
    // The poster of the race, and bills about it, each on a tack.
    const bill = (x, y, w, h, c, a, lines) => K.in([x, y, 0.032], { roll: a }, () => {
      K.box(-w / 2, -h / 2, 0, w / 2, h / 2, 0.005, c, { stuff: SKIN.PLASTER, skip: 'a' });
      K.orb([0, h / 2 - 0.025, 0.008], 0.012, 0xb33a2e, { rows: 3, sides: 5 });
      for (let k = 0; k < lines; k++) K.box(-w * 0.36, h * 0.26 - k * 0.036, 0.005, w * (0.36 - ((k * 7) % 3) * 0.09), h * 0.26 - k * 0.036 + 0.009, 0.0075, 0x5a4a3c, { skip: 'abdnf' });
    });
    bill(-0.36, 0.01, 0.56, 0.66, 0xeadfc0, 0.02, 0);
    K.in([-0.35, 0.05, 0.038], 0, () => cutMark(K, 'gallop', 0.52, 0, 0.004, 0x6a2a22, { stuff: SKIN.BARE }));
    for (const [y, w] of [[-0.17, 0.4], [-0.21, 0.32], [0.25, 0.44]]) K.box(-0.35 - w / 2, y, 0.037, -0.35 + w / 2, y + 0.02, 0.0395, 0x6a2a22, { skip: 'abdnf' });
    bill(0.14, 0.14, 0.26, 0.34, 0xe2d6b8, -0.06, 5);
    bill(0.47, 0.16, 0.28, 0.32, 0xeee6d0, 0.05, 5);
    bill(0.24, -0.23, 0.3, 0.22, 0xe6dabc, 0.03, 3);
    K.turn([0.57, -0.2, 0.034], 'z', [[0.055, 0], [0.06, 0.01, 0x24386a], [0.03, 0.02, 0x3a5494], [0.028, 0.024, 0xd9a843], [0, 0.026, 0xd9a843]], { sides: 12, stuff: SKIN.CLOTH });
    for (const s of [-1, 1]) K.bar([0.57, -0.23, 0.036], [0.57 + s * 0.035, -0.36, 0.036], 0.034, 0.005, 0x24386a, { up: [0, 0, 1], stuff: SKIN.CLOTH });
  });
  for (const y of [1.3, 1.72]) {
    K.box(-IX, y, -1.15, -7.42, y + 0.035, -0.42, OAK2, { stuff: SKIN.WOOD, grain: 'z' });
    for (const z of [-1.05, -0.52]) K.bar([-IX + 0.02, y - 0.17, z], [-7.5, y, z], 0.04, 0.04, OAK2, { stuff: SKIN.WOOD, skip: 'nf' });
  }
  [[-1.02, 1.335, 0.18, 0.075, 0xa5623a, 0], [-0.82, 1.335, 0.24, 0.085, 0x5a7a8a, 1], [-0.58, 1.335, 0.16, 0.08, 0xb99a5e, 0], [-0.98, 1.755, 0.2, 0.07, 0x4a7a4c, 1], [-0.76, 1.755, 0.15, 0.07, 0xd6c8a4, 0], [-0.57, 1.755, 0.22, 0.075, 0x8a3a34, 1]].forEach(([z, y, h, r, clay, form]) => K.in([-7.6, y, z], 0, () => pot(K, { h, r, clay, form, sides: 9 })));
  const at = [-IX + 0.42, 1.95, -3.2];
  bracket(K, [-IX, 2.55, at[2]], [1, 0, 0], 0.47, 0.28);
  K.in(at, 0, () => G.in(at, 0, () => lantern(K, G, { w: 0.28, h: 0.48 })));
}

/* ----------------------------------------- the aisle and the feed room ----------------------------------------- */

function aisle(K, G) {
  for (const x of [-1.6, 1.6]) {
    const at = [x, 1.93, F + 0.5];
    bracket(K, [x, 2.53, F + 0.08], [0, 0, 1], 0.47, 0.3);
    K.in(at, 0, () => G.in(at, 0, () => lantern(K, G, { w: 0.28, h: 0.48 })));
  }
  for (const [x, c] of [[-1.6, 0xa8322a], [1.6, 0x2f4f8f], [FD, 0xa8322a]]) K.in([x, 1.62, F + 0.13], 0, () => halter(K, c, 0.62));
  // The grooms' tote of brushes.
  K.in([2.5, Y, -3.45], 0.3, () => {
    const w = 0x9a7148;
    for (const s of [-1, 1]) {
      K.box(-0.22, 0.015, s * 0.13, 0.22, 0.15, s * 0.115, w, { stuff: SKIN.WOOD });
      K.hexa([[s * 0.22, 0, -0.13], [s * 0.205, 0, -0.13], [s * 0.205, 0, 0.13], [s * 0.22, 0, 0.13], [s * 0.22, 0.34, -0.03], [s * 0.205, 0.34, -0.03], [s * 0.205, 0.34, 0.03], [s * 0.22, 0.34, 0.03]], shade(w, 0.86), { stuff: SKIN.WOOD });
    }
    K.box(-0.21, 0, -0.12, 0.21, 0.02, 0.12, shade(w, 0.7), { stuff: SKIN.WOOD });
    K.rod([-0.23, 0.31, 0], [0.23, 0.31, 0], 0.016, shade(w, 1.1), { sides: 6, stuff: SKIN.WOOD });
    [[-0.12, 0.5, 0x6a4426], [0.02, -0.3, 0x8a3a2a], [0.13, 0.9, 0x4a3a2a]].forEach(([x, a, c], k) => K.in([x, 0.1 + k * 0.012, k % 2 ? -0.05 : 0.04], { yaw: a, roll: 0.2 }, () => {
      K.box(-0.05, 0, -0.03, 0.05, 0.045, 0.03, 0xc9a55c, { stuff: SKIN.STRAW, grain: UP, skip: 'n' });
      K.box(-0.055, 0.045, -0.035, 0.055, 0.07, 0.035, c, { stuff: SKIN.WOOD });
    }));
  });
  bench(K, 3.75, -0.6, 1.5, { y: Y });
  // The rail of tack between the doorway and the window.
  K.in([-2.42, 1.66, IZ - 0.05], Math.PI, () => {
    K.box(-0.48, 0, 0, 0.48, 0.13, 0.045, OAK2, { stuff: SKIN.WOOD, skip: 'a' });
    for (const x of [-0.32, 0, 0.32]) K.rod([x, 0.06, 0.03], [x, 0.09, 0.2], [0.02, 0.026], 0x8a6236, { sides: 6, stuff: SKIN.WOOD });
    K.in([-0.32, 0.06, 0.15], 0, () => hungRope(K, 0.2));
    K.in([0, 0.06, 0.15], 0, () => halter(K, 0x2f4f8f, 0.45));
    K.in([0.32, 0.06, 0.15], 0, () => bridle(K));
    horseshoe(K, [0, 0.5, 0.0], 0.12, 1);
  });
  lean(K, [1.86, Y, IZ - 0.42], [1.8, 1.4, IZ - 0.08], () => broom(K, 1.4));
}

/** A grain bin, its lid shut or thrown back on oats. */
function bin(K, x0, z0, x1, z1, h, open) {
  const wood = 0x8a6236;
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2];
  K.in([cx, Y, cz], Math.PI / 2, () => {
    // Its front, along x here, looks into the room.
    const [a, b] = [d, w];
    K.boards([-a, 0.05, b], [a * 2, 0, 0], [0, h - 0.05, 0], 3, 0.03, (k) => shade(wood, 0.95 + (k % 2) * 0.09), { warp: 0.002, skip: open ? 'nf' : 'nfc' });
    K.boards([a, 0.05, -b], [-a * 2, 0, 0], [0, h - 0.05, 0], 3, 0.03, shade(wood, 0.9), { warp: 0.002, skip: open ? 'nf' : 'nfc' });
    for (const s of [-1, 1]) {
      K.boards([s * a, 0.05, s * b], [0, 0, -s * b * 2], [0, h - 0.05, 0], 3, 0.03, (k) => shade(wood, 0.88 + (k % 2) * 0.08), { warp: 0.002, skip: open ? 'nf' : 'nfc' });
      for (const e of [-1, 1]) K.box(s * (a + 0.015), 0, e * (b + 0.015), s * (a - 0.06), h, e * (b - 0.045), shade(wood, 0.74), { stuff: SKIN.WOOD, grain: UP, skip: 'n' });
    }
    if (!open) {
      K.box(-a - 0.04, h, -b - 0.02, a + 0.04, h + 0.045, b + 0.05, shade(wood, 1.08), { stuff: SKIN.WOOD });
      K.box(-0.05, h - 0.13, b + 0.012, 0.05, h + 0.02, b + 0.06, IRON_C, { stuff: SKIN.IRON });
      return;
    }
    // Oats heaped inside, a scoop stuck in them.
    const top = (i, j) => [((i - 2) / 2) * (a - 0.03), h - 0.12 + (1 - Math.hypot(i - 2, j - 2) / 2.9) * 0.1, ((j - 2) / 2) * (b - 0.03)];
    K.cloth(4, 4, top, (i, j) => shade(0xd9b468, 0.95 + hash3(i, j, 4, 747) * 0.1), { out: UP, thin: 0, stuff: SKIN.STRAW });
    K.in([0.1, h - 0.02, 0.05], { yaw: 0.6, pitch: 0.5 }, () => {
      K.turn([0, 0, 0], 'z', [[0, -0.09], [0.05, -0.085, 0xb7bcc4], [0.055, 0.06, 0xb7bcc4], [0.046, 0.06, 0x8d929a], [0.04, -0.07, 0x5a5d66]], { sides: 9, stuff: SKIN.IRON });
      K.rod([0, 0, -0.09], [0, 0, -0.2], 0.014, 0x6a4426, { sides: 6, stuff: SKIN.WOOD });
    });
    K.in([0, h, -b], { yaw: 0, pitch: -1.9 }, () => K.box(-a - 0.03, -0.045, 0, a + 0.03, 0, b * 2 + 0.05, shade(wood, 1.05), { stuff: SKIN.WOOD }));
  });
}

function feedRoom(K, seed) {
  panel(K, FD + 0.09, 5.68);
  stallDoor(K, 6.3, 1.0, { grille: 'plain', plate: false });
  panel(K, 6.92, IX);
  // Hay to the back wall in three steps.
  const [l, h, d] = [0.9, 0.4375, 0.53];
  [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 2, 0], [1, 2, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1], [0, 0, 2], [1, 0, 2]].forEach(([i, j, k], q) => K.in([IX - 0.46 - i * (l + 0.01) + (k % 2) * 0.03, Y + k * h, BZ + 0.29 + j * (d + 0.015) + k * 0.04], (hash3(i, j, k, 748) - 0.5) * 0.08, () => bale(K, { l, h: h + 0.01, d, seed: seed + q, n: 4 })));
  bin(K, 4.94, -7.72, 5.72, -6.92, 0.72, false);
  bin(K, 4.94, -6.8, 5.72, -6.0, 0.72, true);
  [[5.3, -5.45, 0.24, 0.6, null], [5.72, -5.0, 0.22, 0.52, 0xd8c08a], [6.55, -5.55, 0.25, 0.62, null], [7.35, -5.4, 0.23, 0.56, null]].forEach(([x, z, r, t, open], k) => K.in([x, Y, z], k * 1.7, () => sack(K, { r, h: t, cloth: shade(0xc4a673, 0.94 + (k % 3) * 0.06), open, seed: seed + k })));
  K.in([6.85, Y, -4.62], 1, () => bucket(K, { r: 0.17, h: 0.3 }));
  lean(K, [7.5, Y, -4.95], [IX - 0.03, 1.5, -4.95], () => K.in([0, 0, 0], Math.PI / 2, () => pitchfork(K, 1.6)));
  lean(K, [7.5, Y, -4.55], [IX - 0.03, 1.35, -4.55], () => K.in([0, 0, 0], Math.PI / 2, () => shovel(K, 1.36)));
  lean(K, [IX - 0.06, 1.62, -4.25], [IX - 0.12, Y, -4.25], () => K.in([0, 0, 0], Math.PI / 2, () => rake(K, 1.5)));
  // Water piped to a trough at the aisle's end.
  K.in([7.43, Y, -2.6], Math.PI / 2, () => stoneTrough(K, { l: 2, d: 0.62, h: 0.56 }));
  K.in([7.66, Y + 0.54, -2.6], { yaw: 0, size: 0.68 }, () => pump(K, 1.12, Math.PI / 2));
  K.in([6.75, Y, -1.3], 0.5, () => bucket(K, { r: 0.18, h: 0.34, fill: 0x4f8fb4 }));
}

export function buildRidingInterior(seed) {
  const [K, G] = [new Joiner(seed + 1), new Joiner(seed + 1)];
  G.foot = 1;
  G.vary = 0;
  K.footHigh = 0.25;
  floors(K, seed);
  boxes(K, seed);
  counter(K, G);
  stove(K, G);
  tack(K);
  officeWalls(K, G);
  aisle(K, G);
  feedRoom(K, seed);
  return pieces(K, G);
}
