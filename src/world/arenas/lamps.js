import { hash3, mix, shade } from '../../engine/voxel.js';
import { MARBLE } from '../holyCastle.js';
import { Block, grain } from './carve.js';
import { ashlar, BASALT, BONE, darkIron, gilt, ICE, MOSSROCK, SANDSTONE, SLATE, SNOW, steel } from './stone.js';

/**
 * The great braziers on the wall round the sand, one at every joint: each stands on a pier broad enough to hide where
 * two bays of the stands meet, and holds its coals at LAMP_TOP, where the builder lights the fire.
 */

export const LAMP_TOP = 5.12;
/** The pier's half width, and how high the wall comes up on either side of it. */
const HALF = 1.02;
const WALL = 3.5;
const TAU = Math.PI * 2;

const start = () => new Block(2.4, 5.9, 2.4, 0.1);
/** Coals heaped in a bowl of radius r: black, red and white by turns, so the fire over them has something to burn. */
function coals(B, r, pal = [0xff7a1e, 0xffb836, 0xe0440e, 0xffe08a, 0x6a1c08]) {
  B.turned([[LAMP_TOP - 0.3, r], [LAMP_TOP - 0.1, r], [LAMP_TOP + 0.02, r * 0.55]], (i, j, k) => (hash3(i, j, k, 3) > 0.4 ? pal[Math.floor(hash3(i >> 1, j, k >> 1, 4) * pal.length)] : null), { glow: true });
  B.turned([[LAMP_TOP - 0.36, r], [LAMP_TOP - 0.1, r - 0.02], [LAMP_TOP + 0.06, r * 0.5]], (i, j, k) => (B.M.has(i, j, k) ? null : hash3(i, j, k, 5) > 0.5 ? 0x2a2022 : 0x1a1416));
}
/** What of the pier is let into the stands behind it, where nobody can see, is left out. */
function backless(B) {
  B.fill(-1.3, 0, 0.3, 1.3, 2.9, 1.3, () => -1);
  return B.fill(-1.3, 0, 0.2, 1.3, 2.9, 0.3, (x, y, z, i, j, k) => (B.M.has(i, j, k) ? 0x2a2624 : null));
}
/** Four sided work: a square slab `r` half across from y0 to y1. */
const slab = (B, r, y0, y1, c) => B.box(-r, y0, -r, r, y1, r, c);

export function grandLamp() {
  const B = start();
  const marble = grain(MARBLE, 201, 3, 0.02);
  const wall = ashlar(SANDSTONE, 0xab8b58, 202, 9, 5);
  slab(B, HALF + 0.08, 0, 0.5, marble);
  B.fill(-HALF, 0.5, -HALF, HALF, WALL, HALF, (x, y, z, i, j, k) => {
    const [u, side] = Math.abs(x) > Math.abs(z) ? [z, 1] : [x, 0];
    // A panel cut in each face, a torch in relief in it.
    const deep = Math.max(Math.abs(x), Math.abs(z));
    const panel = Math.abs(u) < 0.62 && y > 0.8 && y < 3.1;
    if (panel && deep > HALF - 0.1) return Math.abs(u) < 0.09 && y < 2.2 ? gilt(i, j, k) : Math.hypot(u, (y - 2.45) * 0.7) < 0.2 ? 0xc8442e : null;
    return panel ? 0xb9905a : wall(side ? k : i, j, side);
  });
  slab(B, HALF + 0.1, WALL, WALL + 0.12, gilt);
  slab(B, HALF + 0.16, WALL + 0.12, WALL + 0.3, marble);
  // Three lion's legs under a bronze bowl with a ring in each side.
  for (let q = 0; q < 4; q++) {
    const a = (q / 4) * TAU + TAU / 8;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    B.bend([c * 0.9, WALL + 0.36, s * 0.9], [c * 0.35, WALL + 0.7, s * 0.35], [c * 0.8, LAMP_TOP - 0.5, s * 0.8], 0.11, 0.09, gilt);
  }
  const bronze = grain([0xb9813c, 0xa8722f, 0xc48c44], 203, 2, 0.03);
  B.turned([[WALL + 0.3, 0.3], [WALL + 0.9, 0.18]], marble);
  B.turned([[LAMP_TOP - 0.78, 0.36], [LAMP_TOP - 0.5, 0.88], [LAMP_TOP - 0.12, 1.06]], bronze);
  B.turned([[LAMP_TOP - 0.2, 1.1], [LAMP_TOP + 0.08, 1.12]], (i, j, k, a) => ((a * 24) % 1 < 0.5 ? gilt(i, j, k) : bronze(i, j, k)), { from: 0.86 });
  coals(B, 0.88);
  return backless(B);
}

export function crucibleLamp() {
  const B = start();
  const wall = ashlar(BASALT, 0x100e12, 211, 8, 4);
  B.fill(-HALF, 0, -HALF, HALF, WALL, HALF, (x, y, z, i, j, k) => {
    const flat = Math.abs(x) > Math.abs(z) ? z : x;
    const deep = Math.max(Math.abs(x), Math.abs(z));
    // Slits with the fire behind them; iron straps over the corners.
    if (Math.abs(flat) < 0.36 && Math.floor((flat + 0.36) / 0.12) % 2 === 0 && y > 0.9 && y < 2.8) return deep > HALF - 0.12 ? null : 0x1a1012;
    if (Math.abs(flat) > HALF - 0.3) return j % 7 === 3 && Math.abs(Math.abs(flat) - HALF + 0.15) < 0.06 ? 0x9a9ca6 : darkIron(i, j, k);
    return wall(Math.abs(x) > Math.abs(z) ? k : i, j, Math.abs(x) > Math.abs(z) ? 1 : 0);
  });
  B.fill(-HALF, 0.9, -HALF, HALF, 2.8, HALF, (x, y, z) => {
    const deep = Math.max(Math.abs(x), Math.abs(z));
    const flat = Math.abs(x) > Math.abs(z) ? z : x;
    return deep > HALF - 0.22 && deep < HALF - 0.1 && Math.abs(flat) < 0.36 && Math.floor((flat + 0.36) / 0.12) % 2 === 0 ? (y < 1.5 ? 0xffb03a : y < 2.2 ? 0xf0701a : 0x9a2c08) : null;
  }, true);
  slab(B, HALF + 0.12, WALL, WALL + 0.24, darkIron);
  B.turned([[WALL + 0.24, 0.72], [WALL + 0.6, 0.46], [LAMP_TOP - 0.7, 0.5], [LAMP_TOP - 0.4, 0.94], [LAMP_TOP, 1.02]], (i, j, k, a) => ((a * 8) % 1 < 0.16 ? steel(i, j, k) : darkIron(i, j, k)));
  // Claws of iron holding the fire in.
  for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU; const [c, s] = [Math.cos(a), Math.sin(a)]; B.bend([c * 0.96, LAMP_TOP - 0.5, s * 0.96], [c * 1.24, LAMP_TOP + 0.1, s * 1.24], [c * 0.94, LAMP_TOP + 0.62, s * 0.94], 0.09, 0.04, darkIron); }
  coals(B, 0.86);
  return backless(B);
}

export function frostLamp() {
  const B = start();
  const ice = ashlar(ICE, 0xd8f0fc, 221, 9, 6);
  const snow = grain(SNOW.map((c) => mix(c, 0x8fb2d6, 0.36)), 222, 3, 0.012);
  B.fill(-HALF, 0, -HALF, HALF, WALL, HALF, (x, y, z, i, j, k) => (Math.abs(x) + Math.abs(z) > HALF * 1.84 ? null : ice(Math.abs(x) > Math.abs(z) ? k : i, j, Math.abs(x) > Math.abs(z) ? 1 : 0)));
  B.fill(-HALF - 0.14, WALL - 0.5, -HALF - 0.14, HALF + 0.14, WALL + 0.34, HALF + 0.14, (x, y, z, i, j, k) => {
    const deep = Math.max(Math.abs(x), Math.abs(z));
    const hang = WALL - 0.1 - hash3(Math.floor(x * 5), 0, Math.floor(z * 5), 5) * 0.42;
    return y < hang || y > WALL + 0.34 - Math.max(0, deep - 0.8) * 0.6 ? null : snow(i, j, k);
  });
  // Tusks lashed upright round an iron pan.
  for (let q = 0; q < 4; q++) {
    const a = (q / 4) * TAU + TAU / 8;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    B.bend([c * 0.5, WALL + 0.2, s * 0.5], [c * 1.45, WALL + 0.9, s * 1.45], [c * 1.02, LAMP_TOP + 0.72, s * 1.02], 0.15, 0.05, (i, j, k, t) => shade(BONE[(i + j + k) % 3], t < 0.16 ? 0.7 : 1), false, 12);
  }
  B.turned([[WALL + 0.3, 0.42], [LAMP_TOP - 0.8, 0.34], [LAMP_TOP - 0.4, 0.84], [LAMP_TOP, 0.94]], (i, j, k, a) => ((a * 12) % 1 < 0.2 ? steel(i, j, k) : darkIron(i, j, k)));
  coals(B, 0.8);
  return backless(B);
}

export function verdantLamp() {
  const B = start();
  const wall = ashlar(MOSSROCK, 0x46503c, 231, 9, 5);
  const stone = grain(MOSSROCK, 232, 3, 0.02);
  const jade = grain([0x3fae94, 0x358f7c, 0x56c8ac], 233, 2, 0.03);
  slab(B, HALF + 0.06, 0, 0.36, stone);
  B.fill(-HALF, 0.36, -HALF, HALF, WALL, HALF, (x, y, z, i, j, k) => {
    const [u, side] = Math.abs(x) > Math.abs(z) ? [z, 1] : [x, 0];
    const deep = Math.max(Math.abs(x), Math.abs(z));
    // A face on every side: brow, eyes, a wide mouth.
    const e = Math.abs(u);
    if (deep > HALF - 0.1 && ((e > 0.2 && e < 0.56 && y > 2.0 && y < 2.4 - e * 0.2) || (e < 0.5 && y > 0.98 && y < 1.36 && !(j % 2 && Math.floor(e * 10) % 2)))) return null;
    return deep <= HALF - 0.1 && y > 0.9 && y < 2.5 && e < 0.6 ? 0x232b1e : y > 2.5 && y < 2.74 ? jade(i, j, k) : wall(side ? k : i, j, side);
  });
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const q of [-0.36, 0.36]) B.box(a * (HALF - 0.14) + b * q - 0.08, 2.08, b * (HALF - 0.14) + a * q - 0.08, a * (HALF - 0.14) + b * q + 0.08, 2.24, b * (HALF - 0.14) + a * q + 0.08, 0xffc24a, true);
  slab(B, HALF + 0.14, WALL, WALL + 0.24, stone);
  B.turned({ y0: WALL + 0.24, y1: LAMP_TOP + 0.06, most: 1.1, r: (y, a) => 0.5 + Math.max(0, y - WALL - 0.5) ** 0.8 * 0.56 + ((a * 10) % 1 < 0.5 ? 0.04 : 0) }, (i, j, k, a) => (j > (LAMP_TOP - 0.2) * 10 ? jade(i, j, k) : (a * 10) % 1 < 0.5 ? stone(i, j, k) : shade(stone(i, j, k), 0.8)));
  B.turned([[LAMP_TOP - 0.3, 0.84], [LAMP_TOP + 0.1, 0.84]], -1);
  coals(B, 0.84);
  const leaf = grain([0x3f8a3a, 0x5aa446, 0x7cc456], 234, 1, 0.03);
  const { M } = B;
  for (let k = 0; k < M.sz; k++) for (let i = 0; i < M.sx; i++) for (let j = 0, run = 0; j < 38; j++) if (M.has(i, j, k) && !M.has(i, j + 1, k) && hash3(i >> 1, 0, k >> 1, 6) > 0.45) for (run = 0; run < 1 + hash3(i, j, k, 7) * 3; run++) if (M.has(i, j - run, k)) M.set(i, j - run, k, leaf(i, j - run, k));
  return backless(B);
}

export function graveLamp() {
  const B = start();
  const wall = ashlar(SLATE, 0x211f2b, 241, 8, 5);
  const cap = (i, j, k) => shade(wall(i + 3, 2, k), 1.35);
  const bone = grain(BONE, 242, 2, 0.02);
  slab(B, HALF + 0.08, 0, 0.4, cap);
  B.fill(-HALF, 0.4, -HALF, HALF, WALL, HALF, (x, y, z, i, j, k) => {
    const [u, side] = Math.abs(x) > Math.abs(z) ? [z, 1] : [x, 0];
    const deep = Math.max(Math.abs(x), Math.abs(z));
    const lancet = Math.abs(u) < 0.42 - Math.max(0, y - 2.2) * 0.5 && y > 0.8;
    if (lancet && y < 3.04) return deep > HALF - 0.14 ? null : 0x15131b;
    return wall(side ? k : i, j, side);
  });
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let q = 0; q < 3; q++) {
    // Skulls, one over another, in the hollow of each side.
    const [x, y, z] = [a * (HALF - 0.12), 1.06 + q * 0.54, b * (HALF - 0.12)];
    B.ball(x, y, z, a ? 0.18 : 0.25, 0.24, b ? 0.18 : 0.25, bone);
    for (const s of [-0.1, 0.1]) B.ball(x + a * 0.15 + b * s, y, z + b * 0.15 + a * s, 0.07, 0.08, 0.07, 0x120f18);
  }
  slab(B, HALF + 0.14, WALL, WALL + 0.24, cap);
  B.turned([[WALL + 0.24, 0.6], [WALL + 0.5, 0.3], [LAMP_TOP - 0.8, 0.3], [LAMP_TOP - 0.4, 0.86], [LAMP_TOP, 0.94]], (i, j, k, a) => ((a * 10) % 1 < 0.2 ? steel(i, j, k) : darkIron(i, j, k)));
  for (let q = 0; q < 6; q++) { const a = (q / 6) * TAU; const [c, s] = [Math.cos(a), Math.sin(a)]; B.limb([c * 0.92, LAMP_TOP - 0.1, s * 0.92], [c * 0.98, LAMP_TOP + 0.6, s * 0.98], 0.06, 0.03, darkIron); }
  coals(B, 0.8, [0x3affa0, 0x9affdc, 0x1a9a68, 0xd8fff0, 0x0c4a34]);
  return backless(B);
}
