import { hash3 } from '../engine/voxel.js';
import * as M from './models.js';
import { Joiner, SKIN, pieces, shade } from './joinery.js';
import { IRON_DARK, book, candle, flame, shield } from './furnish.js';
import { placeCampFire } from './woodFire.js';
import { cushion } from './roadsideKit.js';
import { TOWN } from './terrain.js';

/**
 * Oakhollow's class trainers each keep a small camp on the outskirts of town, one to each quarter, and the
 * rogue's tucked out of sight on the slope behind Greyrock Pit. Each camp looks toward town. The trainer stands
 * at the centre, in front of the tent.
 */
export const OAK_TRAINER_CAMPS = [
  { id: 'otr_warrior', cls: 'warrior', x: 91.5, z: 54.5, main: 0x8a3428, accent: 0xd9c7a4, where: 'north-east of Oakhollow, beside the gate road' },
  { id: 'otr_mage', cls: 'mage', x: 61.5, z: 62.5, main: 0x34408a, accent: 0xc8b8f0, where: 'north-west of Oakhollow, off the forest road' },
  { id: 'otr_ranger', cls: 'ranger', x: 44.5, z: 75, main: 0x4a6a34, accent: 0xd8c89a, where: 'west of Oakhollow, between the two forest roads' },
  { id: 'otr_paladin', cls: 'paladin', x: 83, z: 94, main: 0xe8e2d0, accent: 0xd9b45a, where: 'south-east of Oakhollow, off the south road' },
  { id: 'otr_rogue', cls: 'rogue', x: 105.5, z: 78.5, main: 0x2e2a3a, accent: 0xa98bff, where: "east of Oakhollow, behind Greyrock Pit, above Tobin's wheat" },
];

/** The way a camp looks: toward the town well. Also the trainer's yaw. */
export const campFacing = (camp) => Math.atan2(TOWN.x - camp.x, TOWN.z - camp.z);

const WOOD = 0x6b4325;
const TAU = Math.PI * 2;
const STONE = [0xd8d4c8, 0xc9c5b8, 0xc2beb2, 0xe0dccf];
/** The joiners of one piece: what is solid, and what glows. */
const pair = (seed) => {
  const [K, G] = [new Joiner(seed), new Joiner(seed)];
  G.foot = 1;
  G.vary = 0;
  return [K, G];
};

/** A tall standard in the class colours: a staff in an iron shoe, a cross bar, a swallow-tailed cloth with a cross on it. */
export function buildBanner(seed, main = 0x8a3428, accent = 0xd9b45a) {
  const K = new Joiner(seed);
  const [x, z] = [-0.03, -0.03];
  K.turn([x, 0, z], 'y', [[0.12, 0], [0.11, 0.05, 0x6c6f76, SKIN.STONE], [0.05, 0.08, 0x6c6f76, SKIN.STONE], [0.042, 0.1, IRON_DARK, SKIN.IRON], [0.042, 0.24, IRON_DARK, SKIN.IRON], [0.034, 0.25, WOOD, SKIN.WOOD], [0.028, 2.56, WOOD, SKIN.WOOD]], { sides: 7 });
  K.turn([x, 2.54, z], 'y', [[0.03, 0], [0.05, 0.03, accent, SKIN.BRASS], [0.022, 0.06, accent, SKIN.BRASS], [0, 0.16, accent, SKIN.BRASS]], { sides: 6 });
  K.rod([-0.31, 2.41, z], [0.25, 2.41, z], 0.022, WOOD, { sides: 6, stuff: SKIN.WOOD });
  for (const e of [-0.31, 0.25]) K.orb([e, 2.41, z], 0.034, accent, { rows: 3, sides: 6, stuff: SKIN.BRASS });
  // The cloth hangs before the staff: `main` with a border of `accent`, its tail cut to two points.
  const [w, top, h] = [0.25, 2.385, 1.26];
  const xs = [-1, -0.8, -0.27, 0, 0.27, 0.8, 1];
  const at = (i, j) => {
    const t = j / 8;
    const u = xs[i];
    const tail = Math.abs(u) * 0.24 + 0.76;
    return [x + u * w, top - h * t * (j > 5 ? 1 - ((j - 5) / 3) * (1 - tail) : 1), z + 0.035 + Math.sin(u * 3 + t * 5 + seed) * 0.02 * t];
  };
  K.cloth(6, 8, at, (i, j) => (i === 0 || i === 5 || j === 0 || j === 7 ? accent : shade(main, j % 2 ? 0.97 : 1.03)), { out: [0, 0, 1], thin: 0.012 });
  K.of(SKIN.CLOTH);
  for (const s of [-1, 1]) {
    const f = (a, b, c, d) => K.face([[x + a, b, z + 0.035 + s * 0.028], [x + c, b, z + 0.035 + s * 0.028], [x + c, d, z + 0.035 + s * 0.028], [x + a, d, z + 0.035 + s * 0.028]], [0, 0, s], accent, { rims: [1, 1, 1, 1] });
    f(-0.032, 1.68, 0.032, 2.05);
    f(-0.115, 1.85, 0.115, 1.912);
  }
  for (let k = 0; k < 3; k++) K.turn([x - 0.18 + k * 0.18, 2.41, z], 'x', [[0.026, -0.022], [0.036, 0, accent, SKIN.CLOTH], [0.026, 0.022, accent, SKIN.CLOTH]], { sides: 6 });
  K.of();
  return pieces(K);
}

/** An arrow standing in something: its head at `p`, flying along `d`. */
function arrow(K, p, d, len = 0.36) {
  const b = [p[0] - d[0] * len, p[1] - d[1] * len, p[2] - d[2] * len];
  K.rod(p, b, 0.009, 0xb58a56, { sides: 4, stuff: SKIN.WOOD, ends: 'b' });
  for (const [u, v] of [[0, 1], [0.87, -0.5], [-0.87, -0.5]]) for (const s of [1, -1]) {
    const q = (t, r) => [b[0] + d[0] * t + u * r, b[1] + d[1] * t + v * r, b[2] + d[2] * t];
    K.of(SKIN.CLOTH).face([q(0.012, 0.008), q(0, 0.036), q(0.075, 0.036), q(0.105, 0.008)], [v * s, -u * s, 0], 0xf2ead3);
  }
  K.of();
}

/** A straw archery butt on an easel, its painted face to -z, with two arrows left in it. */
export function buildTarget(seed) {
  const K = new Joiner(seed);
  const [cx, cy, z] = [-0.0, 1.0, -0.12];
  const n = 18;
  // The easel: two legs, a strut behind, a ledge under the butt.
  for (const s of [-1, 1]) K.bar([s * 0.5, 0, 0.09], [s * 0.36, 1.5, 0.05], 0.06, 0.06, WOOD, { up: [0, 0, 1], stuff: SKIN.WOOD });
  K.bar([0, 0, 0.19], [0, 1.2, 0.08], 0.055, 0.055, shade(WOOD, 0.9), { up: [0, 0, 1], stuff: SKIN.WOOD });
  K.bar([-0.5, 0.41, 0.02], [0.5, 0.41, 0.02], 0.055, 0.14, shade(WOOD, 1.12), { up: [0, 1, 0], stuff: SKIN.WOOD });
  K.bar([-0.46, 1.28, 0.085], [0.46, 1.28, 0.085], 0.05, 0.035, shade(WOOD, 1.05), { up: [0, 1, 0], stuff: SKIN.WOOD });
  // The butt: a rope of straw wound flat, bound round its rim.
  const [r, t] = [0.6, 0.13];
  K.turn([cx, cy, z], 'z', [[r * 0.94, 0], [r, 0.02, 0xc9a85a, SKIN.STRAW], [r * 1.0, t - 0.02, 0xc9a85a, SKIN.STRAW], [r * 0.94, t, 0xb8954a, SKIN.STRAW], [r * 0.5, t + 0.012, 0xc9a85a, SKIN.STRAW], [0, t, 0xb8954a, SKIN.STRAW]], { sides: n, grain: 'round' });
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    const p = (q, d) => [cx + Math.cos(a) * q, cy + Math.sin(a) * q, z + d];
    K.bar(p(r * 1.004, -0.006), p(r * 1.004, t + 0.004), 0.03, 0.012, 0x8a6236, { up: [Math.cos(a), Math.sin(a), 0], stuff: SKIN.ROPE });
  }
  // Painted canvas over it, ring within ring, each a hair before the last.
  const rings = [[0.6 * 0.94, 0xe6cf8a, SKIN.STRAW], [0.43, 0x2f6fb5, SKIN.CLOTH], [0.28, 0xf2ead3, SKIN.CLOTH], [0.13, 0xd92a0a, SKIN.CLOTH]];
  rings.forEach(([q, c, st], k) => K.of(st).disc([cx, cy, z - 0.002 - k * 0.003], [0, 0, -1], q, c, { sides: n }));
  K.of();
  arrow(K, [0.06, 1.05, z - 0.004], [0.06, -0.1, 0.99], 0.3);
  arrow(K, [-0.21, 0.86, z - 0.004], [-0.1, -0.05, 0.99], 0.3);
  // Straw working loose at the foot.
  for (let k = 0; k < 6; k++) {
    const a = -1.57 + (k - 2.5) * 0.22;
    K.bar([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z + 0.06], [cx + Math.cos(a) * (r + 0.07) + (k % 2 ? 0.03 : -0.03), cy + Math.sin(a) * (r + 0.06), z + 0.03 + k * 0.012], 0.01, 0.01, 0xd8b868, { stuff: SKIN.STRAW, skip: 'n' });
  }
  return pieces(K);
}

/** A rack of practice swords, hilts up, a round shield leaning on it to +z. */
export function buildWeaponRack(seed) {
  const K = new Joiner(seed);
  for (const x of [-0.71, 0.65]) {
    K.bar([x, 0.02, 0.03], [x, 1.25, 0.03], 0.075, 0.075, WOOD, { up: [0, 0, 1], stuff: SKIN.WOOD });
    K.box(x - 0.045, 0, -0.06, x + 0.045, 0.06, 0.14, shade(WOOD, 0.85), { stuff: SKIN.WOOD });
  }
  for (const y of [0.33, 1.0]) K.box(-0.74, y, 0.005, 0.68, y + 0.07, 0.055, shade(WOOD, 1.12), { stuff: SKIN.WOOD, skip: '' });
  for (let k = 0; k < 4; k++) {
    const x = -0.48 + k * 0.313;
    // A loop of leather on the top rail holds each blade.
    K.box(x - 0.055, 1.0, -0.05, x + 0.055, 1.05, 0.004, 0x4a301c, { stuff: SKIN.LEATHER, skip: 'nf', keep: true });
    K.in([x, 1.24, -0.03], { roll: Math.PI }, () => practiceSword(K, k));
  }
  K.in([0.31, 0.32, 0.135], { pitch: -0.17 }, () => shield(K, { r: 0.3, paint: (k) => shade(0x8a3428, k % 2 ? 0.92 : 1.08), boards: 5, sides: 12 }));
  return pieces(K);
}

/** A blunt sword for the yard, 1.06 long, its pommel at the origin and its point up +y. */
function practiceSword(K, k) {
  K.orb([0, 0.0, 0], 0.026, 0xb98a35, { rows: 3, sides: 6, stuff: SKIN.BRASS });
  K.rod([0, 0.02, 0], [0, 0.18, 0], 0.018, 0x4a301c, { sides: 5, stuff: SKIN.LEATHER, ends: '' });
  K.box(-0.09, 0.18, -0.018, 0.09, 0.212, 0.018, 0x8a6a2a, { stuff: SKIN.BRASS, skip: '', keep: true });
  const [y0, y1, y2] = [0.21, 0.98 - (k % 2) * 0.04, 1.06 - (k % 2) * 0.04];
  K.next();
  K.of(SKIN.IRON, [0, 1, 0]);
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    K.face([[0, y0, s * 0.012], [e * 0.034, y0, 0], [e * 0.028, y1, 0], [0, y1, s * 0.01]], [e * 0.35, 0, s], shade(0xb7c0c8, e > 0 ? 1.05 : 0.88), { rims: [0, 1, 0, 0] });
    K.face([[0, y1, s * 0.01], [e * 0.028, y1, 0], [0, y2, 0]], [e * 0.35, 0.2, s], shade(0xb7c0c8, e > 0 ? 1.05 : 0.88));
  }
  K.of();
}

/** A reading table: an open book, a candle, a stack of tomes and a blue seeing-stone in its stand. */
export function buildBookTable(seed) {
  const [K, G] = pair(seed);
  const [x0, x1, z0, z1, y] = [-0.63, 0.56, -0.38, 0.31, 0.65];
  const cx = (x0 + x1) / 2;
  K.boards([x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], 4, 0.05, (k) => shade(0x7a4d2b, 0.94 + (k % 2) * 0.1));
  for (const x of [x0 + 0.09, x1 - 0.09]) {
    for (const z of [z0 + 0.08, z1 - 0.08]) K.turn([x, 0, z], 'y', [[0.035, 0], [0.04, 0.05, WOOD, SKIN.WOOD], [0.026, 0.1, WOOD, SKIN.WOOD], [0.042, 0.28, WOOD, SKIN.WOOD], [0.03, 0.44, WOOD, SKIN.WOOD], [0.042, 0.5, WOOD, SKIN.WOOD], [0.042, y - 0.05, WOOD, SKIN.WOOD]], { sides: 6 });
    K.box(x - 0.025, y - 0.13, z0 + 0.09, x + 0.025, y - 0.05, z1 - 0.09, shade(WOOD, 0.9), { stuff: SKIN.WOOD, skip: 'fac' });
  }
  for (const z of [z0 + 0.08, z1 - 0.08]) K.box(x0 + 0.11, y - 0.13, z - 0.02, x1 - 0.11, y - 0.05, z + 0.02, shade(WOOD, 0.9), { stuff: SKIN.WOOD, skip: 'fbd' });
  // The open book, its leaves arched from the spine, lines of writing on them, a ribbon.
  K.in([cx + 0.01, y, -0.02], 0.05, () => {
    K.box(-0.3, 0, -0.18, 0.3, 0.012, 0.18, 0x5b3d86, { stuff: SKIN.LEATHER, skip: 'n', keep: true });
    for (const s of [-1, 1]) {
      const X = [0, 0.09, 0.2, 0.285];
      const Y = [0.03, 0.062, 0.056, 0.026];
      K.next();
      K.of(SKIN.PLASTER);
      for (let k = 0; k < 3; k++) K.face([[s * X[k], Y[k], -0.165], [s * X[k + 1], Y[k + 1], -0.165], [s * X[k + 1], Y[k + 1], 0.165], [s * X[k], Y[k], 0.165]], [s * (Y[k] - Y[k + 1]), 0.1, 0], s < 0 ? 0xf2ead3 : 0xe8dcc0);
      for (const z of [-0.165, 0.165]) K.face([...X.map((x, k) => [s * x, Y[k], z]), [s * 0.285, 0.012, z], [0, 0.012, z]], [0, 0, z], 0xcfc3a4);
      K.face([[s * 0.285, 0.012, -0.165], [s * 0.285, 0.012, 0.165], [s * 0.285, 0.026, 0.165], [s * 0.285, 0.026, -0.165]], [s, 0, 0], 0xcfc3a4);
      K.of(SKIN.DARK);
      for (let k = 0; k < 6; k++) K.face([[s * 0.1, 0.0635, -0.13 + k * 0.045], [s * (k % 3 === 2 ? 0.15 : 0.2), k % 3 === 2 ? 0.0605 : 0.0575, -0.13 + k * 0.045], [s * (k % 3 === 2 ? 0.15 : 0.2), k % 3 === 2 ? 0.0605 : 0.0575, -0.118 + k * 0.045], [s * 0.1, 0.0635, -0.118 + k * 0.045]], [0, 1, 0], 0x5a4a3c);
    }
    K.of(SKIN.CLOTH).face([[-0.012, 0.034, -0.16], [0.012, 0.034, -0.16], [0.012, 0.034, 0.22], [-0.012, 0.034, 0.22]], [0, 1, 0], 0xa8322e);
  });
  // Tomes, one on another; the candle; the stone.
  K.in([-0.5, y, -0.15], 0.1, () => book(K, { w: 0.17, h: 0.23, t: 0.07, cover: 0x8a1e3a }));
  K.in([-0.49, y + 0.07, -0.15], -0.25, () => book(K, { w: 0.15, h: 0.2, t: 0.05, cover: 0x2f6fb5 }));
  K.in([-0.5, y + 0.12, -0.14], 0.3, () => book(K, { w: 0.13, h: 0.18, t: 0.04, cover: 0x4a6a34 }));
  K.turn([0.42, y, 0.16], 'y', [[0.07, 0], [0.075, 0.012, 0xb98a35, SKIN.BRASS], [0.03, 0.02, 0xb98a35, SKIN.BRASS]], { sides: 8 });
  candle(K, G, [0.42, y + 0.01, 0.16], { h: 0.22, r: 0.024, flameH: 0.1 });
  K.turn([0.375, y, -0.19], 'y', [[0.07, 0], [0.06, 0.02, 0xb98a35, SKIN.BRASS], [0.03, 0.035, 0xb98a35, SKIN.BRASS], [0.055, 0.06, 0xb98a35, SKIN.BRASS]], { sides: 7 });
  G.orb([0.375, y + 0.13, -0.19], 0.08, 0x7ad0ff, { rows: 5, sides: 8 });
  return pieces(K, G);
}

/** A small wayside shrine: stepped stone, a gilt sun with a lit heart to +z, a bowl of fire on its cap. */
export function buildShrine(seed) {
  const [K, G] = pair(seed);
  const cx = -0.03;
  const block = (w, d, y0, y1, c, o = {}) => {
    K.next();
    K.of(SKIN.STONE).box(cx - w, y0, -0.03 - d, cx + w, y1, -0.03 + d, c, { keep: true, ...o });
  };
  block(0.53, 0.41, 0, 0.17, STONE[2], { skip: 'n' });
  block(0.41, 0.29, 0.17, 0.33, STONE[1], { skip: 'n' });
  // The shaft: three courses between slender corner columns.
  for (let k = 0; k < 3; k++) block(0.27, 0.16, 0.33 + k * 0.33, 0.33 + (k + 1) * 0.33, STONE[k % 2 ? 0 : 3], { skip: 'nf' });
  for (const x of [-1, 1]) for (const z of [-1, 1]) K.turn([cx + x * 0.285, 0, -0.03 + z * 0.17], 'y', [[0.05, 0.33], [0.05, 0.37, STONE[1], SKIN.STONE], [0.032, 0.4, STONE[3], SKIN.STONE], [0.03, 1.22, STONE[3], SKIN.STONE], [0.05, 1.28, STONE[1], SKIN.STONE], [0.05, 1.32, STONE[1], SKIN.STONE]], { sides: 6 });
  block(0.37, 0.25, 1.32, 1.39, STONE[0]);
  block(0.32, 0.2, 1.39, 1.44, 0xd9b45a, { skip: 'n', stuff: SKIN.BRASS });
  // The sun: a lit disc in a gilt ring, long and short rays by turns.
  const [y, z] = [0.86, 0.133];
  G.disc([cx, y, z + 0.075], 'z', 0.15, 0xffd86a, { sides: 12 });
  K.turn([cx, y, z], 'z', [[0.21, 0], [0.2, 0.08, 0xd9b45a, SKIN.BRASS], [0.16, 0.085, 0xe8c268, SKIN.BRASS], [0.15, 0.05, 0xd9b45a, SKIN.BRASS]], { sides: 12 });
  K.of(SKIN.BRASS);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const p = (q, r, d) => [cx + Math.cos(q) * r, y + Math.sin(q) * r, z + d];
    const [l, w] = k % 2 ? [0.27, 0.1] : [0.34, 0.14];
    for (const s of [-1, 1]) K.face([p(a + s * w, 0.2, 0.01), p(a, 0.2, 0.05), p(a, l, 0.01)], [Math.cos(a + s * 1.5) * 0.4, Math.sin(a + s * 1.5) * 0.4, 1], shade(0xd9b45a, s > 0 ? 1.08 : 0.9));
  }
  // An offering step with coins and a sprig, and the bowl on the cap.
  K.box(cx - 0.17, 0.33, 0.13, cx + 0.17, 0.37, 0.3, 0xd9b45a, { stuff: SKIN.BRASS, skip: 'na', keep: true });
  for (let k = 0; k < 4; k++) K.turn([cx - 0.1 + k * 0.06, 0.37, 0.2 + (k % 2) * 0.04], 'y', [[0.024, 0], [0.024, 0.012 + (k % 3) * 0.01, 0xe8c268, SKIN.BRASS], [0, 0.012 + (k % 3) * 0.01, 0xe8c268, SKIN.BRASS]], { sides: 6, smooth: false });
  K.turn([cx, 1.44, -0.03], 'y', [[0.07, 0], [0.04, 0.03, 0x8a6a2a, SKIN.BRASS], [0.12, 0.09, 0x8a6a2a, SKIN.BRASS], [0.125, 0.105, 0xb98a35, SKIN.BRASS], [0.09, 0.08, 0x3a2a14, SKIN.BRASS], [0, 0.07, 0x3a2a14, SKIN.DARK]], { sides: 9 });
  flame(G, [cx, 1.5, -0.03], 0.25, 0.075, [0xffb347, 0xffd86a, 0xfff0b0], { tongues: 2, seed });
  K.of();
  return pieces(K, G);
}

/** A plank board on two posts, scarred from practice, its face to -z with three knives left standing in it. */
export function buildKnifeBoard(seed) {
  const K = new Joiner(seed);
  for (const x of [-0.45, 0.43]) K.bar([x, 0, 0.09], [x, 1.62, 0.04], 0.075, 0.065, WOOD, { up: [0, 0, 1], stuff: SKIN.WOOD });
  K.bar([0, 0, 0.19], [0, 1.05, 0.05], 0.06, 0.06, shade(WOOD, 0.9), { up: [0, 0, 1], stuff: SKIN.WOOD });
  K.boards([0.56, 0.5, -0.05], [-1.12, 0, 0], [0, 1.12, 0], 5, 0.055, (k) => shade(0x8a6a42, 0.88 + hash3(k, seed, 1, 740) * 0.24), { gap: 0.012, warp: 0.008 });
  const z = -0.052;
  // Nail heads, the chalked ring, mostly cut away, and the scars.
  K.of(SKIN.IRON);
  for (let k = 0; k < 5; k++) for (const x of [-0.45, 0.43]) K.box(x - 0.014, 0.6 + k * 0.224, z - 0.012, x + 0.014, 0.628 + k * 0.224, z, IRON_DARK, { skip: 'c' });
  const flat = (P, c, st, d = 0.007) => K.of(st).face(P.map(([a, b]) => [a, b, z - d]), [0, 0, -1], c);
  for (const [r, w] of [[0.26, 0.026], [0.1, 0.022]]) for (let k = 0; k < 16; k++) {
    if (hash3(k, Math.round(r * 100), seed, 741) < 0.24) continue;
    const [a, b] = [(k / 16) * TAU, ((k + 0.94) / 16) * TAU];
    flat([[Math.cos(a) * r, 1.08 + Math.sin(a) * r], [Math.cos(b) * r, 1.08 + Math.sin(b) * r], [Math.cos(b) * (r + w), 1.08 + Math.sin(b) * (r + w)], [Math.cos(a) * (r + w), 1.08 + Math.sin(a) * (r + w)]], 0xe6dfc8, SKIN.PLASTER);
  }
  for (let k = 0; k < 14; k++) {
    const q = (i) => hash3(k, i, seed, 742);
    const [x, y, a, l] = [(q(1) - 0.5) * 0.7, 1.08 + (q(2) - 0.5) * 0.72, 1.57 + (q(3) - 0.5) * 0.8, 0.03 + q(4) * 0.03];
    flat([[x - Math.cos(a) * l, y - Math.sin(a) * l], [x + 0.009, y], [x + Math.cos(a) * l, y + Math.sin(a) * l], [x - 0.009, y]], 0x3a2414, SKIN.DARK, 0.009);
  }
  // The knives, each fallen a little by its own weight.
  for (const [x, y, t] of [[-0.03, 1.09, 0.02], [0.156, 1.28, -0.12], [-0.22, 0.84, 0.14]]) {
    const d = [t, -0.1, 1];
    const p = (l) => [x - d[0] * l, y - d[1] * l, z - d[2] * l];
    K.next();
    K.of(SKIN.IRON);
    const [a, b] = [p(-0.01), p(0.11)];
    for (const s of [-1, 1]) K.face([[a[0], a[1] - 0.006, a[2]], [b[0], b[1] - 0.02, b[2]], [b[0], b[1] + 0.016, b[2]], [a[0], a[1] + 0.006, a[2]]], [s, 0, 0], shade(0xb7c0c8, s > 0 ? 1.05 : 0.85));
    K.box(b[0] - 0.012, b[1] - 0.045, b[2] - 0.012, b[0] + 0.012, b[1] + 0.045, b[2] + 0.006, 0x8a6a2a, { stuff: SKIN.BRASS, skip: '', keep: true });
    K.rod(p(0.12), p(0.19), [0.015, 0.02], 0x3a2a1c, { sides: 5, stuff: SKIN.LEATHER, ends: 'b' });
  }
  K.of();
  return pieces(K);
}

/** A bedroll laid along x: a blanket in the class colour turned back over a fleece, a rolled mat at its foot, a pack on it. */
export function buildBedroll(seed, main = 0x8a3428) {
  const K = new Joiner(seed);
  K.foot = 0.8;
  const at = (x0, x1, z0, z1, y, puff) => (i, j) => {
    const [u, v] = [i / 7, j / 5];
    const edge = Math.min(1, Math.min(v, 1 - v) * 4);
    return [x0 + (x1 - x0) * u, y * edge + 0.004 + Math.sin(u * 9 + seed) * puff * edge + Math.sin(v * 7 + u * 3) * puff * 0.6 * edge, z0 + (z1 - z0) * v];
  };
  K.cloth(7, 5, at(-0.62, 0.36, -0.245, 0.225, 0.075, 0.008), 0xe8dfc8, { out: [0, 1, 0], thin: 0 });
  K.cloth(7, 5, at(-0.44, 0.34, -0.25, 0.23, 0.11, 0.012), (i, j) => (i === 0 ? 0xf2ead3 : j === 0 || j === 4 ? shade(main, 0.82) : shade(main, i % 2 ? 0.97 : 1.05)), { out: [0, 1, 0], thin: 0 });
  // The pillow, the mat and its straps.
  cushion(K, [-0.52, 0.06, -0.01], [0.1, 0.085, 0.18], 0xf2ead3);
  K.in([0.48, 0.15, 0], 0, () => {
    const c = 0x8a6a4a;
    K.turn([0, 0, 0], 'z', [[0.13, -0.24], [0.145, -0.22, c, SKIN.CLOTH], [0.145, 0.22, c, SKIN.CLOTH], [0.13, 0.24, c, SKIN.CLOTH]], { sides: 11 });
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) K.turn([0, 0, s * 0.24], [0, 0, s], [[0.13 - k * 0.045, 0], [0.1 - k * 0.045, 0.006, k % 2 ? c : shade(c, 0.7), SKIN.CLOTH], [Math.max(0, 0.085 - k * 0.045), 0, shade(c, 0.55), SKIN.CLOTH]], { sides: 11 });
    for (const z of [-0.13, 0.13]) K.turn([0, 0, z], 'z', [[0.142, -0.02], [0.156, -0.018, 0x4a301c, SKIN.LEATHER], [0.156, 0.018, 0x4a301c, SKIN.LEATHER], [0.142, 0.02, 0x4a301c, SKIN.LEATHER]], { sides: 11 });
  });
  // The pack: a leather bag with a flap and a buckle.
  K.in([-0.16, 0.1, 0.0], 0.2, () => {
    const c = 0x6a4a32;
    K.next();
    K.of(SKIN.LEATHER).hexa([[-0.16, 0, -0.12], [0.16, 0, -0.12], [0.16, 0, 0.12], [-0.16, 0, 0.12], [-0.13, 0.15, -0.09], [0.13, 0.15, -0.09], [0.13, 0.15, 0.09], [-0.13, 0.15, 0.09]], c, { skip: 'n' });
    K.box(-0.14, 0.07, 0.112, 0.14, 0.165, 0.128, shade(c, 1.2), { keep: true, skip: 'a' });
    K.box(-0.14, 0.15, -0.095, 0.14, 0.168, 0.128, shade(c, 1.2), { keep: true });
    for (const x of [-0.07, 0.07]) K.box(x - 0.016, 0.05, 0.128, x + 0.016, 0.17, 0.136, 0x3a2414, { keep: true, skip: 'a' });
    for (const x of [-0.07, 0.07]) K.box(x - 0.02, 0.06, 0.136, x + 0.02, 0.092, 0.142, 0xb98a35, { stuff: SKIN.BRASS, keep: true, skip: 'a' });
  });
  K.of();
  return pieces(K);
}

/**
 * Builds the camps and returns their trainer spots keyed by NPC id. Runs before the trees are scattered,
 * so each camp keeps its clearing.
 */
export function buildTrainerCamps(world) {
  const m = world.models;
  const spots = {};
  world.trainerCamps = [];
  OAK_TRAINER_CAMPS.forEach((camp, i) => {
    const seed = 430 + i;
    const face = campFacing(camp);
    const cos = Math.cos(face);
    const sin = Math.sin(face);
    // Local +z looks toward town; +x is to the trainer's left as a hunter walks up.
    const at = (lx, lz) => ({ x: camp.x + lx * cos + lz * sin, z: camp.z - lx * sin + lz * cos });
    const put = (parts, lx, lz, rot = 0, scale = 1, r = 0, opts) => {
      const p = at(lx, lz);
      world.putAt(parts, p.x, p.z, face + rot, scale, opts);
      if (r) world.circle(p.x, p.z, r);
      return p;
    };
    // Many small marks, not one big one: the scatter only looks a few steps around each spot it tries.
    for (let dz = -6; dz <= 6; dz += 2) for (let dx = -6; dx <= 6; dx += 2) if (Math.hypot(dx, dz) < 6.6) world.occupy(camp.x + dx, camp.z + dz, 1.8);

    put(M.buildTent(seed, camp.main, camp.accent), 0, -3.4, 0, 1.05, 1.9);
    put(buildBedroll(seed, camp.main), -2.6, -2.2, 0.5, 1.1);
    put(buildBanner(seed, camp.main, camp.accent), 2.7, -1.5, 0, 1.25, 0.2);

    const f = at(1.9, 1.5);
    placeCampFire(world, f.x, f.z, face + 0.4);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      put(m.rocks[k % m.rocks.length], 1.9 + Math.cos(a) * 0.85, 1.5 + Math.sin(a) * 0.85, k, 0.42);
    }
    put(m.logs[0], 3.5, 1.3, Math.PI / 2 + 0.2, 1, 0.5);
    put(m.stumps[i % 2], 1.6, 3.2, 0.3, 0.9, 0.4);
    const t = at(-3.4, -0.4);
    world.torch(t.x, t.z);

    if (camp.cls === 'warrior') {
      put(buildWeaponRack(seed), -2.9, 1.2, Math.PI / 2, 1.3, 0.75);
      put(m.scarecrow, -1.6, 3.6, 0.2, 1.0, 0.35);
      put(m.scarecrow, -3.6, 3.4, -0.3, 1.0, 0.35);
      put(m.crate[0], 3.9, -0.6, 0.3, 1.1, 0.42);
      put(m.barrel[0], 4.1, 0.3, 0.6, 1.05, 0.38);
    } else if (camp.cls === 'ranger') {
      put(buildTarget(seed), -3.2, 2.4, 0.5, 1.3, 0.55);
      put(buildTarget(seed + 9), -4.4, 0.6, 0.9, 1.3, 0.55);
      put(m.orcHide, 4.2, -1.2, -0.5, 1.0, 0.5);
      put(m.barrel[1], -1.9, 0.9, 0.2, 1.0, 0.38);
      put(m.logs[1], -0.6, 3.6, 0.1, 1, 0.5);
    } else if (camp.cls === 'mage') {
      put(buildBookTable(seed), -2.6, 1.4, 0.35, 1.25, 0.75);
      const c1 = put(m.crystals[0], -3.9, 2.9, 0.4, 0.8, 0.4);
      const c2 = put(m.crystals[1], 4.2, -0.4, 1.3, 0.65, 0.35);
      put(m.crystals[2], -0.9, 3.9, 2.1, 0.5, 0.3);
      for (const c of [c1, c2]) world.lightSpots.push({ x: c.x, y: world.heightAt(c.x, c.z) + 1, z: c.z, color: 0xb86bff });
      put(m.pots[1], -1.6, 0.4, 0.4, 1.1, 0.28);
    } else if (camp.cls === 'rogue') {
      // Everything sits on the uphill side: the downhill side is Tobin's fence.
      put(buildKnifeBoard(seed), -2.9, 1.6, 0.35, 1.25, 0.6);
      put(m.scarecrow, -1.4, 3.6, 0.3, 1.0, 0.35);
      put(m.orcHide, -4.3, -1.2, 0.5, 1.0, 0.5);
      put(m.pots[2], -1.6, 0.5, 0.4, 1.0, 0.28);
    } else {
      const s = put(buildShrine(seed), -2.9, 1.6, 0.35, 1.3, 0.8);
      world.lightSpots.push({ x: s.x, y: world.heightAt(s.x, s.z) + 1.6, z: s.z, color: 0xffe6a8 });
      put(buildBanner(seed + 5, camp.accent, camp.main), -4.3, -1.6, 0, 1.1, 0.2);
      put(m.pots[3], -1.4, 3.0, 0.4, 1.1, 0.28);
      put(m.crate[1], 4.0, -0.4, 0.3, 1.05, 0.4);
    }

    spots[camp.id] = { x: camp.x, z: camp.z };
    world.trainerCamps.push({ ...camp, face, r: 6 });
  });
  return spots;
}
