import { Joiner, SKIN, pieces } from './joinery.js';
import { IRON_C, IRON_DARK, OAK, OAK_DARK, barrel, bucket, lantern, sword, table } from './furnish.js';
import { DEVICE, Wall, ashlar, block, go, hash3, plaster, shade, timber } from './falenstineKit.js';

/**
 * The walk-in smithy, in metres with its door on +z: a stone footing, a timber frame filled with daub, seen from inside
 * as well as out, and a hipped roof of its own that lifts off while a hunter is within. The forge and the anvils are
 * separate pieces (placeSmithy in smithy.js), and the forge's flue comes up through the roof over it.
 */

const UP = [0, 1, 0];
const ROOFS = {
  teal: [0x1f6f66, 0x1a5c55, 0x277a70, 0x174e48],
  slate: [0x5c6370, 0x4f5663, 0x666e7c, 0x4a5160],
  rust: [0xa8452f, 0x93402c, 0xb5533a, 0x8a3826],
};
const RUBBLE = [0x8d8880, 0x7c776f, 0x98938a, 0x6e6a64];
const DAUB = 0xefe2c8;
const BEAM = 0x6a4328;
const DARK = 0x4a2e1c;
const [HW, HD, T, FLOOR, TOP] = [4.2, 3.2, 0.3, 0.2, 3];
/** The openings: the wall they are in, from and to along it (x or z), sill and head. */
const DOOR = [-1.1, 1.1, 0, 2.6];
const WINDOWS = [
  ['front', -3.2, -1.95], ['front', 1.95, 3.2], ['back', 0.7, 1.95],
  ['left', -2, -0.75], ['left', 0.6, 1.85], ['right', -2, -0.75], ['right', 0.6, 1.85],
].map(([side, a, b]) => [side, a, b, 1.2, 2.2]);

/** The hall's walls from without and from within, their openings cut. */
function walls() {
  const [w, d] = [HW - T, HD - T];
  const L = {
    front: [new Wall([-HW, 0, HD], [1, 0, 0], HW * 2), (x) => x + HW, new Wall([w, 0, d], [-1, 0, 0], w * 2), (x) => w - x],
    back: [new Wall([HW, 0, -HD], [-1, 0, 0], HW * 2), (x) => HW - x, new Wall([-w, 0, -d], [1, 0, 0], w * 2), (x) => x + w],
    right: [new Wall([HW, 0, HD], [0, 0, -1], HD * 2), (z) => HD - z, new Wall([w, 0, -d], [0, 0, 1], d * 2), (z) => z + d],
    left: [new Wall([-HW, 0, -HD], [0, 0, 1], HD * 2), (z) => z + HD, new Wall([-w, 0, d], [0, 0, -1], d * 2), (z) => d - z],
  };
  for (const [side, a, b, y0, y1] of [['front', ...DOOR], ...WINDOWS]) for (const k of [0, 2]) {
    const l = [L[side][k + 1](a), L[side][k + 1](b)].sort((p, q) => p - q);
    L[side][k].hole(l[0], y0, l[1], y1);
  }
  return L;
}

/** A box given along a wall's own axis (x for front and back, z for the sides) and through its thickness. */
function through(K, side, a, b, y0, y1, out, color, o = {}) {
  const z = side === 'front' || side === 'back';
  const s = side === 'front' || side === 'right' ? 1 : -1;
  const [p, q] = [s * ((z ? HD : HW) + out), s * ((z ? HD : HW) - T - out)].sort((m, n) => m - n);
  if (z) K.box(a, y0, p, b, y1, q, color, o);
  else K.box(p, y0, a, q, y1, b, color, o);
}

export function buildSmithyHall(seed = 11, roofKind = 'teal', scale = 1) {
  const [K, G, R] = [new Joiner(seed), new Joiner(seed), new Joiner(seed + 1)];
  G.foot = 1;
  G.vary = 0;
  const at = { size: scale };
  K.in([0, 0, 0], at, () => G.in([0, 0, 0], at, () => hall(K, G, seed)));
  R.in([0, 0, 0], at, () => roof(R, seed, ROOFS[roofKind] || ROOFS.teal));
  return { body: pieces(K, G), roof: pieces(R) };
}

function hall(K, G, seed) {
  const L = walls();
  // Boards front to back, butted here and there, over a stone sill.
  const n = 16;
  const wide = (HW * 2 - T * 2) / n;
  for (let k = 0; k < n; k++) {
    const x = -HW + T + k * wide;
    const cut = -HD + T + 1.2 + hash3(k, 1, seed, 720) * 3.4;
    for (const [z0, z1, q] of [[-HD + T, cut, 0], [cut, HD - T, 1]]) {
      K.next();
      const c = shade([0x9a6a3c, 0x8a5c32, 0xa47444][(k * 2 + q) % 3], 0.95 + hash3(k, q, seed, 721) * 0.1);
      const y = FLOOR - hash3(k, q, seed, 722) * 0.008;
      K.of(SKIN.WOOD, [0, 0, 1]).face([[x + 0.006, y, z1 - 0.005], [x + wide - 0.006, y, z1 - 0.005], [x + wide - 0.006, y, z0 + 0.005], [x + 0.006, y, z0 + 0.005]], UP, c, { rims: [1, 1, 1, 1] });
    }
  }
  K.next();
  K.of(SKIN.DARK).face([[-HW, FLOOR - 0.02, HD], [HW, FLOOR - 0.02, HD], [HW, FLOOR - 0.02, -HD], [-HW, FLOOR - 0.02, -HD]], UP, 0x2a1c12);
  K.of();
  // The threshold and a worn step before it.
  K.box(DOOR[0], 0, HD - T, DOOR[1], FLOOR + 0.015, HD + 0.02, 0x8d8880, { stuff: SKIN.STONE, skip: 'n' });
  for (let k = 0; k < 3; k++) K.box(-1.32 + k * 0.88, 0, HD + 0.02, -1.32 + (k + 1) * 0.88 - 0.012, 0.1 + (k === 1 ? -0.006 : 0), HD + 0.48, RUBBLE[k], { stuff: SKIN.STONE, skip: 'na' });

  for (const [side, [out, , within]] of Object.entries(L)) {
    const q = { front: 1, back: 2, left: 3, right: 4 }[side];
    ashlar(K, out, 0, 0.8, { row: 0.27, long: 0.62, tones: RUBBLE, mortar: 0x4e4a45, seed: seed + q, out: 0.05, gap: 0.03 });
    ashlar(K, within, FLOOR, 0.8, { row: 0.3, long: 0.7, tones: RUBBLE.map((c) => shade(c, 0.92)), mortar: 0x4e4a45, seed: seed + q + 5, out: 0.03, gap: 0.03 });
    for (const [wall, o] of [[out, 0.05], [within, 0.04]]) {
      plaster(K, wall, 0.8, TOP, shade(DAUB, wall === out ? 1 : 0.94));
      const door = side === 'front' ? wall.holes[0] : null;
      const m = wall.len;
      // Sill beam, a rail under the plate, posts at the corners and between, braces in the end panels.
      for (const [a, b] of door ? [[0, door[0]], [door[2], m]] : [[0, m]]) timber(K, wall, [a, 0.86], [b, 0.86], 0.14, o + 0.01, BEAM);
      timber(K, wall, [0, 2.86], [m, 2.86], 0.26, o + 0.015, shade(BEAM, 0.95));
      const edge = wall === out ? 0.13 : 0.06;
      for (const l of [edge, m - edge]) timber(K, wall, [l, 0.93], [l, 2.73], wall === out ? 0.26 : 0.12, o, shade(BEAM, 1.04));
      const mid = side === 'front' ? [] : side === 'back' ? [m * 0.34, m * 0.67] : [m / 2];
      for (const l of mid) timber(K, wall, [l, 0.93], [l, 2.73], 0.2, o, shade(BEAM, 0.98));
      if (wall === out) {
        for (const h of wall.holes) if (h !== door) for (const l of [h[0] - 0.12, h[2] + 0.12]) timber(K, wall, [l, 0.93], [l, 2.73], 0.14, o - 0.01, shade(BEAM, 1.08));
        if (side === 'back') for (const [a, b] of [[0.3, m * 0.34 - 0.12], [m - 0.3, m * 0.67 + 0.12]]) timber(K, wall, [a, 0.95], [b, 2.7], 0.13, o - 0.015, shade(BEAM, 1.08));
      }
    }
  }
  // The wall's top, which shows when the roof is off: a plate of heavy timber.
  for (const [x0, z0, x1, z1] of [[-HW, HD - T, HW, HD], [-HW, -HD, HW, -HD + T], [-HW, -HD + T, -HW + T, HD - T], [HW - T, -HD + T, HW, HD - T]]) {
    K.next();
    K.of(SKIN.WOOD, x1 - x0 > 1 ? [1, 0, 0] : [0, 0, 1]).face([[x0, TOP, z1], [x1, TOP, z1], [x1, TOP, z0], [x0, TOP, z0]], UP, shade(BEAM, 1.05), { rims: [1, 1, 1, 1] });
  }
  K.of();
  // Window frames through the wall, with a bar and a cross-bar of iron.
  for (const [side, a, b, y0, y1] of WINDOWS) {
    const m = (a + b) / 2;
    const z = side === 'front' || side === 'back';
    const v = (side === 'front' || side === 'right' ? 1 : -1) * ((z ? HD : HW) - T / 2);
    through(K, side, a - 0.1, b + 0.1, y0 - 0.1, y0, 0.12, DARK, { stuff: SKIN.WOOD });
    through(K, side, a - 0.1, b + 0.1, y1, y1 + 0.11, 0.08, DARK, { stuff: SKIN.WOOD });
    for (const [p, q] of [[a - 0.08, a], [b, b + 0.08]]) through(K, side, p, q, y0, y1, 0.07, shade(DARK, 1.1), { stuff: SKIN.WOOD, grain: UP, skip: 'nf' });
    for (const s of [m - 0.3, m, m + 0.3]) {
      const p = z ? [s, y0, v] : [v, y0, s];
      K.bar(p, go(p, UP, y1 - y0), 0.035, 0.035, IRON_C, { stuff: SKIN.IRON, skip: 'nf' });
    }
    K.bar(z ? [a, (y0 + y1) / 2, v] : [v, (y0 + y1) / 2, a], z ? [b, (y0 + y1) / 2, v] : [v, (y0 + y1) / 2, b], 0.045, 0.045, IRON_C, { stuff: SKIN.IRON, skip: 'nf' });
  }
  // The doorway: squared posts, a cambered head, iron hooks where the doors hang in winter.
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [DOOR[0] - 0.2, DOOR[0]] : [DOOR[1], DOOR[1] + 0.2];
    through(K, 'front', a, b, 0, 2.6, 0.1, DARK, { stuff: SKIN.WOOD, grain: UP, skip: 'nf' });
    K.bar([s * 1.1, 2.12, HD - T / 2], [s * 0.66, 2.6, HD - T / 2], 0.2, 0.14, shade(DARK, 1.15), { up: [0, 0, 1], stuff: SKIN.WOOD });
    for (const y of [0.75, 2.0]) K.box(s * 1.2 - 0.05, y, HD + 0.1, s * 1.2 + 0.05, y + 0.08, HD + 0.16, IRON_DARK, { stuff: SKIN.IRON });
    K.in([s * 1.62, 1.98, HD + 0.3], 0, () => {
      K.bar([0, 0.44, -0.28], [0, 0.44, 0.02], 0.035, 0.035, IRON_DARK, { stuff: SKIN.IRON });
      K.bar([0, 0.36, 0], [0, 0.44, 0], 0.02, 0.02, IRON_DARK, { stuff: SKIN.IRON, skip: 'nf' });
    });
    K.in([s * 1.62, 2.0, HD + 0.3], 0, () => G.in([s * 1.62, 2.0, HD + 0.3], 0, () => lantern(K, G, { w: 0.2, h: 0.32, ring: false })));
  }
  through(K, 'front', DOOR[0] - 0.32, DOOR[1] + 0.32, 2.6, 2.82, 0.12, DARK, { stuff: SKIN.WOOD });
  // The sign over it: an anvil and hammer on a board.
  K.box(-0.72, 2.6, HD + 0.13, 0.72, 2.99, HD + 0.19, shade(DARK, 1.3), { stuff: SKIN.WOOD });
  for (const y of [2.57, 2.96]) K.box(-0.76, y, HD + 0.12, 0.76, y + 0.04, HD + 0.21, IRON_C, { stuff: SKIN.IRON });
  K.in([0, 2.795, HD + 0.2], 0, () => DEVICE.anvil(K, 0.36));
  for (const x of [-0.5, 0.5]) horseshoe(K, [x, 2.79, HD + 0.2], 0.1);

  // Within: bars of metal on a pallet, crossed row on row.
  K.in([3.15, FLOOR, -2.35], 0, () => {
    for (const z of [-0.28, 0.28]) K.box(-0.62, 0, z - 0.05, 0.62, 0.1, z + 0.05, OAK_DARK, { stuff: SKIN.WOOD, skip: 'n' });
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4 - (r > 2 ? 1 : 0); k++) {
      const y = 0.1 + r * 0.1;
      const c = [0xb7c0c8, 0x8d969e, 0xb8743a, 0xa3abb3][(r + (k > 1 ? 1 : 0)) % 4];
      const o = { stuff: SKIN.IRON, skip: 'n' };
      if (r % 2) K.hexa(ingot(-0.42 + k * 0.28, y, 0, 0.12, 0.38), c, o);
      else K.hexa(ingot(0, y, -0.3 + k * 0.2, 0.55, 0.085), c, o);
    }
  });
  // The workbench on the back wall, with a vice, tongs, a hammer and a blade half done.
  K.in([1.15, FLOOR, -2.5], 0, () => {
    table(K, { w: 2.1, d: 0.66, h: 0.84, wood: 0x8a5a33, thick: 0.08, boards: 3 });
    K.box(-0.86, 0.84, 0.05, -0.62, 1.06, 0.27, IRON_C, { stuff: SKIN.IRON, skip: 'n' });
    K.box(-0.86, 0.94, 0.3, -0.62, 1.08, 0.37, 0x6b727c, { stuff: SKIN.IRON });
    K.rod([-0.74, 0.96, 0.27], [-0.74, 0.96, 0.5], 0.022, 0x8d969e, { sides: 5, stuff: SKIN.IRON });
    K.bar([-0.84, 0.96, 0.48], [-0.64, 0.96, 0.48], 0.02, 0.02, 0x8d969e, { stuff: SKIN.IRON });
    K.in([-0.35, 0.86, 0.02], { roll: -Math.PI / 2, yaw: 0.1 }, () => sword(K, { len: 0.95, wide: 0.09, hilt: 0xb8743a }));
    K.bar([0.3, 0.875, 0.2], [0.72, 0.875, 0.08], 0.035, 0.035, OAK, { stuff: SKIN.WOOD });
    K.box(0.66, 0.84, -0.02, 0.78, 0.94, 0.2, 0x8d969e, { stuff: SKIN.IRON, skip: 'n' });
    K.hexa(ingot(0.35, 0.84, -0.17, 0.2, 0.07), 0xb8743a, { stuff: SKIN.BRASS, skip: 'n' });
    K.hexa(ingot(0.85, 0.84, -0.2, 0.12, 0.06), 0xb7c0c8, { stuff: SKIN.IRON, skip: 'n' });
  });
  // The quench trough by the right-hand wall, a bucket beside it.
  K.in([3.35, FLOOR, 1.6], 0, () => {
    const [x, z, h, c] = [0.36, 0.7, 0.5, 0x7a5230];
    for (const s of [-1, 1]) {
      K.box(s * x - 0.035, 0.06, -z, s * x + 0.035, h, z, shade(c, 1 + s * 0.05), { stuff: SKIN.WOOD });
      K.box(-x, 0.06, s * z - 0.035, x, h, s * z + 0.035, shade(c, 0.94), { stuff: SKIN.WOOD });
      K.box(-x - 0.05, 0.1, s * 0.4 - 0.03, -x - 0.034, h + 0.01, s * 0.4 + 0.03, IRON_C, { stuff: SKIN.IRON });
      K.box(-x, 0, s * 0.5 - 0.06, x, 0.08, s * 0.5 + 0.06, OAK_DARK, { stuff: SKIN.WOOD, skip: 'n' });
    }
    K.next();
    K.of(SKIN.ICE).face([[-x, h - 0.1, z], [x, h - 0.1, z], [x, h - 0.1, -z], [-x, h - 0.1, -z]], UP, 0x35607e);
    K.of();
    K.in([-0.12, 0, -0.98], 0.4, () => bucket(K, { r: 0.15, h: 0.27, fill: 0x3a6f9a }));
  });
  // The coal bin in the front corner, heaped, a shovel stood in it.
  K.in([-3.35, FLOOR, 2.1], 0, () => {
    const [x, z] = [0.45, 0.62];
    for (const s of [-1, 1]) {
      K.boards(s > 0 ? [-x, 0, z] : [x, 0, -z], [s * x * 2, 0, 0], [0, 0.56, 0], 3, 0.05, (k) => shade(DARK, 1.15 + (k % 2) * 0.15), { both: true, skip: 'nf' });
      K.boards(s > 0 ? [x, 0, z] : [-x, 0, -z], [0, 0, -s * z * 2], [0, 0.56, 0], 3, 0.05, (k) => shade(DARK, 1.1 + (k % 2) * 0.15), { both: true, skip: 'nf' });
      for (const q of [-1, 1]) K.box(s * x - 0.05, 0, q * z - 0.05, s * x + 0.05, 0.62, q * z + 0.05, shade(DARK, 0.95), { stuff: SKIN.WOOD, skip: 'n' });
    }
    K.next();
    K.of(SKIN.DARK).face([[-x, 0.42, z], [x, 0.42, z], [x, 0.42, -z], [-x, 0.42, -z]], UP, 0x17171b);
    K.of();
    for (let k = 0; k < 13; k++) K.chunk([(hash3(k, 1, 1, 723) - 0.5) * 0.7, 0.45 + hash3(k, 2, 1, 723) * 0.1, (hash3(k, 3, 1, 723) - 0.5) * 1.02], 0.13 + hash3(k, 4, 1, 723) * 0.05, k % 3 ? 0x1f1f24 : 0x2c2a2e, { n: 5, seed: k, stuff: SKIN.STONE });
    K.rod([0.2, 0.5, 0.1], [0.42, 1.35, 0.35], 0.02, OAK, { sides: 5, stuff: SKIN.WOOD });
  });
  // The rack on the left-hand wall: tongs, hammers, a rasp; a half barrel of finished blades under the window.
  const rack = L.left[2];
  const l0 = HD - T - 0.4;
  block(K, rack, l0 - 0.72, l0 + 0.52, 1.72, 1.82, 0.03, 0.1, OAK_DARK, { stuff: SKIN.WOOD, skip: 'a' });
  for (let k = 0; k < 5; k++) {
    const l = l0 - 0.6 + k * 0.25;
    const P = (a, y) => rack.at(l + a, y, 0.12);
    if (k % 2) {
      K.bar(P(0, 1.78), P(0, 1.28), 0.032, 0.032, OAK, { stuff: SKIN.WOOD });
      const h = rack.at(l - 0.09, 1.22, 0.07);
      K.box(h[0], h[1], h[2] - 0.18, h[0] + 0.1, h[1] + 0.09, h[2], [0x8d969e, 0xb7c0c8][k >> 1], { stuff: SKIN.IRON });
    } else for (const s of [-1, 1]) {
      K.bar(P(s * 0.04, 1.78), P(-s * 0.014, 1.34), 0.022, 0.02, 0x6b727c, { stuff: SKIN.IRON });
      K.bar(P(-s * 0.014, 1.34), P(s * 0.045, 1.16), 0.024, 0.024, 0x6b727c, { stuff: SKIN.IRON });
    }
  }
  K.in([-3.55, FLOOR, 0.95], 0, () => {
    barrel(K, { r: 0.25, h: 0.52, lid: 0x2a1c12, sides: 10, bung: false });
    for (let k = 0; k < 4; k++) K.in([Math.cos(k * 1.7) * 0.1, 1.18 + (k % 2) * 0.05, Math.sin(k * 1.7) * 0.1], { roll: Math.PI + (k - 1.5) * 0.12, yaw: k }, () => sword(K, { len: 0.95, wide: 0.08, hilt: k % 2 ? 0xd9a94a : 0x8d969e }));
  });
  for (let k = 0; k < 4; k++) horseshoe(K, [2.35 + (k % 2) * 0.3, 1.45 + (k >> 1) * 0.36, -HD + T + 0.03], 0.1);
}

/** The eight corners of a bar cast with sloping sides, `a` by `b` across the half. */
const ingot = (x, y, z, a, b, h = 0.09) => [[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b], [x - a * 0.88, y + h, z - b * 0.72], [x + a * 0.88, y + h, z - b * 0.72], [x + a * 0.88, y + h, z + b * 0.72], [x - a * 0.88, y + h, z + b * 0.72]];

function horseshoe(K, [x, y, z], r) {
  K.line([-2.5, -1.7, -0.85, 0, 0.85, 1.7, 2.5].map((a) => [x + Math.sin(a) * r, y - Math.cos(a) * r, z]), r * 0.2, 0x9aa3ab, { sides: 4, stuff: SKIN.IRON });
}

/** The hipped cap: four tiled slopes to a ridge, boards and rafters beneath, the flue through it. */
function roof(K, seed, tones) {
  const [x, z, r, y] = [4.6, 3.6, 1.35, 2.25];
  const E = [[-x, 0.06, z], [x, 0.06, z], [x, 0.06, -z], [-x, 0.06, -z]];
  const [A, B] = [[-r, y, 0], [r, y, 0]];
  const o = { row: 0.36, wide: 0.46, thick: 0.05, stuff: SKIN.CLAY };
  K.tiles(E[0], E[1], B, A, tones, { ...o, seed: seed + 1 });
  K.tiles(E[1], E[2], B, B, tones, { ...o, seed: seed + 2 });
  K.tiles(E[2], E[3], A, B, tones, { ...o, seed: seed + 3 });
  K.tiles(E[3], E[0], A, A, tones, { ...o, seed: seed + 4 });
  // Ridge and hips under rounded tiles.
  const cap = shade(tones[0], 0.72);
  for (const [k, q] of [[0, A], [1, B], [2, B], [3, A]]) K.bar(go(E[k], UP, 0.06), go(q, UP, 0.07), 0.22, 0.1, cap, { up: UP, stuff: SKIN.CLAY });
  K.bar([-r - 0.12, y + 0.07, 0], [r + 0.12, y + 0.07, 0], 0.26, 0.14, shade(cap, 1.1), { up: UP, stuff: SKIN.CLAY });
  // Under the eaves: a fascia, the boards, the ends of the rafters.
  for (let k = 0; k < 4; k++) {
    const [p, q] = [E[k], E[(k + 1) % 4]];
    K.bar([p[0], 0.0, p[2]], [q[0], 0.0, q[2]], 0.09, 0.15, DARK, { up: UP, stuff: SKIN.WOOD });
    const along = k % 2 ? 6 : 8;
    for (let j = 1; j < along; j++) {
      const t = j / along;
      const P = [p[0] + (q[0] - p[0]) * t, -0.02, p[2] + (q[2] - p[2]) * t];
      const inward = k === 0 ? [0, 0, -0.55] : k === 1 ? [-0.55, 0, 0] : k === 2 ? [0, 0, 0.55] : [0.55, 0, 0];
      K.bar(P, [P[0] + inward[0], 0.02, P[2] + inward[2]], 0.1, 0.12, shade(DARK, 1.3), { up: UP, stuff: SKIN.WOOD, skip: 'nf' });
    }
  }
  K.next();
  K.of(SKIN.WOOD, [1, 0, 0]).face([[-x, 0.045, z], [x, 0.045, z], [x, 0.045, -z], [-x, 0.045, -z]], [0, -1, 0], shade(DARK, 0.8));
  K.of();
  // The flue: stone laid round, a lead flashing, a cap on four feet.
  const [fx, fz, h] = [-1.9, -1.95, 0.45];
  const F = [new Wall([fx - h, 0, fz + h], [1, 0, 0], h * 2), new Wall([fx + h, 0, fz - h], [-1, 0, 0], h * 2), new Wall([fx + h, 0, fz + h], [0, 0, -1], h * 2), new Wall([fx - h, 0, fz - h], [0, 0, 1], h * 2)];
  F.forEach((f, k) => {
    ashlar(K, f, 0.7, 2.72, { row: 0.23, long: 0.46, tones: RUBBLE, mortar: 0x4e4a45, seed: seed + k, out: 0.025, gap: 0.022 });
  });
  K.box(fx - h - 0.08, 2.72, fz - h - 0.08, fx + h + 0.08, 2.84, fz + h + 0.08, 0x7c776f, { stuff: SKIN.STONE });
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(fx + a * 0.36 - 0.07, 2.84, fz + b * 0.36 - 0.07, fx + a * 0.36 + 0.07, 2.94, fz + b * 0.36 + 0.07, 0x6e6a64, { stuff: SKIN.STONE, skip: 'nf' });
  K.box(fx - 0.3, 2.84, fz - 0.3, fx + 0.3, 2.86, fz + 0.3, 0x1c1a1a, { stuff: SKIN.DARK, skip: 'n' });
  K.box(fx - h - 0.06, 2.94, fz - h - 0.06, fx + h + 0.06, 3.01, fz + h + 0.06, 0x8d8880, { stuff: SKIN.STONE });
}
