import * as THREE from 'three';
import { clamp, hash3 } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate } from '../entities/beastKit.js';

/**
 * The Mage's three elementals: a magma brute, a crowned sentinel of ice and a storm djinn.
 *
 * Each is carved out of one voxel grid (beastKit's Rig) in flat tones out of short ramps, as the orc warband is, and
 * cut at its joints. What burns, shines or crackles is carved in glowing voxels and drawn by a shader that moves: lava
 * crawls in the cracks, light runs through the ice, lightning flickers. The same shaders let an elemental take shape
 * from the ground up when it is called and come apart again when it leaves.
 *
 * Grid: one voxel is SIZE world units; +z forward, +y up, x > 0 the elemental's left, the ground at y = 0.
 */
export const ELEMENTAL_KINDS = ['magma', 'frost', 'storm'];
const SIZE = 0.0185;
const TAU = Math.PI * 2;
const GLOW = 1 << 25;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ramp = (pal, v) => pal[clamp(Math.round(v), 0, pal.length - 1)];
/** One flat tone out of a ramp, nudged in small patches. */
const patch = (pal, lvl, x, y, z, seed, spread = 1.2, cs = 2) => ramp(pal, lvl + (hash3(Math.floor(x / cs), Math.floor(y / cs), Math.floor(z / cs), seed) - 0.5) * spread);
const LIGHT = norm([0.35, 0.8, 0.5]);

/* ------------------------------------------------------------------ */
/* Carving                                                             */
/* ------------------------------------------------------------------ */

/** A chiselled boulder: an ellipsoid with flat faces struck off it. fn(x, y, z, face, depth). */
function boulder(R, c, r, seed, fn, faces = 9, cut = 0.74) {
  const planes = [];
  for (let i = 0; i < faces; i++) {
    const a = hash3(i, seed, 1) * TAU;
    const y = hash3(i, seed, 2) * 2 - 1;
    const s = Math.sqrt(1 - y * y);
    planes.push([Math.cos(a) * s, y, Math.sin(a) * s, cut + hash3(i, seed, 3) * 0.2]);
  }
  const [rx, ry, rz] = r;
  for (let z = Math.floor(c[2] - rz); z <= c[2] + rz; z++)
    for (let y = Math.floor(c[1] - ry); y <= c[1] + ry; y++)
      for (let x = Math.floor(c[0] - rx); x <= c[0] + rx; x++) {
        const q = [(x + 0.5 - c[0]) / rx, (y + 0.5 - c[1]) / ry, (z + 0.5 - c[2]) / rz];
        if (dot(q, q) > 1) continue;
        let face = 0;
        let near = 1 - Math.hypot(...q);
        let out = false;
        planes.forEach((p, i) => {
          const gap = p[3] - (q[0] * p[0] + q[1] * p[1] + q[2] * p[2]);
          if (gap < 0) out = true;
          else if (gap < near) {
            near = gap;
            face = i + 1;
          }
        });
        if (!out) R.setG(x, y, z, fn(x, y, z, face, near * Math.min(rx, ry, rz)));
      }
}

/**
 * A six-sided crystal from a to b, pointed at b. fn(x, y, z, { h, light, ridge, e }): h along it, light how much its face
 * catches the sun, ridge the distance to the nearest edge between two faces, e 0 at the heart to 1 at the skin.
 */
function crystal(R, a, b, r, fn, { tip = 0.36, root = 0.7, roll = 0, flat = 1, glow = false } = {}) {
  const d = sub(b, a);
  const len = Math.hypot(...d) || 1;
  const w = norm(d);
  const u0 = norm(cross(Math.abs(w[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], w));
  const v0 = cross(w, u0);
  const cs = Math.cos(roll);
  const sn = Math.sin(roll);
  const u = [0, 1, 2].map((i) => u0[i] * cs + v0[i] * sn);
  const v = [0, 1, 2].map((i) => v0[i] * cs - u0[i] * sn);
  const lights = [];
  for (let i = 0; i < 6; i++) {
    const q = (i / 6) * TAU;
    lights.push(dot([0, 1, 2].map((k) => u[k] * Math.cos(q) + v[k] * Math.sin(q)), LIGHT));
  }
  const pad = r * 1.2 + 1;
  const lo = [0, 1, 2].map((i) => Math.floor(Math.min(a[i], b[i]) - pad));
  const hi = [0, 1, 2].map((i) => Math.ceil(Math.max(a[i], b[i]) + pad));
  for (let z = lo[2]; z <= hi[2]; z++)
    for (let y = lo[1]; y <= hi[1]; y++)
      for (let x = lo[0]; x <= hi[0]; x++) {
        const q = [x + 0.5 - a[0], y + 0.5 - a[1], z + 0.5 - a[2]];
        const h = dot(q, w) / len;
        if (h < 0 || h > 1) continue;
        const rr = r * (h > 1 - tip ? (1 - h) / tip : Math.min(1, root + (1 - root) * (h / 0.3)));
        const px = dot(q, u);
        const py = dot(q, v) / flat;
        let best = -1e9;
        let second = -1e9;
        let face = 0;
        for (let i = 0; i < 6; i++) {
          const s = px * Math.cos((i / 6) * TAU) + py * Math.sin((i / 6) * TAU);
          if (s > best) {
            second = best;
            best = s;
            face = i;
          } else if (s > second) second = s;
        }
        if (best > Math.max(rr, 0.8)) continue;
        const col = fn(x, y, z, { h, light: lights[face], ridge: best - second, e: best / Math.max(rr, 0.8) });
        if (col != null) R.setG(x, y, z, col, glow);
      }
}

/** Nearest and next-nearest of scattered points: how near a spot is to the seam between two plates. */
function seams(x, y, z, s, seed) {
  const gx = x / s;
  const gy = y / s;
  const gz = z / s;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const iz = Math.floor(gz);
  let f1 = 9;
  let f2 = 9;
  let id = 0;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++) {
        const cx = ix + i;
        const cy = iy + j;
        const cz = iz + k;
        const d = Math.hypot(cx + hash3(cx, cy, cz, seed) - gx, cy + hash3(cx, cy, cz, seed + 1) - gy, cz + hash3(cx, cy, cz, seed + 2) - gz);
        if (d < f1) {
          f2 = f1;
          f1 = d;
          id = hash3(cx, cy, cz, seed + 3);
        } else if (d < f2) f2 = d;
      }
  return { gap: (f2 - f1) * s, id };
}

function* eachBit(R, fn) {
  for (let z = R.z0; z < R.z0 + R.sz; z++) {
    if ((z - R.z0) % 7 === 0) yield;
    for (let y = R.y0; y < R.y0 + R.sy; y++) for (let x = R.x0; x < R.x0 + R.sx; x++) if (R.has(x, y, z)) fn(x, y, z, R.data[R.idx(x, y, z)]);
  }
}
/** Every voxel, all at once. */
const each = (R, fn) => {
  for (const _ of eachBit(R, fn));
};
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/* ================================================================== */
/* Magma                                                               */
/* ================================================================== */

const ROCK = [0x140d10, 0x211819, 0x322525, 0x463634, 0x5f4c46, 0x7d675c];
const OBSIDIAN = [0x0d0a12, 0x1b1522, 0x2e2538, 0x4a3d58, 0x7a6a8c];
const LAVA = [0x9c1c06, 0xdc3c08, 0xff6c14, 0xffa42a, 0xffdc62, 0xfff7cc];
const CHAR = 0x4a170c;

function* magmaSculpt() {
  const R = new Rig(-58, 0, -40, 58, 122, 46, 1);
  const rock = (seed, lvl = 2.3) => (x, y, z, face) => patch(ROCK, lvl + (hash3(face, seed, 5) - 0.5) * 2.2, x, y, z, seed, 0.5, 8);
  const glass = (x, y, z, q) => (q.ridge < 0.9 ? OBSIDIAN[4] : ramp(OBSIDIAN, 1.4 + q.light * 1.8));

  // Pelvis and belly: smaller stones packed round the fire.
  yield;
  R.own('hips');
  boulder(R, [0, 40, 0], [18, 10, 14], 11, rock(11, 2));
  boulder(R, [0, 33, 6], [9, 8, 9], 12, rock(12, 1.8));
  // Legs: short pillars on broad, splayed feet.
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'L' : 'R';
    yield;
    R.own(`leg${S}`);
    boulder(R, [s * 14, 30, 1], [11, 13, 12], 20 + s, rock(20 + s, 2.2));
    yield;
    R.own(`shin${S}`);
    boulder(R, [s * 16, 14, 1], [11, 12, 11], 24 + s, rock(24 + s, 2.5));
    boulder(R, [s * 17, 5, 6], [12, 7, 15], 27 + s, rock(27 + s, 2), 8, 0.7);
    for (let i = -1; i <= 1; i++) boulder(R, [s * 17 + i * 7.5, 3.5, 18], [4, 4, 5], 31 + i + s * 4, rock(31, 2.8), 6);
    boulder(R, [s * 17, 21, 9], [7, 6, 6], 36 + s, rock(36, 3.3), 7);
  }
  // Torso: a barrel of slabs, wider than it is tall, the back heaped like a mountain.
  yield;
  R.own('torso');
  boulder(R, [0, 52, 1], [20, 13, 15], 41, rock(41, 2.1));
  boulder(R, [0, 68, 0], [30, 19, 19], 42, rock(42, 2.4), 12, 0.78);
  yield;
  boulder(R, [-14, 71, 11], [15, 11, 10], 43, rock(43, 2.8));
  boulder(R, [14, 71, 11], [15, 11, 10], 44, rock(44, 2.6));
  boulder(R, [0, 78, -12], [23, 15, 15], 45, rock(45, 2.2), 12);
  for (const [x, y, z, r] of [[-9, 51, 14, 7], [9, 51, 14, 7], [-8, 42, 12, 6], [8, 42, 12, 6]]) boulder(R, [x, y, z], [r, r * 0.8, 5], 50 + x + y, rock(50 + x, 2.9), 7);
  yield;
  // Vents: two broken chimneys on its back.
  for (const [x, z, h, r] of [[-13, -15, 101, 7], [12, -17, 107, 8], [0, -21, 95, 6]]) {
    boulder(R, [x, h - 12, z], [r + 3, 14, r + 3], 60 + x, rock(60 + x, 2), 10, 0.72);
    for (let gx = x - r; gx <= x + r; gx++)
      for (let gz = z - r; gz <= z + r; gz++) {
        const d = Math.hypot(gx + 0.5 - x, gz + 0.5 - z);
        if (d < r * 0.62) {
          for (let y = h - 7; y < h + 6; y++) R.clearG(gx, y, gz);
          R.setG(gx, h - 8, gz, ramp(LAVA, 4.6 - d * 0.5), true);
          R.setG(gx, h - 9, gz, LAVA[3], true);
        } else if (d < r * 0.95) R.tintG(gx, Math.round(h - 2), gz, CHAR);
      }
  }
  yield;
  // Shards of obsidian thrust up through the shoulders and spine.
  for (const [a, b, r] of [
    [[-24, 82, -4], [-41, 108, -14], 5.5], [[-29, 78, -2], [-52, 94, -8], 4.5], [[-18, 86, -8], [-26, 113, -20], 4],
    [[24, 82, -4], [42, 106, -13], 5.5], [[29, 78, -2], [53, 91, -6], 4.5], [[18, 86, -8], [28, 111, -21], 4],
    [[0, 84, -20], [2, 104, -34], 4], [[-6, 70, -18], [-9, 82, -36], 3.4], [[7, 66, -18], [11, 76, -35], 3.4],
  ]) crystal(R, a, b, r, glass, { tip: 0.6, roll: a[0] * 0.1 });

  // Arms: thin at the shoulder, monstrous at the fist.
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'L' : 'R';
    yield;
    R.own(`arm${S}`);
    boulder(R, [s * 32, 76, 0], [13, 12, 13], 70 + s, rock(70 + s, 2.9), 11);
    boulder(R, [s * 37, 62, 2], [9, 13, 9], 73 + s, rock(73 + s, 2.1));
    yield;
    R.own(`fore${S}`);
    boulder(R, [s * 39, 48, 5], [10, 11, 11], 76 + s, rock(76 + s, 2.3));
    boulder(R, [s * 40, 36, 8], [13, 13, 13], 79 + s, rock(79 + s, 2.7), 12);
    crystal(R, [s * 47, 40, 2], [s * 53, 60, -9], 3.6, glass, { tip: 0.7 });
    crystal(R, [s * 47, 34, 4], [s * 57, 47, -5], 3, glass, { tip: 0.7 });
    yield;
    R.own(`fist${S}`);
    boulder(R, [s * 40, 22, 10], [13, 11, 13], 82 + s, rock(82 + s, 2.4), 10, 0.78);
    for (let i = 0; i < 4; i++) {
      boulder(R, [s * 40 + (i - 1.5) * 6.2, 19, 21], [3.7, 5.5, 5], 90 + i + s * 9, rock(90 + i, 3.1), 7);
      boulder(R, [s * 40 + (i - 1.5) * 6, 12.5, 17], [3.4, 4, 5], 95 + i + s * 9, rock(95 + i, 2.3), 7);
    }
    boulder(R, [s * 28.5, 19, 16], [4.4, 5, 7], 99 + s, rock(99, 2.7), 7);
  }

  // Head: a low wedge between the shoulders, a heavy brow, horns swept forward.
  yield;
  R.own('head');
  boulder(R, [0, 91, 12], [12, 11, 12], 101, rock(101, 2.4), 12, 0.8);
  boulder(R, [0, 96, 20], [12, 4.5, 7], 102, rock(102, 3.3), 8);
  boulder(R, [0, 87, 22], [4, 4, 4], 103, rock(103, 2.8), 6);
  for (const s of [-1, 1]) {
    boulder(R, [s * 8.5, 87, 18], [4, 5, 6], 104 + s, rock(104, 2.9), 7);
    crystal(R, [s * 9, 97, 10], [s * 20, 107, 12], 4.6, glass, { tip: 0.1, root: 1 });
    crystal(R, [s * 18, 105, 12], [s * 22, 119, 26], 4, glass, { tip: 0.8, root: 1 });
  }
  crystal(R, [0, 99, 12], [0, 113, 4], 3.4, glass, { tip: 0.7 });
  yield;
  R.own('jaw');
  boulder(R, [0, 80, 17], [10, 5, 9], 107, rock(107, 2.6), 9);
  for (const x of [-7, -3.5, 3.5, 7]) crystal(R, [x, 81, 23.5], [x * 1.05, 88 - Math.abs(x) * 0.1, 25.5], 1.5, glass, { tip: 0.8 });

  // The plates: seams open between them, and the fire shows at the bottom of every seam.
  const isRock = (v) => ROCK.includes(v & 0xffffff);
  const cut = [];
  const warm = [];
  yield* eachBit(R, (x, y, z, v) => {
    if (!isRock(v) || !R.exposed(x, y, z)) return;
    const big = seams(x, y, z, 19, 200);
    // Seams run hot and wide near the heart and the fists, and close up to a thread elsewhere.
    const hot = clamp(1.25 - Math.hypot(x, y - 62, z - 8) / 42, 0, 1) + (Math.abs(x) > 30 && y < 34 ? 0.55 : 0);
    const wide = 0.55 + hot * 1.05;
    if (big.gap < wide) cut.push([x, y, z, big.gap, hot]);
    else if (big.gap < wide + 1) warm.push([x, y, z, CHAR]);
    // Ash lies on whatever faces the sky.
    else if (!R.has(x, y + 1, z) && hash3(x >> 2, y >> 2, z >> 2, 14) < 0.34) warm.push([x, y, z, ROCK[5]]);
  });
  yield;
  for (const [x, y, z] of cut) R.clearG(x, y, z);
  for (const [n, [x, y, z, gap, near]] of cut.entries()) {
    if (n % 6000 === 0) yield;
    for (const [i, j, k] of SIDES) {
      if (!R.has(x + i, y + j, z + k) || !isRock(R.data[R.idx(x + i, y + j, z + k)])) continue;
      const hot = 1 + near * 2.1 - gap * 0.9 + (hash3(x >> 2, y >> 2, z >> 2, 15) - 0.4) * 1.2;
      R.tintG(x + i, y + j, z + k, ramp(LAVA, hot), true);
    }
  }
  yield;
  for (const [x, y, z, c, g] of warm) R.tintG(x, y, z, c, !!g);

  // The heart: the chest stands open on it, ribs of stone across the gap.
  yield;
  R.own('torso');
  for (let z = 6; z < 24; z++)
    for (let y = 50; y < 80; y++)
      for (let x = -10; x <= 9; x++) {
        const d = Math.hypot((x + 0.5) / 9.5, (y + 0.5 - 65) / 13);
        if (d > 1) continue;
        const floor = 12 - d * 5;
        if (z > floor && !(Math.abs(((y + Math.abs(x) * 0.5) % 9) - 4) < 1.1 && z < 21 && d < 0.98)) R.clearG(x, y, z);
        else if (z > floor) R.setG(x, y, z, d > 0.75 ? ROCK[2] : CHAR);
        else if (z > floor - 2) R.setG(x, y, z, ramp(LAVA, 5.4 - d * 3.4 + (hash3(x >> 1, y >> 1, 3) - 0.5) * 1.4), true);
      }
  // Eyes and gullet.
  yield;
  R.own('head');
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) {
        const x = Math.round(s * (3.5 + i)) - (s < 0 ? 1 : 0);
        const y = 90 + j + Math.floor(i * 0.5);
        for (let z = 30; z > 14; z--) if (R.has(x, y, z)) {
          R.setG(x, y, z, j === 1 ? LAVA[5] : LAVA[4], true);
          break;
        }
      }
  for (let x = -7; x <= 6; x++) for (let y = 83; y < 86; y++) for (let z = 12; z < 21; z++) R.setG(x, y, z, ramp(LAVA, 4.4 - Math.abs(x + 0.5) * 0.35), true);
  return R;
}

const MAGMA_SPEC = [
  { id: 'hips', pivot: [0, 40, 0] },
  { id: 'torso', parent: 'hips', pivot: [0, 46, 0] },
  { id: 'head', parent: 'torso', pivot: [0, 85, 8] },
  { id: 'jaw', parent: 'head', pivot: [0, 85, 11] },
  ...[['L', 1], ['R', -1]].flatMap(([S, s]) => [
    { id: `arm${S}`, parent: 'torso', pivot: [s * 29, 77, 0] },
    { id: `fore${S}`, parent: `arm${S}`, pivot: [s * 38, 54, 3] },
    { id: `fist${S}`, parent: `fore${S}`, pivot: [s * 40, 29, 9] },
    { id: `leg${S}`, parent: 'hips', pivot: [s * 13, 38, 0] },
    { id: `shin${S}`, parent: `leg${S}`, pivot: [s * 15, 22, 1] },
  ]),
];

/* ================================================================== */
/* Frost                                                               */
/* ================================================================== */

const ICE = [0x0b2450, 0x123f7c, 0x1b62ac, 0x2f8ad2, 0x5cb6ea, 0x9ddcf8, 0xdcf6ff];
const SILVER = [0x1c2740, 0x34496a, 0x5b789c, 0x8fabc6, 0xc9dcec];
const SNOW = [0xb9d6ea, 0xdceefa, 0xffffff];
const RUNE = [0x1f9cff, 0x5fd0ff, 0xb8f4ff, 0xffffff];

function* frostSculpt() {
  const R = new Rig(-60, 0, -44, 60, 140, 44, 1);
  /** Clear ice: each face its own tone, pale along the edges and towards the point, a flaw here and there. */
  const ice = (lvl = 2.4, seed = 1) => (x, y, z, q) => {
    if (q.ridge < 0.6) return ramp(ICE, lvl + 1.6 + q.h);
    const flaw = Math.abs(((x * 0.6 + y + z * 0.8 + seed * 5) % 17) - 8) < 0.5 ? 1.1 : 0;
    return ramp(ICE, lvl - 0.7 + q.light * 1.5 + q.h * q.h * 2.6 + flaw);
  };
  const silver = (x, y, z, q) => ramp(SILVER, 2 + (q?.light || 0) * 1.6 + (q && q.ridge < 0.7 ? 1.4 : 0));
  const gem = (x, y, z, q) => ramp(RUNE, 1 + q.light * 1.4 + (q.ridge < 0.8 ? 1.4 : 0));

  // A gown of icicles instead of legs: one great shard and a ring of long ones, longest behind.
  yield;
  R.own('hips');
  crystal(R, [0, 58, 0], [0, 6, -3], 9, ice(1.6, 2), { tip: 0.75, root: 0.9 });
  crystal(R, [0, 46, 0], [0, 62, 0], 13, ice(1.8, 3), { tip: 0.05, root: 0.8 });
  const gown = { gownF: [], gownB: [], gownL: [], gownR: [] };
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    const x = Math.sin(a);
    const z = Math.cos(a);
    const id = Math.abs(x) > Math.abs(z) ? (x > 0 ? 'gownL' : 'gownR') : z > 0 ? 'gownF' : 'gownB';
    gown[id].push([x, z, i]);
  }
  for (const [id, list] of Object.entries(gown)) {
    yield;
    R.own(id);
    for (const [x, z, i] of list) {
      const long = 10 + hash3(i, 4, 1) * 12 + (z > 0.3 ? 9 : 0);
      crystal(R, [x * 11, 59, z * 10], [x * (19 + hash3(i, 2, 2) * 5), long, z * (17 + hash3(i, 3, 3) * 5) - 3], 4.6, ice(1.9 + (i % 3) * 0.5, i), { tip: 0.7, roll: i });
      crystal(R, [x * 13, 58, z * 12], [x * 20, 33 + hash3(i, 5, 5) * 8, z * 18], 3.2, ice(3, i + 9), { tip: 0.75, roll: i + 0.5 });
    }
  }
  // A girdle of silver with a gem in it.
  yield;
  R.own('hips');
  crystal(R, [0, 57, 0], [0, 62, 0], 14.5, silver, { tip: 0.01, root: 1 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    crystal(R, [Math.sin(a) * 13, 59.5, Math.cos(a) * 13], [Math.sin(a) * 17, 59.5, Math.cos(a) * 17], i ? 2 : 4, gem, { tip: 0.6, glow: true });
  }

  // Torso: a cut stone, narrow at the waist, broad at the chest.
  yield;
  R.own('torso');
  crystal(R, [0, 60, 0], [0, 78, 1], 11, ice(2, 5), { tip: 0.01, root: 0.75, flat: 0.8 });
  crystal(R, [0, 72, 0], [0, 93, 0], 18, ice(2.2, 6), { tip: 0.45, root: 0.72, flat: 0.72 });
  for (const s of [-1, 1]) {
    crystal(R, [s * 3, 71, 9], [s * 14, 88, 9], 7, ice(2.9, 7 + s), { tip: 0.4 });
    crystal(R, [s * 7, 64, 7], [s * 11, 78, 9], 4, ice(2.5, 10 + s), { tip: 0.6 });
    crystal(R, [s * 6, 90, -5], [s * 17, 76, -11], 6, ice(1.9, 12 + s), { tip: 0.6 });
  }
  // The core, set in a silver mount.
  crystal(R, [0, 66, 14], [0, 88, 15], 6.6, silver, { tip: 0.5, root: 0.2, flat: 0.5 });
  crystal(R, [0, 69, 17], [0, 85.5, 18], 4.4, gem, { tip: 0.5, root: 0.2, glow: true });
  // Collar.
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.95 + (i / 8) * Math.PI * 1.9 + Math.PI;
    crystal(R, [Math.sin(a) * 8, 89, Math.cos(a) * 8 - 1], [Math.sin(a) * 15, 99 + (Math.cos(a) < 0 ? 9 : 0), Math.cos(a) * 14 - 2], 3, i % 2 ? silver : ice(3.4, 20 + i), { tip: 0.7 });
  }

  // A mantle of thin shards down the back.
  yield;
  R.own('cape');
  for (let i = -4; i <= 4; i++) {
    crystal(R, [i * 4.6, 88 - Math.abs(i) * 1.5, -11], [i * 7.4, 16 + Math.abs(i) * 6 + hash3(i + 9, 3, 1) * 6, -25 + Math.abs(i) * 1.5], 3.3, ice(1.5 + (i & 1) * 0.8, 30 + i), { tip: 0.55, flat: 0.55, roll: 0 });
  }

  // Shoulders: a burst of standing crystal, capped with snow.
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'L' : 'R';
    yield;
    R.own(`arm${S}`);
    crystal(R, [s * 15, 87, 0], [s * 30, 84, 0], 8, silver, { tip: 0.5 });
    for (const [bx, by, bz, r, k] of [[39, 116, -7, 5.5, 0], [46, 104, 1, 5, 1], [30, 119, -13, 4.4, 2], [40, 98, 10, 4, 3], [49, 93, -8, 3.8, 4], [27, 106, 9, 3.6, 5]])
      crystal(R, [s * 22, 86, 0], [s * bx, by, bz], r, ice(2.4 + (k % 2) * 0.6, 40 + k), { tip: 0.55, roll: k });
    crystal(R, [s * 22, 84, 0], [s * 29, 62, 3], 5.4, ice(2.2, 47), { tip: 0.05, root: 1 });
    yield;
    R.own(`fore${S}`);
    crystal(R, [s * 29, 66, 3], [s * 31, 42, 7], 6, ice(2.7, 48), { tip: 0.2, root: 0.7 });
    crystal(R, [s * 29, 57, 3], [s * 30.5, 47, 6], 7.3, silver, { tip: 0.05, root: 0.95 });
    crystal(R, [s * 35, 52, 5], [s * 38, 52, 5], 2.4, gem, { tip: 0.5, glow: true });
    crystal(R, [s * 33, 48, 1], [s * 41, 77, -10], 4, ice(3.2, 50), { tip: 0.75, flat: 0.55 });
    crystal(R, [s * 32, 52, -1], [s * 37, 70, -13], 3, ice(2.8, 51), { tip: 0.75, flat: 0.55 });
    yield;
    R.own(`hand${S}`);
    crystal(R, [s * 31, 45, 7], [s * 31, 35, 9], 5, ice(3, 52), { tip: 0.2 });
    if (s > 0) for (let i = 0; i < 4; i++) crystal(R, [s * 31 + (i - 1.5) * 3, 38, 10], [s * 31 + (i - 1.5) * 4.6, 25 + Math.abs(i - 1.5) * 2, 15], 1.7, ice(4, 53 + i), { tip: 0.8 });
    else for (let i = 0; i < 4; i++) crystal(R, [s * 31 - 4.5, 41 - i * 2.6, 12], [s * 31 + 4.5, 41 - i * 2.6, 14], 1.7, ice(3.6, 53 + i), { tip: 0.3 });
  }
  // The lance, in its right hand: a silver haft, a blade of clear ice as long as an arm, a butt spike.
  yield;
  R.own('lance');
  crystal(R, [-31, 4, 12], [-31, 92, 12], 1.9, silver, { tip: 0.01, root: 1 });
  for (const y of [30, 48, 86]) crystal(R, [-31, y, 12], [-31, y + 4, 12], 3.1, silver, { tip: 0.05, root: 1 });
  crystal(R, [-31, 90, 12], [-31, 136, 12], 6.4, ice(3.4, 60), { tip: 0.72, root: 0.5, flat: 0.5 });
  crystal(R, [-31, 91, 12], [-31, 124, 12], 2.4, gem, { tip: 0.6, root: 1, flat: 1.6, glow: true });
  for (const s of [-1, 1]) {
    crystal(R, [-31, 90, 12], [-31 + s * 14, 104, 12], 3.4, ice(3, 61), { tip: 0.75, flat: 0.55 });
    crystal(R, [-31, 90, 12], [-31 + s * 10, 81, 12], 2.4, ice(3, 62), { tip: 0.75, flat: 0.55 });
  }
  crystal(R, [-31, 8, 12], [-31, 0.5, 12], 2.8, ice(3.4, 63), { tip: 0.8 });

  // Head: a calm mask of silver over ice, and a crown that grew there.
  yield;
  R.own('head');
  crystal(R, [0, 90, 1], [0, 113, 1], 9, ice(2.1, 70), { tip: 0.4, root: 0.7, flat: 1 });
  crystal(R, [0, 92, 7], [0, 112, 7.5], 6.6, silver, { tip: 0.4, root: 0.35, flat: 0.62, roll: Math.PI / 6 });
  crystal(R, [0, 97, 11], [0, 107, 11], 1.7, silver, { tip: 0.8, root: 0.7 });
  for (let i = -4; i <= 4; i++) {
    const tall = 134 - Math.abs(i) * 5.5 + (i ? 0 : 5);
    crystal(R, [i * 2.4, 106, 3 - Math.abs(i) * 0.9], [i * 7.2, tall, -4 - Math.abs(i) * 1.2], i ? 2.9 : 3.8, i % 2 ? ice(3, 72 + i) : ice(3.7, 72 + i), { tip: 0.6 });
  }
  for (let i = -3; i <= 3; i++) crystal(R, [i * 2.8, 106, 8 - Math.abs(i) * 1.1], [i * 3, 109.5, 10.5 - Math.abs(i) * 1.1], 1.8, silver, { tip: 0.4 });
  crystal(R, [0, 106.5, 9.5], [0, 112, 11.5], 2, gem, { tip: 0.6, root: 0.4, glow: true });
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const x = s > 0 ? 2 + i : -3 - i;
      for (const y of [101 + (i >> 1), 102 + (i >> 1)]) for (let z = 20; z > 4; z--) if (R.has(x, y, z)) {
        R.setG(x, y, z, RUNE[y % 2 ? 3 : 2], true);
        break;
      }
    }
  // Shards that hang in the air round it.
  for (let i = 0; i < 6; i++) {
    yield;
    R.own(`shard${i}`);
    const x = -50 + i * 20;
    crystal(R, [x, 118, -38], [x, 131 + (i % 3) * 3, -38], 3 + (i % 2), i % 3 === 2 ? gem : ice(3.2, 90 + i), { tip: 0.5, root: 0.15, glow: i % 3 === 2 });
  }

  // Snow settles on what faces the sky; frost creeps up the hem.
  const snow = [];
  yield* eachBit(R, (x, y, z, v) => {
    if (v & GLOW || !ICE.includes(v & 0xffffff) || y > 116 || R.has(x, y + 1, z)) return;
    if (y > 82 && hash3(x >> 2, y >> 2, z >> 2, 77) < 0.4) snow.push([x, y, z]);
  });
  for (const [x, y, z] of snow) R.tintG(x, y, z, patch(SNOW, 1, x, y, z, 78, 1.2, 4));
  return R;
}

const FROST_SPEC = [
  { id: 'hips', pivot: [0, 58, 0] },
  { id: 'gownF', parent: 'hips', pivot: [0, 58, 9] },
  { id: 'gownB', parent: 'hips', pivot: [0, 58, -9] },
  { id: 'gownL', parent: 'hips', pivot: [10, 58, 0] },
  { id: 'gownR', parent: 'hips', pivot: [-10, 58, 0] },
  { id: 'torso', parent: 'hips', pivot: [0, 62, 0] },
  { id: 'cape', parent: 'torso', pivot: [0, 87, -10] },
  { id: 'head', parent: 'torso', pivot: [0, 92, 1] },
  ...[['L', 1], ['R', -1]].flatMap(([S, s]) => [
    { id: `arm${S}`, parent: 'torso', pivot: [s * 19, 86, 0] },
    { id: `fore${S}`, parent: `arm${S}`, pivot: [s * 29, 64, 3] },
    { id: `hand${S}`, parent: `fore${S}`, pivot: [s * 31, 43, 7] },
  ]),
  { id: 'lance', parent: 'handR', pivot: [-31, 38, 12] },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ id: `shard${i}`, pivot: [-50 + i * 20, 125, -38] })),
];

/* ================================================================== */
/* Storm                                                               */
/* ================================================================== */

const CLOUD = [0x141a2e, 0x222d4c, 0x364970, 0x526a96, 0x7f98bf, 0xb7cbe2, 0xe6f0fa];
const IRON = [0x15161e, 0x2a2d3a, 0x474d60, 0x737c92, 0xaab4c6];
const COPPER = [0x4a2415, 0x8a4620, 0xc87432, 0xf0ac5a, 0xffdca0];
const VOLT = [0x2f7cff, 0x5cc4ff, 0xa9f0ff, 0xffffff];

function* stormSculpt() {
  const R = new Rig(-62, 0, -50, 62, 160, 50, 1);
  /** Thunderhead: billows, pale where they face the sky, nearly black beneath. */
  const cloud = (c, r, lvl = 2.2, seed = 1) => (x, y, z) => {
    const up = (y - c[1]) / r[1];
    return patch(CLOUD, lvl + up * 1.5 + ((z - c[2]) / r[2]) * 0.4 , x, y, z, seed, 0.8, 5);
  };
  const puff = (c, r, lvl, seed) => R.ell(c, r, cloud(c, r, lvl, seed));
  const iron = (x, y, z) => patch(IRON, 2 + (y % 5 === 0 ? 1.2 : 0), x, y, z, 5, 0.9, 3);
  const copper = (x, y, z) => patch(COPPER, 2.1, x, y, z, 6, 1.4, 2);

  // The tail: five whorls of cloud, each turning on its own.
  for (const [n, [cy, r, h]] of [[6, 5, 4], [14, 9, 5.5], [25, 13.5, 7], [38, 18, 8], [51, 21, 8]].entries()) {
    yield;
    R.own(`whorl${n}`);
    for (let y = Math.floor(cy - h); y <= cy + h; y++)
      for (let z = -30; z < 30; z++)
        for (let x = -30; x < 30; x++) {
          const d = Math.hypot(x + 0.5, z + 0.5);
          const a = Math.atan2(z + 0.5, x + 0.5);
          const v = (y + 0.5 - cy) / h;
          const arms = Math.sin(a * 3 + d * 0.32 + v * 2.2 + n);
          const rim = r * (1 + arms * 0.2) * Math.sqrt(Math.max(0, 1 - v * v * 0.9));
          if (d > rim || d < r * 0.28) continue;
          const lit = 2.1 + v * 1.6 + arms * 1.1 - (d / rim < 0.7 ? 1 : 0);
          R.setG(x, y, z, patch(CLOUD, lit, x, y, z, 11 + n, 0.5, 4));
        }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + n;
      puff([Math.cos(a) * r * 0.88, cy + (hash3(i, n, 4) - 0.5) * h, Math.sin(a) * r * 0.88], [r * 0.3 + 1, h * 0.55, r * 0.3 + 1], 2.8, i + n);
    }
  }

  // Torso: a giant's chest made of weather.
  yield;
  R.own('torso');
  puff([0, 60, 0], [15, 9, 11], 1.7, 1);
  puff([0, 70, 0], [17, 11, 11], 2.1, 2);
  puff([0, 81, -1], [25, 13, 14], 2.3, 3);
  for (const s of [-1, 1]) {
    puff([s * 9.5, 83, 9], [11, 8, 7], 3, 4 + s);
    puff([s * 15, 73, 4], [6, 9, 8], 2.2, 7 + s);
    puff([s * 12, 93, -3], [11, 7, 8], 2.7, 9 + s);
    for (let j = 0; j < 3; j++) puff([s * 4.6, 73 - j * 6, 9.5 - j * 0.6], [4.6, 3.3, 3], 2.7, 12 + j);
  }
  puff([0, 86, -11], [19, 13, 9], 1.8, 15);
  for (const [x, y, z, r] of [[-14, 96, -13, 8], [13, 97, -14, 8], [0, 100, -15, 9], [-7, 86, -20, 7], [9, 84, -19, 7]]) puff([x, y, z], [r, r * 0.8, r], 2.8, x + y);
  // Harness: iron straps to a copper ring, the storm's eye in it.
  yield* eachBit(R, (x, y, z) => {
    if (!R.exposed(x, y, z) || y > 98 || y < 60) return;
    const strap = Math.abs(Math.abs(x + 0.5) - (y - 76) * 0.95 - 2);
    if (strap < 2.6 && y > 77) R.tintG(x, y, z, strap > 1.7 ? IRON[3] : iron(x, y, z));
    if (Math.abs(y - 63 - Math.abs(x) * 0.08) < 3.2) R.tintG(x, y, z, Math.abs(y - 63) < 1 ? copper(x, y, z) : iron(x, y, z));
  });
  for (let y = 66; y < 88; y++)
    for (let x = -11; x < 11; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5 - 77);
      for (let z = 12; z < 20; z++) {
        if (d < 5.6 && z < 18) R.setG(x, y, z, ramp(VOLT, 3.4 - d * 0.5), true);
        else if (d >= 5.6 && d < 9.6) R.setG(x, y, z, d < 6.6 || d > 8.7 ? COPPER[3] : Math.round(Math.atan2(y - 77, x) * 4) % 2 ? COPPER[1] : COPPER[2]);
      }
    }

  // Arms.
  for (const s of [-1, 1]) {
    const S = s > 0 ? 'L' : 'R';
    yield;
    R.own(`arm${S}`);
    puff([s * 27, 89, 0], [12, 11, 12], 2.9, 20 + s);
    puff([s * 33, 78, 1], [9, 11, 9], 2.2, 22 + s);
    puff([s * 35, 77, 6], [6, 8, 5], 3, 24 + s);
    for (const [x, y, z] of [[34, 97, -4], [26, 99, -6], [37, 91, -8]]) puff([s * x, y, z], [6, 5, 6], 3.4, x);
    yield;
    R.own(`fore${S}`);
    puff([s * 37, 66, 3], [8, 8, 8], 2.2, 26 + s);
    R.cap([s * 37.5, 66, 4], [s * 39, 48, 9], 9, 7, iron);
    const from = [s * 37.5, 66, 4];
    const axis = sub([s * 39, 48, 9], from);
    yield* eachBit(R, (x, y, z, v) => {
      if (!IRON.includes(v & 0xffffff) || (x > 0) !== (s > 0)) return;
      const q = sub([x + 0.5, y + 0.5, z + 0.5], from);
      const h = dot(q, axis) / dot(axis, axis);
      if (Math.min(Math.abs(h + 0.12), Math.abs(h - 0.46), Math.abs(h - 1.05)) < 0.09) R.tintG(x, y, z, copper(x, y, z));
      else if (Math.abs(h - 0.17) < 0.045 || Math.abs(h - 0.74) < 0.045) R.tintG(x, y, z, VOLT[1], true);
    });
    yield;
    R.own(`hand${S}`);
    puff([s * 39.5, 42, 10], [7, 7, 7], 2.6, 30 + s);
    for (let i = 0; i < 4; i++) {
      const fx = s * 39.5 + (i - 1.5) * 4.2;
      R.cap([fx, 39, 13], [fx * 1.01, 32, 17], 2.3, 2, cloud([fx, 36, 15], [3, 6, 4], 3, i));
      R.cap([fx * 1.01, 32, 17], [fx, 26.5, 16.5], 2, 1.2, (x, y, z, t) => ramp(VOLT, 0.6 + t * 2.4), [1, 1, 1], true);
    }
    R.cap([s * 33, 41, 14], [s * 31, 35, 19], 2.6, 1.6, cloud([s * 33, 38, 16], [3, 5, 4], 3, 9));
  }

  // Head: a stern face of cloud, a beard of rain, horns of standing lightning.
  yield;
  R.own('head');
  puff([0, 107, 3], [9.5, 11, 10], 2.5, 40);
  puff([0, 111, 9.5], [9.5, 2.6, 4], 3.6, 41);
  puff([0, 104, 13], [2.4, 4, 2.6], 3.3, 42);
  for (const s of [-1, 1]) puff([s * 6.5, 103, 9], [3.4, 4, 3.6], 3, 43 + s);
  for (let i = -3; i <= 3; i++) R.cap([i * 2.3, 99, 11 - Math.abs(i)], [i * 1.6, 87 + Math.abs(i) * 2.4, 14 - Math.abs(i) * 0.6], 2.7, 1.1, cloud([0, 93, 12], [8, 8, 4], 3.4, 45 + i));
  for (const [x, y, z, r] of [[0, 117, -2, 7], [-6, 115, -6, 6], [6, 115, -6, 6], [0, 114, -12, 7], [0, 108, -17, 6], [-3, 101, -20, 5]]) puff([x, y, z], [r, r * 0.8, r], 3.2, y);
  for (const s of [-1, 1]) {
    const pts = [[s * 8, 112, 5], [s * 16, 117, 4], [s * 14, 121, 3], [s * 23, 125, 1], [s * 21, 130, -1]];
    for (let i = 1; i < pts.length; i++) R.cap(pts[i - 1], pts[i], 2.7 - i * 0.42, 2.3 - i * 0.42, (x, y, z, t, u) => ramp(VOLT, 3.4 - u * 1.6), [1, 1, 1], true);
    for (let i = 0; i < 4; i++) {
      const x = s > 0 ? 2 + i : -3 - i;
      for (const y of [107, 108]) for (let z = 20; z > 4; z--) if (R.has(x, y + (i > 2 ? 1 : 0), z)) {
        R.setG(x, y + (i > 2 ? 1 : 0), z, VOLT[3], true);
        break;
      }
    }
  }

  // Two rings of iron plates that turn about it, a rune burning in each. Carved clear of the body, above its head.
  for (const [id, rad, n, cy] of [['ringA', 37, 12, 140], ['ringB', 47, 14, 152]]) {
    yield;
    R.own(id);
    for (let y = cy - 4; y <= cy + 3; y++)
      for (let z = -49; z < 49; z++)
        for (let x = -60; x < 60; x++) {
          const d = Math.hypot(x + 0.5, z + 0.5);
          if (d < rad - 1.6 || d > rad + 1.4) continue;
          const a = (Math.atan2(z + 0.5, x + 0.5) / TAU + 1) * n;
          const f = (a % 1) - 0.5;
          const v = y + 0.5 - cy;
          const half = 0.36 - Math.abs(v) * 0.022;
                    if (Math.abs(f) > half) continue;
          const g = Math.floor(a) % 4;
          const u = Math.round(f * rad * TAU / n);
          const rune = Math.abs(u) <= 3 && Math.abs(v) < 2.6 && [u === Math.round(v), Math.abs(u) === 2 || v === 0.5, Math.abs(u) + Math.abs(v) < 2.2, u === 0 || Math.abs(u) === Math.round(Math.abs(v))][g];
          if (rune && d > rad - 0.6) R.setG(x, y, z, VOLT[2], true);
          else R.setG(x, y, z, Math.abs(v) > 3 || Math.abs(f) > half - 0.05 ? COPPER[2] : iron(x, y, z));
        }
  }

  // Lightning walks the skin.
  let seed = 1;
  const roll = () => hash3(seed++, 7, 3);
  for (let n = 0; n < 34; n++) {
    let p = [(roll() - 0.5) * 70, 56 + roll() * 50, (roll() - 0.35) * 24];
    const dir = [(roll() - 0.5) * 1.2, roll() < 0.5 ? 1 : -1, 0];
    for (let i = 0; i < 16; i++) {
      p = add(p, [dir[0] * 1.2 + (roll() - 0.5) * 3, dir[1] * 1.5, 0]);
      for (const z0 of [30, -30]) {
        const step = z0 > 0 ? -1 : 1;
        if (z0 < 0 && n % 3) continue;
        for (let z = z0; z !== 0; z += step) {
          const x = Math.round(p[0]);
          const y = Math.round(p[1]);
          if (!R.has(x, y, z)) continue;
          const c = R.data[R.idx(x, y, z)];
          if (CLOUD.includes(c & 0xffffff)) {
            R.tintG(x, y, z, VOLT[2], true);
            if (R.has(x, y + 1, z) && CLOUD.includes(R.color(x, y + 1, z))) R.tintG(x, y + 1, z, i % 3 ? VOLT[1] : VOLT[0], true);
          }
          break;
        }
      }
    }
  }
  return R;
}

const STORM_SPEC = [
  { id: 'torso', pivot: [0, 58, 0] },
  { id: 'head', parent: 'torso', pivot: [0, 97, 2] },
  ...[['L', 1], ['R', -1]].flatMap(([S, s]) => [
    { id: `arm${S}`, parent: 'torso', pivot: [s * 25, 89, 0] },
    { id: `fore${S}`, parent: `arm${S}`, pivot: [s * 36, 69, 2] },
    { id: `hand${S}`, parent: `fore${S}`, pivot: [s * 39, 47, 9] },
  ]),
  ...[6, 14, 25, 38, 51].map((y, i) => ({ id: `whorl${i}`, pivot: [0, y, 0] })),
  { id: 'ringA', pivot: [0, 140, 0] },
  { id: 'ringB', pivot: [0, 152, 0] },
];

/* ================================================================== */
/* Materials                                                           */
/* ================================================================== */

const LOOKS = {
  magma: { rim: 0xff5a1a, rimAmt: 0.55, edge: 0xffb040, mode: 0 },
  frost: { rim: 0x9fe6ff, rimAmt: 0.75, edge: 0xe8fbff, mode: 1 },
  storm: { rim: 0x6fb8ff, rimAmt: 0.6, edge: 0xc8f6ff, mode: 2 },
};

/** Taking shape and coming apart: voxel by voxel, the edge burning. uShow runs 0 (nothing) to 1 (whole). */
const SHOW_PARS = `
uniform float uShow; uniform vec3 uRoot; uniform vec3 uEdge; varying vec3 vWorldAt;
float showHash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float showGap(){
  vec3 q = vWorldAt - uRoot;
  return uShow * 1.55 - (q.y / 2.6 + showHash(floor(q * 27.0)) * 0.3);
}`;

function solidMaterial(kind, uni) {
  const look = LOOKS[kind];
  const m = toonMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni, { uRim: { value: new THREE.Color(look.rim) }, uRimAmt: { value: look.rimAmt } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorldAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvWorldAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uRim; uniform float uRimAmt; uniform float uHeat;${SHOW_PARS}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat gap = showGap(); if (gap < 0.0) discard;')
      .replace('#include <opaque_fragment>', `float rim = pow(clamp(1.0 - dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6);
outgoingLight += uRim * rim * uRimAmt * (0.6 + uHeat * 0.9);
outgoingLight = mix(uEdge * 1.6, outgoingLight, smoothstep(0.0, 0.09, gap));
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'elemental-solid';
  return m;
}

function glowMaterial(kind, uni) {
  return new THREE.ShaderMaterial({
    defines: { MODE: LOOKS[kind].mode },
    uniforms: { ...uni },
    vertexShader: `attribute vec3 color; varying vec3 vCol; varying vec3 vAt; varying vec3 vWorldAt;
      void main(){ vCol = color; vAt = position; vWorldAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform float uHeat; varying vec3 vCol; varying vec3 vAt;${SHOW_PARS}
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n3(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        float gap = showGap(); if (gap < 0.0) discard;
        vec3 q = floor(vAt / ${SIZE.toFixed(4)} + 0.001);
        vec3 c = vCol;
        #if MODE == 0
          // Lava: slow blobs of heat creep down the seams, and the whole of it breathes.
          float f = n3(q * 0.16 + vec3(0.0, uTime * 0.9, uTime * 0.35)) * 0.65 + n3(q * 0.42 - vec3(uTime * 0.6)) * 0.35;
          float beat = 0.5 + 0.5 * sin(uTime * 2.6);
          c = mix(c * vec3(0.62, 0.34, 0.26), c * 1.25 + vec3(0.22, 0.12, 0.01), smoothstep(0.28, 0.72, f + beat * 0.08 + uHeat * 0.25));
          c += vec3(0.5, 0.22, 0.03) * uHeat;
        #elif MODE == 1
          // Light turning over inside ice.
          float s = fract(q.y * 0.012 + q.x * 0.006 - uTime * 0.22);
          c *= 0.82 + 0.2 * n3(q * 0.1 + uTime * 0.4) + uHeat * 0.35;
          c += vec3(0.35, 0.5, 0.55) * pow(max(1.0 - abs(s * 2.0 - 1.0), 0.0), 10.0);
        #else
          // Lightning: jumps from one strand to the next, never still.
          float tick = floor(uTime * 14.0);
          float on = n3(vec3(floor(q.xy * 0.12), tick * 0.37));
          c *= 0.6 + 0.85 * smoothstep(0.3, 0.75, on) + uHeat * 0.6;
          c += vec3(0.5, 0.6, 0.7) * step(0.82, h3(vec3(floor(q.yz * 0.08), tick)));
        #endif
        c = mix(uEdge * 1.8, c, smoothstep(0.0, 0.09, gap));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Living flame: ragged pixel tongues on crossed cards, white at the root and red at the tips. */
function flameMaterial(uni) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...uni, uSeed: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vO; void main(){ vUv = uv; vO = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uShow; uniform float uHeat; varying vec2 vUv;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 p = (floor(vUv * vec2(18.0, 26.0)) + 0.5) / vec2(18.0, 26.0);
        float n = n2(vec2(p.x * 4.0, p.y * 3.0 - uTime * 3.4)) * 0.6 + n2(vec2(p.x * 9.0, p.y * 6.0 - uTime * 5.2)) * 0.4;
        float side = 1.0 - abs(p.x * 2.0 - 1.0);
        float v = side * 1.25 - p.y * (1.15 - uHeat * 0.25) + (n - 0.5) * 1.05 * (0.35 + p.y);
        if (v < 0.12 + p.y * 0.16) discard;
        vec3 c = v > 0.78 ? vec3(1.0, 0.92, 0.62) : v > 0.5 ? vec3(1.0, 0.62, 0.16) : v > 0.28 ? vec3(0.95, 0.27, 0.04) : vec3(0.5, 0.06, 0.02);
        gl_FragColor = vec4(c * smoothstep(0.55, 1.0, uShow), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** The funnel under the storm: two skins of torn cloud spinning about its tail. */
function funnelMaterial(uni, spin, dark) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...uni },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uShow; uniform float uHeat; varying vec2 vUv;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p, float w){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); float x0 = mod(i.x, w); float x1 = mod(i.x + 1.0, w);
        return mix(mix(h2(vec2(x0, i.y)), h2(vec2(x1, i.y)), f.x), mix(h2(vec2(x0, i.y + 1.0)), h2(vec2(x1, i.y + 1.0)), f.x), f.y); }
      void main(){
        vec2 p = floor(vUv * vec2(72.0, 34.0)) / vec2(72.0, 34.0);
        float x = p.x + p.y * 0.55 - uTime * ${spin.toFixed(2)};
        float n = n2(vec2(fract(x) * 6.0, p.y * 7.0), 6.0) * 0.6 + n2(vec2(fract(x * 1.0) * 14.0, p.y * 15.0 + 3.0), 14.0) * 0.4;
        float a = smoothstep(0.46, 0.7, n) * smoothstep(0.0, 0.12, p.y) * (1.0 - smoothstep(0.8, 1.0, p.y));
        if (a < 0.08) discard;
        vec3 c = mix(vec3(${dark}), vec3(0.42, 0.58, 0.82), n * n);
        c += vec3(0.5, 0.8, 1.0) * step(0.93, h2(vec2(floor(p.x * 9.0), floor(uTime * 11.0)))) * (0.5 + uHeat);
        gl_FragColor = vec4(c, a * 0.62 * smoothstep(0.5, 1.0, uShow));
        #include <colorspace_fragment>
      }`,
  });
}

/* ================================================================== */
/* Build                                                               */
/* ================================================================== */

const DEFS = {
  magma: { sculpt: magmaSculpt, spec: MAGMA_SPEC },
  frost: { sculpt: frostSculpt, spec: FROST_SPEC },
  storm: { sculpt: stormSculpt, spec: STORM_SPEC },
};
const kinds = {};
const jobs = {};

/** The making of a kind, a part at a time: carved, then meshed. */
function* making(name) {
  const def = DEFS[name];
  if (!def) throw new Error(`unknown elemental: ${name}`);
  const rig = yield* def.sculpt();
  const opts = { greedy: true, solidGlow: true, ao: 0.85, innerDepth: 3, inner: name === 'magma' ? 0x5a1a08 : name === 'frost' ? 0x123a66 : 0x10162a };
  const kind = { spec: def.spec, geos: {}, size: SIZE, tris: 0 };
  for (const part of def.spec) {
    yield;
    const one = makeKind(rig, [part], SIZE, opts);
    Object.assign(kind.geos, one.geos);
    kind.tris += one.tris;
  }
  kinds[name] = kind;
  delete jobs[name];
}

/**
 * Gets a kind ready a little at a time: call it each frame, and it works for about `ms` and says whether it is done.
 * Making one all at once would hold a frame for half a second, on every screen that sees the first of its kind.
 */
export function sliceElemental(name, ms = 4) {
  if (kinds[name]) return true;
  const job = (jobs[name] ||= making(name));
  const until = performance.now() + ms;
  do if (job.next().done) return true;
  while (performance.now() < until);
  return false;
}

function kindOf(name) {
  while (!kinds[name]) sliceElemental(name, 1e9);
  return kinds[name];
}

export const hasElemental = (name) => !!kinds[name];

/** A kind carved whole, as plain arrays that can cross from a worker (src/world/elementalWorker.js). */
export function carveElemental(name) {
  const { geos, tris } = kindOf(name);
  const list = [];
  for (const [part, geo] of Object.entries(geos)) {
    for (const look of ['solid', 'glow']) {
      const g = geo?.[look];
      if (!g) continue;
      g.computeBoundingSphere();
      const { center, radius } = g.boundingSphere;
      list.push({
        part, look, index: g.index.array, sphere: [center.x, center.y, center.z, radius],
        attributes: Object.entries(g.attributes).map(([id, a]) => ({ id, array: a.array, size: a.itemSize, normalized: a.normalized })),
      });
    }
  }
  return { tris, list };
}

/** What carveElemental gave, put together again. */
export function takeElemental(name, { tris, list }) {
  if (kinds[name]) return;
  const { spec } = DEFS[name];
  const geos = Object.fromEntries(spec.map((part) => [part.id, null]));
  for (const { part, look, index, sphere, attributes } of list) {
    const g = new THREE.BufferGeometry();
    for (const a of attributes) g.setAttribute(a.id, new THREE.BufferAttribute(a.array, a.size, a.normalized));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...sphere), sphere[3]);
    (geos[part] ||= {})[look] = g;
  }
  delete jobs[name];
  kinds[name] = { spec, geos, size: SIZE, tris };
}

let chip = null;
/**
 * The joints of a kind with one chip of rock and one of light on each, for the rehearsal (src/engine/rehearsal.js): it
 * moves and is drawn just as the carved one, and is there at once.
 */
function roughKind(name) {
  if (!chip) {
    chip = new THREE.BufferGeometry();
    for (const [at, list] of Object.entries({ position: [0, 0, 0, 0.1, 0, 0, 0, 0.1, 0], normal: [0, 0, 1, 0, 0, 1, 0, 0, 1], color: [1, 1, 1, 1, 1, 1, 1, 1, 1] })) chip.setAttribute(at, new THREE.Float32BufferAttribute(list, 3));
    chip.setIndex([0, 1, 2]);
  }
  const { spec } = DEFS[name];
  return { spec, geos: Object.fromEntries(spec.map((part) => [part.id, { solid: chip, glow: chip }])), size: SIZE, tris: 0 };
}

let cardGeo = null;
/** Crossed flame cards standing on y = 0. */
function flameCards() {
  if (cardGeo) return cardGeo;
  const p = [];
  const u = [];
  const idx = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    const c = Math.cos(a) / 2;
    const s = Math.sin(a) / 2;
    p.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s);
    u.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  cardGeo = new THREE.BufferGeometry();
  cardGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  cardGeo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  cardGeo.setIndex(idx);
  return cardGeo;
}
const funnelGeos = {};
const funnelGeo = (r1, r0, h) => (funnelGeos[`${r1}:${r0}`] ||= new THREE.CylinderGeometry(r1, r0, h, 28, 1, true));

/**
 * Builds an elemental: { root, parts, kind, tris, rest, uniforms, dispose }. root stands on y = 0 facing +z. Its
 * geometry is shared by every elemental of the kind; its materials are its own (dispose them when it goes). `opts.rough`
 * gives one of the same materials without the carving.
 */
export function buildElementalModel(kind, opts = {}) {
  const k = opts.rough ? roughKind(kind) : kindOf(kind);
  const uniforms = { uTime: { value: 0 }, uShow: { value: 1 }, uHeat: { value: 0 }, uRoot: { value: new THREE.Vector3() }, uEdge: { value: new THREE.Color(LOOKS[kind].edge) } };
  const mats = [solidMaterial(kind, uniforms), glowMaterial(kind, uniforms)];
  const { root, groups: parts } = instantiate(k, mats[0], mats[1]);
  root.name = `elemental-${kind}`;
  if (opts.scale) root.scale.setScalar(opts.scale);
  const flames = [];
  const at = (part, x, y, z) => {
    const pv = k.spec.find((s) => s.id === part).pivot;
    return new THREE.Vector3((x - pv[0]) * SIZE, (y - pv[1]) * SIZE, (z - pv[2]) * SIZE);
  };
  const extra = (part, geo, mat, pos) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.sharedGeo = true;
    mesh.position.copy(pos);
    mesh.renderOrder = 5;
    (part ? parts[part] : root).add(mesh);
    return mesh;
  };
  if (kind === 'magma') {
    const fire = flameMaterial(uniforms);
    mats.push(fire);
    for (const [part, x, y, z, w, h] of [['torso', -13, 92, -15, 0.26, 0.5], ['torso', 12, 98, -17, 0.3, 0.6], ['torso', 0, 86, -21, 0.24, 0.42], ['torso', 0, 55, 14, 0.3, 0.46], ['head', 0, 98, 8, 0.24, 0.3], ['armL', 32, 84, 0, 0.26, 0.28], ['armR', -32, 84, 0, 0.26, 0.28], ['fistL', 40, 24, 12, 0.36, 0.42], ['fistR', -40, 24, 12, 0.36, 0.42]]) {
      const m = extra(part, flameCards(), fire, at(part, x, y, z));
      m.scale.set(w, h, w);
      flames.push({ mesh: m, w, h, fist: part.startsWith('fist'), seed: x * 0.7 + y });
    }
  } else if (kind === 'storm') {
    const a = funnelMaterial(uniforms, 0.7, '0.06, 0.08, 0.16');
    const b = funnelMaterial(uniforms, 1.15, '0.10, 0.14, 0.26');
    mats.push(a, b);
    extra(null, funnelGeo(0.6, 0.12, 1.15), a, new THREE.Vector3(0, 0.6, 0));
    extra(null, funnelGeo(0.44, 0.07, 1.05), b, new THREE.Vector3(0, 0.55, 0));
  }
  const rest = {};
  for (const [id, g] of Object.entries(parts)) rest[id] = g.position.clone();
  return { root, parts, kind, tris: k.tris, rest, uniforms, flames, dispose: () => mats.forEach((m) => m.dispose()) };
}

/* ================================================================== */
/* Poses                                                               */
/* ================================================================== */

const ease = (t) => t * t * (3 - 2 * t);
/** A value along [[time, value], ...], eased between keys and held at the ends. */
function key(t, list) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    const [t1, v1] = list[i];
    if (t < t1) {
      const [t0, v0] = list[i - 1];
      return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0));
    }
  }
  return list[list.length - 1][1];
}

/** How long an elemental takes to form when called and to come apart when it leaves (s). */
export const FORM_S = 1.25;
export const LEAVE_S = 0.9;

/**
 * Poses an elemental at world time t. s: { speed (0 still .. 1 run), stride (radians), act (-1 none, 0 its basic attack,
 * 1 to 3 its skills), at (seconds into it), side (which fist), age (since it was called), left (before it leaves),
 * heat (0..1, its buff) }. Everything is worked out from these, so every screen that is told them draws the same body.
 */
export function poseElemental(model, t, s = {}) {
  const { speed = 0, stride = 0, act = -1, at = 0, side = 1, age = 99, left = 99, heat = 0 } = s;
  const u = model.uniforms;
  u.uTime.value = t % 1000;
  u.uShow.value = Math.min(clamp(age / FORM_S, 0, 1), clamp(left / LEAVE_S, 0, 1));
  const go = clamp(speed, 0, 1);
  const pose = { magma: poseMagma, frost: poseFrost, storm: poseStorm }[model.kind];
  const glow = pose(model.parts, model.rest, t, { go, stride, act, at, side, age, left, heat, model }) || 0;
  u.uHeat.value = clamp(heat * (0.75 + 0.25 * Math.sin(t * 9)) + glow, 0, 1.4);
  model.root.updateWorldMatrix(true, false);
  u.uRoot.value.setFromMatrixPosition(model.root.matrixWorld);
}

const set = (g, x, y = 0, z = 0) => g.rotation.set(x, y, z);

function poseMagma(p, r, t, s) {
  const { go, stride, act, at, side, age, model } = s;
  const still = 1 - go;
  const br = Math.sin(t * 1.7);
  // Resting: knuckles low, the whole mass heaving. Walking: a rolling, stamping gait.
  const sw = Math.sin(stride);
  let y = Math.abs(Math.cos(stride)) * 1.6 * go + br * 0.5 * still;
  let lean = 0.1 + go * 0.16;
  let yaw = sw * 0.16 * go;
  let roll = sw * 0.07 * go;
  let head = -lean * 0.8 + Math.sin(t * 0.6) * 0.05 * still;
  let look = Math.sin(t * 0.43) * 0.3 * still;
  let jaw = 0.08 + Math.max(0, br) * 0.06;
  const arm = { L: [-0.12 + sw * 0.55 * go + br * 0.03, 0.1, -0.28 - go * 0.05], R: [-0.12 - sw * 0.55 * go + br * 0.03, -0.1, -0.28 - go * 0.05] };
  const elbow = { L: -0.35 - go * 0.25, R: -0.35 - go * 0.25 };
  const leg = { L: -sw * 0.75 * go, R: sw * 0.75 * go };
  const knee = { L: Math.max(0, Math.cos(stride)) * 0.75 * go, R: Math.max(0, -Math.cos(stride)) * 0.75 * go };
  let crouch = 0;
  let glow = 0;
  if (act === 0) {
    // Molten Fist: the whole back winds up behind one arm and unloads.
    const A = side > 0 ? 'L' : 'R';
    const B = side > 0 ? 'R' : 'L';
    const k = (list) => key(at, list);
    yaw += side * k([[0, 0], [0.22, -0.75], [0.36, 0.72], [0.5, 0.62], [0.8, 0]]) * -1;
    lean += k([[0, 0], [0.22, -0.12], [0.36, 0.34], [0.52, 0.28], [0.8, 0]]);
    arm[A][0] = k([[0, arm[A][0]], [0.22, 0.75], [0.36, -1.62], [0.52, -1.45], [0.8, arm[A][0]]]);
    elbow[A] = k([[0, elbow[A]], [0.22, -1.7], [0.36, -0.06], [0.52, -0.2], [0.8, elbow[A]]]);
    arm[B][0] = k([[0, arm[B][0]], [0.22, -0.7], [0.36, 0.35], [0.8, arm[B][0]]]);
    leg[A] += k([[0, 0], [0.22, 0.2], [0.36, -0.42], [0.55, -0.36], [0.8, 0]]);
    leg[B] += k([[0, 0], [0.36, 0.34], [0.55, 0.3], [0.8, 0]]);
    jaw = k([[0, 0.1], [0.3, 0.5], [0.5, 0.3], [0.8, 0.1]]);
    glow = k([[0, 0], [0.3, 0.5], [0.45, 0.4], [0.8, 0]]);
  } else if (act === 1) {
    // Volcanic Slam: sinks, leaps with both fists over its head, brings them down.
    const k = (list) => key(at, list);
    crouch = k([[0, 0], [0.24, 9], [0.32, -2], [0.62, 0], [0.76, 11], [1.0, 9], [1.25, 0]]);
    lean = k([[0, lean], [0.24, 0.5], [0.4, -0.38], [0.64, -0.3], [0.76, 0.78], [1.0, 0.7], [1.25, lean]]);
    for (const [S, q] of [['L', 1], ['R', -1]]) {
      arm[S] = [k([[0, arm[S][0]], [0.24, 0.6], [0.42, -2.85], [0.64, -2.95], [0.76, -1.2], [1.0, -1.15], [1.25, arm[S][0]]]), q * 0.1, k([[0, -0.28], [0.42, -0.05], [0.76, -0.1], [1.25, -0.28]])];
      elbow[S] = k([[0, elbow[S]], [0.24, -0.9], [0.42, -0.6], [0.64, -0.75], [0.76, -0.05], [1.25, elbow[S]]]);
      leg[S] = k([[0, leg[S]], [0.24, -0.75], [0.4, 0.35], [0.62, -0.5], [0.76, -0.8], [1.0, -0.7], [1.25, leg[S]]]);
      knee[S] = k([[0, knee[S]], [0.24, 1.2], [0.4, 0.5], [0.62, 0.9], [0.76, 1.25], [1.0, 1.1], [1.25, knee[S]]]);
    }
    head = k([[0, head], [0.4, 0.2], [0.76, -0.6], [1.25, head]]);
    jaw = k([[0, 0.1], [0.34, 0.75], [0.8, 0.6], [1.25, 0.1]]);
    glow = k([[0, 0], [0.6, 0.6], [0.76, 1], [1.25, 0]]);
  } else if (act === 2) {
    // Magma Bomb: one hand goes into the ground, comes up with a boulder and throws it overarm.
    const k = (list) => key(at, list);
    lean = k([[0, lean], [0.28, 0.85], [0.5, -0.3], [0.68, 0.5], [0.95, 0.4], [1.3, lean]]);
    yaw += k([[0, 0], [0.28, 0.3], [0.5, 0.75], [0.68, -0.55], [0.95, -0.45], [1.3, 0]]) * -1;
    crouch = k([[0, 0], [0.28, 9], [0.5, 1], [0.68, 3], [1.3, 0]]);
    arm.R = [k([[0, arm.R[0]], [0.28, -0.7], [0.5, -3.0], [0.6, -2.7], [0.7, -1.15], [0.95, -0.7], [1.3, arm.R[0]]]), -0.1, -0.12];
    elbow.R = k([[0, elbow.R], [0.28, -0.1], [0.5, -1.0], [0.68, -0.05], [1.3, elbow.R]]);
    arm.L[0] = k([[0, arm.L[0]], [0.28, 0.5], [0.5, -1.4], [0.68, 0.5], [1.3, arm.L[0]]]);
    leg.L = k([[0, leg.L], [0.28, -0.7], [0.68, -0.5], [1.3, leg.L]]);
    leg.R = k([[0, leg.R], [0.28, 0.2], [0.68, 0.45], [1.3, leg.R]]);
    knee.L = k([[0, knee.L], [0.28, 1.1], [0.68, 0.6], [1.3, knee.L]]);
    knee.R = k([[0, knee.R], [0.28, 0.8], [0.68, 0.25], [1.3, knee.R]]);
    jaw = k([[0, 0.1], [0.6, 0.6], [1.3, 0.1]]);
    glow = k([[0, 0], [0.45, 0.7], [0.9, 0.2], [1.3, 0]]);
  } else if (act === 3) {
    // Living Furnace: beats its chest open and roars.
    const k = (list) => key(at, list);
    const pound = Math.sin(at * 24) * k([[0, 0], [0.12, 1], [0.34, 1], [0.42, 0]]);
    lean = k([[0, lean], [0.3, 0.3], [0.46, -0.42], [0.85, -0.38], [1.1, lean]]);
    for (const [S, q] of [['L', 1], ['R', -1]]) {
      arm[S] = [k([[0, arm[S][0]], [0.14, -0.95], [0.34, -0.95], [0.48, -0.5], [0.85, -0.45], [1.1, arm[S][0]]]) + pound * q * 0.3, q * k([[0, 0.1], [0.14, -0.6], [0.34, -0.6], [0.48, 0.2], [1.1, 0.1]]), k([[0, -0.28], [0.34, 0], [0.48, -1.15], [0.85, -1.1], [1.1, -0.28]])];
      elbow[S] = k([[0, elbow[S]], [0.14, -1.9], [0.34, -1.9], [0.48, -0.75], [0.85, -0.8], [1.1, elbow[S]]]);
      leg[S] = k([[0, leg[S]], [0.46, q * -0.12], [1.1, leg[S]]]);
    }
    head = k([[0, head], [0.34, 0.2], [0.48, -0.55], [0.85, -0.5], [1.1, head]]);
    jaw = k([[0, 0.1], [0.42, 0.2], [0.5, 0.85], [0.85, 0.8], [1.1, 0.1]]);
    glow = k([[0, 0], [0.42, 0.6], [0.5, 1.2], [1.1, 0.7]]);
  }
  if (age < FORM_S + 0.3) {
    // It climbs out of its own pool, fists first.
    const k = key(age, [[0, 1], [0.7, 0.35], [FORM_S, 0]]);
    y -= k * 60;
    lean += k * 0.5;
    for (const S of ['L', 'R']) {
      arm[S][0] = arm[S][0] * (1 - k) - 2.7 * k;
      elbow[S] = elbow[S] * (1 - k) - 0.5 * k;
    }
    jaw = Math.max(jaw, key(age, [[0.7, 0], [1, 0.7], [1.5, 0.1]]));
    glow = Math.max(glow, key(age, [[0, 1], [1.5, 0]]));
  }
  // In the seams between bodies: slabs ride a little on the fire when it breathes.
  p.hips.position.y = r.hips.y + (y - crouch) * SIZE;
  set(p.hips, lean * 0.25, yaw * 0.35, roll);
  set(p.torso, lean * 0.75, yaw * 0.65, -roll * 0.6);
  p.torso.scale.setScalar(1 + br * 0.012);
  set(p.head, head, look, 0);
  p.jaw.rotation.x = jaw;
  for (const [S, q] of [['L', 1], ['R', -1]]) {
    // Arms hang wide of the body: z opens them outward on their own side.
    set(p[`arm${S}`], arm[S][0], arm[S][1], -q * arm[S][2] - q * 0.02);
    p[`fore${S}`].rotation.x = elbow[S];
    p[`fist${S}`].rotation.x = -0.15 + elbow[S] * 0.1;
    // Feet stay under it however deep it sinks.
    const sink = crouch > 0 && act !== 1 && act !== 2 ? crouch * 0.06 : 0;
    p[`leg${S}`].rotation.set(leg[S] - lean * 0.25 - sink, 0, q * -0.02);
    p[`shin${S}`].rotation.x = knee[S] + sink * 1.9;
  }
  const hot = clamp(s.heat + glow, 0, 1.3);
  for (const f of model.flames) {
    const lick = 1 + Math.sin(t * 7 + f.seed) * 0.12 + Math.sin(t * 12.7 + f.seed * 2) * 0.08;
    const big = (f.fist ? 0.25 + hot * 1.1 : 0.85 + hot * 0.75) * lick;
    f.mesh.scale.set(f.w * (0.8 + big * 0.35), f.h * big, f.w * (0.8 + big * 0.35));
    f.mesh.visible = big > 0.3;
    // The body bends; fire always climbs straight up.
    f.mesh.parent.updateWorldMatrix(true, false);
    f.mesh.quaternion.setFromRotationMatrix(M4.extractRotation(f.mesh.parent.matrixWorld)).invert();
  }
  return glow;
}
const M4 = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const X_AXIS = new THREE.Vector3(1, 0, 0);

function poseFrost(p, r, t, s) {
  const { go, stride, act, at, age, left } = s;
  void stride;
  const still = 1 - go;
  let y = Math.sin(t * 1.5) * 1.8 + 2.5;
  let lean = go * 0.3;
  let yaw = 0;
  let head = -lean * 0.7 + Math.sin(t * 0.7) * 0.03;
  let look = Math.sin(t * 0.37) * 0.28 * still;
  const armL = [-0.32 + Math.sin(t * 1.3) * 0.06 + go * 0.5, 0, 0.16];
  const armR = [-0.42 + Math.sin(t * 1.3 + 1) * 0.04, 0, -0.14];
  let elbowL = -0.55;
  let elbowR = -0.7;
  // The lance is held upright whatever the arm does, unless an attack turns it.
  let lance = null;
  let claw = 0;
  let spin = 0.6;
  let wide = 34;
  let glow = 0;
  let flare = 0;
  const k = (list) => key(at, list);
  if (act === 0) {
    // Ice Lance: the free hand draws a shard out of the air and flicks it away.
    yaw = k([[0, 0], [0.24, 0.55], [0.4, -0.5], [0.6, -0.4], [0.85, 0]]);
    lean += k([[0, 0], [0.24, -0.1], [0.4, 0.2], [0.85, 0]]);
    armL[0] = k([[0, armL[0]], [0.24, -2.3], [0.4, -1.5], [0.6, -1.35], [0.85, armL[0]]]);
    elbowL = k([[0, elbowL], [0.24, -1.5], [0.4, -0.02], [0.6, -0.2], [0.85, elbowL]]);
    claw = k([[0, 0], [0.24, 0.6], [0.4, -0.6], [0.85, 0]]);
    glow = k([[0, 0], [0.38, 0.7], [0.85, 0]]);
  } else if (act === 1) {
    // Glacial Spikes: the lance lifted high in both hands and driven into the ground.
    y += k([[0, 0], [0.3, 14], [0.46, -7], [0.8, -6], [1.15, 0]]);
    lean = k([[0, lean], [0.3, -0.25], [0.46, 0.42], [0.8, 0.38], [1.15, lean]]);
    armR[0] = k([[0, armR[0]], [0.3, -2.5], [0.46, -1.05], [0.8, -1.05], [1.15, armR[0]]]);
    elbowR = k([[0, elbowR], [0.3, -0.7], [0.46, -0.3], [0.8, -0.3], [1.15, elbowR]]);
    armL[0] = k([[0, armL[0]], [0.3, -2.4], [0.46, -1.0], [0.8, -1.0], [1.15, armL[0]]]);
    armL[2] = k([[0, armL[2]], [0.3, -0.35], [0.8, -0.35], [1.15, armL[2]]]);
    lance = k([[0, 0], [0.3, Math.PI * 0.92], [0.46, Math.PI * 0.93], [0.85, Math.PI * 0.93], [1.15, TAU]]);
    glow = k([[0, 0], [0.46, 1.1], [1.15, 0]]);
    flare = k([[0, 0], [0.3, 0.1], [0.5, 0.45], [1.15, 0]]);
  } else if (act === 2) {
    // Crystal Prison: the open hand reaches out and slowly, terribly, closes.
    lean += k([[0, 0], [0.3, 0.12], [1.05, 0]]);
    yaw = k([[0, 0], [0.3, -0.35], [0.8, -0.3], [1.05, 0]]);
    armL[0] = k([[0, armL[0]], [0.3, -1.55], [0.8, -1.62], [1.05, armL[0]]]);
    elbowL = k([[0, elbowL], [0.3, -0.05], [0.5, -0.45], [0.8, -0.4], [1.05, elbowL]]);
    claw = k([[0, 0], [0.3, -0.7], [0.5, 1.1], [0.8, 1.0], [1.05, 0]]);
    head += k([[0, 0], [0.3, 0.12], [1.05, 0]]);
    glow = k([[0, 0], [0.5, 1.1], [1.05, 0]]);
    spin = 1.6;
  } else if (act === 3) {
    // Whiteout: rises with both arms thrown wide, the shards racing round it.
    y += k([[0, 0], [0.5, 15], [0.85, 14], [1.2, 0]]);
    lean = k([[0, lean], [0.5, -0.28], [0.85, -0.25], [1.2, lean]]);
    armL[0] = k([[0, armL[0]], [0.5, -1.7], [0.85, -1.7], [1.2, armL[0]]]);
    armL[2] = k([[0, armL[2]], [0.5, 1.1], [0.85, 1.05], [1.2, armL[2]]]);
    armR[0] = k([[0, armR[0]], [0.5, -1.7], [0.85, -1.7], [1.2, armR[0]]]);
    armR[2] = k([[0, armR[2]], [0.5, -1.1], [0.85, -1.05], [1.2, armR[2]]]);
    elbowL = k([[0, elbowL], [0.5, -0.2], [1.2, elbowL]]);
    elbowR = k([[0, elbowR], [0.5, -0.2], [1.2, elbowR]]);
    head = k([[0, head], [0.5, -0.45], [0.85, -0.42], [1.2, head]]);
    glow = k([[0, 0], [0.55, 1.2], [1.2, 0]]);
    flare = k([[0, 0], [0.55, 0.6], [1.2, 0]]);
    wide = 34 + k([[0, 0], [0.55, 16], [1.2, 0]]);
    spin = 3;
  }
  // Called: the shards fly in and the body grows down out of the crown.
  const form = clamp(age / FORM_S, 0, 1);
  const go2 = Math.min(form, clamp(left / LEAVE_S, 0, 1));
  wide += (1 - go2) * 60;
  y += (1 - ease(form)) * 26;
  glow = Math.max(glow, (1 - go2) * 1.2);
  p.hips.position.y = r.hips.y + y * SIZE;
  set(p.hips, lean * 0.4, yaw * 0.3, 0);
  set(p.torso, lean * 0.6, yaw * 0.7, Math.sin(t * 0.9) * 0.02);
  set(p.head, head, look - yaw * 0.6, 0);
  // Gown and mantle trail behind the way it glides and chime against each other.
  const trail = go * 0.42;
  const chime = (o) => Math.sin(t * 1.9 + o) * 0.035;
  set(p.gownF, trail * 0.55 - flare + chime(0), 0, 0);
  set(p.gownB, trail + flare + chime(1), 0, 0);
  set(p.gownL, trail * 0.7 + chime(2), 0, flare + 0.02);
  set(p.gownR, trail * 0.7 + chime(3), 0, -flare - 0.02);
  set(p.cape, trail * 0.9 + 0.04 + flare * 0.8 + chime(4), 0, Math.sin(t * 1.1) * 0.03);
  set(p.armL, armL[0], armL[1], armL[2]);
  set(p.armR, armR[0], armR[1], armR[2]);
  p.foreL.rotation.x = elbowL;
  p.foreR.rotation.x = elbowR;
  p.handL.rotation.x = claw;
  // Undo every turn of the arm that holds it, then turn it as the attack asks.
  Q.identity();
  for (const g of [p.hips, p.torso, p.armR, p.foreR, p.handR]) Q.multiply(g.quaternion);
  p.lance.quaternion.copy(Q.invert()).multiply(Q2.setFromAxisAngle(X_AXIS, lance == null ? lean * 0.5 : lance));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t * spin;
    const g = p[`shard${i}`];
    const rr = wide * (1 + 0.08 * Math.sin(t * 2 + i * 1.7)) * SIZE;
    g.position.set(Math.cos(a) * rr, (72 + y + Math.sin(t * 1.3 + i * 2.1) * 9) * SIZE, Math.sin(a) * rr);
    g.rotation.set(Math.sin(t + i) * 0.4, t * 1.5 + i, 0.35);
  }
  return glow;
}

function poseStorm(p, r, t, s) {
  const { go, act, at, side, age, left } = s;
  const still = 1 - go;
  let y = Math.sin(t * 2.3) * 1.6 + Math.sin(t * 3.7) * 0.6 + 1;
  let lean = 0.06 + go * 0.42;
  let yaw = Math.sin(t * 0.8) * 0.08 * still;
  let head = -lean * 0.75;
  let look = Math.sin(t * 0.9) * 0.3 * still;
  const arm = { L: [-0.35 + Math.sin(t * 1.9) * 0.08 + go * 0.75, 0, 0.32], R: [-0.35 + Math.sin(t * 1.9 + 2) * 0.08 + go * 0.75, 0, -0.32] };
  const elbow = { L: -0.95 + go * 0.4, R: -0.95 + go * 0.4 };
  let spin = 1;
  let glow = 0;
  let open = 1;
  let squash = 1;
  const k = (list) => key(at, list);
  if (act === 0) {
    // Arc Bolt: a short jab, one hand then the other, fingers spread.
    const A = side > 0 ? 'L' : 'R';
    yaw = side * k([[0, 0], [0.16, 0.45], [0.28, -0.45], [0.42, -0.35], [0.62, 0]]);
    arm[A][0] = k([[0, arm[A][0]], [0.16, -0.7], [0.28, -1.6], [0.42, -1.5], [0.62, arm[A][0]]]);
    elbow[A] = k([[0, elbow[A]], [0.16, -2.0], [0.28, -0.03], [0.42, -0.15], [0.62, elbow[A]]]);
    lean += k([[0, 0], [0.28, 0.16], [0.62, 0]]);
    glow = k([[0, 0], [0.28, 1], [0.62, 0]]);
  } else if (act === 1) {
    // Thunder Dash: folds in on itself, is lightning for an instant, and unfolds beyond.
    lean = k([[0, lean], [0.22, 0.95], [0.42, 1.0], [0.6, -0.2], [0.95, lean]]);
    squash = k([[0, 1], [0.2, 0.75], [0.26, 0.2], [0.4, 0.2], [0.5, 1.12], [0.7, 1]]);
    for (const [S, q] of [['L', 1], ['R', -1]]) {
      arm[S] = [k([[0, arm[S][0]], [0.2, 0.9], [0.42, 0.9], [0.56, -1.3], [0.95, arm[S][0]]]), 0, q * k([[0, 0.32], [0.2, 0.1], [0.56, 0.9], [0.95, 0.32]])];
      elbow[S] = k([[0, elbow[S]], [0.2, -0.3], [0.56, -0.4], [0.95, elbow[S]]]);
    }
    glow = k([[0, 0], [0.24, 1.4], [0.5, 1.4], [0.95, 0]]);
    spin = 3;
  } else if (act === 2) {
    // Ball Lightning: gathers it between its palms and pushes it out.
    lean += k([[0, 0], [0.32, -0.16], [0.46, 0.25], [0.7, 0.2], [1.0, 0]]);
    for (const [S, q] of [['L', 1], ['R', -1]]) {
      arm[S] = [k([[0, arm[S][0]], [0.3, -0.95], [0.46, -1.55], [0.7, -1.5], [1.0, arm[S][0]]]), 0, q * k([[0, 0.32], [0.3, -0.12], [0.46, -0.2], [0.7, -0.16], [1.0, 0.32]])];
      elbow[S] = k([[0, elbow[S]], [0.3, -1.65], [0.46, -0.25], [0.7, -0.3], [1.0, elbow[S]]]);
    }
    glow = k([[0, 0], [0.42, 1.2], [1.0, 0]]);
  } else if (act === 3) {
    // Eye of the Storm: arms to the sky, jerking down with every bolt that answers.
    const pull = [0.4, 0.6, 0.8, 1.0, 1.2].reduce((m, b) => Math.max(m, at >= b ? Math.exp(-(at - b) * 14) : 0), 0);
    y += k([[0, 0], [0.35, 10], [1.3, 10], [1.75, 0]]);
    lean = k([[0, lean], [0.35, -0.22], [1.3, -0.2], [1.75, lean]]) + pull * 0.14;
    head = k([[0, head], [0.35, -0.5], [1.3, -0.45], [1.75, head]]);
    for (const [S, q] of [['L', 1], ['R', -1]]) {
      arm[S] = [k([[0, arm[S][0]], [0.35, -2.75], [1.3, -2.7], [1.75, arm[S][0]]]) + pull * 0.45, 0, q * k([[0, 0.32], [0.35, 0.5], [1.3, 0.5], [1.75, 0.32]])];
      elbow[S] = k([[0, elbow[S]], [0.35, -0.35], [1.3, -0.35], [1.75, elbow[S]]]) - pull * 0.5;
    }
    glow = k([[0, 0], [0.4, 0.8], [1.3, 0.8], [1.75, 0]]) + pull * 0.6;
    open = 1 + k([[0, 0], [0.4, 0.35], [1.3, 0.35], [1.75, 0]]);
    spin = 3.4;
  }
  // Called: it winds up out of a point on the ground.
  const form = Math.min(clamp(age / FORM_S, 0, 1), clamp(left / LEAVE_S, 0, 1));
  const fat = (0.35 + 0.65 * ease(form)) * (0.6 + squash * 0.4);
  glow = Math.max(glow, (1 - form) * 1.4);
  spin += (1 - form) * 5;
  p.torso.position.set(r.torso.x, r.torso.y + y * SIZE, r.torso.z + go * 0.1);
  set(p.torso, lean, yaw, 0);
  p.torso.scale.set(fat, 0.75 + squash * 0.25, fat);
  set(p.head, head, look - yaw * 0.7, Math.sin(t * 1.4) * 0.03);
  for (const S of ['L', 'R']) {
    set(p[`arm${S}`], arm[S][0], arm[S][1], arm[S][2]);
    p[`fore${S}`].rotation.x = elbow[S];
    p[`hand${S}`].rotation.x = -0.1 + Math.sin(t * 2.6 + (S === 'L' ? 0 : 2)) * 0.12;
  }
  // The tail winds, sways, and streams out behind when it flies.
  for (let i = 0; i < 5; i++) {
    const g = p[`whorl${i}`];
    const low = 1 - i / 5;
    g.rotation.y = -t * (2.2 + low * 3.4) * (0.7 + spin * 0.3);
    const sway = low * low;
    g.position.set((Math.sin(t * 1.7 - i * 0.7) * 5 * sway) * SIZE, r[`whorl${i}`].y + (y * (i / 5)) * SIZE, (Math.cos(t * 1.4 - i * 0.7) * 4 * sway - go * 26 * sway) * SIZE + go * 0.08);
    g.scale.set(fat, 1, fat);
  }
  const tilt = 0.24 + Math.sin(t * 0.6) * 0.08;
  p.ringA.rotation.set(tilt + go * 0.3, t * 0.9 * (0.6 + spin * 0.4), 0, 'XYZ');
  p.ringB.rotation.set(-tilt * 1.3 + go * 0.3, -t * 0.65 * (0.6 + spin * 0.4), 0.16, 'XYZ');
  p.ringA.position.y = (40 + y + Math.sin(t * 1.2) * 2) * SIZE;
  p.ringB.position.y = (72 + y + Math.sin(t * 1.2 + 2) * 2) * SIZE;
  p.ringA.scale.setScalar(open * (0.4 + 0.6 * form));
  p.ringB.scale.setScalar(open * (0.4 + 0.6 * form));
  return glow;
}

/** Where on the model a thing is thrown from or gathers, in the world: part id and a grid point on it. */
export function elementalPoint(model, part, x, y, z, out = new THREE.Vector3()) {
  const g = model.parts[part];
  const pv = DEFS[model.kind].spec.find((s) => s.id === part).pivot;
  g.updateWorldMatrix(true, false);
  return out.set((x - pv[0]) * SIZE, (y - pv[1]) * SIZE, (z - pv[2]) * SIZE).applyMatrix4(g.matrixWorld);
}

/* ================================================================== */
/* What they throw                                                     */
/* ================================================================== */

const PROPS = {
  /** The boulder a magma elemental tears up: half cooled, the fire still showing. */
  boulder: { look: 'magma', carve() {
    const R = new Rig(-16, -16, -16, 16, 16, 16, 1);
    R.own('it');
    boulder(R, [0, 0, 0], [14, 13, 14], 401, (x, y, z, face) => patch(ROCK, 2.3 + (hash3(face, 401, 5) - 0.5) * 2, x, y, z, 401, 0.6, 5), 13, 0.78);
    const hot = [];
    each(R, (x, y, z) => {
      if (!R.exposed(x, y, z)) return;
      const gap = seams(x, y, z, 10, 420).gap;
      if (gap < 1.5) hot.push([x, y, z, ramp(LAVA, 4 - gap * 1.6)]);
    });
    for (const [x, y, z, c] of hot) R.tintG(x, y, z, c, true);
    return R;
  } },
  /** A shard of clear ice, point forward (+z). */
  lance: { look: 'frost', carve() {
    const R = new Rig(-9, -9, -26, 9, 9, 30, 1);
    R.own('it');
    const ice = (lvl) => (x, y, z, q) => ramp(ICE, q.ridge < 0.6 ? lvl + 2 : lvl + q.light * 1.5 + q.h * 2);
    crystal(R, [0, 0, -14], [0, 0, 28], 5, ice(2.6), { tip: 0.6, root: 0.4 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      crystal(R, [Math.cos(a) * 2, Math.sin(a) * 2, -4], [Math.cos(a) * 7, Math.sin(a) * 7, -22 + (i % 2) * 5], 2.2, ice(2), { tip: 0.7 });
    }
    crystal(R, [0, 0, -16], [0, 0, 12], 2.6, (x, y, z, q) => ramp(RUNE, 1 + q.light * 2), { tip: 0.5, glow: true });
    return R;
  } },
};
const propKinds = {};

/** A thing an elemental throws: { root, uniforms, dispose }. */
export function buildElementalProp(id) {
  const def = PROPS[id];
  const k = (propKinds[id] ||= makeKind(def.carve(), [{ id: 'it', pivot: [0, 0, 0] }], SIZE, { greedy: true, solidGlow: true, ao: 0.85 }));
  const uniforms = { uTime: { value: 0 }, uShow: { value: 1 }, uHeat: { value: 0.5 }, uRoot: { value: new THREE.Vector3(0, 1e4, 0) }, uEdge: { value: new THREE.Color(LOOKS[def.look].edge) } };
  const mats = [solidMaterial(def.look, uniforms), glowMaterial(def.look, uniforms)];
  const { root } = instantiate(k, mats[0], mats[1]);
  return { root, uniforms, dispose: () => mats.forEach((m) => m.dispose()) };
}
