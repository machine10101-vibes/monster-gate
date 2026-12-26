import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { LOOMDEEP, LOOMDEEP_KIT } from '../data/greatKits.js';
import { lin, mirrored, mistSheet, pourSheet, roomLight as lit, shelvesAt } from './denCraft.js';
import { buildWardedDen } from './wardedDen.js';
import * as P from './loomProps.js';

/**
 * The Loomdeep (its floor plan: src/data/greatDens.js; its ten bosses: src/data/greatBosses.js): the caves under the
 * Temple of the Vine, where the first weavers were taught, and where their teacher has gone on weaving with nobody to stop.
 *
 *   the way in    the foot of the well, a hall of roots, and the eggs and the mould to either side of it
 *   the warrens   silk walls to the shoulder and every turning like the last; the Pit and the Reaping Hall at its ends
 *   the Span      a floor of web in the middle of a drop, with four ropes of it to the walls
 *   the wings     honey and paper to the west, moonlight and the Larder to the east
 *   the north     the Hundred Ways, the cloister of the silent sisters, and the Loom
 *   the wards     a curtain of silk across the way out of each hall, that parts when its host is down
 */
const V = LOOMDEEP;
const SILK = 0xc8a8ff;
const SPORE = 0x5ae0d8;
const AMBER = 0xffa02a;
const HONEY = 0xffc04a;
const MOON = 0x8ab8ff;
const EMBERS = 0xff7a3a;
const VINE = 0x62e0b0;
/** The Loom, local cells. */
const LOOM = { x: 165, z: 12.6 };

/* ------------------------------------------------------------ the light, room by room ------------------------------------------------------------ */

const ROOTS = lit(0x1c1a30, 0x08070f, 0xd4d0e8, 0x5a5878, 0xe4dcff);
const MOODS = {
  well: ROOTS, rootway: ROOTS,
  nursery: lit(0x2a1a38, 0x0e0814, 0xe2d0f0, 0x745890, 0xf0dcff), sporebed: lit(0x0e2a30, 0x050e10, 0xc4e4e4, 0x3e7c80, 0xc8fff8),
  warrens: lit(0x26243c, 0x0c0b14, 0xdcd8f0, 0x66628c, 0xeae6ff), amber: lit(0x301c08, 0x100804, 0xf4d8b0, 0x98683c, 0xffe0a8), reaping: lit(0x22260c, 0x0a0c04, 0xe4e4b8, 0x7c8044, 0xf4ffc0),
  span: lit(0x14143c, 0x050512, 0xd0d0f4, 0x54549a, 0xdcdcff, { near: 32, far: 116, hemi: 1.66 }),
  apiary: lit(0x342008, 0x120a03, 0xf8dca8, 0xa07434, 0xffe49c, { hemi: 1.66 }), combs: lit(0x24201c, 0x0c0a08, 0xe4dccc, 0x7a6e5c, 0xfff0d8),
  grotto: lit(0x101e44, 0x050a18, 0xccdcf8, 0x4a68a8, 0xd4e6ff, { hemi: 1.68 }), moults: lit(0x241c30, 0x0c0912, 0xdcd4e4, 0x6c6080, 0xeee4ff), larder: lit(0x2e1c10, 0x100906, 0xeed4bc, 0x8a6048, 0xffdcb4),
  tangle: lit(0x0e2a26, 0x050f0e, 0xccece0, 0x468878, 0xd0ffec), cloister: lit(0x241c44, 0x0b0818, 0xe4dcf8, 0x7464a8, 0xf0e8ff, { near: 32, far: 110 }), cells: lit(0x241a3a, 0x0c0814, 0xe0d4f4, 0x6e5c98, 0xf0e4ff), spindles: lit(0x2a1838, 0x0e0814, 0xe8d0f0, 0x7e5494, 0xffdcf4),
};
const MOOD_LOOM = lit(0x1e0e36, 0x080312, 0xe8d8fc, 0x7a58ac, 0xffe8c0, { near: 38, far: 128, hemi: 1.68, sunI: 1.1 });

/* ------------------------------------------------------------ what stands where ------------------------------------------------------------ */

const many = (n, make) => Array.from({ length: n }, (_, k) => make(k + 1));
/** Every model of the deep, each made the first time something asks for it. */
const RECIPES = {
  root: () => many(3, (s) => P.buildRootPillar(s)), wound: () => many(2, (s) => P.buildWoundPillar(s)), wallroot: () => many(4, (s) => P.buildRootWall(s)), web: () => many(4, (s) => P.buildWeb(s)), cocoon: () => many(4, (s) => P.buildCocoon(s)), hung: () => many(3, P.buildHungBundles), fall: () => many(3, P.buildSilkFall),
  eggs: () => many(3, (s) => P.buildEggs(s)), shroom: () => many(6, (s) => P.buildShrooms(s)), blue: () => [P.buildShrooms(3), P.buildShrooms(6, 2.6)], fern: () => many(3, P.buildFern), lint: () => many(4, P.buildLint), blocks: () => many(3, P.buildTempleBlocks), idol: () => many(2, P.buildIdol), lamp: () => many(2, P.buildSilkLamp),
  amber: () => many(4, (s) => P.buildAmber(s)), teeth: () => many(3, P.buildAmberTeeth), shell: () => many(2, P.buildShell), grass: () => many(3, P.buildReapedGrass), stook: () => many(2, P.buildStook), scythes: () => many(2, P.buildScythes),
  anchor: () => many(2, (s) => P.buildAnchor(s)), skep: () => [P.buildSkep(1), P.buildSkep(2, 1.2), P.buildSkep(3, 0.8)], comb: () => many(3, (s) => P.buildComb(s)), table: () => [P.buildHoneyTable(1)], nest: () => many(3, (s) => P.buildPaperNest(s)), paper: () => many(2, P.buildPaperComb),
  moon: () => many(3, (s) => P.buildMoonstone(s)), pupae: () => many(3, P.buildPupae), lily: () => many(2, P.buildLily), moult: () => [P.buildMoult(1), P.buildMoult(2, 1.4), P.buildMoult(3, 0.7)], bones: () => many(3, P.buildRemains), jars: () => many(3, P.buildLarderJars),
  tangle: () => many(3, (s) => P.buildTangle(s)), arch: () => many(2, P.buildSilkArch), cell: () => many(3, P.buildCell), hammock: () => many(2, P.buildHammock), wheel: () => [P.buildWheel()], spindle: () => many(4, P.buildSpindles), vats: () => many(3, P.buildVats), bales: () => many(3, P.buildBales),
  gate: () => many(2, P.buildGateRoot), sign: () => [P.buildSpiderSign()], rock: () => many(3, P.buildLoomShoulder),
};
const made = {};
const M = new Proxy({}, { get: (_, key) => (made[key] ||= RECIPES[key]()) });

function dress(h) {
  const R = h.room;
  const pours = [];
  let q = 0;
  const pick = (key) => M[key][q++ % M[key].length];
  const plain = (key, s = 1, sink = 0.06, turn = 0) => (x, y, z, yaw) => h.put(pick(key), x, y - sink, z, yaw + turn, s);
  /** A model with a light of its own in it. */
  const lit1 = (key, color, { s = 1, up = 1.2, r = 6, k = 0.8, halo = 1.6, dim = 0.2, turn = 0 } = {}) => (x, y, z, yaw) => {
    h.put(pick(key), x, y - 0.06, z, yaw + turn, s);
    h.lamp(x, up, z, color, r, k);
    h.halo(x, y + up, z, halo, color, dim, 0.12);
  };
  const lamp = (x, y, z, yaw) => {
    const n = q % 2;
    h.put(pick('lamp'), x, y - 0.04, z, yaw);
    const [lx, lz] = [x + Math.cos(yaw) * 0.68, z - Math.sin(yaw) * 0.68];
    h.lamp(lx, 2.3, lz, n ? SILK : HONEY, 8, 1.1);
    h.halo(lx, y + 2.24, lz, 1.7, n ? SILK : HONEY, 0.32, 0.1);
  };
  const eggs = (s = 1) => lit1('eggs', 0xc890ff, { s, up: 0.8, r: 5, k: 0.8, halo: 1.8, dim: 0.2 });
  const shrooms = (s = 1) => (x, y, z, yaw) => {
    const n = q % 6;
    h.put(pick('shroom'), x, y - 0.06, z, yaw, s);
    const color = [SPORE, 0xffd070, 0xb888ff][(n + 1) % 3] ?? SPORE;
    h.lamp(x, 1.4 * s, z, color, 6, 0.8);
    h.motes(x, y + 1.2 * s, z, { r: 0.9 * s, rise: 2.4, n: 9, color, size: 0.07, speed: 0.1, sway: 0.6 });
  };
  const ring = (room, turns, inset, r, fn, more) => turns.forEach((a) => h.stand(room, a, inset, r, fn, more));
  const S = Math.PI;
  const S2 = Math.PI / 2;

  /* the foot of the well: what light comes down it, and the two who have been waiting at the bottom */
  const O = R.door;
  ring(O, [-0.1, S + 0.1], 1.3, 0.8, plain('idol', 0.66), { solid: 0.7, gap: 0.2 });
  ring(O, [0.6, 2.54, -0.8, S + 0.8], 1.1, 0.6, plain('fern', 0.9), { solid: 0, gap: 0.2 });
  h.halo(O.x, h.sample(O.x, O.z) + 7, O.z, 5, 0xd8e8ff, 0.24, 0.05);
  h.lamp(O.x, 6, O.z, 0xd8e8ff, 10, 1.3);
  h.motes(O.x, h.sample(O.x, O.z) + 0.5, O.z, { r: 3.4, rise: 9, n: 60, color: 0xe4ecff, size: 0.06, speed: 0.04, sway: 0.8 });
  const Y = R.rootway;
  ring(Y, [-0.36, -2.78, 0.66, 2.48], 3.4, 1.6, plain('root', 1), { solid: 1.3, gap: 1 });
  ring(Y, [-1.0, -2.14], 2, 1.6, plain('blocks', 1), { solid: 1.3, gap: 0.6 });
  ring(Y, [-0.7, -2.46, 0.98, 2.16, 0.3, 2.86], 1.6, 0.9, shrooms(1), { solid: 0.6, gap: 0.4 });
  ring(Y, [-1.2, -1.94, 1.2, 1.94], 1.3, 0.6, lamp, { solid: 0.3, gap: 0.3 });
  ring(Y, [0.46, 2.66, -0.52, -2.62, 1.36, 1.78], 2.6, 0.9, plain('fern', 1.1), { solid: 0, gap: 0.3 });
  ring(Y, [-0.9, 2.3], 3.6, 1.1, plain('bones', 1.1), { solid: 0, gap: 0.3 });

  /* the Nursery and the Sporebed */
  const N = R.nursery;
  ring(N, [S, S + 0.5, S - 0.5, -1.2, 1.2, -1.9, 1.9, -0.7, 0.72], 1.5, 1.2, eggs(1.1), { solid: 0.9, gap: 0.3 });
  ring(N, [S + 0.25, S - 0.25], 3.4, 1, eggs(0.8), { solid: 0.7, gap: 0.4 });
  ring(N, [-1.55, 1.55, S + 0.74, S - 0.74], 1, 1.2, plain('hammock', 0.9, 0.04, S2), { solid: 0.8, gap: 0.2 });
  const B = R.sporebed;
  ring(B, [0, 0.55, -0.55, 1.15, -1.15, 1.75, -1.75, 2.3, -2.3], 1.7, 1.2, shrooms(1.35), { solid: 0.8, gap: 0.3 });
  ring(B, [0.28, -0.28, 0.85, -0.85, 1.45, -1.45], 3.4, 0.7, shrooms(0.7), { solid: 0.4, gap: 0.4 });
  h.motes(B.x, h.sample(B.x, B.z) + 0.5, B.z, { r: 8, rise: 4, n: 90, color: SPORE, size: 0.09, speed: 0.06, sway: 1.2 });

  /* the Silk Warrens: the brood's larder at every corner, and the Vine's old idol in the middle of it */
  const Z = R.warrens;
  h.put(M.idol[1], Z.x, h.sample(Z.x, Z.z) - 0.06, Z.z, 0, 1.15);
  h.solid(Z.x, Z.z, 1.5);
  h.hold(Z.x, Z.z, 1.8);
  h.lamp(Z.x, 3, Z.z, VINE, 12, 1.2);
  h.halo(Z.x, h.sample(Z.x, Z.z) + 3.4, Z.z, 3, VINE, 0.2, 0.08);
  for (let k = 0; k < 6; k++) h.set(Z.x + Math.cos(k * 1.047 + 0.5) * 5.6, Z.z + Math.sin(k * 1.047 + 0.5) * 5.6, 0.7, -k * 1.047, k % 2 ? eggs(0.7) : plain('cocoon', 0.8), { gap: 0, solid: 0.6 });
  for (let r = 0; r < 9; r++) for (let c = 0; c < 15; c++) {
    const [cx, cz] = [Z.x - 45 + c * 6 + 3, Z.z - 27 + r * 6 + 3];
    const n = hash3(c, r, 0, 83);
    const shut = (dx, dz) => !h.isOpen(Math.floor(cx + dx * 2.7), Math.floor(cz + dz * 2.7));
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (!(shut(a, 0) && shut(0, b)) || hash3(c * 2 + a, r * 2 + b, 1, 83) > 0.62) continue;
      h.set(cx + a * 1.3, cz + b * 1.3, 0.5, Math.atan2(-a, -b), n < 0.26 ? lamp : n < 0.62 ? plain('cocoon', 0.78) : n < 0.84 ? eggs(0.56) : plain('bones', 0.8), { gap: 0.9, solid: 0.45 });
    }
  }

  /* the Amber Pit and the Reaping Hall */
  const A = R.amberpit;
  ring(A, [S, S + 0.5, S - 0.5, S + 1.05, S - 1.05, -1.36, 1.36, -0.62, 0.62], 2, 1.7, lit1('amber', AMBER, { s: 1.15, up: 2, r: 9, k: 1.2, halo: 2.8, dim: 0.16 }), { solid: 1.4, gap: 0.8 });
  ring(A, [S + 0.25, S - 0.25, S + 0.78, S - 0.78, -1.0, 1.0], 3.6, 1.3, plain('teeth', 1), { solid: 1, gap: 0.8 });
  ring(A, [-1.72, 1.74], 4.6, 2.2, plain('shell', 0.9, 0.08, 0.8), { solid: 1.6, gap: 0.8 });
  ring(A, [2.5, -2.5, 0.36, -0.36], 5, 0.9, plain('bones', 1), { solid: 0, gap: 0.6 });
  const G = R.reapinghall;
  ring(G, [0, 0.36, -0.36, 0.74, -0.74, 1.12, -1.12, 1.5, -1.5, 1.9, -1.9, 2.3, -2.3], 1.7, 1.3, plain('grass', 1.25), { solid: 0.9, gap: 0.6 });
  ring(G, [0.18, -0.18, 0.56, -0.56, 1.32, -1.32], 4, 1, plain('grass', 0.95), { solid: 0, gap: 0.8 });
  ring(G, [0.94, -0.94, 2.1, -2.1], 3.6, 1.1, plain('stook', 1.1), { solid: 0.9, gap: 0.8 });
  ring(G, [0.55, -0.55, 1.7, -1.7], 2.2, 1, lit1('scythes', 0xc8ff70, { up: 3.6, r: 9, k: 1, halo: 2.2, dim: 0.14 }), { solid: 0.8, gap: 0.6 });

  /* the Weaver's Span: the warp of it goes up out of the drop, and the ropes over */
  const W = R.span;
  const deep = h.sample(W.x, W.z);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + 0.22;
    const [x, z] = [W.x + Math.cos(a) * 25.4, W.z + Math.sin(a) * 25.4];
    if (h.way(x, z) < 4.6) continue;
    h.put(pick('anchor'), x, deep - 6.4, z, a, 1.7);
    h.halo(x, deep - 4, z, 3.4, SILK, 0.16, 0.1);
  }
  for (const [hw, ...line] of V.bridges) for (let k = 0; k + 1 < line.length; k++) {
    const [[ax, az], [bx, bz]] = [line[k], line[k + 1]];
    const long = Math.hypot(bx - ax, bz - az);
    const yaw = Math.atan2(-(bz - az), bx - ax);
    for (const s of [-1, 1]) h.put(ropeOf(Math.round(long)), ax - ((bz - az) / long) * s * (hw + 0.25), deep - 0.1, az + ((bx - ax) / long) * s * (hw + 0.25), yaw);
  }
  for (let k = 0; k < 12; k++) {
    const a = k * 0.5236 + 0.26;
    h.set(W.x + Math.cos(a) * 16.4, W.z + Math.sin(a) * 16.4, 0.6, -a - S2, k % 3 ? plain('cocoon', 0.9) : lamp, { gap: 1.4, solid: 0.5 });
  }
  ring(W, [0.4, 0.8, 1.16, 1.98, 2.34, 2.74, -0.4, -0.8, -1.16, -1.98, -2.34, -2.74], 1.1, 1, (x, y, z, yaw) => (q % 3 ? plain('web', 0.85) : plain('cocoon', 1.1))(x, y, z, yaw), { solid: 0.8, gap: 0.2 });
  for (const s of [-1, 1]) h.motes(W.x + s * 25, deep - 5, W.z, { r: 7, rise: 16, n: 60, color: SILK, size: 0.1, speed: 0.05, sway: 1.4 });
  h.lamp(W.x, 4, W.z, SILK, 20, 0.7);
  h.group.add(mistSheet({ x: h.OX + W.x - 33, y: deep - 7, z: h.OZ + W.z - 33, w: 66, d: 66 }, { from: 0x1a1450, to: 0x8a78d8, k: 0.5 }, h.time, 'loomdeep-span-mist'));

  /* the west wing: the Apiary, the Honey Vault and the Paper Combs */
  const C = R.apiary;
  ring(C, [S, S + 0.34, S - 0.34, S + 0.72, S - 0.72, -1.2, 1.24, -0.64, 0.66], 2.2, 1.2, lit1('skep', HONEY, { s: 1.35, up: 1.6, r: 7, k: 0.8, halo: 2, dim: 0.14 }), { solid: 1.1, gap: 0.6 });
  ring(C, [S + 0.17, S - 0.17, S + 1.05, -0.9], 4.4, 1.1, plain('skep', 1.1), { solid: 0.9, gap: 0.8 });
  ring(C, [2.2, -0.34, 0.36], 2.2, 1.6, lit1('table', HONEY, { s: 1.15, up: 1.8, r: 7 }), { solid: 1.3, gap: 0.6 });
  ring(C, [-1.44, -1.84, 1.0, 1.96], 1.3, 0.6, lamp, { solid: 0.3, gap: 0.3 });
  ring(C, [2.52, -2.1], 2, 1.3, plain('jars', 1.1), { solid: 1.1, gap: 0.4 });
  for (const [x, z] of [[48, 247], [77, 273]]) {
    h.lamp(x, 1, z, HONEY, 10, 1.3);
    h.halo(x, h.sample(x, z) + 0.6, z, 4.6, HONEY, 0.14, 0.05);
  }
  for (const n of [0, 1, 2, 3]) h.motes(C.x + (n - 1.5) * 9, h.sample(C.x, C.z) + 1, C.z + (n % 2 ? 6 : -6), { r: 4, rise: 2.4, n: 26, color: 0xffd860, size: 0.08, speed: 0.4, sway: 1.8 });
  const J = R.honeyvault;
  ring(J, [S + 0.1, S - 0.6, 0.1, -0.7, 0.8, S + 0.7, 2.2], 1.4, 1.2, (x, y, z, yaw) => (q % 2 ? plain('jars', 1) : lit1('skep', HONEY, { up: 1.2, r: 6 }))(x, y, z, yaw), { solid: 1, gap: 0.3 });
  h.lamp(J.x, 3, J.z, HONEY, 11, 0.9);
  const X = R.combs;
  ring(X, [S, S + 0.44, S - 0.44, S + 0.92, S - 0.92, 0, 0.44, -0.44, 0.94, -0.94], 2, 1.6, plain('nest', 1.15), { solid: 1.4, gap: 0.8 });
  ring(X, [S + 0.22, S - 0.22, 0.22, -0.22, 0.7, -0.7, S + 0.68, S - 0.68], 5, 1.3, lit1('paper', 0xffd880, { up: 2, r: 6, k: 0.8 }), { solid: 0.9, gap: 0.8 });
  ring(X, [-1.3, -1.84, 1.3, 1.84], 1.4, 0.6, lamp, { solid: 0.3, gap: 0.3 });
  h.motes(X.x, h.sample(X.x, X.z) + 0.4, X.z, { r: 15, rise: 5, n: 90, color: 0xa89c88, size: 0.09, speed: 0.07, sway: 1.4 });

  /* the east wing: the Grotto, the Moults and the Larder */
  const D = R.grotto;
  ring(D, [0, 0.4, -0.4, 0.84, -0.84, 1.24, -1.24, 2.3, -2.3], 1.8, 1.4, lit1('moon', MOON, { s: 1.2, up: 2.4, r: 9, k: 1.2, halo: 2.6, dim: 0.18 }), { solid: 1, gap: 0.6 });
  ring(D, [0.2, -0.2, 0.62, -0.62, 1.8, -1.82], 3, 1.6, plain('pupae', 1.1), { solid: 1.2, gap: 0.6 });
  ring(D, [1.04, -1.04, 1.5, -1.5, 2.6, -2.6], 1.6, 0.9, plain('blue', 1), { solid: 0.6, gap: 0.3 });
  ring(D, [0.3, -0.3, 1.36, -1.36, 2.06, -2.06], 4.6, 0.9, plain('fern', 1.2), { solid: 0, gap: 0.6 });
  for (const [x, z] of [[255, 247], [282, 272]]) {
    for (let k = 0; k < 4; k++) h.put(pick('lily'), x + Math.cos(k * 1.7) * 2.4, h.sample(x, z) + 0.96, z + Math.sin(k * 1.7) * 2.4, k, 0.9);
    h.lamp(x, 1.4, z, 0xf0b0f0, 9, 1);
    h.halo(x, h.sample(x, z) + 1.6, z, 4, 0xe0a8f0, 0.14, 0.06);
  }
  for (const n of [0, 1, 2]) h.motes(D.x + (n - 1) * 11, h.sample(D.x, D.z) + 1.4, D.z + (n % 2 ? -7 : 5), { r: 5, rise: 3, n: 30, color: 0xe8f0ff, size: 0.12, speed: 0.14, sway: 2 });
  const U = R.moulthall;
  ring(U, [0.1, S - 0.2, -0.9, 0.95, S + 0.85, 2.1], 2.4, 1.5, plain('moult', 0.72), { solid: 1, gap: 0.3 });
  ring(U, [0.55, -0.4, S + 0.35, S - 0.66], 1, 0.6, lamp, { solid: 0.3, gap: 0.2 });
  const L = R.larder;
  ring(L, [0, 0.36, -0.36, S, S + 0.36, S - 0.36, 1.2, -1.2, 1.94, -1.94], 1.6, 2, plain('hung', 1.1), { solid: 1.6, gap: 0.6 });
  ring(L, [0.18, -0.18, S + 0.18, S - 0.18, 0.78, -0.78, S + 0.78, S - 0.78], 3.6, 0.8, plain('cocoon', 1.15), { solid: 0.7, gap: 0.6 });
  ring(L, [0.58, -0.58, S + 0.58, S - 0.58], 1.6, 1.3, plain('jars', 1.15), { solid: 1.1, gap: 0.3 });
  ring(L, [1.46, 1.7, -1.46, -1.7], 1.4, 0.6, lamp, { solid: 0.3, gap: 0.2 });
  ring(L, [1.0, -1.0, 2.2, -2.2], 4.4, 1.1, plain('bones', 1.1), { solid: 0, gap: 0.6 });
  for (const [x, z] of [[253, 166], [283, 166], [254, 192], [283, 191]]) h.lamp(x, 1, z, EMBERS, 9, 1);

  /* the Hundred Ways */
  const T = R.tangle;
  ring(T, [0, 0.5, -0.5, S, S + 0.5, S - 0.5, 0.96, -0.96, S + 0.96, S - 0.96], 3, 1.2, lit1('tangle', VINE, { s: 1.1, up: 2.6, r: 8, k: 0.8, halo: 2.4, dim: 0.14 }), { solid: 0.5, gap: 0.8 });
  ring(T, [0.25, -0.25, S + 0.25, S - 0.25, 0.74, -0.74, S + 0.74, S - 0.74, 1.24, -1.24], 1.1, 1.6, plain('web', 1.05), { solid: 1.2, gap: 0.3 });
  ring(T, [1.36, 1.8, -1.4, -1.8], 1.4, 0.6, lamp, { solid: 0.3, gap: 0.2 });
  for (const [x, z] of [[150, 160], [181, 161], [149, 185], [182, 184]]) h.motes(x, h.sample(T.x, T.z) - 4, z, { r: 2.6, rise: 9, n: 30, color: VINE, size: 0.09, speed: 0.08, sway: 0.8 });

  /* the Silk Cloister, the Sisters' Cells and the Spindle Room */
  const K = R.cloister;
  ring(K, [0.32, -0.32, S + 0.32, S - 0.32, 0.72, -0.72, S + 0.72, S - 0.72, 1.12, -1.1, 2.02, -2.04], 3.4, 2, (x, y, z, yaw) => {
    h.put(pick('arch'), x, y - 0.05, z, yaw);
    for (const s of [-1, 1]) h.solid(x + Math.cos(yaw) * s * 1.72, z - Math.sin(yaw) * s * 1.72, 0.55);
    h.halo(x, y + 5.3, z, 1.5, SILK, 0.2, 0.05);
  }, { solid: 0, gap: 0.3 });
  ring(K, [0.52, -0.52, S + 0.52, S - 0.52, 0.92, -0.92, S + 0.92, S - 0.92], 1.2, 0.6, lamp, { solid: 0.3, gap: 0.2 });
  ring(K, [1.3, 1.84, -1.34, -1.8], 1.6, 1, plain('idol', 0.9), { solid: 0.9, gap: 0.2 });
  const E = R.webcells;
  ring(E, [S, S + 0.62, S - 0.62, -1.2, 1.2, 2.0, -2.0], 1.1, 1.3, plain('cell', 1), { solid: 1, gap: 0.3 });
  ring(E, [S + 0.3, S - 0.3], 3.6, 1.1, plain('hammock', 0.9), { solid: 0.6, gap: 0.4 });
  h.lamp(E.x, 3, E.z, SILK, 11, 0.8);
  const F = R.spindles;
  ring(F, [0, 0.62, -0.62, 1.2, -1.2, 2.0, -2.0], 1.4, 1.5, (x, y, z, yaw) => [plain('vats', 0.8), plain('spindle', 1), plain('bales', 1)][q % 3](x, y, z, yaw), { solid: 1.2, gap: 0.2 });
  ring(F, [0.3, -0.3], 3.6, 1, plain('wheel', 1), { solid: 0.8, gap: 0.4 });
  h.lamp(F.x, 3, F.z, 0xffa8e8, 11, 0.8);

  /* the Loom */
  seat(h);
  const Q = R.loom;
  ring(Q, [0.05, 0.42, 0.8, S - 0.05, S - 0.42, S - 0.8, -0.34, S + 0.34], 3.2, 1.3, plain('wound', 1.15), { solid: 1.1, gap: 1 });
  ring(Q, [0.24, 0.62, S - 0.24, S - 0.62, -0.14, S + 0.14, 1.06, S - 1.06], 2, 1.3, (x, y, z, yaw) => [plain('spindle', 1.4), plain('bales', 1.3), plain('vats', 1.1)][q % 3](x, y, z, yaw), { solid: 1.2, gap: 0.8 });
  ring(Q, [0.32, S - 0.32, 0.92, S - 0.92, -0.05, S + 0.05, 1.2, S - 1.2], 5, 0.7, lamp, { solid: 0.3, gap: 0.8 });
  ring(Q, [-0.52, S + 0.52, 0.52, S - 0.52], 1.6, 1, plain('cocoon', 1.6), { solid: 0.9, gap: 0.6 });

  /* the ways between */
  V.tunnels.forEach(([a, b, hw], t) => {
    const [from, to] = [R[a], R[b]];
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    const [ux, uz] = [(to.x - from.x) / long, (to.z - from.z) / long];
    for (let s = 6, k = 0; s < long - 6; s += 4.6, k++) {
      const side = (k + t) % 2 ? 1 : -1;
      const x = from.x + ux * s - uz * side * (hw - 0.8);
      const z = from.z + uz * s + ux * side * (hw - 0.8);
      if (!h.isOpen(Math.floor(x), Math.floor(z)) || V.rooms.some((r) => (r.box ? Math.abs(x - r.x) < r.box[0] + 1 && Math.abs(z - r.z) < r.box[1] + 1 : Math.hypot(x - r.x, z - r.z) < r.r + 1))) continue;
      h.set(x, z, 0.55, Math.atan2(uz * side, -ux * side), [lamp, eggs(0.5), plain('cocoon', 0.76), shrooms(0.6)][k % 4], { gap: 0.9, solid: 0.4 });
    }
  });
  for (const [room, k, color] of [[Y, 0.5, SILK], [N, 0.6, 0xd8a0ff], [B, 0.7, SPORE], [Z, 0.5, SILK], [A, 0.8, AMBER], [G, 0.6, 0xd8f070], [W, 0.5, 0x9a90ff], [C, 0.8, HONEY], [X, 0.5, 0xf0d8a8], [D, 0.8, MOON], [U, 0.5, SILK], [L, 0.6, EMBERS], [T, 0.6, VINE], [K, 0.7, SILK], [E, 0.5, SILK], [F, 0.5, 0xffa8e8], [Q, 0.8, 0xd8a8ff]]) h.shed(room.x, room.z, color, (room.box ? Math.max(...room.box) : room.r) * 1.2, k);
  // Thread, husks and what fell out of the bundles: nothing a hunter trips on.
  for (const room of V.rooms) for (let k = 0; k < Math.round((room.box ? room.box[0] * room.box[1] * 1.3 : room.r * room.r) / 55); k++) {
    const a = hash3(k, room.x, 1, 87) * 6.283;
    const o = Math.sqrt(hash3(k, room.z, 2, 87)) * room.r * 0.9;
    h.set(room.x + Math.cos(a) * o, room.z + Math.sin(a) * o, 0.8, k, (x, y, z, yaw) => h.put(pick('lint'), x, y + 0.01, z, yaw, 1.2), { solid: 0, gap: 0 });
  }
  // What the hives and the Larder run with, down the wall behind each pool.
  for (const [x, z] of [[48, 247], [77, 273], [253, 166], [283, 166]]) for (const s of [-1, 1]) pours.push({ x: h.OX + x + s * 1.6, y: h.sample(x, z) + 0.9, z: h.OZ + z, yaw: s, w: 0.5, h: 7, out: 0.2 });
  h.group.add(pourSheet(pours, 'ichor', h.time, 'loomdeep-pours'));
}
const ropes = {};
/** A rope post whose rope reaches the next, `far` metres on. */
const ropeOf = (far) => (ropes[far] ||= P.buildRopePost(far));

/** The Loom with its cloth on it, and the light that comes through what is not woven yet. */
function seat(h) {
  const { x, z } = LOOM;
  const y = h.sample(x, z + 8);
  h.one('loomdeep-loom', P.buildLoom(), x, y - 0.08, z);
  for (let dx = -8; dx <= 8.1; dx += 1.6) for (const dz of [-0.6, 0.9]) h.solid(x + dx, z + dz, 1);
  h.hold(x, z, 8.6);
  h.hold(x - 7, z, 4);
  h.hold(x + 7, z, 4);
  h.halo(x, y + 10, z - 1, 9, SILK, 0.36, 0.05);
  h.halo(x, y + 5, z + 1.4, 7, 0xffd890, 0.16, 0.1);
  h.lamp(x, 7, z + 6, 0xe0b8ff, 18, 1.5);
  h.lamp(x, 3, z + 4, 0xffd890, 12, 1.1);
  h.motes(x, y + 3, z + 0.6, { r: 6, rise: 9, n: 80, color: 0xffe8b0, size: 0.08, speed: 0.05, sway: 0.7 });
}

/** What stands out of the walls: roots and silk everywhere, and comb, amber or web where the room is made of it. */
function walls(h, s) {
  const tall = s.h - s.base;
  if (s.kind === 'warrens') return;
  const at = (key, k, y, out = 0, scale = 1) => h.put(M[key][k % M[key].length], s.x + s.nx * out, s.base + y, s.z + s.nz * out, s.yaw, scale);
  const pick = Math.floor(s.v * 97);
  const waxy = s.kind === 'apiary' || s.kind === 'combs';
  if (tall > 4 && s.nz > 0.2 && s.n < 0.3 && s.room(s.x, s.z, 3.4)) {
    if (waxy && s.v < 0.62) {
      at('comb', pick, 0, -0.1, 0.9);
      h.shed(s.x + s.nx * 2, s.z + s.nz * 2, HONEY, 5, 0.7);
    } else if (s.v < 0.5) at('fall', pick, Math.min(tall, 7), 0.1, 1.1);
    else at('wallroot', pick, -0.1, -0.2, Math.min(1.1, tall / 6));
  } else if (tall > 3 && s.n < 0.42 && s.room(s.x, s.z, 3)) at(s.v < 0.5 ? 'wallroot' : 'rock', pick, -0.1, s.v < 0.5 ? -0.3 : -0.2, s.v < 0.5 ? Math.min(0.9, tall / 6.4) : 0.9);
  else if (s.n > 0.94 && s.room(s.x, s.z, 2.4)) {
    at('shroom', pick, -0.1, 0.5, 0.5);
    h.shed(s.x + s.nx, s.z + s.nz, [SPORE, 0xffd070, 0xb888ff][pick % 3], 4, 0.7);
  }
}

/* ------------------------------------------------------------ the stone ------------------------------------------------------------ */

const boss = V.rooms.find((r) => r.id === 'loom');
const MAZE = V.rooms.find((r) => r.id === 'warrens');
/** The rock is a cave's, low on the camera's side; the warrens' walls are never over a hunter's sight; round the Loom it goes up into the dark. */
function rise({ x, z, cavern }, foot, shelf) {
  if (Math.abs(x + 0.5 - MAZE.x) < MAZE.box[0] && Math.abs(z + 0.5 - MAZE.z) < MAZE.box[1]) return foot - 0.3;
  const out = Math.hypot(x + 0.5 - boss.x, z + 0.5 - boss.z) - boss.r;
  if (out < 14 && z < boss.z + 8) {
    const back = Math.max(0, Math.min(1, (boss.z + 8 - z) / 26));
    return foot + shelf * Math.max(0, Math.round(1.6 + back * (out < 2 ? 3.4 : out < 4.4 ? 6 : 9) + vnoise(x * 0.24, z * 0.24, 81) * 2.2));
  }
  return foot + shelf * shelvesAt(cavern, x, z, { seed: 81, climb: 1.25 });
}

const C = Object.fromEntries(Object.entries({
  rock: 0x544c68, rock2: 0x463f5a, rock3: 0x665e7c, silk: 0xa49cbc, silk2: 0xc2bcd4, loam: 0x483c38, moss: 0x445a3c, mould: 0x3c5654, amber: 0x7a5630, grass: 0x6c6a38, wax: 0x9a7434, wax2: 0xb89248, paper: 0x7e7466, paper2: 0x968c7c, blue: 0x46587e, blue2: 0x5a7096,
  dark: 0x443640, vine: 0x3e6054, tile: 0x8a84a0, jade: 0x5a8a7c, cloth: 0x5e4a80, black: 0x030306, bed: 0x5a3c14, pool: 0x24385a,
}).map(([k, v]) => [k, lin(v)]));
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const FLOORS = {
  well: [TILE.STONE, C.tile, C.moss], rootway: [TILE.DIRT, C.loam, C.moss], nursery: [TILE.SAND, C.silk, C.silk2], sporebed: [TILE.DIRT, C.mould, C.moss], warrens: [TILE.SAND, C.silk, C.rock3], amber: [TILE.STONE, C.amber, C.rock], reaping: [TILE.DIRT, C.grass, C.moss],
  span: [TILE.SAND, C.silk, C.silk2], apiary: [TILE.SAND, C.wax, C.wax2], combs: [TILE.SAND, C.paper, C.paper2], grotto: [TILE.STONE, C.blue, C.blue2], moults: [TILE.SAND, C.rock3, C.silk], larder: [TILE.STONE, C.dark, C.rock2], tangle: [TILE.DIRT, C.vine, C.mould],
  cloister: [TILE.SAND, C.tile, C.jade], cells: [TILE.SAND, C.tile, C.silk], spindles: [TILE.SAND, C.tile, C.cloth], loom: [TILE.SAND, C.cloth, C.tile], way: [TILE.DIRT, C.rock2, C.rock3],
};
/** A drop of the deep itself: one of its hollows, less the island and the ropes over it. */
const dropAt = (x, z) => V.hollows.some(([kind, hx, hz, r]) => kind === 5 && Math.hypot(x - hx, z - hz) < r) && !V.islands.some(([ix, iz, r]) => Math.hypot(x - ix, z - iz) < r)
  && !V.bridges.some(([hw, ...line]) => line.some(([bx, bz], k) => {
    if (!k) return false;
    const [ax, az] = line[k - 1];
    const t = clamp01(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2));
    return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) < hw;
  }));
function paint({ x, z, open, foot, wet, hedge, kind, up, n, patch }) {
  if (wet === 5) return { tile: TILE.OBSIDIAN, rgb: C.black, gain: 0 };
  if (wet) return { tile: TILE.GRAVEL, rgb: wet === 2 ? C.bed : C.pool, gain: 0.7 };
  if (hedge) return { tile: TILE.ASH, rgb: mix3(C.silk, C.silk2, n), gain: 1.1 };
  if (!open) {
    const rgb = mix3([C.rock, C.rock2, C.rock3][Math.floor(vnoise(x * 0.11, z * 0.11, 82) * 2.99)], C.silk, clamp01(patch * 2 - 1.1) * (up < 4 ? 0.8 : 0.4));
    return { tile: n > 0.5 ? TILE.DARK_STONE : TILE.STONE, rgb: rgb.map((c) => c * (0.88 + n * 0.12)), gain: 1.25 };
  }
  const [ground, a, b] = FLOORS[kind];
  let rgb = mix3(a, b, clamp01(patch * 1.8 - 0.4));
  if (foot) rgb = mix3(rgb, C.silk, 0.4);
  // The rock goes down in columns under the brink of a drop, out of the light.
  const brink = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dz]) => dropAt(x + 0.5 + dx, z + 0.5 + dz));
  if (brink) rgb = rgb.map((c) => c * 0.4);
  const tile = brink ? TILE.ASH : ground;
  return { tile, rgb: rgb.map((c) => c * (0.88 + n * 0.12)), gain: 1.3 };
}

const far = (id) => {
  const r = V.rooms.find((o) => o.id === id);
  return r.box ? `box(L, vec2(${r.x.toFixed(1)}, ${r.z.toFixed(1)}), vec2(${r.box[0].toFixed(1)}, ${r.box[1].toFixed(1)}))` : `(length(L - vec2(${r.x.toFixed(1)}, ${r.z.toFixed(1)})) - ${r.r.toFixed(1)})`;
};
const HEAD = `
  float box(vec2 p, vec2 c, vec2 h){ return max(abs(p.x - c.x) - h.x, abs(p.y - c.y) - h.y); }
  /** Uneven ground, light and dark running into one another. */
  float soft(vec2 p){ return vn(p) * 0.6 + vn(p * 2.3 + 7.0) * 0.28 + vn(p * 5.1 + 3.0) * 0.12; }
  float among(float lo, float hi, float x){ return smoothstep(lo, hi, x); }
  // A spider's web about nothing: n rays, rounds every g, each hanging in toward the middle between its rays.
  float spun(vec2 v, float n, float g, float w){ float d = length(v); float a = atan(v.y, v.x) / 6.28318 * n; float k = abs(a - floor(a + 0.5)); float u = k * 2.0;
    float s = d / (1.0 - 0.17 * u * (2.0 - u)); return max(step(k * 6.28318 / n * d, w), step(abs(fract(s / g) - 0.5) * g, w * 0.7) * step(g * 0.5, d)); }
  // Webs strewn over a face, no two alike, in squares of s; each has lost a piece.
  float webs(vec2 p, float s, float most){ vec2 c = floor(p / s); float id = h21(c + 0.7); if (id > most) return 0.0;
    vec2 v = p - (c + 0.5 + (vec2(h21(c + 3.0), h21(c + 7.0)) - 0.5) * 0.3) * s; float r = s * (0.28 + id / most * 0.18); float turn = h21(c + 9.0) * 6.28318;
    v = vec2(v.x * cos(turn) - v.y * sin(turn), v.x * sin(turn) + v.y * cos(turn));
    return smoothstep(r, r * 0.86, length(v)) * among(0.26, 0.4, vn(p * 0.9 + id * 9.0)) * spun(v, 11.0 + floor(h21(c + 5.0) * 5.0), 0.3, 0.017); }
  // Single threads lying as they fell, s to the metre.
  float strands(vec2 p, float s){ vec2 q = p + (vec2(vn(p * 0.4), vn(p * 0.4 + 9.0)) - 0.5) * 2.6; float w = 0.011 * s;
    float a = step(abs(fract((q.x * 0.9 + q.y * 0.4) * s) - 0.5), w) * among(0.5, 0.64, vn(q * 0.6 + 3.0)); float b = step(abs(fract((q.y * 0.9 - q.x * 0.3) * s * 0.8) - 0.5), w * 0.8) * among(0.54, 0.68, vn(q * 0.6 + 17.0));
    return max(a, b); }
  // Points of light, s squares to the metre, one in so many of them lit; each breathes in its own time.
  float spores(vec2 p, float s, float most){ vec2 q = p * s; vec2 c = floor(q); float id = h21(c); if (id > most) return 0.0;
    float d = length(fract(q) - 0.5 - (vec2(h21(c + 3.0), h21(c + 7.0)) - 0.5) * 0.5); return (smoothstep(0.13, 0.05, d) + 0.3 * smoothstep(0.26, 0.0, d)) * (0.55 + 0.45 * sin(uTime * 1.1 + h21(c + 5.0) * 40.0)); }
  // The weavers' band: hems, lozenges in their rings, teeth between them, all of it ribbed. v runs 0 to 1 across it.
  vec3 weave(float u, float v){ float e = abs(v - 0.5); float f = abs(fract(u) - 0.5) * 2.0; float d = f + e * 1.5; float t = (1.0 - f) * 0.9 + (0.41 - e) * 2.0;
    vec3 c = e > 0.46 ? vec3(0.2, 0.05, 0.3) : e > 0.41 ? vec3(0.62, 0.4, 0.08) : d < 0.14 ? vec3(0.13, 0.035, 0.24) : d < 0.38 ? vec3(0.8, 0.52, 0.12) : d < 0.46 ? vec3(0.13, 0.035, 0.24) : d < 0.6 ? vec3(0.42, 0.34, 0.6) : t < 0.34 ? vec3(0.62, 0.4, 0.08) : d > 1.06 ? vec3(0.03, 0.17, 0.13) : vec3(0.13, 0.035, 0.24);
    return c * (0.84 + 0.16 * step(0.5, fract(v * 14.0))); }
  // Six-sided cells: how near the wall of one, and which it is.
  vec2 cells(vec2 p, float s){ vec2 r = vec2(1.0, 1.732) * s; vec2 h = r * 0.5; vec2 a = mod(p, r) - h; vec2 b = mod(p - h, r) - h; vec2 g = dot(a, a) < dot(b, b) ? a : b; vec2 id = p - g;
    vec2 q = abs(g); return vec2(max(q.x, q.x * 0.5 + q.y * 0.866) / (s * 0.5), h21(floor(id * 4.0 + 0.5))); }`;
const RING = LOOMDEEP_KIT.ring;
const SKIN = `
  vec2 L = vW.xz - vec2(${V.ox.toFixed(1)}, ${V.oz.toFixed(1)});
  float maze = ${far('warrens')}; float waxen = min(${far('apiary')}, ${far('honeyvault')}); float paper = ${far('combs')}; float amber = ${far('amberpit')}; float moon = ${far('grotto')};
  float sister = min(${far('cloister')}, min(${far('webcells')}, ${far('spindles')})); float loom = ${far('loom')}; float span = ${far('span')};
  vec3 thread = vec3(0.17, 0.155, 0.24) * (0.5 + heat);
  if (kind > 0.5 && kind < 1.5) {
    float below = smoothstep(0.0, -9.0, p.y);
    if (maze < 1.0) {
      // Silk walls: sheet over sheet drawn round them on the slant, and what has been put by behind it.
      float lie = p.y * 0.9 + p.x * 0.1 + sin(p.x * 0.55) * 0.3 + (vn(p * 0.45) - 0.5) * 1.5; float f = fract(lie);
      dark = 0.3 * smoothstep(0.2, 0.0, f) + 0.08 * soft(p * vec2(0.6, 1.6)) + 0.1 * step(abs(fract(lie * 6.0 + vn(p * 1.4)) - 0.5), 0.07); col += thread * (0.4 * smoothstep(0.7, 1.0, f) + 0.2);
      float hung = floor(p.x / 5.0); vec2 v = vec2(fract(p.x / 5.0) - 0.5, (p.y - 1.35) / 5.0); float body = length(v * vec2(2.5 + v.y * 2.0, 1.0));
      if (h21(vec2(hung, 2.0)) > 0.6) { float in_ = smoothstep(0.21, 0.15, body); dark = max(dark, in_ * (0.42 + 0.16 * step(0.5, fract(p.y * 3.2 + p.x * 0.9 + vn(p) * 0.6)))); }
      float w = webs(p + vec2(0.0, 0.8), 3.0, 0.6); dark = max(dark, 0.3 * w); col += thread * w * 1.3 + thread * strands(p, 1.1) * 0.8;
      float hem = smoothstep(0.5, 0.0, p.y); dark = max(dark, 0.3 * hem);
    } else {
      float bed = p.y + (vn(p * 0.3) - 0.5) * 2.4; float f = fract(bed / 1.5); dark = 0.4 * smoothstep(0.07, 0.0, abs(f - 0.5)) + 0.24 * among(0.42, 0.8, soft(vec2(p.x * 0.4, bed * 1.1)));
      if (min(waxen, paper) < 3.0 && p.y > 0.4) {
        // Comb grown over the rock, the walls of its cells catching what light there is.
        vec2 h = cells(p, waxen < paper ? 0.52 : 0.4); float on = among(0.42, 0.54, vn(p * 0.24 + 5.0)); float pit = smoothstep(0.84, 0.68, h.x); vec3 full = waxen < paper ? vec3(0.62, 0.3, 0.03) : vec3(0.2, 0.17, 0.1);
        dark = mix(dark, mix(0.12, 0.74, pit), on); col += on * mix(full * 0.34 * (0.4 + heat), full * step(0.6, h.y) * (0.5 + 0.3 * smoothstep(0.6, 0.0, h.x) + 0.14 * sin(uTime * 0.6 + h.y * 30.0)), pit);
      } else if (amber < 3.0) { float v = abs(vn(p * 0.34 + 2.0) - 0.5) / (0.6 + vn(p * 0.8) * 0.9); dark = max(dark, 0.8 * smoothstep(0.052, 0.03, v)); col += mix(vec3(0.5, 0.17, 0.01), vec3(1.0, 0.5, 0.08), smoothstep(0.03, 0.0, v)) * smoothstep(0.036, 0.018, v) * (0.6 + 0.2 * sin(uTime * 0.5 + p.x)); }
      else if (moon < 3.0) { col += vec3(0.2, 0.36, 0.7) * spores(p, 1.6, 0.16) + vec3(0.04, 0.08, 0.18) * web(p * 0.6, uTime * 0.4) * smoothstep(4.5, 0.0, p.y); }
      if (min(sister, loom) < 2.0 && p.y > 1.4 && p.y < 5.6) {
        // Hung with their own work, band over band, in folds and frayed at the foot.
        float panel = floor(p.x / 3.4); float x = fract(p.x / 3.4) - 0.5; float fray = 1.7 + vn(vec2(panel, 1.0)) * 1.1 - 0.3 * step(0.4, fract(p.x * 6.0)) * vn(vec2(floor(p.x * 6.0), 4.0));
        float hang = step(0.34, h21(vec2(panel * 7.1, 3.0))) * step(abs(x), 0.44) * step(fray, p.y); float fold = 0.72 + 0.28 * sin(p.x * 5.6 + sin(p.y * 0.7));
        dark = mix(dark, 0.96, hang); col = mix(col, weave(p.x / 0.98 + floor(p.y / 0.98) * 0.5, fract(p.y / 0.98)) * (0.24 + heat * 0.5) * fold, hang);
      }
      float w = webs(p + vec2(1.0, 0.4), 4.2, 0.46); dark = max(dark, 0.2 * w); col += thread * w;
      // Old silk hanging down it, and heaped along its foot.
      float drape = among(0.52, 0.74, vn(vec2(p.x * 1.4, p.y * 0.1 + 3.0))) * among(0.3, 0.7, vn(vec2(p.x * 9.0, p.y * 0.3))) * smoothstep(0.2, 2.6, p.y); dark = max(dark, 0.14 * drape); col += thread * drape * 0.5;
      float foot = smoothstep(1.1, 0.1, p.y + vn(vec2(p.x * 0.7, 2.0)) * 0.9) * step(0.0, p.y); col += thread * foot * (0.3 + 0.4 * soft(p * vec2(1.0, 2.4)));
      if (p.y < 0.0) col += thread * among(0.5, 0.8, vn(vec2(p.x * 2.6, p.y * 0.14))) * smoothstep(-4.5, 0.0, p.y) * 0.9;
    }
    dark = mix(dark, 1.0, below); col *= 1.0 - below;
  } else if (kind > 1.5) {
    if (maze < 0.5) {
      // The top of a silk wall: threads laid along and across it, thick as felt.
      vec2 q = L + vec2(vn(L * 0.7), vn(L * 0.7 + 9.0)) * 0.8; float t = among(0.5, 0.8, vn(q * vec2(9.0, 0.8))) + among(0.52, 0.8, vn(q * vec2(0.8, 9.0) + 4.0)); dark = 0.26 * among(0.44, 0.76, soft(q * 0.8)); col += thread * (t * 0.5 + strands(L, 1.2) * 0.5);
    } else dark = 0.34 * among(0.4, 0.76, soft(L * 0.7));
    float w = webs(L, maze < 0.5 ? 3.4 : 4.6, maze < 0.5 ? 0.5 : 0.4); dark = max(dark, 0.2 * w); col += thread * w;
  } else {
    float wear = vn(L * 0.32); float ground = min(min(loom, waxen), min(sister, min(amber, span))) < 1.0 ? soft(L * 0.5) : 0.0; float earthy = min(min(${far('rootway')}, ${far('sporebed')}), min(${far('reapinghall')}, moon)); float spill = min(${far('larder')}, ${far('moulthall')});
    if (loom < 1.0) {
      // The rug before the Loom: rounds of her bands about the sign, and the threads she feels everyone's feet through.
      vec2 v = L - vec2(${(RING.x - V.ox).toFixed(1)}, ${(RING.z - V.oz).toFixed(1)}); float r = length(v); float a = atan(v.x, -v.y);
      vec2 g = abs(fract(L / 1.4) - 0.5); dark = 0.2 * h21(floor(L / 1.4)) + 0.12 * ground + 0.34 * step(0.474, max(g.x, g.y));
      float b = floor(r / 2.7); float f = fract(r / 2.7); float worn = among(0.2, 0.25, vn(L * 0.5 + 8.0) * 0.8 + vn(L * 3.0) * 0.2) * step(r, 21.6);
      if (r > 5.4) { float turns = floor((b + 0.5) * 2.7 * 6.28318 / 2.2 + 0.5); float u = a / 6.28318 * turns;
        vec3 plain = mix(vec3(0.1, 0.03, 0.19), vec3(0.17, 0.06, 0.3), step(0.5, fract(u * 3.0 + r))) + vec3(0.3, 0.19, 0.04) * step(abs(abs(f - 0.5) - 0.4), 0.018) + vec3(0.34, 0.22, 0.05) * step(length(vec2((fract(u * 1.5) - 0.5) * 1.5, f - 0.5)), 0.075);
        vec3 rug = (mod(b, 2.0) < 0.5 ? weave(u, f) : plain) * (0.42 + heat * 0.7) * (0.86 + 0.14 * step(0.5, fract(r * 7.0))) * (0.8 + 0.3 * wear); dark = mix(dark, 0.97, worn); col = mix(col, rug, worn); }
      float w = spun(v, 16.0, 2.7, 0.045); float beat = smoothstep(0.86, 1.0, sin(r * 0.42 - uTime * 1.7));
      float felt = w * step(r, 24.0); dark = max(dark, 0.6 * felt); col += mix(vec3(0.24, 0.17, 0.42), vec3(1.0, 0.74, 0.34), beat) * (0.3 + beat * 0.8) * felt;
      if (r < 5.4) { dark = 0.96; vec2 q = vec2(abs(v.x), v.y); float back = length((q - vec2(0.0, 1.05)) * vec2(1.0, 0.76)); float head = length(q + vec2(0.0, 0.85)); float body = min(back - 1.1, head - 0.66);
        float leg = 9.0; for (int i = 0; i < 4; i++) { float t = -0.95 + float(i) * 0.62; vec2 e = vec2(cos(t), sin(t)); vec2 k = vec2(2.5, 0.2) * vec2(e.x, 1.0) + vec2(0.0, e.y * 1.7); vec2 pa = q - vec2(0.3, -0.3); vec2 ba = k - vec2(0.3, -0.3); float n = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); leg = min(leg, length(pa - ba * n) - 0.17 + n * 0.04);
          vec2 m = vec2(e.x * 3.7 + 0.4, e.y * 3.9); pa = q - k; ba = m - k; n = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); leg = min(leg, length(pa - ba * n) - 0.14 + n * 0.1); leg = min(leg, length(q - k) - 0.2); }
        // Worked in gold on a dark ground, the thread of it running one way on her back and another down her legs.
        vec3 gold = vec3(0.95, 0.62, 0.2) * (0.5 + 0.14 * sin(uTime * 0.8)); float line = 0.76 + 0.24 * step(0.5, fract((back < 1.1 ? back * 7.0 : head < 0.66 ? head * 7.0 : (q.x + q.y) * 6.0)));
        col = vec3(0.05, 0.012, 0.1) * (0.8 + 0.2 * step(0.5, fract(r * 7.0))); float sd = min(body, leg); col = mix(col, vec3(0.2, 0.08, 0.32), step(sd, 0.12)); col = mix(col, gold * line, step(sd, 0.0));
        float mark = length((q - vec2(0.0, 1.05)) * vec2(1.0, 0.7)); col = mix(col, vec3(0.62, 0.4, 0.95) * (0.7 + 0.3 * sin(uTime * 0.8)), step(mark, 0.42)); col = mix(col, vec3(0.1, 0.03, 0.19), step(abs(mark - 0.5), 0.05)); col = mix(col, gold, step(abs(r - 4.95), 0.05) + step(abs(r - 5.2), 0.09)); }
    } else if (span < 1.0) {
      // The floor of web in the middle of the drop: felted underfoot, rays and rounds on it, her band about it.
      vec2 v = L - vec2(165.0, 260.0); float r = length(v); dark = 0.18 * among(0.36, 0.8, soft(L * 0.8)); col += thread * strands(L, 1.4) * 0.7;
      if (r < 18.4) { float w = spun(v, 24.0, 1.1, 0.042); float b = step(abs(r - 12.0), 1.0); dark = max(0.24 + 0.24 * ground, 0.4 * w); col += vec3(0.3, 0.27, 0.44) * w * (0.5 + heat);
        dark = mix(dark, 0.96, b); col = mix(col, weave(atan(v.y, v.x) / 6.28318 * 34.0, (r - 11.0) * 0.5) * (0.36 + heat * 0.6) * (0.8 + 0.3 * wear), b); col += vec3(0.5, 0.4, 0.9) * w * smoothstep(0.9, 1.0, sin(r * 0.6 - uTime * 2.0)) * 0.5; }
      else { float along = among(0.4, 0.7, vn(vec2(L.x * 0.5 + L.y * 0.3, (L.y - L.x * 0.6) * 3.0))); dark = max(dark, 0.24 * along); col += thread * webs(L, 3.4, 0.6); }
      col += thread * smoothstep(1.4, 0.0, way) * 0.4;
    } else if (waxen < 1.0) {
      // Comb laid for a floor: some of it empty, some capped, some full to the brim.
      vec2 h = cells(L, 1.3); float on = among(0.26, 0.34, vn(L * 0.2 + 3.0) * 0.86 + vn(L * 2.0) * 0.14); float pit = smoothstep(0.9, 0.8, h.x); float bowl = smoothstep(0.86, 0.3, h.x); vec3 wall = vec3(0.12, 0.07, 0.015) * (0.5 + heat);
      float shut = step(0.44, h.y) * step(h.y, 0.8); float full = step(0.8, h.y); dark = mix(0.24 * ground, pit * mix(0.62 - 0.16 * bowl, 0.2 + 0.12 * smoothstep(0.5, 0.0, h.x), shut), on);
      col += on * mix(wall * smoothstep(0.88, 0.98, h.x), full * vec3(0.72, 0.34, 0.03) * (0.2 + 0.2 * bowl + 0.06 * sin(uTime * 0.7 + h.y * 50.0)), pit) + wall * 0.7 * shut * on * smoothstep(0.62, 0.7, h.x) * smoothstep(0.8, 0.72, h.x);
    } else if (paper < 1.0) {
      // Paper, leaf over leaf, each leaf's edge standing off the one below; cells where it has been built on.
      float w = L.y * 0.6 + sin(L.x * 0.35) * 0.9 + vn(L * 0.4) * 2.0 + vn(L * 2.2) * 0.12; float f = fract(w); dark = 0.42 * smoothstep(0.2, 0.0, f) * smoothstep(0.0, max(fwidth(w), 0.0001) * 1.6, f) + 0.1 * h21(vec2(floor(w), 1.0)) + 0.14 * among(0.4, 0.8, vn(vec2(w * 7.0, L.x * 0.4))); col += vec3(0.05, 0.045, 0.035) * smoothstep(0.9, 1.0, f) * (0.5 + heat);
      vec2 h = cells(L, 0.7); float on = among(0.6, 0.66, vn(L * 0.2 + 4.0) * 0.88 + vn(L * 1.6) * 0.12); dark = mix(dark, 0.08 + 0.68 * smoothstep(0.86, 0.72, h.x) - 0.14 * step(0.7, h.y), on); col += on * vec3(0.3, 0.2, 0.06) * step(0.93, h.y) * smoothstep(0.7, 0.2, h.x);
    } else if (amber < 1.0) {
      // Resin that ran in the cracks and set, thick here and thin there.
      float v = abs(vn(L * 0.26 + 6.0) - 0.5) / (0.5 + vn(L * 0.7 + 3.0) * 1.1); dark = max(0.28 * among(0.4, 0.76, ground), 0.8 * smoothstep(0.04, 0.024, v)); col += mix(vec3(0.6, 0.2, 0.01), vec3(1.0, 0.56, 0.1), smoothstep(0.024, 0.0, v) * (0.5 + 0.5 * vn(L * 1.2 + uTime * 0.1))) * smoothstep(0.028, 0.014, v) * 0.75 + vec3(0.12, 0.04, 0.0) * smoothstep(0.12, 0.02, v);
      float drip = spores(L, 0.7, 0.2); col += vec3(0.5, 0.2, 0.02) * drip * 0.4;
    } else if (sister < 1.0) {
      vec2 g = abs(fract(L / 2.4) - 0.5); float lz = g.x + g.y; vec2 c = floor(L / 2.4); dark = max(0.4 * step(0.486, max(g.x, g.y)), 0.4 * step(lz, 0.27) * step(0.3, h21(c))) + 0.16 * among(0.44, 0.8, ground) + 0.06 * h21(c + 4.0); col += vec3(0.02, 0.09, 0.07) * step(abs(lz - 0.32), 0.018) * (0.6 + heat) + vec3(0.12, 0.08, 0.02) * step(lz, 0.07) * step(0.3, h21(c)) * (0.5 + heat);
      vec2 v = L - vec2(165.0, 108.0); float r = length(v); float on = step(r, 9.0) * among(0.78, 0.72, wear * 0.9 + vn(L * 3.0) * 0.1); float a = atan(v.y, v.x) / 6.28318;
      if (r < 9.0) { vec3 rug = r > 7.0 ? weave(a * 22.0, (r - 7.0) * 0.5) : r > 4.6 ? vec3(0.1, 0.03, 0.19) + vec3(0.3, 0.19, 0.04) * (step(abs(r - 5.8), 0.03) + step(length(vec2((fract(a * 24.0) - 0.5) * 1.5, r - 5.8)), 0.17)) : weave(r * 0.7 + 0.2, fract(a * 12.0)); dark = mix(dark, 0.96, on); col = mix(col, rug * (0.38 + heat * 0.66) * (0.86 + 0.14 * step(0.5, fract(r * 7.0))), on); }
      float w = webs(L + 1.3, 4.0, 0.3); dark = max(dark, 0.2 * w); col += thread * w;
    } else if (earthy < 1.0) {
      // Loam, or the Grotto's blue stone: damp in its hollows, roots under it, and here and there something that shines.
      float damp = soft(L * 0.75); dark = 0.36 * among(0.42, 0.78, damp) + 0.08 * vn(L * 7.0); col += (moon < 1.0 ? vec3(0.2, 0.36, 0.8) : vec3(0.08, 0.4, 0.34)) * spores(L, 1.7, 0.1);
      float r = abs(vn(L * 0.3 + 20.0) - 0.5) / (0.6 + vn(L * 0.6) * 0.8); if (moon > 1.0) { dark = max(dark, 0.5 * smoothstep(0.036, 0.02, r)); col += vec3(0.05, 0.036, 0.024) * smoothstep(0.014, 0.0, r) * (0.5 + heat); } else col += vec3(0.05, 0.1, 0.22) * web(L * 0.6, uTime * 0.4) * 0.6;
      col += thread * (webs(L, 5.0, 0.3) + strands(L, 0.6) * 0.5) * 0.7;
    } else {
      // Silk trodden into the floor, threads on it, a web wherever nobody has walked.
      float w = webs(L, maze < 0.5 ? 3.0 : 4.0, 0.5); dark = max((maze < 0.5 ? 0.3 : 0.0) + 0.17 * among(0.36, 0.8, soft(L * 0.8)), 0.2 * w); col += thread * (w * (maze < 0.5 ? 1.4 : 1.1) + strands(L, 1.1) * 0.7);
      if (spill < 0.0) {
        // What has run out of the jars and the husks, a skin on it and its edge drying.
        float lie = vn(L * 0.4 + 40.0) * 0.94 + vn(L * 1.9) * 0.06; float wet = among(0.655, 0.685, lie); dark = mix(dark, 0.72, wet);
        col = mix(col, vec3(0.34, 0.15, 0.02) * (0.3 + 0.6 * web(L * 0.7, uTime * 0.5)) * (0.5 + heat), wet) + vec3(0.3, 0.16, 0.04) * wet * smoothstep(0.71, 0.685, lie) * (0.3 + heat * 0.6);
      }
    }
  }
`;

/* ------------------------------------------------------------ the curtains ------------------------------------------------------------ */

/** One ward: two roots that meet over the way, the weavers' sign where they do, and a curtain drawn back to either side. */
function ward(h, w, y) {
  const yaw = Math.atan2(w.nx, w.nz);
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
  const frame = new THREE.Group();
  frame.name = `loomdeep-curtain-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  // The gateway stands apart from its curtain, so that it can step out of the camera's way.
  const arch = new THREE.Group();
  arch.name = 'loomdeep-gate-arch';
  const [ax, az] = at(0, -w.mouth);
  arch.position.set(h.OX + ax, y, h.OZ + az);
  arch.rotation.y = yaw;
  for (const side of [-1, 1]) {
    const root = h.model(M.gate[side > 0 ? 1 : 0]);
    root.position.set(side * 5.9, -0.1, 0);
    arch.add(side > 0 ? mirrored(root) : root);
    h.hold(...at(side * 6, -w.mouth), 1.9, 1.6);
    const [bx, bz] = at(side * 8.2, -w.mouth - 1.7);
    if (h.claim(bx, bz, 0.6, { gap: 0 })) {
      h.put(M.lamp[side > 0 ? 0 : 1], bx, y - 0.03, bz, side > 0 ? Math.PI : 0);
      h.lamp(bx, 2.3, bz, side > 0 ? HONEY : SILK, 7, 1);
    }
  }
  const sign = h.model(M.sign[0]);
  sign.position.set(0, 7.7, -0.5);
  arch.add(sign);
  const eye = new THREE.Mesh(new THREE.CircleGeometry(0.17, 14), new THREE.MeshBasicMaterial({ color: SILK, fog: false, toneMapped: false }));
  eye.position.set(0, 7.4, -0.96);
  eye.rotation.y = Math.PI;
  arch.add(eye);
  const span = w.half * 2 + 0.6;
  const cloth = [-1, 1].map((side) => {
    const g = h.model(curtainOf(side > 0 ? 1 : 2, span));
    g.position.x = (side * span) / 2;
    if (side > 0) mirrored(g);
    frame.add(g);
    return g;
  });
  h.halo(w.x - h.OX, y + 3, w.z - h.OZ, 3.4, SILK, 0.1, 0.1);
  h.group.add(frame, arch);
  return {
    frame,
    eye,
    arch,
    top: 9.8,
    /** `shut` 1 drawn across the way, 0 gathered back to the two sides of it; it stirs a little either way. */
    set(shut, t) {
      cloth.forEach((g, k) => {
        g.scale.x = (k ? -1 : 1) * (0.12 + 0.88 * shut);
        g.rotation.y = Math.sin(t * 0.8 + k * 2) * 0.03;
      });
    },
  };
}
const curtains = {};
const curtainOf = (seed, span) => (curtains[`${seed}:${span}`] ||= P.buildCurtain(seed, span));

/** The Loomdeep as one of Casindora's dens. `buildCasDen` is passed in (it imports this file). */
export function buildLoomdeep(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: LOOMDEEP_KIT,
    mood: ROOTS,
    kindMoods: MOODS,
    moodBoss: MOOD_LOOM,
    dress,
    walls,
    paint,
    rise,
    skin: { head: HEAD, body: SKIN, uniforms: {} },
    ward,
    seat: { x: LOOM.x, z: LOOM.z, hw: 10.5, hd: 5 },
    words: {
      opens: 'The curtain parts',
      again: (name) => `${name}: its host stands again, and the curtain is drawn.`,
      held: (name, left) => `The curtain holds. ${left} of the host of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: SILK,
    dust: 0xb0a8c8,
    light: SILK,
  });
}
