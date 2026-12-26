import { SKIN, pieces } from './joinery.js';
import { IRON_C, IRON_DARK, OAK, OAK_DARK, ROPE_C, banner, book, crate, figure, flame, heap, kite, lantern, pot, sack, sword } from './furnish.js';
import { chest } from './villageProps.js';
import {
  DEVICE, GOLD, STONE, TRIM, Wall, archPts, archRing, ashlar, battlement, block, corbels, corners, course, crownOn, falls, fourWalls, go, hash3, onWall, pool, shade, stoneDoor, stoneWindow, wallBanner,
} from './falenstineKit.js';
import { trio } from './falenstineWalls.js';

/**
 * The furniture of Falenstine, in metres: the market's stalls, the fountain, the king's statue and the street's banners;
 * and in the castle the tables, the throne, the beds, the hearths, the stairs, the chapel's altar and the treasury's hoard.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
const CREAM = 0xf0e6cc;
const SILVER = 0xd8dce2;
/** Something that has parts both solid and glowing, set at a point. */
const both = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));

/* ------------------------------------- the market ------------------------------------- */

/** What a stall sells, box by box: how it is heaped, and in what colours. */
const WARES = [
  { tones: [0xc23a2c, 0xd8503a, 0xb02a24], r: 0.1, stuff: SKIN.LEAF },
  { tones: [0xe0a02c, 0xe8b840, 0xd08a24], r: 0.11, stuff: SKIN.LEAF },
  { tones: [0x4a9a3a, 0x6ab04a, 0x3f8636], r: 0.155, stuff: SKIN.LEAF },
  { tones: [0xc89a5a, 0xb8864a, 0xd4a868], r: 0.14, loaf: true },
  { tones: [0xa8622e, 0x8e5226, 0xb87438], r: 0.1, stuff: SKIN.EARTH },
  { tones: [0x6a3a7a, 0x7c4a8c, 0x5a2f6a], r: 0.095, stuff: SKIN.LEAF },
];

/** A market stall: a boarded counter of boxes under a pitched canvas in the stall's colour. 6.4 by 4 units. */
export function buildStall(color = 0xb23a2a, goods = 0) {
  const [K, G, W] = trio(400 + goods);
  const [x, z] = [2.9, 1.62];
  const [ew, ez, ey, ry] = [3.2, 2, 3.45, 4.5];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    K.box(sx * x - 0.08, 0, sz * z - 0.08, sx * x + 0.08, 3.46, sz * z + 0.08, OAK_DARK, { stuff: SKIN.WOOD, skip: 'nf' });
    K.box(sx * x - 0.13, 0, sz * z - 0.13, sx * x + 0.13, 0.12, sz * z + 0.13, STONE[1], { stuff: SKIN.STONE });
    K.bar([sx * x, 2.7, sz * z], [sx * (x - 0.75), 3.36, sz * z], 0.09, 0.11, shade(OAK_DARK, 1.2), { up: [0, 0, 1], stuff: SKIN.WOOD });
  }
  for (const sz of [-1, 1]) K.bar([-x - 0.2, 3.4, sz * z], [x + 0.2, 3.4, sz * z], 0.12, 0.14, shade(OAK_DARK, 1.1), { up: UP, stuff: SKIN.WOOD });
  for (const sx of [-1, 1]) {
    K.bar([sx * x, 3.4, -z], [sx * x, 3.4, z], 0.12, 0.12, shade(OAK_DARK, 1.15), { up: UP, stuff: SKIN.WOOD });
    K.bar([sx * x, 3.4, 0], [sx * x, 4.34, 0], 0.1, 0.1, OAK_DARK, { stuff: SKIN.WOOD });
  }
  K.bar([-ew + 0.02, 4.38, 0], [ew - 0.02, 4.38, 0], 0.11, 0.11, shade(OAK_DARK, 1.1), { up: UP, stuff: SKIN.WOOD });
  // The canvas: two slopes, a scalloped valance to each, open gables bound with tape.
  const n = 14;
  const tone = (i) => (i % 2 ? color : CREAM);
  for (const s of [-1, 1]) {
    K.cloth(n, 5, (i, j) => {
      const t = j / 4;
      const px = -ew + (ew * 2 * i) / n;
      if (j === 5) return [px, ey - 0.26, s * (ez + 0.02)];
      return [px, ry - (ry - ey) * t - Math.sin(t * Math.PI) * 0.1 - (i % 2 ? 0 : 0.02) * Math.sin(t * Math.PI), s * ez * t];
    }, tone, { out: [0, 1, s], seams: true });
    for (let i = 0; i < n; i++) {
      const [a, b] = [-ew + (ew * 2 * i) / n, -ew + (ew * 2 * (i + 1)) / n];
      const P = [[a, ey - 0.26, s * (ez + 0.02)], [b, ey - 0.26, s * (ez + 0.02)], [b - (b - a) * 0.2, ey - 0.38, s * (ez + 0.025)], [a + (b - a) * 0.2, ey - 0.38, s * (ez + 0.025)]];
      K.next();
      K.of(SKIN.CLOTH, UP).face(P, [0, 0, s], tone(i), { rims: [0, 1, 1, 1] });
      K.face(P, [0, 0, -s], shade(tone(i), 0.72));
    }
  }
  K.of();
  // The counter: a frame, boards all round, a plank top with a lip.
  const [cw, cd, ch] = [2.75, 1.3, 0.98];
  const paint = shade(color, 0.82);
  for (const f of Object.values(fourWalls(cw * 2, cd * 2))) {
    K.boards(f.at(0, 0.1, 0), [f.u[0] * f.len, 0, f.u[2] * f.len], [0, ch - 0.18, 0], 3, 0.03, (k) => (k === 1 ? paint : shade(0x8a5f38, 0.92 + (k % 2) * 0.1)), { both: false, skip: 'nf' });
    for (const l of [0.08, f.len / 2, f.len - 0.08]) block(K, f, l - 0.07, l + 0.07, 0, ch - 0.06, 0, 0.05, shade(OAK_DARK, 1.15), { stuff: SKIN.WOOD, grain: UP });
  }
  K.boards([-cw - 0.12, ch, cd + 0.12], [cw * 2 + 0.24, 0, 0], [0, 0, -cd * 2 - 0.24], 8, 0.07, (k) => shade(0x9a6f42, 0.92 + ((k * 3) % 4) * 0.05), { ragged: 0.03 });
  // Six wide boxes tipped toward the buyer on each side, heaped with the day's goods; scales and sacks between.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const w = WARES[(i + goods + (s > 0 ? 0 : 3)) % 6];
    K.in([-1.95 + i * 1.3, ch + 0.13, s * 0.74], { yaw: s > 0 ? 0 : Math.PI, pitch: 0.24 }, () => {
      const [bw, bd] = [0.57, 0.4];
      for (const q of [-1, 1]) {
        K.box(-bw, -0.02, q * bd - 0.02, bw, 0.17, q * bd + 0.02, shade(0xa9774a, 1 + q * 0.04), { stuff: SKIN.WOOD });
        K.box(q * bw - 0.02, -0.02, -bd, q * bw + 0.02, 0.17, bd, shade(0xa9774a, 0.92), { stuff: SKIN.WOOD });
      }
      K.next();
      K.of(SKIN.WOOD).face([[-bw, 0.01, bd], [bw, 0.01, bd], [bw, 0.01, -bd], [-bw, 0.01, -bd]], UP, 0x6b4a2a);
      K.of();
      heap(K, { w: bw * 2 - 0.08, d: bd * 2 - 0.08, r: w.r, tones: w.tones, layers: 1, y: 0.04, seed: goods * 7 + i, stuff: w.stuff, one: w.loaf ? (J, p, r, k, c) => J.orb([p[0], p[1], p[2]], [r * 1.05, r * 0.72, r * 0.66], c, { rows: 4, sides: 6, from: 0.3, stuff: SKIN.EARTH }) : (J, p, r, k, c) => J.orb(p, r, c, { rows: 3, sides: 6, from: 0.36, stuff: w.stuff }) });
    });
  }
  K.in([0, ch, 0], 0.4, () => {
    // Scales.
    K.turn([0, 0, 0], 'y', [[0.14, 0], [0.12, 0.04, GOLD], [0.03, 0.08, GOLD], [0.02, 0.5, GOLD], [0.04, 0.53, GOLD], [0, 0.57, GOLD]], { sides: 8, stuff: SKIN.BRASS });
    K.bar([-0.3, 0.48, 0], [0.3, 0.5, 0], 0.025, 0.03, GOLD, { stuff: SKIN.BRASS });
    for (const [q, y] of [[-1, 0.48], [1, 0.5]]) {
      for (const a of [0, TAU / 3, (TAU * 2) / 3]) K.bar([q * 0.29, y, 0], [q * 0.29 + Math.cos(a) * 0.1, y - 0.3, Math.sin(a) * 0.1], 0.008, 0.008, 0x8a6a2a, { stuff: SKIN.BRASS, skip: 'nf' });
      K.turn([q * 0.29, y - 0.34, 0], 'y', [[0.05, 0], [0.12, 0.04, GOLD], [0.04, 0.015, shade(GOLD, 0.8)], [0, 0.012, shade(GOLD, 0.8)]], { sides: 9, stuff: SKIN.BRASS });
    }
  });
  // Hung from the front beam: strings of onions, a ham or a brace of herbs, by the stall.
  for (const [k, px] of [-2.2, 2.2].entries()) for (const s of [-1, 1]) {
    const c = [[0xd8a45a, 0xc88a44], [0x7a9a4a, 0x5f8a3f], [0xb04a3a, 0x8e3a30]][(k + goods + (s > 0 ? 0 : 1)) % 3];
    K.line([[px, 3.36, s * z], [px, 2.62, s * z]], 0.012, ROPE_C, { sides: 4 });
    for (let q = 0; q < 6; q++) K.orb([px + Math.cos(q * 2.4) * 0.07, 2.6 + q * 0.1, s * z + Math.sin(q * 2.4) * 0.07], 0.075 - q * 0.004, c[q % 2], { rows: 3, sides: 6, stuff: SKIN.LEAF });
  }
  K.in([-2.6, 0, -1.55], 0.3, () => sack(K, { r: 0.27, h: 0.62, open: WARES[(goods + 4) % 6].tones[0], seed: goods }));
  K.in([3.0, 0, 0.7], 0.1, () => crate(K, { w: 0.4, h: 0.4, brace: false }));
  both(K, G, [0, 2.96, z], 0, () => {
    K.line([[0, 0.5, 0], [0, 0.4, 0]], 0.012, IRON_C, { sides: 4, stuff: SKIN.IRON });
    lantern(K, G, { w: 0.22, h: 0.36 });
  });
  return pieces(K, G, W);
}

/* ------------------------------------- the square ------------------------------------- */

/** The fountain: a round basin of dressed stone, a shell on a fluted stem, a crown of water. 8 across. */
export function buildFountain() {
  const [K, G, W] = trio(121);
  const S = { sides: 24, stuff: SKIN.STONE };
  const O = [0, 0, 0];
  K.turn(O, 'y', [[3.8, 0], [3.8, 0.24, shade(TRIM, 0.94)], [3.56, 0.3, TRIM], [3.52, 0.42, STONE[0]], [3.52, 1.12, STONE[2]], [3.66, 1.2, TRIM], [3.8, 1.32, TRIM], [3.8, 1.52, TRIM], [3.7, 1.6, TRIM], [3.3, 1.6, shade(TRIM, 1.03)], [3.24, 1.54, TRIM], [3.24, 1.1, shade(STONE[1], 0.8)]], S);
  // Panels round the drum, each with its boss, and piers between.
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * TAU;
    K.in([Math.cos(a) * 3.5, 0, Math.sin(a) * 3.5], Math.PI / 2 - a, () => {
      K.box(-0.17, 0.3, -0.05, 0.17, 1.2, 0.13, shade(TRIM, 0.98), { stuff: SKIN.STONE, skip: 'nf' });
      K.turn([0, 0.76, 0.12], 'z', [[0.11, 0], [0.09, 0.05, GOLD], [0, 0.08, GOLD]], { sides: 7, stuff: SKIN.BRASS });
    });
  }
  pool(K, 3.26, 1.2, 1);
  // The stem and its two shells.
  K.turn(O, 'y', [[1.15, 1.1], [1.15, 1.42, TRIM], [0.9, 1.52, TRIM], [0.62, 1.62, STONE[2]], [0.46, 1.9, STONE[2]], [0.42, 2.5, STONE[2]], [0.52, 2.72, TRIM], [0.62, 2.8, TRIM], [0.62, 2.92, TRIM]], { ...S, sides: 16 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    K.rod([Math.cos(a) * 0.5, 1.62, Math.sin(a) * 0.5], [Math.cos(a) * 0.44, 2.6, Math.sin(a) * 0.44], 0.075, shade(TRIM, 1.02), { sides: 5, stuff: SKIN.STONE, ends: '' });
  }
  const shell = (r, y, h, n) => {
    K.turn(O, 'y', [[r * 0.3, y], [r * 0.66, y + h * 0.36, STONE[2]], [r * 0.9, y + h * 0.72, STONE[0]], [r, y + h, TRIM], [r * 0.94, y + h + 0.05, TRIM], [r * 0.86, y + h * 0.86, shade(STONE[1], 0.85)]], { ...S, sides: n * 2 });
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      const at = (q, yy) => [Math.cos(a) * r * q, y + h * yy, Math.sin(a) * r * q];
      K.line([at(0.34, 0.02), at(0.7, 0.37), at(0.93, 0.7), at(1.02, 1)], (t) => 0.035 + t * 0.035, shade(TRIM, 1.03), { sides: 4, stuff: SKIN.STONE });
    }
  };
  shell(1.7, 2.9, 0.76, 12);
  pool(K, 1.52, 3.58, 2, 16);
  K.turn(O, 'y', [[0.4, 3.5], [0.36, 3.75, TRIM], [0.22, 3.95, STONE[2]], [0.18, 4.7, STONE[2]], [0.3, 4.95, TRIM], [0.34, 5.06, TRIM]], { ...S, sides: 12 });
  shell(0.9, 5.02, 0.5, 8);
  pool(K, 0.8, 5.46, 3, 12);
  K.turn(O, 'y', [[0.2, 5.4], [0.16, 5.72, GOLD], [0.24, 5.82, GOLD], [0.1, 6, GOLD]], { sides: 8, stuff: SKIN.BRASS });
  falls(K, 0.9, 5.52, 1.92, 0.42, 8, 0.5);
  falls(K, 1.7, 3.66, 2.44, 0.62, 12, 0.5);
  // Rings where it lands.
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * TAU;
    K.turn([Math.cos(a) * 2.32, 1.205, Math.sin(a) * 2.32], 'y', [[0.26, 0], [0.2, 0.05, 0xe6f6fc], [0.12, 0, 0xcdeaf6]], { sides: 7, stuff: SKIN.ICE });
  }
  // The jet, a plume that breaks and turns over.
  G.turn(O, 'y', [[0.07, 6], [0.13, 6.35, 0xbfe8ff], [0.2, 6.9, 0xd6f2ff], [0.15, 7.12, 0xe8f8ff], [0, 7.2, 0xf4fcff]], { sides: 7 });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    G.line([0, 1, 2, 3, 4].map((j) => {
      const t = j / 4;
      return [Math.cos(a) * 0.62 * t, 6.75 + 0.3 * Math.sin(t * 2.1) - t * t * 1.05, Math.sin(a) * 0.62 * t];
    }), (t) => 0.05 * (1 - t * 0.6), 0xcdeeff, { sides: 4, stuff: SKIN.BARE });
  }
  return pieces(K, G, W);
}

/** A statue of King Alaric's line on its plinth: bronze gone green, crowned, a gilt sword lifted. 3 square, 10 tall. */
export function buildStatue() {
  const [K, G, W] = trio(122);
  const bronze = 0x74896c;
  K.of(SKIN.STONE);
  K.box(-1.6, 0, -1.6, 1.6, 0.3, 1.6, shade(TRIM, 0.95));
  K.box(-1.42, 0.3, -1.42, 1.42, 0.55, 1.42, TRIM, { skip: 'n' });
  const F = fourWalls(2.4, 2.4);
  for (const [i, f] of Object.values(F).entries()) {
    ashlar(K, f, 0.55, 2.42, { row: 0.62, long: 1.2, seed: 5 + i });
    course(K, f, 2.42, { h: 0.2, out: 0.12 });
    course(K, f, 2.62, { h: 0.18, out: 0.2 });
    block(K, f, 0.4, 2, 0.85, 2.12, 0.02, 0.08, 0x5c6b52, { skip: 'a', stuff: SKIN.BRASS });
    if (i === 0) onWall(K, f, 1.2, 1.5, 0.09, () => DEVICE.arms(K, 0.95, 0x1f3a5f));
    else onWall(K, f, 1.2, 1.4, 0.09, () => K.turn([0, 0, 0], 'z', [[0.4, 0], [0.42, 0.04, GOLD], [0.3, 0.05, GOLD], [0.28, 0.01, 0x5c6b52]], { sides: 12, stuff: SKIN.BRASS }));
  }
  corners(K, 2.4, 2.4, 0.55, 2.42, { row: 0.46, long: 0.5, short: 0.3 });
  K.box(-1.2, 2.6, -1.2, 1.2, 2.82, 1.2, TRIM);
  K.of();
  K.turn([0, 2.8, 0], 'y', [[1.05, 0], [1, 0.12, bronze], [0.86, 0.2, shade(bronze, 0.92)], [0, 0.21, shade(bronze, 0.92)]], { sides: 14, stuff: SKIN.BRASS, smooth: false });
  K.in([0, 2.98, 0], 0, () => {
    const u = 5.2 / 1.8;
    figure(K, { h: 5.2, skin: bronze, cloth: shade(bronze, 0.92), stuff: SKIN.BRASS, robe: true, beard: true, crown: GOLD, cape: shade(bronze, 0.8), belt: GOLD, hair: shade(bronze, 0.84), hands: [[-0.34, 1.02, 0.2], [0.36, 1.3, 0.28]], wide: 1.08 });
    // Folds in the robe.
    for (let k = 0; k < 9; k++) {
      const a = (k / 8 - 0.5) * 2.7;
      K.line([[Math.sin(a) * 0.31 * u, 0.02, Math.cos(a) * 0.245 * u], [Math.sin(a) * 0.255 * u, 0.42 * u, Math.cos(a) * 0.2 * u], [Math.sin(a) * 0.19 * u, 0.92 * u, Math.cos(a) * 0.145 * u]], (t) => 0.075 * (1 - t * 0.7), shade(bronze, 1.05), { sides: 4, stuff: SKIN.BRASS });
    }
    K.in([0.36 * u * 1.08, 1.16 * u, 0.29 * u], { roll: -0.06, pitch: 0.05 }, () => sword(K, { len: 4.05, wide: 0.3, blade: 0xb8c0c8, hilt: GOLD, grip: 0x5a4a32 }));
    K.in([-0.36 * u * 1.08, 0.62 * u, 0.3 * u], { yaw: -0.25 }, () => K.in([0, 0, 0], 0, () => kite(K, { w: 1.25, h: 1.9, paint: shade(bronze, 0.95), rim: GOLD, badge: GOLD })));
  });
  // Laurels at the foot.
  for (const s of [-1, 1]) for (let k = 0; k < 8; k++) {
    const a = 0.35 + k * 0.17;
    const p = [s * Math.sin(a) * 0.9, 2.86, 0.32 + Math.cos(a) * 0.72];
    K.chunk(p, [0.1, 0.06, 0.16], [0x5f8a45, 0x6f9a50, 0x4f7a3a][k % 3], { n: 5, seed: k, stuff: SKIN.LEAF });
  }
  return pieces(K, G, W);
}

/** A crowned banner to hang from a rod in the frame's own space, seen from both sides. */
function hung(K, w, h, color, { hem = 'swallow', nu = 12, nv = 15, seed = 1, wave = 0.05 } = {}) {
  const pale = color === GOLD || color === 0xe6b73c;
  const trim = pale ? 0xf6e6ae : GOLD;
  const mark = pale ? 0x7a2a3a : GOLD;
  banner(K, { w, h, color, trim, hem, seed, nu, nv, wave, pole: null, badge: (J, z) => {
    crownOn(J, z, h * 0.3, w * 0.5, mark);
    // The tide under the crown: three ribbons that rise and fall.
    J.of(SKIN.BRASS);
    for (let q = 0; q < 3; q++) {
      const at = (k, up) => {
        const x = (k / 8 - 0.5) * w * (0.56 - q * 0.08);
        const y = h * (0.5 + q * 0.07) + (k % 2 ? -0.02 : 0.02) * w + up * w * 0.022;
        return [x, -y, z(x, y) + 0.022];
      };
      for (let k = 0; k < 8; k++) {
        J.next();
        J.face([at(k, 1), at(k + 1, 1), at(k + 1, -1), at(k, -1)], [0, 0, 1], mark, { rims: [0, 0, 0, 0] });
      }
    }
    J.of();
  } });
  const zz = (x, y) => Math.sin(x * 9 + seed) * wave * (0.25 + (y / h) * 0.75) + Math.sin(y * 4 + seed * 2) * wave * 0.6 * (y / h);
  K.in([0, 0, 0], Math.PI, () => crownOn(K, (x, y) => -zz(-x, y) + 0.016, h * 0.3, w * 0.5, mark));
}

/** A street banner: a stone foot, a tall pole with a crossbar, a crowned banner. 8 units high. */
export function buildBannerPole(color = 0x1f3a5f) {
  const [K, G, W] = trio(123);
  K.turn([0, 0, 0], 'y', [[0.42, 0], [0.42, 0.16, TRIM], [0.34, 0.2, TRIM], [0.32, 0.62, STONE[0]], [0.36, 0.68, TRIM], [0.36, 0.78, TRIM], [0.12, 0.84, TRIM]], { sides: 8, spin: 0.0625, stuff: SKIN.STONE, smooth: false });
  K.rod([0, 0.78, 0], [0, 7.55, 0], [0.1, 0.07], 0x5a4028, { sides: 9, stuff: SKIN.WOOD, ends: '' });
  for (const y of [0.9, 5.9, 6.55]) K.turn([0, y, 0], 'y', [[0.1, 0], [0.13, 0.02, GOLD], [0.13, 0.1, GOLD], [0.09, 0.12, GOLD]], { sides: 9, stuff: SKIN.BRASS });
  K.turn([0, 7.5, 0], 'y', [[0.08, 0], [0.18, 0.05, GOLD], [0.09, 0.12, GOLD], [0.15, 0.24, GOLD], [0.07, 0.36, GOLD], [0, 0.5, GOLD]], { sides: 8, stuff: SKIN.BRASS });
  K.rod([-1.68, 6.2, 0.1], [1.68, 6.2, 0.1], 0.055, 0x5a4028, { sides: 7, stuff: SKIN.WOOD });
  for (const s of [-1, 1]) {
    K.orb([s * 1.72, 6.2, 0.1], 0.09, GOLD, { rows: 4, sides: 7, stuff: SKIN.BRASS });
    K.line([[s * 1.2, 6.22, 0.1], [s * 0.6, 6.5, 0.07], [0, 6.62, 0.05]], 0.02, ROPE_C, { sides: 4 });
    for (const x of [0.35, 0.85, 1.35]) K.box(s * x - 0.05, 6.08, 0.03, s * x + 0.05, 6.27, 0.17, shade(color, 0.86), { stuff: SKIN.CLOTH });
  }
  K.in([0, 6.12, 0.16], 0, () => hung(K, 3, 4.7, color, { seed: 2, wave: 0.055 }));
  return pieces(K, G, W);
}

/** A stone bench with a plank seat and back: 5 units long, along x, its back at -z. */
export function buildBench() {
  const [K, G, W] = trio(124);
  for (const s of [-1, 1]) {
    // Scrolled ends of carved stone.
    const P = [[-0.72, 0], [0.5, 0], [0.5, 0.14], [0.36, 0.2], [0.36, 0.5], [0.52, 0.6], [0.52, 0.98], [0.34, 1.06], [0.24, 0.94], [-0.36, 0.94], [-0.52, 1.5], [-0.72, 1.56], [-0.8, 1.42], [-0.66, 0.6], [-0.66, 0.2], [-0.78, 0.12]];
    const [a, b] = s < 0 ? [-2.6, -2.3] : [2.3, 2.6];
    K.next();
    K.of(SKIN.STONE);
    // The scroll is not convex: its side goes down in strips.
    const cut = [[13, 14, 3, 4], [15, 0, 1, 2], [15, 2, 3, 14], [13, 4, 5, 9], [9, 5, 6, 8], [8, 6, 7], [13, 9, 10, 12], [12, 10, 11]];
    for (const [x, d] of [[a, -1], [b, 1]]) for (const q of cut) K.face(q.map((k) => [x, P[k][1], P[k][0]]), [d, 0, 0], shade(STONE[2], d * s > 0 ? 1.02 : 0.95), { rims: q.map(() => 0) });
    P.forEach((p, k) => {
      const q = P[(k + 1) % P.length];
      if (k) K.face([[a, p[1], p[0]], [b, p[1], p[0]], [b, q[1], q[0]], [a, q[1], q[0]]], [0, -(q[0] - p[0]), q[1] - p[1]], shade(TRIM, 0.94 + (k % 3) * 0.04), { rims: [0, 1, 0, 1] });
    });
    K.turn([s * 2.61, 0.76, 0.38], [s, 0, 0], [[0.13, -0.02], [0.12, 0.03, GOLD], [0, 0.05, GOLD]], { sides: 9, stuff: SKIN.BRASS });
  }
  K.of();
  for (let k = 0; k < 4; k++) K.box(-2.32, 0.62, -0.5 + k * 0.25, 2.32, 0.7, -0.27 + k * 0.25, shade(0x8a6238, 0.94 + (k % 2) * 0.1), { stuff: SKIN.WOOD });
  for (let k = 0; k < 3; k++) K.bar([-2.32, 0.92 + k * 0.23, -0.48 - k * 0.065], [2.32, 0.92 + k * 0.23, -0.48 - k * 0.065], 0.2, 0.06, shade(0x7a5230, 0.96 + (k % 2) * 0.1), { up: [0, 0.27, 1], stuff: SKIN.WOOD });
  for (const x of [-1.1, 1.1]) {
    K.bar([x, 0.62, -0.42], [x, 1.5, -0.68], 0.1, 0.05, IRON_DARK, { stuff: SKIN.IRON });
    K.box(x - 0.09, 0, -0.42, x + 0.09, 0.62, 0.36, STONE[1], { stuff: SKIN.STONE, skip: 'f' });
  }
  return pieces(K, G, W);
}

/* ------------------------------------- the castle ------------------------------------- */

/** A stone doorway with dark doors and a lit transom, 8 wide, 11 tall, facing +z. Set into a wall. */
export function buildPortal() {
  const [K, G, W] = trio(125);
  const [w, h, z] = [8, 11.2, 0.36];
  const f = new Wall([-w / 2, 0, z], [1, 0, 0], w);
  ashlar(K, f, 0, 10, { row: 0.62, long: 1.3, seed: 3 });
  K.box(-w / 2, 0, -0.4, w / 2, 10, z - 0.01, STONE[1], { stuff: SKIN.STONE, skip: 'ca' });
  corbels(K, f, 10, { step: 0.72, out: 0.3, h: 0.4 });
  course(K, f, 9.98, { h: 0.34, out: 0.38, ends: false });
  battlement(K, new Wall(f.at(0.1, 0, 0.34), f.u, w - 0.2), 10.3, { h: 0.9, w: 0.95, gap: 0.62, thick: 0.6 });
  for (const s of [-1, 1]) {
    const l = w / 2 + s * (w / 2 - 0.42);
    block(K, f, l - 0.4, l + 0.4, 0, 9.5, 0, 0.24, shade(TRIM, 0.96), { skip: 'an', slope: 0.1 });
    block(K, f, l - 0.42, l + 0.42, 0, 0.7, 0.2, 0.42, TRIM, { skip: 'an', slope: 0.1 });
    wallBanner(K, f, w / 2 + s * 2.95, 7.4, 0.8, 4.6, { d: 0.18, nu: 8, nv: 12, seed: s + 2 });
  }
  stoneDoor(K, f, w / 2, 0, 3.2, 6, { head: 'point', wood: 0x4a2e18, orders: 2, t: 0.34, out: 0.22, deep: 0.2, plank: 0.36, n: 10 });
  // The transom: four lights in a stone frame.
  stoneWindow(K, W, f, w / 2, 7.95, 3.6, 0.95, { head: 'flat', t: 0.2, out: 0.2, mull: 3, trans: 0, stoneMull: true });
  return pieces(K, G, W);
}

/** A branched silver candlestick, its foot at the frame's origin. */
function candelabra(K, G, h = 0.75, metal = SILVER, arms = 4) {
  K.turn([0, 0, 0], 'y', [[0.17, 0], [0.15, 0.04, metal], [0.05, 0.08, metal], [0.03, h * 0.35, metal], [0.055, h * 0.42, metal], [0.028, h * 0.5, metal], [0.028, h * 0.74, metal], [0.06, h * 0.8, metal]], { sides: 8, stuff: SKIN.BRASS });
  const cup = (x, y, z) => {
    K.turn([x, y, z], 'y', [[0.02, -0.02], [0.055, 0.02, metal], [0.03, 0.02, metal]], { sides: 6, stuff: SKIN.BRASS });
    K.turn([x, y, z], 'y', [[0.024, 0], [0.022, 0.17, 0xf4efe0, SKIN.BONE], [0, 0.18, 0xfff8e6, SKIN.BONE]], { sides: 5 });
    flame(G, [x, y + 0.18, z], 0.09, 0.028, [0xffb347, 0xfff0b0], { tongues: 1 });
  };
  cup(0, h * 0.82, 0);
  for (let k = 0; k < arms; k++) {
    const a = (k / arms) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    K.line([[c * 0.02, h * 0.45, s * 0.02], [c * 0.15, h * 0.42, s * 0.15], [c * 0.24, h * 0.56, s * 0.24], [c * 0.24, h * 0.68, s * 0.24]], 0.018, metal, { sides: 4, stuff: SKIN.BRASS });
    cup(c * 0.24, h * 0.7, s * 0.24);
  }
}

/** A long table laid for a feast, with its benches: `len` by 4.8 units, along x. */
export function buildTable(len = 12, cloth = 0xf0e6cc) {
  const [K, G, W] = trio(130 + Math.round(len));
  const [L, D, H] = [len - 0.3, 2.1, 1.04];
  const n = Math.max(1, Math.round(len / 5.4));
  // Trestles, a beam between them, the boards.
  for (let k = 0; k <= n; k++) {
    const x = -L / 2 + 0.7 + ((L - 1.4) * k) / n;
    for (const s of [-1, 1]) K.bar([x, 0, s * 0.82], [x, H - 0.1, s * 0.42], 0.16, 0.14, shade(OAK_DARK, 1.1), { up: [1, 0, 0], stuff: SKIN.WOOD });
    K.bar([x, 0.08, -0.95], [x, 0.08, 0.95], 0.2, 0.14, shade(OAK_DARK, 1.2), { stuff: SKIN.WOOD });
    K.bar([x, H - 0.13, -0.95], [x, H - 0.13, 0.95], 0.18, 0.14, shade(OAK_DARK, 1.2), { stuff: SKIN.WOOD });
  }
  K.bar([-L / 2 + 0.7, 0.42, 0], [L / 2 - 0.7, 0.42, 0], 0.1, 0.18, shade(OAK_DARK, 1.15), { up: UP, stuff: SKIN.WOOD });
  K.boards([-len / 2, H, D / 2], [len, 0, 0], [0, 0, -D], 6, 0.08, (k) => shade(OAK, 0.94 + ((k * 3) % 4) * 0.05), { ragged: 0.02 });
  // The cloth, turned down over the edge in folds, with a woven border.
  const linen = cloth === 0x8a6a4a ? null : cloth;
  if (linen != null) {
    const nu = Math.max(8, Math.round(len * 1.5));
    const trim = shade(linen, 0.72);
    const hw = len / 2 + 0.03;
    const Z = [-D / 2 - 0.05, -D / 2 - 0.02, 0, D / 2 + 0.02, D / 2 + 0.05];
    K.cloth(nu, 6, (i, j) => {
      const x = -hw + (hw * 2 * i) / nu;
      const fold = Math.sin(i * 2.3) * 0.022;
      if (j === 0 || j === 6) return [x, H - 0.4, (j ? 1 : -1) * (D / 2 + 0.05 + fold)];
      if (j === 1 || j === 5) return [x, H - 0.3, (j > 1 ? 1 : -1) * (D / 2 + 0.045 + fold * 0.7)];
      return [x, H + 0.012, Z[j - 1]];
    }, (i, j) => (j === 0 || j === 5 ? trim : linen), { out: UP });
    // Down the middle, a runner.
    K.next();
    K.of(SKIN.CLOTH, [1, 0, 0]);
    const run = linen === 0x6a2a2a ? 0xd8b45a : linen === 0x2a3a6a ? 0xc8a040 : 0x8a2f34;
    if (linen > 0xd00000) for (const [z0, z1, c] of [[-0.3, 0.3, run], [-0.36, -0.3, GOLD], [0.3, 0.36, GOLD]]) K.face([[-hw, H + 0.018, z1], [hw, H + 0.018, z1], [hw, H + 0.018, z0], [-hw, H + 0.018, z0]], UP, c, { rims: [0, 0, 0, 0] });
    K.of();
  }
  const top = H + 0.02;
  // Places: a plate, a cup, a spoon, for every other bench seat; dishes down the middle.
  const m = Math.max(3, Math.floor(len / 1.5));
  const war = cloth === 0x6a8a5a || cloth === 0x2a3a6a;
  if (!war) for (let k = 0; k < m; k++) for (const s of [-1, 1]) {
    const x = -len / 2 + ((k + 0.5) / m) * len;
    const q = hash3(k, s + 1, 130, 701);
    K.turn([x, top, s * 0.72], 'y', [[0.1, 0], [0.19, 0.025, SILVER], [0.13, 0.018, shade(SILVER, 0.86)], [0, 0.016, shade(SILVER, 0.9)]], { sides: 9, stuff: SKIN.IRON });
    const cup = q > 0.5 ? GOLD : 0x9aa0a8;
    K.turn([x + 0.29, top, s * 0.58], 'y', [[0.055, 0], [0.02, 0.03, cup], [0.022, 0.07, cup], [0.055, 0.1, cup], [0.06, 0.18, cup], [0.045, 0.165, 0x5a1a24], [0, 0.16, 0x5a1a24]], { sides: 7, stuff: SKIN.BRASS });
    if (q < 0.55) K.orb([x, top + 0.05, s * 0.72], [0.1, 0.055, 0.075], [0xc89a5a, 0x9a5a32, 0xd4a868][k % 3], { rows: 4, sides: 7, stuff: SKIN.EARTH });
  }
  const dishes = war ? [] : Array.from({ length: Math.max(1, Math.floor(len / 2.4)) }, (_, k) => k);
  dishes.forEach((k) => {
    const x = -len / 2 + ((k + 0.5) / dishes.length) * len;
    if (k % 3 === 1 || dishes.length === 1) both(K, G, [x, top, 0], 0.4, () => candelabra(K, G, 0.95));
    else if (k % 3 === 0) K.in([x, top, 0], 0.3 + k, () => {
      // A roast on a platter with roots about it.
      K.turn([0, 0, 0], 'y', [[0.3, 0], [0.42, 0.04, SILVER], [0.32, 0.03, shade(SILVER, 0.86)], [0, 0.03, shade(SILVER, 0.86)]], { sides: 12, squash: 0.66, stuff: SKIN.IRON });
      K.orb([0, 0.13, 0], [0.22, 0.13, 0.15], 0x9a5226, { rows: 5, sides: 9, stuff: SKIN.LEATHER });
      for (const s of [-1, 1]) {
        K.line([[0.1, 0.12, s * 0.1], [0.24, 0.17, s * 0.13], [0.31, 0.22, s * 0.09]], (t) => 0.055 - t * 0.035, 0x8a4620, { sides: 5, stuff: SKIN.LEATHER });
        K.orb([0.33, 0.24, s * 0.085], 0.022, 0xf0e6cc, { rows: 3, sides: 5, stuff: SKIN.BONE });
      }
      for (let q = 0; q < 8; q++) K.orb([Math.cos(q * 0.8) * 0.3, 0.06, Math.sin(q * 0.8) * 0.19], 0.036, [0xd8742c, 0x6a9a3a, 0xe0c060][q % 3], { rows: 3, sides: 5, stuff: SKIN.LEAF });
    });
    else K.in([x, top, 0], k, () => {
      // Fruit in a footed bowl.
      K.turn([0, 0, 0], 'y', [[0.12, 0], [0.04, 0.04, GOLD], [0.05, 0.1, GOLD], [0.24, 0.17, GOLD], [0.29, 0.24, GOLD], [0.22, 0.2, shade(GOLD, 0.75)], [0, 0.18, shade(GOLD, 0.75)]], { sides: 10, stuff: SKIN.BRASS });
      for (let q = 0; q < 9; q++) K.orb([Math.cos(q * 2.4) * 0.13 * (q > 5 ? 0.4 : 1.15), 0.25 + (q > 5 ? 0.09 : 0), Math.sin(q * 2.4) * 0.13 * (q > 5 ? 0.4 : 1.15)], 0.068, [0xc23a2c, 0xe0a02c, 0x7aa83a, 0x6a3a7a][q % 4], { rows: 3, sides: 6, stuff: SKIN.LEAF });
    });
  });
  if (war) {
    // A chart pinned open, its lands inked, with markers, a lamp, books and a rolled sheet.
    const w = len * 0.56;
    K.next();
    K.of(SKIN.PLASTER);
    K.face([[-w / 2, top + 0.012, 0.75], [w / 2, top + 0.012, 0.75], [w / 2, top + 0.012, -0.75], [-w / 2, top + 0.012, -0.75]], UP, 0xe2d2a4, { rims: [1, 1, 1, 1] });
    for (let q = 0; q < Math.round(w * 1.4); q++) {
      const [x, z, r] = [(hash3(q, 1, 9, 702) - 0.5) * w * 0.84, (hash3(q, 2, 9, 702) - 0.5) * 1.05, 0.14 + hash3(q, 3, 9, 702) * 0.2];
      const N = 7;
      K.face(Array.from({ length: N }, (_, j) => {
        const rr = r * (0.7 + hash3(q, j, 11, 702) * 0.5);
        return [x + Math.cos((-j / N) * TAU) * rr * 1.3, top + 0.016 + q * 0.0002, z + Math.sin((-j / N) * TAU) * rr * 0.8];
      }), UP, [0x8fa468, 0xb89a62, 0x7f9a6a, 0xc0ac74][q % 4], { rims: Array(N).fill(0) });
    }
    K.of();
    for (let q = 0; q < Math.round(w * 1.6); q++) {
      const [x, z] = [(hash3(q, 5, 9, 702) - 0.5) * w * 0.86, (hash3(q, 6, 9, 702) - 0.5) * 1.1];
      const c = [0xb02a2a, 0x2a5aa8, GOLD][q % 3];
      K.turn([x, top + 0.016, z], 'y', [[0.055, 0], [0.045, 0.03, c], [0.02, 0.05, c], [0.02, 0.13, c], [0.036, 0.15, c], [0, 0.19, c]], { sides: 6, stuff: SKIN.WOOD });
    }
    both(K, G, [-w / 2 - 0.55, top, -0.35], 0.4, () => candelabra(K, G, 0.95, GOLD));
    both(K, G, [w / 2 + 0.55, top, 0.35], 0.9, () => candelabra(K, G, 0.95, GOLD));
    for (let q = 0; q < 3; q++) K.in([w / 2 + 0.6, top + q * 0.075, -0.5], 0.3 + q * 0.5, () => book(K, { w: 0.34, h: 0.46, t: 0.072, cover: [0x7a2e34, 0x2a4a7a, 0x3a6a42][q] }));
    K.rod([-w / 2 - 0.9, top + 0.06, 0.5], [-w / 2 - 0.25, top + 0.06, 0.7], 0.055, 0xe2d2a4, { sides: 8, stuff: SKIN.PLASTER });
  }
  // The benches.
  for (const s of [-1, 1]) {
    K.boards([-len / 2, 0.56, s * 1.95 + 0.27], [len, 0, 0], [0, 0, -0.54], 2, 0.07, (k) => shade(0x7a5230, 0.95 + k * 0.1), { ragged: 0.02 });
    const legs = Math.max(2, Math.round(len / 3));
    for (let k = 0; k < legs; k++) {
      const x = -len / 2 + 0.4 + ((len - 0.8) * k) / (legs - 1);
      K.hexa([[x - 0.05, 0, s * 1.95 - 0.26], [x + 0.05, 0, s * 1.95 - 0.26], [x + 0.05, 0, s * 1.95 + 0.26], [x - 0.05, 0, s * 1.95 + 0.26], [x - 0.05, 0.5, s * 1.95 - 0.17], [x + 0.05, 0.5, s * 1.95 - 0.17], [x + 0.05, 0.5, s * 1.95 + 0.17], [x - 0.05, 0.5, s * 1.95 + 0.17]], shade(OAK_DARK, 1.2), { skip: 'nf' });
    }
    K.bar([-len / 2 + 0.4, 0.4, s * 1.95], [len / 2 - 0.4, 0.4, s * 1.95], 0.05, 0.12, shade(OAK_DARK, 1.1), { up: UP, stuff: SKIN.WOOD });
  }
  return pieces(K, G, W);
}

/** The throne on its dais, facing -z: 11 wide, 8.8 tall, between two gilt standards. */
export function buildThrone() {
  const [K, G, W] = trio(126);
  const stone = 0xd8d2c4;
  // Three steps of pale stone, the king's carpet over them.
  const steps = [[5.6, 4, 0, 0.42], [4.9, 3.3, 0.42, 0.84], [4.2, 2.7, 0.84, 1.26]];
  for (const [i, [x, z, y0, y1]] of steps.entries()) {
    const n = 7 - i;
    for (let k = 0; k < n; k++) K.box(-x + ((x * 2) * k) / n + 0.006, y0, -z, -x + ((x * 2) * (k + 1)) / n - 0.006, y1, z, shade(stone, 0.93 + ((k + i) % 3) * 0.04), { stuff: SKIN.STONE, skip: 'n' });
  }
  const red = 0x8a2430;
  const R = 1.5;
  const path = [[0.02, -4.02], [0.44, -4.02], [0.44, -3.32], [0.86, -3.32], [0.86, -2.72], [1.28, -2.72], [1.28, 1.6]];
  for (const [x0, x1, c] of [[-R, R, red], [-R - 0.16, -R, GOLD], [R, R + 0.16, GOLD]]) for (let k = 1; k < path.length; k++) {
    const [a, b] = [path[k - 1], path[k]];
    K.next();
    K.of(SKIN.CLOTH).face([[x1, a[0], a[1]], [x0, a[0], a[1]], [x0, b[0], b[1]], [x1, b[0], b[1]]], [0, b[1] - a[1], -(b[0] - a[0])], shade(c, k % 2 ? 0.92 : 1), { rims: [0, 0, 0, 0] });
  }
  K.of();
  // The seat: gilt wood, a cushion of blue velvet, lions at the arms, a back carved to a crown.
  const wood = 0x5a3822;
  const blue = 0x24528a;
  K.in([0, 1.27, 0.5], Math.PI, () => {
    K.box(-1.5, 0, -1.1, 1.5, 0.22, 1.1, shade(wood, 1.1), { stuff: SKIN.WOOD });
    K.box(-1.4, 0.22, -1, 1.4, 0.86, 1, wood, { stuff: SKIN.WOOD, skip: 'n' });
    for (const [y, h] of [[0.2, 0.06], [0.8, 0.08]]) K.box(-1.46, y, -1.04, 1.46, y + h, 1.06, GOLD, { stuff: SKIN.BRASS });
    for (const x of [-0.7, 0, 0.7]) K.in([x, 0.53, 1.005], 0, () => K.turn([0, 0, 0], 'z', [[0.2, 0], [0.17, 0.05, GOLD], [0.1, 0.03, shade(blue, 1.1), SKIN.ICE], [0, 0.07, shade(blue, 1.3), SKIN.ICE]], { sides: 8, stuff: SKIN.BRASS }));
    K.hexa([[-1.12, 0.88, -0.75], [1.12, 0.88, -0.75], [1.12, 0.88, 0.95], [-1.12, 0.88, 0.95], [-1.02, 1.14, -0.7], [1.02, 1.14, -0.7], [1, 1.12, 0.84], [-1, 1.12, 0.84]], blue, {});
    for (const x of [-1.1, 1.1]) for (const z of [0.93]) K.orb([x, 0.92, z], 0.085, GOLD, { rows: 4, sides: 7, stuff: SKIN.ROPE });
    for (const s of [-1, 1]) {
      const x = s * 1.32;
      K.box(x - 0.13, 0.86, 0.68, x + 0.13, 1.75, 0.94, wood, { stuff: SKIN.WOOD });
      K.bar([x, 1.8, -0.9], [x, 1.8, 0.98], 0.3, 0.16, shade(wood, 1.15), { up: UP, stuff: SKIN.WOOD });
      K.box(x - 0.11, 1.885, -0.7, x + 0.11, 1.95, 0.62, blue, { stuff: SKIN.CLOTH });
      // The lion's head: mane, brow, muzzle.
      K.orb([x, 1.82, 1.0], [0.24, 0.25, 0.15], shade(GOLD, 0.86), { rows: 5, sides: 9, stuff: SKIN.BRASS });
      K.orb([x, 1.83, 1.1], [0.15, 0.16, 0.13], GOLD, { rows: 5, sides: 8, stuff: SKIN.BRASS });
      K.box(x - 0.07, 1.72, 1.14, x + 0.07, 1.82, 1.27, shade(GOLD, 1.05), { stuff: SKIN.BRASS });
      for (const q of [-1, 1]) {
        K.orb([x + q * 0.07, 1.89, 1.2], 0.02, 0x2a1a10, { rows: 3, sides: 5, stuff: SKIN.DARK });
        K.orb([x + q * 0.15, 1.99, 1.04], 0.05, GOLD, { rows: 3, sides: 6, stuff: SKIN.BRASS });
      }
      K.turn([x, 0.86, 0.81], 'y', [[0.17, 0], [0.17, 0.08, GOLD], [0.14, 0.1, GOLD]], { sides: 4, spin: 0.125, stuff: SKIN.BRASS, smooth: false });
      // The back's posts, turned and gilt.
      K.turn([s * 1.36, 0.86, -0.86], 'y', [[0.17, 0], [0.17, 0.3, GOLD], [0.12, 0.42, wood, SKIN.WOOD], [0.12, 2.5, wood, SKIN.WOOD], [0.18, 2.62, GOLD], [0.12, 2.78, GOLD], [0.12, 4.0, wood, SKIN.WOOD], [0.2, 4.12, GOLD], [0.2, 4.24, GOLD], [0.08, 4.36, GOLD], [0.16, 4.55, GOLD], [0.1, 4.75, GOLD], [0, 5.05, GOLD]], { sides: 9, stuff: SKIN.BRASS });
    }
    // The back: a frame, quilted velvet, a pointed head with the crown over it.
    const back = [[-1.28, 0.9], [1.28, 0.9], [1.28, 4.5], [0.8, 5.25], [0, 5.7], [-0.8, 5.25], [-1.28, 4.5]];
    K.next();
    K.of(SKIN.WOOD, UP);
    K.face(back.map(([x, y]) => [x, y, -1.02]), [0, 0, -1], shade(wood, 0.8));
    K.face(back.map(([x, y]) => [x, y, -0.86]), [0, 0, 1], shade(wood, 1.05));
    back.forEach((p, k) => {
      const q = back[(k + 1) % back.length];
      K.of(SKIN.BRASS).face([[p[0], p[1], -1.02], [p[0], p[1], -0.78], [q[0], q[1], -0.78], [q[0], q[1], -1.02]], [q[1] - p[1], -(q[0] - p[0]), 0], GOLD, { rims: [1, 0, 1, 0] });
      if (k) K.bar([p[0] * 0.94, p[1] - 0.03, -0.8], [q[0] * 0.94, q[1] - 0.03, -0.8], 0.12, 0.13, GOLD, { up: [0, 0, 1], stuff: SKIN.BRASS });
    });
    for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) {
      const [w, h] = [0.52, 0.58];
      const [x, y] = [(i - 1.5) * w, 1.4 + j * h + 0.1];
      const c = [x, y, -0.7];
      const Q = [[x - w / 2, y - h / 2, -0.8], [x + w / 2, y - h / 2, -0.8], [x + w / 2, y + h / 2, -0.8], [x - w / 2, y + h / 2, -0.8]];
      K.next();
      K.of(SKIN.CLOTH);
      Q.forEach((p, k) => K.face([p, Q[(k + 1) % 4], c], [(p[0] + Q[(k + 1) % 4][0]) / 2 - x, (p[1] + Q[(k + 1) % 4][1]) / 2 - y, 0.6], shade(blue, 0.94 + (k % 2) * 0.1), { rims: [0, 0, 0] }));
      if (i < 3 && j < 5) K.orb([x + w / 2, y + h / 2, -0.78], 0.035, GOLD, { rows: 3, sides: 6, stuff: SKIN.BRASS });
    }
    K.of();
    K.in([0, 5.25, -0.76], 0, () => crownOn(K, () => 0.05, 0, 1.25));
    K.orb([0, 4.98, -0.7], 0.1, 0xb02a3a, { rows: 5, sides: 8, stuff: SKIN.ICE });
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) K.bar([0, 5.72, -0.9], [s * (0.35 + k * 0.28), 7.15 - k * 0.38, -0.9], 0.09, 0.05, shade(GOLD, 0.94 + (k % 2) * 0.1), { up: [0, 0, 1], to: [0.3, 1], stuff: SKIN.BRASS });
    K.bar([0, 5.65, -0.9], [0, 7.5, -0.9], 0.12, 0.06, GOLD, { up: [0, 0, 1], to: [0.3, 1], stuff: SKIN.BRASS });
    K.turn([0, 5.85, -0.86], 'z', [[0.34, 0], [0.3, 0.09, GOLD], [0.16, 0.07, 0x1f3a5f, SKIN.CLOTH], [0, 0.12, 0xf6e6ae]], { sides: 12, stuff: SKIN.BRASS });
  });
  // The standards at the corners of the dais, each with its pennon.
  for (const s of [-1, 1]) {
    K.turn([s * 4.9, 0, -3.25], 'y', [[0.42, 0.3], [0.42, 0.62, TRIM, SKIN.STONE], [0.3, 0.7, TRIM, SKIN.STONE], [0.3, 1.1, stone, SKIN.STONE], [0.36, 1.18, TRIM, SKIN.STONE], [0.1, 1.24, TRIM, SKIN.STONE], [0.1, 7.2, 0xcdc8bb, SKIN.MARBLE], [0.24, 7.3, GOLD], [0.24, 7.42, GOLD], [0.1, 7.5, GOLD], [0.26, 7.75, GOLD], [0.24, 7.95, GOLD], [0.08, 8.15, GOLD], [0.05, 8.6, GOLD], [0, 8.8, GOLD]], { sides: 10, stuff: SKIN.BRASS });
    K.rod([s * 4.9 - 0.62, 6.9, -3.38], [s * 4.9 + 0.62, 6.9, -3.38], 0.04, GOLD, { sides: 6, stuff: SKIN.BRASS });
    K.in([s * 4.9, 6.86, -3.42], Math.PI, () => hung(K, 1.1, 3.9, 0x8a2430, { nu: 8, nv: 14, seed: s + 3, wave: 0.03 }));
  }
  return pieces(K, G, W);
}

/** A bookcase to stand on a wall: 6 wide, 7 tall, its shelves toward +z. */
export function buildShelf(w = 6) {
  const [K, G, W] = trio(127);
  const [h, z0, z1] = [7.2, -0.8, 0.5];
  const wood = 0x5e3d24;
  const tones = [0x8a2a2a, 0x2a4a8a, 0x2a6a3a, 0xa8803a, 0x5a2a6a, 0xb8ac8a, 0x7a4a2a, 0x36555f];
  K.boards([w / 2 - 0.1, 0.2, z0 + 0.06], [-w + 0.2, 0, 0], [0, h - 0.5, 0], 6, 0.05, (k) => shade(wood, 0.72 + (k % 2) * 0.06), { skip: 'nf' });
  const bays = Math.max(1, Math.round(w / 2));
  const bw = (w - 0.24) / bays;
  for (let b = 0; b <= bays; b++) {
    const x = -w / 2 + 0.12 + b * bw;
    K.box(x - 0.09, 0, z0, x + 0.09, h - 0.42, z1 + 0.08, shade(wood, 1.05), { stuff: SKIN.WOOD, grain: UP });
    K.turn([x, 0.32, z1 + 0.1], 'y', [[0.09, 0], [0.1, 0.12, shade(wood, 1.2)], [0.055, 0.2, shade(wood, 1.15)], [0.065, h - 1.35, shade(wood, 1.15)], [0.1, h - 1.24, shade(wood, 1.2)], [0.1, h - 1.08, shade(wood, 1.2)]], { sides: 7, stuff: SKIN.WOOD });
  }
  K.box(-w / 2, 0, z0, w / 2, 0.32, z1 + 0.24, shade(wood, 1.1), { stuff: SKIN.WOOD });
  K.box(-w / 2, h - 0.74, z0, w / 2, h - 0.42, z1 + 0.18, shade(wood, 1.08), { stuff: SKIN.WOOD });
  K.box(-w / 2, h - 0.42, z0, w / 2, h - 0.3, z1 + 0.3, shade(wood, 1.2), { stuff: SKIN.WOOD });
  // The head: a low pediment with the kingdom's device, a ball at each end.
  K.hexa([[-w * 0.3, h - 0.3, z0 + 0.4], [w * 0.3, h - 0.3, z0 + 0.4], [w * 0.3, h - 0.3, z1 + 0.16], [-w * 0.3, h - 0.3, z1 + 0.16], [-w * 0.06, h, z0 + 0.4], [w * 0.06, h, z0 + 0.4], [w * 0.06, h, z1 + 0.16], [-w * 0.06, h, z1 + 0.16]], shade(wood, 1.12), { skip: 'n' });
  K.in([0, h - 0.58, z1 + 0.2], 0, () => DEVICE.book(K, 0.4));
  for (const s of [-1, 1]) K.turn([s * (w / 2 - 0.2), h - 0.3, z1 + 0.05], 'y', [[0.1, 0], [0.04, 0.05, GOLD], [0.11, 0.15, GOLD], [0, 0.28, GOLD]], { sides: 8, stuff: SKIN.BRASS });
  const rows = 6;
  const y = (r) => 0.32 + (r * (h - 1.06)) / rows;
  for (let r = 0; r < rows; r++) {
    if (r) K.box(-w / 2 + 0.1, y(r) - 0.07, z0 + 0.06, w / 2 - 0.1, y(r), z1, shade(wood, 1.12), { stuff: SKIN.WOOD });
    const high = (h - 1.06) / rows - 0.07;
    for (let b = 0; b < bays; b++) {
      let x = -w / 2 + 0.23 + b * bw;
      const end = x + bw - 0.22;
      const odd = hash3(r, b, 127, 703);
      const stop = odd > 0.62 ? end - 0.42 : end;
      let k = 0;
      while (x < stop - 0.09) {
        const q = hash3(k, r * 9 + b, 127, 704);
        const t = Math.min(stop - x, 0.09 + q * 0.12);
        const hh = high * (0.66 + hash3(k, r * 9 + b, 128, 704) * 0.26);
        const deep = z1 - 0.12 - hash3(k, r, 129, 704) * 0.1;
        const c = tones[Math.floor(hash3(k, r * 5 + b, 130, 704) * tones.length)];
        const tilt = x + t > stop - 0.16 && odd > 0.62 ? 0.07 : 0;
        K.hexa([[x, y(r), z0 + 0.4], [x + t, y(r), z0 + 0.4], [x + t, y(r), deep], [x, y(r), deep], [x + tilt, y(r) + hh, z0 + 0.4], [x + t + tilt, y(r) + hh, z0 + 0.4], [x + t + tilt, y(r) + hh, deep], [x + tilt, y(r) + hh, deep]], c, { skip: 'na' });
        if (t > 0.11) for (const f of [0.2, 0.78]) {
          K.next();
          K.of(SKIN.BRASS).face([[x + tilt * f, y(r) + hh * f, deep + 0.004], [x + t + tilt * f, y(r) + hh * f, deep + 0.004], [x + t + tilt * f, y(r) + hh * f + 0.03, deep + 0.004], [x + tilt * f, y(r) + hh * f + 0.03, deep + 0.004]], [0, 0, 1], shade(GOLD, 0.9), { rims: [0, 0, 0, 0] });
          K.of();
        }
        x += t + 0.006;
        k++;
      }
      if (odd > 0.62) K.in([end - 0.2, y(r), 0.12], odd * 9, () => {
        if (odd > 0.86) pot(K, { h: 0.42, r: 0.15, clay: 0x3f6a7a, form: 1 });
        else if (odd > 0.74) for (let q = 0; q < 3; q++) K.in([0, q * 0.085, 0], q * 0.5, () => book(K, { w: 0.24, h: 0.34, t: 0.08, cover: tones[(q + r) % 8] }));
        else K.orb([0, 0.19, 0], 0.17, 0x4a7a9a, { rows: 6, sides: 10, stuff: SKIN.PLASTER });
      });
    }
  }
  return pieces(K, G, W);
}

/** A bed for a royal chamber: 4 by 6 units, its carved head at +z, a quilt in the given colour. */
export function buildBed(quilt = 0x2a6aa8) {
  const [K, G, W] = trio(128);
  const wood = 0x5e3d24;
  for (const [z, h] of [[2.86, 2.9], [-2.82, 1.5]]) for (const s of [-1, 1]) K.turn([s * 1.84, 0, z], 'y', [[0.13, 0], [0.15, 0.1, wood], [0.09, 0.18, wood], [0.15, 0.32, wood], [0.15, 0.95, wood], [0.08, 1.05, shade(wood, 1.15)], [0.11, h - 0.36, shade(wood, 1.15)], [0.15, h - 0.3, GOLD, SKIN.BRASS], [0.08, h - 0.22, GOLD, SKIN.BRASS], [0.13, h - 0.08, GOLD, SKIN.BRASS], [0, h + 0.08, GOLD, SKIN.BRASS]], { sides: 9, stuff: SKIN.WOOD });
  for (const s of [-1, 1]) {
    K.box(s * 1.72, 0.42, -2.75, s * 1.92, 0.86, 2.8, shade(wood, 1.05), { stuff: SKIN.WOOD });
    K.box(s * 1.9, 0.5, -2.6, s * 1.95, 0.56, 2.65, GOLD, { stuff: SKIN.BRASS });
  }
  // The foot board, and the head in panels under a carved crest.
  K.box(-1.75, 0.42, -2.9, 1.75, 1.18, -2.76, shade(wood, 1.05), { stuff: SKIN.WOOD });
  K.box(-1.8, 1.16, -2.94, 1.8, 1.26, -2.72, shade(wood, 1.25), { stuff: SKIN.WOOD });
  for (const x of [-1.15, 0, 1.15]) K.box(x - 0.48, 0.55, -2.93, x + 0.48, 1.05, -2.89, shade(wood, 1.25), { stuff: SKIN.WOOD });
  const head = [[-1.76, 0.42], [1.76, 0.42], [1.76, 2.25], [1.3, 2.7], [0.7, 2.86], [0.42, 3.3], [0, 3.46], [-0.42, 3.3], [-0.7, 2.86], [-1.3, 2.7], [-1.76, 2.25]];
  const strips = [[0, 1, 2, 10], [10, 2, 3, 9], [9, 3, 4, 8], [8, 4, 5, 7], [7, 5, 6]];
  K.next();
  K.of(SKIN.WOOD, UP);
  for (const [z, d] of [[2.78, -1], [2.94, 1]]) for (const q of strips) K.face(q.map((k) => [head[k][0], head[k][1], z]), [0, 0, d], shade(wood, 1.02), { rims: q.map(() => 0) });
  head.forEach((p, k) => {
    const q = head[(k + 1) % head.length];
    if (k) K.bar([p[0], p[1], 2.86], [q[0], q[1], 2.86], 0.24, 0.1, k > 1 && k < 10 ? GOLD : shade(wood, 1.2), { up: [0, 0, 1], stuff: k > 1 && k < 10 ? SKIN.BRASS : SKIN.WOOD });
  });
  for (const x of [-1.15, 0, 1.15]) {
    K.box(x - 0.46, 1.4, 2.73, x + 0.46, 2.3, 2.79, shade(quilt, 0.85), { stuff: SKIN.CLOTH });
    for (const s of [-1, 1]) {
      K.box(x + s * 0.5 - 0.04, 1.34, 2.71, x + s * 0.5 + 0.04, 2.36, 2.79, GOLD, { stuff: SKIN.BRASS });
      K.box(x - 0.46, s > 0 ? 2.3 : 1.33, 2.71, x + 0.46, s > 0 ? 2.37 : 1.4, 2.79, GOLD, { stuff: SKIN.BRASS });
    }
  }
  K.in([0, 2.98, 2.74], Math.PI, () => crownOn(K, () => 0.03, 0, 0.5));
  // Mattress, sheet turned down, quilt in diamonds falling over both sides, two pillows and a bolster.
  K.box(-1.7, 0.66, -2.7, 1.7, 1, 2.72, 0xece2cc, { stuff: SKIN.CLOTH });
  const [nu, nv] = [12, 11];
  const X = (i) => {
    const t = (i / nu) * 2 - 1;
    const a = Math.abs(t);
    return a > 0.8 ? [Math.sign(t) * (1.9 + (a - 0.8) * 0.35), 1.12 - (a - 0.8) * 3.1] : [t * 2.35, 1.12 + Math.cos(t * 1.6) * 0.12];
  };
  K.cloth(nu, nv, (i, j) => {
    const [x, y] = X(i);
    const z = -2.68 + (j / nv) * 3.9;
    return [x + (Math.abs(x) > 1.8 ? Math.sin(j * 2.1) * 0.03 : 0), y + (Math.abs(x) < 1.7 && i % 2 === j % 2 ? 0.035 : 0), z];
  }, (i, j) => (j === nv - 1 || i === 0 || i === nu - 1 || j === 0 ? GOLD : (i + j) % 2 ? quilt : shade(quilt, 1.14)), { out: UP, seams: true });
  K.cloth(nu, 1, (i, j) => {
    const [x, y] = X(i);
    return [x * 1.004, y + 0.03, 1.12 + j * 0.44];
  }, 0xf6f0e2, { out: UP });
  for (const s of [-1, 1]) {
    K.orb([s * 0.82, 1.28, 2.05], [0.74, 0.2, 0.46], 0xf4ecda, { rows: 6, sides: 12, stuff: SKIN.CLOTH });
    K.in([s * 0.7, 1.52, 1.78], { pitch: 0.75 }, () => K.orb([0, 0, 0], [0.46, 0.13, 0.36], shade(quilt, 1.1), { rows: 5, sides: 8, stuff: SKIN.CLOTH }));
  }
  K.rod([-1.6, 1.24, 2.5], [1.6, 1.24, 2.5], 0.24, 0xe8dcc4, { sides: 9, stuff: SKIN.CLOTH });
  return pieces(K, G, W);
}

/** A great hearth to stand on a wall: 6.8 wide, 8 tall, its mouth open toward +z over the game's own fire. */
export function buildHearth() {
  const [K, G, W] = trio(129);
  const [w, h] = [3.4, 8];
  const front = 0.5;
  const [mw, mh] = [1.6, 3.2];
  // The hearthstone, the jambs and the breast.
  for (let k = 0; k < 5; k++) K.box(-w + (k * w * 2) / 5 + 0.006, 0, -1.2, -w + ((k + 1) * w * 2) / 5 - 0.006, 0.2, 1.2, shade(TRIM, 0.86 + (k % 2) * 0.06), { stuff: SKIN.STONE });
  const f = new Wall([-w + 0.3, 0, front], [1, 0, 0], w * 2 - 0.6);
  const m = f.len / 2;
  f.hole(m - mw, 0, m + mw, mh);
  ashlar(K, f, 0.2, 5.3, { row: 0.5, long: 1, seed: 4 });
  for (const s of [-1, 1]) {
    const side = s > 0 ? new Wall([w - 0.3, 0, front], [0, 0, -1], front + 1.2) : new Wall([-w + 0.3, 0, -1.2], [0, 0, 1], front + 1.2);
    ashlar(K, side, 0.2, 5.3, { row: 0.5, long: 0.9, seed: 6 + s });
    // Sooted cheeks within, and carved piers with lamps' brackets without.
    const cheek = s > 0 ? new Wall([mw, 0, -1], [0, 0, 1], front + 1) : new Wall([-mw, 0, front], [0, 0, -1], front + 1);
    ashlar(K, cheek, 0.2, mh, { row: 0.42, long: 0.8, tones: [0x3a3430, 0x322c29, 0x433c36], mortar: 0x1e1a18, seed: 8 + s });
    const l = m + s * (mw + 0.62);
    block(K, f, l - 0.42, l + 0.42, 0.2, 0.62, 0, 0.42, TRIM, { slope: 0.05, skip: 'an' });
    block(K, f, l - 0.32, l + 0.32, 0.62, 3.1, 0, 0.28, STONE[2], { skip: 'anf' });
    block(K, f, l - 0.2, l + 0.2, 0.85, 2.85, 0.28, 0.33, shade(TRIM, 1.04), { skip: 'a' });
    block(K, f, l - 0.42, l + 0.42, 3.1, 3.4, 0, 0.42, TRIM, { skip: 'a' });
    // A scrolled bracket under the mantel.
    const Q = [[0, 3.4], [0.46, 3.4], [0.62, 3.78], [0.62, 3.98], [0, 3.98]];
    K.next();
    K.of(SKIN.STONE);
    for (const e of [-1, 1]) K.face(Q.map(([d, y]) => f.at(l + e * 0.28, y, d)), [e, 0, 0], shade(TRIM, 0.97));
    for (const [a, b] of [[1, 2], [2, 3]]) K.face([f.at(l - 0.28, Q[a][1], Q[a][0]), f.at(l + 0.28, Q[a][1], Q[a][0]), f.at(l + 0.28, Q[b][1], Q[b][0]), f.at(l - 0.28, Q[b][1], Q[b][0])], [0, a === 1 ? -0.4 : 0, 1], shade(TRIM, 1.02));
    K.of();
  }
  const rear = new Wall([-mw, 0, -1], [1, 0, 0], mw * 2);
  ashlar(K, rear, 0.2, mh, { row: 0.42, long: 0.9, tones: [0x2c2724, 0x26211f, 0x352e2a], mortar: 0x171412, seed: 12 });
  // The iron fireback.
  onWall(K, rear, mw, 0.9, 0.06, () => {
    K.box(-0.8, -0.68, -0.02, 0.8, 0.6, 0.05, 0x25272c, { stuff: SKIN.IRON });
    K.in([0, 0.1, 0.06], 0, () => crownOn(K, () => 0.02, 0, 0.8, 0x3a3d44));
  });
  K.next();
  K.of(SKIN.STONE).face([[-mw, mh, front], [mw, mh, front], [mw, mh, -1], [-mw, mh, -1]], [0, -1, 0], 0x2a2422);
  K.of();
  // A flat arch of wedge stones over the mouth, its key carved.
  const n = 9;
  for (let k = 0; k < n; k++) {
    const x = (t) => -mw - 0.12 + ((mw * 2 + 0.24) * t) / n;
    const spread = (t) => x(t) * 1.13;
    const key = k === (n - 1) / 2;
    const o = key ? 0.2 : 0.1;
    const [y0, y1] = [mh - (key ? 0.1 : 0), mh + (key ? 0.78 : 0.66)];
    K.next();
    K.of(SKIN.STONE);
    K.hexa([f.at(m + x(k) + 0.01, y0, 0.02), f.at(m + x(k + 1) - 0.01, y0, 0.02), f.at(m + x(k + 1) - 0.01, y0, o), f.at(m + x(k) + 0.01, y0, o), f.at(m + spread(k) + 0.01, y1, 0.02), f.at(m + spread(k + 1) - 0.01, y1, 0.02), f.at(m + spread(k + 1) - 0.01, y1, o), f.at(m + spread(k) + 0.01, y1, o)], shade(TRIM, 0.94 + (k % 2) * 0.07), { skip: 'a' });
  }
  K.of();
  // The mantel: a beam of oak, with what is kept on it.
  K.box(-w, 3.98, -1.2, w, 4.32, 1.2, 0x5e3d24, { stuff: SKIN.WOOD, grain: [1, 0, 0] });
  K.box(-w + 0.08, 4.32, -1.2, w - 0.08, 4.4, 1.12, 0x7a5432, { stuff: SKIN.WOOD, grain: [1, 0, 0] });
  for (const s of [-1, 1]) both(K, G, [s * 2.6, 4.4, 0.78], 0.4 * s, () => candelabra(K, G, 0.85, GOLD, 3));
  K.in([-1.4, 4.4, 0.8], 0.3, () => pot(K, { h: 0.55, r: 0.2, clay: 0x3f6a7a, form: 2 }));
  K.in([1.35, 4.4, 0.78], 0.2, () => K.turn([0, 0, 0], 'y', [[0.14, 0], [0.04, 0.06, GOLD], [0.05, 0.18, GOLD], [0.16, 0.28, GOLD], [0.18, 0.5, GOLD], [0.14, 0.46, shade(GOLD, 0.6)], [0, 0.44, shade(GOLD, 0.6)]], { sides: 9, stuff: SKIN.BRASS }));
  // The hood above draws in to the flue, with the arms on its breast.
  const A = [[-w + 0.3, 5.3, front], [w - 0.3, 5.3, front], [w - 0.3, 5.3, -1.2], [-w + 0.3, 5.3, -1.2]];
  const B = [[-1.7, 7.5, -0.1], [1.7, 7.5, -0.1], [1.7, 7.5, -1.2], [-1.7, 7.5, -1.2]];
  for (const e of [0, 1, 3]) {
    const [a, b, c, d] = [A[e], A[(e + 1) % 4], B[(e + 1) % 4], B[e]];
    const L = (p, q, t) => [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * t);
    const rows = 5;
    const out = e === 0 ? [0, 0.3, 1] : [e === 1 ? 1 : -1, 0.5, 0];
    K.of(SKIN.STONE);
    for (let r = 0; r < rows; r++) {
      const cols = e ? 2 : 6 - (r >> 1);
      for (let k = 0; k < cols; k++) {
        const g = (q) => (q <= 0 ? 0 : q >= cols ? 1 : (q + (r % 2 ? 0.25 : -0.25)) / cols);
        const at = (u, v) => L(L(a, d, v), L(b, c, v), u);
        K.next();
        K.face([at(g(k), r / rows), at(g(k + 1), r / rows), at(g(k + 1), (r + 1) / rows), at(g(k), (r + 1) / rows)], out, STONE[(k * 3 + r) % 4], { rims: [-1, -1, -1, -1] });
      }
    }
  }
  K.box(-w + 0.2, 5.24, -1.2, w - 0.2, 5.44, front + 0.12, TRIM, { stuff: SKIN.STONE });
  K.box(-1.85, 7.48, -1.2, 1.85, 7.7, 0.06, TRIM, { stuff: SKIN.STONE });
  K.box(-1.98, 7.7, -1.2, 1.98, h, 0.2, shade(TRIM, 1.03), { stuff: SKIN.STONE });
  K.in([0, 6.3, 0.34], { pitch: -0.27 }, () => DEVICE.arms(K, 1.5, 0x1f3a5f));
  // Fire irons and split logs to either side.
  K.in([-2.75, 0.2, 0.98], 0, () => {
    K.turn([0, 0, 0], 'y', [[0.17, 0], [0.15, 0.04, IRON_DARK], [0.02, 0.07, IRON_DARK], [0.02, 1.2, IRON_DARK], [0.05, 1.26, GOLD], [0, 1.34, GOLD]], { sides: 7, stuff: SKIN.IRON });
    for (const [k, a] of [0.4, 2.4, 4.4].entries()) {
      const [c, s] = [Math.cos(a) * 0.11, Math.sin(a) * 0.11];
      K.rod([c, 0.12, s], [c, 1.05, s], 0.016, 0x3a3d44, { sides: 5, stuff: SKIN.IRON });
      if (k < 2) K.box(c - 0.07, 0.1, s - 0.012, c + 0.07, 0.3, s + 0.012, 0x3a3d44, { stuff: SKIN.IRON });
    }
  });
  for (let k = 0; k < 7; k++) {
    const row = k < 4 ? 0 : 1;
    const x = 2.35 + (k - row * 4) * 0.2 + row * 0.1;
    K.rod([x, 0.3 + row * 0.17, 0.72], [x, 0.3 + row * 0.17, 1.16], 0.092, [0x6b4a30, 0x5c3f28, 0x7a5636][k % 3], { sides: 7, stuff: SKIN.ROUGH });
    K.disc([x, 0.3 + row * 0.17, 1.163], [0, 0, 1], 0.086, 0xc8a06a, { sides: 7, stuff: SKIN.END });
  }
  return pieces(K, G, W);
}

/** A tall banner hanging on a wall: 3.6 wide, 7 long, crowned on both faces. */
export function buildBanner(color = 0x1f3a5f) {
  const [K, G, W] = trio(134);
  K.rod([-1.7, 7.72, 0], [1.7, 7.72, 0], 0.07, 0x5a4028, { sides: 8, stuff: SKIN.WOOD });
  for (const s of [-1, 1]) {
    K.turn([s * 1.68, 7.72, 0], [s, 0, 0], [[0.07, -0.05], [0.13, 0, GOLD], [0.07, 0.05, GOLD], [0, 0.12, GOLD]], { sides: 8, stuff: SKIN.BRASS });
    for (const x of [0.3, 0.8, 1.3]) K.box(s * x - 0.07, 7.56, -0.09, s * x + 0.07, 7.83, 0.09, shade(color, 0.85), { stuff: SKIN.CLOTH });
    K.line([[s * 1.56, 7.72, 0.02], [s * 1.57, 6.9, 0.05], [s * 1.54, 6.55, 0.05]], 0.028, GOLD, { sides: 5 });
    K.turn([s * 1.54, 6.18, 0.05], 'y', [[0.07, 0], [0.05, 0.26, GOLD, SKIN.ROPE], [0.07, 0.32, GOLD, SKIN.ROPE], [0, 0.4, GOLD, SKIN.ROPE]], { sides: 7 });
  }
  K.in([0, 7.62, 0], 0, () => hung(K, 3.1, 6.75, color, { seed: 3, wave: 0.05, nv: 18 }));
  return pieces(K, G, W);
}

/** Stairs: a broad flight that climbs toward -z between two walls, its foot at +z. 8 wide, 8 long. */
export function buildStairs() {
  const [K, G, W] = trio(135);
  const [w, z0, z1] = [3.2, 3.5, -4.6];
  const n = 12;
  const top = 5.4;
  const [rise, run] = [top / n, (z0 - z1) / n];
  for (let s = 0; s < n; s++) {
    const [y, z] = [s * rise, z0 - s * run];
    const cut = [-w, -w * (s % 2 ? 0.3 : 0.42), w * (s % 2 ? 0.44 : 0.28), w];
    for (let k = 0; k < 3; k++) K.box(cut[k] + 0.005, Math.max(0, y - 0.02), z - run - 0.03, cut[k + 1] - 0.005, y + rise, z + 0.04, shade(STONE[(s + k) % 4], 1.02), { stuff: SKIN.STONE, skip: 'an' });
    // The carpet, held by a rod in each angle.
    const c = 0x8a2430;
    for (const [x0, x1, t] of [[-1.35, 1.35, c], [-1.5, -1.35, GOLD], [1.35, 1.5, GOLD]]) {
      K.next();
      K.of(SKIN.CLOTH).face([[x0, y + 0.01, z + 0.055], [x1, y + 0.01, z + 0.055], [x1, y + rise + 0.015, z + 0.055], [x0, y + rise + 0.015, z + 0.055]], [0, 0, 1], shade(t, 0.9), { rims: [0, 0, 0, 0] });
      K.face([[x0, y + rise + 0.015, z + 0.055], [x1, y + rise + 0.015, z + 0.055], [x1, y + rise + 0.015, z - run], [x0, y + rise + 0.015, z - run]], UP, t, { rims: [0, 0, 0, 0] });
    }
    K.of();
    if (s) K.rod([-1.6, y + 0.04, z + 0.08], [1.6, y + 0.04, z + 0.08], 0.024, GOLD, { sides: 5, stuff: SKIN.BRASS });
  }
  // The walls to either side go up with the treads; turned posts and a rail stand on them.
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-3.8, -w] : [w, 3.8];
    const m = (a + b) / 2;
    const base = (z) => 0.5 + ((z0 - z) / (z0 - z1)) * top;
    const wall = s > 0 ? new Wall([b, 0, z0], [0, 0, -1], z0 - z1) : new Wall([a, 0, z1], [0, 0, 1], z0 - z1);
    const slope = (y) => Math.max(0, Math.min(1, (y - 0.5) / top)) * wall.len;
    ashlar(K, wall, 0, 0.5 + top, { row: 0.49, long: 1, seed: 7 + s, shape: s > 0 ? (y, side) => (side ? wall.len : slope(y)) : (y, side) => (side ? wall.len - slope(y) : 0) });
    K.next();
    K.of(SKIN.STONE).face([[a, 0, z1], [b, 0, z1], [b, base(z1), z1], [a, base(z1), z1]], [0, 0, -1], STONE[1]);
    K.face([[s * w, 0, z0], [s * w, base(z0), z0], [s * w, base(z1), z1], [s * w, 0, z1]], [-s, 0, 0], shade(STONE[3], 1.02));
    K.of();
    K.bar([m, base(z0) + 0.02, z0 + 0.04], [m, base(z1) + 0.02, z1], 0.74, 0.16, TRIM, { up: UP, stuff: SKIN.STONE });
    const posts = 10;
    for (let k = 1; k < posts; k++) {
      const z = z0 - ((z0 - z1) * k) / posts;
      K.turn([m, base(z) + 0.08, z], 'y', [[0.12, 0], [0.12, 0.1, TRIM], [0.06, 0.16, TRIM], [0.12, 0.42, STONE[2]], [0.06, 0.68, TRIM], [0.11, 0.8, TRIM]], { sides: 7, stuff: SKIN.STONE });
    }
    K.bar([m, base(z0) + 0.98, z0 - 0.1], [m, base(z1) + 0.98, z1 + 0.1], 0.26, 0.16, 0x6b4527, { up: UP, stuff: SKIN.WOOD });
    // A newel with a lamp at the foot, a plain one at the head.
    K.box(m - 0.3, 0, z0 - 0.3, m + 0.3, 1.65, z0 + 0.3, TRIM, { stuff: SKIN.STONE });
    K.box(m - 0.36, 1.65, z0 - 0.36, m + 0.36, 1.8, z0 + 0.3, shade(TRIM, 1.04), { stuff: SKIN.STONE });
    both(K, G, [m, 1.8, z0 - 0.03], 0, () => lantern(K, G, { w: 0.34, h: 0.56, metal: 0x8a6a2a }));
    K.box(m - 0.28, base(z1) - 0.2, z1 + 0.02, m + 0.28, base(z1) + 1.15, z1 + 0.56, TRIM, { stuff: SKIN.STONE });
    K.orb([m, base(z1) + 1.28, z1 + 0.29], 0.2, GOLD, { rows: 5, sides: 8, stuff: SKIN.BRASS });
  }
  return pieces(K, G, W);
}

/** The Observatory's telescope: a brass tube on an oak tripod, aimed up toward -z, with its steps and star globe. */
export function buildTelescope() {
  const [K, G, W] = trio(136);
  const brass = 0xc89a44;
  const wood = 0x5e3d24;
  const hub = [0, 3.55, 0];
  for (const [x, z] of [[-2.3, -1.9], [2.3, -1.9], [0, 2.5]]) {
    const l = Math.hypot(x, z);
    const s = [-z / l, 0, x / l];
    const foot = [x, 0.05, z];
    for (const q of [-1, 1]) K.bar(go(foot, s, q * 0.06), go(go(hub, [x / l, -0.4, z / l], 0.24), s, q * 0.15), 0.1, 0.13, shade(wood, 1 + q * 0.06), { up: s, stuff: SKIN.WOOD });
    K.bar([x * 0.5, 1.8, z * 0.5], [0, 1.62, 0], 0.05, 0.05, brass, { stuff: SKIN.BRASS });
    K.turn([x, 0, z], 'y', [[0.13, 0], [0.12, 0.08, brass], [0, 0.12, brass]], { sides: 7, stuff: SKIN.BRASS });
  }
  K.turn([0, 1.52, 0], 'y', [[0.2, 0], [0.2, 0.18, brass], [0, 0.22, brass]], { sides: 9, stuff: SKIN.BRASS });
  K.turn([0, 3.1, 0], 'y', [[0.2, 0], [0.36, 0.14, brass], [0.36, 0.34, brass], [0.18, 0.5, brass], [0.16, 0.86, brass]], { sides: 10, stuff: SKIN.BRASS });
  for (const s of [-1, 1]) K.box(s * 0.3, 3.9, -0.16, s * 0.42, 4.9, 0.16, shade(brass, 0.92), { stuff: SKIN.BRASS });
  K.bar([-0.42, 3.94, 0], [0.42, 3.94, 0], 0.32, 0.1, brass, { stuff: SKIN.BRASS });
  // The tube, three draws of it, about its trunnions.
  const c = [0, 4.72, 0];
  const f = [0, 0.62, -0.785];
  K.turn(c, f, [[0.12, -2.75], [0.17, -2.72, 0x2a2420], [0.17, -2.6, 0x2a2420], [0.12, -2.5, brass], [0.12, -1.95, brass], [0.19, -1.92, GOLD], [0.19, -1.8, GOLD], [0.17, -1.78, brass], [0.18, -0.9, brass], [0.25, -0.86, GOLD], [0.25, -0.72, GOLD], [0.235, -0.7, 0x6a3a2c, SKIN.LEATHER], [0.26, 1.5, 0x6a3a2c, SKIN.LEATHER], [0.3, 1.52, GOLD], [0.3, 1.7, GOLD], [0.28, 1.72, brass], [0.32, 3.3, brass], [0.4, 3.36, GOLD], [0.4, 3.62, GOLD], [0.33, 3.64, GOLD], [0.32, 3.45, 0x23303c], [0, 3.52, 0x8fc4e4, SKIN.ICE]], { sides: 14, stuff: SKIN.BRASS });
  K.rod([-0.44, 4.72, 0], [0.44, 4.72, 0], 0.09, brass, { sides: 8, stuff: SKIN.BRASS });
  for (const s of [-1, 1]) K.turn([s * 0.42, 4.72, 0], [s, 0, 0], [[0.2, 0], [0.18, 0.06, GOLD], [0.05, 0.1, GOLD], [0, 0.12, GOLD]], { sides: 9, stuff: SKIN.BRASS });
  // The finder along its back, the arc it is set by, and the wheel that sets it.
  const up = [0, 0.785, 0.62];
  const o = go(c, up, 0.38);
  K.turn(o, f, [[0.05, -1.7], [0.07, -1.68, 0x2a2420], [0.055, -1.5, brass], [0.055, 0.2, brass], [0.08, 0.24, GOLD], [0.08, 0.4, GOLD], [0, 0.38, 0x8fc4e4]], { sides: 8, stuff: SKIN.BRASS });
  for (const l of [-1.1, -0.1]) K.bar(go(c, f, l), go(go(c, f, l), up, 0.36), 0.05, 0.08, brass, { stuff: SKIN.BRASS });
  K.line(Array.from({ length: 9 }, (_, k) => {
    const a = -0.35 + k * 0.17;
    return [0.5, 4.72 - Math.cos(a) * 0.95, Math.sin(a) * 0.95];
  }), 0.04, GOLD, { sides: 4, stuff: SKIN.BRASS });
  K.in([0.62, 4.1, 0.3], 0, () => {
    K.turn([0, 0, 0], 'x', [[0.17, -0.02], [0.21, -0.02, GOLD], [0.21, 0.02, GOLD], [0.17, 0.02, GOLD], [0.17, -0.02, GOLD]], { sides: 12, stuff: SKIN.BRASS, smooth: false });
    for (let k = 0; k < 3; k++) K.bar([0, Math.cos((k * TAU) / 6) * 0.19, Math.sin((k * TAU) / 6) * 0.19], [0, -Math.cos((k * TAU) / 6) * 0.19, -Math.sin((k * TAU) / 6) * 0.19], 0.025, 0.025, brass, { stuff: SKIN.BRASS });
  });
  // The astronomer's step and stool of charts under the eyepiece.
  K.in([-1.45, 0, 1.5], 0.35, () => {
    for (const [y, z] of [[0.3, 0.42], [0.62, 0.08], [0.94, -0.26]]) K.box(-0.5, y - 0.05, z - 0.2, 0.5, y, z + 0.2, shade(wood, 1.3), { stuff: SKIN.WOOD });
    for (const s of [-1, 1]) K.hexa([[s * 0.48 - 0.03, 0, -0.44], [s * 0.48 + 0.03, 0, -0.44], [s * 0.48 + 0.03, 0, 0.62], [s * 0.48 - 0.03, 0, 0.62], [s * 0.48 - 0.03, 0.92, -0.44], [s * 0.48 + 0.03, 0.92, -0.44], [s * 0.48 + 0.03, 0.92, -0.1], [s * 0.48 - 0.03, 0.92, -0.1]], wood, {});
  });
  // The star globe in its ring.
  K.in([1.75, 0, 1.2], 0.5, () => {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU;
      K.line([[Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [Math.cos(a) * 0.16, 0.5, Math.sin(a) * 0.16], [Math.cos(a) * 0.48, 1.05, Math.sin(a) * 0.48]], 0.045, wood, { sides: 5, stuff: SKIN.WOOD });
    }
    K.turn([0, 1.05, 0], 'y', [[0.5, -0.04], [0.66, -0.04, shade(wood, 1.3)], [0.66, 0.03, shade(wood, 1.3)], [0.5, 0.03, shade(wood, 1.4)], [0.5, -0.04, shade(wood, 1.3)]], { sides: 16, stuff: SKIN.WOOD, smooth: false });
    K.orb([0, 1.12, 0], 0.47, 0x24386a, { rows: 9, sides: 14, stuff: SKIN.PLASTER });
    for (let k = 0; k < 26; k++) {
      const [u, a] = [hash3(k, 1, 136, 705) * 1.5 - 0.5, hash3(k, 2, 136, 705) * TAU];
      const q = Math.sqrt(Math.max(0, 1 - u * u)) * 0.475;
      K.box(Math.cos(a) * q - 0.014, 1.12 + u * 0.475 - 0.014, Math.sin(a) * q - 0.014, Math.cos(a) * q + 0.014, 1.12 + u * 0.475 + 0.014, Math.sin(a) * q + 0.014, 0xf6e6ae, { stuff: SKIN.BRASS });
    }
    K.line(Array.from({ length: 13 }, (_, k) => [Math.sin((k / 12) * Math.PI) * 0.53, 1.12 + Math.cos((k / 12) * Math.PI) * 0.53, 0]), 0.02, GOLD, { sides: 4, stuff: SKIN.BRASS });
  });
  return pieces(K, G, W);
}

/** The treasury's hoard: a chest thrown open on a drift of gold, a shut one, plate, jewels and a crown on a cushion. */
export function buildTreasure() {
  const [K, G, W] = trio(137);
  const coin = [0xe6b73c, 0xf0c850, 0xd4a02c, 0xeec04a];
  // Drifts of coin: domes roughened with whole coins lying every way.
  const drifts = [[1.4, 0.3, 2.1, 1.05, 1.7], [-0.4, 1.1, 1.7, 0.6, 1.1], [2.6, 1.3, 1.1, 0.5, 0.9], [2.5, -1.3, 1.1, 0.7, 1]];
  for (const [k, [x, z, rx, h, rz]] of drifts.entries()) K.turn([x, 0, z], 'y', [[rx, 0], [rx * 0.86, h * 0.24, coin[0]], [rx * 0.62, h * 0.62, shade(coin[0], 1.02)], [rx * 0.34, h * 0.9, coin[0]], [0, h, shade(coin[0], 1.02)]], { sides: 14, squash: rz / rx, stuff: SKIN.BRASS });
  const over = (x, z) => Math.max(0, ...drifts.map(([cx, cz, rx, h, rz]) => {
    const l = Math.hypot((x - cx) / rx, (z - cz) / rz);
    return l < 1 ? h * (1 - l ** 1.7) : 0;
  }));
  for (let k = 0; k < 80; k++) {
    const [a, l, d] = [hash3(k, 1, 137, 706) * TAU, Math.sqrt(hash3(k, 2, 137, 706)) * 1.02, drifts[Math.floor(hash3(k, 3, 137, 706) ** 1.5 * 4)]];
    const [x, z] = [d[0] + Math.cos(a) * d[2] * l, d[1] + Math.sin(a) * d[4] * l];
    if (x > 3.7 || z > 2.3 || z < -2.5) continue;
    const t = hash3(k, 4, 137, 706) * TAU;
    const lean = 0.25 + hash3(k, 5, 137, 706) * 0.5;
    K.turn([x, over(x, z) + 0.01, z], [Math.cos(t) * lean, 1, Math.sin(t) * lean], [[0.095, 0], [0.095, 0.03, shade(coin[k % 4], 0.85)], [0, 0.031, coin[(k + 1) % 4]]], { sides: 6, stuff: SKIN.BRASS, smooth: false });
  }
  // Stacks at the edge.
  for (const [x, z, n] of [[0.35, 2.05, 9], [0.72, 2.12, 5], [3.3, 0.2, 7]]) for (let k = 0; k < n; k++) K.turn([x + (hash3(k, x, 3, 706) - 0.5) * 0.03, k * 0.045, z + (hash3(k, z, 4, 706) - 0.5) * 0.03], 'y', [[0.13, 0], [0.13, 0.043, coin[k % 4]], [0, 0.044, coin[(k + 1) % 4]]], { sides: 9, stuff: SKIN.BRASS, smooth: false });
  // The great chest, its lid thrown back, brim full.
  K.in([-1.2, 0, -0.66], 0.12, () => {
    const [w, d, h] = [1.35, 0.85, 1.15];
    const wood = 0x7a4a2a;
    for (const f of Object.values(fourWalls(w * 2, d * 2))) {
      K.boards(f.at(0, 0.08, 0), [f.u[0] * f.len, 0, f.u[2] * f.len], [0, h - 0.08, 0], 4, 0.09, (k) => shade(wood, 0.92 + (k % 2) * 0.12), { skip: 'nf' });
      for (const l of [0.09, f.len * 0.36, f.len * 0.64, f.len - 0.09]) block(K, f, l - 0.075, l + 0.075, 0, h + 0.01, 0, 0.045, 0x8a6a2a, { stuff: SKIN.BRASS, skip: 'a' });
      block(K, f, 0, f.len, h - 0.1, h + 0.03, 0, 0.055, 0xa8833a, { stuff: SKIN.BRASS, skip: '' });
    }
    K.box(-0.16, h - 0.34, d + 0.04, 0.16, h + 0.02, d + 0.1, GOLD, { stuff: SKIN.BRASS });
    K.box(-0.025, h - 0.24, d + 0.1, 0.025, h - 0.11, d + 0.105, 0x17110c, { stuff: SKIN.DARK });
    K.box(-w + 0.06, h - 0.2, -d + 0.06, w - 0.06, h - 0.02, d - 0.06, shade(coin[0], 0.94), { stuff: SKIN.BRASS, skip: 'nabcd' });
    K.orb([0, h - 0.08, 0], [w - 0.09, 0.42, d - 0.08], coin[0], { rows: 6, sides: 14, stuff: SKIN.BRASS, from: 0.5 });
    for (let k = 0; k < 30; k++) {
      const [a, l] = [hash3(k, 7, 137, 706) * TAU, Math.sqrt(hash3(k, 8, 137, 706)) * 0.92];
      const t = hash3(k, 9, 137, 706) * TAU;
      K.turn([Math.cos(a) * (w - 0.1) * l, h - 0.08 + 0.42 * Math.sqrt(1 - l * l), Math.sin(a) * (d - 0.1) * l], [Math.cos(t) * 0.5, 1, Math.sin(t) * 0.5], [[0.095, 0], [0.095, 0.03, shade(coin[k % 4], 0.85)], [0, 0.031, coin[(k + 1) % 4]]], { sides: 7, stuff: SKIN.BRASS, smooth: false });
    }
    // The lid leans back on its hinges: a barrel vault, dark within.
    K.in([0, h, -d], { pitch: -1.95 }, () => {
      const n = 7;
      const P = Array.from({ length: n + 1 }, (_, k) => [Math.sin((k / n) * Math.PI) * 0.62, d - Math.cos((k / n) * Math.PI) * d]);
      for (let k = 0; k < n; k++) for (const [e, q, o] of [[w, 1, 1], [w - 0.06, 0.9, -1]]) {
        const at = (p, x) => [x, p[0] * q, d + (p[1] - d) * q];
        K.next();
        K.of(o > 0 ? SKIN.WOOD : SKIN.CLOTH, [1, 0, 0]).face([at(P[k], -e), at(P[k], e), at(P[k + 1], e), at(P[k + 1], -e)], [0, o * (P[k][0] + P[k + 1][0]), o * (P[k][1] + P[k + 1][1] - d * 2)], o > 0 ? shade(wood, 0.94 + (k % 2) * 0.12) : 0x7a2430, { rims: [-1, 0, -1, 0] });
      }
      for (const s of [-1, 1]) for (const [x, o, c] of [[w, 1, wood], [w - 0.06, -1, shade(wood, 0.7)]]) K.face(P.map((p) => [s * x, p[0], p[1]]), [s * o, 0, 0], c, { rims: P.map(() => 1) });
      for (const x of [-w * 0.62, -w * 0.2, w * 0.2, w * 0.62]) for (let k = 0; k < n; k++) K.bar([x, P[k][0] * 1.02 + 0.01, d + (P[k][1] - d) * 1.02], [x, P[k + 1][0] * 1.02 + 0.01, d + (P[k + 1][1] - d) * 1.02], 0.13, 0.04, 0x8a6a2a, { up: [0, P[k][0] + P[k + 1][0], P[k][1] + P[k + 1][1] - d * 2], stuff: SKIN.BRASS });
      K.of();
    });
  });
  // A shut chest beside it, a crown on its cushion on top.
  K.in([-2.7, 0, 1.45], 0.35, () => {
    chest(K, { w: 1.35, d: 0.9, h: 0.92, wood: 0x6b4026, metal: 0x4a4e56, lock: GOLD });
  });
  K.in([-2.7, 0.9, 1.45], 0.35, () => {
    K.orb([0, 0.08, 0], [0.38, 0.12, 0.32], 0x6a1e4a, { rows: 5, sides: 10, stuff: SKIN.CLOTH });
    K.turn([0, 0.16, 0], 'y', [[0.21, 0], [0.225, 0.02, GOLD], [0.215, 0.1, GOLD], [0.19, 0.1, shade(GOLD, 0.8)], [0.19, 0.02, shade(GOLD, 0.7)]], { sides: 12, stuff: SKIN.BRASS, smooth: false });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      const at = (y, q = 0.21) => [Math.cos(a) * q, 0.16 + y, Math.sin(a) * q];
      K.bar(at(0.08), at(k % 2 ? 0.22 : 0.3, 0.235), 0.11, 0.025, GOLD, { up: [Math.cos(a), 0, Math.sin(a)], to: [0.15, 1], stuff: SKIN.BRASS });
      K.orb(at(0.06, 0.222), 0.026, k % 2 ? 0x2a7ab8 : 0xc0283a, { rows: 3, sides: 6, stuff: SKIN.ICE });
    }
  });
  // Plate: a goblet, a ewer on its side, a sword and a shield half sunk in the drift, jewels.
  K.in([0.35, over(0.35, 0.75) - 0.02, 0.75], { roll: 0.3 }, () => K.turn([0, 0, 0], 'y', [[0.17, 0], [0.05, 0.06, GOLD], [0.06, 0.22, GOLD], [0.17, 0.34, GOLD], [0.2, 0.58, GOLD], [0.16, 0.54, shade(GOLD, 0.6)], [0, 0.5, shade(GOLD, 0.6)]], { sides: 10, stuff: SKIN.BRASS }));
  K.in([2.3, over(2.3, 0.9), 1.05], { yaw: 0.7, roll: 1.35 }, () => K.turn([0, 0, 0], 'y', [[0.14, 0], [0.09, 0.05, SILVER], [0.24, 0.24, SILVER], [0.22, 0.42, SILVER], [0.08, 0.6, SILVER], [0.12, 0.76, SILVER], [0.07, 0.72, shade(SILVER, 0.5)]], { sides: 10, stuff: SKIN.IRON }));
  K.in([1.6, 0.55, -0.35], { yaw: 0.6, roll: -0.42, pitch: -0.2 }, () => K.in([0, 1.65, 0], { roll: Math.PI }, () => sword(K, { len: 1.75, wide: 0.13, gem: 0xc0283a })));
  K.in([2.55, 0.2, -1.05], { yaw: 0.5, pitch: -0.5 }, () => kite(K, { w: 0.95, h: 1.35, paint: 0x1f3a5f, badge: GOLD }));
  for (let k = 0; k < 16; k++) {
    const d = drifts[k % 4];
    const a = hash3(k, 11, 137, 706) * TAU;
    const l = 0.3 + hash3(k, 12, 137, 706) * 0.6;
    const [x, z] = [d[0] + Math.cos(a) * d[2] * l, d[1] + Math.sin(a) * d[4] * l];
    const r = 0.07 + hash3(k, 13, 137, 706) * 0.05;
    const c = [0xc0283a, 0x2a7ab8, 0x2f9a5a, 0xe8f2fa, 0x7a3ab0][k % 5];
    K.turn([x, over(x, z) + 0.02, z], 'y', [[0, -r * 0.5], [r, r * 0.3, c], [r * 0.7, r * 0.75, shade(c, 1.15)], [0, r * 0.8, shade(c, 1.3)]], { sides: 6, stuff: SKIN.ICE, smooth: false });
  }
  K.line(Array.from({ length: 15 }, (_, k) => {
    const x = 1.05 + Math.sin(k * 0.55) * 0.42;
    const z = 1.05 + k * 0.055 - 0.1;
    return [x, over(x, z) + 0.05, z];
  }), 0.036, 0xf4eee2, { sides: 5, stuff: SKIN.BONE });
  // The great ruby, burning on the lid of the hoard as before.
  G.turn([-3, 2.62, -1.8], 'y', [[0, 0], [0.2, 0.17, 0xc02434], [0.13, 0.33, 0xe8485a], [0, 0.36, 0xff8a94]], { sides: 7, smooth: false });
  K.turn([-3, 0, -1.8], 'y', [[0.42, 0], [0.42, 0.14, TRIM], [0.3, 0.2, TRIM], [0.2, 0.4, STONE[2]], [0.18, 2.05, STONE[2]], [0.3, 2.2, TRIM], [0.34, 2.32, TRIM], [0, 2.33, TRIM]], { sides: 10, stuff: SKIN.MARBLE });
  K.turn([-3, 2.32, -1.8], 'y', [[0.2, 0], [0.22, 0.06, GOLD], [0.1, 0.12, GOLD], [0.08, 0.2, GOLD], [0.17, 0.34, GOLD], [0.11, 0.32, shade(GOLD, 0.7)]], { sides: 9, stuff: SKIN.BRASS });
  return pieces(K, G, W);
}

/** An altar for the chapel: a carved block under a cloth of white and gold, candles, a book and the sign of the Tide. */
export function buildAltar() {
  const [K, G, W] = trio(138);
  for (const [x, z, y0, y1] of [[3.6, 1.8, 0, 0.26], [3.3, 1.52, 0.26, 0.5]]) for (let k = 0; k < 4; k++) K.box(-x + (k * x) / 2 + 0.006, y0, -z, -x + ((k + 1) * x) / 2 - 0.006, y1, z, shade(TRIM, 0.92 + ((k + (y0 ? 1 : 0)) % 2) * 0.05), { stuff: SKIN.STONE, skip: 'n' });
  const [w, d, h] = [2.75, 1.05, 2.5];
  const pale = 0xdcd6c8;
  K.box(-w, 0.5, -d, w, 0.78, d, TRIM, { stuff: SKIN.MARBLE });
  K.box(-w + 0.15, 0.78, -d + 0.15, w - 0.15, h - 0.2, d - 0.15, pale, { stuff: SKIN.MARBLE, skip: 'nf' });
  K.box(-w - 0.12, h - 0.2, -d - 0.1, w + 0.12, h, d + 0.1, 0xeae5d8, { stuff: SKIN.MARBLE });
  for (const s of [1, -1]) {
    // An arcade of five niches on the long faces, a gilt wave or a star in each.
    const f = s > 0 ? new Wall([-w + 0.15, 0, d - 0.15], [1, 0, 0], w * 2 - 0.3) : new Wall([w - 0.15, 0, -d + 0.15], [-1, 0, 0], w * 2 - 0.3);
    for (let k = 0; k < 5; k++) {
      const l = ((k + 0.5) / 5) * f.len;
      const pts = archPts(l, 0.92, 0.72, 1.2, 'point', 5);
      K.next();
      K.of(SKIN.MARBLE).face(pts.map((p) => f.at(p[0], p[1], 0.012)), f.n, 0x54708a);
      K.of();
      archRing(K, f, pts, { t: 0.1, out: 0.08, back: 0.005, color: 0xeae5d8 });
      onWall(K, f, l, 1.42, 0.03, () => {
        if (k % 2) for (let q = 0; q < 3; q++) K.line([-2, -1, 0, 1, 2].map((t) => [t * 0.11, (q - 1) * 0.16 + (t % 2 ? 0.04 : -0.02), 0]), 0.022, GOLD, { sides: 4, stuff: SKIN.BRASS });
        else DEVICE.anchor(K, 0.6);
      });
    }
  }
  // The cloth, over the top and down both faces, with a gold orphrey and a fringe.
  const X = 1.95;
  K.cloth(12, 8, (i, j) => {
    const x = -X + (X * 2 * i) / 12;
    const drop = [1.15, 0.6, 0.02][j < 4 ? Math.min(2, j) : Math.min(2, 8 - j)];
    const s = j < 4 ? 1 : -1;
    if (j === 3 || j === 4 || j === 5) return [x, h + 0.02, [0.6, 0, -0.6][j - 3]];
    if (drop < 0.1) return [x, h + 0.02, s * (d + 0.11)];
    return [x, h - drop, s * (d + 0.125 + Math.sin(i * 1.9) * 0.02)];
  }, (i, j) => (i === 0 || i === 11 || j === 0 || j === 7 ? GOLD : i === 5 || i === 6 ? 0xe8d9a8 : 0xf6f1e4), { out: UP, seams: true });
  for (const s of [-1, 1]) for (let k = 0; k < 26; k++) {
    const x = -X + ((k + 0.5) / 26) * X * 2;
    K.bar([x, h - 1.14, s * (d + 0.13)], [x, h - 1.26, s * (d + 0.135)], 0.07, 0.012, GOLD, { stuff: SKIN.ROPE });
  }
  const top = h + 0.03;
  // The tall candles, standing where they always stood; short ones between.
  for (const s of [-1, 1]) {
    const x = s * 2.7;
    K.turn([x, h, -0.2], 'y', [[0.26, 0], [0.24, 0.07, GOLD], [0.08, 0.14, GOLD], [0.06, 0.5, GOLD], [0.13, 0.6, GOLD], [0.06, 0.7, GOLD], [0.06, 1.0, GOLD], [0.2, 1.08, GOLD], [0.2, 1.13, GOLD], [0.1, 1.12, GOLD]], { sides: 9, stuff: SKIN.BRASS });
    K.turn([x, h + 1.1, -0.2], 'y', [[0.1, 0], [0.09, 1.2, 0xf4efe4], [0, 1.18, 0xfff8e6]], { sides: 8, stuff: SKIN.BONE });
    flame(G, [x, 4.8, -0.2], 0.6, 0.17, [0xffa833, 0xffd23f, 0xfff0b0], { tongues: 1, seed: s + 2 });
    for (const q of [1.35, 1.75]) {
      K.turn([s * q, top, -0.55], 'y', [[0.11, 0], [0.1, 0.03, GOLD], [0.05, 0.05, GOLD], [0.05, 0.12, GOLD], [0.08, 0.15, GOLD], [0.04, 0.15, GOLD]], { sides: 7, stuff: SKIN.BRASS });
      const hh = q > 1.5 ? 0.5 : 0.75;
      K.turn([s * q, top + 0.14, -0.55], 'y', [[0.045, 0], [0.04, hh, 0xf4efe4], [0, hh, 0xfff8e6]], { sides: 6, stuff: SKIN.BONE });
      flame(G, [s * q, top + 0.14 + hh, -0.55], 0.17, 0.05, [0xffa833, 0xffe08a], { tongues: 1 });
    }
  }
  // The sign: a gilt sun rising from three waves, on a foot.
  K.in([0, top, -0.55], 0, () => {
    K.box(-0.5, 0, -0.2, 0.5, 0.14, 0.2, GOLD, { stuff: SKIN.BRASS });
    K.box(-0.09, 0.14, -0.07, 0.09, 0.62, 0.07, GOLD, { stuff: SKIN.BRASS });
    for (const z of [0.05, -0.05]) K.turn([0, 1.25, 0], [0, 0, Math.sign(z)], [[0.44, 0], [0.42, 0.06, GOLD], [0.3, 0.075, 0xf6d06a], [0, 0.12, 0xf6d06a]], { sides: 16, stuff: SKIN.BRASS });
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      const l = k % 2 ? 0.68 : 0.86;
      K.bar([Math.cos(a) * 0.4, 1.25 + Math.sin(a) * 0.4, 0], [Math.cos(a) * l, 1.25 + Math.sin(a) * l, 0], 0.12, 0.05, GOLD, { up: [0, 0, 1], to: [1, 0.1], stuff: SKIN.BRASS });
    }
    for (let q = 0; q < 2; q++) K.line([-3, -2, -1, 0, 1, 2, 3].map((t) => [t * 0.13, 0.62 + q * 0.16 + (t % 2 ? 0.045 : -0.02), 0.1]), 0.034, 0x3f7aa8, { sides: 5, stuff: SKIN.BRASS });
  });
  // The book lies open on its rest; a chalice stands by.
  K.in([0, top, 0.45], 0, () => {
    K.hexa([[-0.5, 0, -0.3], [0.5, 0, -0.3], [0.5, 0, 0.36], [-0.5, 0, 0.36], [-0.5, 0.26, -0.3], [0.5, 0.26, -0.3], [0.5, 0.05, 0.36], [-0.5, 0.05, 0.36]], 0x6b4527, {});
    K.in([0, 0.165, 0.03], { pitch: 0.31 }, () => {
      for (const s of [-1, 1]) {
        K.hexa([[0, 0, -0.3], [s * 0.45, 0, -0.3], [s * 0.45, 0, 0.3], [0, 0, 0.3], [0, 0.03, -0.3], [s * 0.45, 0.06, -0.3], [s * 0.45, 0.06, 0.3], [0, 0.03, 0.3]], 0xf2ead2, {});
        for (let k = 0; k < 6; k++) K.box(s * 0.08, 0.064, -0.21 + k * 0.075, s * 0.38, 0.068, -0.19 + k * 0.075, k ? 0x4a3a30 : 0x9a2a34, { stuff: SKIN.BARE });
      }
    });
  });
  K.turn([0.95, top, 0.4], 'y', [[0.15, 0], [0.05, 0.05, GOLD], [0.06, 0.2, GOLD], [0.15, 0.3, GOLD], [0.17, 0.5, GOLD], [0.13, 0.46, shade(GOLD, 0.6)], [0, 0.44, 0x6a1a24]], { sides: 10, stuff: SKIN.BRASS });
  for (const s of [-1, 1]) K.in([s * 1.1, top, -0.12], 0, () => {
    pot(K, { h: 0.42, r: 0.15, clay: 0xe6e8ec, slip: 0x4a7ab0, form: 2, sides: 9 });
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4;
      const p = [Math.cos(a) * 0.13 * (k ? 1 : 0), 0.62 + (k % 3) * 0.05, Math.sin(a) * 0.13 * (k ? 1 : 0)];
      K.line([[0, 0.4, 0], p], 0.012, 0x5f8a45, { sides: 4, stuff: SKIN.LEAF });
      K.orb(p, 0.062, [0xf6f2ec, 0xf0c8d0, 0xf6e6ae][k % 3], { rows: 3, sides: 6, stuff: SKIN.LEAF });
    }
  });
  return pieces(K, G, W);
}
