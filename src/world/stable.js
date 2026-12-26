import * as THREE from 'three';
import { VoxelModel, hash3, shade, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { J, bundle } from './models.js';
import { buildPetModel } from './petModels.js';

/**
 * The Ranger's stable: a timber barn with three open-front stalls for the wolf, the boar and the
 * cheetah. Built like the village buildings: the frame, walls and roof on a 0.125 voxel grid
 * (houses' scale) and the fittings — plank dividers, open gates, straw, trough, buckets,
 * lanterns, the hanging paw sign and the hay bales — on a finer 0.0625 grid (props' scale).
 *
 * Local space: origin at the front-centre of the stable on the ground, open front facing +z,
 * the building spans x -6..6 and z -6..0, eaves at 3, ridge at 4.5.
 */
export const STABLE = {
  width: 12,
  depth: 6,
  eave: 3,
  ridge: 4.5,
  stallW: 4,
};

/** Where each pet stands, facing out of the open front (yaw 0 = +z). */
export const STALLS = [
  { kind: 'wolf', x: -4, z: -2.9, yaw: 0 },
  { kind: 'boar', x: 0, z: -2.9, yaw: 0 },
  { kind: 'cheetah', x: 4, z: -2.9, yaw: 0 },
];

const BEAM = 0x3a2415;
const POST = 0x4a2e1a;
const PLANK = 0x8a5a34;
const ROOF = [0x7c3f2c, 0x8c4a32, 0x6e3626, 0x9a5638, 0x5e2e22];
const STONE = [0x8a8f96, 0x9aa0a6, 0x7c8288, 0xa6a39a];
const STRAW = [0xd9b24e, 0xe6c463, 0xc79c3c, 0xf0d77e, 0xb88d36];
const IRON = 0x2f3036;

/**
 * A voxel grid addressed in stable units. res = world units per voxel; [x0, y0, z0] is the
 * grid's lowest corner in units. Box bounds are in units; colour callbacks get voxel indices.
 */
export function grid(res, x0, y0, z0, x1, y1, z1) {
  const ox = Math.round(-x0 / res);
  const oy = Math.round(-y0 / res);
  const oz = Math.round(-z0 / res);
  const M = new VoxelModel(Math.ceil((x1 - x0) / res), Math.ceil((y1 - y0) / res), Math.ceil((z1 - z0) / res));
  const v = (u, o) => Math.round(u / res) + o;
  return {
    M,
    res,
    ox,
    oy,
    oz,
    vx: (x) => v(x, ox),
    vy: (y) => v(y, oy),
    vz: (z) => v(z, oz),
    box(xa, ya, za, xb, yb, zb, col, glow = false) {
      M.box(v(xa, ox), v(ya, oy), v(za, oz), v(xb, ox), v(yb, oy), v(zb, oz), col, glow);
    },
    set(x, y, z, col, glow = false) {
      M.set(v(x, ox), v(y, oy), v(z, oz), col, glow);
    },
    /** Voxel-space set, for loops that already work in voxels. */
    put(i, j, k, col, glow = false) {
      M.set(i, j, k, col, glow);
    },
    has(i, j, k) {
      return M.has(i, j, k);
    },
    entry() {
      return [M, res, ox, oy, oz];
    },
  };
}

/* ------------------------------------------------------------------ */
/* Frame, walls and roof (0.125 grid)                                  */
/* ------------------------------------------------------------------ */

function frame(seed) {
  const { width: W, depth: D, eave: E, ridge: RG } = STABLE;
  const G = grid(0.125, -W / 2 - 0.75, 0, -D - 0.875, W / 2 + 0.75, RG + 0.5, 1);
  const beam = (x, y, z) => J(BEAM, x, y, z, seed, 0.08);
  const post = (x, y, z) => {
    const c = hash3(x, 0, z, seed + 1) > 0.5 ? POST : shade(POST, 0.9);
    return J(y % 9 === 0 ? shade(c, 0.85) : c, x, y, z, seed, 0.07);
  };
  /** Vertical board-and-batten planks: varying boards, darker seams, knots. */
  const boards = (axis) => (x, y, z) => {
    const a = axis === 'x' ? x : z;
    const board = Math.floor(a / 3);
    let c = mix(PLANK, shade(PLANK, 0.8), hash3(board, 0, axis === 'x' ? z : x, seed + 2));
    if (a % 3 === 0) c = shade(c, 0.72);
    if (hash3(x, y, z, seed + 3) < 0.02) c = shade(c, 0.6);
    if (y % 11 === 0) c = shade(c, 0.9);
    return J(c, x, y, z, seed, 0.06);
  };

  // Stone plinth under the back and side walls.
  const stone = (x, y, z) => {
    const row = Math.floor(y / 2);
    const col = Math.floor((x + z + (row % 2) * 2) / 4);
    const c = STONE[Math.abs(col * 7 + row) % 4];
    return J((x + z + (row % 2) * 2) % 4 === 0 || y % 2 === 1 ? shade(c, 0.85) : c, x, y, z, seed, 0.06);
  };
  G.box(-W / 2 - 0.125, 0, -D - 0.125, W / 2 + 0.125, 0.375, -D + 0.25, stone);
  G.box(-W / 2 - 0.125, 0, -D - 0.125, -W / 2 + 0.25, 0.375, 0, stone);
  G.box(W / 2 - 0.25, 0, -D - 0.125, W / 2 + 0.125, 0.375, 0, stone);

  // Back and side walls.
  G.box(-W / 2, 0.375, -D, W / 2, E, -D + 0.25, boards('x'));
  for (const s of [-1, 1]) G.box(s > 0 ? W / 2 - 0.25 : -W / 2, 0.375, -D, s > 0 ? W / 2 : -W / 2 + 0.25, E, 0, boards('z'));
  // Battens on the outside of the walls.
  for (let x = -W / 2 + 1; x < W / 2; x += 1) G.box(x, 0.375, -D - 0.125, x + 0.125, E, -D, (a, b, c) => J(shade(PLANK, 0.7), a, b, c, seed, 0.05));
  for (const s of [-1, 1]) for (let z = -D + 1; z < 0; z += 1) {
    const xo = s > 0 ? W / 2 : -W / 2 - 0.125;
    G.box(xo, 0.375, z, xo + 0.125, E, z + 0.125, (a, b, c) => J(shade(PLANK, 0.7), a, b, c, seed, 0.05));
  }
  // A small shuttered window high in each side wall.
  for (const s of [-1, 1]) {
    const xo = s > 0 ? W / 2 - 0.25 : -W / 2;
    G.box(xo - 0.125, 1.75, -3.75, xo + 0.375, 2.5, -2.25, (a, b, c) => {
      const lz = c - G.vz(-3.75);
      const ly = b - G.vy(1.75);
      if (lz === 0 || lz === 11 || ly === 0 || ly === 5) return J(BEAM, a, b, c, seed, 0.06);
      return lz === 5 || lz === 6 ? J(0x5f3a1e, a, b, c, seed, 0.06) : null;
    });
    G.box(xo, 1.875, -3.625, xo + 0.25, 2.375, -2.375, (a, b, c) => 0x1c140e);
    for (const zz of [-4.25, -2.25]) G.box(s > 0 ? xo + 0.25 : xo - 0.125, 1.75, zz, s > 0 ? xo + 0.375 : xo, 2.5, zz + 0.5, (a, b, c) => J(b % 2 ? 0x3f6a5e : 0x355b50, a, b, c, seed, 0.06));
  }

  // Front posts at the stall boundaries, corner posts, back posts.
  for (const x of [-6, -2, 2, 6]) {
    const xa = x === -6 ? -6 : x === 6 ? 5.75 : x - 0.125;
    G.box(xa, 0, -0.25, xa + 0.25, E, 0, post);
    G.box(xa - 0.0625, 0, -0.3125, xa + 0.3125, 0.25, 0.0625, (a, b, c) => J(STONE[1], a, b, c, seed, 0.06)); // post footing
    G.box(xa, 0.375, -D, xa + 0.25, E, -D + 0.375, post);
  }
  // Header beam across the front and the top plate along the back; tie beams over each post line.
  G.box(-W / 2 - 0.25, E - 0.375, -0.375, W / 2 + 0.25, E, 0.125, beam);
  G.box(-W / 2 - 0.25, E - 0.375, -D - 0.125, W / 2 + 0.25, E, -D + 0.375, beam);
  for (const x of [-6, -2, 2, 6]) {
    const xa = x === -6 ? -6 : x === 6 ? 5.75 : x - 0.125;
    G.box(xa, E - 0.25, -D, xa + 0.25, E, 0, beam);
  }
  // Knee braces between the front posts and the header.
  for (const x of [-6, -2, 2, 6]) {
    const xc = x === -6 ? -5.875 : x === 6 ? 5.875 : x;
    for (const s of [-1, 1]) {
      if ((x === -6 && s < 0) || (x === 6 && s > 0)) continue;
      for (let k = 0; k < 6; k++) G.box(xc + s * (0.125 + k * 0.125), E - 0.375 - 0.625 + k * 0.125, -0.25, xc + s * (0.125 + k * 0.125) + 0.125, E - 0.375 - 0.375 + k * 0.125, -0.0625, beam);
    }
  }

  // Pitched roof: ridge along x, slopes to the front and back with an overhang.
  const zc = -D / 2;
  const half = D / 2 + 0.75;
  const pitch = (RG - E) / (D / 2);
  const roofTop = (zu) => E + (D / 2 - Math.abs(zu - zc)) * pitch;
  const shingle = (i, j, k) => {
    const zu = (k - G.oz + 0.5) * G.res;
    const sl = Math.abs(zu - zc);
    const row = Math.floor(sl / 0.375);
    const col = Math.floor((i + (row % 2) * 2) / 4);
    let c = ROOF[Math.floor(hash3(col, row, 1, seed) * ROOF.length) % ROOF.length];
    if (hash3(col, row, 4, seed) < 0.06) c = mix(c, 0x56664a, 0.5); // moss
    const rp = sl - row * 0.375;
    if (rp < 0.125) c = shade(c, 0.7);
    else if (rp >= 0.25) c = shade(c, 1.1);
    if ((i + (row % 2) * 2) % 4 === 0) c = shade(c, 0.82);
    return J(c, i, j, k, seed, 0.05);
  };
  const xi0 = G.vx(-W / 2 - 0.5);
  const xi1 = G.vx(W / 2 + 0.5);
  for (let k = G.vz(zc - half); k < G.vz(zc + half); k++) {
    const zu = (k - G.oz + 0.5) * G.res;
    const top = G.vy(roofTop(zu));
    for (let i = xi0; i < xi1; i++) {
      G.put(i, top, k, shingle(i, top, k));
      G.put(i, top - 1, k, shingle(i, top - 1, k));
      G.put(i, top - 2, k, J(0x4a3424, i, top - 2, k, seed, 0.06)); // roof boards seen from below
    }
    // Gable ends: planks up to the roof line, inset from the overhang.
    if (zu > -D && zu < 0)
      for (const s of [-1, 1]) {
        const i0 = s > 0 ? G.vx(W / 2 - 0.25) : G.vx(-W / 2);
        for (let i = i0; i < i0 + 2; i++) for (let j = G.vy(E); j < top - 2; j++) G.put(i, j, k, boards('z')(i, j, k));
      }
  }
  // Ridge cap and barge boards.
  for (let i = xi0 - 1; i < xi1 + 1; i++) {
    const top = G.vy(RG);
    G.put(i, top + 1, G.vz(zc) - 1, J(shade(ROOF[4], 0.85), i, top, 0, seed, 0.05));
    G.put(i, top + 1, G.vz(zc), J(shade(ROOF[4], 0.85), i, top, 1, seed, 0.05));
  }
  for (const i of [xi0 - 1, xi1]) {
    for (let k = G.vz(zc - half); k < G.vz(zc + half); k++) {
      const zu = (k - G.oz + 0.5) * G.res;
      const top = G.vy(roofTop(zu));
      for (let j = top - 2; j <= top; j++) G.put(i, j, k, beam(i, j, k));
    }
  }
  // Rafter tails under the front and back overhangs, and rafters inside.
  for (let x = -W / 2 + 0.5; x < W / 2; x += 1) {
    const i = G.vx(x);
    for (let k = G.vz(zc - half); k < G.vz(zc + half); k++) {
      const zu = (k - G.oz + 0.5) * G.res;
      const top = G.vy(roofTop(zu));
      G.put(i, top - 3, k, beam(i, top - 3, k));
    }
  }
  // A ventilation louvre high in each gable.
  for (const s of [-1, 1]) {
    const i = s > 0 ? G.vx(W / 2) : G.vx(-W / 2) - 1;
    for (let k = G.vz(-3.5); k < G.vz(-2.5); k++)
      for (let j = G.vy(3.25); j < G.vy(3.875); j++) G.put(i, j, k, (j + k) % 2 === 0 || j === G.vy(3.25) ? beam(i, j, k) : 0x1c140e);
  }
  return G;
}

/* ------------------------------------------------------------------ */
/* Fittings (0.0625 grid)                                              */
/* ------------------------------------------------------------------ */

function fittings(seed) {
  const { width: W, depth: D, eave: E } = STABLE;
  const G = grid(0.0625, -W / 2 - 1.25, -0.0625, -D - 0.25, W / 2 + 2.75, E + 0.25, 2.25);
  const wood = (base) => (x, y, z) => J(hash3(Math.floor(x / 3), Math.floor(y / 6), Math.floor(z / 3), seed + 4) > 0.5 ? base : shade(base, 0.88), x, y, z, seed, 0.07);
  const straw = (x, y, z) => {
    const c = STRAW[Math.floor(hash3(x, y, z, seed + 5) * STRAW.length) % STRAW.length];
    return J(hash3(Math.floor(x / 2), y, Math.floor(z / 3), seed + 6) < 0.15 ? shade(c, 0.78) : c, x, y, z, seed, 0.06);
  };

  // Loose straw strands lying on the floor, thickest along the walls and dividers.
  for (let n = 0; n < 450; n++) {
    const xu = -W / 2 + 0.3 + hash3(n, 1, 0, seed + 8) * (W - 0.6);
    const zu = -D + 0.3 + hash3(n, 2, 0, seed + 8) * (D - 0.4);
    const sx = ((xu + 6) % 4 + 4) % 4;
    const nearEdge = Math.min(sx, 4 - sx, zu + D) < 0.8;
    if (!nearEdge && hash3(n, 3, 0, seed + 8) < 0.6) continue;
    const a = hash3(n, 4, 0, seed + 8) * Math.PI;
    const len = 2 + Math.floor(hash3(n, 5, 0, seed + 8) * 4);
    for (let t = 0; t < len; t++) G.set(xu + Math.cos(a) * t * 0.0625, 0, zu + Math.sin(a) * t * 0.0625, straw(n, t, 0));
  }

  // Half-height plank dividers between the stalls, capped with a rail.
  for (const x of [-2, 2]) {
    G.box(x - 0.0625, 0, -D + 0.25, x + 0.0625, 1.25, -0.25, (i, j, k) => {
      const lj = j - G.oy;
      if (lj % 5 === 4) return J(shade(PLANK, 0.62), i, j, k, seed, 0.05); // dark seam between boards
      return wood(lj % 10 < 5 ? PLANK : shade(PLANK, 0.92))(i, j, k);
    });
    G.box(x - 0.125, 1.25, -D + 0.25, x + 0.125, 1.375, -0.25, wood(BEAM));
    G.box(x - 0.125, 0, -1.25, x + 0.125, 1.375, -1.0, wood(POST)); // divider end post
    // Diagonal brace on the boards.
    for (let t = 0; t < 1; t += 0.02) {
      const zz = -D + 0.6 + t * 4.2;
      const yy = 0.1 + t * 1.05;
      for (const s of [-1, 1]) G.set(x + s * 0.09, yy, zz, J(shade(PLANK, 0.7), Math.round(t * 50), 0, 0, seed, 0.05));
    }
  }

  // Gates: one per stall, hung on the stall's left post and swung open outward.
  for (const xs of [-6, -2, 2]) {
    const hx = xs === -6 ? -5.75 : xs + 0.125;
    const gx0 = hx + 0.0625;
    const len = 1.9;
    // Hinge pins on the post.
    for (const y of [0.3, 0.95]) G.box(gx0 - 0.0625, y, 0, gx0 + 0.0625, y + 0.0625, 0.125, IRON);
    G.box(gx0, 0.15, 0.0625, gx0 + 0.125, 1.1, 0.1875, wood(BEAM)); // hinge stile
    G.box(gx0, 0.15, len - 0.0625, gx0 + 0.125, 1.1, len + 0.0625, wood(BEAM)); // latch stile
    for (const y of [0.2, 0.6, 1.0]) G.box(gx0, y, 0.0625, gx0 + 0.125, y + 0.125, len, wood(PLANK));
    for (let z = 0.375; z < len - 0.1; z += 0.3125) G.box(gx0 + 0.0625, 0.2, z, gx0 + 0.125, 1.1, z + 0.125, wood(shade(PLANK, 1.08)));
    for (let t = 0; t <= 1; t += 0.02) G.set(gx0 + 0.0625, 0.25 + t * 0.8, 0.15 + t * (len - 0.3), J(BEAM, Math.round(t * 50), 1, 0, seed, 0.05));
    G.box(gx0 + 0.125, 0.55, len - 0.25, gx0 + 0.1875, 0.625, len - 0.0625, IRON); // latch
  }

  // Back-corner hay heaps in each stall.
  for (const sx of [-4, 0, 4]) {
    const cx = G.vx(sx + 1.1);
    const cz = G.vz(-D + 0.9);
    for (let i = cx - 14; i <= cx + 14; i++)
      for (let k = cz - 10; k <= cz + 10; k++)
        for (let j = G.oy; j < G.oy + 14; j++) {
          const dx = (i - cx) / 14;
          const dz = (k - cz) / 10;
          const dy = (j - G.oy) / 12;
          if (dx * dx + dz * dz + dy * dy < 1 + (hash3(i, j, k, seed + 10) - 0.5) * 0.35) G.put(i, j, k, straw(i, j, k));
        }
    // A few strands poking up out of the heap.
    for (let n = 0; n < 12; n++) {
      const i = cx - 10 + Math.floor(hash3(n, 1, sx, seed) * 20);
      const k = cz - 6 + Math.floor(hash3(n, 2, sx, seed) * 12);
      for (let j = G.oy + 9; j < G.oy + 13 + (n % 3); j++) if (!G.has(i, j + 1, k)) G.put(i, j, k, straw(i, j, n));
    }
  }

  // Water trough along the back wall of the wolf's stall.
  {
    const x0 = -5.6;
    const x1 = -3.4;
    const z0 = -D + 0.3;
    const z1 = -D + 0.9;
    G.box(x0, 0, z0, x1, 0.5, z1, wood(shade(PLANK, 0.85)));
    for (let i = G.vx(x0 + 0.0625); i < G.vx(x1 - 0.0625); i++)
      for (let k = G.vz(z0 + 0.0625); k < G.vz(z1 - 0.0625); k++) {
        for (let j = G.vy(0.0625); j < G.vy(0.375); j++) G.M.clear(i, j, k);
        G.put(i, G.vy(0.375), k, J(hash3(i, 0, k, seed + 11) < 0.12 ? 0x7fb6d6 : 0x4f8fb4, i, 0, k, seed, 0.05));
      }
    for (const x of [x0 + 0.25, x1 - 0.375]) G.box(x, 0, z0 - 0.0625, x + 0.125, 0.5625, z1 + 0.0625, IRON); // iron bands
    for (const x of [x0 - 0.0625, x1 - 0.0625]) G.box(x, 0, z0 + 0.0625, x + 0.125, 0.125, z1 - 0.0625, wood(BEAM)); // feet
  }

  // Feed buckets: staved wood with iron hoops, grain inside, a rope handle.
  const bucket = (bx, bz, grainCol) => {
    const cx = G.vx(bx);
    const cz = G.vz(bz);
    for (let j = 0; j < 7; j++) {
      const r = 3.2 + j * 0.12;
      for (let i = cx - 5; i <= cx + 5; i++)
        for (let k = cz - 5; k <= cz + 5; k++) {
          const d = Math.hypot(i + 0.5 - cx, k + 0.5 - cz);
          if (d > r) continue;
          const jj = G.oy + j;
          if (j === 6 && d < r - 1.1) {
            G.put(i, jj - 1, k, J(grainCol, i, j, k, seed, 0.12));
            continue;
          }
          if (d < r - 1.1 && j > 0) continue;
          const hoop = j === 1 || j === 5;
          const stave = Math.floor((Math.atan2(k - cz, i - cx) + Math.PI) * 2.2) % 2;
          G.put(i, jj, k, hoop ? J(IRON, i, j, k, seed, 0.08) : J(stave ? 0x7a4e2c : 0x8a5a34, i, j, k, seed, 0.06));
        }
    }
    for (let t = 0; t <= 1; t += 0.05) {
      const a = Math.PI * t;
      G.put(Math.round(cx + Math.cos(a) * 4), G.oy + 7 + Math.round(Math.sin(a) * 3), cz, J(0xb59a6a, Math.round(t * 20), 0, 0, seed, 0.06));
    }
  };
  bucket(-1.0, -D + 1.9, 0xc9a35a);
  bucket(3.0, -D + 1.6, 0xb8854a);
  bucket(5.3, -0.8, 0xc9a35a);

  // A hay rack (manger) on the back wall of the boar's stall.
  {
    const z = -D + 0.3;
    G.box(-1.4, 0.75, z, 0.2, 0.875, z + 0.5, wood(BEAM));
    G.box(-1.4, 1.5, z, 0.2, 1.5625, z + 0.0625, wood(BEAM));
    for (let x = -1.35; x < 0.2; x += 0.1875) G.box(x, 0.875, z + 0.375, x + 0.0625, 1.5, z + 0.4375, wood(shade(BEAM, 1.2)));
    for (let i = G.vx(-1.35); i < G.vx(0.15); i++)
      for (let k = G.vz(z); k < G.vz(z + 0.375); k++)
        for (let j = G.vy(0.875); j < G.vy(1.3) + Math.floor(hash3(i, 0, k, seed) * 3); j++) G.put(i, j, k, straw(i, j, k));
  }

  // Lanterns hanging on the inner front posts: iron frame, glowing glass, hook and ring.
  for (const x of [-2, 2]) {
    const cx = G.vx(x);
    const cz = G.vz(0.22);
    const y0 = G.vy(1.95);
    G.box(x - 0.0625, 2.45, 0, x + 0.0625, 2.5, 0.25, IRON); // bracket
    G.put(cx, G.vy(2.4), cz, IRON);
    G.put(cx, G.vy(2.35), cz, IRON);
    for (let j = 0; j < 8; j++)
      for (let i = -2; i <= 2; i++)
        for (let k = -2; k <= 2; k++) {
          const corner = Math.abs(i) === 2 && Math.abs(k) === 2;
          const edge = Math.abs(i) === 2 || Math.abs(k) === 2;
          if (j === 0 || j === 7) {
            if (!corner) G.put(cx + i, y0 + j, cz + k, J(IRON, i, j, k, seed, 0.06));
          } else if (corner) G.put(cx + i, y0 + j, cz + k, J(IRON, i, j, k, seed, 0.06));
          else if (edge) G.put(cx + i, y0 + j, cz + k, J(j > 2 && j < 6 ? 0xffd27a : 0xffb347, i, j, k, seed, 0.06), true);
          else if (j > 1 && j < 6 && i === 0 && k === 0) G.put(cx + i, y0 + j, cz + k, 0xfff2b0, true);
        }
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) G.put(cx + i, y0 + 8, cz + k, IRON);
    G.put(cx, y0 + 9, cz, IRON);
  }

  // Hanging sign on a gallows post beside the entrance, outside the eaves so it shows from the
  // road and from above: a framed board with a gilded paw print, a horseshoe on the back.
  {
    const px = -6.875;
    const pz = 0.875;
    G.box(px, 0, pz, px + 0.1875, 2.75, pz + 0.1875, wood(POST));
    G.box(px - 0.0625, 0, pz - 0.0625, px + 0.25, 0.125, pz + 0.25, (i, j, k) => J(STONE[2], i, j, k, seed, 0.06));
    G.box(px, 2.5, pz, px + 1.625, 2.625, pz + 0.1875, wood(BEAM)); // arm
    for (let t = 0; t <= 1; t += 0.04) G.set(px + 0.125 + t * 0.5, 1.95 + t * 0.55, pz + 0.0625, J(BEAM, Math.round(t * 25), 2, 0, seed, 0.05)); // brace
    G.box(px + 1.5, 2.625, pz + 0.0625, px + 1.625, 2.6875, pz + 0.125, IRON); // end cap
    const bx0 = px + 0.375;
    const bx1 = bx0 + 1.25;
    const by0 = 1.5;
    const by1 = 2.25;
    const bz = pz + 0.0625;
    G.box(bx0, by0, bz - 0.0625, bx1, by1, bz + 0.0625, (i, j, k) => J((j - G.oy) % 3 === 0 ? 0x4a2c16 : 0x6a4426, i, j, k, seed, 0.06));
    const frameC = (i, j, k) => J(0x2d1c10, i, j, k, seed, 0.05);
    G.box(bx0 - 0.0625, by0 - 0.0625, bz - 0.125, bx1 + 0.0625, by0, bz + 0.125, frameC);
    G.box(bx0 - 0.0625, by1, bz - 0.125, bx1 + 0.0625, by1 + 0.0625, bz + 0.125, frameC);
    G.box(bx0 - 0.0625, by0, bz - 0.125, bx0, by1, bz + 0.125, frameC);
    G.box(bx1, by0, bz - 0.125, bx1 + 0.0625, by1, bz + 0.125, frameC);
    // Chains from the arm, links alternating side to side.
    for (const x of [bx0 + 0.125, bx1 - 0.1875])
      for (let y = by1 + 0.0625; y < 2.5; y += 0.0625) G.set(x + (Math.round(y * 16) % 2 ? 0.0625 : 0), y, bz, IRON);
    const gold = (i, j) => J(hash3(i + 9, j + 9, 0, seed) < 0.3 ? 0xf3d57a : 0xd9a843, i, j, 0, seed, 0.05);
    const cx = Math.round((G.vx(bx0) + G.vx(bx1)) / 2);
    const front = G.vz(bz + 0.0625);
    const back = G.vz(bz - 0.0625) - 1;
    // Paw print: a lobed main pad and four oval toes, outer toes set lower.
    const py = G.vy(by0) + 2;
    const padRows = [[-1, 1], [-2, 2], [-3, 3], [-3, 3], [-2, 2]];
    padRows.forEach(([a0, a1], j) => {
      for (let i = a0; i <= a1; i++) if (!(j === 0 && i === 0)) G.put(cx + i, py + j, front, gold(i, j));
    });
    for (const [tx, ty] of [[-5, 4], [-2, 6], [1, 6], [4, 4]])
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) G.put(cx + tx + i, py + ty + j, front, gold(tx + i, ty + j));
    // Horseshoe on the back face, opening upward, with dark nail holes.
    const hy = G.vy(by0) + 6;
    for (let i = -5; i <= 5; i++)
      for (let j = -5; j <= 5; j++) {
        const d = Math.hypot(i, j * 1.15);
        if (d > 4.8 || d < 2.7 || j > 2) continue;
        const nail = d > 3.3 && d < 4.2 && (Math.abs(i) === 3 || (i === 0 && j < -3));
        G.put(cx + i, hy + j, back, nail ? 0x2a2a2e : J(0xb7bcc4, i, j, 1, seed, 0.06));
      }
  }

  // Nameplates over each stall on the header.
  for (const [sx, col] of [[-4, 0x9aa0a6], [0, 0x8a5a34], [4, 0xe0b44a]]) {
    G.box(sx - 0.375, E - 0.3125, 0.125, sx + 0.375, E - 0.0625, 0.1875, (i, j, k) => J(0xd9c49a, i, j, k, seed, 0.05));
    G.box(sx - 0.25, E - 0.25, 0.1875, sx + 0.25, E - 0.125, 0.25, (i, j, k) => J(col, i, j, k, seed, 0.06));
  }

  // Hay bale stack outside the right-hand wall.
  const bale = (x0, y0, z0, x1, y1, z1, alongX) => {
    G.box(x0, y0, z0, x1, y1, z1, (i, j, k) => {
      const a = alongX ? i - G.vx(x0) : k - G.vz(z0);
      const len = alongX ? G.vx(x1) - G.vx(x0) : G.vz(z1) - G.vz(z0);
      if (a === Math.floor(len * 0.25) || a === Math.floor(len * 0.75)) return J(0x8a6a3a, i, j, k, seed, 0.05); // twine
      const stripe = (i * 3 + j * 5 + k) % 4 === 0 ? 0.88 : 1;
      return shade(straw(i, j, k), stripe);
    });
    // Ragged straw ends.
    for (let n = 0; n < 30; n++) {
      const xi = G.vx(x0) + Math.floor(hash3(n, 3, x0 * 7, seed) * (G.vx(x1) - G.vx(x0)));
      const zi = G.vz(z0) + Math.floor(hash3(n, 4, z0 * 7, seed) * (G.vz(z1) - G.vz(z0)));
      G.put(xi, G.vy(y1), zi, straw(xi, n, zi));
    }
  };
  bale(6.375, 0, -1.6, 7.375, 0.5625, -0.95, false);
  bale(6.375, 0, -0.9, 7.375, 0.5625, -0.25, false);
  bale(7.45, 0, -1.6, 8.45, 0.5625, -0.95, false);
  bale(6.6, 0.5625, -1.45, 7.95, 1.125, -0.8, true);
  // Loose hay spilling round the stack, and a pitchfork leaning against it.
  for (let i = G.vx(6.2); i < G.vx(8.7); i++)
    for (let k = G.vz(-2); k < G.vz(0.3); k++)
      if (!G.has(i, G.oy, k) && hash3(i, 7, k, seed) < 0.22) G.put(i, G.oy, k, straw(i, 0, k));
  for (let t = 0; t <= 1; t += 0.01) G.set(8.6 - t * 0.2, 0.05 + t * 1.5, -0.2 - t * 0.6, J(0x7a5a38, Math.round(t * 99), 0, 0, seed, 0.05));
  for (const dz of [-0.125, 0, 0.125]) for (let t = 0; t < 0.3; t += 0.06) G.set(8.4 + 0.02, 1.55 + t, -0.8 + dz + 0.02, IRON);
  G.box(8.3, 1.5, -0.95, 8.5, 1.5625, -0.65, IRON);

  return G;
}

/** Straw floor and the dirt apron, raised FLOOR_Y above the ground so it never z-fights the terrain. */
export const FLOOR_Y = 0.02;
function floor(seed) {
  const { width: W, depth: D } = STABLE;
  const G = grid(0.125, -W / 2, -0.125, -D, W / 2, 0, 1);
  const straw = (x, y, z) => {
    const c = STRAW[Math.floor(hash3(x, y, z, seed + 5) * STRAW.length) % STRAW.length];
    return J(hash3(Math.floor(x / 2), y, Math.floor(z / 2), seed + 6) < 0.2 ? shade(c, 0.8) : c, x, y, z, seed, 0.07);
  };
  const j = G.vy(-0.125);
  for (let i = G.vx(-W / 2 + 0.25); i < G.vx(W / 2 - 0.25); i++)
    for (let k = G.vz(-D + 0.25); k < G.vz(0); k++) {
      const n = hash3(Math.floor(i / 2), 0, Math.floor(k / 2), seed + 7);
      G.put(i, j, k, n < 0.16 ? J(0x7a5a3a, i, 0, k, seed, 0.08) : straw(i, 0, k));
    }
  for (let i = G.vx(-W / 2 + 0.25); i < G.vx(W / 2 - 0.25); i++)
    for (let k = G.vz(0); k < G.vz(1); k++)
      if (hash3(i, 2, k, seed + 9) < 0.7 - (k - G.vz(0)) * 0.09) G.put(i, j, k, J(hash3(i, 3, k, seed) < 0.2 ? STRAW[2] : 0x7a5a3a, i, 0, k, seed, 0.08));
  const [M, res, ox, oy, oz] = G.entry();
  return [M, res, ox, oy - FLOOR_Y / res, oz];
}

let cache = null;
function geometry(seed) {
  if (!cache || cache.seed !== seed) cache = { seed, parts: bundle([floor(seed), frame(seed).entry(), fittings(seed).entry()]) };
  return cache.parts;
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

/**
 * Builds the stable. Returns { group, stalls, parts, size }:
 *  group   THREE.Group, origin at the front-centre on the ground, open front facing +z
 *  stalls  [{ kind, x, z, yaw }] local spots where the wolf, boar and cheetah stand
 *  parts   [{ geo, kind }] the raw geometry ('solid' | 'glow'), for callers with their own materials
 *  size    { width, depth, height } of the building (without the bale stack outside)
 * opts: { seed = 7, mats = { solid, glow, window } } — mats defaults to vertex-coloured toon/basic.
 */
export function buildStable(opts = {}) {
  const seed = opts.seed ?? 7;
  const mats = opts.mats || materials();
  const parts = geometry(seed);
  const group = new THREE.Group();
  group.name = 'ranger-stable';
  for (const p of parts) {
    const mat = mats[p.kind] || mats.solid;
    const mesh = new THREE.Mesh(p.geo, mat);
    mesh.userData.sharedGeo = true;
    if (p.kind === 'solid') {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    group.add(mesh);
  }
  return {
    group,
    parts,
    stalls: STALLS.map((s) => ({ ...s })),
    size: { width: STABLE.width, depth: STABLE.depth, height: STABLE.ridge },
  };
}

/**
 * Builds the three pets and stands each in its stall (added to stable.group).
 * Returns [{ kind, model }] where model is buildPetModel's result, ready for animatePet.
 */
export function placePetsInStable(stable, opts = {}) {
  const out = [];
  for (const s of stable.stalls) {
    const model = buildPetModel(s.kind, opts);
    model.root.position.set(s.x, FLOOR_Y, s.z);
    model.root.rotation.y = s.yaw;
    stable.group.add(model.root);
    out.push({ kind: s.kind, model });
  }
  return out;
}

