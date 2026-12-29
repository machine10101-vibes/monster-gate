import { Joiner, SKIN, pieces } from './joinery.js';
import { BRASS_C, FIRE, IRON_C, IRON_DARK, OAK, OAK_DARK, PALE, banner, barrel, book, candle, flame, lantern, shield, sword, table } from './furnish.js';
import { DEVICE, GOLD, Wall, ashlar, block, go, hangingSign, hash3, onWall, plaster, shade, timber } from './falenstineKit.js';
import { HIRE_SPOTS } from '../data/hirelings.js';

/**
 * The Fourth Chair, Gilantre's tavern, in metres with its door on +z: a stone footing under a timber frame and warm plaster,
 * leaded windows, and a hipped roof of its own that lifts off while a hunter is within. The hunters for hire stand on
 * a step along the back wall, each under the colours of their class; the bar is to their right, the hearth to their left.
 */

const UP = [0, 1, 0];
export const TAVERN_SIZE = { w: 11.8, d: 6.8, wall: 3.2, doorHalf: 1.05, wallThick: 0.3 };
const [HW, HD, T, FLOOR, TOP] = [TAVERN_SIZE.w / 2, TAVERN_SIZE.d / 2, TAVERN_SIZE.wallThick, 0.2, TAVERN_SIZE.wall];
/** The step the hunters for hire stand on, and what else is in the room (x and z are the middle, hw and hd half its size). */
export const DAIS = { x0: -1.65, x1: 5.6, z0: -3.1, z1: -1.5, h: 0.14 };
export const BAR = { x: -3.95, z: -1.25, hw: 1.6, hd: 0.27, h: 1.04 };
export const HEARTH = { x: 5.2, z: 0.62, hw: 0.42, hd: 0.95 };
export const TABLES = [{ x: -3.5, z: 1.5, w: 2.5 }, { x: 2.75, z: 1.62, w: 2.2 }];
export const KEEPER = { x: -3.9, z: -2.05 };

const RUBBLE = [0x968f84, 0x857e74, 0xa19a8e, 0x777067];
const PLASTER = 0xf0e0bd;
const BEAM = 0x5c3a22;
const DARK = 0x42291a;
const CLAY = [0x8f3f2c, 0x7f3626, 0x9f4a34, 0x733022];
const PANE = 0xffc768;
const DOOR = [-1.05, 1.05, 0, 2.55];
const WINDOWS = [
  ['front', -4.75, -3.45], ['front', -2.9, -1.75], ['front', 1.75, 2.9], ['front', 3.45, 4.75],
  ['left', 0.1, 1.5], ['right', -2.35, -1.05],
].map(([side, a, b]) => [side, a, b, 1.15, 2.3]);
/** The colours they stand under. */
export const COLOURS = { warrior: 0x9c2f2a, paladin: 0xd9b24a, ranger: 0x3f7a3c, mage: 0x3b52a8, rogue: 0x4a3a5c };

/** The walls from without and from within, their openings cut. */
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

export function buildTavernHall(seed = 23, scale = 1) {
  const [K, G, W, R] = [new Joiner(seed), new Joiner(seed), new Joiner(seed), new Joiner(seed + 1)];
  G.foot = 1;
  G.vary = 0;
  W.foot = 1;
  W.vary = 0;
  const at = { size: scale };
  K.in([0, 0, 0], at, () => G.in([0, 0, 0], at, () => W.in([0, 0, 0], at, () => { shell(K, G, W, seed); room(K, G, seed); })));
  R.in([0, 0, 0], at, () => { roof(R, seed); R.in([0, -TOP, 0], 0, () => porch(R, seed)); });
  return { body: pieces(K, G, W), roof: pieces(R) };
}

function shell(K, G, W, seed) {
  const L = walls();
  // Broad boards across the room, butted here and there, worn pale up the middle from the door.
  const n = 15;
  const wide = (HD * 2 - T * 2) / n;
  for (let k = 0; k < n; k++) {
    const z = -HD + T + k * wide;
    const cuts = [-HW + T, -2.6 + hash3(k, 1, seed, 730) * 2.4, 1.6 + hash3(k, 2, seed, 730) * 2.4, HW - T];
    for (let q = 0; q < 3; q++) {
      K.next();
      const y = FLOOR - hash3(k, q, seed, 731) * 0.008;
      const worn = q === 1 && z > -1.5 ? 1.12 : 1;
      const c = shade([0x8d5e36, 0x7d512d, 0x97683d][(k * 2 + q) % 3], (0.95 + hash3(k, q, seed, 732) * 0.1) * worn);
      const [x0, x1] = [cuts[q] + 0.005, cuts[q + 1] - 0.005];
      K.of(SKIN.WOOD, [1, 0, 0]).face([[x0, y, z + wide - 0.006], [x1, y, z + wide - 0.006], [x1, y, z + 0.006], [x0, y, z + 0.006]], UP, c, { rims: [1, 1, 1, 1] });
    }
  }
  K.next();
  K.of(SKIN.DARK).face([[-HW, FLOOR - 0.02, HD], [HW, FLOOR - 0.02, HD], [HW, FLOOR - 0.02, -HD], [-HW, FLOOR - 0.02, -HD]], UP, 0x24170e);
  K.of();
  K.box(DOOR[0], 0, HD - T, DOOR[1], FLOOR + 0.015, HD + 0.02, 0x968f84, { stuff: SKIN.STONE, skip: 'n' });
  for (let k = 0; k < 3; k++) K.box(-1.4 + k * 0.935, 0, HD + 0.02, -1.4 + (k + 1) * 0.935 - 0.012, 0.1 + (k === 1 ? -0.008 : 0), HD + 0.62, RUBBLE[k], { stuff: SKIN.STONE, skip: 'na' });

  for (const [side, [out, , within]] of Object.entries(L)) {
    const q = { front: 1, back: 2, left: 3, right: 4 }[side];
    ashlar(K, out, 0, 0.95, { row: 0.3, long: 0.68, tones: RUBBLE, mortar: 0x544f48, seed: seed + q, out: 0.06, gap: 0.03 });
    plaster(K, out, 0.95, TOP, PLASTER);
    // Within: boards to the height of a chair's back, plaster over them.
    plaster(K, within, 0.95, TOP, shade(PLASTER, 0.95));
    plaster(K, within, 0, 0.95, 0x2c1c11);
    const wide2 = within.len / Math.round(within.len / 0.3);
    for (let l = 0; l < within.len - 0.01; l += wide2) {
      if (within.holes.some((h) => h[1] < 0.5 && l + wide2 > h[0] && l < h[2])) continue;
      block(K, within, l + 0.005, l + wide2 - 0.005, FLOOR, 0.98, 0, 0.025, shade(0x7a4e2c, 0.93 + hash3(Math.round(l * 9), q, seed, 733) * 0.14), { stuff: SKIN.WOOD, grain: UP, skip: 'an' });
    }
    for (const [wall, o] of [[out, 0.06], [within, 0.045]]) {
      const door = side === 'front' ? wall.holes[0] : null;
      const m = wall.len;
      for (const [a, b] of door ? [[0, door[0]], [door[2], m]] : [[0, m]]) timber(K, wall, [a, 1.02], [b, 1.02], 0.13, o + 0.01, BEAM);
      timber(K, wall, [0, TOP - 0.14], [m, TOP - 0.14], 0.28, o + 0.015, shade(BEAM, 0.95));
      const edge = wall === out ? 0.13 : 0.06;
      for (const l of [edge, m - edge]) timber(K, wall, [l, 1.08], [l, TOP - 0.28], wall === out ? 0.26 : 0.12, o, shade(BEAM, 1.05));
      for (const h of wall.holes) if (h !== door) for (const l of [h[0] - 0.1, h[2] + 0.1]) timber(K, wall, [l, 1.08], [l, TOP - 0.28], 0.13, o - 0.01, shade(BEAM, 1.08));
      if (wall !== out) continue;
      if (side === 'back') {
        for (let k = 1; k < 6; k++) timber(K, wall, [(m * k) / 6, 1.08], [(m * k) / 6, TOP - 0.28], 0.18, o, shade(BEAM, 0.98));
        for (const [a, b] of [[0.3, m / 6 - 0.12], [m - 0.3, (m * 5) / 6 + 0.12], [m / 2 - 0.12, m / 3 + 0.12], [m / 2 + 0.12, (m * 2) / 3 - 0.12]]) timber(K, wall, [a, 1.1], [b, TOP - 0.3], 0.12, o - 0.015, shade(BEAM, 1.08));
      } else if (side === 'left' || side === 'right') {
        const h = wall.holes[0];
        const [a, b] = h[0] > m - h[2] ? [0.3, h[0] - 0.25] : [m - 0.3, h[2] + 0.25];
        timber(K, wall, [a, 1.1], [(a + b) / 2, TOP - 0.3], 0.12, o - 0.015, shade(BEAM, 1.08));
        timber(K, wall, [b, 1.1], [(a + b) / 2, TOP - 0.3], 0.12, o - 0.015, shade(BEAM, 1.1));
      }
    }
  }
  for (const [x0, z0, x1, z1] of [[-HW, HD - T, HW, HD], [-HW, -HD, HW, -HD + T], [-HW, -HD + T, -HW + T, HD - T], [HW - T, -HD + T, HW, HD - T]]) {
    K.next();
    K.of(SKIN.WOOD, x1 - x0 > 1 ? [1, 0, 0] : [0, 0, 1]).face([[x0, TOP, z1], [x1, TOP, z1], [x1, TOP, z0], [x0, TOP, z0]], UP, shade(BEAM, 1.05), { rims: [1, 1, 1, 1] });
  }
  K.of();

  // Leaded windows in deep frames, a box of flowers under each in front.
  for (const [side, a, b, y0, y1] of WINDOWS) {
    const z = side === 'front';
    const s = side === 'left' ? -1 : 1;
    const v = s * ((z ? HD : HW) - T / 2);
    const P = (l, y, d = 0) => (z ? [l, y, v + d] : [v + d, y, l]);
    through(K, side, a - 0.12, b + 0.12, y0 - 0.1, y0, 0.12, DARK, { stuff: SKIN.WOOD });
    through(K, side, a - 0.1, b + 0.1, y1, y1 + 0.11, 0.08, DARK, { stuff: SKIN.WOOD });
    for (const [p, q] of [[a - 0.08, a], [b, b + 0.08]]) through(K, side, p, q, y0, y1, 0.07, shade(DARK, 1.12), { stuff: SKIN.WOOD, grain: UP, skip: 'nf' });
    W.next();
    for (const d of [-0.012, 0.012]) W.of(SKIN.BARE).face([P(a, y0, d), P(b, y0, d), P(b, y1, d), P(a, y1, d)], z ? [0, 0, d] : [d, 0, 0], PANE);
    const m = (a + b) / 2;
    K.bar(P(m, y0), P(m, y1), 0.07, 0.09, DARK, { stuff: SKIN.WOOD, skip: 'nf' });
    K.bar(P(a, y1 - 0.38), P(b, y1 - 0.38), 0.06, 0.08, DARK, { stuff: SKIN.WOOD, skip: 'nf' });
    // The leads cross each light on the slant.
    for (const [p, q] of [[a, m], [m, b]]) for (const [e, f] of [[y0, y1 - 0.38]]) for (let k = 0; k < 4; k++) {
      const [w, h] = [q - p, f - e];
      const t = (k + 0.5) / 4;
      for (const flip of [0, 1]) {
        const X = (u) => (flip ? q - u * w : p + u * w);
        const c = t * 2;
        const [u0, v0, u1, v1] = c <= 1 ? [0, c, c, 0] : [c - 1, 1, 1, c - 1];
        K.bar(P(X(u0), e + v0 * h), P(X(u1), e + v1 * h), 0.016, 0.034, 0x4a4238, { stuff: SKIN.IRON, skip: 'nf' });
      }
    }
    if (z) {
      K.box(a - 0.02, y0 - 0.3, HD + 0.06, b + 0.02, y0 - 0.1, HD + 0.34, 0x6e4527, { stuff: SKIN.WOOD });
      K.box(a + 0.02, y0 - 0.11, HD + 0.09, b - 0.02, y0 - 0.085, HD + 0.31, 0x3a271a, { stuff: SKIN.STONE });
      const count = Math.round((b - a) / 0.13);
      for (let k = 0; k < count; k++) {
        const x = a + 0.06 + ((b - a - 0.12) * k) / (count - 1);
        const [y, d] = [y0 + 0.02 + hash3(k, 1, seed, 734) * 0.09, HD + 0.14 + hash3(k, 2, seed, 734) * 0.12];
        K.chunk([x, y0 - 0.05, d], 0.085, k % 2 ? 0x3f7a35 : 0x4f8c3f, { n: 5, seed: k, stuff: SKIN.LEAF });
        K.orb([x, y, d], 0.045, [0xd8433a, 0xf2c14a, 0xf4ead2, 0xd8433a][k % 4], { rows: 3, sides: 6, stuff: SKIN.LEAF });
      }
    }
  }

  // The doorway: squared posts under a cambered head and a small tiled porch, its two leaves folded back outside.
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [DOOR[0] - 0.2, DOOR[0]] : [DOOR[1], DOOR[1] + 0.2];
    through(K, 'front', a, b, 0, DOOR[3], 0.1, DARK, { stuff: SKIN.WOOD, grain: UP, skip: 'nf' });
    K.bar([s * DOOR[1], 2.1, HD - T / 2], [s * 0.62, DOOR[3], HD - T / 2], 0.2, 0.14, shade(DARK, 1.15), { up: [0, 0, 1], stuff: SKIN.WOOD });
    // The post of the porch, and its brace.
    K.box(s * 1.5 - 0.08, 0.02, HD + 0.92, s * 1.5 + 0.08, 2.52, HD + 1.08, shade(BEAM, 1.05), { stuff: SKIN.WOOD, grain: UP, skip: 'nf' });
    K.box(s * 1.5 - 0.13, 0, HD + 0.87, s * 1.5 + 0.13, 0.16, HD + 1.13, RUBBLE[1], { stuff: SKIN.STONE, skip: 'n' });
    K.bar([s * 1.5, 1.95, HD + 1], [s * 1.02, 2.5, HD + 1], 0.09, 0.09, shade(BEAM, 1.2), { stuff: SKIN.WOOD });
    K.bar([s * 1.5, 2.5, HD - 0.05], [s * 1.5, 2.5, HD + 1.14], 0.13, 0.13, BEAM, { stuff: SKIN.WOOD });
    // A lantern hung from it.
    K.bar([s * 1.5, 2.44, HD + 1], [s * 1.5, 2.44, HD + 1.34], 0.035, 0.035, IRON_DARK, { stuff: SKIN.IRON });
    K.in([s * 1.5, 2.02, HD + 1.3], 0, () => G.in([s * 1.5, 2.02, HD + 1.3], 0, () => lantern(K, G, { w: 0.22, h: 0.36 })));
  }
  through(K, 'front', DOOR[0] - 0.32, DOOR[1] + 0.32, DOOR[3], DOOR[3] + 0.2, 0.12, DARK, { stuff: SKIN.WOOD });
  const front = L.front[0];
  DEVICE.chair ||= (S, s) => S.in([0, -s * 0.46, 0.05], 0, () => chairMark(S, s * 0.92, GOLD));
  hangingSign(K, front, 1.15, 2.5, 'chair', { out: 1.15, s: 0.8 });
  // Outside: a barrel to lean on, and a bench under the right-hand windows.
  K.in([-3.2, 0, HD + 0.72], 0, () => barrel(K, { r: 0.33, h: 0.78 }));
  K.in([-3.2, 0.79, HD + 0.72], 0, () => { mug(K, 0.08, 0.02); mug(K, -0.14, -0.08, 1.8); });
  K.in([3.3, 0, HD + 0.66], 0, () => bench(K, 2.3));
}

/** The porch over the door and the name on it. It goes with the roof: it would stand between the hunter and the room. */
function porch(K, seed) {
  K.bar([-1.75, 2.58, HD + 1], [1.75, 2.58, HD + 1], 0.15, 0.17, BEAM, { stuff: SKIN.WOOD });
  K.tiles([-1.9, 2.6, HD + 1.24], [1.9, 2.6, HD + 1.24], [1.9, 3.12, HD + 0.02], [-1.9, 3.12, HD + 0.02], CLAY, { row: 0.3, wide: 0.38, thick: 0.045, stuff: SKIN.CLAY, seed: seed + 8 });
  K.next();
  K.of(SKIN.WOOD, [1, 0, 0]).face([[-1.86, 2.57, HD + 1.2], [1.86, 2.57, HD + 1.2], [1.86, 3.08, HD + 0.02], [-1.86, 3.08, HD + 0.02]], [0, -1, -0.4], shade(DARK, 0.9));
  K.of();
  // The name: a board over the porch, as four chairs, the last of them gilt.
  K.in([0, 2.42, HD + 1.1], 0, () => {
    K.box(-0.78, -0.3, 0, 0.78, 0.08, 0.05, 0x3c5a3a, { stuff: SKIN.WOOD });
    for (const y of [-0.33, 0.06]) K.box(-0.82, y, -0.01, 0.82, y + 0.045, 0.075, GOLD, { stuff: SKIN.BRASS });
    for (let k = 0; k < 4; k++) K.in([-0.54 + k * 0.36, -0.25, 0.06], 0, () => chairMark(K, 0.27, k === 3 ? GOLD : 0xe9dcc0));
  });
}

/** A chair as a sign painter does one. */
function chairMark(K, h, c) {
  const w = h * 0.52;
  const t = h * 0.1;
  const o = { stuff: SKIN.BRASS };
  K.box(-w / 2, 0, 0, -w / 2 + t, h, 0.02, c, o);
  K.box(w / 2 - t, 0, 0, w / 2, h * 0.46, 0.02, c, o);
  K.box(-w / 2, h * 0.4, 0, w / 2, h * 0.5, 0.022, c, o);
  for (const y of [0.68, 0.88]) K.box(-w / 2, h * y, 0, -w / 2 + t * 2.4, h * (y + 0.07), 0.018, c, o);
}

function bench(K, w, wood = 0x7f5230) {
  K.boards([-w / 2, 0.44, 0.15], [w, 0, 0], [0, 0, -0.3], 2, 0.05, (k) => shade(wood, 1 + k * 0.07));
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) K.bar([s * (w / 2 - 0.2), 0, q * 0.15], [s * (w / 2 - 0.24), 0.4, q * 0.08], 0.06, 0.06, shade(wood, 0.78), { stuff: SKIN.WOOD });
    K.bar([s * (w / 2 - 0.22), 0.36, -0.14], [s * (w / 2 - 0.22), 0.36, 0.14], 0.06, 0.05, shade(wood, 0.84), { stuff: SKIN.WOOD });
  }
  K.bar([-w / 2 + 0.24, 0.2, 0], [w / 2 - 0.24, 0.2, 0], 0.05, 0.05, shade(wood, 0.74), { stuff: SKIN.WOOD });
}

/** A chair, its back to -z. */
function chair(K, wood = 0x845533) {
  const [w, h] = [0.22, 0.46];
  K.boards([-w, h, w], [w * 2, 0, 0], [0, 0, -w * 2], 3, 0.045, (k) => shade(wood, 1 + (k % 2) * 0.08));
  for (const s of [-1, 1]) {
    K.bar([s * (w - 0.03), 0, w - 0.02], [s * (w - 0.04), h - 0.04, w - 0.05], 0.05, 0.05, shade(wood, 0.8), { stuff: SKIN.WOOD });
    K.bar([s * (w - 0.03), 0, -w + 0.01], [s * (w - 0.03), 1.0, -w - 0.06], 0.052, 0.052, shade(wood, 0.84), { stuff: SKIN.WOOD });
    K.bar([s * (w - 0.04), 0.2, -w + 0.02], [s * (w - 0.04), 0.2, w - 0.04], 0.03, 0.03, shade(wood, 0.74), { stuff: SKIN.WOOD });
  }
  for (const [y, t] of [[0.66, 0.07], [0.88, 0.12]]) K.box(-w + 0.02, y, -w - 0.065 - (y - 0.66) * 0.08, w - 0.02, y + t, -w - 0.035 - (y - 0.66) * 0.08, shade(wood, 1.08), { stuff: SKIN.WOOD });
}

/** A turned mug with a head of froth. */
function mug(K, x, z, turn = 0.6, y = 0) {
  K.in([x, y, z], turn, () => {
    K.turn([0, 0, 0], 'y', [[0.052, 0], [0.056, 0.03, 0x9a6a3c], [0.05, 0.12, 0xa97846], [0.044, 0.122, 0xf6ecd2, SKIN.PLASTER], [0, 0.138, 0xfbf4e2, SKIN.PLASTER]], { sides: 9, stuff: SKIN.WOOD });
    K.turn([0, 0.02, 0], 'y', [[0.058, 0, IRON_C], [0.058, 0.014, IRON_C]], { sides: 9, stuff: SKIN.IRON });
    K.line([[0.05, 0.1, 0], [0.088, 0.09, 0], [0.09, 0.045, 0], [0.054, 0.03, 0]], 0.009, 0x7a5230, { sides: 4, stuff: SKIN.WOOD });
  });
}
function plate(K, x, z, food = 0, y = 0) {
  K.in([x, y, z], food, () => {
    K.turn([0, 0, 0], 'y', [[0.06, 0], [0.11, 0.018, 0x9aa0a6], [0.1, 0.022, 0xb0b6bc], [0, 0.012, 0xa4aab0]], { sides: 12, stuff: SKIN.IRON });
    if (food === 1) K.orb([0, 0.05, 0], 0.062, 0xc48a4a, { rows: 4, sides: 8, stuff: SKIN.PLASTER });
    if (food === 2) { K.chunk([0.01, 0.045, 0], 0.06, 0x8a4a2c, { n: 6, seed: 3, stuff: SKIN.LEATHER }); K.bar([0.05, 0.05, 0], [0.12, 0.06, 0.02], 0.018, 0.018, 0xeadfc6, { stuff: SKIN.BONE }); }
    if (food === 3) K.hexa([[-0.06, 0.02, -0.045], [0.06, 0.02, -0.03], [0.06, 0.02, 0.03], [-0.06, 0.02, 0.045], [-0.06, 0.075, -0.045], [0.06, 0.075, -0.03], [0.06, 0.075, 0.03], [-0.06, 0.075, 0.045]], 0xf0c550, { stuff: SKIN.PLASTER });
  });
}
function bottle(K, x, y, z, c, h = 0.26) {
  K.turn([x, y, z], 'y', [[0, 0], [0.042, 0.002, c], [0.044, h * 0.55, c], [0.016, h * 0.74, c], [0.016, h * 0.94, c], [0.02, h * 0.95, 0xa9774a, SKIN.WOOD], [0, h, 0xa9774a, SKIN.WOOD]], { sides: 7, stuff: SKIN.ICE });
}

function room(K, G, seed) {
  // The step along the back wall, with a runner to it from the door.
  K.in([0, 0, 0], 0, () => {
    const D = DAIS;
    K.boards([D.x0, FLOOR + D.h, D.z1], [D.x1 - D.x0, 0, 0], [0, 0, D.z0 - D.z1], 6, 0.05, (k) => shade(0xa0703f, 0.95 + (k % 3) * 0.05));
    K.box(D.x0 + 0.03, FLOOR, D.z1 - 0.06, D.x1, FLOOR + D.h - 0.05, D.z1 - 0.03, shade(BEAM, 1.1), { stuff: SKIN.WOOD });
    K.box(D.x0 + 0.02, FLOOR, D.z0, D.x0 + 0.05, FLOOR + D.h - 0.05, D.z1 - 0.03, shade(BEAM, 1.1), { stuff: SKIN.WOOD });
    K.box(D.x0 - 0.02, FLOOR + D.h - 0.052, D.z1 - 0.005, D.x1, FLOOR + D.h + 0.004, D.z1 + 0.03, BRASS_C, { stuff: SKIN.BRASS });
  });
  const y = FLOOR + 0.012;
  for (const [x0, z0, x1, z1, c] of [[-0.78, -1.42, 0.78, 2.95, 0x7c2b2b], [-0.68, -1.32, 0.68, 2.85, 0xc79a45], [-0.62, -1.26, 0.62, 2.79, 0x8c3230]]) {
    K.next();
    const lift = c === 0x7c2b2b ? 0 : c === 0xc79a45 ? 0.004 : 0.008;
    K.of(SKIN.CLOTH, [0, 0, 1]).face([[x0, y + lift, z1], [x1, y + lift, z1], [x1, y + lift, z0], [x0, y + lift, z0]], UP, c);
  }
  for (let k = 0; k < 5; k++) {
    const z = -0.85 + k * 0.82;
    K.next();
    K.of(SKIN.CLOTH, [0, 0, 1]).face([[0, y + 0.012, z + 0.3], [0.3, y + 0.012, z], [0, y + 0.012, z - 0.3], [-0.3, y + 0.012, z]], UP, 0xc79a45);
    K.face([[0, y + 0.016, z + 0.2], [0.2, y + 0.016, z], [0, y + 0.016, z - 0.2], [-0.2, y + 0.016, z]], UP, 0x5c2024);
  }
  K.of();

  // Behind each of the five: the colours of their class and a brass number for the room upstairs.
  const wall = -HD + T;
  const classes = { gunnhild: 'warrior', merewen: 'paladin', ashdown: 'ranger', ottoline: 'mage', thornby: 'rogue' };
  Object.entries(HIRE_SPOTS).forEach(([id, spot], k) => {
    const c = COLOURS[classes[id]];
    K.in([spot.x, 2.92, wall + 0.1], 0, () => banner(K, { w: 0.86, h: 1.5, color: c, trim: classes[id] === 'paladin' ? 0xf4ecd6 : GOLD, hem: k % 2 ? 'point' : 'swallow', seed: seed + k, nu: 6, nv: 6, wave: 0.025, badge: (S, z) => crest(S, classes[id], z(0, 0.7)) }));
  });
  // Lanterns between them, and at the ends of the room.
  for (const [x, z, turn] of [[-0.05 + 1.4, wall, 0], [4.15, wall, 0], [-HW + T, -0.35, Math.PI / 2], [-HW + T, 2.3, Math.PI / 2], [HW - T, 2.45, -Math.PI / 2]]) {
    const at = [x, 1.95, z];
    K.in(at, turn, () => G.in(at, turn, () => {
      K.box(-0.05, 0.1, 0, 0.05, 0.42, 0.03, IRON_DARK, { stuff: SKIN.IRON });
      K.bar([0, 0.38, 0.02], [0, 0.38, 0.2], 0.03, 0.03, IRON_DARK, { stuff: SKIN.IRON });
      K.in([0, 0.02, 0.17], 0, () => G.in([0, 0.02, 0.17], 0, () => lantern(K, G, { w: 0.17, h: 0.3 })));
    }));
  }

  // The bar: panels under a thick top with a brass rail, taps, mugs and a book of who owes what.
  K.in([BAR.x, FLOOR, BAR.z], 0, () => {
    const [w, d, h] = [BAR.hw, BAR.hd, BAR.h];
    K.box(-w + 0.04, 0, -d + 0.08, w - 0.04, h - 0.09, d - 0.05, 0x6c4326, { stuff: SKIN.WOOD, skip: 'na' });
    for (let k = 0; k < 5; k++) {
      const x = -w + 0.08 + k * ((w * 2 - 0.16) / 5);
      K.box(x + 0.05, 0.14, d - 0.05, x + (w * 2 - 0.16) / 5 - 0.05, h - 0.2, d - 0.02, shade(0x8a5a33, 0.95 + (k % 2) * 0.1), { stuff: SKIN.WOOD, grain: UP });
    }
    K.box(-w, 0, d - 0.06, w, 0.1, d + 0.01, DARK, { stuff: SKIN.WOOD });
    K.boards([-w - 0.06, h, d + 0.09], [w * 2 + 0.12, 0, 0], [0, 0, -d * 2 - 0.12], 3, 0.09, (k) => shade(0xa06a3a, 0.96 + k * 0.05));
    for (const x of [-w + 0.1, 0, w - 0.1]) K.bar([x, 0.24, d - 0.03], [x, 0.24, d + 0.13], 0.03, 0.03, BRASS_C, { stuff: SKIN.BRASS });
    K.rod([-w + 0.02, 0.24, d + 0.13], [w - 0.02, 0.24, d + 0.13], 0.022, BRASS_C, { sides: 7, stuff: SKIN.BRASS });
    for (const [x, z, r] of [[-1.2, 0.1, 0.4], [-0.95, -0.02, 2], [-0.35, 0.12, 1], [0.95, 0.1, 2.4]]) mug(K, x, z, r, h);
    K.in([0.42, h, 0.06], 0.25, () => book(K, { w: 0.26, h: 0.34, t: 0.06, cover: 0x2f4a3a }));
    G.in([BAR.x, FLOOR, BAR.z], 0, () => candle(K, G, [1.35, h, -0.02], { h: 0.18, r: 0.034 }));
  });
  // Shelves on the wall behind it, over casks on a stand.
  for (const [yy, n] of [[1.42, 13], [1.86, 12], [2.3, 11]]) {
    K.box(-5.35, yy - 0.045, wall, -2.2, yy, wall + 0.24, shade(OAK_DARK, 1.15), { stuff: SKIN.WOOD });
    for (const x of [-5.25, -3.78, -2.3]) K.bar([x, yy - 0.24, wall + 0.02], [x, yy - 0.05, wall + 0.2], 0.045, 0.045, OAK_DARK, { stuff: SKIN.WOOD });
    for (let k = 0; k < n; k++) {
      const x = -5.2 + (k / (n - 1)) * 2.85;
      const r = hash3(k, Math.round(yy * 10), seed, 735);
      if (r < 0.24) mug(K, x, wall + 0.12, r * 20, yy);
      else if (r > 0.18) bottle(K, x, yy, wall + 0.11 + (r - 0.5) * 0.04, [0x3f7a4a, 0x7a2f2a, 0x4a6a8a, 0xb07a2c, 0x5a3a6a][k % 5], 0.22 + r * 0.1);
    }
  }
  for (let k = 0; k < 3; k++) {
    const x = -5.1 + k * 0.52;
    K.in([x, FLOOR + 0.32, wall + 0.5], { pitch: Math.PI / 2 }, () => K.in([0, -0.34, 0], 0, () => barrel(K, { r: 0.24, h: 0.66, wood: shade(OAK, 0.94 + k * 0.06), sides: 12 })));
    K.bar([x, FLOOR + 0.24, wall + 0.84], [x, FLOOR + 0.24, wall + 0.94], 0.035, 0.035, BRASS_C, { stuff: SKIN.BRASS });
  }
  for (const z of [0.28, 0.72]) K.box(-5.4, FLOOR, wall + z - 0.05, -3.78, FLOOR + 0.13, wall + z + 0.05, OAK_DARK, { stuff: SKIN.WOOD });

  // The hearth: a stone breast to the roof, the fire on its dogs under a heavy mantel.
  K.in([HW - T, FLOOR, HEARTH.z], -Math.PI / 2, () => G.in([HW - T, FLOOR, HEARTH.z], -Math.PI / 2, () => {
    const [w, d] = [HEARTH.hd, 0.72];
    const stone = (x0, y0, z0, x1, y1, z1, k, o = {}) => K.box(x0, y0, z0, x1, y1, z1, shade(RUBBLE[k % 4], 0.92 + hash3(k, 3, seed, 736) * 0.18), { stuff: SKIN.STONE, ...o });
    for (const s of [-1, 1]) for (let r = 0; r < 4; r++) {
      const [a, b] = [s * w, s * (w - 0.34 + (r % 2) * 0.05)].sort((p, q) => p - q);
      stone(a, r * 0.27, 0, b, (r + 1) * 0.27 - 0.012, d - (r % 2) * 0.03, r + (s > 0 ? 4 : 0), { skip: 'n' });
    }
    K.box(-w + 0.3, 0, 0, w - 0.3, 1.1, 0.05, 0x1d1916, { stuff: SKIN.DARK, skip: 'n' });
    for (let k = 0; k < 5; k++) stone(-w - 0.1 + k * ((w * 2 + 0.2) / 5), 0, d - 0.02, -w - 0.1 + (k + 1) * ((w * 2 + 0.2) / 5) - 0.012, 0.045, d + 0.42, k + 9, { skip: 'n' });
    // The arch over the fire: five stones, the middle one proud.
    for (let k = 0; k < 5; k++) stone(-w + (k * w * 2) / 5, 1.08, 0, -w + ((k + 1) * w * 2) / 5 - 0.012, 1.36, d + (k === 2 ? 0.06 : 0), k + 15);
    K.box(-w - 0.16, 1.36, 0, w + 0.16, 1.5, d + 0.16, shade(OAK_DARK, 1.25), { stuff: SKIN.WOOD });
    for (let r = 0; r < 6; r++) {
      const [m, t] = [w - 0.12 - r * 0.045, r % 2 ? [0, 0.42, 1] : [0, 0.58, 1]];
      for (let k = 0; k < 2; k++) stone(-m + t[k] * m * 2, 1.5 + r * 0.25, 0, -m + t[k + 1] * m * 2 - 0.012, 1.5 + (r + 1) * 0.25 - 0.012, d - 0.16 - r * 0.02, r * 2 + k + 20);
    }
    // Over the mantel, the shield nobody has claimed; on it, candles and a jug.
    K.in([0, 2.12, d - 0.12], 0, () => { for (const s of [-1, 1]) K.in([s * 0.04, 0.02, -0.01], { roll: s * 2.36 }, () => K.in([0, -0.5, 0], 0, () => sword(K, { len: 1.05, wide: 0.07 }))); shield(K, { r: 0.3, paint: 0x2f5a48 }); });
    for (const x of [-0.78, 0.66, 0.8]) candle(K, G, [x, 1.5, d - 0.06], { h: x > 0.7 ? 0.12 : 0.2, r: 0.03 });
    bottle(K, -0.5, 1.5, d - 0.08, 0x7a4a2a, 0.24);
    // Dogs, logs, embers, the fire itself and a pot over it.
    for (const s of [-1, 1]) { K.bar([s * 0.3, 0.12, 0.1], [s * 0.3, 0.12, d - 0.04], 0.04, 0.04, IRON_DARK, { stuff: SKIN.IRON }); K.bar([s * 0.3, 0, d - 0.06], [s * 0.3, 0.34, d - 0.06], 0.045, 0.045, IRON_DARK, { stuff: SKIN.IRON }); }
    for (const [x, yy, z, r] of [[0, 0.2, 0.26, 0.07], [0.03, 0.2, 0.46, 0.075], [-0.02, 0.32, 0.36, 0.065]]) K.rod([x - 0.44, yy, z], [x + 0.44, yy + 0.02, z + 0.04], r, 0x4a3020, { sides: 7, stuff: SKIN.WOOD });
    for (let k = 0; k < 10; k++) G.box(-0.4 + k * 0.08, 0.02, 0.2 + (k % 3) * 0.1, -0.34 + k * 0.08, 0.07 + (k % 2) * 0.03, 0.27 + (k % 3) * 0.1, k % 2 ? 0xd8481a : 0xff8a2a);
    for (const [x, z, h, s] of [[-0.2, 0.36, 0.5, 1], [0.06, 0.32, 0.66, 2], [0.27, 0.38, 0.44, 3]]) flame(G, [x, 0.22, z], h, h * 0.27, FIRE, { seed: s });
    // Firewood stacked at its side.
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) K.rod([w + 0.2 + k * 0.17 + r * 0.085, 0.08 + r * 0.145, 0.06], [w + 0.2 + k * 0.17 + r * 0.085, 0.08 + r * 0.145, 0.52], 0.08, shade(0x7a5638, 0.9 + ((k + r) % 3) * 0.1), { sides: 7, stuff: SKIN.WOOD });
  }));

  // Two tables. At the second there are four chairs, and one of them is always left out for somebody.
  const [A, B] = TABLES;
  K.in([A.x, FLOOR, A.z], 0, () => G.in([A.x, FLOOR, A.z], 0, () => {
    table(K, { w: A.w, d: 0.78, h: 0.76, wood: 0x8e5d35 });
    for (const s of [-1, 1]) K.in([0, 0, s * 0.66], 0, () => bench(K, A.w - 0.2));
    for (const [x, z, r] of [[-0.9, 0.2, 0.5], [-0.35, -0.22, 2.2], [0.62, 0.22, 1.2], [0.95, -0.18, 3]]) mug(K, x, z, r, 0.76);
    plate(K, -0.62, 0.18, 1, 0.76);
    plate(K, 0.3, -0.2, 2, 0.76);
    plate(K, 0.02, 0.2, 3, 0.76);
    candle(K, G, [0.05, 0.76, -0.02], { h: 0.16, r: 0.03 });
  }));
  K.in([B.x, FLOOR, B.z], 0, () => G.in([B.x, FLOOR, B.z], 0, () => {
    table(K, { w: B.w - 0.6, d: 0.86, h: 0.76, wood: 0x7d4f2c });
    for (const [x, z, t] of [[-0.4, -0.68, 0], [0.42, -0.68, 0.12], [0.4, 0.68, Math.PI - 0.08], [-0.62, 0.86, Math.PI + 0.7]]) K.in([x, 0, z], t, () => chair(K, x < -0.5 ? 0xa06a3a : 0x845533));
    // A hand of cards left where it lay, coins, and a map somebody has drawn on.
    K.next();
    K.of(SKIN.PLASTER).face([[-0.3, 0.764, 0.2], [0.26, 0.764, 0.26], [0.3, 0.764, -0.14], [-0.26, 0.764, -0.2]], UP, 0xe0cd9c);
    K.of();
    for (const [x0, z0, x1, z1] of [[-0.18, 0.12, -0.05, 0], [-0.05, 0, 0.08, 0.08], [0.08, 0.08, 0.2, -0.06]]) K.bar([x0, 0.767, z0], [x1, 0.767, z1], 0.012, 0.004, 0xa03c30, { stuff: SKIN.BARE });
    for (let k = 0; k < 4; k++) K.in([-0.56 + k * 0.035, 0.766 + k * 0.002, -0.2], -0.4 + k * 0.25, () => K.box(-0.035, 0, -0.05, 0.035, 0.003, 0.05, k % 2 ? 0xf4ecd6 : 0x8c3230, { stuff: SKIN.PLASTER }));
    for (let k = 0; k < 5; k++) K.turn([0.5 + (k % 3) * 0.05, 0.76 + (k > 2 ? 0.01 : 0), -0.2 + (k % 2) * 0.05], 'y', [[0.02, 0], [0.02, 0.01, GOLD], [0, 0.011, GOLD]], { sides: 8, stuff: SKIN.BRASS });
    mug(K, 0.52, 0.18, 2.6, 0.76);
    mug(K, -0.55, 0.22, 0.2, 0.76);
    candle(K, G, [0.02, 0.76, 0.32], { h: 0.13, r: 0.032 });
  }));
}

/** What each class has on its colours. */
function crest(K, cls, z) {
  K.in([0, -0.68, z + 0.03], 0, () => {
    const c = cls === 'paladin' ? 0x8a2f2a : GOLD;
    if (cls === 'warrior') for (const s of [-1, 1]) K.in([0, 0, s * 0.012], { roll: Math.PI + s * 0.7 }, () => K.in([0, -0.3, 0], 0, () => sword(K, { len: 0.62, wide: 0.06, blade: 0xe6e2d6, hilt: c })));
    else if (cls === 'paladin') {
      K.box(-0.045, -0.26, -0.01, 0.045, 0.26, 0.02, c, { stuff: SKIN.BRASS });
      K.box(-0.18, 0.04, -0.01, 0.18, 0.13, 0.02, c, { stuff: SKIN.BRASS });
    } else if (cls === 'ranger') DEVICE.bow(K, 0.56, c);
    else if (cls === 'mage') {
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; const r = k % 2 ? 0.14 : 0.25; K.bar([0, 0, 0.004], [Math.cos(a) * r, Math.sin(a) * r, 0.004], 0.05, 0.018, k % 2 ? 0x9ad8ff : c, { to: [0.15, 1], stuff: SKIN.BRASS }); }
      K.orb([0, 0, 0.01], 0.07, 0xe8f6ff, { rows: 4, sides: 8, stuff: SKIN.ICE });
    } else for (const s of [-1, 1]) K.in([s * 0.1, 0, 0], { roll: Math.PI + s * 0.16 }, () => K.in([0, -0.24, 0], 0, () => sword(K, { len: 0.46, wide: 0.055, blade: 0xcdd3da, hilt: c })));
  });
}

/** The hipped cap in clay tiles, a dormer to the street, and the hearth's chimney through it. */
function roof(K, seed) {
  const [x, z, r, y] = [HW + 0.42, HD + 0.42, 3.1, 2.5];
  const E = [[-x, 0.06, z], [x, 0.06, z], [x, 0.06, -z], [-x, 0.06, -z]];
  const [A, B] = [[-r, y, 0], [r, y, 0]];
  const o = { row: 0.36, wide: 0.46, thick: 0.05, stuff: SKIN.CLAY };
  K.tiles(E[0], E[1], B, A, CLAY, { ...o, seed: seed + 1 });
  K.tiles(E[1], E[2], B, B, CLAY, { ...o, seed: seed + 2 });
  K.tiles(E[2], E[3], A, B, CLAY, { ...o, seed: seed + 3 });
  K.tiles(E[3], E[0], A, A, CLAY, { ...o, seed: seed + 4 });
  const cap = shade(CLAY[0], 0.74);
  for (const [k, q] of [[0, A], [1, B], [2, B], [3, A]]) K.bar(go(E[k], UP, 0.06), go(q, UP, 0.07), 0.22, 0.1, cap, { up: UP, stuff: SKIN.CLAY });
  K.bar([-r - 0.12, y + 0.07, 0], [r + 0.12, y + 0.07, 0], 0.26, 0.14, shade(cap, 1.1), { up: UP, stuff: SKIN.CLAY });
  for (const s of [-1, 1]) K.turn([s * (r + 0.05), y + 0.12, 0], 'y', [[0.09, 0], [0.05, 0.12, GOLD], [0.1, 0.22, GOLD], [0.03, 0.34, GOLD], [0, 0.5, GOLD]], { sides: 7, stuff: SKIN.BRASS });
  for (let k = 0; k < 4; k++) {
    const [p, q] = [E[k], E[(k + 1) % 4]];
    K.bar([p[0], 0, p[2]], [q[0], 0, q[2]], 0.09, 0.15, DARK, { up: UP, stuff: SKIN.WOOD });
    const along = k % 2 ? 7 : 12;
    for (let j = 1; j < along; j++) {
      const t = j / along;
      const P = [p[0] + (q[0] - p[0]) * t, -0.02, p[2] + (q[2] - p[2]) * t];
      const inward = [[0, 0, -0.55], [-0.55, 0, 0], [0, 0, 0.55], [0.55, 0, 0]][k];
      K.bar(P, [P[0] + inward[0], 0.02, P[2] + inward[2]], 0.1, 0.12, shade(DARK, 1.3), { up: UP, stuff: SKIN.WOOD, skip: 'nf' });
    }
  }
  K.next();
  K.of(SKIN.WOOD, [1, 0, 0]).face([[-x, 0.045, z], [x, 0.045, z], [x, 0.045, -z], [-x, 0.045, -z]], [0, -1, 0], shade(DARK, 0.8));
  K.of();
  // Two dormers over the street: the rooms the hunters sleep in.
  for (const dx of [-2.9, 2.9]) dormer(K, dx, z, y, seed + (dx > 0 ? 5 : 6));
  const [fx, fz, h, top] = [HEARTH.x - 0.1, HEARTH.z, 0.46, 3.15];
  const F = [new Wall([fx - h, 0, fz + h], [1, 0, 0], h * 2), new Wall([fx + h, 0, fz - h], [-1, 0, 0], h * 2), new Wall([fx + h, 0, fz + h], [0, 0, -1], h * 2), new Wall([fx - h, 0, fz - h], [0, 0, 1], h * 2)];
  F.forEach((f, k) => ashlar(K, f, 0.1, top, { row: 0.24, long: 0.48, tones: RUBBLE, mortar: 0x544f48, seed: seed + k, out: 0.025, gap: 0.022 }));
  K.box(fx - h - 0.09, top, fz - h - 0.09, fx + h + 0.09, top + 0.13, fz + h + 0.09, 0x857e74, { stuff: SKIN.STONE });
  for (const s of [-1, 1]) K.turn([fx + s * 0.2, top + 0.13, fz], 'y', [[0.17, 0], [0.15, 0.1, 0xa9583a], [0.12, 0.42, 0xa9583a], [0.16, 0.46, 0xb8633f], [0.15, 0.52, 0xb8633f], [0.1, 0.5, 0x2a1c18]], { sides: 9, stuff: SKIN.CLAY });
}

function dormer(K, dx, z, y, seed) {
  // The front slope at a height: how far out from the ridge it is.
  const slope = (h) => z * (1 - (h - 0.06) / (y - 0.06));
  const [w, y0, y1, top] = [0.62, 0.55, 1.35, 1.85];
  const f = slope(y0) + 0.02;
  K.box(dx - w, y0 - 0.1, f - 0.12, dx + w, y1, f, PLASTER, { stuff: SKIN.PLASTER, skip: 'a' });
  for (const s of [-1, 1]) {
    const X = dx + s * w;
    K.next();
    K.of(SKIN.PLASTER).face([[X, y0 - 0.05, f], [X, y1, f], [X, y1, slope(y1) - 0.1]], [s, 0, 0], shade(PLASTER, 0.93));
    K.of();
    K.box(X - 0.07, y0 - 0.05, f - 0.05, X + 0.07, y1, f + 0.05, BEAM, { stuff: SKIN.WOOD, grain: UP });
    K.tiles(...(s > 0
      ? [[dx + w + 0.16, y1 - 0.1, f + 0.2], [dx + w + 0.16, y1 - 0.1, slope(y1) - 0.2], [dx, top, slope(top) - 0.2], [dx, top, f + 0.2]]
      : [[dx - w - 0.16, y1 - 0.1, slope(y1) - 0.2], [dx - w - 0.16, y1 - 0.1, f + 0.2], [dx, top, f + 0.2], [dx, top, slope(top) - 0.2]]), CLAY, { row: 0.28, wide: 0.36, thick: 0.045, stuff: SKIN.CLAY, seed });
    K.bar([dx + s * (w + 0.12), y1 - 0.1, f + 0.17], [dx, top - 0.03, f + 0.17], 0.09, 0.07, DARK, { up: [0, 0, 1], stuff: SKIN.WOOD });
  }
  K.next();
  K.of(SKIN.PLASTER).face([[dx - w, y1, f], [dx + w, y1, f], [dx, top - 0.05, f]], [0, 0, 1], shade(PLASTER, 0.97));
  K.of();
  K.bar([dx, top + 0.03, f + 0.24], [dx, top + 0.03, slope(top) - 0.2], 0.16, 0.09, shade(CLAY[0], 0.8), { up: UP, stuff: SKIN.CLAY });
  K.box(dx - w, y1 - 0.06, f, dx + w, y1 + 0.05, f + 0.05, BEAM, { stuff: SKIN.WOOD });
  K.box(dx - w - 0.04, y0 - 0.12, f - 0.02, dx + w + 0.04, y0 + 0.02, f + 0.1, DARK, { stuff: SKIN.WOOD });
  // The lit pane, in the roof's own piece: painted warm, crossed by a bar.
  K.box(dx - 0.36, y0 + 0.08, f, dx + 0.36, y1 - 0.12, f + 0.03, 0xf2b85c, { stuff: SKIN.BARE });
  for (const [a, b, c, d] of [[-0.42, 0.02, -0.36, 0.74], [0.36, 0.02, 0.42, 0.74], [-0.025, 0.06, 0.025, 0.7], [-0.36, 0.34, 0.36, 0.39], [-0.42, 0.66, 0.42, 0.73], [-0.42, 0.02, 0.42, 0.08]]) K.box(dx + a, y0 + b, f, dx + c, y0 + d, f + 0.055, DARK, { stuff: SKIN.WOOD });
}
