import { Joiner, SKIN, pieces } from './joinery.js';
import { IRON_C, IRON_DARK, pennant, sack } from './furnish.js';
import { windowSet } from './houseKit.js';
import { Wall, ashlar, block, fourWalls, go, hash3, shade } from './falenstineKit.js';

/**
 * The Oakhollow storage crate, built like the guild hall in small: a stone plinth, a timber frame with planks between,
 * a shingled gable for a lid. Body, lid and pennant are separate so the lid can hinge open and the cloth can move in the wind.
 */

/** The unit its hinge and pennant are measured in. */
const SIZE = 0.0625;
/** The crate is drawn at half the model's size, in Oakhollow and at the Falenstine Vault alike. */
export const CRATE_SCALE = 0.5;
/** Where Oakhollow's crate stands: outside town, in front of the market stalls on the south road (their goods side). */
export const OAK_CRATE = { x: 66.6, z: 89.6 };
const UP = [0, 1, 0];
const BEAM = 0x4a2e1c;
const PLANK = 0x9a6a3c;
const GOLD = 0xe6b73c;
const TEAL = 0x4a8c86;
const ROOF = [0x3f7d79, 0x4a8c86, 0x356b68, 0x59a19a, 0x46847f, 0x3b7571, 0x8a4b38];
const STONE = [0x8a8f96, 0x9aa0a6, 0x7c8288, 0xa6a39a];
/** Half the crate across and through, to its planks; the sill, and the rim the lid comes down on. */
const [HX, HZ, SILL, RIM] = [1.3125, 0.9375, 0.375, 1.75];

const FONT = {
  S: ['.XXX.', 'X...X', 'X....', '.XXX.', '....X', 'X...X', '.XXX.'],
  T: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
  O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
  R: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
  E: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
};

export function buildStorageCrate(seed = 7) {
  const [K, G, W, L, F] = [0, 1, 2, 3, 4].map((k) => new Joiner(seed + k * 7));
  for (const J of [G, W]) {
    J.foot = 1;
    J.vary = 0;
  }
  box(K, G, W, seed);
  lid(L, seed);
  // The pennant's staff runs down into the lid.
  F.rod([0.05, -0.14, 0], [0.05, 0.6, 0], 0.035, BEAM, { sides: 7, stuff: SKIN.WOOD });
  F.orb([0.05, 0.63, 0], 0.055, GOLD, { rows: 4, sides: 7, stuff: SKIN.BRASS });
  F.in([0.08, 0.57, 0], 0, () => pennant(F, { len: 0.9, h: 0.48, color: 0xf4efe4, trim: 0xa8452f, seed, nu: 9, wave: 0.05 }));
  return {
    size: SIZE,
    body: pieces(K, G, W),
    lid: pieces(L),
    flag: pieces(F),
    hinge: { x: 0, y: 28 * SIZE, z: -15 * SIZE },
    flagAt: { x: 0.55, y: 8 * SIZE, z: 22 * SIZE },
  };
}

function box(K, G, W, seed) {
  // The plinth and the sill beam on it.
  const base = fourWalls(HX * 2 + 0.2, HZ * 2 + 0.2);
  Object.values(base).forEach((w, k) => ashlar(K, w, 0, 0.23, { row: 0.115, long: 0.34, tones: STONE, mortar: 0x55575a, seed: seed + k, out: 0.02, gap: 0.014 }));
  K.box(-HX - 0.11, 0.2, -HZ - 0.11, HX + 0.11, 0.255, HZ + 0.11, 0x9aa0a6, { stuff: SKIN.STONE, skip: 'n' });
  K.box(-HX - 0.05, 0.255, -HZ - 0.05, HX + 0.05, SILL, HZ + 0.05, BEAM, { stuff: SKIN.WOOD, skip: 'n' });
  const sides = fourWalls(HX * 2, HZ * 2);
  const inner = fourWalls(HX * 2 - 0.5, HZ * 2 - 0.5);
  for (const [name, w] of Object.entries(sides)) {
    const along = [w.u[0] * w.len, 0, w.u[2] * w.len];
    K.boards(w.at(0, SILL, 0), along, [0, RIM - 0.06 - SILL, 0], 5, 0.03, (k) => shade(PLANK, [0.96, 1.05, 0.9, 1.02, 0.94][k]), { skip: 'cnf' });
    // Two bands of iron, studded with brass.
    for (const y of [0.75, 1.375]) {
      block(K, w, 0, w.len, y, y + 0.125, 0, 0.03, IRON_C, { stuff: SKIN.IRON, skip: 'abd' });
      const n = name === 'front' ? 0 : Math.round(w.len / 0.44);
      for (let k = 1; k < n; k++) K.chunk(w.at((k / n) * w.len, y + 0.0625, 0.03), 0.032, GOLD, { n: 5, seed: k, stuff: SKIN.BRASS });
    }
    // Within: the back of the planks, down to the tray.
    const i = inner[name];
    const [a, b] = [i.at(i.len, 1.1, 0), i.at(0, 1.1, 0)];
    K.boards(a, [b[0] - a[0], 0, b[2] - a[2]], [0, RIM - 1.1, 0], 3, 0.02, (k) => shade(0x6a4628, 0.85 + k * 0.1), { skip: 'cnf' });
  }
  // The corner posts, chamfered, each with an iron shoe.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, z] = [sx * (HX - 0.12), sz * (HZ - 0.12)];
    K.in([x, SILL, z], 0, () => {
      const [h, c, o] = [RIM - SILL - 0.06, 0.04, 0.185];
      const ring = [[-o + c, -o], [o - c, -o], [o, -o + c], [o, o - c], [o - c, o], [-o + c, o], [-o, o - c], [-o, -o + c]];
      K.next();
      K.of(SKIN.WOOD, UP);
      for (let k = 0; k < 8; k++) {
        const [p, q] = [ring[k], ring[(k + 1) % 8]];
        const n = [p[0] + q[0], 0, p[1] + q[1]];
        // Only what stands outside the box is seen.
        if (n[0] * sx < -0.01 && n[2] * sz < 0.2) continue;
        if (n[2] * sz < -0.01 && n[0] * sx < 0.2) continue;
        K.face([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], h, q[1]], [p[0], h, p[1]]], n, shade(BEAM, k % 2 ? 1.25 : 1.1));
      }
      K.of();
      K.box(-o - 0.015, 0, -o - 0.015, o + 0.015, 0.09, o + 0.015, IRON_DARK, { stuff: SKIN.IRON, skip: 'n' });
    });
  }
  // The rim: four boards mitred round the mouth.
  const [x0, z0, x1, z1] = [HX - 0.27, HZ - 0.27, HX + 0.075, HZ + 0.075];
  const [O, I] = [[[-x1, z1], [x1, z1], [x1, -z1], [-x1, -z1]], [[-x0, z0], [x0, z0], [x0, -z0], [-x0, -z0]]];
  for (let k = 0; k < 4; k++) {
    const [a, b, c, d] = [O[k], O[(k + 1) % 4], I[(k + 1) % 4], I[k]];
    const f = [b[0] - a[0], 0, b[1] - a[1]];
    const n = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][k];
    K.next();
    K.of(SKIN.WOOD, f);
    const at = (p, y) => [p[0], y, p[1]];
    K.face([at(a, RIM), at(b, RIM), at(c, RIM), at(d, RIM)], UP, shade(BEAM, 1.35), { rims: [1, -1, 1, -1] });
    K.face([at(a, RIM - 0.08), at(b, RIM - 0.08), at(b, RIM), at(a, RIM)], n, shade(BEAM, 1.2));
    K.face([at(a, RIM - 0.08), at(b, RIM - 0.08), at(c, RIM - 0.08), at(d, RIM - 0.08)], [0, -1, 0], shade(BEAM, 0.7));
    K.face([at(d, RIM - 0.08), at(c, RIM - 0.08), at(c, RIM), at(d, RIM)], [-n[0], 0, -n[2]], shade(BEAM, 1));
    K.of();
  }
  sign(K, sides.front);
  // The lock: an iron plate, a brass boss, its keyhole.
  const l = sides.front.len / 2;
  block(K, sides.front, l - 0.19, l + 0.19, 0.44, 0.74, 0, 0.09, IRON_C, { stuff: SKIN.IRON });
  K.turn(sides.front.at(l, 0.6, 0.09), [0, 0, 1], [[0.1, 0], [0.095, 0.03, GOLD], [0.05, 0.045, shade(GOLD, 1.1)], [0, 0.045, shade(GOLD, 0.8)]], { sides: 10, stuff: SKIN.BRASS });
  K.box(-0.014, 0.55, HZ + 0.13, 0.014, 0.61, HZ + 0.139, 0x1c1410, { stuff: SKIN.DARK, skip: 'n' });
  // A lit window with shutters and flowers in either side, laid out as a full-size one and drawn at half.
  for (const w of [sides.right, sides.left]) {
    const big = new Wall(go([0, 0, 0], w.o, 2), w.u, w.len * 2);
    const at = { size: 0.5 };
    const z = w === sides.right ? w.len - 1.25 : 0.75;
    K.in([0, 0, 0], at, () => W.in([0, 0, 0], at, () => windowSet(K, W, big, z * 2, 1.93, 1, 0.92, { frame: BEAM, shutters: TEAL, flowers: true, glass: 0xffc866, seed: seed + 3, deep: -0.06 })));
  }
  goods(K, G, seed);
}

function sign(K, wall) {
  const [w, y0, y1, d] = [2.06, 0.82, 1.56, 0.05];
  const l = (wall.len - w) / 2;
  K.boards(wall.at(l, y0, d + 0.03), [w, 0, 0], [0, y1 - y0, 0], 3, 0.05, (k) => shade(0x5a3820, 0.95 + (k % 2) * 0.1), { skip: 'cnf', warp: 0.002 });
  for (const [a, b, c, e] of [[l - 0.07, l + w + 0.07, y0 - 0.07, y0], [l - 0.07, l + w + 0.07, y1, y1 + 0.07], [l - 0.07, l, y0, y1], [l + w, l + w + 0.07, y0, y1]]) block(K, wall, a, b, c, e, 0, 0.12, 0x2d1c10, { stuff: SKIN.WOOD, grain: b - a > 1 ? wall.u : UP });
  const px = 0.0625;
  const wide = (5 * 6 - 1) * px;
  K.letters('STORE', FONT, wall.at((wall.len - wide) / 2, y0 + 0.155, d + 0.03), wall.u, UP, px, 0xf0dfb2, { deep: 0.03 });
}

/** What shows when the lid is up: a tray of folded cloth, gold, a lamp of green spirit, a sack and a rolled chart. */
function goods(K, G, seed) {
  const y = 1.12;
  K.boards([-HX + 0.25, y, HZ - 0.25], [HX * 2 - 0.5, 0, 0], [0, 0, -HZ * 2 + 0.5], 5, 0.02, (k) => shade(0x5a3820, 0.9 + (k % 2) * 0.12), { skip: 'cnf' });
  for (let k = 0; k < 4; k++) {
    const e = k * 0.012;
    K.box(-0.98 + e, y + k * 0.085, -0.6 + e, -0.42 - e, y + 0.08 + k * 0.085, -0.02 - e, [0x3f7d79, 0xa8452f, 0xe8dcc0, 0x59a19a][k], { stuff: SKIN.CLOTH, skip: k ? 'n' : '' });
  }
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3 - r; k++) {
    const [x, z] = [-0.22 + k * 0.2 + r * 0.1, -0.33];
    const [a, b, h] = [0.085, 0.2, 0.09];
    const o = y + r * h;
    K.hexa([[x - a, o, z - b], [x + a, o, z - b], [x + a, o, z + b], [x - a, o, z + b], [x - a * 0.7, o + h, z - b * 0.88], [x + a * 0.7, o + h, z - b * 0.88], [x + a * 0.7, o + h, z + b * 0.88], [x - a * 0.7, o + h, z + b * 0.88]], shade(GOLD, 0.92 + hash3(r, k, seed, 730) * 0.14), { stuff: SKIN.BRASS, skip: 'n' });
  }
  for (const [r, h, yy] of [[0.13, 0.05, 0], [0.12, 0.05, 0.27]]) K.turn([0.72, y + yy, -0.34], 'y', [[r, 0], [r, h, 0x6a8f96], [0, h, 0x7da2a8]], { sides: 8, stuff: SKIN.IRON, smooth: false });
  G.turn([0.72, y + 0.05, -0.34], 'y', [[0.07, 0], [0.095, 0.08, 0x5dffb0], [0.09, 0.16, 0x8dffcb], [0.06, 0.22, 0x5dffb0]], { sides: 8 });
  for (let k = 0; k < 4; k++) K.rod([0.72 + Math.cos(k * 1.571 + 0.8) * 0.11, y + 0.04, -0.34 + Math.sin(k * 1.571 + 0.8) * 0.11], [0.72 + Math.cos(k * 1.571 + 0.8) * 0.11, y + 0.28, -0.34 + Math.sin(k * 1.571 + 0.8) * 0.11], 0.011, 0x6a8f96, { sides: 4, stuff: SKIN.IRON, ends: '' });
  K.in([0.72, y, 0.32], 0.6, () => sack(K, { r: 0.24, h: 0.46, seed }));
  K.rod([-0.92, y + 0.07, 0.4], [0.1, y + 0.07, 0.24], 0.065, 0xe8dcc0, { sides: 8, stuff: SKIN.CLOTH });
  K.rod([-0.5, y + 0.07, 0.334], [-0.38, y + 0.07, 0.315], 0.07, 0xa8452f, { sides: 8, stuff: SKIN.CLOTH, ends: '' });
}

/** The lid, hung at its back edge: a frame, two shingled slopes, boarded gables, straps to the hinges, a brass hasp. */
function lid(K, seed) {
  const [x, z0, z1, e, top] = [1.5, -0.15, 2.18, 0.12, 0.54];
  K.box(-x + 0.05, 0.005, z0 + 0.03, x - 0.05, 0.11, z1 - 0.03, BEAM, { stuff: SKIN.WOOD, skip: 'nf' });
  // Its underside, seen when it stands open.
  K.boards([-x + 0.05, 0.005, z0 + 0.03], [x * 2 - 0.1, 0, 0], [0, 0, z1 - z0 - 0.06], 7, 0.02, (k) => shade(0x7a5230, 0.9 + (k % 3) * 0.08), { skip: 'cnf' });
  const o = { row: 0.21, wide: 0.28, thick: 0.035, stuff: SKIN.WOOD };
  K.tiles([x, e, z1], [x, e, z0], [0, top - 0.02, z0], [0, top - 0.02, z1], ROOF, { ...o, seed });
  K.tiles([-x, e, z0], [-x, e, z1], [0, top - 0.02, z1], [0, top - 0.02, z0], ROOF, { ...o, seed: seed + 1 });
  K.bar([0, top, z0 - 0.03], [0, top, z1 + 0.05], 0.17, 0.09, 0x2f5f5c, { up: UP, stuff: SKIN.WOOD });
  for (const [z, n] of [[z1 - 0.04, 1], [z0 + 0.04, -1]]) {
    K.next();
    K.of(SKIN.WOOD, [1, 0, 0]).face([[-x + 0.06, 0.1, z], [x - 0.06, 0.1, z], [0, top - 0.02, z]], [0, 0, n], PLANK);
    K.of();
    for (const s of [-1, 1]) K.bar([s * (x - 0.02), 0.085, z + n * 0.05], [0, top - 0.055, z + n * 0.05], 0.08, 0.1, BEAM, { up: UP, stuff: SKIN.WOOD });
  }
  for (const s of [-1, 1]) {
    const w = 0.13;
    const at = s * 0.98;
    const h = (a) => e + ((x - Math.abs(a)) / x) * (top - e) + 0.03;
    // The strap runs up from the hinge and over the shingles.
    K.box(at - w, 0.0, z0 - 0.045, at + w, 0.13, z0 + 0.03, IRON_C, { stuff: SKIN.IRON });
    K.rod([at - w - 0.03, 0.0, z0 - 0.05], [at + w + 0.03, 0.0, z0 - 0.05], 0.045, IRON_DARK, { sides: 7, stuff: SKIN.IRON });
    K.hexa([[at - w, h(at - w) - 0.03, z0 - 0.045], [at + w, h(at + w) - 0.03, z0 - 0.045], [at + w, h(at + w) - 0.03, z0 + 0.62], [at - w, h(at - w) - 0.03, z0 + 0.62], [at - w, h(at - w) + 0.035, z0 - 0.045], [at + w, h(at + w) + 0.035, z0 - 0.045], [at + w, h(at + w) + 0.035, z0 + 0.62], [at - w, h(at - w) + 0.035, z0 + 0.62]], IRON_C, { stuff: SKIN.IRON });
    K.box(at - w, 0.1, z0 - 0.045, at + w, h(at + s * w), z0 - 0.02, IRON_C, { stuff: SKIN.IRON });
    for (const z of [0.12, 0.36]) K.orb([at, h(at) + 0.04, z], 0.035, GOLD, { rows: 3, sides: 6, stuff: SKIN.BRASS });
  }
  K.box(-0.15, -0.16, z1 - 0.02, 0.15, 0.2, z1 + 0.04, GOLD, { stuff: SKIN.BRASS });
  K.orb([0, -0.02, z1 + 0.045], [0.07, 0.07, 0.035], shade(GOLD, 0.8), { rows: 4, sides: 8, stuff: SKIN.BRASS });
}
