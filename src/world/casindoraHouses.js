import { DARK, GOLD, IRON_C, IRON_DARK, PLANK, ROPE_C, RUNE, SKIN, TIMBER, UP, archRing, ashlar, block, bucket, glyph, go, hash3, lash, lerp3, loft, pieces, pole, rect, roundPath, shade, strap, trio, wallRound } from './dwarfKit.js';
import { Wall, chimney, clad, door, fourWalls, gableRoof, laid, plaster, post, timber, windowSet } from './houseKit.js';
import { barrel, kite, lantern, ropeCoil } from './furnish.js';

/**
 * What the towns of Casindora build: the fishers' huts on their stilts and the racks they dry the catch on, the miners'
 * houses and the headframe over their shaft, the stair down to the sewers of Falenstine, the threshold of the Deep Road.
 */

const REED = [0xc8ae6a, 0xb99c58, 0xd4bc7a, 0xa98d4e];
const GREY = [0x8a857e, 0x7e7a74, 0x948f88, 0x86807a];
const FRAME = 0x4a3020;

/** A split fish hung by its tail from `p`, `len` long, its face to `yaw`. */
function splitFish(K, p, len, k, yaw = 0) {
  const skin = [0x8fa3b0, 0xa88a70, 0x7f968e, 0xb09468][k % 4];
  K.in(p, { yaw, roll: (hash3(k, 1, 3, 810) - 0.5) * 0.16 }, () => {
    // From the tail down: its fork, the wrist, the body, the gills, the snout.
    const E = [[0.13, 0.03], [0.035, -0.15], [0.1, -0.32], [0.135, -0.55], [0.12, -0.78], [0.09, -0.88], [0.025, -1]];
    for (const o of [1, -1]) for (const s of [-1, 1]) {
      const P = E.map(([x, y], i) => [s * x * len, y * len - (i ? 0 : 0.04 * len), o * 0.02 + (i > 1 && i < 5 ? 0.035 : 0)]);
      const M = E.map(([, y], i) => [0, (i ? y : -0.06) * len, o * 0.02]);
      K.next();
      for (let i = 1; i < P.length; i++) {
        const flesh = o > 0 && i > 1 && i < 5;
        K.face([M[i - 1], P[i - 1], P[i], M[i]], [0, 0, o], flesh ? [0xe8b89a, 0xe0a888, 0xeac4a6][i % 3] : shade(skin, 0.9 + (i % 2) * 0.16), { stuff: flesh ? SKIN.BARE : SKIN.LEATHER, rims: [0, 1, 0, 0] });
      }
    }
    // The backbone's dark line down the split, an eye, the cord.
    K.face([[-0.012 * len, -0.2 * len, 0.04], [0.012 * len, -0.2 * len, 0.04], [0.016 * len, -0.76 * len, 0.04], [-0.016 * len, -0.76 * len, 0.04]], [0, 0, 1], 0x8a4030, { stuff: SKIN.DARK });
    K.face([-1, 1].flatMap((q) => [[q * 0.02 * len, -0.9 * len - 0.018 * len, 0.034], [q * 0.02 * len, -0.9 * len + 0.018 * len, 0.034]]).sort((u, v) => Math.atan2(u[1] + 0.9 * len, u[0]) - Math.atan2(v[1] + 0.9 * len, v[0])), [0, 0, 1], 0x1c1a1a, { stuff: SKIN.DARK });
    K.line([[0, 0.12, 0], [0, -0.1 * len, 0]], 0.018, ROPE_C, { sides: 3, ends: false });
  });
}

/** A net hung over a field: `at(u, v)`, its knots every so often, cork floats along its head. */
function net(K, nu, nv, at, color = 0x9a8a66, floats = true) {
  for (let i = 0; i <= nu; i++) K.line(Array.from({ length: nv + 1 }, (_, j) => at(i / nu, j / nv)), 0.014, color, { sides: 3, ends: false });
  for (let j = 0; j <= nv; j++) K.line(Array.from({ length: nu + 1 }, (_, i) => at(i / nu, j / nv)), j ? 0.014 : 0.028, shade(color, j ? 1.06 : 0.86), { sides: 3, ends: false });
  if (floats) for (let i = 0; i < nu; i += 2) K.orb(at((i + 0.5) / nu, 0), 0.075, i % 4 ? 0xb9482e : 0xc99a5a, { rows: 3, sides: 6, stuff: SKIN.WOOD });
}

/** A fisher's hut on short stilts: weathered boards, deep reed thatch, a decked porch hung with net and lantern. `v` varies it. */
export function fishHut(v = 0) {
  const [K, G, W] = trio(v * 29 + 11);
  void G;
  const w = 5.5 + (v % 2);
  const x = w / 2;
  const [zb, zf, fl, ey, ry] = [-2.75, 1.75, 1.25, 4.5, 7.86];
  const cz = (zb + zf) / 2;
  const d = zf - zb;
  const board = v % 2 ? 0x9a7a52 : v === 2 ? 0x7f8478 : 0x8a6a46;
  // Stilts, bound and braced, on their stones.
  for (const px of [-x + 0.28, 0, x - 0.28]) for (const z of [zb + 0.28, zf - 0.2, 3.0]) {
    if (!px && z !== 3.0) continue;
    pole(K, [px, 0, z], [px, fl - 0.12, z], 0.19, shade(TIMBER, 0.9 + hash3(px, z, 1, 811) * 0.2), { r1: 0.17, sides: 7, ends: '' });
    K.chunk([px, 0.07, z], [0.34, 0.16, 0.32], GREY[(px > 0 ? 1 : 0) + (z > 0 ? 2 : 0)], { n: 7, seed: Math.round(z * 3 + px), stuff: SKIN.STONE });
  }
  for (const s of [-1, 1]) pole(K, [s * (x - 0.28), 0.12, zb + 0.4], [s * (x - 0.28), 1.02, zf - 0.3], 0.09, shade(TIMBER, 1.1), { sides: 5, ends: '' });
  for (const z of [zb + 0.28, zf - 0.2, 3.0]) K.bar([-x, fl - 0.22, z], [x, fl - 0.22, z], 0.18, 0.2, TIMBER, { up: UP, stuff: SKIN.WOOD });
  // The deck, its boards run out to the front, and the wall below the sill dark.
  const n = Math.round(w / 0.42);
  K.boards([-x, fl, 3.22], [0, 0, zb - 3.18], [w, 0, 0], n, 0.1, (k) => shade(PLANK[k % 3], 0.9 + hash3(k, v, 2, 811) * 0.2), { ragged: 0.14, warp: 0.012 });
  // Walls: lapped boards, corner posts, gables boarded to the ridge.
  const walls = fourWalls(w, d, 0, 0, cz);
  const f = walls.front;
  const wl = [x - (v % 2 ? 2.5 : 2) , 2.5];
  f.hole(x - 0.56, fl, x + 0.56, 3.6);
  f.hole(wl[0], wl[1], wl[0] + 1, wl[1] + 1);
  const o = { row: 0.27, long: 2.4 };
  clad(K, f, fl, ey, board, { ...o, seed: v + 1 });
  clad(K, walls.back, fl, ey, shade(board, 0.96), { ...o, seed: v + 2 });
  const slope = (ry - ey) / (d / 2 + 0.25);
  const gable = (y, end) => (y <= ey ? end * d : end ? d - (y - ey) / slope + 0.02 : (y - ey) / slope - 0.02);
  for (const [s, k] of [['left', 3], ['right', 4]]) clad(K, walls[s], fl, ry - 0.5, shade(board, 1.02), { ...o, seed: v + k, shape: gable });
  for (const sx of [-1, 1]) for (const z of [zb, zf]) post(K, sx * x, z, fl, ey + 0.1, 0.24, FRAME);
  door(K, f, x - 0.5, fl, 1.0, 2.25, { wood: [0x4a6a78, 0x7a4630, 0x566a48][v % 3], frame: FRAME, trim: 0.14, seed: v + 2 });
  windowSet(K, W, f, wl[0], wl[1], 1, 1, { frame: FRAME, shutters: [0x4a6a78, 0x7a4630, 0x566a48][v % 3], seed: v + 3 });
  // Reed thatch: thick courses, ragged at the eaves, a roped ridge.
  gableRoof(K, { ew: d / 2 + 0.25, ey: ey - 0.04, ry, len: w + 0.42, along: 'x', cz, tiles: REED, tile: { stuff: SKIN.STRAW, row: 0.62, wide: 0.56, thick: 0.13, ragged: 0.16, seed: v + 5 }, wood: FRAME, ridge: 0x9a8046, rafters: 1.1, barge: true });
  for (let k = 0; k <= 4; k++) {
    const rx = -x + 0.1 + (k / 4) * (w - 0.2);
    for (const s of [-1, 1]) K.bar([rx + s * 0.02, ry + 0.16, cz + s * 0.02], [rx + s * 0.02, ry - 0.62, cz + s * 0.62], 0.07, 0.06, shade(TIMBER, 1.2), { up: [0, 0.6, s], stuff: SKIN.WOOD });
  }
  K.rod([-x - 0.1, ry - 0.4, cz + 0.5], [x + 0.1, ry - 0.4, cz + 0.5], 0.05, shade(TIMBER, 1.2), { sides: 5, stuff: SKIN.WOOD });
  // The lantern on its bracket by the door.
  K.line([[1.0, 4.36, zf + 0.02], [1.0, 4.42, zf + 0.4], [1.0, 4.28, zf + 0.5], [1.0, 4.1, zf + 0.5]], 0.028, IRON_DARK, { sides: 4, stuff: SKIN.IRON });
  K.in([1.0, 3.5, zf + 0.5], 0, () => W.in([1.0, 3.5, zf + 0.5], 0, () => lantern(K, W, { w: 0.42, h: 0.56 })));
  // The porch: a rail at one side with a net thrown over it, a barrel, a coil, rods against the wall.
  const s = v % 2 ? -1 : 1;
  const [ra, rb] = [s * (x - 0.2), s * 0.92];
  for (const px of [ra, (ra + rb) / 2, rb]) pole(K, [px, fl, 3.06], [px, fl + 1.0, 3.06], 0.075, shade(TIMBER, 1.2), { sides: 5, ends: 'b' });
  pole(K, [ra, fl + 0.94, 3.06], [rb, fl + 0.94, 3.06], 0.06, shade(TIMBER, 1.34), { sides: 5 });
  net(K, 8, 5, (u, t) => {
    const px = ra + (rb - ra) * (0.12 + u * 0.72);
    return [px, fl + 1.02 - t * 0.86 - Math.sin(u * Math.PI) * 0.1, 3.06 + 0.09 + Math.sin(u * 9 + t * 3) * 0.03 + t * 0.03];
  });
  K.in([-s * (x - 0.6), fl, zf + 0.52], 0, () => barrel(K, { r: 0.34, h: 0.82, fill: v % 2 ? 0x3a6a88 : null }));
  K.in([-s * (x - 1.35), fl, zf + 0.62], 0, () => ropeCoil(K, { r: 0.3, turns: 3, layers: 2, thick: 0.05, tail: false }));
  for (let k = 0; k < 2; k++) K.line([[s * (x - 0.5 - k * 0.2), fl, zf + 0.62], [s * (x - 0.42 - k * 0.16), fl + 1.9, zf + 0.22], [s * (x - 0.36 - k * 0.1), fl + 3.1, zf + 0.06]], (t) => 0.032 - t * 0.02, 0xb08a4e, { sides: 4, stuff: SKIN.WOOD });
  // Fish drying under the eaves, and a ladder down.
  for (let k = 0; k < 3; k++) splitFish(K, [s * (1.25 + k * 0.36) + (s < 0 ? -0.2 : 0.3), 4.24, zf + 0.24], 0.72, k + v);
  for (const q of [-1, 1]) K.bar([q * 0.42 - s * 0.05, 0, 3.24], [q * 0.42 - s * 0.05, fl + 0.02, 3.13], 0.09, 0.09, shade(TIMBER, 1.16), { stuff: SKIN.WOOD });
  for (let k = 0; k < 3; k++) K.bar([-0.46 - s * 0.05, 0.3 + k * 0.33, 3.2 - k * 0.03], [0.46 - s * 0.05, 0.3 + k * 0.33, 3.2 - k * 0.03], 0.2, 0.06, PLANK[k], { up: UP, stuff: SKIN.WOOD });
  return pieces(K, W).map((p) => (p.kind === 'glow' ? { ...p, kind: 'window' } : p));
}

/** A drying rack: two lashed shears and the pole between them, hung with split fish, a net over one end, a tub below. */
export function fishRack() {
  const [K] = trio(17);
  K.foot = 0.84;
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) pole(K, [s * 3.3, 0, t * 0.94], [s * 3.02, 4.22, -t * 0.13], 0.1, shade(TIMBER, 1.05 + t * 0.08), { r1: 0.075, sides: 6, ends: 'b' });
    lash(K, [s * 3.04, 3.98, 0], [s * -0.1, 1, 0], 0.15, 3, { thick: 0.035, sides: 6 });
    pole(K, [s * 3.22, 1.15, -0.78], [s * 3.22, 1.15, 0.78], 0.06, shade(TIMBER, 0.95), { sides: 5 });
  }
  pole(K, [-3.42, 4.08, 0], [3.42, 4.12, 0], 0.095, shade(TIMBER, 1.2), { r1: 0.075, sides: 6 });
  pole(K, [-3.2, 1.22, -0.62], [3.2, 1.24, -0.62], 0.055, shade(TIMBER, 1.1), { sides: 5 });
  for (let k = 0; k < 8; k++) splitFish(K, [-2.6 + k * 0.5, 3.96, 0.03], 1.2 + hash3(k, 2, 5, 812) * 0.45, k, (hash3(k, 3, 5, 812) - 0.5) * 0.9);
  net(K, 7, 6, (u, v) => [1.55 + u * 1.36, 4.2 - v * (2.9 + Math.sin(u * 5) * 0.2) - Math.sin(u * Math.PI) * 0.06, 0.12 + v * 0.5 + Math.sin(u * 7 + v * 2) * 0.06], 0x8a7a5a, false);
  K.in([-1.2, 0, 0.35], 0, () => bucket(K, { r: 0.34, h: 0.42, fill: 0x8a9aa0 }));
  return pieces(K);
}

/** A miner's house: a ground floor of rough stone, a timbered upper floor jettied out over it, shingles, a stone stack. */
export function minerHouse(v = 0) {
  const [K, G, W] = trio(v * 31 + 13);
  void G;
  const w = 6 + (v % 3) * 0.5;
  const x = w / 2;
  const [d, y1, ey, ry] = [4.5, 2.75, 5.5, 8.2];
  const z = d / 2;
  const clay = [0xc8b890, 0xd8c8a0, 0xbfae92][v % 3];
  // Below: laid stone, quoins, a deep door under a timber head, a small barred window.
  const lower = fourWalls(w, d);
  lower.front.hole(x - 0.58, 0, x + 0.58, 2.36);
  const o = { row: 0.4, long: 0.72, out: 0.045, seed: v + 2 };
  ashlar(K, lower.front, 0, y1, GREY, { ...o, mortar: 0x57534c });
  for (const s of ['back', 'left', 'right']) laid(K, lower[s], 0, y1, GREY, o);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 5; k++) {
    const [a, b] = k % 2 ? [0.52, 0.34] : [0.34, 0.52];
    const [p, q] = [sx * (x + 0.06), sz * (z + 0.06)];
    block(K, Math.min(p, p - sx * a), k * 0.53, Math.min(q, q - sz * b), Math.max(p, p - sx * a), k * 0.53 + 0.52, Math.max(q, q - sz * b), shade(0xa39d94, 0.95 + ((k + v) % 3) * 0.05), { b: 0.03 });
  }
  door(K, lower.front, x - 0.5, 0, 1.0, 2.22, { wood: [0x5a3a22, 0x6a3a2a, 0x3f5148][v % 3], frame: FRAME, trim: 0.16, seed: v });
  block(K, -0.85, 0, z, 0.85, 0.14, z + 0.42, 0x8f8a82, { b: 0.03 });
  // The jetty: joists showing their ends under the sill.
  const [jx, jz] = [x + 0.25, z + 0.25];
  for (let k = 0; k <= Math.round(w / 0.75); k++) {
    const px = -x + 0.1 + (k * (w - 0.2)) / Math.round(w / 0.75);
    K.bar([px, y1 - 0.12, -jz - 0.04], [px, y1 - 0.12, jz + 0.06], 0.17, 0.2, shade(FRAME, 1.2), { up: UP, stuff: SKIN.WOOD });
  }
  for (const s of [-1, 1]) for (const px of [-x + 0.2, x - 0.2]) K.bar([px, y1 - 0.9, s * z], [px, y1 - 0.18, s * (z + 0.24)], 0.16, 0.16, FRAME, { up: [0, 0, 1], stuff: SKIN.WOOD });
  // Above: plaster between timbers, two lit windows, braces in the end bays.
  const upper = fourWalls(jx * 2, jz * 2);
  const lights = [-x + 0.75, x - 1.75];
  for (const l of lights) upper.front.hole(l + jx, 3.5, l + jx + 1, 4.5);
  const L = jx * 2;
  const D = jz * 2;
  const slope = (ry - ey) / jz;
  for (const s of ['front', 'back', 'left', 'right']) plaster(K, upper[s], y1, ey, clay);
  for (const s of ['left', 'right']) plaster(K, upper[s], ey, ry - 0.2, clay, { shape: (y, end) => (end ? D - (y - ey) / slope : (y - ey) / slope) });
  for (const [s, len] of [['front', L], ['back', L], ['left', D], ['right', D]]) {
    const t = upper[s];
    timber(K, t, [0, y1 + 0.13], [len, y1 + 0.13], 0.26, 0.07, FRAME);
    timber(K, t, [0, ey - 0.12], [len, ey - 0.12], 0.22, 0.06, FRAME);
    const posts = s === 'front' ? [lights[0] + jx + 1.55, len / 2, lights[1] + jx - 0.55] : [len * 0.33, len * 0.67];
    for (const l of posts) timber(K, t, [l, y1 + 0.24], [l, ey - 0.2], 0.17, 0.05, FRAME);
    if (s !== 'front') for (const q of [-1, 1]) timber(K, t, [q < 0 ? 0.16 : len - 0.16, y1 + 0.3], [q < 0 ? len * 0.31 : len * 0.69, ey - 0.25], 0.15, 0.045, shade(FRAME, 1.1));
  }
  for (const s of ['left', 'right']) {
    timber(K, upper[s], [D / 2, ey], [D / 2, ry - 0.35], 0.18, 0.05, FRAME);
    for (const q of [-1, 1]) timber(K, upper[s], [D / 2 + q * 1.35, ey], [D / 2 + q * 0.1, ey + 1.3], 0.14, 0.045, shade(FRAME, 1.1));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(K, sx * jx, sz * jz, y1, ey, 0.26, FRAME);
  lights.forEach((l, k) => windowSet(K, W, upper.front, l + jx, 3.5, 1, 1, { frame: 0x3a2415, shutters: [0x7a4630, 0x4a5a40, 0x4a6070][v % 3], flowers: (k + v) % 2 === 0, seed: v + k }));
  // Shingles on rafters, the stack through them.
  gableRoof(K, { ew: jz + 0.26, ey: ey - 0.2, ry, len: L + 0.42, along: 'x', tiles: v % 2 ? [0x6a4a3a, 0x745344, 0x5e4132] : [0x5a4a44, 0x64534c, 0x50413c], tile: { stuff: SKIN.WOOD, row: 0.42, wide: 0.44, thick: 0.05, ragged: 0.07, seed: v + 3 }, wood: FRAME, rafters: 0.95, barge: true });
  chimney(K, -x + 1.12, -0.375, 0.72, ey + 0.6, 8.7, { color: GREY, cap: 0x6d6862, pots: 1 });
  // A lamp-black sign of the trade over the door, tools and a heap of ore beside it.
  K.in([0, 2.52, z + 0.32], 0, () => {
    for (const s of [-1, 1]) {
      K.bar([-s * 0.3, -0.24, 0.02 + s * 0.02], [s * 0.26, 0.2, 0.02 + s * 0.02], 0.05, 0.05, 0x9a7040, { up: [0, 0, 1], stuff: SKIN.WOOD });
      K.line([[s * 0.06, 0.32, 0.03], [s * 0.24, 0.22, 0.04], [s * 0.38, 0.02, 0.03]], (t) => 0.045 - Math.abs(t - 0.5) * 0.06, 0x9aa0a8, { sides: 4, stuff: SKIN.IRON });
    }
  });
  const s = v % 2 ? -1 : 1;
  K.in([s * (x - 0.7), 0, z + 0.36], 0, () => barrel(K, { r: 0.28, h: 0.68, fill: 0x2c2a2e }));
  K.bar([s * (x - 1.35), 0, z + 0.44], [s * (x - 1.3), 1.4, z + 0.1], 0.06, 0.06, 0x9a7040, { up: [0, 0, 1], stuff: SKIN.WOOD });
  loft(K, [[[-0.15, 0, 0], [0.15, 0, 0], [0.13, 0.34, 0], [-0.13, 0.34, 0]], [[-0.15, 0, 0.03], [0.15, 0, 0.03], [0.13, 0.34, 0.03], [-0.13, 0.34, 0.03]]].map((R) => R.map(([a, b, c]) => [s * (x - 1.35) + a, b, z + 0.42 + c])), 0x8a9098, { stuff: SKIN.IRON });
  for (let k = 0; k < 7; k++) K.chunk([-s * (x - 0.75) + (hash3(k, v, 1, 813) - 0.5) * 0.9, 0.1 + (k > 4 ? 0.16 : 0), z + 0.4 + (hash3(k, v, 2, 813) - 0.5) * 0.4], [0.19, 0.15, 0.17], k % 3 ? 0x6c6862 : 0xd08a3a, { n: 7, seed: k + v, stuff: k % 3 ? SKIN.STONE : SKIN.BARE });
  return pieces(K, W).map((p) => (p.kind === 'glow' ? { ...p, kind: 'window' } : p));
}

/** A mine headframe: a braced timber tower over the shaft, the winding wheel at its head, the cage at its foot, 20 high. */
export function headframe() {
  const [K, G, W] = trio(23);
  void G;
  K.foot = 0.8;
  const H = 16;
  const at = (sx, sz, y) => {
    const e = 3.4 - (y / H) * 1.95;
    return [sx * e, y, sz * e];
  };
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [sx, sz] of C) {
    K.bar(at(sx, sz, 0.2), at(sx, sz, H), 0.5, 0.5, shade(TIMBER, 0.94 + hash3(sx, sz, 1, 814) * 0.14), { up: [0, 0, 1], to: [0.8, 0.8], stuff: SKIN.WOOD });
    const p = at(sx, sz, 0);
    block(K, p[0] - 0.45, 0, p[2] - 0.45, p[0] + 0.45, 0.34, p[2] + 0.45, GREY[1 + sx], { b: 0.06 });
    for (const y of [4.1, 8.1, 12.1]) strap(K, at(sx, sz, y), 0.48, 0.48, 0.34, IRON_C, 0.03);
  }
  // Girts at each stage, crossed braces between them.
  const stage = [0.6, 4.1, 8.1, 12.1, 15.8];
  C.forEach(([ax, az], k) => {
    const [bx, bz] = C[(k + 1) % 4];
    const out = [ax + bx, 0, az + bz];
    stage.slice(1, 4).forEach((y) => K.bar(at(ax, az, y), at(bx, bz, y), 0.26, 0.32, shade(TIMBER, 1.1), { up: UP, stuff: SKIN.WOOD }));
    for (let i = 0; i < 4; i++) {
      if (i === 0 && az > 0 && bz > 0) continue;
      for (const s of [0, 1]) {
        const [p, q] = s ? [at(ax, az, stage[i] + 0.2), at(bx, bz, stage[i + 1] - 0.2)] : [at(bx, bz, stage[i] + 0.2), at(ax, az, stage[i + 1] - 0.2)];
        const d = s ? 0.1 : -0.1;
        K.bar(go(p, out, d), go(q, out, d), 0.17, 0.2, shade(TIMBER, 0.92 + s * 0.2), { up: out, stuff: SKIN.WOOD });
      }
      const m = lerp3(at(ax, az, (stage[i] + stage[i + 1]) / 2), at(bx, bz, (stage[i] + stage[i + 1]) / 2), 0.5);
      K.turn(go(m, out, 0.16), out, [[0.12, 0], [0.1, 0.05, IRON_C], [0, 0.07, IRON_C]], { sides: 6, stuff: SKIN.IRON });
    }
  });
  // The head: a decked platform with a rail, bearers, the great spoked wheel, a gable cap over its bearings.
  for (const s of [-1, 1]) K.bar([s * 1.45, H - 0.12, -2.05], [s * 1.45, H - 0.12, 2.05], 0.36, 0.4, TIMBER, { up: UP, stuff: SKIN.WOOD });
  for (const s of [-1, 1]) K.boards([-2, H + 0.16, s > 0 ? 2 : -0.3], [4, 0, 0], [0, 0, -1.7], 4, 0.1, (k) => shade(PLANK[k % 3], 0.92 + (k % 2) * 0.1), { ragged: 0.12 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    pole(K, [sx * 1.9, H + 0.1, sz * 1.9], [sx * 1.9, H + 1.1, sz * 1.9], 0.07, shade(TIMBER, 1.2), { sides: 5, ends: 'b' });
    // The bearing frames, an A to each side of the wheel.
    K.bar([sx * 0.95, H + 0.16, sz * 0.42], [sx * 0.1, H + 2.06, sz * 0.42], 0.22, 0.2, shade(TIMBER, 1.08), { up: [0, 0, 1], stuff: SKIN.WOOD });
  }
  for (const s of [-1, 1]) {
    pole(K, [-1.95, H + 1.02, s * 1.9], [1.95, H + 1.02, s * 1.9], 0.055, shade(TIMBER, 1.3), { sides: 5 });
    pole(K, [s * 1.9, H + 1.02, -1.95], [s * 1.9, H + 1.02, 1.95], 0.055, shade(TIMBER, 1.3), { sides: 5 });
    K.box(-0.24, H + 1.84, s * 0.42 - 0.13, 0.24, H + 2.2, s * 0.42 + 0.13, IRON_C, { stuff: SKIN.IRON, skip: '' });
  }
  const hub = [0, H + 2.02, 0];
  K.turn(hub, 'z', [[1.72, -0.14], [1.96, -0.14, IRON_DARK], [1.98, -0.1, IRON_C], [1.86, 0, IRON_DARK], [1.98, 0.1, IRON_DARK], [1.96, 0.14, IRON_C], [1.72, 0.14, IRON_DARK], [1.72, -0.14, IRON_DARK]], { sides: 20, stuff: SKIN.IRON });
  K.turn(hub, 'z', [[0, -0.6], [0.11, -0.6, IRON_C], [0.11, -0.2, IRON_C], [0.3, -0.18, IRON_C], [0.3, 0.18, IRON_C], [0.11, 0.2, IRON_C], [0.11, 0.6, IRON_C], [0, 0.6, IRON_C]], { sides: 8, stuff: SKIN.IRON });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    const p = (r, z) => [Math.cos(a) * r, hub[1] + Math.sin(a) * r, z];
    K.bar(p(0.26, 0.1 * (k % 2 ? 1 : -1)), p(1.76, 0), 0.1, 0.08, IRON_C, { up: [0, 0, 1], stuff: SKIN.IRON, skip: 'nf' });
  }
  // The cable down to the cage, and back to the winder.
  K.line([[0, H + 0.1, 0], [0, 3.55, 0]], 0.055, 0x2e2e34, { sides: 5, stuff: SKIN.IRON });
  K.line([[1.86, H + 2.02, 0], [2.0, H - 1.4, 0], [3.0, 0.4, 0]], 0.045, 0x2e2e34, { sides: 4, stuff: SKIN.IRON });
  // The collar of the shaft, boarded over but for the cage's place.
  K.masonry(-1.3, 0, -1.3, 1.3, 0.62, 1.3, GREY, { row: 0.31, long: 0.6, out: 0.03, mortar: 0x57534c });
  for (const [a, b, c, e] of [[-1.36, -1.36, 1.36, -0.8], [-1.36, 0.8, 1.36, 1.36], [-1.36, -0.8, -0.8, 0.8], [0.8, -0.8, 1.36, 0.8]]) block(K, a, 0.62, b, c, 0.78, e, 0x9a958d, { b: 0.04, ends: 'ab' });
  K.next();
  K.face([[-0.82, 0.64, -0.82], [0.82, 0.64, -0.82], [0.82, 0.64, 0.82], [-0.82, 0.64, 0.82]], UP, 0x101012, { stuff: SKIN.DARK });
  // The cage: an iron frame, bars, a boarded floor, a bonnet.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.bar([sx * 0.7, 0.8, sz * 0.7], [sx * 0.7, 2.95, sz * 0.7], 0.1, 0.1, IRON_C, { up: [0, 0, 1], stuff: SKIN.IRON });
  for (const y of [0.86, 1.8, 2.92]) for (const s of [-1, 1]) {
    K.bar([-0.75, y, s * 0.7], [0.75, y, s * 0.7], 0.08, 0.1, IRON_C, { up: UP, stuff: SKIN.IRON });
    K.bar([s * 0.7, y, -0.75], [s * 0.7, y, 0.75], 0.08, 0.1, IRON_C, { up: UP, stuff: SKIN.IRON });
  }
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
    const p = -0.42 + k * 0.28;
    K.bar([s * 0.7, 0.86, p], [s * 0.7, 2.92, p], 0.04, 0.04, IRON_DARK, { up: [0, 0, 1], stuff: SKIN.IRON, skip: 'nf' });
    if (s < 0) K.bar([p, 0.86, -0.7], [p, 2.92, -0.7], 0.04, 0.04, IRON_DARK, { up: [0, 0, 1], stuff: SKIN.IRON, skip: 'nf' });
  }
  K.boards([-0.68, 0.94, 0.68], [1.36, 0, 0], [0, 0, -1.36], 4, 0.06, (k) => PLANK[k % 3], {});
  loft(K, [rect(1.56, 1.56, 2.96), rect(1.6, 1.6, 3.02), rect(0.3, 0.3, 3.4), rect(0.14, 0.14, 3.6)], 0x565a62, { stuff: SKIN.IRON, ends: 'ab' });
  // The lamp slung from a boom at the back, and a ladder up a leg.
  K.bar([0, 11.7, -1.7], [0, 11.86, -3.66], 0.16, 0.18, shade(TIMBER, 1.1), { up: UP, stuff: SKIN.WOOD });
  K.bar([0, 10.5, -2.16], [0, 11.72, -3.0], 0.12, 0.12, shade(TIMBER, 0.95), { up: UP, stuff: SKIN.WOOD });
  K.bar([-2.0, 11.7, -1.84], [2.0, 11.7, -1.84], 0.2, 0.22, TIMBER, { up: UP, stuff: SKIN.WOOD });
  K.chain([[0, 11.76, -3.5], [0, 11.2, -3.5]], 0.18, IRON_DARK);
  K.in([0, 9.92, -3.5], 0, () => W.in([0, 9.92, -3.5], 0, () => lantern(K, W, { w: 0.7, h: 1.16, glass: 0xffd070 })));
  for (const s of [-1, 1]) K.bar(go(at(-1, 1, 0.3), [1, 0, 0], 0.75 + s * 0.26), go(at(-1, 1, H), [1, 0, 0], 0.5 + s * 0.26), 0.08, 0.1, 0x9a7040, { up: [0, 0, 1], stuff: SKIN.WOOD });
  for (let k = 1; k < 28; k++) {
    const y = 0.3 + (k * (H - 0.3)) / 28;
    const p = go(at(-1, 1, y), [1, 0, 0], 0.75 - ((y - 0.3) / (H - 0.3)) * 0.25);
    K.bar([p[0] - 0.26, y, p[2]], [p[0] + 0.26, y, p[2]], 0.05, 0.05, 0x8a6238, { up: UP, stuff: SKIN.WOOD, skip: 'nf' });
  }
  return pieces(K, W).map((p) => (p.kind === 'glow' ? { ...p, kind: 'window' } : p));
}

/**
 * The way down into the sewers: a kerbed well on three sides of a stair that drops into the dark under an arch with the city's
 * arms, an iron grating swung back, a lantern on a post. The open side faces +z; walk down the stair to go in.
 */
export function sewerEntrance() {
  const [K, G, W] = trio(37);
  void G;
  const o = { row: 0.36, long: 0.66, out: 0.035, mortar: 0x57534c };
  // The kerbs with their copings, wet and mossed at the foot.
  for (const s of [-1, 1]) {
    const [a, b] = [s * 2.5 - 0.42, s * 2.5 + 0.42];
    K.masonry(a, 0, -2.0, b, 1.3, 2.92, GREY, { ...o, seed: 3 + s, sides: 'xXZ' });
    for (let k = 0; k < 4; k++) block(K, a - 0.08, 1.3, -2.0 + k * 1.25 + 0.01, b + 0.08, 1.52, -0.75 + k * 1.25 - 0.01, shade(0xa39d94, 0.94 + ((k + (s > 0 ? 1 : 0)) % 3) * 0.05), { b: 0.05, all: k === 3 });
    for (let k = 0; k < 5; k++) K.chunk([a + (s > 0 ? -0.02 : 0.84), 0.12 + hash3(k, s, 1, 815) * 0.3, -1.6 + k * 0.95], [0.1, 0.13, 0.26], [0x5c7a3c, 0x4a6632][k % 2], { n: 6, seed: k, stuff: SKIN.LEAF });
  }
  // The head wall and its arch, the dark behind.
  const f = new Wall([-2.92, 0, -2], [1, 0, 0], 5.84);
  const path = roundPath(1.5, 2.1, { jamb: 3, n: 9, flat: 1 });
  const lim = (y) => (y > 3.75 ? -1 : (y > 2.1 ? Math.sqrt(Math.max(0, 1.5 ** 2 - (y - 2.1) ** 2)) : 1.5) + 0.3);
  wallRound(K, path, -2.5, 2.5, 0, 4.2, -2.004, 0x57534c);
  ashlar(K, new Wall([-2.5, 0, -2], [1, 0, 0], 5), 0, 4.2, GREY, { ...o, mortar: null, seed: 9, arch: lim });
  void f;
  K.masonry(-2.5, 0, -2.92, 2.5, 4.2, -2.0, GREY, { ...o, seed: 11, sides: 'xXz' });
  for (let k = 0; k < 4; k++) block(K, -2.62 + k * 1.31 + 0.01, 4.2, -3.0, -1.31 + k * 1.31 - 0.01, 4.5, -1.88, shade(0xa39d94, 0.95 + (k % 3) * 0.05), { b: 0.07 });
  archRing(K, path, 0.4, -2.2, -1.86, [0xa39d94, 0x958f86, 0xaea89e], { proud: 0.04 });
  K.next();
  K.of(SKIN.DARK).face([[-1.6, 0, -2.86], [1.6, 0, -2.86], [1.6, 3.7, -2.86], [-1.6, 3.7, -2.86]], [0, 0, 1], 0x0a0a0c);
  for (let k = 0; k < path.length - 1; k++) {
    const [p, q] = [path[k], path[k + 1]];
    K.face([[p[0], p[1], -2.1], [q[0], q[1], -2.1], [q[0], q[1], -2.86], [p[0], p[1], -2.86]], [-(p[0] + q[0]), 2.1 - (p[1] + q[1]) / 2 - 0.01, 0], k % 2 ? 0x2e2c2a : 0x35322f, { stuff: SKIN.STONE });
  }
  // Its keystone and the arms of the city.
  K.in([0, 3.36, -1.8], { size: 1.0 }, () => kite(K, { w: 0.86, h: 1.02, paint: 0x1f3a5f, rim: GOLD, badge: GOLD }));
  // The stair, each tread lower and darker, a worn hollow in it, a gutter to each side.
  K.next();
  K.of(SKIN.DARK).face([[-2.08, 0.012, -2.88], [2.08, 0.012, -2.88], [2.08, 0.012, 2.9], [-2.08, 0.012, 2.9]], UP, 0x141416);
  for (let k = 0; k < 7; k++) {
    const y = 0.26 - k * 0.033;
    const t = 1 - k * 0.12;
    const [za, zb] = [2.92 - k * 0.7, 2.92 - k * 0.7 - 0.62];
    for (const [a, b] of [[-1.98, -0.68], [-0.66, 0.66], [0.68, 1.98]]) block(K, a, 0, zb, b, y, za, shade(GREY[(k + (a > 0 ? 1 : 0)) % 4], t), { b: 0.02 });
  }
  // The grating, thrown back against the left kerb on its hinges.
  K.in([-1.86, 0.3, 0.25], { roll: 0.14 }, () => {
    const bar = (a, b, r = 0.05) => K.bar(a, b, r * 1.5, r * 1.5, IRON_C, { up: [1, 0, 0], stuff: SKIN.IRON });
    for (const y of [0, 0.62, 1.24]) bar([0, y, -1.7], [0, y, 1.7], 0.055);
    for (let k = 0; k < 8; k++) bar([0, 0, -1.7 + (k / 7) * 3.4], [0, 1.24, -1.7 + (k / 7) * 3.4], k === 0 || k === 7 ? 0.06 : 0.04);
    K.turn([0.08, 1.1, 0], 'x', [[0.09, -0.02], [0.14, -0.02, IRON_C], [0.14, 0.03, IRON_C], [0.09, 0.03, IRON_C], [0.09, -0.02, IRON_C]], { sides: 8, stuff: SKIN.IRON, smooth: false });
  });
  // The lantern's post: a stone foot, an iron stem with a collar, a cross bar for the ladder.
  loft(K, [rect(0.62, 0.62, 1.5, 0.08, 2.5, 2.5), rect(0.62, 0.62, 1.7, 0.08, 2.5, 2.5), rect(0.4, 0.4, 1.84, 0.06, 2.5, 2.5)], 0x8f8a82);
  K.turn([2.5, 1.8, 2.5], 'y', [[0.15, 0], [0.12, 0.2, IRON_C], [0.09, 0.5, IRON_C], [0.08, 2.8, IRON_C], [0.14, 2.86, IRON_C], [0.14, 2.96, IRON_C], [0.09, 3.02, IRON_C], [0.09, 3.5, IRON_C], [0.3, 3.66, IRON_C]], { sides: 8, stuff: SKIN.IRON });
  K.bar([2.08, 4.96, 2.5], [2.92, 4.96, 2.5], 0.07, 0.07, IRON_C, { up: UP, stuff: SKIN.IRON });
  K.in([2.5, 5.42, 2.5], 0, () => W.in([2.5, 5.42, 2.5], 0, () => lantern(K, W, { w: 0.78, h: 1.2, glass: 0xffd070, ring: false })));
  return pieces(K, W).map((p) => (p.kind === 'glow' ? { ...p, kind: 'window' } : p));
}

/** The threshold of the Deep Road before the doors of Durnhal: dark flags between kerbs whose runes burn, so the way in reads clearly. */
export function deepStair() {
  const [K, G] = trio(53);
  const [z0, z1] = [-4.5, -0.75];
  const n = 5;
  for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) {
    const w = 4.3 / 4;
    const s = j % 2 ? 0.5 : 0;
    const [a, b] = [Math.max(-2.15, -2.15 + (i - s) * w), Math.min(2.15, -2.15 + (i + 1 - s) * w)];
    if (b - a > 0.1) block(K, a + 0.012, 0, z0 + (j * (z1 - z0)) / n + 0.012, b - 0.012, 0.24, z0 + ((j + 1) * (z1 - z0)) / n - 0.012, shade([0x4a4745, 0x3f3c3a, 0x55514e][(i * 2 + j) % 3], 1), { b: 0.02 });
    if (j % 2 && i === 3) block(K, 2.15 - w * 0.5 + 0.012, 0, z0 + (j * (z1 - z0)) / n + 0.012, 2.138, 0.24, z0 + ((j + 1) * (z1 - z0)) / n - 0.012, 0x4a4745, { b: 0.02 });
  }
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
    const [a, b] = [z0 + (k * (z1 - z0)) / n + 0.01, z0 + ((k + 1) * (z1 - z0)) / n - 0.01];
    block(K, s > 0 ? 2.15 : -2.5, 0, a, s > 0 ? 2.5 : -2.15, 0.42, b, DARK[(k + 1) % 4], { b: 0.05 });
    // Its rune, on the top to be read by one coming in, and a bar of light at its foot.
    glyph(G, (u, v, d) => [s * 2.325 + u * 0.9, 0.422 + d, (a + b) / 2 + 0.2 - v], 0.4, k * 2 + (s > 0 ? 1 : 0), RUNE, { w: 0.14 });
    G.next();
    G.face([[s * 2.148, 0.27, a + 0.1], [s * 2.148, 0.27, b - 0.1], [s * 2.148, 0.31, b - 0.1], [s * 2.148, 0.31, a + 0.1]], [-s, 0, 0], RUNE);
  }
  return pieces(K, G);
}
