import { DARK, GRANITE, IRON_C, IRON_DARK, PLANK, ROPE_C, SKIN, TIMBER, UP, block, bucket, go, hash3, lash, lerp3, mix, pieces, pole, rect, sag, shade, strap, trio } from './dwarfKit.js';
import { lantern } from './furnish.js';

/**
 * The mines of Casindora: the timbered adit, its rails and tubs, the derrick, the scaffolds against the canyon walls, the
 * spoil heaps, the ore in the rock and the stacks of cut timber and stone. Everything faces +z.
 */

const RAIL = 0x6a6a70;
const plank = (seed) => (k) => shade(PLANK[Math.floor(hash3(k, seed, 1, 780) * 3)], 0.92 + hash3(k, seed, 2, 780) * 0.16);

/** Ore as it lies broken: bright where it looks up. */
const metal = (ore) => (up) => (up > 0.72 ? mix(ore, 0xffffff, 0.3) : up > 0.1 ? ore : shade(ore, 0.72));

/** Two rails on sleepers along z from z0 to z1, at the frame's origin; the sleepers lie at y = 0. */
function track(K, z0, z1, { gauge = 0.625, seed = 1, stones = true } = {}) {
  const n = Math.round((z1 - z0) / 0.75);
  for (let k = 0; k < n; k++) {
    const z = z0 + ((k + 0.5) / n) * (z1 - z0);
    const q = (i) => hash3(k, i, seed, 781) - 0.5;
    const e = 1.18 + q(1) * 0.12;
    K.of(SKIN.ROUGH);
    K.bar([-e, 0.11, z + q(2) * 0.07], [e, 0.11, z + q(3) * 0.07], 0.26, 0.22, shade(TIMBER, 1 + q(4) * 0.24), { up: UP, stuff: SKIN.WOOD });
    K.of();
    for (const s of [-1, 1]) {
      // A chair under the rail, a spike either side of it.
      K.box(s * gauge - 0.13, 0.215, z - 0.09, s * gauge + 0.13, 0.25, z + 0.09, IRON_DARK, { stuff: SKIN.IRON });
      if ((k + (s > 0 ? 1 : 0)) % 2) K.box(s * gauge + 0.075, 0.25, z - 0.025, s * gauge + 0.115, 0.29, z + 0.025, shade(IRON_C, 1.3), { stuff: SKIN.IRON });
    }
  }
  for (const s of [-1, 1]) {
    // Foot, web and a head worn bright.
    const P = [[-0.09, 0.245], [0.09, 0.245], [0.03, 0.29], [0.03, 0.39], [0.062, 0.415], [0.062, 0.5], [-0.062, 0.5], [-0.062, 0.415], [-0.03, 0.39], [-0.03, 0.29]];
    const m = 2;
    for (let q = 0; q < m; q++) {
      const [a, b] = [z0 + ((z1 - z0) * q) / m, z0 + ((z1 - z0) * (q + 1)) / m];
      K.next();
      K.of(SKIN.IRON, [0, 0, 1]);
      for (let k = 1; k < P.length; k++) {
        const [p, r] = [P[k], P[(k + 1) % P.length]];
        const out = [r[1] - p[1], p[0] - r[0], 0];
        K.face([[s * gauge + p[0], p[1], a], [s * gauge + r[0], r[1], a], [s * gauge + r[0], r[1], b], [s * gauge + p[0], p[1], b]], out, k === 5 ? 0x9a9ca4 : RAIL, { rims: k === 5 ? [0, 1, 0, 1] : null, tones: k < 4 || k > 7 ? [0.72, 0.86, 0.86, 0.72] : null });
      }
    }
    K.of(SKIN.IRON);
    for (const z of [z0, z1]) for (const [r, a, b] of [[0.09, 0.245, 0.29], [0.03, 0.29, 0.415], [0.062, 0.415, 0.5]]) K.face([[s * gauge - r, a, z], [s * gauge + r, a, z], [s * gauge + r, b, z], [s * gauge - r, b, z]], [0, 0, z === z0 ? -1 : 1], RAIL);
    K.of();
  }
  if (stones) for (let k = 0; k < Math.round((z1 - z0) * 1.6); k++) {
    const q = (i) => hash3(k, i, seed + 3, 782);
    K.chunk([(q(1) * 2 - 1) * 1.05, 0.06, z0 + (Math.floor(q(2) * (n - 1)) + 1) * ((z1 - z0) / n)], [0.12 + q(3) * 0.08, 0.1, 0.11], [0x6e6a64, 0x7c766e, 0x5e5a56][k % 3], { n: 6, seed: k + seed, stuff: SKIN.STONE });
  }
}

/** A straight stretch of mine rails `len` long, along +z. */
export function mineRails(len = 8) {
  const [K] = trio(12);
  K.foot = 0.86;
  track(K, -len / 2, len / 2, { seed: 5, stones: true });
  return pieces(K);
}

/**
 * A timbered adit driven into the rock: great broken stones heaped round the mouth, squared props and a sagging lintel,
 * frames going back into the dark, planks holding up the loose rock, a lamp on its hook and the rails running out.
 */
export function mineEntrance(rock = 0x6f6b66, seed = 1) {
  const [K, G, W] = trio(seed * 17 + 3);
  K.footHigh = 0.7;
  const q = (k, i) => hash3(k, i, seed, 783);
  const stone = (k) => {
    const base = shade(rock, 0.84 + q(k, 9) * 0.34);
    return (up) => shade(base, up > 0.8 ? 1.1 : up > 0.2 ? 1 : 0.9);
  };
  // The brow: a mass behind, then stones in rows shrinking as they climb.
  const mass = (x, y, z, r, k, n = 13) => K.chunk([x, y, z], r, stone(k), { n, seed: seed * 40 + k, stuff: SKIN.STONE, under: 0.95, turn: q(k, 8) * 3 });
  for (const s of [-1, 1]) {
    mass(s * 3.05, 1.2, -1.3, [1.15, 1.9, 1.7], 1 + s);
    mass(s * 2.7, 3.5, -1.55, [1.2, 1.6, 1.45], 4 + s);
    mass(s * 1.55, 5.35, -1.75, [1.3, 1.1, 1.25], 7 + s);
    mass(s * 3.35, 0.55, 0.25, [0.78, 0.85, 0.85], 10 + s, 11);
    mass(s * 3.2, 2.2, -0.05, [0.62, 0.85, 0.62], 13 + s, 11);
    mass(s * 3.15, 4.2, -0.72, [0.72, 0.8, 0.66], 16 + s, 11);
    mass(s * 3.5, 0.32, 1.2, [0.5, 0.46, 0.55], 19 + s, 10);
    mass(s * 3.3, 2.9, -0.85, [0.75, 0.7, 0.9], 28 + s, 10);
  }
  mass(0.1, 6.0, -1.9, [1.35, 0.82, 1.1], 22);
  mass(-0.35, 5.35, -0.45, [1.1, 0.62, 0.62], 23, 11);
  mass(0.95, 5.2, -0.3, [0.62, 0.52, 0.55], 24, 10);
  // The way in, and the dark at the end of it.
  K.next();
  K.of(SKIN.DARK);
  const hw = 2.2;
  const [zi, zo, hi] = [-2.7, 0.3, 4.5];
  K.face([[-hw, 0, zi], [hw, 0, zi], [hw, hi, zi], [-hw, hi, zi]], [0, 0, 1], 0x141416);
  for (const s of [-1, 1]) K.face([[s * hw, 0, zi], [s * hw, 0, zo], [s * hw, hi, zo], [s * hw, hi, zi]], [-s, 0, 0], shade(rock, 0.5), { stuff: SKIN.STONE, tones: null });
  K.face([[-hw, hi, zi], [hw, hi, zi], [hw, hi, zo], [-hw, hi, zo]], [0, -1, 0], shade(rock, 0.5), { stuff: SKIN.STONE });
  K.face([[-hw, 0.02, zi], [hw, 0.02, zi], [hw, 0.02, 0.8], [-hw, 0.02, 0.8]], UP, 0x4a4038, { stuff: SKIN.EARTH });
  K.of();
  // Frames going back, each darker, with lagging between them.
  for (const [z, t] of [[-2.0, 0.55], [-1.0, 0.75]]) {
    const c = shade(TIMBER, t);
    for (const s of [-1, 1]) K.bar([s * 2.05, 0, z], [s * 1.95, 4.1, z], 0.3, 0.32, c, { up: [0, 0, 1], stuff: SKIN.WOOD });
    K.bar([-2.2, 4.2, z], [2.2, 4.2, z], 0.32, 0.34, c, { up: UP, stuff: SKIN.WOOD });
  }
  // Props on their stones, a heavy lintel that has begun to sag, knees under it.
  for (const s of [-1, 1]) {
    const x = s * 2.3;
    K.chunk([x, 0.16, -0.3], [0.46, 0.28, 0.48], shade(rock, 1.12), { n: 9, seed: seed + s, stuff: SKIN.STONE });
    K.bar([x, 0.25, -0.3], [x - s * 0.06, 4.42, -0.3], 0.56, 0.54, shade(TIMBER, 1 + s * 0.06), { up: [0, 0, 1], stuff: SKIN.WOOD });
    strap(K, [x - s * 0.05, 3.5, -0.3], 0.56, 0.56, 0.16, IRON_C, 0.025);
    K.bar([x - s * 0.2, 3.35, -0.3], [s * 1.05, 4.36, -0.3], 0.3, 0.3, shade(TIMBER, 1.16), { up: [0, 0, 1], stuff: SKIN.WOOD });
    K.bar([x - s * 0.22, 0.5, 0.0], [x + s * 0.75, 0.05, 0.5], 0.2, 0.2, shade(TIMBER, 0.9), { up: UP, stuff: SKIN.WOOD });
  }
  for (const [a, b] of [[[-3.25, 4.86], [-0.95, 4.74]], [[-0.98, 4.74], [0.98, 4.72]], [[0.95, 4.72], [3.25, 4.88]]]) K.bar([a[0], a[1], -0.3], [b[0], b[1], -0.3], 0.82, 0.78, shade(TIMBER, 0.98 + (a[0] > -1 && a[0] < 0 ? 0.08 : 0)), { up: UP, stuff: SKIN.WOOD });
  for (const x of [-0.97, 0.97]) K.box(x - 0.12, 4.32, 0.09, x + 0.12, 5.14, 0.15, IRON_C, { stuff: SKIN.IRON });
  // Lagging laid over it to keep the loose rock back.
  for (let k = 0; k < 11; k++) {
    const x = -3 + k * 0.6;
    const y = 5.24 + Math.abs(x) * 0.03;
    K.bar([x + (q(k, 2) - 0.5) * 0.14, y + 0.12, -1.3], [x + (q(k, 3) - 0.5) * 0.14, y, 0.12 + q(k, 4) * 0.24], 0.42, 0.13, plank(seed)(k), { up: UP, stuff: SKIN.WOOD });
  }
  // A pick and a shovel left against a prop.
  K.bar([-2.95, 0.05, 1.0], [-2.62, 2.0, 0.16], 0.08, 0.08, 0x9a7040, { up: UP, stuff: SKIN.WOOD });
  K.line([[-3.05, 1.78, -0.02], [-2.8, 2.06, 0.1], [-2.58, 2.06, 0.18], [-2.28, 1.8, 0.24]], (t) => 0.075 - Math.abs(t - 0.5) * 0.11, 0x8a9098, { sides: 5, stuff: SKIN.IRON });
  // The lamp on its iron hook.
  K.line([[2.42, 3.9, 0.02], [2.5, 4.02, 0.4], [2.5, 3.98, 0.68], [2.5, 3.84, 0.7]], 0.035, IRON_DARK, { sides: 5, stuff: SKIN.IRON });
  K.in([2.5, 2.98, 0.7], 0.3, () => W.in([2.5, 2.98, 0.7], 0.3, () => lantern(K, W, { w: 0.5, h: 0.78, glass: 0xffd070 })));
  // Rails on their sleepers, running out of the dark, and stones fallen at the foot of the brow.
  K.in([0, 0.0, 0], { size: 0.8 }, () => track(K, -2.6 / 0.8, 2.2 / 0.8, { gauge: 0.9, seed, stones: false }));
  for (let k = 0; k < 12; k++) {
    const s = k % 2 ? 1 : -1;
    const r = 0.16 + q(k, 5) * 0.2;
    K.chunk([s * (2.1 + q(k, 6) * 1.55), r * 0.45, 0.5 + q(k, 7) * 1.5], [r * 1.15, r * 0.85, r], stone(k + 60), { n: 9, seed: k + seed * 9, stuff: SKIN.STONE });
  }
  return pieces(K, G, W);
}

/** An iron-bound tub on four wheels, heaped with rock and ore. */
export function mineCart(ore = 0xd08a3a) {
  const [K] = trio((ore & 0xff) + 21);
  const iron = 0x6a6a70;
  // The frame and its wheels, just outside the rails.
  for (const s of [-1, 1]) {
    K.bar([s * 0.62, 0.62, -1.62], [s * 0.62, 0.62, 1.62], 0.2, 0.24, TIMBER, { up: UP, stuff: SKIN.WOOD });
    for (const z of [-0.95, 0.95]) {
      // A cast wheel, dished, its flange inside the rail and holes through its web.
      K.turn([s * 0.86, 0.4, z], [s, 0, 0], [[0.4, -0.05], [0.4, 0, 0x7a7c84], [0.35, 0.02, 0x8a8c94], [0.35, 0.15, 0x7a7c84], [0.27, 0.15, 0x8a8c94], [0.25, 0.08, IRON_DARK], [0.12, 0.08, 0x565a62], [0.1, 0.18, IRON_DARK], [0, 0.2, IRON_DARK]], { sides: 11, stuff: SKIN.IRON });
      for (let k = 0; k < 4; k++) K.disc([s * 0.944, 0.4 + Math.sin(k * 1.571 + 0.4) * 0.185, z + Math.cos(k * 1.571 + 0.4) * 0.185], [s, 0, 0], 0.045, 0x1c1c20, { sides: 5, stuff: SKIN.DARK });
    }
    K.box(s * 0.74, 0.46, -1.1, s * 0.82, 0.62, 1.1, IRON_DARK, { stuff: SKIN.IRON });
  }
  for (const z of [-0.95, 0.95]) K.rod([-0.84, 0.4, z], [0.84, 0.4, z], 0.07, IRON_DARK, { sides: 5, stuff: SKIN.IRON, ends: '' });
  for (const s of [-1, 1]) {
    K.bar([-0.75, 0.62, s * 1.56], [0.75, 0.62, s * 1.56], 0.2, 0.26, shade(TIMBER, 0.9), { up: UP, stuff: SKIN.WOOD });
    K.box(-0.24, 0.52, s * 1.66, 0.24, 0.74, s * 1.72, IRON_DARK, { stuff: SKIN.IRON });
    K.turn([0, 0.62, s * 1.7], 'x', [[0.07, -0.03], [0.12, -0.03, iron], [0.12, 0.03, iron], [0.07, 0.03, iron]], { sides: 8, stuff: SKIN.IRON, smooth: false });
  }
  // The tub: boards between iron ribs, its sides leaning out, a rolled rim.
  const R = (w, d, y) => rect(w, d, y);
  const [lo, hi] = [R(1.7, 2.5, 0.76), R(2.36, 3.3, 1.98)];
  const n = 4;
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    for (let b = 0; b < n; b++) {
      const at = (i, t) => lerp3(lo[i], hi[i], t);
      const [t0, t1] = [b / n + 0.006, (b + 1) / n - 0.006];
      K.next();
      const P = [at(k, t0), at(j, t0), at(j, t1), at(k, t1)];
      const o = go(lerp3(P[0], P[1], 0.5), [0, 0, 0], 1);
      K.of(SKIN.WOOD, [P[1][0] - P[0][0], 0, P[1][2] - P[0][2]]).face(P, [o[0], -0.3, o[2]], shade(0x7a5634, 0.9 + hash3(k, b, 3, 784) * 0.22), { rims: [1, 0, 1, 0] });
    }
    // The inside, dark, and the rim.
    K.of(SKIN.WOOD).face([lerp3(lo[k], hi[k], 0.5), lerp3(lo[j], hi[j], 0.5), hi[j], hi[k]].map((p) => [p[0] * 0.95, p[1], p[2] * 0.96]), [-(lo[k][0] + lo[j][0]), 0.2, -(lo[k][2] + lo[j][2])], 0x3a2a1c);
    K.bar([hi[k][0], 1.97, hi[k][2]], [hi[j][0], 1.97, hi[j][2]], 0.12, 0.12, shade(iron, 1.1), { up: UP, stuff: SKIN.IRON });
    K.bar(go(lo[k], [lo[k][0], 0, lo[k][2]], 0.015), go(hi[k], [hi[k][0], 0, hi[k][2]], 0.012), 0.13, 0.13, iron, { up: [lo[k][0], 0, lo[k][2]], stuff: SKIN.IRON });
  }
  for (const s of [-1, 1]) for (const z of [-0.55, 0.55]) {
    const [a, b] = [[s * 0.87, 0.76, z * 0.8], [s * 1.205, 1.96, z]];
    K.bar(a, b, 0.12, 0.05, iron, { up: [s, 0, 0], stuff: SKIN.IRON });
    for (const t of [0.2, 0.85]) K.box(...go(lerp3(a, b, t), [s, 0, 0], 0.03).map((v) => v - 0.03), ...go(lerp3(a, b, t), [s, 0, 0], 0.03).map((v) => v + 0.03), shade(iron, 1.4), { stuff: SKIN.IRON });
  }
  K.of();
  for (const s of [-1, 1]) K.bar([-0.5, 1.4, s * 1.52], [0.5, 1.4, s * 1.52], 0.06, 0.06, IRON_DARK, { up: UP, stuff: SKIN.IRON });
  // The load.
  K.box(-1.08, 1.7, -1.5, 1.08, 1.86, 1.5, 0x4a443e, { stuff: SKIN.EARTH, skip: 'n' });
  for (let k = 0; k < 12; k++) {
    const q = (i) => hash3(k, i, ore & 255, 785);
    const a = k * 2.4;
    const l = Math.sqrt((k + 0.4) / 12);
    const good = k % 3 === 0 || k === 1;
    const r = 0.26 + q(1) * 0.12;
    K.chunk([Math.cos(a) * l * 0.82, 1.9 + (1 - l) * 0.34, Math.sin(a) * l * 1.26], [r * 1.1, r * 0.9, r], good ? metal(ore) : [0x7a756e, 0x6c6862, 0x86807a][k % 3], { n: 8, seed: k, stuff: good ? SKIN.BARE : SKIN.STONE, foot: 0.7, under: 0.7 });
  }
  return pieces(K);
}

/** A derrick: a mast on its stone, a boom held by stays, blocks and falls, a drum to wind them, an iron-bound tub on the hook. */
export function derrick() {
  const [K] = trio(61);
  K.masonry(-1, 0, -1, 1, 0.62, 1, DARK, { row: 0.31, long: 0.62, out: 0.03, mortar: 0x3b3836 });
  block(K, -1.0, 0.62, -1.0, 1.0, 0.8, 1.0, DARK[2], { b: 0.06 });
  K.bar([0, 0.8, 0], [0, 12.2, 0], 0.5, 0.5, TIMBER, { up: [0, 0, 1], to: [0.72, 0.72], stuff: SKIN.WOOD });
  for (const y of [1.3, 4.2, 7.4, 10.6]) strap(K, [0, y, 0], 0.5 - y * 0.0115, 0.5 - y * 0.0115, 0.16, IRON_C, 0.03);
  K.turn([0, 12.2, 0], 'y', [[0.2, 0], [0.24, 0.05, IRON_C], [0.24, 0.2, IRON_C], [0, 0.3, IRON_C]], { sides: 8, stuff: SKIN.IRON });
  // Braces to its foot.
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) K.bar([x * 0.8, 0.78, z * 0.8], [x * 0.18, 2.7, z * 0.18], 0.17, 0.17, shade(TIMBER, 1.14), { up: UP, stuff: SKIN.WOOD });
  // The boom on its iron heel, its knee brace and its stays.
  const [heel, tip] = [[0.3, 7.6, 0], [7.0, 10.3, 0]];
  K.bar(heel, tip, 0.34, 0.4, shade(TIMBER, 1.1), { up: UP, to: [0.66, 0.66], stuff: SKIN.WOOD });
  K.box(-0.36, 7.3, -0.32, 0.46, 7.86, 0.32, IRON_C, { stuff: SKIN.IRON, skip: '' });
  K.bar([0.16, 5.4, 0], [3.4, 8.7, 0], 0.22, 0.24, shade(TIMBER, 0.94), { up: UP, stuff: SKIN.WOOD });
  for (const s of [-1, 1]) {
    K.line(sag([0, 12.0, s * 0.12], [6.7, 10.36, s * 0.13], 0.12, 4), 0.045, ROPE_C, { sides: 4, ends: false });
    K.line(sag([0, 12.0, s * 0.12], [3.8, 9.2, s * 0.16], 0.06, 3), 0.04, ROPE_C, { sides: 4, ends: false });
  }
  for (const t of [0.54, 0.97]) {
    const p = lerp3(heel, tip, t);
    strap(K, p, 0.3, 0.32, 0.3, IRON_C, 0.02);
  }
  // Head block, fall, hook block and hook.
  const x = 6.62;
  const sheave = (y, r) => {
    for (const s of [-1, 1]) K.box(x - r * 0.9, y - r * 1.15, s * 0.1, x + r * 0.9, y + r * 1.15, s * 0.16, 0x7a5232, { stuff: SKIN.WOOD, skip: '' });
    K.turn([x, y, 0], 'z', [[r, -0.09], [r * 0.82, 0, IRON_C], [r, 0.09, IRON_C]], { sides: 10, stuff: SKIN.IRON });
  };
  K.chain([[x, 10.06, 0], [x, 9.62, 0]], 0.24);
  sheave(9.3, 0.32);
  for (const s of [-1, 1]) K.line([[x + s * 0.24, 9.3, 0], [x + s * 0.18, 5.9, 0]], 0.04, ROPE_C, { sides: 5, ends: false });
  sheave(5.74, 0.24);
  K.line([[x, 5.5, 0], [x, 5.24, 0], [x + 0.14, 5.1, 0], [x + 0.06, 4.94, 0], [x - 0.12, 5.0, 0]], 0.05, IRON_DARK, { sides: 5, stuff: SKIN.IRON });
  // The rope led down the boom to a winch at the mast's foot.
  K.line([[x - 0.3, 9.42, 0.02], [3.2, 9.02, 0.28], [0.9, 7.9, 0.36], [0.66, 3.2, 0.3]], 0.036, ROPE_C, { sides: 4, ends: false });
  for (const s of [-1, 1]) {
    K.bar([0.22, 2.1, s * 0.72], [1.24, 2.95, s * 0.72], 0.16, 0.2, TIMBER, { up: UP, stuff: SKIN.WOOD });
    K.bar([0.2, 3.35, s * 0.72], [1.24, 2.95, s * 0.72], 0.14, 0.18, shade(TIMBER, 1.1), { up: UP, stuff: SKIN.WOOD });
    K.turn([0.74, 2.95, s * 0.6], 'z', [[0.2, -0.05], [0.42, -0.05, OAK_WHEEL], [0.42, 0.05, OAK_WHEEL], [0.2, 0.05, OAK_WHEEL]], { sides: 10, stuff: SKIN.WOOD, smooth: false });
    K.bar([0.74, 2.95, s * 0.9], [0.74 + s * 0.4, 2.95 + s * 0.36, s * 0.9], 0.07, 0.07, IRON_C, { up: UP, stuff: SKIN.IRON });
    K.rod([0.74 + s * 0.38, 2.95 + s * 0.34, s * 0.88], [0.74 + s * 0.38, 2.95 + s * 0.34, s * 1.0], 0.05, 0x8a5a33, { sides: 6, stuff: SKIN.WOOD });
  }
  for (const [y, l] of [[3.35, 1], [2.1, 1]]) K.bar([0.24, y, -0.8 * l], [0.24, y, 0.8 * l], 0.14, 0.16, TIMBER, { up: UP, stuff: SKIN.WOOD });
  K.rod([0.74, 2.95, -0.92], [0.74, 2.95, 0.92], 0.06, IRON_C, { sides: 6, stuff: SKIN.IRON });
  K.rod([0.74, 2.95, -0.56], [0.74, 2.95, 0.56], 0.22, 0x8a5a33, { sides: 10, stuff: SKIN.WOOD });
  for (let k = 0; k < 8; k++) K.turn([0.74, 2.95, -0.36 + k * 0.1], 'z', [[0.22, -0.05], [0.275, 0, shade(ROPE_C, 0.92 + (k % 2) * 0.1)], [0.22, 0.05, shade(ROPE_C, 0.92 + (k % 2) * 0.1)]], { sides: 9, stuff: SKIN.ROPE });
  // The tub.
  for (const s of [-1, 1]) K.chain([[x, 4.94, 0], [x + s * 0.68, 4.42, 0]], 0.2);
  K.turn([x, 3.0, 0], 'y', [[0.6, 0], [0.74, 0.5, 0x7a5634], [0.8, 1.42, 0x7a5634], [0.72, 1.42, 0x9a7044], [0.66, 0.9, 0x3a2a1c]], { sides: 12, staves: true, grain: 'along', stuff: SKIN.WOOD });
  for (const y of [0.16, 0.72, 1.26]) K.turn([x, 3.0 + y, 0], 'y', [[0.6 + y * 0.15, -0.07], [0.67 + y * 0.12, -0.07, IRON_C], [0.67 + y * 0.12, 0.07, IRON_C], [0.6 + y * 0.15, 0.07, IRON_C]], { sides: 12, stuff: SKIN.IRON, smooth: false });
  K.disc([x, 3.0, 0], [0, -1, 0], 0.6, 0x5a3f28, { sides: 12, stuff: SKIN.WOOD });
  for (let k = 0; k < 9; k++) K.chunk([x + Math.cos(k * 2.4) * 0.2 * Math.sqrt(k), 4.3 + 0.1 * (3 - Math.sqrt(k)), Math.sin(k * 2.4) * 0.2 * Math.sqrt(k)], [0.24, 0.2, 0.22], k % 3 ? [0x7a756e, 0x6c6862][k % 2] : 0xd08a3a, { n: 7, seed: k, stuff: k % 3 ? SKIN.STONE : SKIN.BARE });
  return pieces(K);
}
const OAK_WHEEL = 0x7e5832;

/** A tier of scaffolding `w` wide and `h` high: peeled poles lashed together, two decks of planks, a ladder and braces. */
export function scaffold(w = 8, h = 6) {
  const [K] = trio(71);
  const n = Math.max(2, Math.round(w / 2));
  const xs = Array.from({ length: n + 1 }, (_, k) => -w / 2 + 0.22 + ((w - 0.44) * k) / n);
  const Z = [-1.0, 1.0];
  const mid = h / 2;
  xs.forEach((x, k) => Z.forEach((z, j) => {
    const q = hash3(k, j, 7, 786) - 0.5;
    pole(K, [x, 0, z], [x + q * 0.12, h + (j ? 0.2 : 0.05) + q * 0.1, z], 0.13, shade(TIMBER, 1.1 + q * 0.24), { r1: 0.1, sides: 6 });
  }));
  for (const y of [mid - 0.18, h - 0.18]) {
    for (const z of Z) pole(K, [-w / 2 + 0.02, y, z * 1.12], [w / 2 - 0.02, y + 0.03, z * 1.12], 0.095, shade(TIMBER, 1.2), { sides: 6 });
    xs.forEach((x, k) => {
      pole(K, [x + 0.14, y + 0.03, -1.22], [x + 0.14, y + 0.03, 1.22], 0.08, shade(TIMBER, 1.02), { sides: 6, ends: 'b' });
      if (y > mid || k % 2 === 0) lash(K, [x + 0.05, y, 1.06], [1, 0, 0], 0.13, 2, { thick: 0.035, sides: 6 });
    });
    // The deck: planks end to end, none quite of a length.
    const lanes = 5;
    for (let r = 0; r < lanes; r++) {
      const cut = 0.36 + hash3(r, y * 3, 4, 787) * 0.28;
      const z0 = -1.12 + r * 0.45;
      for (const [a, b] of [[-w / 2, -w / 2 + w * cut + 0.1], [-w / 2 + w * cut - 0.1, w / 2]]) {
        const up = y + 0.17 + (a > -w / 2 ? 0.05 : 0);
        K.bar([a, up, z0 + 0.22], [b, up + (hash3(r, a, 5, 787) - 0.5) * 0.03, z0 + 0.22], 0.42, 0.075, plank(3)(r * 5 + (a > -w / 2 ? 2 : 0) + y), { up: UP, stuff: SKIN.WOOD });
      }
    }
  }
  // Long braces across the front and the back.
  pole(K, [-w / 2 + 0.1, 0.1, 1.2], [w / 2 - 0.5, h - 0.4, 1.2], 0.075, shade(TIMBER, 0.95), { sides: 5 });
  pole(K, [w / 2 - 0.1, 0.1, -1.18], [-w / 2 + 0.5, h - 0.4, -1.18], 0.075, shade(TIMBER, 0.95), { sides: 5 });
  // The ladder to the upper deck, and a rail beside its head.
  const lx = w / 2 - 0.68;
  for (const s of [-1, 1]) pole(K, [lx + s * 0.32, 0, 1.46], [lx + s * 0.27, h + 0.25, 1.3], 0.06, 0x9a7040, { sides: 5 });
  for (let k = 1; k < h / 0.42; k++) {
    const t = (k * 0.42) / (h + 0.25);
    K.rod([lx - 0.33 + t * 0.04, k * 0.42, 1.46 - t * 0.16], [lx + 0.33 - t * 0.04, k * 0.42, 1.46 - t * 0.16], 0.038, 0x8a6238, { sides: 4, stuff: SKIN.WOOD, ends: '' });
  }
  // What the masons left: a bucket, a coil, stones waiting.
  K.in([-w / 2 + 1.3, mid + 0.06, 0.1], 0, () => bucket(K, { r: 0.24, h: 0.36, fill: 0x8a8278 }));
  for (let k = 0; k < 4; k++) block(K, -0.6 + (k % 3) * 0.44, h + 0.03 + (k > 2 ? 0.0 : 0), -0.6 + (k === 3 ? 0.4 : 0), -0.2 + (k % 3) * 0.44, h + 0.22, -0.3 + (k === 3 ? 0.4 : 0), GRANITE[k % 4], { b: 0.02 });
  return pieces(K);
}

/** A heap of broken spoil tipped from the tubs: lumps of rock sliding to its foot, and the ore among them. */
export function spoilHeap(ore = 0xd08a3a, seed = 1, rock = 0x77726b) {
  const [K] = trio(seed * 29 + 4);
  K.foot = 0.66;
  const n = 46;
  K.of(SKIN.EARTH);
  K.mound(0.12, 0.05, [2.0, 1.85], 1.65, [shade(rock, 0.62), shade(rock, 0.7)], { seed, rings: 3, sides: 11, shape: (t) => 1 - t ** 1.2 });
  K.of();
  for (let k = 0; k < n; k++) {
    const q = (i) => hash3(k, seed, i, 788);
    const a = k * 2.399 + seed;
    const out = Math.sqrt((k + 0.5) / n);
    const r = 0.24 + q(3) * 0.24 - out * 0.04;
    const good = q(5) > 0.68;
    const y = Math.max(0.04, (1 - out ** 1.2) * 1.78 + q(2) * 0.1);
    K.chunk([0.12 + Math.cos(a) * out * 2.15, y, 0.05 + Math.sin(a) * out * 2.0], [r * 1.1, r * 0.86, r], good ? metal(ore) : shade(rock, 0.84 + q(4) * 0.36), { n: 9, seed: k + seed * 50, turn: q(6) * 3, stuff: good ? SKIN.BARE : SKIN.STONE, foot: 0.7 });
  }
  return pieces(K);
}

/**
 * Ore in the rock: a knuckle of the wall split by a vein running aslant through it, lumps of the metal standing proud where
 * the picks have opened it and a few points of crystal. Its back is flat, to be set into the wall.
 */
export function oreVein(ore = 0x6ad0ff, seed = 1, rock = 0x6b6762) {
  const [K, G] = trio(seed * 31 + 6);
  const slant = seed % 2 ? 0.62 : -0.5;
  const q = (k, i) => hash3(k, i, seed, 789);
  const line = (x) => 1.42 + x * slant + Math.sin(x * 4 + seed) * 0.14;
  // Rock above and below the seam, each stone broken to it.
  const bits = [[0, 0.62, 0.1, 0.95, 0.75, 0.8], [-0.85, 0.7, 0, 0.7, 0.8, 0.62], [0.85, 0.66, 0, 0.7, 0.78, 0.6], [0.05, 2.35, 0, 0.85, 0.85, 0.72], [-0.75, 2.1, -0.05, 0.68, 0.8, 0.58], [0.78, 2.15, -0.05, 0.66, 0.78, 0.56], [0, 1.45, -0.12, 1.2, 0.8, 0.66], [0.2, 3.0, -0.2, 0.52, 0.42, 0.45], [-0.95, 1.35, -0.1, 0.55, 0.7, 0.5], [1.0, 1.4, -0.1, 0.52, 0.7, 0.48]];
  bits.forEach(([x, y, z, a, b, c], k) => K.chunk([x + (q(k, 1) - 0.5) * 0.14, y, z], [a, b, c], shade(rock, 0.86 + q(k, 2) * 0.28), { n: 11, seed: seed * 20 + k, stuff: SKIN.STONE, under: 0.95, turn: q(k, 3) * 2 }));
  // The vein: lumps bedded nose to tail, thick here and pinched there.
  const deep = (x) => 0.78 - x * x * 0.24;
  for (let k = 0; k < 15; k++) {
    const x = -1.36 + (k / 14) * 2.72;
    const thick = 0.17 + 0.09 * Math.sin(x * 3 + seed * 2) + q(k, 4) * 0.06;
    const y = line(x) + (q(k, 5) - 0.5) * 0.1;
    const hot = k % 4 === 1;
    (hot ? G : K).chunk([x, y, deep(x) - 0.08], [0.17, thick, 0.2], hot ? mix(ore, 0xffffff, 0.28) : metal(ore), { n: 8, seed: seed * 9 + k, stuff: SKIN.BARE, under: 0.95, turn: k, foot: 0.8 });
    if (k % 3 === 0) K.chunk([x + 0.05, y + (k % 2 ? 0.34 : -0.36), deep(x) - 0.16], [0.09, 0.08, 0.1], metal(ore), { n: 6, seed: k, stuff: SKIN.BARE, under: 0.9 });
  }
  for (let k = 0; k < 5; k++) {
    const x = -1.0 + k * 0.5 + (q(k, 6) - 0.5) * 0.2;
    K.of(SKIN.ICE);
    K.crystal([x, line(x), deep(x) - 0.12], [(q(k, 7) - 0.5) * 0.9, 0.5 + q(k, 8) * 0.5, 0.9], 0.36 + q(k, 9) * 0.26, 0.075, (t, j) => mix(ore, 0xffffff, 0.1 + t * 0.4 + (j % 2) * 0.1), { sides: 5, seed: k + seed, bands: 1 });
  }
  K.of();
  return pieces(K, G);
}

/** Squared timbers stacked on bearers and roped, or dressed blocks piled with a pair of lifting tongs. */
export function stack(stone = false) {
  const [K] = trio(stone ? 83 : 82);
  if (stone) {
    const put = (x, y, w, z0, z1, k) => {
      block(K, x + 0.015, y, z0, x + w - 0.015, y + 0.735, z1, GRANITE[k % 4], { b: 0.045, all: true });
      if (k % 3 === 0) K.box(x + w / 2 - 0.12, y + 0.737, (z0 + z1) / 2 - 0.05, x + w / 2 + 0.12, y + 0.739, (z0 + z1) / 2 + 0.05, 0x2a2826, { stuff: SKIN.DARK });
    };
    let k = 0;
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) {
      const x = -2 + r * 0.5 + i + (hash3(r, i, 3, 790) - 0.5) * 0.05;
      const cut = (hash3(r, i, 5, 790) - 0.5) * 0.5;
      put(x, r * 0.75, 1, -1.25, cut - 0.012, k++);
      put(x, r * 0.75, 1, cut + 0.012, 1.25, k++);
    }
    for (let j = 0; j < 7; j++) K.chunk([-1.9 + j * 0.62, 0.04, 1.36 + (j % 2) * 0.06], [0.1, 0.07, 0.08], GRANITE[j % 4], { n: 6, seed: j, stuff: SKIN.STONE });
    return pieces(K);
  }
  const tone = [0x9a7044, 0xa67a4c, 0x8c6238, 0xb0865a];
  for (const z of [-0.85, 0.85]) K.bar([-2, 0.08, z], [2, 0.08, z], 0.2, 0.16, 0x6a4a2c, { up: UP, stuff: SKIN.WOOD });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) {
    const q = (n) => hash3(r, i, n, 791) - 0.5;
    const [x, y] = [-1.5 + r * 0.5 + i, 0.16 + 0.34 + r * 0.695];
    K.bar([x + q(1) * 0.04, y, -1.25 + q(2) * 0.12 + 0.06], [x + q(3) * 0.04, y, 1.25 + q(4) * 0.12 - 0.06], 0.93, 0.66, tone[(r * 3 + i) % 4], { up: UP, stuff: SKIN.WOOD, end: 0xc49a64 });
    // The heart of the tree, and a check run out from it, in each sawn end.
    const e = 1.25 + q(4) * 0.12 - 0.06;
    for (const [rr, c] of [[0.24, 0xa87c4c], [0.15, 0xc49a64], [0.06, 0x7a5430]]) K.disc([x + q(5) * 0.2, y + q(6) * 0.16, e + 0.004 + (0.24 - rr) * 0.02], 'z', rr, c, { sides: 8, stuff: SKIN.END });
  }
  // Roped down to keep them from rolling.
  for (const z of [-0.6, 0.66]) K.line([[-2.03, 0.14, z], [-2.02, 0.88, z], [-1.5, 1.0, z], [-1.5, 1.58, z], [-1.02, 1.7, z], [-0.98, 2.24, z], [0.98, 2.24, z], [1.02, 1.7, z], [1.5, 1.58, z], [1.5, 1.0, z], [2.02, 0.88, z], [2.03, 0.14, z]], 0.035, ROPE_C, { sides: 5 });
  return pieces(K);
}

