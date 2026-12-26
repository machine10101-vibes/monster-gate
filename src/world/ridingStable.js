import * as THREE from 'three';
import { hash3, shade, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { J, bundle } from './models.js';
import { grid, FLOOR_Y } from './stable.js';
import { buildHorseModel, animateHorse, layReins, horseReady, warmHorse } from './horseModels.js';

/**
 * The Gilantre riding stable, where the stable master sells horses. A hunter walks in through the sliding doors:
 * an aisle runs the length of the building, three stalls open off it along the back wall (the alpha warhorse looks
 * out over the middle door), the stable master keeps the office at the left end behind a counter, and the feed room
 * is at the right end. Outside: a timber frame on a rubble-stone plinth, shuttered windows with flower boxes, a
 * hay-loft dormer with its hoist, a stove chimney, a white cupola with a galloping-horse weathervane, a cobbled yard
 * with a hitching rail, mounting block and pump trough, and a fenced paddock where a bay grazes.
 *
 * Like the smithy (smithy.js) the roof is a model of its own, lifted off while a hunter is inside (world.walkIns).
 * Walls, frame and roof are on a 0.125 voxel grid; doors, ironwork, tack, the interior and the props on 0.0625;
 * the weathervane and the hanging sign on 0.03125.
 *
 * Local space: origin at the front-centre of the building on the ground, the doors facing +z. The building spans
 * x -8..8 and z -8..0, the yard runs out to z 4.5 and the paddock stands to the building's left (-x).
 */
export const RIDING = {
  width: 16,
  depth: 8,
  plinth: 1,
  eave: 3.6,
  ridge: 6.6,
  /** Half the main doorway's width, and its height. */
  door: 1.25,
  doorTop: 2.75,
  /** Where the stall fronts cross the building, and the three stalls' centres. */
  stallFront: -4,
  stalls: [-3.2, 0, 3.2],
  /** The office ends and the feed room begins at these x. */
  office: -4.8,
  feed: 4.8,
  /** The floor inside stands this far above the ground. */
  floor: 0.0625,
};

/** The paddock: centre in stable space, half sizes, and its gate on the front (+z) side. */
export const PADDOCK = { x: -18.5, z: -1.5, hw: 6.5, hd: 5.5, gate: 1.2 };

/**
 * Where the stable master stands (behind the office counter, facing the aisle) and where each display horse waits:
 * the alpha in the middle stall with its head out over the door, the bay grazing in the paddock. Stable space.
 */
export const RIDING_SPOTS = {
  master: { x: -6.05, z: -2.2, yaw: Math.PI / 2 },
  alpha: { x: 0, z: -5.05, yaw: 0 },
  horse: { x: PADDOCK.x + 2.0, z: PADDOCK.z - 2.0, yaw: 2.55 },
};

/** Shuttered windows along the front (centres), and the office's two leaded windows. */
const WINDOWS = [-3.75, 3.75, 6.4];
const LEADED = [-7.0, -5.6];
const WIN = { half: 0.5, lead: 0.3125, y0: 1.375, y1: 2.375 };

const DORMER = { half: 1.5, apex: 6.45, pitch: 0.9 };
const CUPOLA = { half: 0.75, base: 7.0, frieze: 7.75, eave: 7.875, apex: 8.55 };

const OAK = 0x3b2618;
const OAK2 = 0x4a3020;
const PLASTER = [0xe9dfc8, 0xe4d8bf, 0xefe6d3, 0xddd0b5];
const RUBBLE = [0x857e72, 0x958e80, 0x777166, 0x9f988a, 0x6e685e, 0x8a8577];
const DRESSED = [0xb7ae9e, 0xc2baa9, 0xaca392];
const SLATE = [0x4a5160, 0x535b6a, 0x444a58, 0x5b6372, 0x3f4450];
const COPPER = [0x4f9a86, 0x5fae98, 0x468d7a, 0x6cc0a8];
const WHITE = [0xece6d6, 0xe4ddcb, 0xf2ede0];
const IRON = 0x26272c;
const IRON_HI = 0x4a4c54;
const STEEL = 0x9aa0a8;
const BRASS = [0xd9a843, 0xf0d27a, 0xb98a2e];
const GREEN = [0x2c5a3c, 0x316343, 0x284f36, 0x2f5f40];
const STRAW = [0xd9b24e, 0xe6c463, 0xc79c3c, 0xf0d77e, 0xb88d36];
const LEATHER = [0x6b3e22, 0x7a4a2a, 0x5c341c];
const ROPE = [0xc9b07a, 0xb89d66, 0xd6bf8c];
const DIRT = [0x7a5a3a, 0x86643f, 0x6d5034, 0x8f6d46];
const SETT = [0x8d8a84, 0x9b978f, 0x7e7a73, 0xa7a39a, 0x86827a];
const LEAF = [0x3f6a2e, 0x4f7f3a, 0x2f5524, 0x5a8c40];
const FENCE = [0x8c7a62, 0x7f6d55, 0x968470, 0x85735b];
const WATER = [0x4f8fb4, 0x5a9cc0, 0x467fa2];
const BRICK = [0x8a4a32, 0x9a5638, 0x7c4029, 0xa4603f, 0x854632, 0x93503a];
const FLAG = [0x8f8a80, 0x9b958a, 0x857f75, 0xa19b90];
const PLANK = [0x7a5230, 0x6e4a2a, 0x86603a, 0x7f5733];
const OATS = [0xd8c08a, 0xc9ae74, 0xe2cc98];
const FLOWERS = [0xc8303a, 0xe0525c, 0xf2efe6, 0xb04aa0, 0xe88a3a];

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Random rubble: jittered cells four voxels wide and three tall; `edge` is small along the joints. */
function rubbleCell(u, v, s) {
  const cu = Math.floor(u / 4);
  const cv = Math.floor(v / 3);
  let d1 = 9;
  let d2 = 9;
  let id = 0;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const cx = cu + a;
      const cy = cv + b;
      const dx = (u + 0.5) / 4 - (cx + 0.15 + hash3(cx, cy, 1, s) * 0.7);
      const dy = (v + 0.5) / 3 - (cy + 0.15 + hash3(cx, cy, 2, s) * 0.7);
      const d = dx * dx + dy * dy;
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = cx * 131 + cy * 71;
      } else if (d < d2) d2 = d;
    }
  return { id, edge: Math.sqrt(d2) - Math.sqrt(d1) };
}

/** Distance from p to the segment a-b (2D). */
function seg(px, py, ax, ay, bx, by) {
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp(((px - ax) * bax + (py - ay) * bay) / (bax * bax + bay * bay || 1), 0, 1);
  return Math.hypot(px - ax - bax * h, py - ay - bay * h);
}

/** Inside a rotated ellipse (negative inside). */
function ell(px, py, cx, cy, rx, ry, a = 0) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const x = (px - cx) * c + (py - cy) * s;
  const y = -(px - cx) * s + (py - cy) * c;
  return Math.hypot(x / rx, y / ry) - 1;
}

/** A galloping horse in profile, facing +u, about 0.9 long: true where (u, v) is inside it. */
function gallopingHorse(u, v) {
  if (ell(u, v, 0, 0, 0.23, 0.095) < 0) return true;
  if (ell(u, v, 0.17, 0.02, 0.09, 0.085) < 0) return true;
  if (ell(u, v, -0.17, 0.025, 0.1, 0.09) < 0) return true;
  if (seg(u, v, 0.19, 0.06, 0.29, 0.2) < 0.055) return true;
  if (seg(u, v, 0.29, 0.2, 0.39, 0.13) < 0.04) return true;
  if (seg(u, v, 0.385, 0.135, 0.41, 0.105) < 0.03) return true;
  if (seg(u, v, 0.28, 0.235, 0.265, 0.285) < 0.015) return true;
  if (seg(u, v, 0.22, 0.13, 0.165, 0.175) < 0.016 || seg(u, v, 0.25, 0.18, 0.195, 0.225) < 0.015) return true;
  const legs = [
    [0.17, -0.05, 0.27, -0.13, 0.022],
    [0.27, -0.13, 0.37, -0.09, 0.017],
    [0.13, -0.06, 0.2, -0.17, 0.022],
    [0.2, -0.17, 0.29, -0.19, 0.017],
    [-0.17, -0.05, -0.27, -0.15, 0.026],
    [-0.27, -0.15, -0.38, -0.17, 0.018],
    [-0.13, -0.06, -0.19, -0.17, 0.024],
    [-0.19, -0.17, -0.3, -0.21, 0.018],
    [-0.24, 0.05, -0.33, 0.08, 0.03],
    [-0.33, 0.08, -0.42, 0.03, 0.022],
    [-0.42, 0.03, -0.47, -0.04, 0.014],
  ];
  for (const [ax, ay, bx, by, r] of legs) if (seg(u, v, ax, ay, bx, by) < r) return true;
  return false;
}

/** A horse's head and neck in profile, facing +u, about 0.55 tall: 1 inside, 2 for the eye and nostril. */
function horseHead(u, v) {
  if (Math.hypot(u - 0.03, v - 0.07) < 0.022 || Math.hypot(u - 0.235, v + 0.14) < 0.018) return 2;
  if (seg(u, v, 0.02, 0.1, 0.2, -0.12) < 0.085) return 1;
  if (ell(u, v, 0.2, -0.13, 0.085, 0.065, -0.3) < 0) return 1;
  if (ell(u, v, 0.0, 0.0, 0.13, 0.11) < 0) return 1;
  if (seg(u, v, -0.08, 0.06, -0.15, -0.28) < 0.11) return 1;
  if (seg(u, v, -0.02, 0.17, -0.045, 0.3) < 0.026 || seg(u, v, 0.035, 0.17, 0.035, 0.29) < 0.022) return 1;
  for (const [x, y] of [[-0.14, 0.13], [-0.19, 0.04], [-0.23, -0.06], [-0.26, -0.16], [-0.28, -0.25]]) if (Math.hypot(u - x, v - y) < 0.045) return 1;
  return 0;
}

/** Five-by-seven capitals for the weathervane's compass. */
const LETTERS = {
  N: ['X...X', 'XX..X', 'XX..X', 'X.X.X', 'X..XX', 'X..XX', 'X...X'],
  E: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
  S: ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
  W: ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
};

/** Painters that need the grid (voxel index to height). */
function paints(G, seed) {
  const r = G.res;
  const uy = (j) => (j - G.oy + 0.5) * r;
  const oak = (i, j, k) => {
    let c = hash3(i >> 1, Math.floor(j / 5), k >> 1, seed + 1) > 0.5 ? OAK : OAK2;
    if (hash3(i, j, k, seed + 2) < 0.025) c = shade(c, 0.72);
    return J(c, i, j, k, seed, 0.06);
  };
  const plaster = (i, j, k) => {
    const y = uy(j);
    let c = PLASTER[Math.floor(hash3(Math.floor(i / 3), Math.floor(j / 3), Math.floor(k / 3), seed + 3) * PLASTER.length) % PLASTER.length];
    // A damp tide line over the stone, soot under the eaves, and hairline cracks.
    if (y < RIDING.plinth + 0.4) c = mix(c, 0xb3a68c, ((RIDING.plinth + 0.4 - y) / 0.4) * 0.4);
    if (y > RIDING.eave - 0.35 && y < RIDING.eave) c = mix(c, 0xbcb098, 0.22);
    if (hash3(i, j, k, seed + 4) < 0.01) c = shade(c, 0.82);
    return J(c, i, j, k, seed, 0.03);
  };
  const dressed = (i, j, k) => {
    const c = DRESSED[Math.floor(hash3(i >> 2, j >> 1, k >> 2, seed + 5) * DRESSED.length) % DRESSED.length];
    return J((i + k) % 6 === 0 ? shade(c, 0.8) : c, i, j, k, seed, 0.04);
  };
  /** Coursed ashlar for the chimney: blocks four long and two high, joints recessed. */
  const ashlar = (i, j, k) => {
    const row = j >> 1;
    const a = i + k + (row % 2) * 2;
    if (j % 2 === 0 || a % 4 === 0) return J(0x6a645b, i, j, k, seed, 0.05);
    const c = RUBBLE[Math.floor(hash3(a >> 2, row, 7, seed) * RUBBLE.length) % RUBBLE.length];
    return J(shade(c, 1.06), i, j, k, seed, 0.05);
  };
  /** The plinth: rubble stone, dressed quoins at the corners and a capping course. */
  const plinth = (alongX, s) => (i, j, k) => {
    const v = j - G.oy;
    const top = Math.round(RIDING.plinth / r) - 1;
    if (v >= top) return dressed(i, j, k);
    const xu = (i - G.ox + 0.5) * r;
    const zu = (k - G.oz + 0.5) * r;
    const row = Math.floor(v / 2);
    const fromSide = RIDING.width / 2 - Math.abs(xu);
    const fromEnd = Math.min(Math.abs(zu), Math.abs(zu + RIDING.depth));
    const long = row % 2 === 0;
    if ((fromSide < (long ? 0.75 : 0.5) && fromEnd < 0.5) || (fromEnd < (long ? 0.5 : 0.75) && fromSide < 0.5)) {
      const c = DRESSED[row % DRESSED.length];
      return J(v % 2 === 0 ? shade(c, 0.9) : c, i, j, k, seed, 0.04);
    }
    const { id, edge } = rubbleCell(alongX ? i : k, v, s);
    if (edge < 0.16) return J(0x5d574f, i, j, k, seed, 0.06);
    let c = RUBBLE[Math.abs(id) % RUBBLE.length];
    if (v < 2 && hash3(id, 3, 0, s) < 0.35) c = mix(c, 0x6f7a52, 0.35);
    if (edge < 0.28) c = shade(c, 0.88);
    return J(c, i, j, k, s, 0.05);
  };
  /** Slates: `sl` is the distance down the slope from the ridge, `col` counts along it. */
  const slate = (i, j, k, sl, col) => {
    const row = Math.floor(sl / 0.3125);
    const c0 = Math.floor((col + (row % 2) * 2) / 3);
    let c = SLATE[Math.floor(hash3(c0, row, 1, seed) * SLATE.length) % SLATE.length];
    if (hash3(c0, row, 4, seed) < 0.05) c = mix(c, 0x8a9a5a, 0.45);
    if (hash3(c0, row, 5, seed) < 0.03) c = shade(c, 0.78);
    if (sl - row * 0.3125 < 0.08) c = shade(c, 0.72);
    if ((col + (row % 2) * 2) % 3 === 0) c = shade(c, 0.87);
    return J(c, i, j, k, seed, 0.035);
  };
  const board = (i, j, k) => J((i + k) % 3 === 0 ? 0x3a2a1c : 0x4a3424, i, j, k, seed, 0.05);
  const white = (i, j, k) => {
    const c = WHITE[Math.floor(hash3(i, j >> 2, k, seed + 9) * WHITE.length) % WHITE.length];
    return J((i + k) % 3 === 0 ? shade(c, 0.9) : c, i, j, k, seed, 0.025);
  };
  return { oak, plaster, dressed, ashlar, plinth, slate, board, white };
}


/**
 * Herringbone in brick units (a brick is two units by one): which brick holds unit (u, v). h is 1 for a brick laid
 * along x and 0 for one laid along z; part is 0 for the brick's first unit and 1 for its second.
 */
function herring(u, v) {
  const T = [[0, 0, 1, 0], [1, 0, 1, 1], [0, 1, 0, 0], [0, 2, 0, 1]];
  for (const [cx, cy, h, part] of T) {
    const dx = u - cx;
    const dy = v - cy;
    if ((((dx + dy) % 2) + 2) % 2 === 0 && (((dx - dy) % 4) + 4) % 4 === 0) return { h, i: (dx + dy) / 2, j: (dx - dy) / 4, part };
  }
  return { h: 1, i: 0, j: 0, part: 0 };
}

/** Painters and small builders shared by the fine (0.0625) grids: the doors, the yard, the loft and the interior. */
function kit(G, seed) {
  const r = G.res;
  const ux = (i) => (i - G.ox + 0.5) * r;
  const uz = (k) => (k - G.oz + 0.5) * r;
  const wood = (base) => (i, j, k) => J(hash3(i >> 2, j >> 3, k >> 2, seed + 4) > 0.5 ? base : shade(base, 0.88), i, j, k, seed, 0.06);
  const iron = (i, j, k) => J(IRON, i, j, k, seed, 0.06);
  const steel = (i, j, k) => J(STEEL, i, j, k, seed, 0.04);
  const brass = (i, j, k) => J(BRASS[(((i + j + k) % 3) + 3) % 3], i, j, k, seed, 0.05);
  const straw = (i, j, k) => {
    const c = STRAW[Math.floor(hash3(i, j, k, seed + 5) * STRAW.length) % STRAW.length];
    return J(hash3(i >> 1, j, k >> 1, seed + 6) < 0.15 ? shade(c, 0.78) : c, i, j, k, seed, 0.06);
  };
  const leather = (i, j, k) => J(LEATHER[(((i + j + k) % 3) + 3) % 3], i, j, k, seed, 0.05);
  const dark = (i, j, k) => J((i + j) % 5 === 0 ? 0x1e150e : 0x2a1d14, i, j, k, seed, 0.05);
  const stone = (i, j, k) => J(DRESSED[Math.floor(hash3(i >> 2, j >> 2, k >> 2, seed + 8) * 3) % 3], i, j, k, seed, 0.05);
  /** Oak tongue-and-groove boards, two voxels to a board, laid along x (or z). */
  const boards = (alongZ = false) => (i, j, k) => {
    const row = Math.floor((j - G.oy) / 2);
    let c = hash3(row, (alongZ ? k : i) >> 4, 5, seed) > 0.5 ? 0x7a5230 : 0x6e4a2a;
    if ((j - G.oy) % 2 === 0) c = shade(c, 0.8);
    return J(c, i, j, k, seed, 0.05);
  };
  const line = (a, b, col, w = 0) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.03));
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      if (w) G.box(x - w, y - w, z - w, x + w, y + w, z + w, col);
      else G.set(x, y, z, typeof col === 'function' ? col(G.vx(x), G.vy(y), G.vz(z)) : col);
    }
  };
  /** A board brace from (x0, ya) to (x1, yb) across a panel, two voxels deep, one voxel proud in z0..z1. */
  const diag = (x0, x1, ya, yb, z0, z1, col) => {
    const i0 = G.vx(x0);
    const i1 = G.vx(x1);
    const ja = G.vy(ya);
    const jb = G.vy(yb);
    for (let i = i0; i < i1; i++) {
      const t = (i - i0 + 0.5) / (i1 - i0);
      const j = Math.floor(ja + (jb - ja) * t - 1);
      for (let k = G.vz(z0); k < G.vz(z1); k++) for (let d = 0; d < 2; d++) if (j + d >= Math.min(ja, jb) && j + d < Math.max(ja, jb)) G.put(i, j + d, k, col(i, j + d, k));
    }
  };
  const bale = (x0, y0, z0, x1, y1, z1, alongX) => {
    G.box(x0, y0, z0, x1, y1, z1, (i, j, k) => {
      const a = alongX ? i - G.vx(x0) : k - G.vz(z0);
      const len = alongX ? G.vx(x1) - G.vx(x0) : G.vz(z1) - G.vz(z0);
      if (a === Math.floor(len * 0.25) || a === Math.floor(len * 0.75)) return J(0x8a6a3a, i, j, k, seed, 0.05);
      return shade(straw(i, j, k), (i * 3 + j * 5 + k) % 4 === 0 ? 0.88 : 1);
    });
    for (let n = 0; n < 24; n++) {
      const xi = G.vx(x0) + Math.floor(hash3(n, 3, x0 * 7, seed) * (G.vx(x1) - G.vx(x0)));
      const zi = G.vz(z0) + Math.floor(hash3(n, 4, z0 * 7, seed) * (G.vz(z1) - G.vz(z0)));
      G.put(xi, G.vy(y1), zi, straw(xi, n, zi));
    }
  };
  /** A coopered bucket with two hoops and a wire handle, standing at y0; fill is the colour of what is in it. */
  const bucket = (bx, bz, fill, y0 = 0) => {
    const cx = G.vx(bx);
    const cz = G.vz(bz);
    const jb = G.vy(y0);
    for (let j = 0; j < 7; j++) {
      const rr = 3.2 + j * 0.12;
      for (let i = cx - 5; i <= cx + 5; i++)
        for (let k = cz - 5; k <= cz + 5; k++) {
          const d = Math.hypot(i + 0.5 - cx, k + 0.5 - cz);
          if (d > rr) continue;
          if (j === 6 && d < rr - 1.1) {
            if (fill != null) G.put(i, jb + j - 1, k, J(fill, i, j, k, seed, 0.1));
            continue;
          }
          if (d < rr - 1.1 && j > 0) continue;
          const hoop = j === 1 || j === 5;
          const stave = Math.floor((Math.atan2(k - cz, i - cx) + Math.PI) * 2.2) % 2;
          G.put(i, jb + j, k, hoop ? J(IRON, i, j, k, seed, 0.08) : J(stave ? 0x7a4e2c : 0x8a5a34, i, j, k, seed, 0.06));
        }
    }
    for (let t = 0; t <= 1; t += 0.05) G.put(Math.round(cx + Math.cos(Math.PI * t) * 4), jb + 7 + Math.round(Math.sin(Math.PI * t) * 3), cz, J(0x8a8f96, Math.round(t * 20), 0, 0, seed, 0.06));
  };
  /** A burlap sack of oats, tied at the neck, standing at y0 and leaning a little toward +x (lean 1) or -x (-1). */
  const sack = (sx, sz, h, lean, y0 = 0) => {
    const burlap = (i, j, k) => J((i + j) % 2 === 0 ? 0xb59a6a : 0xa88d5f, i, j, k, seed, 0.05);
    for (let j = 0; j < Math.round(h / r); j++) {
      const y = j * r;
      const tt = y / h;
      const rx = 0.19 * (1 - Math.pow(Math.max(0, tt - 0.6) / 0.4, 2) * 0.75) * (tt < 0.12 ? 0.85 + tt : 1);
      const rz = rx * 0.75;
      const ox = lean * tt * 0.1;
      for (let a = -rx; a <= rx; a += r)
        for (let b = -rz; b <= rz; b += r) if ((a * a) / (rx * rx) + (b * b) / (rz * rz) <= 1) G.set(sx + a + ox, y0 + y, sz + b, burlap(G.vx(sx + a), j, G.vz(sz + b)));
    }
    line([sx + lean * 0.1, y0 + h, sz], [sx + lean * 0.1, y0 + h + 0.08, sz], (i, j, k) => J(0x8a6a3a, i, j, k, seed, 0.05), 0.0625);
    for (const [a, b] of [[0.06, 0], [-0.06, 0.03], [0, -0.06]]) G.set(sx + lean * 0.1 + a, y0 + h + 0.14, sz + b, 0xb59a6a);
    G.box(sx - 0.07, y0 + h * 0.45, sz + 0.13, sx + 0.07, y0 + h * 0.6, sz + 0.15, 0x3a2a1a);
  };
  /** A glazed iron lantern with a candle, five voxels square and nine tall, its foot at y0, with a ring on top. */
  const lantern = (x, y0, z) => {
    const cx = G.vx(x);
    const cz = G.vz(z);
    const jb = G.vy(y0);
    for (let j = 0; j < 9; j++)
      for (let i = -2; i <= 2; i++)
        for (let k = -2; k <= 2; k++) {
          const corner = Math.abs(i) === 2 && Math.abs(k) === 2;
          const edge = Math.abs(i) === 2 || Math.abs(k) === 2;
          if (j === 0 || j === 8) {
            if (!corner) G.put(cx + i, jb + j, cz + k, J(IRON, i, j, k, seed, 0.06));
          } else if (corner) G.put(cx + i, jb + j, cz + k, J(IRON, i, j, k, seed, 0.06));
          else if (edge) G.put(cx + i, jb + j, cz + k, J(j > 2 && j < 6 ? 0xffd27a : 0xffb347, i, j, k, seed, 0.06), true);
          else if (j > 1 && j < 6 && i === 0 && k === 0) G.put(cx + i, jb + j, cz + k, 0xfff2b0, true);
        }
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) G.put(cx + i, jb + 9, cz + k, IRON);
    G.put(cx, jb + 10, cz, IRON_HI);
  };
  /** A horseshoe nailed up open end upward, for luck, flat in the x-y plane at z. */
  const horseshoe = (cx, cy, z) => {
    for (let a = -4; a <= 4; a++)
      for (let b = -4; b <= 4; b++) {
        const x = a * r;
        const y = b * r;
        const d = Math.hypot(x, y * 1.08);
        const arm = y > 0 && y < 0.22 && Math.abs(x) > 0.1 && Math.abs(x) < 0.2;
        if (!arm && (y > 0 || d > 0.21 || d < 0.1)) continue;
        const nail = (Math.abs(a) === 2 && b === -2) || (Math.abs(a) === 3 && b === 1);
        G.set(cx + x, cy + y, z, nail ? 0x2a2a2e : J(0xa9aeb6, a, b, 3, seed, 0.06));
      }
  };
  /**
   * A saddle on a rack bar that runs along z at x = cx, its top at yb: the pad draped over the bar, the dipped seat
   * between pommel and cantle, flaps down each side, stitched edges, stirrup leathers and irons, and the girth.
   */
  const saddle = (cx, za, zb, yb, opt = {}) => {
    const hide = opt.hide || LEATHER;
    const lea = (i, j, k) => J(hide[(((i + j + k) % hide.length) + hide.length) % hide.length], i, j, k, seed, 0.05);
    const pad = opt.pad ?? 0x8e2a22;
    const trim = opt.trim ?? 0xd9a843;
    for (let k = G.vz(za + 0.08); k < G.vz(zb - 0.08); k++)
      for (let d = -0.42; d <= 0.42; d += r) {
        const y = yb + 0.03 - Math.max(0, Math.abs(d) - 0.08) * 0.95;
        if (y < yb - 0.41) continue;
        const zu = uz(k);
        const border = Math.abs(d) > 0.33 || zu < za + 0.15 || zu > zb - 0.15;
        G.set(cx + d, y, zu, J(border ? trim : (Math.round(d * 16) + k) % 7 === 0 ? shade(pad, 0.85) : pad, k, Math.round(d * 16), 1, seed, 0.05));
      }
    const zm = (za + zb) / 2;
    for (let k = G.vz(zm - 0.38); k < G.vz(zm + 0.38); k++) {
      const zu = uz(k);
      const t = (zu - zm) / 0.38;
      const seat = yb + 0.1 + 0.1 * t * t + (t > 0.82 ? (t - 0.82) * 0.9 : 0) + (t < -0.78 ? (-0.78 - t) * 1.1 : 0);
      for (let d = -0.32; d <= 0.32; d += r) {
        const a = Math.abs(d);
        const y = a < 0.16 ? seat : seat - (a - 0.16) * 2.4;
        const edge = a > 0.27 || Math.abs(t) > 0.92;
        G.set(cx + d, y, zu, edge && k % 2 === 0 ? opt.stitch ?? 0xc9a06a : lea(k, Math.round(d * 16), 2));
        if (a > 0.16) G.set(cx + d, y + r, zu, lea(k, Math.round(d * 16), 3));
      }
    }
    for (const s of [-1, 1]) {
      const x = cx + s * 0.34;
      line([x, yb - 0.08, zm + 0.08], [x, yb - 0.5, zm + 0.08], lea);
      for (let a = 0; a <= Math.PI; a += 0.12) G.set(x, yb - 0.58 + Math.sin(a) * 0.1, zm + 0.08 + Math.cos(a) * 0.07, opt.irons ?? IRON_HI);
      G.box(x - r, yb - 0.64, zm, x + r, yb - 0.5775, zm + 0.17, opt.irons ? steel : iron);
    }
    line([cx - 0.36, yb - 0.14, zm - 0.12], [cx - 0.4, yb - 0.74, zm - 0.1], (i, j, k) => J(shade(hide[0], 0.7), i, j, k, seed, 0.05));
    G.box(cx - 0.4375, yb - 0.76, zm - 0.1875, cx - 0.375, yb - 0.6975, zm - 0.0625, IRON_HI);
  };
  /** A bridle hung on a peg: headstall loop, browband and noseband, bit rings and the reins in a loop below. */
  const bridle = (x, y, z, alongX = false, col = leather) => {
    const at = (a, b) => (alongX ? [x + b, y + a, z] : [x, y + a, z + b]);
    for (let t = 0; t < Math.PI * 2; t += 0.08) {
      const [px, py, pz] = at(Math.sin(t) * 0.2 - 0.08, Math.cos(t) * 0.07);
      G.set(px, py, pz, col(Math.round(t * 9), 0, 0));
    }
    for (const a of [0.0, -0.2]) for (let b = -0.08; b <= 0.08; b += r) G.set(...at(a, b), col(1, 2, 3));
    for (const b of [-0.09, 0.09]) G.set(...at(-0.28, b), 0xc9ccd2);
    for (let t = 0; t < Math.PI; t += 0.1) G.set(...at(-0.3 - Math.sin(t) * 0.38, Math.cos(t) * 0.1), col(Math.round(t * 9), 1, 0));
  };
  return { ux, uz, wood, iron, steel, brass, straw, leather, dark, stone, boards, line, diag, bale, bucket, sack, lantern, horseshoe, saddle, bridle };
}

/* ------------------------------------------------------------------ */
/* Walls and frame (stay up inside), roof and gables (lift off): 0.125 */
/* ------------------------------------------------------------------ */

function frame(seed) {
  const { width: W, depth: D, plinth: PL, eave: E, ridge: RG } = RIDING;
  const B = grid(0.125, -9.125, 0, -9.0, 9.0, 8.875, 1.375);
  const R = grid(0.125, -9.125, 0, -9.0, 9.0, 8.875, 1.375);
  let G = B;
  const r = B.res;
  const ux = (i) => (i - B.ox + 0.5) * r;
  const uz = (k) => (k - B.oz + 0.5) * r;
  const P = paints(B, seed);
  const T = (x0, y0, z0, x1, y1, z1, col = P.oak) => G.box(x0, y0, z0, x1, y1, z1, col);
  const cut = (x0, y0, z0, x1, y1, z1) => G.M.carve(G.vx(x0), G.vy(y0), G.vz(z0), G.vx(x1), G.vy(y1), G.vz(z1));
  /** A brace from a to b; `flat` = [axis, lo, hi] keeps it to the frame's outer layer on that axis. */
  const strut = (a, b, h = r, col = P.oak, flat = null) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (r * 0.5)));
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      if (flat?.[0] === 'z') G.box(x - h, y - h, flat[1], x + h, y + h, flat[2], col);
      else if (flat?.[0] === 'x') G.box(flat[1], y - h, z - h, flat[2], y + h, z + h, col);
      else G.box(x - h, y - h, z - h, x + h, y + h, z + h, col);
    }
  };
  const post = (b) => (b <= -W / 2 ? [-W / 2, -W / 2 + 0.25] : b >= W / 2 ? [W / 2 - 0.25, W / 2] : [b - 0.125, b + 0.125]);
  const zc = -D / 2;
  const pitch = (RG - E) / (D / 2);
  const roofTop = (zu) => E + (D / 2 - Math.abs(zu - zc)) * pitch;
  const dTop = (xu) => DORMER.apex - Math.abs(xu) * DORMER.pitch;
  const inDormer = (xu, zu) => Math.abs(xu) < DORMER.half && zu > -4 && roofTop(zu) < dTop(xu) - 0.05;
  const inChimney = (xu, zu) => xu > -8.75 && xu < -8.125 && zu > -4.625 && zu < -3.375;
  const surround = (c, h) => {
    T(c - h - 0.125, WIN.y0 - 0.125, -0.25, c + h + 0.125, 2.5, 0);
    T(c - h - 0.25, WIN.y0 - 0.125, -0.25, c + h + 0.25, WIN.y0, 0.125);
  };

  /* ---- The walls, their frame, the tie beams and the foot of the chimney: these stay up inside. ---- */
  G.box(-W / 2 - 0.125, 0, -0.375, W / 2 + 0.125, PL, 0.125, P.plinth(true, seed + 11));
  G.box(-W / 2 - 0.125, 0, -D - 0.125, W / 2 + 0.125, PL, -D + 0.25, P.plinth(true, seed + 12));
  G.box(-W / 2 - 0.125, 0, -D - 0.125, -W / 2 + 0.25, PL, 0.125, P.plinth(false, seed + 13));
  G.box(W / 2 - 0.25, 0, -D - 0.125, W / 2 + 0.125, PL, 0.125, P.plinth(false, seed + 14));
  // Plaster infill, one voxel back from the face of the frame.
  G.box(-W / 2, PL, -0.25, W / 2, E, -0.125, P.plaster);
  G.box(-W / 2, PL, -D + 0.125, W / 2, E, -D + 0.25, P.plaster);
  G.box(-W / 2 + 0.125, PL, -D, -W / 2 + 0.25, E, 0, P.plaster);
  G.box(W / 2 - 0.25, PL, -D, W / 2 - 0.125, E, 0, P.plaster);

  // Front: sill, mid rail and top plate, the corner and bay posts, the doorway's jambs and lintel, the window surrounds.
  T(-W / 2, PL, -0.25, W / 2, PL + 0.25, 0);
  T(-W / 2, 2.5, -0.25, W / 2, 2.75, 0);
  T(-W / 2 - 0.125, E - 0.25, -0.375, W / 2 + 0.125, E, 0.125);
  for (const b of [-W / 2, RIDING.office, RIDING.feed, W / 2]) {
    const [a, c] = post(b);
    T(a, PL, -0.25, c, E, 0);
  }
  T(-RIDING.door - 0.25, 0, -0.375, -RIDING.door, E - 0.25, 0.125);
  T(RIDING.door, 0, -0.375, RIDING.door + 0.25, E - 0.25, 0.125);
  T(-RIDING.door - 0.375, RIDING.doorTop, -0.375, RIDING.door + 0.375, RIDING.doorTop + 0.25, 0.125);
  for (const c of WINDOWS) surround(c, WIN.half);
  for (const c of LEADED) surround(c, WIN.lead);

  // Back: the same rails, a post at every stall partition, an X brace in each bay, a barred vent high in each stall.
  T(-W / 2, PL, -D, W / 2, PL + 0.25, -D + 0.25);
  T(-W / 2, 2.5, -D, W / 2, 2.75, -D + 0.25);
  T(-W / 2 - 0.125, E - 0.25, -D - 0.125, W / 2 + 0.125, E, -D + 0.375);
  const back = [-W / 2, RIDING.office, -1.6, 1.6, RIDING.feed, W / 2];
  for (const b of back) {
    const [a, c] = post(b);
    T(a, PL, -D, c, E, -D + 0.25);
  }
  for (let n = 0; n < back.length - 1; n++) {
    const xa = post(back[n])[1] + 0.125;
    const xb = post(back[n + 1])[0] - 0.125;
    strut([xa, PL + 0.375, -D + 0.125], [xb, 2.375, -D + 0.125], r, P.oak, ['z', -D, -D + 0.125]);
    strut([xa, 2.375, -D + 0.125], [xb, PL + 0.375, -D + 0.125], r, P.oak, ['z', -D, -D + 0.125]);
  }
  // Side walls: rails, posts and X braces.
  for (const s of [-1, 1]) {
    const xt = s < 0 ? -W / 2 : W / 2 - 0.25;
    T(xt, PL, -D, xt + 0.25, PL + 0.25, 0);
    T(xt, 2.5, -D, xt + 0.25, 2.75, 0);
    T(s < 0 ? xt - 0.125 : xt, E - 0.25, -D - 0.125, s < 0 ? xt + 0.25 : xt + 0.375, E, 0.125);
    const zs = [-D, (-D * 2) / 3, -D / 3, 0];
    for (const z of zs) {
      const za = z <= -D ? -D : z >= 0 ? -0.25 : z - 0.125;
      T(xt, PL, za, xt + 0.25, E, za + 0.25);
    }
    for (let n = 0; n < zs.length - 1; n++) {
      const za = Math.max(zs[n], -D + 0.25) + 0.125;
      const zb = Math.min(zs[n + 1], -0.25) - 0.125;
      const outer = s < 0 ? ['x', -W / 2, -W / 2 + 0.125] : ['x', W / 2 - 0.125, W / 2];
      strut([xt + 0.125, PL + 0.375, za], [xt + 0.125, 2.375, zb], r, P.oak, outer);
      strut([xt + 0.125, 2.375, za], [xt + 0.125, PL + 0.375, zb], r, P.oak, outer);
    }
  }

  // Openings: the doorway through plinth and wall, the windows, the stall vents (with their bars).
  cut(-RIDING.door, 0, -0.5, RIDING.door, RIDING.doorTop, 0.25);
  for (const c of WINDOWS) cut(c - WIN.half, WIN.y0, -0.375, c + WIN.half, WIN.y1, 0.125);
  for (const c of LEADED) cut(c - WIN.lead, WIN.y0, -0.375, c + WIN.lead, WIN.y1, 0.125);
  for (const c of RIDING.stalls) {
    cut(c - 0.375, 2.875, -D - 0.125, c + 0.375, 3.25, -D + 0.25);
    for (const x of [c - 0.1875, c + 0.0625]) G.box(x, 2.875, -D, x + 0.125, 3.25, -D + 0.125, IRON);
  }

  // The foot of the office stove's chimney against the left wall, with its weathered shoulder.
  G.box(-8.875, 0, -4.875, -8.0, 3.4, -3.125, P.ashlar);
  G.box(-8.875, 3.4, -4.75, -8.0, 3.525, -3.25, P.dressed);

  /* ---- The tie beams, the gables above the eaves, the loft floor, the roof, the dormer, cupola and chimney stack. ---- */
  G = R;
  for (const x of [RIDING.office, -1.6, 1.6, RIDING.feed]) T(x - 0.125, E - 0.5, -D + 0.25, x + 0.125, E - 0.25, -0.25);
  for (const s of [-1, 1]) {
    const xt = s < 0 ? -W / 2 : W / 2 - 0.25;
    const xp = s < 0 ? -W / 2 + 0.125 : W / 2 - 0.25;
    for (let k = G.vz(-D); k < G.vz(0); k++) {
      const top = roofTop(uz(k)) - 0.25;
      for (let j = G.vy(E); j < G.vy(top); j++) for (let i = G.vx(xp); i < G.vx(xp + 0.125); i++) G.put(i, j, k, P.plaster(i, j, k));
    }
    T(xt, E, zc - 0.125, xt + 0.25, RG - 0.25, zc + 0.125);
    T(xt, 5.25, zc - 1.2, xt + 0.25, 5.5, zc + 1.2);
    strut([xt + 0.125, E + 0.125, -1.0], [xt + 0.125, 5.25, zc + 0.25]);
    strut([xt + 0.125, E + 0.125, -D + 1.0], [xt + 0.125, 5.25, zc - 0.25]);
  }
  // A louvred vent in the right gable each side of the king post (the left gable has the chimney).
  for (const [za, zb] of [[zc - 0.625, zc - 0.125], [zc + 0.125, zc + 0.625]]) {
    for (let k = G.vz(za); k < G.vz(zb); k++)
      for (let j = G.vy(5.5); j < G.vy(5.875); j++)
        for (let i = G.vx(W / 2 - 0.25); i < G.vx(W / 2); i++) G.put(i, j, k, (j + i) % 2 === 0 ? P.oak(i, j, k) : 0x1c140e);
  }
  // The loft floor over the whole building, on the top plates.
  G.box(-W / 2 + 0.25, E, -D + 0.25, W / 2 - 0.25, E + 0.125, -0.25, P.board);

  // The roof: slates on boards, broken by the dormer and the chimney.
  for (let k = G.vz(-D - 0.75); k < G.vz(0.75); k++) {
    const zu = uz(k);
    const top = G.vy(roofTop(zu));
    for (let i = G.vx(-W / 2 - 0.5); i < G.vx(W / 2 + 0.5); i++) {
      const xu = ux(i);
      if (inDormer(xu, zu) || inChimney(xu, zu)) continue;
      const sl = Math.abs(zu - zc);
      G.put(i, top, k, P.slate(i, top, k, sl, i));
      G.put(i, top - 1, k, P.slate(i, top - 1, k, sl, i));
      G.put(i, top - 2, k, P.board(i, top - 2, k));
    }
    for (const i of [G.vx(-W / 2 - 0.5) - 1, G.vx(W / 2 + 0.5)]) {
      if (inChimney(ux(i), zu)) continue;
      for (let j = top - 3; j <= top; j++) G.put(i, j, k, P.oak(i, j, k));
    }
  }
  // Rafter tails under both eaves.
  for (let x = -W / 2 + 0.25; x < W / 2; x += 0.5) {
    const i = G.vx(x);
    for (const [za, zb] of [[0, 0.625], [-D - 0.625, -D]]) {
      for (let k = G.vz(za); k < G.vz(zb); k++) {
        const zu = uz(k);
        if (inDormer(x, zu)) continue;
        G.put(i, G.vy(roofTop(zu)) - 3, k, P.oak(i, 0, k));
      }
    }
  }
  // Ridge cap, and a turned finial over the right gable.
  for (let i = G.vx(-W / 2 - 0.625); i < G.vx(W / 2 + 0.625); i++) {
    const xu = ux(i);
    if (inChimney(xu, zc) || Math.abs(xu) < CUPOLA.half) continue;
    const top = G.vy(RG);
    for (const k of [G.vz(zc) - 1, G.vz(zc)]) G.put(i, top, k, J(0x2d3038, i, top, k, seed, 0.05));
  }
  T(W / 2 + 0.5, RG - 0.25, zc - 0.0625, W / 2 + 0.625, RG + 0.375, zc + 0.0625);
  T(W / 2 + 0.4375, RG + 0.375, zc - 0.125, W / 2 + 0.6875, RG + 0.625, zc + 0.125);

  // The hay-loft dormer over the doors: its front wall up into a little gable, the loft door, side cheeks, its roof.
  const DH = DORMER.half;
  for (let i = G.vx(-DH); i < G.vx(DH); i++) {
    const top = dTop(ux(i)) - 0.25;
    for (let j = G.vy(E); j < G.vy(top); j++) for (let k = G.vz(-0.25); k < G.vz(-0.125); k++) G.put(i, j, k, P.plaster(i, j, k));
  }
  T(-DH, E, -0.25, DH, E + 0.25, 0);
  T(-DH, E, -0.25, -DH + 0.25, 5.1, 0);
  T(DH - 0.25, E, -0.25, DH, 5.1, 0);
  T(-0.85, E, -0.25, -0.6, 5.6, 0);
  T(0.6, E, -0.25, 0.85, 5.6, 0);
  T(-0.85, 5.35, -0.25, 0.85, 5.6, 0);
  T(-DH, 4.85, -0.25, -0.85, 5.1, 0);
  T(0.85, 4.85, -0.25, DH, 5.1, 0);
  T(-0.125, 5.6, -0.25, 0.125, dTop(0) - 0.25, 0);
  cut(-0.6, 3.85, -0.375, 0.6, 5.35, 0.125);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -DH : DH - 0.125;
    const wallTop = dTop(DH) - 0.25;
    for (let k = G.vz(-2.2); k < G.vz(-0.25); k++) {
      const bottom = roofTop(uz(k));
      if (bottom >= wallTop) continue;
      for (let j = G.vy(bottom - 0.25); j < G.vy(wallTop); j++) for (let i = G.vx(x0); i < G.vx(x0 + 0.125); i++) G.put(i, j, k, P.plaster(i, j, k));
    }
    T(x0, wallTop - 0.25, -1.75, x0 + 0.125, wallTop, -0.25);
  }
  for (let i = G.vx(-DH - 0.25); i < G.vx(DH + 0.25); i++) {
    const xu = ux(i);
    const yd = dTop(xu);
    const top = G.vy(yd);
    for (let k = G.vz(-4.0); k < G.vz(0.5); k++) {
      if (yd < roofTop(uz(k)) + 0.0625) continue;
      const kk = k - G.vz(0.5);
      G.put(i, top, k, P.slate(i, top, k, Math.abs(xu), kk));
      G.put(i, top - 1, k, P.slate(i, top - 1, k, Math.abs(xu), kk));
      G.put(i, top - 2, k, P.board(i, top - 2, k));
    }
    for (let j = top - 3; j <= top; j++) G.put(i, j, G.vz(0.5), P.oak(i, j, 0));
  }
  for (let k = G.vz(-3.8); k < G.vz(0.625); k++) for (const i of [G.vx(0) - 1, G.vx(0)]) G.put(i, G.vy(DORMER.apex), k, J(0x2d3038, i, k, 1, seed, 0.05));
  // The hoist beam out of the dormer's gable, on a knee brace.
  T(-0.125, 5.85, -0.5, 0.125, 6.1, 1.25);
  strut([0, 5.66, 0.06], [0, 5.85, 0.56]);

  // The cupola astride the ridge: a white boarded base, louvred sides, an oak frieze and a copper roof.
  const C = CUPOLA;
  for (let i = G.vx(-C.half); i < G.vx(C.half); i++)
    for (let k = G.vz(zc - C.half); k < G.vz(zc + C.half); k++) {
      for (let j = G.vy(roofTop(uz(k)) - 0.25); j < G.vy(C.base); j++) G.put(i, j, k, P.white(i, j, k));
      for (let j = G.vy(C.base); j < G.vy(C.frieze); j++) {
        const ex = i === G.vx(-C.half) || i === G.vx(C.half) - 1;
        const ez = k === G.vz(zc - C.half) || k === G.vz(zc + C.half) - 1;
        if (!ex && !ez) G.put(i, j, k, 0x1c1814);
        else if (ex && ez) G.put(i, j, k, P.oak(i, j, k));
        else G.put(i, j, k, (j - G.vy(C.base)) % 2 === 0 ? P.white(i, j, k) : shade(P.white(i, j, k), 0.5));
      }
    }
  T(-C.half - 0.125, C.frieze, zc - C.half - 0.125, C.half + 0.125, C.eave, zc + C.half + 0.125);
  const span = C.half + 0.25;
  for (let i = G.vx(-span); i < G.vx(span); i++)
    for (let k = G.vz(zc - span); k < G.vz(zc + span); k++) {
      const ax = Math.abs(ux(i));
      const az = Math.abs(uz(k) - zc);
      const d = Math.max(ax, az);
      const top = G.vy(C.apex - (d / span) * (C.apex - C.eave));
      const hip = Math.abs(ax - az) < 0.07;
      for (let j = top - 1; j <= top; j++) {
        let c = COPPER[Math.floor(hash3(i, j, k, seed + 21) * COPPER.length) % COPPER.length];
        if (hip || (ax > az ? k : i) % 3 === 0) c = shade(c, 1.12);
        G.put(i, j, k, J(c, i, j, k, seed, 0.04));
      }
    }

  // The chimney stack above the eaves: coursed stone, a cap and two clay pots.
  G.box(-8.75, 3.525, -4.625, -8.125, 7.5, -3.375, P.ashlar);
  G.box(-8.875, 7.5, -4.75, -8.0, 7.625, -3.25, P.dressed);
  for (const z of [-4.3, -3.7]) {
    G.box(-8.75, 7.625, z - 0.1875, -8.375, 8.0, z + 0.1875, (i, j, k) => J(j % 2 ? 0xb5603a : 0xa45434, i, j, k, seed, 0.05));
    G.put(G.vx(-8.5625), G.vy(7.9375), G.vz(z), 0x140e0a);
  }
  return { body: B, roof: R };
}

/* ------------------------------------------------------------------ */
/* The front's fittings: sliding doors, shutters, lanterns (0.0625)    */
/* ------------------------------------------------------------------ */

function front(seed) {
  const G = grid(0.0625, -8.75, 0, -0.5, 8.75, 3.625, 1.5);
  const K = kit(G, seed);
  const { wood, iron, line, diag, lantern } = K;
  const green = (n) => (i, j, k) => {
    let c = GREEN[Math.floor(hash3(i >> 1, n, 3, seed) * GREEN.length) % GREEN.length];
    if (i % 2 === 0) c = shade(c, 0.8);
    return J(c, i, j, k, seed, 0.04);
  };
  const frameGreen = (i, j, k) => J(shade(GREEN[1], 1.15), i, j, k, seed, 0.04);

  // ---- The main doors: two ledged-and-braced green leaves hung from an iron track, slid open each side. ----
  const top = 2.8125;
  for (const s of [-1, 1]) {
    const xa = s < 0 ? -2.625 : 1.375;
    const xb = xa + 1.25;
    G.box(xa, 0.0625, 0.125, xb, top, 0.25, green(s));
    G.box(xa, 0.0625, 0.25, xa + 0.125, top, 0.3125, frameGreen);
    G.box(xb - 0.125, 0.0625, 0.25, xb, top, 0.3125, frameGreen);
    for (const [ya, yb] of [[0.0625, 0.25], [1.375, 1.5625], [top - 0.1875, top]]) G.box(xa, ya, 0.25, xb, yb, 0.3125, frameGreen);
    // An X brace in each half of the leaf.
    for (const [ya, yb] of [[0.25, 1.375], [1.5625, top - 0.1875]]) {
      diag(xa + 0.125, xb - 0.125, ya, yb, 0.25, 0.3125, frameGreen);
      diag(xa + 0.125, xb - 0.125, yb, ya, 0.25, 0.3125, frameGreen);
    }
    // Hanger straps up to the wheels that ride the track, and a D handle on the inner stile.
    for (const x of [xa + 0.1875, xb - 0.25]) {
      G.box(x, top - 0.375, 0.3125, x + 0.0625, 3.0, 0.375, iron);
      for (let a = 0; a < Math.PI * 2; a += 0.2) G.set(x + 0.03 + Math.cos(a) * 0.08, 3.06 + Math.sin(a) * 0.08, 0.25, IRON_HI);
      G.set(x + 0.03, 3.06, 0.375, IRON);
    }
    const hx = s < 0 ? xb - 0.0625 : xa;
    G.box(hx, 1.125, 0.3125, hx + 0.0625, 1.1875, 0.4375, iron);
    G.box(hx, 1.5, 0.3125, hx + 0.0625, 1.5625, 0.4375, iron);
    G.box(hx, 1.1875, 0.375, hx + 0.0625, 1.5, 0.4375, iron);
  }
  // The track the length of both doors' travel, on brackets into the lintel; stops at its ends.
  G.box(-2.8125, 2.9375, 0.25, 2.8125, 3.0, 0.3125, iron);
  for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) G.box(x - 0.0625, 2.875, 0.125, x + 0.0625, 3.0, 0.25, iron);
  for (const x of [-2.8125, 2.75]) G.box(x, 2.9375, 0.25, x + 0.0625, 3.125, 0.375, IRON_HI);

  // ---- A lantern over the doorway on a scrolled bracket. ----
  G.box(-0.0625, 3.125, -0.125, 0.0625, 3.3125, -0.0625, iron);
  line([0, 3.2, -0.0625], [0, 3.2, 0.55], iron);
  line([0, 3.02, 0.125], [0, 3.18, 0.4], iron);
  line([0, 3.08, 0.55], [0, 3.2, 0.55], iron);
  for (let a = 0; a < Math.PI * 1.5; a += 0.15) G.set(0, 3.08 + Math.sin(a) * 0.05, 0.25 + Math.cos(a) * 0.05, IRON_HI);
  lantern(0, 2.45, 0.55);
  // And on the bay posts either side of the windows.
  for (const b of [RIDING.office, RIDING.feed]) {
    line([b, 3.05, 0], [b, 3.05, 0.34], iron);
    line([b, 2.8, 0], [b, 3.02, 0.25], iron);
    for (let a = 0; a < Math.PI * 1.5; a += 0.15) G.set(b, 2.86 + Math.sin(a) * 0.06, 0.12 + Math.cos(a) * 0.06, IRON_HI);
    lantern(b, 2.42, 0.34);
  }

  // ---- Windows: glazing bars in an oak sash, louvred shutters folded back, a flower box under each. ----
  for (const c of WINDOWS) {
    const h = WIN.half;
    G.box(c - h, WIN.y0, -0.1875, c + h, WIN.y1, -0.125, (i, j, k) => {
      const li = i - G.vx(c - h);
      const lj = j - G.vy(WIN.y0);
      if (li === 7 || li === 8 || lj === 7 || lj === 8) return J(OAK2, i, j, k, seed, 0.05);
      if (li === 3 || li === 12 || lj === 3 || lj === 12) return 0x2c2622;
      return J(hash3(li, lj, c * 3, seed) < 0.2 ? 0xffe6b8 : 0xffd9a0, i, j, k, seed, 0.04);
    }, 2);
    for (const s of [-1, 1]) {
      const xa = s < 0 ? c - h - 0.625 : c + h + 0.125;
      const xb = xa + 0.5;
      G.box(xa, WIN.y0, 0, xb, WIN.y1, 0.0625, (i, j, k) => {
        const li = i - G.vx(xa);
        const lj = j - G.vy(WIN.y0);
        const g = GREEN[Math.floor(hash3(Math.round(c), s, 4, seed) * GREEN.length) % GREEN.length];
        if (li === 0 || li === 7 || lj === 0 || lj === 15 || lj === 8) return J(shade(g, 1.12), i, j, k, seed, 0.04);
        return J(lj % 2 === 0 ? g : shade(g, 0.55), i, j, k, seed, 0.04);
      });
      const hinge = s < 0 ? xb - 0.25 : xa;
      for (const y of [WIN.y0 + 0.1875, WIN.y1 - 0.25]) G.box(hinge, y, 0.0625, hinge + 0.25, y + 0.0625, 0.125, iron);
      const dog = s < 0 ? xa - 0.0625 : xb;
      G.box(dog, WIN.y0 + 0.0625, 0, dog + 0.0625, WIN.y0 + 0.25, 0.125, iron);
      G.set(dog + (s < 0 ? 0.0625 : -0.0625), WIN.y0 + 0.1875, 0.0625, IRON_HI);
    }
    flowerBox(G, seed, c - 0.6, c + 0.6);
  }
  // The office's two leaded windows, and a flower box under the one by the door.
  for (const c of LEADED) {
    const h = WIN.lead;
    G.box(c - h, WIN.y0, -0.1875, c + h, WIN.y1, -0.125, (i, j, k) => {
      const li = i - G.vx(c - h);
      const lj = j - G.vy(WIN.y0);
      if (li === 4 || li === 5 || lj === 7 || lj === 8) return J(OAK2, i, j, k, seed, 0.05);
      if ((li + lj) % 4 === 0 || (li - lj + 40) % 4 === 0) return 0x2c2a2a;
      return J(hash3(li, lj, 1, seed) < 0.2 ? 0xffe6b8 : 0xffd9a0, i, j, k, seed, 0.04);
    }, 2);
  }
  flowerBox(G, seed, LEADED[1] - 0.4, LEADED[1] + 0.4);
  // A bench under it, for whoever waits on the stable master.
  G.box(-6.15, 0.4375, 0.125, -5.0, 0.5, 0.5, wood(0x6a4426));
  for (const x of [-6.05, -5.15]) for (const z of [0.1875, 0.375]) G.box(x, 0, z, x + 0.0625, 0.4375, z + 0.0625, wood(0x5c3a20));

  // ---- The hanging sign's bracket and chains off the right corner post (the board is on the fine grid). ----
  line([7.875, 3.1, 0], [7.875, 3.1, 1.45], iron);
  for (let t = 0; t <= 1; t += 0.02) G.set(7.875, 2.55 + Math.sin(t * Math.PI * 0.5) * 0.55, t * 0.85, IRON);
  for (let a = 0; a < Math.PI * 1.6; a += 0.2) G.set(7.875, 2.86 + Math.sin(a) * 0.07, 0.42 + Math.cos(a) * 0.07, IRON_HI);
  G.box(7.8125, 3.0625, 1.4375, 7.9375, 3.1875, 1.5, iron);
  for (const z of [0.45, 1.2]) for (let y = 2.86; y < 3.1; y += 0.0625) G.set(7.875 + (Math.round(y * 16) % 2 ? 0.0625 : 0), y, z, IRON);

  // ---- Ivy climbing the right front corner over the plinth and up the plaster. ----
  let ix = 7.64;
  let iy = 0.1;
  for (let n = 0; n < 150; n++) {
    ix = clamp(ix + (hash3(n, 1, 0, seed + 40) - 0.52) * 0.12, 7.55, 7.74);
    iy += 0.025 + hash3(n, 2, 0, seed + 40) * 0.02;
    if (iy > 3.2) break;
    const z = iy < 1 ? 0.125 : -0.125;
    G.set(ix, iy, z, J(0x4a3a22, n, 0, 0, seed, 0.06));
    if (n % 2 === 0)
      for (let m = 0; m < 4; m++)
        G.set(ix + (hash3(n, m, 3, seed) - 0.5) * 0.25, iy + (hash3(n, m, 4, seed) - 0.5) * 0.18, z + 0.0625, LEAF[(n + m) % LEAF.length]);
  }
  return G;
}

/** A planted window box on two iron brackets, in front of the sill from x0 to x1: geraniums and trailing leaves. */
function flowerBox(G, seed, x0, x1) {
  const wood = (i, j, k) => J(hash3(i >> 2, j, k, seed + 4) > 0.5 ? GREEN[2] : shade(GREEN[2], 0.88), i, j, k, seed, 0.05);
  G.box(x0, 1.0625, 0.125, x1, 1.3125, 0.375, wood);
  G.box(x0 + 0.0625, 1.25, 0.1875, x1 - 0.0625, 1.3125, 0.3125, (i, j, k) => J(0x3a2a1c, i, j, k, seed, 0.05));
  const n = Math.round((x1 - x0) * 30);
  for (let m = 0; m < n; m++) {
    const x = x0 + 0.06 + hash3(m, 1, x0 * 5, seed + 30) * (x1 - x0 - 0.12);
    const z = 0.19 + hash3(m, 2, x0 * 5, seed + 30) * 0.13;
    const h = 1.3125 + 0.06 + hash3(m, 3, x0 * 5, seed + 30) * 0.16;
    G.set(x, h - 0.0625, z, LEAF[m % LEAF.length]);
    G.set(x, h, z, FLOWERS[Math.floor(hash3(m, 4, x0 * 5, seed + 30) * FLOWERS.length) % FLOWERS.length]);
  }
  for (let m = 0; m < Math.round((x1 - x0) * 10); m++) {
    const x = x0 + 0.05 + m * 0.09;
    if (x > x1 - 0.05) break;
    for (let t = 0; t <= 1; t += 0.12) G.set(x + t * 0.03, 1.22 - t * (0.22 + (m % 3) * 0.06), 0.41 + t * 0.02, LEAF[(m + Math.round(t * 5)) % 4]);
  }
  for (const x of [x0 + 0.1, x1 - 0.1]) {
    for (let t = 0; t <= 1; t += 0.05) G.set(x, 1.0625 - t * 0.25, 0.32 - t * 0.19, IRON);
    G.set(x, 1.0, 0.125, IRON);
  }
}

/* ------------------------------------------------------------------ */
/* The loft behind the dormer's doors, its hoist (0.0625; lifts off)   */
/* ------------------------------------------------------------------ */

function loft(seed) {
  const G = grid(0.0625, -1.5, 3.0, -1.625, 1.5, 7.25, 1.5);
  const K = kit(G, seed);
  const { wood, iron, straw, dark, line, bale } = K;
  // Dark behind the doors, a boarded floor, bales and hay spilling over the sill; the doors folded back.
  G.box(-0.75, 3.6, -1.25, 0.75, 5.5, -1.1875, dark);
  G.box(-0.75, 3.6, -1.25, -0.6875, 5.5, -0.25, dark);
  G.box(0.6875, 3.6, -1.25, 0.75, 5.5, -0.25, dark);
  G.box(-0.75, 5.4375, -1.25, 0.75, 5.5, -0.25, dark);
  G.box(-0.6, 3.8125, -1.1875, 0.6, 3.875, -0.125, wood(0x4a3424));
  bale(-0.55, 3.875, -1.15, 0.35, 4.3125, -0.7, true);
  bale(-0.45, 4.3125, -1.15, 0.45, 4.75, -0.7, true);
  bale(0.05, 3.875, -0.65, 0.55, 4.3125, -0.2, false);
  for (let n = 0; n < 40; n++) {
    const x = -0.55 + hash3(n, 1, 7, seed) * 1.1;
    const z = -0.6 + hash3(n, 2, 7, seed) * 0.62;
    G.set(x, 3.875, z, straw(n, 0, 7));
    if (z > -0.05 && n % 3 === 0) line([x, 3.875, 0.02], [x + 0.02, 3.6 - hash3(n, 3, 7, seed) * 0.18, 0.07], straw);
  }
  for (const s of [-1, 1]) {
    const xa = s < 0 ? -1.2 : 0.6;
    G.box(xa, 3.875, 0, xa + 0.6, 5.3125, 0.0625, (i, j, k) => {
      const li = i - G.vx(xa);
      return J(li % 2 === 0 ? 0x5c3a20 : 0x6a4426, i, j, k, seed, 0.05);
    });
    for (const y of [4.0625, 5.125]) G.box(xa, y, 0.0625, xa + 0.6, y + 0.125, 0.125, wood(0x4a3020));
    for (let t = 0; t <= 1; t += 0.02) G.set(xa + 0.06 + t * 0.48, 4.19 + t * 0.92, 0.09, J(0x4a3020, Math.round(t * 50), 0, 0, seed, 0.05));
    for (const y of [4.15, 5.0]) G.box(s < 0 ? -0.6625 : 0.6, y, 0.0625, s < 0 ? -0.6 : 0.6625, y + 0.0625, 0.125, iron);
  }
  // Pulley block under the hoist beam's end, the rope and its hook.
  G.box(-0.03125, 5.75, 1.125, 0.03125, 5.875, 1.1875, iron);
  G.box(-0.0625, 5.5, 1.0625, 0.0625, 5.75, 1.25, wood(0x5c3a20));
  for (let a = 0; a < Math.PI * 2; a += 0.3) G.set(0.08, 5.62 + Math.sin(a) * 0.08, 1.15 + Math.cos(a) * 0.08, IRON_HI);
  for (let y = 3.3; y < 5.5; y += 0.0625) G.set(0.0, y, 1.25, ROPE[Math.round(y * 16) % 3]);
  line([0, 3.3, 1.25], [0, 3.16, 1.25], iron);
  for (let a = Math.PI * 0.1; a < Math.PI * 1.3; a += 0.25) G.set(Math.cos(a) * 0.07, 3.12 - Math.sin(a) * 0.07, 1.25, IRON_HI);
  for (let y = 5.25; y < 5.5; y += 0.0625) G.set(0.0, y, 1.0625, ROPE[1]);
  // Finial at the dormer's apex.
  G.box(-0.0625, DORMER.apex + 0.0625, 0.375, 0.0625, DORMER.apex + 0.4375, 0.5, wood(OAK));
  G.box(-0.125, DORMER.apex + 0.4375, 0.3125, 0.125, DORMER.apex + 0.5625, 0.5625, wood(OAK2));
  return G;
}

/* ------------------------------------------------------------------ */
/* Inside: floors, stalls, the office and the feed room (0.0625)        */
/* ------------------------------------------------------------------ */

function interior(seed) {
  const { stallFront: F, stalls, office: OF, feed: FD, floor: Y } = RIDING;
  const G = grid(0.0625, -7.75, -0.0625, -7.75, 7.75, 3.4, 0.25);
  const K = kit(G, seed);
  const { ux, uz, wood, iron, steel, brass, straw, leather, stone, line, diag, bale, bucket, sack, lantern, horseshoe, saddle, bridle } = K;
  const r = G.res;
  const j0 = G.vy(-0.0625);
  const j1 = G.vy(0);
  const i0 = G.vx(-7.75);
  const k0 = G.vz(-7.75);

  // ---- Floors: herringbone brick in the aisle and stalls, oak boards in the office, flags in the feed room. ----
  for (let i = i0; i < G.vx(7.75); i++)
    for (let k = k0; k < G.vz(0.25); k++) {
      const x = ux(i);
      const z = uz(k);
      const door = Math.abs(x) < RIDING.door && z > -0.375;
      if (z > -0.375 && !door) continue;
      const a = i - i0;
      const b = k - k0;
      let c;
      if (door) {
        c = DRESSED[Math.floor((x + 1.25) / 0.625) % DRESSED.length];
        if (a % 10 === 0) c = 0x6a645b;
        c = mix(c, 0xd8d0c0, Math.max(0, 0.7 - Math.abs(x)) * 0.5);
      } else if (x < OF - 0.075) {
        const board = Math.floor(a / 3);
        c = PLANK[Math.floor(hash3(board, 0, 2, seed + 41) * PLANK.length) % PLANK.length];
        if (a % 3 === 0) c = shade(c, 0.72);
        if ((b + board * 13) % 29 === 0) c = shade(c, 0.62);
        if (hash3(a, 1, b, seed + 42) < 0.02) c = shade(c, 0.8);
      } else if (x > FD + 0.075 && z < F) {
        const row = Math.floor(b / 6);
        const col = Math.floor((a + (row % 2) * 4) / 8);
        const joint = b % 6 === 0 || (a + (row % 2) * 4) % 8 === 0;
        c = joint ? 0x5d574f : FLAG[Math.floor(hash3(col, row, 3, seed + 43) * FLAG.length) % FLAG.length];
      } else {
        const h = herring(a >> 1, b >> 1);
        c = BRICK[Math.floor(hash3(h.i, h.j, h.h, seed + 44) * BRICK.length) % BRICK.length];
        const along = h.h ? a : b;
        const across = h.h ? b : a;
        if (h.part === 0 && along % 2 === 0) c = 0x6e5e4e;
        else if (across % 2 === 0) c = shade(c, 0.9);
        // Worn paler down the middle of the aisle; wisps of straw.
        if (z > F) c = mix(c, 0xc49a7a, Math.max(0, 1 - Math.abs(z + 2.1) / 1.6) * Math.max(0, 1 - Math.abs(x) / 6) * 0.3);
        if (hash3(a, 3, b, seed + 45) < 0.02) c = STRAW[(a + b) % STRAW.length];
      }
      G.put(i, j0, k, J(shade(c, 0.85), i, 0, k, seed, 0.05));
      // A drainage gutter along the stall fronts, with grates in front of each stall.
      if (z > F + 0.125 && z < F + 0.25 && Math.abs(x) < FD) {
        const grate = stalls.some((s) => Math.abs(x - s) < 0.25);
        if (grate && a % 2 === 0) G.put(i, j1, k, J(IRON, i, 1, k, seed, 0.06));
        else G.put(i, j0, k, J(0x3a332c, i, 0, k, seed, 0.05));
        continue;
      }
      G.put(i, j1, k, J(c, i, 1, k, seed, 0.05));
    }

  // ---- Each stall: straw banked at the walls, a hay rack and a corner manger, a water bucket, a salt lick. ----
  for (const c of stalls) {
    for (let i = G.vx(c - 1.5); i < G.vx(c + 1.5); i++)
      for (let k = k0; k < G.vz(F - 0.0625); k++) {
        const dx = Math.abs(ux(i) - c);
        const z = uz(k);
        const near = z > F - 0.55;
        if (near && hash3(i >> 1, 9, k >> 1, seed + 32) < 0.45) continue;
        const bank = Math.max(0, dx - 1.05) * 1.2 + Math.max(0, -7.05 - z) * 1.3;
        const h = Math.min(10, 1 + Math.floor(hash3(i >> 1, 2, k >> 1, seed + 31) * (near ? 1 : 1.8) + bank * 7));
        for (let j = j1 + 1; j < j1 + 1 + h; j++) G.put(i, j, k, straw(i, j, k));
      }
    // Iron hay rack against the back wall, heaped with hay, wisps through the bars.
    {
      const x0 = c - 1.35;
      const x1 = c - 0.45;
      const zb = -7.75;
      const zt = -7.3;
      const yb = 1.3;
      const yt = 1.85;
      G.box(x0, yb - 0.0625, zb, x1, yb, zb + 0.125, iron);
      G.box(x0, yt, zt - 0.0625, x1, yt + 0.0625, zt + 0.0625, iron);
      for (let x = x0; x <= x1 + 0.001; x += 0.125) line([x, yb, zb + 0.06], [x, yt, zt], iron);
      for (const x of [x0, x1]) line([x, yt, zt], [x, yt + 0.03, zb], iron);
      for (let i = G.vx(x0 + 0.0625); i < G.vx(x1); i++)
        for (let k = G.vz(zb); k < G.vz(zt); k++) {
          const t = (uz(k) - zb) / (zt - zb);
          const ya = yb + t * (yt - yb) + 0.0625;
          const yc = yt + 0.06 + hash3(i, 5, k, seed) * 0.14 - Math.abs(t - 0.4) * 0.1;
          for (let j = G.vy(ya); j < G.vy(yc); j++) G.put(i, j, k, straw(i, j, k));
        }
      for (let n = 0; n < 9; n++) {
        const x = x0 + 0.06 + hash3(n, 1, c, seed + 33) * (x1 - x0 - 0.12);
        line([x, yt - 0.1, zt - 0.02], [x + 0.03, yt - 0.3 - hash3(n, 2, c, seed + 33) * 0.2, zt + 0.06], straw);
      }
    }
    // A corner manger of oak bound with iron, full of oats, on a bracket.
    {
      const cx = c + 1.5375;
      const cz = -7.75;
      for (let i = G.vx(cx - 0.8); i < G.vx(cx); i++)
        for (let k = G.vz(cz); k < G.vz(cz + 0.8); k++) {
          const d = cx - ux(i) + (uz(k) - cz);
          if (d > 0.75) continue;
          const rim = d > 0.6875;
          for (let j = G.vy(0.8); j < G.vy(1.05); j++) {
            if (rim) G.put(i, j, k, j === G.vy(1.05) - 1 ? iron(i, j, k) : wood(0x5c3a20)(i, j, k));
            else if (j === G.vy(0.8)) G.put(i, j, k, wood(0x4a3020)(i, j, k));
            else if (j < G.vy(0.92 + hash3(i, 7, k, seed) * 0.06)) G.put(i, j, k, J(OATS[(i + k) % 3], i, j, k, seed, 0.06));
          }
        }
      line([cx - 0.38, 0.78, cz + 0.38], [cx - 0.04, 0.42, cz + 0.04], iron, 0.03125);
    }
    // A water bucket on an iron shelf off the partition, and a salt lick in its holder on the back wall.
    G.box(c + 1.0, 0.5, -6.15, c + 1.5375, 0.5625, -5.65, iron);
    line([c + 1.5, 0.22, -5.9], [c + 1.1, 0.5, -5.9], iron);
    bucket(c + 1.25, -5.9, WATER[0], 0.5625);
    G.box(c + 0.3, 0.9, -7.75, c + 0.7, 0.9625, -7.5, wood(0x5c3a20));
    G.box(c + 0.35, 0.9625, -7.72, c + 0.65, 1.15, -7.55, (i, j, k) => J(hash3(i, j, k, seed) < 0.3 ? 0xe8c0bc : 0xd8a0a0, i, j, k, seed, 0.04));
  }

  // ---- Stall fronts: boarded below, barred above, a door in each (the alpha's has no upper leaf). ----
  const vboards = (n) => (i, j, k) => {
    let c = hash3(i >> 1, n, 5, seed) > 0.5 ? 0x7a5230 : 0x6e4a2a;
    if (i % 2 === 0) c = shade(c, 0.8);
    return J(c, i, j, k, seed, 0.05);
  };
  const zboards = (n) => (i, j, k) => {
    let c = hash3(k >> 1, n, 6, seed) > 0.5 ? 0x7a5230 : 0x6e4a2a;
    if (k % 2 === 0) c = shade(c, 0.8);
    return J(c, i, j, k, seed, 0.05);
  };
  const rail = wood(OAK2);
  const fixed = (x0, x1) => {
    G.box(x0, Y, F - 0.0625, x1, 1.3125, F + 0.0625, vboards(Math.round(x0 * 8)));
    G.box(x0, 1.3125, F - 0.125, x1, 1.4375, F + 0.125, rail);
    for (let x = x0 + 0.0625; x < x1 - 0.03; x += 0.125) G.box(x, 1.4375, F - 0.03125, x + 0.0625, 2.375, F + 0.03125, iron);
  };
  const fr = (i, j, k) => J(shade(GREEN[1], 1.15), i, j, k, seed, 0.04);
  const lowerLeaf = (c, hw) => {
    const x0 = c - hw;
    const x1 = c + hw;
    const zf = F + 0.0625;
    const y1 = 1.3125;
    G.box(x0, Y, F - 0.0625, x1, y1, zf, (i, j, k) => {
      const lx = i - G.vx(x0);
      let col = GREEN[Math.floor(hash3(lx >> 1, 0, Math.round(c * 7), seed) * GREEN.length) % GREEN.length];
      if (lx % 2 === 0) col = shade(col, 0.78);
      return J(col, i, j, k, seed, 0.04);
    });
    G.box(x0, Y, zf, x0 + 0.125, y1, zf + 0.0625, fr);
    G.box(x1 - 0.125, Y, zf, x1, y1, zf + 0.0625, fr);
    G.box(x0, y1 - 0.125, zf, x1, y1, zf + 0.0625, fr);
    G.box(x0, 0.6875, zf, x1, 0.8125, zf + 0.0625, fr);
    diag(x0 + 0.125, x1 - 0.125, 0.375, 0.6875, zf, zf + 0.0625, fr);
    diag(x0 + 0.125, x1 - 0.125, 0.8125, y1 - 0.125, zf, zf + 0.0625, fr);
    G.box(x0, Y, zf, x1, 0.375, zf + 0.0625, (i, j, k) => ((j - G.vy(Y)) % 3 === 1 && (i - G.vx(x0)) % 4 === 2 ? 0x5a5c63 : iron(i, j, k)));
    G.box(x0 - 0.0625, y1, F - 0.125, x1 + 0.0625, y1 + 0.0625, zf + 0.0625, wood(OAK2));
    G.box(x0 - 0.0625, y1 + 0.0625, F - 0.0625, x1 + 0.0625, y1 + 0.125, zf, steel);
    for (const y of [0.4375, 1.0625]) {
      G.box(x0, y, zf + 0.0625, x0 + 0.5, y + 0.0625, zf + 0.125, iron);
      G.box(x0 + 0.4375, y - 0.0625, zf + 0.0625, x0 + 0.5625, y + 0.125, zf + 0.125, iron);
      G.box(x0 - 0.125, y - 0.0625, zf + 0.0625, x0, y + 0.125, zf + 0.1875, iron);
    }
    G.box(x1 - 0.375, 0.875, zf + 0.0625, x1, 0.9375, zf + 0.125, iron);
    G.set(x1 - 0.3125, 0.9375, zf + 0.0625, IRON_HI);
    G.box(x1, 0.8125, zf + 0.0625, x1 + 0.125, 1.0, zf + 0.1875, iron);
    G.box(c - 0.125, 1.0, zf + 0.0625, c + 0.125, 1.125, zf + 0.125, brass);
  };
  const upperGrille = (c, hw, yoke) => {
    const x0 = c - hw;
    const x1 = c + hw;
    const g0 = 1.4375;
    const g1 = 2.375;
    const z0 = F - 0.03125;
    const z1 = F + 0.03125;
    const top = (dx) => (yoke && Math.abs(dx) < 0.34 ? 1.875 + (dx / 0.34) ** 2 * (g1 - 1.875) : g1);
    G.box(x0, g0, z0, x1, g0 + 0.0625, z1, iron);
    G.box(x0, g0, z0, x0 + 0.0625, g1, z1, iron);
    G.box(x1 - 0.0625, g0, z0, x1, g1, z1, iron);
    for (let x = x0 + 0.125; x < x1 - 0.0625; x += 0.125) G.box(x, g0, z0, x + 0.0625, top(x + 0.03125 - c), z1, iron);
    if (yoke) {
      for (let t = -1; t <= 1; t += 0.01) G.set(c + t * 0.34, top(t * 0.34), F, IRON_HI);
      G.box(x0, g1 - 0.0625, z0, c - 0.34, g1, z1, iron);
      G.box(c + 0.34, g1 - 0.0625, z0, x1, g1, z1, iron);
    } else G.box(x0, g1 - 0.0625, z0, x1, g1, z1, iron);
  };
  const jambs = (c, hw) => {
    G.box(c - hw - 0.125, Y, F - 0.0625, c - hw, 2.375, F + 0.0625, rail);
    G.box(c + hw, Y, F - 0.0625, c + hw + 0.125, 2.375, F + 0.0625, rail);
  };
  for (const c of stalls) {
    fixed(c - 1.5, c - 0.8125);
    fixed(c + 0.8125, c + 1.5);
    jambs(c, 0.6875);
    lowerLeaf(c, 0.6875);
    if (c !== 0) upperGrille(c, 0.6875, true);
    // A name board over the door: green, a gilt border and gilt lettering.
    G.box(c - 0.375, 2.5, F - 0.03125, c + 0.375, 2.75, F + 0.03125, (i, j, k) => {
      const li = i - G.vx(c - 0.375);
      const lj = j - G.vy(2.5);
      if (li === 0 || li === 11 || lj === 0 || lj === 3) return J(BRASS[0], i, j, k, seed, 0.05);
      return lj > 0 && lj < 3 && li > 1 && li < 10 && hash3(li, lj, c, seed + 50) < 0.55 ? J(BRASS[1], i, j, k, seed, 0.05) : J(GREEN[0], i, j, k, seed, 0.04);
    });
  }
  // The feed room's front, the same with a narrower barred door.
  fixed(FD + 0.09375, 5.675);
  jambs(6.3, 0.5);
  lowerLeaf(6.3, 0.5);
  upperGrille(6.3, 0.5, false);
  fixed(6.925, 7.75);
  // Posts at the partitions, capped with brass balls; one top rail across them all.
  for (const x of [OF, -1.6, 1.6, FD]) {
    G.box(x - 0.09375, Y, F - 0.09375, x + 0.09375, 2.5, F + 0.09375, wood(OAK));
    G.box(x - 0.125, 2.5, F - 0.125, x + 0.125, 2.5625, F + 0.125, wood(OAK2));
    G.box(x - 0.0625, 2.5625, F - 0.0625, x + 0.0625, 2.6875, F + 0.0625, brass);
  }
  G.box(OF, 2.375, F - 0.0625, 7.75, 2.5, F + 0.0625, rail);

  // ---- Partitions between the stalls (barred above) and at the office and feed room (solid). ----
  const partition = (x, solid) => {
    const zb = -7.75;
    const zf = F - 0.0625;
    G.box(x - 0.0625, Y, zb, x + 0.0625, solid ? 2.4375 : 1.3125, zf, zboards(Math.round(x * 5)));
    if (solid) {
      G.box(x - 0.125, 2.4375, zb, x + 0.125, 2.5, zf, wood(OAK2));
      return;
    }
    G.box(x - 0.125, 1.3125, zb, x + 0.125, 1.4375, zf, wood(OAK2));
    for (let z = zb + 0.0625; z < zf - 0.03; z += 0.125) G.box(x - 0.03125, 1.4375, z, x + 0.03125, 2.375, z + 0.0625, iron);
    G.box(x - 0.0625, 2.375, zb, x + 0.0625, 2.5, zf, wood(OAK2));
  };
  for (const x of [-1.6, 1.6]) partition(x, false);
  for (const x of [OF, FD]) partition(x, true);

  // ---- The office: the counter, the stable master's ledger, bell and strongbox, a stove, the tack on the walls. ----
  {
    const cx0 = -5.25;
    const cx1 = OF - 0.075;
    const cz0 = F + 0.0625;
    const cz1 = -0.375;
    G.box(cx0, Y, cz0, cx1 - 0.0625, 0.9375, cz1, wood(0x5c3a20));
    // Raised and fielded panels on the aisle face: stiles and rails, the panels sunk one voxel, a raised field in each.
    const kA = G.vz(cz0);
    const kB = G.vz(cz1);
    const jA = G.vy(Y);
    const jB = G.vy(0.9375);
    const fi = G.vx(cx1) - 1;
    for (let k = kA; k < kB; k++)
      for (let j = jA; j < jB; j++) {
        const lk = (k - kA) % 11;
        const lj = j - jA;
        if (lk < 2 || k >= kB - 2 || lj < 3 || lj >= jB - jA - 2) G.put(fi, j, k, J(OAK2, fi, j, k, seed, 0.05));
        else if (lk >= 4 && lk <= 8 && lj >= 5 && lj <= jB - jA - 5) G.put(fi, j, k, J(0x6a4426, fi, j, k, seed, 0.05));
        else G.M.clear(fi, j, k);
      }
    G.box(cx0 - 0.0625, 0.9375, cz0, cx1 + 0.125, 1.0625, cz1, wood(OAK2));
    G.box(cx1 - 0.0625, Y, cz0, cx1 + 0.0625, 0.125, cz1, wood(OAK));
    const T = 1.0625;
    // The ledger, open: a red cover, cream pages ruled with ink, the spine down the middle.
    G.box(-5.2, T, -2.7, -4.85, T + 0.0625, -2.1, 0x6a2a22);
    G.box(-5.1875, T + 0.0625, -2.6875, -4.875, T + 0.125, -2.125, (i, j, k) => {
      if (i === G.vx(-5.03)) return 0x8a7a5a;
      const lk = k - G.vz(-2.6875);
      return lk % 2 === 1 && hash3(i, lk, 3, seed + 51) < 0.45 ? 0xa89a84 : J(0xf0e6cc, i, j, k, seed, 0.03);
    });
    // Inkwell and quill, a sheaf of papers.
    G.box(-5.25, T, -1.95, -5.125, T + 0.125, -1.8125, 0x1a1a2a);
    G.set(-5.1875, T + 0.125, -1.875, 0x2a2a3a);
    line([-5.19, T + 0.12, -1.86], [-5.02, T + 0.48, -1.7], 0xf2f0ea);
    for (const [y, z] of [[T + 0.42, -1.72], [T + 0.36, -1.75], [T + 0.3, -1.78]]) G.set(-5.0, y, z, 0xe4e0d6);
    G.box(-5.15, T, -1.4, -4.9, T + 0.0625, -1.05, (i, j, k) => ((k + i) % 3 === 0 ? 0x5a5048 : J(0xefe7d2, i, j, k, seed, 0.03)));
    G.box(-5.1, T + 0.0625, -1.3, -4.85, T + 0.125, -0.98, (i, j, k) => ((k - i) % 3 === 0 ? 0x5a5048 : J(0xf4ecd8, i, j, k, seed, 0.03)));
    // A brass bell to ring for service.
    for (let j = 0; j < 3; j++)
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) if (Math.hypot(a, b) <= 2.4 - j * 0.8) G.put(G.vx(-4.92) + a, G.vy(T) + j, G.vz(-0.55) + b, J(BRASS[j % 3], a, j, b, seed, 0.04));
    G.put(G.vx(-4.92), G.vy(T) + 3, G.vz(-0.55), 0x2a2a2e);
    // The strongbox, banded and locked, and stacks of gold.
    G.box(-5.22, T, -3.6, -4.9, T + 0.1875, -3.15, wood(0x4a3020));
    for (const z of [-3.5625, -3.25]) G.box(-5.25, T, z, -4.875, T + 0.25, z + 0.0625, iron);
    G.box(-5.22, T + 0.1875, -3.6, -4.9, T + 0.25, -3.15, iron);
    G.box(-4.9, T + 0.0625, -3.4375, -4.875, T + 0.1875, -3.3125, brass);
    for (const [x, z, n] of [[-5.0, -2.95, 3], [-5.12, -2.88, 2], [-4.98, -2.82, 4]]) for (let m = 0; m < n; m++) G.set(x, T + m * r, z, m % 2 ? 0xf0c040 : 0xd9a843);
    // A desk lantern at the front end of the counter.
    lantern(-5.1, T, -0.95);
    // A stool behind the counter.
    {
      const sx = -5.7;
      const sz = -3.25;
      for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (Math.hypot(a, b) < 3.1) G.put(G.vx(sx) + a, G.vy(0.6), G.vz(sz) + b, J(0x6a4426, a, 0, b, seed, 0.05));
      for (const t of [0, 2.1, 4.2]) line([sx + Math.cos(t) * 0.12, 0.6, sz + Math.sin(t) * 0.12], [sx + Math.cos(t) * 0.2, Y, sz + Math.sin(t) * 0.2], wood(0x5c3a20));
      for (const t of [0, 2.1, 4.2]) G.set(sx + Math.cos(t) * 0.16, 0.3, sz + Math.sin(t) * 0.16, 0x5c3a20);
    }
    // A pot-bellied stove on a stone hearth, its door glowing; the pipe rises and turns into the chimney.
    {
      const sx = -7.15;
      const sz = -4.0;
      G.box(-7.75, Y, sz - 0.4375, sx + 0.4375, Y + 0.0625, sz + 0.4375, stone);
      for (const [dx, dz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) G.box(sx + dx - 0.03125, Y + 0.0625, sz + dz - 0.03125, sx + dx + 0.03125, 0.25, sz + dz + 0.03125, iron);
      for (let j = G.vy(0.25); j < G.vy(0.95); j++) {
        const y = (j - G.oy + 0.5) * r;
        const t = (y - 0.25) / 0.7;
        const rr = 0.17 + Math.sin(t * Math.PI) * 0.08;
        for (let i = G.vx(sx - 0.3); i <= G.vx(sx + 0.3); i++)
          for (let k = G.vz(sz - 0.3); k <= G.vz(sz + 0.3); k++) {
            const d = Math.hypot(ux(i) - sx, uz(k) - sz);
            if (d > rr) continue;
            const door = ux(i) - sx > rr - 0.1 && Math.abs(uz(k) - sz) < 0.1 && y > 0.4 && y < 0.62;
            const band = j === G.vy(0.5) || j === G.vy(0.8);
            if (door) G.put(i, j, k, J(hash3(i, j, k, seed) < 0.4 ? 0xffb347 : 0xff7a22, i, j, k, seed, 0.1), true);
            else G.put(i, j, k, J(band ? IRON_HI : 0x1e1f24, i, j, k, seed, 0.05));
          }
      }
      G.box(sx - 0.1875, 0.9375, sz - 0.1875, sx + 0.1875, 1.0, sz + 0.1875, iron);
      G.box(sx - 0.0625, 1.0, sz - 0.0625, sx + 0.0625, 2.3125, sz + 0.0625, iron);
      G.box(-7.75, 2.1875, sz - 0.0625, sx + 0.0625, 2.3125, sz + 0.0625, iron);
      for (const y of [1.5, 2.0]) G.box(sx - 0.09375, y, sz - 0.09375, sx + 0.09375, y + 0.0625, sz + 0.09375, IRON_HI);
      // A copper kettle on the plate.
      for (let j = 0; j < 3; j++)
        for (let a = -2; a <= 2; a++)
          for (let b = -2; b <= 2; b++) if (Math.hypot(a, b) <= 2.2 - (j === 2 ? 1 : 0)) G.put(G.vx(sx + 0.06) + a, G.vy(1.0) + j, G.vz(sz + 0.12) + b, J(0xb5653a, a, j, b, seed, 0.06));
      line([sx + 0.18, 1.08, sz + 0.12], [sx + 0.28, 1.2, sz + 0.12], 0xa45434);
      for (let a = 0; a <= Math.PI; a += 0.25) G.set(sx + 0.06 + Math.cos(a) * 0.1, 1.2 + Math.sin(a) * 0.08, sz + 0.12, 0x2a2a2e);
      // Coal scuttle.
      G.box(-7.55, Y, -3.45, -7.25, 0.3125, -3.15, iron);
      G.box(-7.5, 0.25, -3.4, -7.3, 0.3125, -3.2, (i, j, k) => J(0x1c1c1e, i, j, k, seed, 0.12));
      G.box(-7.3125, 0.3125, -3.3125, -7.25, 0.375, -3.25, IRON_HI);
    }
    // Saddle racks on the back wall: a brown saddle, the alpha's black war saddle with steel trim, a tan one.
    const racks = [
      { x: -7.1, opt: {} },
      { x: -6.25, opt: { hide: [0x1e1e22, 0x26262c, 0x18181c], pad: 0x1e2a4a, trim: STEEL, stitch: 0x8a8f96, irons: STEEL } },
      { x: -5.4, opt: { hide: [0x8a5a34, 0x7a4e2c, 0x946238], pad: 0x2c5a3c, trim: BRASS[0] } },
    ];
    for (const { x, opt } of racks) {
      const yb = 1.05;
      G.box(x - 0.0625, yb - 0.125, -7.75, x + 0.0625, yb, -6.95, wood(0x7a4e2c));
      line([x, yb - 0.55, -7.72], [x, yb - 0.14, -7.15], wood(0x5c3a20), 0.03125);
      saddle(x, -7.75, -6.95, yb, opt);
      G.box(x - 0.03125, 2.05, -7.75, x + 0.03125, 2.1125, -7.55, wood(0x7a4e2c));
      bridle(x, 2.02, -7.6, true, opt.hide ? (i, j, k) => J(opt.hide[0], i, j, k, seed, 0.05) : leather);
    }
    // A blanket rack off the partition, three folded blankets hung over its bar.
    G.box(-5.1875, 1.5, -7.2, -5.0625, 1.5625, -5.6, wood(0x7a4e2c));
    for (const z of [-7.15, -5.65]) G.box(-5.1875, 1.5, z - 0.03125, OF - 0.0625, 1.5625, z + 0.03125, wood(0x5c3a20));
    const blankets = [[-7.1, -6.6, 0x8e2a22, 0xd9a843], [-6.55, -6.15, 0x1e2a4a, 0xc9ccd2], [-6.1, -5.7, 0x2c5a3c, 0xe2cc98]];
    for (const [za, zb, col, stripe] of blankets) {
      const paint = (i, j, k) => J((j - G.vy(1.0)) % 7 === 1 ? stripe : col, i, j, k, seed, 0.04);
      G.box(-5.25, 1.5625, za, -5.0, 1.625, zb, paint);
      G.box(-5.25, 1.0, za, -5.1875, 1.5625, zb, paint);
      G.box(-5.0625, 1.1, za, -5.0, 1.5625, zb, paint);
    }
    // The tack trunk under the side wall, banded with iron, a brass lock.
    G.box(-7.7, Y, -6.4, -7.2, 0.5, -5.4, wood(0x5c3a20));
    G.box(-7.72, 0.5, -6.42, -7.18, 0.5625, -5.38, wood(0x6a4426));
    for (const z of [-6.35, -5.95, -5.85, -5.45]) G.box(-7.7, Y, z, -7.1875, 0.5625, z + 0.0625, iron);
    G.box(-7.1875, 0.375, -5.9375, -7.125, 0.5, -5.875, brass);
    // A notice board: cork in an oak frame, bills pinned up, one a poster with a galloping horse.
    G.box(-7.75, 1.35, -2.95, -7.625, 2.25, -1.45, wood(OAK2));
    G.box(-7.75, 1.4, -2.9, -7.6875, 2.2, -1.5, (i, j, k) => J(hash3(i, j, k, seed) < 0.3 ? 0x8a6a42 : 0x9a7a52, i, j, k, seed, 0.05));
    for (let j = G.vy(1.5); j < G.vy(2.1); j++)
      for (let k = G.vz(-2.82); k < G.vz(-2.18); k++) {
        const u = -(uz(k) + 2.5) * 1.45;
        const v = ((j - G.oy + 0.5) * r - 1.8) * 1.45;
        G.put(G.vx(-7.6875), j, k, gallopingHorse(u, v) ? 0x3a2a1c : J(0xefe2c2, 0, j, k, seed, 0.03));
      }
    for (const [za, zb, ya, yb2] of [[-2.05, -1.75, 1.7, 2.1], [-1.95, -1.6, 1.45, 1.65], [-2.4, -2.1, 1.42, 1.48]])
      G.box(-7.6875, ya, za, -7.625, yb2, zb, (i, j, k) => (j % 2 === 0 && hash3(j, k, 5, seed) < 0.6 ? 0x4a4038 : J(0xf2ead6, i, j, k, seed, 0.03)));
    G.set(-7.6, 2.05, -1.9, 0xc8303a);
    G.set(-7.6, 2.06, -2.5, BRASS[0]);
    // A corner shelf of jars, tins and bottles of liniment.
    {
      const x0 = -7.75;
      const x1 = -7.35;
      const z0 = -1.15;
      const z1 = -0.45;
      for (const [x, z] of [[x1 - 0.0625, z0], [x1 - 0.0625, z1 - 0.0625]]) G.box(x, Y, z, x + 0.0625, 1.75, z + 0.0625, wood(0x5c3a20));
      for (const y of [0.5, 1.0, 1.5]) {
        G.box(x0, y, z0, x1, y + 0.0625, z1, wood(0x6a4426));
        const items = Math.floor(3 + hash3(y * 10, 1, 1, seed) * 3);
        for (let n = 0; n < items; n++) {
          const z = z0 + 0.08 + n * ((z1 - z0 - 0.16) / items);
          const kind = Math.floor(hash3(n, y * 10, 2, seed) * 4);
          const col = [0x6a3a1a, 0x4a7a5a, 0xc9b07a, 0x8a8f96][kind];
          const h = 0.125 + (kind % 2) * 0.0625;
          G.box(-7.6, y + 0.0625, z, -7.5, y + 0.0625 + h, z + 0.0625 + (kind === 3 ? 0.0625 : 0), (i, j, k) => J(col, i, j, k, seed, 0.06));
          if (kind === 0) G.set(-7.55, y + 0.0625 + h, z, 0x2a1d14);
        }
      }
    }
    // A lantern on a bracket off the side wall, over the stable master's shoulder.
    line([-7.75, 2.78, -3.35], [-7.32, 2.78, -3.35], iron);
    line([-7.75, 2.45, -3.35], [-7.5, 2.76, -3.35], iron);
    line([-7.35, 2.72, -3.35], [-7.35, 2.78, -3.35], iron);
    lantern(-7.35, 2.08, -3.35);
  }

  // ---- The aisle: lanterns from the tie beams, halters on the posts, a tote of brushes, a blanket over a door. ----
  for (const x of [-1.6, 1.6]) {
    line([x, 2.25, F + 0.09375], [x, 2.76, F + 0.3], iron);
    line([x, 2.76, F + 0.3], [x, 2.76, F + 0.5], iron);
    for (let a = 0; a < Math.PI * 1.5; a += 0.15) G.set(x, 2.42 + Math.sin(a) * 0.06, F + 0.22 + Math.cos(a) * 0.06, IRON_HI);
    G.set(x, 2.72, F + 0.5, IRON);
    lantern(x, 2.06, F + 0.5);
  }
  for (const [x, col] of [[-1.6, 0xa8322a], [1.6, 0x2a4a8a], [FD, 0xa8322a]]) {
    G.box(x - 0.03125, 1.75, F + 0.09375, x + 0.03125, 1.8125, F + 0.21875, iron);
    for (let a = 0; a < Math.PI * 2; a += 0.09) G.set(x + Math.cos(a) * 0.1, 1.55 + Math.sin(a) * 0.16, F + 0.15625, J(col, Math.round(a * 9), 2, 0, seed, 0.05));
    line([x + 0.02, 1.4, F + 0.16], [x + 0.05, 0.75, F + 0.2], ROPE[0]);
  }
  {
    const tx = 2.5;
    const tz = -3.45;
    G.box(tx - 0.2, Y, tz - 0.125, tx + 0.2, 0.25, tz + 0.125, wood(0x6a4426));
    for (let i = G.vx(tx - 0.1375); i < G.vx(tx + 0.1375); i++) for (let k = G.vz(tz - 0.0625); k < G.vz(tz + 0.0625); k++) for (let j = G.vy(Y + 0.0625); j < G.vy(0.25); j++) G.M.clear(i, j, k);
    G.box(tx - 0.03125, Y, tz - 0.125, tx + 0.03125, 0.375, tz + 0.125, wood(0x7a4e2c));
    G.box(tx - 0.03125, 0.3125, tz - 0.125, tx + 0.03125, 0.375, tz + 0.125, wood(0x8a5a34));
    G.box(tx - 0.125, 0.1875, tz - 0.0625, tx - 0.0625, 0.3125, tz + 0.0625, (i, j, k) => (j === G.vy(0.25) ? 0x2a2a2a : 0x8a5a34));
    G.box(tx + 0.0625, 0.1875, tz - 0.0625, tx + 0.125, 0.3125, tz + 0.0625, (i, j, k) => (j === G.vy(0.25) ? 0xd8c8a0 : 0x6a4426));
    G.box(tx - 0.0625, 0.25, tz + 0.1875, tx + 0.0625, 0.3125, tz + 0.25, 0xa8322a);
  }
  // A red blanket thrown over the left stall's door, gold-striped.
  {
    const c = stalls[0];
    const paint = (i, j, k) => J((j - G.vy(0.8)) % 6 === 1 ? 0xd9a843 : 0x8e2a22, i, j, k, seed, 0.04);
    G.box(c - 0.45, 1.4375, F - 0.1875, c + 0.45, 1.5, F + 0.1875, paint);
    G.box(c - 0.45, 0.85, F + 0.125, c + 0.45, 1.4375, F + 0.1875, paint);
    G.box(c - 0.45, 0.95, F - 0.1875, c + 0.45, 1.4375, F - 0.125, paint);
  }
  // A bench under the right-hand window, a peg rail and a broom by the doorway, a horseshoe for luck.
  G.box(3.0, 0.4375, -0.75, 4.5, 0.5, -0.4375, wood(0x6a4426));
  for (const x of [3.1, 4.35]) for (const z of [-0.6875, -0.5]) G.box(x, Y, z, x + 0.0625, 0.4375, z + 0.0625, wood(0x5c3a20));
  G.box(-2.9, 1.65, -0.3125, -1.75, 1.75, -0.25, wood(0x5c3a20));
  for (const x of [-2.7, -2.3, -1.95]) G.box(x - 0.03125, 1.6875, -0.5, x + 0.03125, 1.75, -0.3125, wood(0x7a4e2c));
  for (let a = 0; a < Math.PI * 2; a += 0.06) for (const rr of [0.12, 0.15, 0.18]) G.set(-2.7 + Math.cos(a) * rr * 0.9, 1.5 + Math.sin(a) * rr, -0.4375, ROPE[Math.round(rr * 30) % 3]);
  line([-2.3, 1.68, -0.44], [-2.28, 1.0, -0.46], (i, j, k) => J(0x2a4a8a, i, j, k, seed, 0.05));
  G.set(-2.28, 0.98, -0.46, IRON_HI);
  bridle(-1.95, 1.62, -0.44, true);
  horseshoe(-2.3, 2.15, -0.3125);
  line([1.8, Y, -0.55], [1.72, 1.45, -0.32], (i, j, k) => J(0x8a6a48, i, j, k, seed, 0.05));
  for (let n = 0; n < 30; n++) line([1.8 + (hash3(n, 1, 6, seed) - 0.5) * 0.06, 0.32, -0.55 + (hash3(n, 2, 6, seed) - 0.5) * 0.06], [1.8 + (hash3(n, 3, 6, seed) - 0.5) * 0.2, Y, -0.6 + (hash3(n, 4, 6, seed) - 0.5) * 0.2], STRAW[n % 5]);

  // ---- The feed room: bales to the beams, grain bins, sacks of oats, forks and shovels against the wall. ----
  {
    const by = (n) => Y + n * 0.4375;
    for (const [x0, x1] of [[5.95, 6.85], [6.85, 7.75]]) for (const [z0, z1] of [[-7.75, -7.2], [-7.2, -6.65], [-6.65, -6.1]]) bale(x0, by(0), z0, x1, by(1), z1, true);
    for (const [x0, x1] of [[5.95, 6.85], [6.85, 7.75]]) for (const [z0, z1] of [[-7.75, -7.2], [-7.2, -6.65]]) bale(x0, by(1), z0, x1, by(2), z1, true);
    bale(6.4, by(2), -7.75, 7.3, by(3), -7.2, true);
    bale(6.95, by(2), -7.15, 7.5, by(3), -6.25, false);
    for (let i = G.vx(5.0); i < G.vx(7.75); i++)
      for (let k = G.vz(-6.1); k < G.vz(-4.3); k++) if (hash3(i, 8, k, seed) < 0.12 && !G.has(i, j1 + 1, k)) G.put(i, j1 + 1, k, straw(i, 0, k));
    const bin = (z0, z1, open) => {
      const x0 = 4.95;
      const x1 = 5.75;
      const h = 0.8;
      G.box(x0, Y, z0, x1, h, z1, vboards(Math.round(z0 * 9)));
      for (const [x, z] of [[x0, z0], [x1 - 0.0625, z0], [x0, z1 - 0.0625], [x1 - 0.0625, z1 - 0.0625]]) G.box(x, Y, z, x + 0.0625, h, z + 0.0625, wood(OAK));
      for (let i = G.vx(x0 + 0.0625); i < G.vx(x1 - 0.0625); i++)
        for (let k = G.vz(z0 + 0.0625); k < G.vz(z1 - 0.0625); k++) {
          for (let j = G.vy(0.25); j < G.vy(h); j++) G.M.clear(i, j, k);
          if (open) G.put(i, G.vy(0.62 + hash3(i, 3, k, seed) * 0.05), k, J(OATS[(i + k) % 3], i, 0, k, seed, 0.06));
        }
      if (open) {
        for (let i = G.vx(x0 + 0.0625); i < G.vx(x1 - 0.0625); i++) for (let k = G.vz(z0 + 0.0625); k < G.vz(z1 - 0.0625); k++) for (let j = G.vy(0.25); j < G.vy(0.62); j++) G.put(i, j, k, J(OATS[(i + j + k) % 3], i, j, k, seed, 0.06));
        G.box(x0 - 0.0625, h, z0 - 0.0625, x1 + 0.0625, h + 0.75, z0, wood(0x6a4426));
        G.box(5.25, 0.62, -6.45, 5.45, 0.75, -6.3, (i, j, k) => J(0x9aa0a8, i, j, k, seed, 0.05));
        line([5.35, 0.7, -6.3], [5.45, 0.95, -6.15], wood(0x8a6a48));
      } else {
        G.box(x0 - 0.0625, h, z0 - 0.0625, x1 + 0.0625, h + 0.0625, z1 + 0.0625, wood(0x6a4426));
        G.box(5.3, h - 0.1875, z1, 5.4, h + 0.0625, z1 + 0.0625, iron);
      }
    };
    bin(-7.7, -6.9, false);
    bin(-6.8, -6.0, true);
    sack(5.3, -5.45, 0.55, 0, Y);
    sack(5.72, -5.0, 0.5, 1, Y);
    sack(6.55, -5.55, 0.45, -1, Y);
    sack(7.35, -5.4, 0.55, 0, Y);
    bucket(6.85, -4.6, OATS[0], Y);
    // A pitchfork, a shovel and a rake leaning on the end wall.
    line([7.4, Y, -4.95], [7.7, 1.55, -4.9], (i, j, k) => J(0x8a6a48, i, j, k, seed, 0.05));
    for (const dz of [-0.06, 0, 0.06]) line([7.42, 0.3, -4.95 + dz], [7.36, Y, -4.96 + dz], IRON_HI);
    line([7.38, Y + 0.25, -4.55], [7.7, 1.5, -4.5], (i, j, k) => J(0x7a5a38, i, j, k, seed, 0.05));
    G.box(7.3, Y, -4.65, 7.42, 0.3125, -4.45, IRON_HI);
    line([7.45, Y, -4.25], [7.7, 1.6, -4.2], (i, j, k) => J(0x8a6a48, i, j, k, seed, 0.05));
    for (let z = -4.42; z < -4.08; z += 0.06) line([7.45, 0.08, z], [7.42, Y, z], IRON);
  }

  // ---- A stone trough under a pump at the aisle's end, and a bucket. ----
  {
    const x0 = 7.1;
    const x1 = 7.75;
    const z0 = -3.6;
    const z1 = -1.6;
    G.box(x0, Y, z0, x1, 0.625, z1, stone);
    for (let i = G.vx(x0 + 0.125); i < G.vx(x1 - 0.0625); i++)
      for (let k = G.vz(z0 + 0.125); k < G.vz(z1 - 0.125); k++) {
        for (let j = G.vy(0.2); j < G.vy(0.625); j++) G.M.clear(i, j, k);
        G.put(i, G.vy(0.45), k, J(hash3(i, 0, k, seed + 11) < 0.1 ? 0x9fd0ea : WATER[(i + k) % 3], i, 0, k, seed, 0.04));
      }
    const px = 7.62;
    const pz = -2.6;
    const pc = (i, j, k) => J(0x2f4a3a, i, j, k, seed, 0.06);
    G.box(px - 0.0625, 0.625, pz - 0.0625, px + 0.125, 1.35, pz + 0.0625, pc);
    G.box(px - 0.09375, 1.35, pz - 0.09375, px + 0.125, 1.4125, pz + 0.09375, (i, j, k) => J(0x3a5a48, i, j, k, seed, 0.06));
    line([px - 0.04, 1.05, pz], [px - 0.32, 0.98, pz], pc, 0.03125);
    line([px - 0.32, 0.98, pz], [px - 0.34, 0.86, pz], pc);
    for (let t = 0; t <= 1; t += 0.03) G.set(px, 1.37 - t * t * 0.3, pz + 0.06 + t * 0.42, IRON_HI);
    G.box(px - 0.03125, 1.0, pz + 0.4375, px + 0.03125, 1.0625, pz + 0.5, iron);
    G.set(px - 0.34, 0.75, pz, 0x9fd0ea);
    G.set(px - 0.34, 0.6, pz, 0x9fd0ea);
    bucket(6.75, -1.3, WATER[1], Y);
  }
  return G;
}

/* ------------------------------------------------------------------ */
/* Yard props (0.0625 grid)                                            */
/* ------------------------------------------------------------------ */

function yard(seed) {
  const G = grid(0.0625, -10.5, 0, -7.0, 11.0, 2.0, 3.25);
  const wood = (base) => (i, j, k) => J(hash3(i >> 2, j >> 3, k >> 2, seed + 4) > 0.5 ? base : shade(base, 0.88), i, j, k, seed, 0.06);
  const iron = (i, j, k) => J(IRON, i, j, k, seed, 0.06);
  const straw = (i, j, k) => {
    const c = STRAW[Math.floor(hash3(i, j, k, seed + 5) * STRAW.length) % STRAW.length];
    return J(hash3(i >> 1, j, k >> 1, seed + 6) < 0.15 ? shade(c, 0.78) : c, i, j, k, seed, 0.06);
  };
  const leather = (i, j, k) => J(LEATHER[(i + j + k) % 3], i, j, k, seed, 0.05);
  const stone = (i, j, k) => J(DRESSED[Math.floor(hash3(i >> 2, j >> 2, k >> 2, seed + 8) * 3) % 3], i, j, k, seed, 0.05);
  const line = (a, b, col, w = 0) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.03));
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      if (w) G.box(x - w, y - w, z - w, x + w, y + w, z + w, col);
      else G.set(x, y, z, typeof col === 'function' ? col(G.vx(x), G.vy(y), G.vz(z)) : col);
    }
  };
  const bale = (x0, y0, z0, x1, y1, z1, alongX) => {
    G.box(x0, y0, z0, x1, y1, z1, (i, j, k) => {
      const a = alongX ? i - G.vx(x0) : k - G.vz(z0);
      const len = alongX ? G.vx(x1) - G.vx(x0) : G.vz(z1) - G.vz(z0);
      if (a === Math.floor(len * 0.25) || a === Math.floor(len * 0.75)) return J(0x8a6a3a, i, j, k, seed, 0.05);
      return shade(straw(i, j, k), (i * 3 + j * 5 + k) % 4 === 0 ? 0.88 : 1);
    });
    for (let n = 0; n < 24; n++) {
      const xi = G.vx(x0) + Math.floor(hash3(n, 3, x0 * 7, seed) * (G.vx(x1) - G.vx(x0)));
      const zi = G.vz(z0) + Math.floor(hash3(n, 4, z0 * 7, seed) * (G.vz(z1) - G.vz(z0)));
      G.put(xi, G.vy(y1), zi, straw(xi, n, zi));
    }
  };
  const bucket = (bx, bz, fill) => {
    const cx = G.vx(bx);
    const cz = G.vz(bz);
    for (let j = 0; j < 7; j++) {
      const rr = 3.2 + j * 0.12;
      for (let i = cx - 5; i <= cx + 5; i++)
        for (let k = cz - 5; k <= cz + 5; k++) {
          const d = Math.hypot(i + 0.5 - cx, k + 0.5 - cz);
          if (d > rr) continue;
          if (j === 6 && d < rr - 1.1) {
            G.put(i, G.oy + j - 1, k, J(fill, i, j, k, seed, 0.1));
            continue;
          }
          if (d < rr - 1.1 && j > 0) continue;
          const hoop = j === 1 || j === 5;
          const stave = Math.floor((Math.atan2(k - cz, i - cx) + Math.PI) * 2.2) % 2;
          G.put(i, G.oy + j, k, hoop ? J(IRON, i, j, k, seed, 0.08) : J(stave ? 0x7a4e2c : 0x8a5a34, i, j, k, seed, 0.06));
        }
    }
    for (let t = 0; t <= 1; t += 0.05) G.put(Math.round(cx + Math.cos(Math.PI * t) * 4), G.oy + 7 + Math.round(Math.sin(Math.PI * t) * 3), cz, J(0x8a8f96, Math.round(t * 20), 0, 0, seed, 0.06));
  };

  // ---- Saddle on its rack beside the office: A-frame stand, red blanket, saddle, stirrups and girth. ----
  {
    const cx = -9.3;
    const za = 0.55;
    const zb = 1.65;
    for (const z of [za + 0.1, zb - 0.1]) {
      for (const s of [-1, 1]) line([cx + s * 0.3, 0, z], [cx + s * 0.02, 0.82, z], wood(0x6a4426), 0.03125);
      line([cx - 0.2, 0.3, z], [cx + 0.2, 0.3, z], wood(0x5c3a20), 0.03125);
    }
    G.box(cx - 0.0625, 0.8125, za, cx + 0.0625, 0.9375, zb, wood(0x7a4e2c));
    // Blanket draped over the bar, a gold stripe near its edge.
    for (let k = G.vz(za + 0.08); k < G.vz(zb - 0.08); k++)
      for (let d = -0.42; d <= 0.42; d += 0.0625) {
        const y = 0.97 - Math.max(0, Math.abs(d) - 0.08) * 0.95;
        if (y < 0.56) continue;
        const zu = (k - G.oz + 0.5) * G.res;
        const border = Math.abs(d) > 0.33 || zu < za + 0.15 || zu > zb - 0.15;
        G.set(cx + d, y, zu, J(border ? 0xd9a843 : (Math.round(d * 16) + k) % 7 === 0 ? 0x7a2420 : 0x8e2a22, k, Math.round(d * 16), 1, seed, 0.05));
      }
    // The saddle: a dipped seat between pommel and cantle, flaps down each side, stitched edges.
    const zm = (za + zb) / 2;
    for (let k = G.vz(zm - 0.38); k < G.vz(zm + 0.38); k++) {
      const zu = (k - G.oz + 0.5) * G.res;
      const t = (zu - zm) / 0.38;
      const seat = 1.04 + 0.1 * t * t + (t > 0.82 ? (t - 0.82) * 0.9 : 0) + (t < -0.78 ? (-0.78 - t) * 1.1 : 0);
      for (let d = -0.32; d <= 0.32; d += 0.0625) {
        const a = Math.abs(d);
        const y = a < 0.16 ? seat : seat - (a - 0.16) * 2.4;
        const edge = a > 0.27 || Math.abs(t) > 0.92;
        G.set(cx + d, y, zu, edge && (k % 2 === 0) ? 0xc9a06a : leather(k, Math.round(d * 16), 2));
        if (a > 0.16) G.set(cx + d, y + 0.0625, zu, leather(k, Math.round(d * 16), 3));
      }
    }
    // Stirrup leathers and irons, a girth strap with its buckle.
    for (const s of [-1, 1]) {
      const x = cx + s * 0.34;
      line([x, 0.86, zm + 0.08], [x, 0.44, zm + 0.08], leather);
      for (let a = 0; a <= Math.PI; a += 0.12) G.set(x, 0.36 + Math.sin(a) * 0.1, zm + 0.08 + Math.cos(a) * 0.07, IRON_HI);
      G.box(x - 0.0625, 0.3, zm + 0.0, x + 0.0625, 0.3625, zm + 0.17, iron);
    }
    line([cx - 0.36, 0.8, zm - 0.12], [cx - 0.4, 0.2, zm - 0.1], (i, j, k) => J(0x4a2e18, i, j, k, seed, 0.05));
    G.box(cx - 0.44, 0.18, zm - 0.14, cx - 0.36, 0.24, zm - 0.06, IRON_HI);
  }

  // ---- Peg rail on the office's outer wall: a bridle, a red halter and a coil of rope; oat sacks below. ----
  {
    const xw = -8.0;
    G.box(xw - 0.0625, 1.6, -2.3, xw, 1.75, -0.65, wood(0x5c3a20));
    for (const z of [-2.0, -1.45, -0.9]) G.box(xw - 0.25, 1.625, z - 0.03125, xw - 0.0625, 1.6875, z + 0.03125, wood(0x7a4e2c));
    // Bridle: headstall loop, browband, noseband, bit rings and reins hanging in a loop.
    for (let a = 0; a < Math.PI * 2; a += 0.08) G.set(xw - 0.22, 1.42 + Math.sin(a) * 0.2, -2.0 + Math.cos(a) * 0.07, leather(Math.round(a * 9), 0, 0));
    line([xw - 0.22, 1.5, -2.08], [xw - 0.22, 1.5, -1.92], leather);
    line([xw - 0.22, 1.3, -2.08], [xw - 0.22, 1.3, -1.92], leather);
    for (const z of [-2.09, -1.91]) G.set(xw - 0.22, 1.22, z, 0xc9ccd2);
    for (let a = 0; a < Math.PI; a += 0.1) G.set(xw - 0.2, 1.2 - Math.sin(a) * 0.38, -2.0 + Math.cos(a) * 0.1, leather(Math.round(a * 9), 1, 0));
    // Halter on the middle peg.
    for (let a = 0; a < Math.PI * 2; a += 0.09) G.set(xw - 0.2, 1.46 + Math.sin(a) * 0.15, -1.45 + Math.cos(a) * 0.09, J(0xa8322a, Math.round(a * 9), 2, 0, seed, 0.05));
    line([xw - 0.2, 1.31, -1.45], [xw - 0.18, 0.9, -1.42], ROPE[0]);
    // A coiled rope.
    for (let a = 0; a < Math.PI * 2; a += 0.06) for (const rr of [0.16, 0.19, 0.22]) G.set(xw - 0.2, 1.5 + Math.sin(a) * rr, -0.9 + Math.cos(a) * rr * 0.55, ROPE[Math.round(rr * 30) % 3]);
    // Burlap sacks of oats, necks tied off.
    const sack = (sx, sz, h, lean) => {
      const burlap = (i, j, k) => J((i + j) % 2 === 0 ? 0xb59a6a : 0xa88d5f, i, j, k, seed, 0.05);
      for (let j = 0; j < Math.round(h / 0.0625); j++) {
        const y = j * 0.0625;
        const tt = y / h;
        const rx = 0.19 * (1 - Math.pow(Math.max(0, tt - 0.6) / 0.4, 2) * 0.75) * (tt < 0.12 ? 0.85 + tt : 1);
        const rz = rx * 0.75;
        const ox = lean * tt * 0.1;
        for (let a = -rx; a <= rx; a += 0.0625)
          for (let b = -rz; b <= rz; b += 0.0625) if ((a * a) / (rx * rx) + (b * b) / (rz * rz) <= 1) G.set(sx + a + ox, y, sz + b, burlap(G.vx(sx + a), j, G.vz(sz + b)));
      }
      line([sx + lean * 0.1, h, sz], [sx + lean * 0.1, h + 0.08, sz], (i, j, k) => J(0x8a6a3a, i, j, k, seed, 0.05), 0.0625);
      for (const [a, b] of [[0.06, 0], [-0.06, 0.03], [0, -0.06]]) G.set(sx + lean * 0.1 + a, h + 0.14, sz + b, 0xb59a6a);
      G.box(sx - 0.07, h * 0.45, sz + 0.13, sx + 0.07, h * 0.6, sz + 0.15, 0x3a2a1a);
    };
    sack(-8.55, -1.95, 0.55, 0);
    sack(-8.6, -1.45, 0.5, 1);
    sack(-8.5, -1.0, 0.42, -1);
  }

  // ---- Hitching rail with three tie rings and a lead rope tied to one. ----
  for (const x of [-7.0, -4.0]) {
    G.box(x - 0.09375, 0, 2.40625, x + 0.09375, 1.0625, 2.59375, wood(0x5c3a20));
    G.box(x - 0.0625, 1.0625, 2.4375, x + 0.0625, 1.125, 2.5625, wood(0x6a4426));
  }
  G.box(-7.1, 0.9375, 2.4375, -3.9, 1.0625, 2.5625, wood(0x6a4426));
  for (const x of [-6.3, -5.5, -4.7]) {
    G.set(x, 0.9, 2.5, IRON);
    for (let a = 0; a < Math.PI * 2; a += 0.25) G.set(x, 0.8 + Math.cos(a) * 0.07, 2.5 + Math.sin(a) * 0.07, IRON_HI);
  }
  for (let t = 0; t <= 1; t += 0.02) G.set(-5.5 + t * 0.12, 0.74 - Math.sin(t * Math.PI) * 0.55 * (1 - t * 0.3), 2.55 + t * 0.25, ROPE[Math.round(t * 30) % 3]);

  // ---- Mounting block: three worn stone steps, moss at the foot. ----
  G.box(-3.1, 0, 1.9, -1.85, 0.25, 2.8, stone);
  G.box(-2.7, 0.25, 1.9, -1.85, 0.5, 2.8, stone);
  G.box(-2.3, 0.5, 1.9, -1.85, 0.75, 2.8, stone);
  for (const [x, y] of [[-3.1, 0.25], [-2.7, 0.5], [-2.3, 0.75]]) G.box(x, y - 0.0625, 1.9, x + 0.125, y, 2.8, (i, j, k) => J(0xcfc7b6, i, j, k, seed, 0.04));
  for (let n = 0; n < 30; n++) G.set(-3.13 + hash3(n, 1, 9, seed) * 1.3, 0, 1.86 + hash3(n, 2, 9, seed) * 0.98 * (n % 2), LEAF[n % 4]);

  // ---- Stone trough under a cast-iron pump. ----
  {
    const x0 = 5.1;
    const x1 = 7.4;
    const z0 = 0.3;
    const z1 = 1.1;
    G.box(x0, 0, z0, x1, 0.625, z1, stone);
    for (let i = G.vx(x0 + 0.125); i < G.vx(x1 - 0.125); i++)
      for (let k = G.vz(z0 + 0.125); k < G.vz(z1 - 0.125); k++) {
        for (let j = G.vy(0.125); j < G.vy(0.625); j++) G.M.clear(i, j, k);
        G.put(i, G.vy(0.5), k, J(hash3(i, 0, k, seed + 11) < 0.1 ? 0x9fd0ea : WATER[(i + k) % 3], i, 0, k, seed, 0.04));
      }
    G.box(x0 - 0.0625, 0.5625, z0 - 0.0625, x1 + 0.0625, 0.6875, z1 + 0.0625, (i, j, k) => J(0xc4bcab, i, j, k, seed, 0.04));
    for (let i = G.vx(x0 + 0.125); i < G.vx(x1 - 0.125); i++)
      for (let k = G.vz(z0 + 0.125); k < G.vz(z1 - 0.125); k++) for (let j = G.vy(0.5625); j < G.vy(0.6875); j++) G.M.clear(i, j, k);
    const px = 7.62;
    const pz = 0.7;
    G.box(px - 0.0625, 0, pz - 0.0625, px + 0.0625, 1.25, pz + 0.0625, (i, j, k) => J(0x2f4a3a, i, j, k, seed, 0.06));
    G.box(px - 0.125, 0, pz - 0.125, px + 0.125, 0.125, pz + 0.125, (i, j, k) => J(0x2f4a3a, i, j, k, seed, 0.06));
    G.box(px - 0.09375, 1.25, pz - 0.09375, px + 0.09375, 1.3125, pz + 0.09375, (i, j, k) => J(0x3a5a48, i, j, k, seed, 0.06));
    line([px, 0.98, pz], [px - 0.32, 0.92, pz], (i, j, k) => J(0x2f4a3a, i, j, k, seed, 0.06), 0.03125);
    line([px - 0.32, 0.92, pz], [px - 0.34, 0.84, pz], (i, j, k) => J(0x2f4a3a, i, j, k, seed, 0.06));
    // The handle: a curved iron lever off the pump head, with a knob on the end.
    for (let t = 0; t <= 1; t += 0.03) G.set(px + 0.06 + t * 0.4, 1.28 - t * t * 0.3, pz, IRON_HI);
    G.box(px + 0.4375, 0.9375, pz - 0.03125, px + 0.5, 1.0, pz + 0.03125, iron);
    G.set(px - 0.34, 0.75, pz, 0x9fd0ea);
    G.set(px - 0.34, 0.6, pz, 0x9fd0ea);
  }
  bucket(4.75, 0.6, 0x4f8fb4);
  bucket(-3.5, 3.0, 0xc9a35a);

  // ---- Hay bales stacked by the right gable, a single bale by the front with a pitchfork stuck in it. ----
  bale(8.35, 0, -6.6, 9.3, 0.5, -6.05, true);
  bale(8.35, 0, -5.95, 9.3, 0.5, -5.4, true);
  bale(9.35, 0, -6.6, 10.3, 0.5, -6.05, true);
  bale(9.35, 0, -5.95, 10.3, 0.5, -5.4, true);
  bale(8.6, 0.5, -6.45, 9.55, 1.0, -5.9, true);
  bale(9.0, 0, -5.2, 9.55, 0.5, -4.25, false);
  bale(8.45, 0, 0.2, 9.4, 0.5, 0.75, true);
  for (let i = G.vx(8.2); i < G.vx(10.6); i++)
    for (let k = G.vz(-6.9); k < G.vz(-4.0); k++) if (!G.has(i, G.oy, k) && hash3(i, 7, k, seed) < 0.2) G.put(i, G.oy, k, straw(i, 0, k));
  line([8.95, 0.45, 0.45], [9.2, 1.55, 0.62], (i, j, k) => J(0x8a6a48, i, j, k, seed, 0.05));
  for (const dz of [-0.09, 0, 0.09]) line([8.9, 0.47, 0.45 + dz], [8.82, 0.2, 0.43 + dz], IRON_HI);
  line([8.86, 0.5, 0.33], [8.92, 0.5, 0.57], iron);

  // ---- Wheelbarrow of straw and muck by the right wall; a shovel and a broom against it. ----
  {
    const wx = 9.55;
    const wz = -2.2;
    for (let k = G.vz(wz - 0.55); k < G.vz(wz + 0.45); k++) {
      const zu = (k - G.oz + 0.5) * G.res;
      const t = (zu - (wz - 0.55)) / 1.0;
      const hw = 0.2 + t * 0.12;
      for (let i = G.vx(wx - hw); i <= G.vx(wx + hw); i++) {
        const side = i === G.vx(wx - hw) || i === G.vx(wx + hw);
        const yb = 0.32;
        if (side || k === G.vz(wz - 0.55) || k === G.vz(wz + 0.45) - 1) for (let j = G.vy(yb); j < G.vy(yb + 0.32); j++) G.put(i, j, k, J(0x6a4426, i, j, k, seed, 0.06));
        G.put(i, G.vy(yb), k, J(0x5c3a20, i, 0, k, seed, 0.06));
        const fill = G.vy(yb + 0.26 + hash3(i, 1, k, seed) * 0.12);
        if (!side) for (let j = G.vy(yb) + 1; j < fill; j++) G.put(i, j, k, hash3(i, j, k, seed + 3) < 0.35 ? J(0x5a4024, i, j, k, seed, 0.08) : straw(i, j, k));
      }
    }
    for (let a = 0; a < Math.PI * 2; a += 0.12) G.set(wx, 0.17 + Math.sin(a) * 0.15, wz - 0.65 + Math.cos(a) * 0.15, J(0x3a2a1c, Math.round(a * 9), 0, 0, seed, 0.05));
    G.box(wx - 0.03125, 0.125, wz - 0.6875, wx + 0.03125, 0.1875, wz - 0.625, iron);
    for (const s of [-1, 1]) {
      line([wx + s * 0.2, 0.3, wz - 0.65], [wx + s * 0.28, 0.42, wz + 1.0], wood(0x6a4426));
      line([wx + s * 0.26, 0.32, wz + 0.4], [wx + s * 0.26, 0, wz + 0.45], wood(0x5c3a20));
    }
    line([8.1, 0.05, -1.25], [8.06, 1.3, -1.1], (i, j, k) => J(0x8a6a48, i, j, k, seed, 0.05));
    G.box(8.06, 0.0, -1.38, 8.19, 0.28, -1.12, IRON_HI);
    line([8.12, 0.3, -1.6], [8.07, 1.35, -1.5], (i, j, k) => J(0x7a5a38, i, j, k, seed, 0.05));
    for (let n = 0; n < 40; n++) line([8.12 + (hash3(n, 1, 5, seed) - 0.5) * 0.06, 0.3, -1.6 + (hash3(n, 2, 5, seed) - 0.5) * 0.24], [8.16 + (hash3(n, 3, 5, seed) - 0.5) * 0.12, 0.0, -1.62 + (hash3(n, 4, 5, seed) - 0.5) * 0.36], STRAW[n % 5]);
  }
  return G;
}

/* ------------------------------------------------------------------ */
/* The yard floor (0.125 grid)                                          */
/* ------------------------------------------------------------------ */

function floor(seed) {
  const { width: W, depth: D } = RIDING;
  const G = grid(0.125, -12, -0.125, -9.5, 11.0, 0, 4.75);
  const j = G.vy(-0.125);
  for (let i = G.vx(-12); i < G.vx(11.0); i++)
    for (let k = G.vz(-9.5); k < G.vz(4.75); k++) {
      const x = (i - G.ox + 0.5) * G.res;
      const z = (k - G.oz + 0.5) * G.res;
      const inside = x > -W / 2 - 0.1 && x < W / 2 + 0.1 && z > -D - 0.1 && z < 0.1;
      if (inside) continue;
      const n = hash3(i >> 1, 0, k >> 1, seed + 7);
      // Cobbled apron along the front: setts in staggered courses with dark joints.
      if (z >= 0 && z < 1.75 && Math.abs(x) < W / 2 + 0.5) {
        const row = k >> 1;
        const a = i + (row % 2);
        const joint = k % 2 === 0 || a % 2 === 0;
        const c = SETT[Math.floor(hash3(a >> 1, row, 3, seed) * SETT.length) % SETT.length];
        G.put(i, j, k, joint ? J(0x58534c, i, 0, k, seed, 0.06) : hash3(a >> 1, row, 4, seed) < 0.04 ? J(DIRT[0], i, 0, k, seed, 0.08) : J(c, i, 0, k, seed, 0.05));
        continue;
      }
      // A gravel drip strip round the sides and back.
      const dripX = Math.abs(x) - W / 2;
      if (z < 0 && z > -D - 0.6 && dripX > 0 && dripX < 0.6) {
        G.put(i, j, k, J(hash3(i, 2, k, seed) < 0.5 ? 0x8f8a80 : 0x77726a, i, 0, k, seed, 0.08));
        continue;
      }
      if (z < -D - 0.05 && z > -D - 0.6 && Math.abs(x) < W / 2 + 0.6) {
        G.put(i, j, k, J(hash3(i, 2, k, seed) < 0.5 ? 0x8f8a80 : 0x77726a, i, 0, k, seed, 0.08));
        continue;
      }
      // Packed earth in front, fraying into the grass; straw blown about and hoof prints.
      const edge = 3.6 + hash3(i >> 1, 5, k >> 1, seed) * 1.0;
      const yardZ = z >= 1.75 && z < edge;
      const side = z >= -1 && z < 1.75 && Math.abs(x) >= W / 2 + 0.5 && Math.abs(x) < W / 2 + 2.6 + n * 0.6;
      if (!yardZ && !side) continue;
      let c = DIRT[Math.floor(n * DIRT.length) % DIRT.length];
      if (hash3(i, 6, k, seed) < 0.06) c = STRAW[(i + k) % STRAW.length];
      G.put(i, j, k, J(c, i, 0, k, seed, 0.08));
    }
  // Hoof prints: paired crescents crossing the yard toward the paddock gate.
  for (let n = 0; n < 16; n++) {
    const x = 3 - n * 0.9;
    const z = 2.3 + Math.sin(n * 0.7) * 0.5;
    for (const s of [-0.12, 0.12]) {
      for (let a = -1; a <= 1; a++) {
        const i = G.vx(x + a * 0.125);
        const k = G.vz(z + s + (a === 0 ? 0.0625 : 0));
        if (G.has(i, j, k)) G.put(i, j, k, J(0x55402a, n, a, 1, seed, 0.06));
      }
    }
  }
  const [M, res, ox, oy, oz] = G.entry();
  return [M, res, ox, oy - FLOOR_Y / res, oz];
}

/* ------------------------------------------------------------------ */
/* Weathervane and the hanging sign (0.03125 grid)                      */
/* ------------------------------------------------------------------ */

/** The vane's fixed part: rod, gilded ball and the compass, origin on the cupola's apex. North is -z. */
function compass(seed) {
  const G = grid(0.03125, -0.6, 0, -0.6, 0.6, 1.7, 0.6);
  const iron = (i, j, k) => J(0x1e1f24, i, j, k, seed, 0.05);
  G.box(-0.03125, 0, -0.03125, 0.03125, 1.55, 0.03125, iron);
  // A collar where the rod meets the roof, the gilded ball, and the compass arms.
  G.box(-0.0625, 0, -0.0625, 0.0625, 0.09375, 0.0625, iron);
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++)
      for (let k = -3; k <= 3; k++) if (Math.hypot(i + 0.5, j + 0.5, k + 0.5) < 3.3) G.put(G.vx(0) + i, G.vy(0.55) + j, G.vz(0) + k, J(BRASS[(i + j + k + 9) % 3], i, j, k, seed, 0.05));
  for (let u = -0.42; u <= 0.42; u += 0.03125) {
    G.set(u, 0.3, 0, iron(0, 0, 0));
    G.set(0, 0.3, u, iron(0, 0, 0));
  }
  const arms = [['N', 0, -1], ['S', 0, 1], ['E', 1, 0], ['W', -1, 0]];
  for (const [ch, ox, oz] of arms) {
    const rows = LETTERS[ch];
    const rx = oz;
    const rz = -ox;
    const cx = ox * 0.5;
    const cz = oz * 0.5;
    rows.forEach((row, r) => {
      for (let c = 0; c < 5; c++) {
        if (row[c] !== 'X') continue;
        const u = (c - 2) * 0.03125;
        G.set(cx + rx * u, 0.3 + (3 - r) * 0.03125, cz + rz * u, iron(c, r, 1));
      }
    });
  }
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (Math.abs(i) + Math.abs(j) + Math.abs(k) < 2) G.put(G.vx(0) + i, G.vy(1.58) + j, G.vz(0) + k, J(BRASS[1], i, j, k, seed, 0.03));
  return G;
}

/** The vane's turning part: a galloping horse over an arrow, origin on the rod. */
function vane(seed) {
  const G = grid(0.03125, -0.8, -0.42, -0.04, 0.8, 0.36, 0.04);
  for (let i = G.vx(-0.8); i < G.vx(0.8); i++)
    for (let j = G.vy(-0.42); j < G.vy(0.36); j++) {
      const u = (i - G.ox + 0.5) * G.res;
      const v = (j - G.oy + 0.5) * G.res;
      const arrowY = -0.31;
      let hit = gallopingHorse(u, v + 0.02);
      if (!hit && Math.abs(v - arrowY) < 0.018 && u > -0.66 && u < 0.6) hit = true;
      if (!hit && u >= 0.55 && u < 0.76 && Math.abs(v - arrowY) < (0.76 - u) * 0.55) hit = true;
      if (!hit && u > -0.78 && u < -0.56 && Math.abs(v - arrowY) < 0.085 - (u + 0.56) * -0.2 && (Math.round(u * 32) % 3 !== 0 || Math.abs(v - arrowY) < 0.02)) hit = true;
      if (!hit && Math.abs(u) < 0.03 && v < 0 && v > arrowY) hit = true;
      if (!hit && Math.abs(u - 0.21) < 0.012 && v < -0.17 && v > arrowY) hit = true;
      if (!hit && Math.abs(u + 0.27) < 0.012 && v < -0.17 && v > arrowY) hit = true;
      if (!hit) continue;
      G.put(i, j, G.oz, J(0x1e1f24, i, j, 0, seed, 0.05));
    }
  return G;
}

/** The hanging sign: a framed green board with a gilded horse's head on each face, origin at its centre. */
function sign(seed) {
  const G = grid(0.03125, -0.0625, -0.42, -0.52, 0.0625, 0.42, 0.52);
  for (let j = G.vy(-0.38); j < G.vy(0.38); j++)
    for (let k = G.vz(-0.48); k < G.vz(0.48); k++) {
      const y = (j - G.oy + 0.5) * G.res;
      const z = (k - G.oz + 0.5) * G.res;
      const rim = Math.abs(y) > 0.33 || Math.abs(z) > 0.43;
      for (let i = G.vx(-0.03125); i < G.vx(0.03125); i++) G.put(i, j, k, rim ? J(0x6a4426, i, j, k, seed, 0.05) : J(GREEN[(j + k) % 4], i, j, k, seed, 0.03));
      if (rim) continue;
      for (const s of [-1, 1]) {
        const h = horseHead(s * z * 1.15, y * 1.15);
        if (!h) continue;
        const c = h === 2 ? 0x2c5a3c : J(hash3(j, k, s, seed) < 0.3 ? 0xf3d57a : 0xd9a843, j, k, s, seed, 0.05);
        G.set(s * 0.046875, y, z, c);
      }
    }
  for (const z of [-0.37, 0.37]) G.box(-0.03125, 0.375, z - 0.03125, 0.03125, 0.4375, z + 0.03125, 0x26272c);
  return G;
}

/* ------------------------------------------------------------------ */
/* Paddock (0.0625 fence, 0.125 ground)                                 */
/* ------------------------------------------------------------------ */

function paddockFence(seed) {
  const { hw, hd, gate } = PADDOCK;
  const G = grid(0.0625, -hw - 0.25, 0, -hd - 0.25, hw + 0.25, 2.4, hd + 0.25);
  const rail = (i, j, k) => {
    const c = FENCE[Math.floor(hash3(i >> 4, j >> 1, k >> 4, seed + 12) * FENCE.length) % FENCE.length];
    return J(hash3(i, j, k, seed + 13) < 0.03 ? shade(c, 0.7) : c, i, j, k, seed, 0.06);
  };
  const postC = (i, j, k) => J(hash3(i, j >> 2, k, seed + 14) < 0.5 ? 0x6b5640 : 0x5e4b37, i, j, k, seed, 0.06);
  const iron = (i, j, k) => J(IRON, i, j, k, seed, 0.06);
  const straw = (i, j, k) => J(STRAW[Math.floor(hash3(i, j, k, seed + 5) * STRAW.length) % STRAW.length], i, j, k, seed, 0.06);
  const fencePost = (x, z, big = false) => {
    const h = big ? 1.6 : 1.38;
    const r = big ? 0.125 : 0.09375;
    G.box(x - r, 0, z - r, x + r, h, z + r, postC);
    G.box(x - r + 0.0625, h, z - r + 0.0625, x + r - 0.0625, h + 0.0625, z + r - 0.0625, postC);
    if (big) G.box(x - r - 0.0625, h - 0.125, z - r - 0.0625, x + r + 0.0625, h - 0.0625, z + r + 0.0625, (i, j, k) => J(0x4a3a2a, i, j, k, seed, 0.05));
  };
  const rails = (ax, az, bx, bz) => {
    for (const y of [0.4, 0.8, 1.2]) {
      if (ax === bx) G.box(ax - 0.03125, y, Math.min(az, bz), ax + 0.03125, y + 0.125, Math.max(az, bz), rail);
      else G.box(Math.min(ax, bx), y, az - 0.03125, Math.max(ax, bx), y + 0.125, az + 0.03125, rail);
    }
  };
  // Back and sides: posts every ~2.2 and three rails.
  rails(-hw, -hd, hw, -hd);
  rails(-hw, -hd, -hw, hd);
  rails(hw, -hd, hw, hd);
  rails(-hw, hd, -gate, hd);
  rails(gate, hd, hw, hd);
  for (let n = 0; n <= 6; n++) {
    const x = -hw + (n * 2 * hw) / 6;
    const z = -hd + (n * 2 * hd) / 6;
    fencePost(x, -hd);
    fencePost(-hw, z);
    fencePost(hw, z);
  }
  for (const x of [-hw, -4.6, -2.9, 2.9, 4.6, hw]) fencePost(x, hd);
  fencePost(-gate, hd, true);
  fencePost(gate, hd, true);
  // The five-bar gate, hung on the left gate post and swung open into the paddock.
  {
    const gx = -gate + 0.19;
    const z0 = hd - 0.12;
    const z1 = hd - 2.3;
    G.box(gx - 0.03125, 0.12, z0 - 0.125, gx + 0.03125, 1.3, z0, rail);
    G.box(gx - 0.03125, 0.12, z1, gx + 0.03125, 1.3, z1 + 0.125, rail);
    for (const y of [0.2, 0.43, 0.66, 0.89, 1.12]) G.box(gx - 0.03125, y, z1, gx + 0.03125, y + (y > 1 ? 0.1875 : 0.125), z0, rail);
    for (let t = 0; t <= 1; t += 0.01) G.set(gx, 0.25 + t * 0.98, z0 - 0.1 - t * (z0 - z1 - 0.25), rail(Math.round(t * 99), 1, 1));
    for (const y of [0.3, 1.15]) G.box(gx - 0.0625, y, z0 - 0.4, gx + 0.0625, y + 0.0625, z0 + 0.06, iron);
    G.box(gx - 0.0625, 0.7, z1 - 0.06, gx + 0.0625, 0.78, z1 + 0.06, iron);
  }
  // Hay rack against the back fence: four legs, a slatted V basket heaped with hay, a little shingled roof.
  {
    const x0 = 2.5;
    const x1 = 4.6;
    const zb = -hd + 0.2;
    const zf = -hd + 0.95;
    for (const x of [x0, x1 - 0.0625]) for (const z of [zb, zf - 0.0625]) G.box(x, 0, z, x + 0.0625, 1.95, z + 0.0625, postC);
    for (let x = x0 + 0.0625; x < x1 - 0.0625; x += 0.125) {
      line(G, [x, 0.55, (zb + zf) / 2], [x, 1.15, zb + 0.05], rail);
      line(G, [x, 0.55, (zb + zf) / 2], [x, 1.15, zf - 0.05], rail);
    }
    G.box(x0, 1.1, zb, x1, 1.1625, zf, rail);
    for (let i = G.vx(x0 + 0.0625); i < G.vx(x1 - 0.0625); i++)
      for (let k = G.vz(zb + 0.05); k < G.vz(zf - 0.05); k++) {
        const zu = (k - G.oz + 0.5) * G.res;
        const half = Math.abs(zu - (zb + zf) / 2);
        const top = G.vy(1.2 + hash3(i, 1, k, seed) * 0.12 - half * 0.2);
        for (let j = G.vy(0.6 + half * 1.4); j < top; j++) G.put(i, j, k, straw(i, j, k));
      }
    for (let i = G.vx(x0 - 0.15); i < G.vx(x1 + 0.15); i++)
      for (let k = G.vz(zb - 0.1); k < G.vz(zf + 0.1); k++) {
        const zu = (k - G.oz + 0.5) * G.res;
        const y = 2.15 - Math.abs(zu - (zb + zf) / 2) * 0.55;
        const row = Math.floor(Math.abs(zu - (zb + zf) / 2) / 0.125);
        G.set((i - G.ox + 0.5) * G.res, y, zu, J((i + row * 2) % 4 === 0 ? 0x4f3a28 : 0x6b4a30, i, row, 0, seed, 0.06));
      }
    for (let n = 0; n < 60; n++) G.set(x0 - 0.3 + hash3(n, 1, 2, seed) * 2.6, 0, zf + hash3(n, 2, 2, seed) * 0.9, straw(n, 0, 2));
  }
  // A plank water trough along the left fence, with iron bands.
  {
    const x0 = -hw + 0.3;
    const x1 = -hw + 0.95;
    const z0 = -2.5;
    const z1 = -0.1;
    G.box(x0, 0.1, z0, x1, 0.55, z1, (i, j, k) => J((j - G.vy(0.1)) % 3 === 0 ? 0x5c3a20 : 0x6a4426, i, j, k, seed, 0.05));
    for (let i = G.vx(x0 + 0.0625); i < G.vx(x1 - 0.0625); i++)
      for (let k = G.vz(z0 + 0.0625); k < G.vz(z1 - 0.0625); k++) {
        for (let j = G.vy(0.2); j < G.vy(0.55); j++) G.M.clear(i, j, k);
        G.put(i, G.vy(0.45), k, J(hash3(i, 0, k, seed + 11) < 0.1 ? 0x9fd0ea : WATER[(i + k) % 3], i, 0, k, seed, 0.04));
      }
    for (const z of [z0 + 0.3, (z0 + z1) / 2, z1 - 0.35]) G.box(x0 - 0.0625, 0.1, z, x1 + 0.0625, 0.5625, z + 0.0625, iron);
    for (const z of [z0 + 0.1, z1 - 0.2]) G.box(x0, 0, z, x1, 0.1, z + 0.125, (i, j, k) => J(0x4a3020, i, j, k, seed, 0.05));
  }
  // A salt lick in its holder on the right fence.
  G.box(hw - 0.25, 0.8, -0.15, hw - 0.1, 0.875, 0.15, (i, j, k) => J(0x5c3a20, i, j, k, seed, 0.05));
  G.box(hw - 0.24, 0.875, -0.12, hw - 0.11, 1.05, 0.12, (i, j, k) => J(hash3(i, j, k, seed) < 0.3 ? 0xe8c0bc : 0xd8a0a0, i, j, k, seed, 0.04));
  // Long grass left standing under the bottom rail where the horses cannot crop it.
  for (let n = 0; n < 420; n++) {
    const t = hash3(n, 1, 3, seed);
    const sideN = n % 4;
    let x;
    let z;
    if (sideN === 0) [x, z] = [-hw + t * 2 * hw, -hd + (hash3(n, 2, 3, seed) - 0.5) * 0.3];
    else if (sideN === 1) [x, z] = [-hw + (hash3(n, 2, 3, seed) - 0.5) * 0.3, -hd + t * 2 * hd];
    else if (sideN === 2) [x, z] = [hw + (hash3(n, 2, 3, seed) - 0.5) * 0.3, -hd + t * 2 * hd];
    else [x, z] = [-hw + t * 2 * hw, hd + (hash3(n, 2, 3, seed) - 0.5) * 0.3];
    if (sideN === 3 && Math.abs(x) < gate + 0.2) continue;
    const h = 1 + Math.floor(hash3(n, 4, 3, seed) * 4);
    for (let y = 0; y < h; y++) G.set(x + y * 0.012, y * 0.0625, z, LEAF[(n + y) % LEAF.length]);
  }
  return G;
}

function line(G, a, b, col) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.03));
  for (let s = 0; s <= n; s++) {
    const t = s / n;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    const z = a[2] + (b[2] - a[2]) * t;
    G.set(x, y, z, typeof col === 'function' ? col(G.vx(x), G.vy(y), G.vz(z)) : col);
  }
}

/** Worn ground in the paddock: bare earth at the gate, the rack and the trough, hoof prints and dropped hay. */
function paddockGround(seed) {
  const { hw, hd } = PADDOCK;
  const G = grid(0.125, -hw, -0.125, -hd, hw, 0, hd + 2.5);
  const j = G.vy(-0.125);
  const worn = [
    [0, hd - 0.9, 2.0],
    [3.5, -hd + 1.6, 1.8],
    [-hw + 1.1, -1.3, 1.4],
    [0, hd + 1.4, 1.8],
    [-1.4, 0.6, 1.4],
    [1.8, -1.9, 1.5],
  ];
  for (let i = G.vx(-hw); i < G.vx(hw); i++)
    for (let k = G.vz(-hd); k < G.vz(hd + 2.5); k++) {
      const x = (i - G.ox + 0.5) * G.res;
      const z = (k - G.oz + 0.5) * G.res;
      let w = 0;
      for (const [cx, cz, rr] of worn) w = Math.max(w, 1 - Math.hypot(x - cx, z - cz) / rr);
      w += (hash3(i >> 1, 2, k >> 1, seed) - 0.5) * 0.5;
      if (w < 0.25) continue;
      if (z > hd && Math.abs(x) > 2.4) continue;
      let c = DIRT[Math.floor(hash3(i, 1, k, seed) * DIRT.length) % DIRT.length];
      if (w < 0.4) c = mix(c, 0x6b7a3e, 0.45);
      if (hash3(i, 3, k, seed) < 0.05) c = STRAW[(i + k) % STRAW.length];
      G.put(i, j, k, J(c, i, 0, k, seed, 0.08));
    }
  const [M, res, ox, oy, oz] = G.entry();
  return [M, res, ox, oy - FLOOR_Y / res, oz];
}

/* ------------------------------------------------------------------ */
/* Assembly                                                            */
/* ------------------------------------------------------------------ */

/** Like bundle(), for grids that stand on the ground: their bottom layer's undersides are never seen, so not built. */
function grounded(entries) {
  const parts = [];
  for (const [m, size, ox, oy, oz] of entries) {
    const g = m.build(size, ox, oy, oz, 1, { cullBelow: true });
    for (const kind of ['solid', 'glow', 'window']) if (g[kind]) parts.push({ geo: g[kind], kind });
  }
  return parts;
}

let cache = null;
function geometry(seed) {
  if (!cache || cache.seed !== seed) {
    const walls = frame(seed);
    cache = {
      seed,
      body: grounded([floor(seed), walls.body.entry(), front(seed).entry(), yard(seed).entry()]),
      roof: bundle([walls.roof.entry(), loft(seed).entry()]),
      interior: grounded([interior(seed).entry()]),
      paddock: grounded([paddockGround(seed), paddockFence(seed).entry()]),
      compass: bundle([compass(seed).entry()]),
      vane: bundle([vane(seed).entry()]),
      sign: bundle([sign(seed).entry()]),
    };
  }
  return cache;
}

let defaultMats = null;
function materials() {
  if (!defaultMats)
    defaultMats = {
      solid: withSkins(toonMaterial({ vertexColors: true })),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      window: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    };
  return defaultMats;
}

function meshes(parts, mats, name) {
  const g = new THREE.Group();
  g.name = name;
  for (const p of parts) {
    const mesh = new THREE.Mesh(p.geo, mats[p.kind] || mats.solid);
    mesh.userData.sharedGeo = true;
    if (p.kind === 'solid') {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    g.add(mesh);
  }
  return g;
}

/**
 * Builds the riding stable. Returns { group, roof, interior, paddock, vane: { compass, spin }, sign, parts }:
 *  group     THREE.Group at the building's front-centre on the ground, the doors facing +z; holds everything
 *  roof      the gables, loft, roof, dormer, cupola, chimney stack and weathervane: hide it while a hunter is inside
 *  interior  the floors, stalls, office and feed room: hide it from afar
 *  paddock   the paddock (at PADDOCK.x/z), where the bay grazes
 *  vane      the weathervane's compass (turn it to face world north) and the horse that swings in the wind
 * opts: { seed = 23, mats = { solid, glow, window } }.
 */
export function buildRidingStable(opts = {}) {
  const seed = opts.seed ?? 23;
  const mats = opts.mats || materials();
  const geo = geometry(seed);
  const group = new THREE.Group();
  group.name = 'riding-stable';
  group.add(meshes(geo.body, mats, 'riding-stable-building'));
  const roof = meshes(geo.roof, mats, 'riding-stable-roof');
  group.add(roof);
  const inside = meshes(geo.interior, mats, 'riding-stable-interior');
  group.add(inside);
  const paddock = meshes(geo.paddock, mats, 'riding-paddock');
  paddock.position.set(PADDOCK.x, 0, PADDOCK.z);
  group.add(paddock);
  const compassG = meshes(geo.compass, mats, 'riding-vane-compass');
  compassG.position.set(0, CUPOLA.apex, -RIDING.depth / 2);
  roof.add(compassG);
  const spin = meshes(geo.vane, mats, 'riding-vane');
  spin.position.set(0, CUPOLA.apex + 1.2, -RIDING.depth / 2);
  roof.add(spin);
  const board = meshes(geo.sign, mats, 'riding-sign');
  board.position.set(7.875, 2.43, 0.825);
  group.add(board);
  return { group, roof, interior: inside, paddock, vane: { compass: compassG, spin }, sign: board, parts: geo };
}

/** Stable space to world space for a site { x, z, yaw }. */
export function ridingToWorld(site, lx, lz) {
  const c = Math.cos(site.yaw);
  const s = Math.sin(site.yaw);
  return { x: site.x + lx * c + lz * s, z: site.z - lx * s + lz * c };
}

/** World space to stable space for a site { x, z, yaw }. */
export function ridingFromWorld(site, x, z) {
  const c = Math.cos(site.yaw);
  const s = Math.sin(site.yaw);
  const dx = x - site.x;
  const dz = z - site.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

/** Inside the walls, or on the doorstep so the roof is already off as a hunter steps in (stable space). */
export function ridingInside(lx, lz) {
  const { width: W, depth: D } = RIDING;
  return (Math.abs(lx) < W / 2 && lz > -D && lz < 0) || (Math.abs(lx) < 1.6 && lz >= 0 && lz < 0.9);
}

/** Where the raised floor is underfoot: inside the walls and across the threshold (stable space). */
export function ridingFloor(lx, lz) {
  return (Math.abs(lx) < 7.75 && lz > -7.75 && lz < -0.25) || (Math.abs(lx) < RIDING.door && lz >= -0.25 && lz < 0.25);
}

/**
 * Collision shapes in stable space: boxes { x, z, hw, hd } (axis-aligned in stable space) and circles { x, z, r }.
 * The walls with the doorway left open, the chimney, the office behind its counter, the stalls and the feed room
 * behind their fronts, the trough and bench inside, the props in the yard, the paddock fence (gate open) and its
 * fittings, and the alpha's head over its door.
 */
export function ridingColliders() {
  const { width: W, depth: D, door, stallFront: F } = RIDING;
  const P = PADDOCK;
  const side = (W / 2 + 0.125 - door) / 2;
  const boxes = [
    { x: -door - side, z: -0.125, hw: side, hd: 0.25 },
    { x: door + side, z: -0.125, hw: side, hd: 0.25 },
    { x: 0, z: -D + 0.0625, hw: W / 2 + 0.125, hd: 0.1875 },
    { x: -W / 2 + 0.0625, z: -D / 2, hw: 0.1875, hd: D / 2 + 0.125 },
    { x: W / 2 - 0.0625, z: -D / 2, hw: 0.1875, hd: D / 2 + 0.125 },
    { x: -8.4375, z: -4, hw: 0.4375, hd: 0.875 },
    { x: (-7.75 + RIDING.office - 0.075) / 2, z: -4, hw: (7.75 + RIDING.office - 0.075) / 2, hd: 3.75 },
    { x: 0, z: (-7.75 + F + 0.125) / 2, hw: 4.875, hd: (7.75 + F + 0.125) / 2 },
    { x: 6.3125, z: (-7.75 + F + 0.125) / 2, hw: 1.4375, hd: (7.75 + F + 0.125) / 2 },
    { x: 7.425, z: -2.6, hw: 0.325, hd: 1.0 },
    { x: 3.75, z: -0.5, hw: 0.75, hd: 0.25 },
    { x: 6.3, z: 0.7, hw: 1.2, hd: 0.45 },
    { x: -2.475, z: 2.35, hw: 0.625, hd: 0.45 },
    { x: 9.33, z: -5.43, hw: 1.0, hd: 1.22 },
    { x: -5.575, z: 0.3125, hw: 0.6, hd: 0.2 },
    { x: P.x - P.hw + 0.62, z: P.z - 1.3, hw: 0.35, hd: 1.25 },
    { x: P.x + 3.55, z: P.z - P.hd + 0.58, hw: 1.1, hd: 0.42 },
  ];
  const circles = [
    { x: -9.3, z: 1.1, r: 0.55 },
    { x: -8.55, z: -1.45, r: 0.5 },
    { x: 7.62, z: 0.7, r: 0.2 },
    { x: 8.92, z: 0.47, r: 0.42 },
    { x: 9.55, z: -2.0, r: 0.55 },
    { x: -3.5, z: 3.0, r: 0.26 },
    { x: 2.5, z: -3.45, r: 0.24 },
    { x: 0, z: F + 0.38, r: 0.32 },
  ];
  for (let x = -7.0; x <= -4.0; x += 0.5) circles.push({ x, z: 2.5, r: 0.18 });
  const fence = (ax, az, bx, bz) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.55));
    for (let i = 0; i <= n; i++) circles.push({ x: P.x + ax + ((bx - ax) * i) / n, z: P.z + az + ((bz - az) * i) / n, r: 0.24 });
  };
  fence(-P.hw, -P.hd, P.hw, -P.hd);
  fence(-P.hw, -P.hd, -P.hw, P.hd);
  fence(P.hw, -P.hd, P.hw, P.hd);
  fence(-P.hw, P.hd, -P.gate, P.hd);
  fence(P.gate, P.hd, P.hw, P.hd);
  fence(-P.gate + 0.19, P.hd - 0.2, -P.gate + 0.19, P.hd - 2.3);
  return { boxes, circles };
}

/** Collision circles along a display horse standing at a spot (stable space). */
export function horseColliders(spot, scale = 1) {
  const fx = Math.sin(spot.yaw);
  const fz = Math.cos(spot.yaw);
  return [-0.75, 0, 0.75].map((d) => ({ x: spot.x + fx * d * scale, z: spot.z + fz * d * scale, r: 0.42 * scale }));
}

/** Lantern light in stable space: over the doors, down the aisle, over the office counter. */
export const RIDING_LIGHTS = [
  { x: 0, y: 2.6, z: 0.7, color: 0xffb347 },
  { x: 0, y: 2.4, z: -2.1, color: 0xffb347 },
  { x: -5.0, y: 2.3, z: -2.2, color: 0xffb347 },
];

/** Which way the wind blows the vane (world yaw), from the world clock so every hunter sees the same. */
export const windYaw = (t) => 0.6 + Math.sin(t * 0.031) * 0.9 + Math.sin(t * 0.17 + 1) * 0.12;

const idle = (fn) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 50));

/**
 * Places the riding stable at a site { x, z, yaw = PI } (its front-centre; yaw in quarter turns): the building on
 * the ground, its colliders, light spots, and a walk-in hall in world.walkIns so the roof lifts off inside and
 * world.heightAt stands hunters on the floor. Returns { x, z, y, yaw, site, hall, stable, horses, near, tick }:
 * near(px, pz) shows the interior and the display horses within sight (building the horses on idle time the
 * first time a hunter comes close), tick(t, dt) swings the vane and animates the horses.
 */
export function placeRidingStable(world, opts) {
  const site = { x: opts.x, z: opts.z, yaw: opts.yaw ?? Math.PI };
  const y = opts.y ?? world.heightAt(site.x, site.z);
  const stable = buildRidingStable({ seed: opts.seed ?? 23, mats: world.mats });
  stable.group.position.set(site.x, y, site.z);
  stable.group.rotation.y = site.yaw;
  world.group.add(stable.group);
  stable.vane.compass.rotation.y = -site.yaw;

  const q = ((Math.round(site.yaw / (Math.PI / 2)) % 4) + 4) % 4;
  const { boxes, circles } = ridingColliders();
  for (const b of boxes) {
    const p = ridingToWorld(site, b.x, b.z);
    world.box(p.x, p.z, q % 2 ? b.hd : b.hw, q % 2 ? b.hw : b.hd);
  }
  for (const c of [...circles, ...horseColliders(RIDING_SPOTS.horse)]) {
    const p = ridingToWorld(site, c.x, c.z);
    world.circle(p.x, p.z, c.r);
  }
  // Many small marks, not one big one: the scatter only looks a few steps around each spot it tries.
  for (let lz = -9; lz <= 5.51; lz += 1.5)
    for (let lx = -26; lx <= 11.51; lx += 1.5) {
      const p = ridingToWorld(site, lx, lz);
      world.occupy(p.x, p.z, 1.6);
    }
  for (const l of RIDING_LIGHTS) {
    const p = ridingToWorld(site, l.x, l.z);
    world.lightSpots.push({ x: p.x, y: y + l.y, z: p.z, color: l.color });
  }

  const centre = ridingToWorld(site, 0, -RIDING.depth / 2);
  const c = Math.cos(site.yaw);
  const s = Math.sin(site.yaw);
  const local = (px, pz) => {
    const dx = px - site.x;
    const dz = pz - site.z;
    return [dx * c - dz * s, dx * s + dz * c];
  };
  const hall = {
    x: centre.x,
    y,
    z: centre.z,
    group: stable.group,
    roof: stable.roof,
    name: 'Riding Stable',
    inside(px, pz) {
      if (Math.abs(px - centre.x) > 9 || Math.abs(pz - centre.z) > 9) return false;
      const [lx, lz] = local(px, pz);
      return ridingInside(lx, lz);
    },
    floorAt(px, pz) {
      if (Math.abs(px - centre.x) > 9 || Math.abs(pz - centre.z) > 9) return null;
      const [lx, lz] = local(px, pz);
      return ridingFloor(lx, lz) ? y + RIDING.floor : null;
    },
  };
  (world.walkIns ||= []).push(hall);

  // The display horses: the bay grazing in the paddock, the alpha looking out over its stall door.
  const horses = {};
  let wanted = false;
  let queued = false;
  const build = () => {
    queued = false;
    const kind = !horses.horse ? 'horse' : !horses.alpha ? 'alpha' : null;
    if (!kind) return;
    // Sculpted a piece at a time while the browser is idle, then put in its place.
    if (!horseReady(kind)) {
      queued = true;
      warmHorse(kind, build);
      return;
    }
    const spot = RIDING_SPOTS[kind];
    const m = buildHorseModel(kind);
    m.root.position.set(spot.x, kind === 'alpha' ? RIDING.floor + 0.02 : FLOOR_Y, spot.z);
    m.root.rotation.y = spot.yaw;
    m.root.visible = shown;
    stable.group.add(m.root);
    horses[kind] = m;
    if (!horses.alpha) {
      queued = true;
      idle(build);
    }
  };
  let shown = true;
  const near = (px, pz) => {
    const d = Math.hypot(px - centre.x, pz - centre.z);
    const showInside = d < 60;
    if (stable.interior.visible !== showInside) stable.interior.visible = showInside;
    shown = d < 120;
    for (const m of Object.values(horses)) if (m.root.visible !== shown) m.root.visible = shown;
    if (d < 150 && !wanted) wanted = true;
    if (wanted && !queued && (!horses.horse || !horses.alpha)) {
      queued = true;
      idle(build);
    }
  };
  const tick = (t, dt) => {
    stable.vane.spin.rotation.y = windYaw(t) - site.yaw;
    if (!shown) return;
    const bay = horses.horse;
    if (bay) {
      animateHorse(bay, t, dt, 0, { graze: clamp(0.6 + Math.sin(t * 0.09 + 1.7) * 1.4, 0, 1) });
      layReins(bay, null);
    }
    const alpha = horses.alpha;
    if (alpha) {
      animateHorse(alpha, t, dt, 0, { still: false });
      layReins(alpha, null);
    }
  };
  return { x: site.x, z: site.z, y, yaw: site.yaw, site, centre, hall, stable, horses, near, tick };
}
