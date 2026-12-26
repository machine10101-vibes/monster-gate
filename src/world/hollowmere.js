import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { HOLLOWMERE, HOLLOWMERE_KIT } from '../data/greatKits.js';
import { SHAPE_GLSL, lin, mirrored, mistSheet, pourSheet, roomLight as lit } from './denCraft.js';
import { buildWardedDen } from './wardedDen.js';
import * as P from './hollowmereProps.js';

/**
 * Castle Hollowmere (its floor plan: src/data/greatDens.js; its ten bosses: src/data/greatBosses.js): a duke's castle
 * that went to the bottom of a lake with its candles lit, and has gone on burning them.
 *
 *   the way in    a gatehouse under the water's roof, a causeway that doubles back across the moat, a graveyard dug from below
 *   the maze      black roses twice a man's height, and the fountain they grow round
 *   the hall      the feast still laid, a wing of the house off each side: the Countess's to the west, the Doctor's to the east
 *   the chapel    where the Bride waits, and past it the throne, with the sun he took hung up behind it
 *   the gates     a portcullis in a tower gate across the way out of each hall, up only when its host is down
 */
const V = HOLLOWMERE;
const CANDLE = 0xffb45c;
const RED = 0xff3a44;
const MARSH = 0x7ab4ff;
const SICK = 0x8cf07a;
const GRAVE = 0x54e0a8;
const VIOLET = 0xb07cff;
/** The Duke's seat, local cells. */
const THRONE = { x: 150, z: 18.4 };

/* ------------------------------------------------------------ the light, room by room ------------------------------------------------------------ */

const TEAL = lit(0x0e2630, 0x040c12, 0xc8dce8, 0x4a6e7c, 0xd4ecff);
const MOODS = {
  gatehouse: TEAL, causeway: TEAL,
  lychyard: lit(0x12302c, 0x050f0e, 0xccdcd4, 0x4c7a68, 0xd8fff0), crypt: lit(0x0c2620, 0x040c0a, 0xc0d4c8, 0x44705c, 0xd0ffe8, { hemi: 1.4 }),
  maze: lit(0x14243a, 0x060a14, 0xccd4ec, 0x4c5e8c, 0xdce6ff), kennels: lit(0x261a14, 0x0c0806, 0xe4d0bc, 0x80604a, 0xffe2c0), gallows: lit(0x24161c, 0x0c0608, 0xe0ccd0, 0x7c5260, 0xffdcdc),
  hall: lit(0x2c1a12, 0x0e0806, 0xf4dcc0, 0x986a48, 0xffe4bc, { hemi: 1.72, near: 32, far: 110 }), gallery: lit(0x2a1016, 0x0e0608, 0xf0ccc8, 0x924e54, 0xffd4c8), library: lit(0x241a18, 0x0c0808, 0xecd8c4, 0x84604c, 0xffe4c4), baths: lit(0x360c14, 0x140408, 0xffd0cc, 0xa03c48, 0xffc8c0, { hemi: 1.66 }), parapet: lit(0x141c38, 0x060814, 0xccd2f0, 0x505c90, 0xdce2ff),
  ward: lit(0x1c241c, 0x080c08, 0xd8e0d0, 0x687c60, 0xf0ffe0), armory: lit(0x24180e, 0x0c0805, 0xe8d4bc, 0x886444, 0xffe0b8), infirmary: lit(0x142a18, 0x060e08, 0xd4ecd0, 0x5a8c60, 0xe4ffdc), stitchery: lit(0x1a2624, 0x080c0c, 0xd8e4e0, 0x5e7e78, 0xe8fff4),
  chapel: lit(0x1e1436, 0x0a0614, 0xdcd0f4, 0x6c5498, 0xe8dcff, { near: 32, far: 110 }),
};
const MOOD_DUKE = lit(0x24080e, 0x0a0205, 0xf4d4cc, 0x9a4448, 0xffd0b8, { near: 36, far: 124, hemi: 1.62, sunI: 1.1 });

/* ------------------------------------------------------------ what stands where ------------------------------------------------------------ */

const many = (n, make) => Array.from({ length: n }, (_, k) => make(k + 1));
/** Every model of the castle, each made the first time something asks for it. */
const RECIPES = {
  pillar: () => many(2, (s) => P.buildPillar(s, 9)), stump: () => [P.buildPillar(3, 9, 3.4), P.buildPillar(4, 9, 1.8), P.buildPillar(5, 9, 5)], buttress: () => many(3, (s) => P.buildButtress(s)), window: () => [P.buildWindow(0), P.buildWindow(1), P.buildWindow(2)], banner: () => many(4, P.buildBanner),
  candles: () => many(3, (s) => P.buildCandles(s)), sconce: () => [P.buildSconce()], wheel: () => many(2, P.buildFallenWheel), rubble: () => many(3, (s) => P.buildRubble(s, 1 + s * 0.3)), scraps: () => many(3, P.buildScraps),
  stone: () => many(10, P.buildHeadstone), mausoleum: () => many(2, P.buildMausoleum), tree: () => many(3, (s) => P.buildDeadTree(s, 5 + s)), railing: () => many(3, (s) => P.buildRailing(s)), grave: () => many(2, P.buildOpenGrave), tomb: () => many(2, P.buildTomb), shelf: () => many(3, P.buildBoneShelf), coach: () => [P.buildCoach()],
  rose: () => many(3, (s) => P.buildRoseBush(s, 0.7)), topiary: () => [P.buildTopiary(0), P.buildTopiary(1), P.buildTopiary(2)], fountain: () => [P.buildFountain()], statue: () => many(2, P.buildStatue), lamp: () => [P.buildLampPost()],
  stall: () => many(3, P.buildStall), feeder: () => many(2, P.buildFeeder), gallows: () => [P.buildGallows()], gibbet: () => many(3, P.buildGibbet), block: () => many(2, P.buildBlock), pillory: () => [P.buildPillory()],
  table: () => many(3, P.buildFeastTable), chair: () => [P.buildChair()], hearth: () => [P.buildHearth()], portrait: () => many(8, P.buildPortrait), mirror: () => many(2, P.buildMirror), books: () => many(4, (s) => P.buildBookcase(s)), lectern: () => [P.buildLectern()], pile: () => many(3, P.buildBookPile), orrery: () => [P.buildOrrery()],
  bath: () => many(2, P.buildBath), spout: () => [P.buildSpout()], urns: () => many(2, P.buildUrns), battlement: () => many(2, P.buildBattlement), ballista: () => [P.buildBallista()],
  arms: () => many(3, P.buildWeaponRack), suit: () => many(2, P.buildArmorStand), forge: () => [P.buildForge()], bed: () => many(2, P.buildSickbed), screen: () => many(2, P.buildScreen), bench: () => many(3, P.buildBench), slab: () => many(2, P.buildStitchTable), hooks: () => many(3, P.buildHookRail), reels: () => many(2, P.buildReels),
  pew: () => many(3, (s) => P.buildPew(s)), altar: () => [P.buildAltar()], organ: () => [P.buildOrgan()], stake: () => many(2, P.buildStake), tower: () => many(2, P.buildGateTower), key: () => [P.buildKeystone()], pier: () => many(2, (s) => P.buildBridgePier(s, 4)), wreck: () => many(2, P.buildWreck), reeds: () => many(3, P.buildReeds),
};
const made = {};
const M = new Proxy({}, { get: (_, key) => (made[key] ||= RECIPES[key]()) });

const S = Math.PI;
const N = 0;
const E = -Math.PI / 2;
const W = Math.PI / 2;

function dress(h) {
  const R = h.room;
  const falls = [];
  const bleeds = [];
  let q = 0;
  /** The next of a kind of model, set down as it is. */
  const pick = (key) => M[key][q++ % M[key].length];
  const plain = (key, s = 1, sink = 0.06, turn = 0) => (x, y, z, yaw) => h.put(pick(key), x, y - sink, z, yaw + turn, s);
  const candles = (s = 1, color = CANDLE, r = 7) => (x, y, z, yaw) => {
    h.put(pick('candles'), x, y - 0.03, z, yaw, s);
    h.lamp(x, 2.4, z, color, r, 1);
    h.halo(x, y + 2.3 * s, z, 1.7, color, 0.26, 0.3);
  };
  const lamp = (x, y, z, yaw) => {
    h.put(M.lamp[0], x, y - 0.04, z, yaw);
    h.lamp(x + Math.cos(yaw) * 0.6, 2.5, z - Math.sin(yaw) * 0.6, MARSH, 8, 1.2);
    h.halo(x + Math.cos(yaw) * 0.62, y + 2.44, z - Math.sin(yaw) * 0.62, 1.7, MARSH, 0.34, 0.12);
  };
  const tree = (x, y, z, yaw) => {
    h.put(pick('tree'), x, y - 0.1, z, yaw);
    h.lamp(x, 3, z, CANDLE, 6.5, 0.8);
  };
  const hearth = (x, y, z, yaw) => {
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    h.put(M.hearth[0], x, y - 0.04, z, yaw);
    h.fire(x + s * 0.5, y + 0.4, z + c * 0.5, 2, 2.2, { r: 13, k: 1.6, sparks: 18 });
  };
  const spout = (x, y, z, yaw) => {
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    h.put(M.spout[0], x, y - 0.05, z, yaw);
    bleeds.push({ x: h.OX + x + s * 0.8, y: y - 0.3, z: h.OZ + z + c * 0.8, yaw, w: 0.5, h: 2.9, out: 0.5 });
    h.lamp(x + s * 2, 2, z + c * 2, RED, 8, 1.1);
  };
  /** The lake coming in through the roof. */
  const leak = (x, z, w = 1.2, tall = 11, yaw = 0) => {
    const y = h.sample(x, z);
    falls.push({ x: h.OX + x, y: y + 0.05, z: h.OZ + z, yaw, w, h: tall, out: 0.3 });
    h.motes(x, y + 0.2, z, { r: w, rise: 1, n: 16, color: 0xb8e0f0, size: 0.09, speed: 0.7, sway: 0.5 });
  };
  /** Something standing in the moat, where nobody can walk. */
  const sunk = (key, x, z, yaw = 0, s = 1, down = 1.4) => h.put(pick(key), x, 2 - down, z, yaw, s, (hash3(x, z, 1, 7) - 0.5) * 0.24, (hash3(x, z, 2, 7) - 0.5) * 0.24);
  const ring = (room, turns, inset, r, fn, more) => turns.forEach((a) => h.stand(room, a, inset, r, fn, more));
  const line = (room, side, us, inset, r, fn, more) => us.forEach((u) => h.side(room, side, u, inset, r, fn, more));

  /* the Drowned Gatehouse and the causeway: the moat, what is in it, and the way that doubles back across it */
  for (const s of [-1, 1]) {
    h.set(150 + s * 6.6, 425, 0.8, 0, candles(1.1), { gap: 0 });
    h.set(150 + s * 7, 431, 0.9, S, plain('statue', 1), { gap: 0, solid: 0.7 });
  }
  leak(107, 389, 2.4, 13, 0.4);
  leak(194, 402, 1.8, 13, -0.3);
  for (const [x, z, yaw, s] of [[139, 398, 0.4, 1.1], [163, 390, 2.2, 1], [172, 409, 1.1, 0.9], [110, 404, 2.9, 1], [131, 391, 1.7, 0.8], [189, 388, 0.2, 1]]) sunk('stump', x, z, yaw, s, 1.9);
  for (const [x, z, yaw] of [[134, 408, 0.9], [168, 400, 2.4], [112, 386, 0.2], [192, 408, 1.4]]) sunk('wreck', x, z, yaw, 1.1, 0.75);
  for (const [x, z, yaw] of [[141, 387, S], [161, 404, S], [114, 396, W], [187, 401, E]]) sunk('statue', x, z, yaw, 1.3, 1.7);
  for (let k = 0; k < 26; k++) {
    const x = 105 + hash3(k, 1, 0, 71) * 90;
    const z = 383 + hash3(k, 2, 0, 71) * 28;
    if (!h.isOpen(Math.floor(x), Math.floor(z)) && h.way(x, z) > 3.6) h.put(pick('reeds'), x, 0.7, z, k, 1.1);
  }
  for (const [x, z] of [[122, 400.6], [118.8, 396], [125, 394.4]]) h.set(x, z, 0.4, k0(x), lamp, { gap: 0, solid: 0.3 });
  h.set(181.6, 394, 1.5, 2, plain('mausoleum', 0.8), { gap: 0, solid: 1.5 });
  for (const [x, z, yaw] of [[153.6, 409, E], [146.4, 407, W], [130, 408.4, S], [131, 385.8, N], [142, 392.4, S], [170, 401.8, N]]) h.set(x, z, 0.4, yaw, lamp, { gap: 0, solid: 0.3 });
  h.group.add(mistSheet({ x: h.OX + 103, y: 2.1, z: h.OZ + 381, w: 94, d: 32 }, { from: 0x16303a, to: 0x88b4c0, k: 0.34 }, h.time, 'hollowmere-moat-mist'));

  /* the Lychyard: rows of the dead, some of them out */
  const Y = R.lychyard;
  ring(Y, [-0.62, -2.5], 3.6, 2.8, (x, y, z, yaw) => {
    h.put(pick('mausoleum'), x, y - 0.06, z, yaw);
    h.lamp(x + Math.sin(yaw) * 2, 1.4, z + Math.cos(yaw) * 2, GRAVE, 7, 1.2);
    h.halo(x + Math.sin(yaw) * 1.2, y + 1.2, z + Math.cos(yaw) * 1.2, 1.8, GRAVE, 0.24, 0.2);
  }, { solid: 2.3 });
  ring(Y, [-1.08, -2.06, 0.32, 2.82, 0.98, 2.2], 2.4, 1.3, tree, { solid: 0.6 });
  for (let row = 0; row < 5; row++) for (let k = 0; k < 9; k++) {
    const x = Y.x - 20 + k * 5 + (row % 2) * 1.6;
    const z = Y.z - 17 + row * 7.4;
    const d = Math.hypot(x - Y.x, z - Y.z + 3);
    if (d < 9) continue;
    if ((k * 3 + row) % 7 === 2) h.set(x, z, 1.7, (k + row) * 0.7, (a, b, c, yaw) => h.put(pick('grave'), a, b - 0.05, c, yaw, 0.94), { solid: 1, gap: 0.6 });
    else h.set(x, z, 0.7, (hash3(k, row, 3, 72) - 0.5) * 0.7, plain('stone', 1.05), { solid: 0.5, gap: 0.6 });
  }
  ring(Y, [0.1, 3.04, 1.36, 1.78], 2, 0.6, lamp, { solid: 0.3 });
  ring(Y, [0.62, 2.52], 1.6, 1.4, plain('railing', 1.1), { gap: 0.4 });
  h.stand(Y, 1.05, 5.4, 2, (x, y, z) => {
    h.put(M.coach[0], x, y - 0.3, z, 0.7, 1, 0, 0.09);
    h.solid(x - 1.6, z + 1.2, 1.2);
  }, { solid: 1.9, gap: 0.6 });
  leak(133, 334, 1, 12);
  h.group.add(mistSheet({ x: h.OX + 124, y: 2.5, z: h.OZ + 323, w: 52, d: 52 }, { from: 0x1c3c34, to: 0x9ccab8, k: 0.4 }, h.time, 'hollowmere-lych-mist'));

  /* the Paupers' Crypt and the Bonehouse */
  for (const room of [R.crypt, R.bonehouse]) {
    const back = room === R.crypt ? S : 0;
    ring(room, [back, back + 0.52, back - 0.52, -1.4, 1.5, -0.95 + back, 0.98 + back], 0.95, 1.6, plain('shelf', 0.95), { solid: 1.3, gap: 0.3 });
    ring(room, [back + 0.25, back - 0.26], 3.6, 1.2, plain('tomb', 0.95), { solid: 1.1, gap: 0.3 });
    ring(room, [back + 0.75, back - 0.76], 1.3, 0.6, candles(0.9, GRAVE), { gap: 0.3 });
  }

  /* the Blackrose Maze: its fountain, its beasts, a lamp at the turnings */
  const Z = R.maze;
  h.put(M.fountain[0], Z.x, h.sample(Z.x, Z.z) - 0.06, Z.z, 0, 0.92);
  h.solid(Z.x, Z.z, 3);
  h.hold(Z.x, Z.z, 3.4);
  for (let k = 0; k < 6; k++) bleeds.push({ x: h.OX + Z.x + Math.sin(k * 1.047) * 1.15, y: 3, z: h.OZ + Z.z + Math.cos(k * 1.047) * 1.15, yaw: k * 1.047, w: 0.34, h: 1.05, out: 0.3 });
  h.lamp(Z.x, 3, Z.z, RED, 11, 1.1);
  h.motes(Z.x, 4, Z.z, { r: 6, rise: 2.4, n: 34, color: 0xc02a40, size: 0.1, speed: 0.06, sway: 1.2 });
  for (let k = 0; k < 8; k++) h.set(Z.x + Math.cos(k * 0.785 + 0.39) * 7.2, Z.z + Math.sin(k * 0.785 + 0.39) * 7.2, 0.7, -k * 0.785 - 0.39 - Math.PI / 2, k % 2 ? plain('statue', 0.9) : plain('rose', 1), { gap: 0, solid: 0.6 });
  // The corners of its ways, where there is room to pass whatever grows there.
  for (let r = 0; r < 10; r++) for (let c = 0; c < 16; c++) {
    const [cx, cz] = [Z.x - 48 + c * 6 + 3, Z.z - 30 + r * 6 + 3];
    const n = hash3(c, r, 0, 73);
    const shut = (dx, dz) => !h.isOpen(Math.floor(cx + dx * 2.7), Math.floor(cz + dz * 2.7));
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (!(shut(a, 0) && shut(0, b)) || hash3(c * 2 + a, r * 2 + b, 1, 73) > 0.46) continue;
      h.set(cx + a * 1.35, cz + b * 1.35, 0.5, Math.atan2(-a, -b), n < 0.36 ? lamp : n < 0.52 ? plain('topiary', 0.66) : plain('rose', 0.8), { gap: 0.9, solid: 0.45 });
    }
  }

  /* the Kennels */
  const K = R.kennels;
  ring(K, [S, S + 0.42, S - 0.42, S + 0.86, S - 0.86, -1.32, 1.24, -0.86, 0.8], 1.3, 2, plain('stall', 1), { solid: 1.9, gap: 0.8 });
  ring(K, [-1.0, 1.02, -1.86, 1.72], 2.4, 1.2, plain('feeder', 1), { solid: 1, gap: 0.6 });
  ring(K, [S + 0.64, S - 0.64, 0.5, -0.5], 3.4, 0.7, candles(1), { gap: 0.4 });
  ring(K, [S + 0.2, S - 0.2, 1.5, -1.56], 3.8, 0.6, plain('gibbet', 0.8), { solid: 0.3, gap: 0.6 });
  /* the Headsman's Yard */
  const G = R.gallows;
  ring(G, [-0.02, -0.72, 0.72], 3.6, 2.4, plain('gallows', 0.96, 0.05), { solid: 2.2, gap: 0.8 });
  ring(G, [-1.2, 1.2, -1.75, 1.75, -0.36, 0.36, 2.6, -2.6], 1.8, 0.8, plain('gibbet', 1, 0.05, -0.6), { solid: 0.5, gap: 0.6 });
  ring(G, [-2.05, 2.05, 1.46], 3.2, 1.1, plain('block', 1.1, 0.02), { solid: 0.8, gap: 0.6 });
  ring(G, [-1.48, 2.32, -2.32], 2.6, 1.2, plain('pillory', 1.1), { solid: 0.6, gap: 0.6 });
  ring(G, [-1.0, 1.0, 1.9, -1.92, 0.2, -0.2], 1.6, 0.6, candles(1.05, RED), { gap: 0.4 });

  /* the Great Hall: the feast still laid */
  const H = R.hall;
  line(H, 'n', [-14.6, 14.6], 1, 2.6, hearth, { solid: 2.4 });
  for (const x of [-16.6, 16.6]) for (const z of [-25.4, -16.4, -7.6, 8.4, 17, 25.6]) h.set(H.x + x, H.z + z, 1.2, 0, x * z === 16.6 * 17 ? plain('stump', 1) : plain('pillar', 1), { solid: 1, gap: 1 });
  for (const x of [-21.6, 21.6]) for (const z of [-20.4, -11.4, 11, 20]) {
    if (!h.long(H.x + x, H.z + z, 2, 0.9, 0, plain('table', 1), { gap: 0.6 })) continue;
    for (const s of [-1, 1]) for (const u of [-1.2, 0.1, 1.3]) if (hash3(x, z + u, s, 74) > 0.2) {
      const out = hash3(x, z + u, s, 75) > 0.82;
      h.put(M.chair[0], H.x + x + s * (out ? 1.9 : 1.34), h.sample(H.x + x, H.z + z) - 0.02 + (out ? 0.36 : 0), H.z + z + u, s > 0 ? E : W, 1, out ? -1.5 : 0);
    }
    h.lamp(H.x + x, 2.4, H.z + z, CANDLE, 7, 0.9);
  }
  line(H, 'n', [-6.4, 6.4], 1.4, 0.9, plain('suit', 1.2), { solid: 0.6, gap: 0.2 });
  line(H, 's', [-12, 12, -22, 22], 1.6, 0.8, candles(1.2), { gap: 0.2 });
  line(H, 'e', [-26.6, -5.6, 5.6, 26.6], 1.3, 0.8, plain('statue', 1), { solid: 0.7, gap: 0.2 });
  line(H, 'w', [-26.6, -5.6, 5.6, 26.6], 1.3, 0.8, plain('statue', 1), { solid: 0.7, gap: 0.2 });
  h.set(H.x - 9.4, H.z + 15, 1.8, 0.6, plain('wheel', 1), { solid: 1.4 });
  h.set(H.x + 9, H.z + 19, 1.8, 2, plain('wheel', 0.9), { solid: 1.3 });

  /* the west wing: the Gallery of the Living and the Unread Library */
  const A = R.gallery;
  line(A, 'w', [-15, -9.6, 9.6, 15], 0.8, 1, plain('mirror', 1.1), { solid: 0.9, gap: 0.2 });
  line(A, 'e', [-15.6, -9, 9, 15.6], 1, 0.8, plain('statue', 1), { solid: 0.7, gap: 0.2 });
  line(A, 'n', [-6.4, 6.4], 1.2, 0.8, candles(1.1, RED), { gap: 0.1 });
  line(A, 's', [-6, 6], 1.2, 0.8, candles(1.1, RED), { gap: 0.1 });
  for (const [x, z] of [[-4.6, -12], [4.6, -12], [-4.6, 11.6], [4.6, 11.6]]) h.set(A.x + x, A.z + z, 1.1, z < 0 ? N : S, plain('tomb', 0.94), { solid: 1, gap: 0.2 });
  const B = R.library;
  line(B, 'n', [-11, -8, -5, -2, 1, 4, 7, 10], 0.7, 1.2, plain('books', 1), { solid: 1, gap: -9 });
  line(B, 'w', [-6.4, -3.4, 3, 6.2], 0.7, 1.2, plain('books', 1), { solid: 1, gap: 0.1 });
  line(B, 'e', [-6.4, -3.4, 0, 3, 6.2], 0.7, 1.2, plain('books', 1), { solid: 1, gap: 0.1 });
  h.set(B.x - 6.6, B.z + 2.4, 1.6, 0.4, (x, y, z) => {
    h.put(M.orrery[0], x, y - 0.04, z, 0.4);
    h.lamp(x, 2.4, z, CANDLE, 8, 0.8);
  }, { solid: 0.9, gap: 0.4 });
  for (const [x, z, yaw] of [[6.4, 1.6, -0.6], [-7.6, -5.4, 0.5]]) h.set(B.x + x, B.z + z, 0.8, yaw, plain('lectern', 1.1), { solid: 0.6, gap: 0.2 });
  for (const [x, z] of [[8.8, -4.8], [5.4, 6.6], [-9.4, 7.6], [2.8, -6.4], [-3.4, -7]]) h.set(B.x + x, B.z + z, 0.8, q, plain('pile', 1), { solid: 0.5, gap: 0 });
  for (const [x, z] of [[-10.4, -7.4], [10.2, 7.8], [9.6, -8]]) h.set(B.x + x, B.z + z, 0.6, 0, candles(1), { gap: 0 });

  /* the Red Baths */
  const C = R.baths;
  ring(C, [-1.2, -1.94, -0.28, S + 0.28, 0.24, S - 0.3], 1, 1.5, spout, { solid: 1.2, gap: 0.6 });
  ring(C, [0.62, 2.5, 1.18, 1.96, -2.86, -0.04], 3.4, 1.4, plain('bath', 1.15), { solid: 1.1, gap: 0.6 });
  ring(C, [0.92, 2.24, -0.56, -2.6, 1.5], 1.6, 1.3, plain('urns', 1.1), { solid: 1, gap: 0.4 });
  ring(C, [-1.42, -1.72, 0.44, 2.74, 1.36, 1.8, S], 1.8, 0.7, candles(1.1, RED, 8), { gap: 0.3 });
  ring(C, [-0.86, -2.28], 2, 1.2, plain('statue', 1.15), { solid: 0.8, gap: 0.4 });
  for (const [x, z] of [[39.5, 181.5], [68.5, 181.5], [37.5, 205.5], [70, 206.5]]) {
    h.lamp(x, 1, z, RED, 9, 1.4);
    h.halo(x, 3.8, z, 4, RED, 0.16, 0.15);
    h.motes(x, 3.4, z, { r: 3.4, rise: 3, n: 26, color: 0xff8a80, size: 0.12, speed: 0.12, sway: 0.7 });
  }
  /* the Weeping Parapet */
  const T = R.parapet;
  ring(T, [-0.9, -1.2, -1.52, -1.84, -2.2, -2.52, 0, S], 0.9, 1.6, plain('battlement', 1), { solid: 1.2, gap: 0.3 });
  ring(T, [-0.44, -2.74, 0.5, 2.62], 3, 1.5, plain('ballista', 1.1), { solid: 1.2, gap: 0.6 });
  ring(T, [0.24, 2.92, 1.02, 2.1, -1.36, -1.7], 2.2, 0.6, lamp, { solid: 0.3, gap: 0.3 });
  ring(T, [0.78, 2.36], 3.4, 1.2, plain('stump', 1), { solid: 1.1, gap: 0.6 });
  for (const [x, z, w] of [[40, 99.6, 2.6], [69, 99.6, 2.6]]) leak(x, z, w, 15);
  leak(44, 131, 0.8, 13);
  leak(66, 128, 0.8, 13);

  /* the east wing: the Quiet Ward and the Rusted Armory */
  const Q = R.cloister;
  line(Q, 'e', [-15.6, -11.6, 9, 13, 17], 1.7, 1.05, plain('bed', 1.05), { solid: 0.95, gap: 0 });
  line(Q, 'w', [-15.6, -11.6, 9.4, 13.4], 1.7, 1.05, plain('bed', 1.05), { solid: 0.95, gap: 0 });
  line(Q, 'n', [-7, 7], 1.2, 0.8, candles(1, SICK), { gap: 0 });
  line(Q, 's', [-7, 0, 7], 1.2, 0.8, candles(1, SICK), { gap: 0 });
  for (const [x, z] of [[4.4, -8.4], [-4.6, 6.8]]) h.set(Q.x + x, Q.z + z, 1.2, 0.4, plain('screen', 0.8), { solid: 0.9, gap: 0 });
  const O = R.armory;
  line(O, 'n', [-10, -6.4, -2.8, 0.8, 4.4, 8], 0.7, 1.5, plain('arms', 1), { solid: 1.2, gap: -9 });
  line(O, 'e', [-5.4, -1.6], 0.8, 1.5, plain('arms', 1), { solid: 1.2, gap: 0 });
  line(O, 'w', [-7, -4.4, -1.8, 1.6], 1.2, 0.8, plain('suit', 1.15), { solid: 0.6, gap: 0 });
  h.side(O, 'e', 5, 2, 2, (x, y, z, yaw) => {
    h.put(M.forge[0], x, y - 0.04, z, yaw);
    h.lamp(x, 1.8, z, 0xff7a3a, 9, 1.3);
    h.halo(x, y + 1.4, z, 2, 0xff7a3a, 0.24, 0.3);
  }, { solid: 1.9, gap: 0 });
  for (const [x, z] of [[-10.8, 7.4], [-9, -7.2], [8, -6.8]]) h.set(O.x + x, O.z + z, 0.6, 0, candles(1), { gap: 0 });
  for (const [x, z] of [[-7, 5.4], [4.6, 6.6]]) h.set(O.x + x, O.z + z, 1, 1, plain('block', 1), { solid: 0.7, gap: 0 });

  /* the Infirmary */
  const I = R.infirmary;
  ring(I, [-1.32, -1.86, -0.34, -2.84, 0.3, 2.86], 1, 1.7, plain('bench', 1.05), { solid: 1.4, gap: 0.6 });
  ring(I, [-0.72, -2.46, 0.66, 2.5, 0.98, 2.18, 1.3, 1.84], 2.6, 1.2, plain('bed', 1.1), { solid: 1.05, gap: 0.5 });
  ring(I, [-1.05, -2.1, 0.0, 0.48, 2.68], 3, 1.5, plain('screen', 0.85), { solid: 1.1, gap: 0.6 });
  ring(I, [-1.56, -0.54, -2.64, 0.82, 2.34, 1.57], 1.7, 0.6, candles(1.1, SICK, 8), { gap: 0.3 });
  /* the Stitchery */
  const X = R.stitchery;
  ring(X, [-1.26, -1.9, -0.7, -2.44, 0.7, 2.44], 3.4, 1.4, plain('slab', 1.1), { solid: 1.25, gap: 0.6 });
  ring(X, [-1.56, -0.98, -2.16, -0.2, -2.92, 0.34, 2.8], 1, 1.7, plain('hooks', 1), { solid: 1.3, gap: 0.4 });
  ring(X, [-0.44, -2.7, 1.06, 2.08, 0.06], 2.2, 1.3, plain('reels', 1.1), { solid: 1.1, gap: 0.4 });
  ring(X, [1.36, 1.8], 1.4, 1.6, plain('bench', 1), { solid: 1.4, gap: 0.3 });
  ring(X, [0.52, 2.62, -1.1, -2.04, 1.22, 1.94], 1.6, 0.6, candles(1.1, 0xc0f0e0, 8), { gap: 0.3 });

  /* the Drowned Chapel: pews, some of them where they floated to, and the altar */
  const L = R.chapel;
  for (const s of [-1, 1]) {
    for (const z of [6, 9.4, 12.8, 16.2, 19.6]) for (const x of [10.6, 16.4]) {
      if (hash3(x * s, z, 0, 76) < 0.14) continue;
      const drift = (hash3(x * s, z, 1, 76) - 0.5) * 0.3;
      h.long(L.x + s * x, L.z + z, 2.2, 0.55, W + drift, (a, y, b, yaw) => h.put(pick('pew'), a, y - 0.05, b, yaw - W), { gap: 0.8 });
    }
    line(L, s > 0 ? 'e' : 'w', [-20, -9, 2, 13, 24], 1.4, 1.2, plain('pillar', 0.94), { solid: 1, gap: 0.2 });
    line(L, 'n', [s * 17.6], 1.6, 0.9, candles(1.3, VIOLET, 8), { gap: 0 });
    h.set(L.x + s * 6.4, L.z + 3, 0.7, 0, candles(1.2, VIOLET, 8), { gap: 0.2 });
    h.set(L.x + s * 6.6, L.z + 23, 0.7, 0, candles(1.2, VIOLET, 8), { gap: 0.2 });
    h.lamp(L.x + s * 15.5, 1.6, L.z - 21, VIOLET, 9, 1);
    leak(L.x + s * 15.5, L.z - 22, 1.4, 13);
  }
  // The altar stands by the way to the throne, not in it: she was married to the hall behind it.
  h.side(L, 'n', -11, 2.2, 3, plain('altar', 0.94, 0.04), { solid: 2.6, gap: 0 });
  h.side(L, 'n', 11.4, 1.5, 2.6, plain('organ', 1, 0.04), { solid: 2.3, gap: 0 });

  /* the Sunless Throne */
  seat(h);
  const D = R.throne;
  ring(D, [0.02, 0.42, 0.8, S - 0.02, S - 0.42, S - 0.8, -0.36, S + 0.36], 3.4, 1.4, plain('pillar', 1.15), { solid: 1.2, gap: 1 });
  ring(D, [0.2, 0.62, S - 0.2, S - 0.62, -0.18, S + 0.18, -0.56, S + 0.56], 2, 1, plain('stake', 1.1), { solid: 0.8, gap: 0.8 });
  ring(D, [0.32, S - 0.32, 1.0, S - 1.0, -0.02, S + 0.02, -0.5, S + 0.5], 5.4, 0.8, candles(1.5, CANDLE, 10), { gap: 0.8 });
  ring(D, [1.16, S - 1.16, -0.74, S + 0.74], 2, 1, plain('statue', 1.5), { solid: 1, gap: 0.8 });

  /* the ways between: a lamp or a light in the wall every few strides, and what came down */
  V.tunnels.forEach(([a, b, hw], t) => {
    const from = R[a];
    const to = R[b];
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    const [ux, uz] = [(to.x - from.x) / long, (to.z - from.z) / long];
    for (let s = 6, k = 0; s < long - 6; s += 5, k++) {
      const side = (k + t) % 2 ? 1 : -1;
      const x = from.x + ux * s - uz * side * (hw - 0.75);
      const z = from.z + uz * s + ux * side * (hw - 0.75);
      if (!h.isOpen(Math.floor(x), Math.floor(z)) || Object.values(R).some((r) => (r.box ? Math.abs(x - r.x) < r.box[0] + 1 && Math.abs(z - r.z) < r.box[1] + 1 : Math.hypot(x - r.x, z - r.z) < r.r + 1))) continue;
      h.set(x, z, 0.6, Math.atan2(uz * side, -ux * side), k % 3 === 2 ? plain('rubble', 0.55) : candles(0.95), { gap: 0.9, solid: 0.45 });
    }
  });

  for (const [room, k, color] of [[R.causeway, 0.4, MARSH], [Y, 0.5, GRAVE], [Z, 0.36, MARSH], [K, 0.5, CANDLE], [G, 0.5, RED], [H, 0.8, CANDLE], [A, 0.6, RED], [B, 0.6, CANDLE], [C, 0.8, RED], [T, 0.5, MARSH], [Q, 0.5, SICK], [O, 0.5, CANDLE], [I, 0.7, SICK], [X, 0.6, 0xa0f0d8], [L, 0.7, VIOLET], [D, 0.7, 0xff8a50]]) h.shed(room.x, room.z, color, (room.box ? Math.max(...room.box) : room.r) * 1.2, k);
  // Wax, plate and bone about the floors: nothing a hunter trips on.
  for (const room of V.rooms) for (let k = 0; k < Math.round((room.box ? room.box[0] * room.box[1] : room.r * room.r) / 60); k++) {
    const x = room.x + (hash3(k, room.x, 1, 77) - 0.5) * 1.8 * (room.box?.[0] ?? room.r * 0.8);
    const z = room.z + (hash3(k, room.z, 2, 77) - 0.5) * 1.8 * (room.box?.[1] ?? room.r * 0.8);
    if (room.dressed !== 'maze' && room.dressed !== 'causeway') h.set(x, z, 0.8, k, (a, y, b, yaw) => h.put(pick(k % 5 === 4 ? 'rubble' : 'scraps'), a, y + 0.01, b, yaw, k % 5 === 4 ? 0.4 : 1.1), { solid: 0, gap: 0 });
  }
  h.group.add(pourSheet(falls, 'water', h.time, 'hollowmere-leaks'), pourSheet(bleeds, 'gore', h.time, 'hollowmere-bleeds'));
}
const k0 = (x) => (x * 7.3) % 6.28;

/** The Duke's throne under the sun he took, and the light that still gets round the edge of it. Nobody walks through it. */
function seat(h) {
  const { x, z } = THRONE;
  const y = h.sample(x, z + 8);
  h.one('hollowmere-throne', P.buildThrone(), x, y - 0.08, z);
  for (let dx = -6.6; dx <= 6.7; dx += 1.65) for (let dz = -3; dz <= 4.6; dz += 1.5) if (Math.abs(dx) + dz < 9.6) h.solid(x + dx, z + dz, 1);
  h.hold(x, z, 9.4);
  h.halo(x, y + 10.4, z - 2, 9, 0xffa050, 0.42, 0.06);
  h.halo(x, y + 10.4, z - 1.6, 5.2, 0xff5a30, 0.34, 0.14);
  h.lamp(x, 7, z + 7, 0xffa060, 17, 1.5);
  h.motes(x, y + 7, z - 1, { r: 5, rise: 6, n: 60, color: 0xffb060, size: 0.1, speed: 0.07, sway: 0.8 });
  for (const s of [-1, 1]) {
    h.put(M.candles[0], x + s * 9, y - 0.03, z + 3.4, 0, 1.6);
    h.solid(x + s * 9, z + 3.4, 0.8);
    h.halo(x + s * 9, y + 3.6, z + 3.4, 2.4, CANDLE, 0.3, 0.3);
    h.lamp(x + s * 9, 3, z + 3.4, CANDLE, 9, 1.1);
  }
}

/** What stands against the walls, by the masons' rule: a buttress every eight strides, and between them glass, cloth, faces or lights. */
function walls(h, s) {
  const u = Math.floor(Math.abs(s.nz) > 0.5 ? s.x : s.z);
  const tall = s.h - s.base;
  const at = (key, k, y, out = 0, scale = 1) => h.put(M[key][k % M[key].length], s.x + s.nx * out, s.base + y, s.z + s.nz * out, s.yaw, scale);
  const pick = Math.floor(s.v * 97);
  if (s.kind === 'maze' || s.kind === 'causeway') return;
  const bare = s.kind === 'lychyard' || s.kind === 'parapet' || s.kind === 'kennels' || s.kind === 'gallows';
  const slot = ((u % 8) + 8) % 8;
  if (tall > 5 && s.nz > 0.5 && slot === 4 && !bare && !['way', 'library', 'armory', 'crypt', 'gatehouse'].includes(s.kind) && s.room(s.x, s.z, 3)) {
    const pane = { hall: 1, gallery: 1, baths: 1, chapel: 2, throne: 1 }[s.kind] ?? 0;
    at('window', pane, tall > 9 ? 2.6 : 1, -0.1, tall > 9 ? 1.25 : 0.95);
    const glow = [0x6a9cff, 0xff4a54, 0xb070ff][pane];
    h.shed(s.x + s.nx * 3, s.z + s.nz * 3, glow, 7, 1.1);
    h.halo(s.x + s.nx * 0.6, s.base + (tall > 9 ? 6 : 3.8), s.z + s.nz * 0.6, 3, glow, 0.16);
  } else if (tall > 4 && slot === 0 && s.room(s.x, s.z, 3)) at('buttress', pick, -0.06, -0.2, Math.min(1, tall / 6.6));
  else if (tall > 4 && s.kind === 'gallery' && slot % 3 === 2 && s.room(s.x, s.z, 2.4)) at('portrait', pick, 1.7, 0.5, 1.1);
  else if (tall > 5 && (s.kind === 'hall' || s.kind === 'throne' || s.kind === 'chapel' || s.kind === 'gatehouse') && (slot === 2 || slot === 6) && s.room(s.x, s.z, 3)) at('banner', pick, Math.min(tall - 0.4, 7.6), 0.5, 1.2);
  else if (tall > 3 && slot === (s.kind === 'way' ? 4 : 3) && s.n < 0.7 && s.room(s.x, s.z, 3)) {
    at('sconce', 0, 2.5, 0.5, 1);
    h.halo(s.x + s.nx, s.base + 3, s.z + s.nz, 1.3, CANDLE, 0.24, 0.3);
    h.shed(s.x + s.nx * 1.4, s.z + s.nz * 1.4, CANDLE, 5, 0.8);
  } else if (s.n < 0.07 && s.room(s.x, s.z, 3)) at('rubble', pick, -0.08, 0.7, 0.5 + s.v * 0.4);
  else if (bare && s.n > 0.9 && s.room(s.x, s.z, 3)) at('railing', pick, tall - 0.06, -0.6, 1);
}

/* ------------------------------------------------------------ the stone ------------------------------------------------------------ */

/** Which rooms go up into the dark, and which are open to the roof of the lake. */
const HIGH = { hall: 7, chapel: 7, throne: 8, lychyard: 5, parapet: 5, kennels: 4, gallows: 5, baths: 5, infirmary: 5, stitchery: 5, causeway: 5 };
const shape = V.rooms.map((r) => ({ up: HIGH[r.dressed] ?? 4, far: (x, z) => (r.box ? Math.max(Math.abs(x - r.x) - r.box[0], Math.abs(z - r.z) - r.box[1]) : Math.hypot(x - r.x, z - r.z) - r.r) }));

const MAZE = V.rooms.find((r) => r.id === 'maze');

/** The walls are cut to one height round each room, low between the camera and the floor; the maze's never stand over a hunter's sight. */
function rise({ x, z, cavern }, foot, shelf) {
  let north = 99;
  let south = 99;
  let side = 99;
  for (let d = 1; d <= 9; d++) {
    if (north === 99 && cavern(x, z - d)) north = d;
    if (south === 99 && cavern(x, z + d)) south = d;
    if (side === 99 && (cavern(x - d, z) || cavern(x + d, z))) side = d;
  }
  // A hedge is no higher than keeps the hunter behind it in sight.
  if (Math.abs(x + 0.5 - MAZE.x) < MAZE.box[0] && Math.abs(z + 0.5 - MAZE.z) < MAZE.box[1]) return foot - 0.4;
  if (north <= 5) return foot;
  let near = 9;
  let up = 4;
  for (const r of shape) {
    const d = r.far(x + 0.5, z + 0.5);
    if (d < near) {
      near = d;
      up = r.up;
    }
  }
  return foot + shelf * (south <= 7 ? up + (south > 3 ? 1 : 0) : side <= 7 ? Math.max(1, up - 2) + (side > 3 ? 1 : 0) : up);
}

const C = Object.fromEntries(Object.entries({
  wall: 0x5c6474, wall2: 0x4c5464, wall3: 0x6e7686, moss: 0x44583e, damp: 0x38424c, flag: 0x6a6e78, flag2: 0x7c808a, earth: 0x4c4236, grass: 0x44523a, gravel: 0x6e6a62, straw: 0x7c6844, cobble: 0x5a626c,
  marble: 0xb4aca8, wood: 0x6e4a30, wood2: 0x7e5638, tile: 0x9a9690, sicktile: 0x8e9c8c, bath: 0xa89690, jet: 0x3a3640, hedge: 0x26402a, hedge2: 0x34543a, blood: 0x5a1c22, black: 0x040406, bed: 0x1c2a2e, bonedust: 0x8a806c,
}).map(([k, v]) => [k, lin(v)]));
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
/** The floor of each kind of room: what is under it (sand, the plainest, wherever SKIN draws the stones), and its colour from dark to light. */
const FLOORS = {
  gatehouse: [TILE.COBBLE, C.cobble, C.flag2], causeway: [TILE.COBBLE, C.cobble, C.flag2], lychyard: [TILE.DIRT, C.grass, C.earth], crypt: [TILE.SAND, C.bonedust, C.flag], maze: [TILE.GRAVEL, C.gravel, C.earth],
  kennels: [TILE.DIRT, C.earth, C.straw], gallows: [TILE.GRAVEL, C.gravel, C.earth], hall: [TILE.SAND, C.marble, C.flag2], gallery: [TILE.DIRT, C.wood, C.wood2], library: [TILE.DIRT, C.wood, C.wood2], baths: [TILE.SAND, C.bath, C.marble],
  parapet: [TILE.SAND, C.wall3, C.flag], ward: [TILE.SAND, C.sicktile, C.tile], armory: [TILE.SAND, C.flag, C.wall2], infirmary: [TILE.SAND, C.sicktile, C.tile], stitchery: [TILE.SAND, C.tile, C.sicktile], chapel: [TILE.SAND, C.marble, C.tile], throne: [TILE.SAND, C.jet, C.wall2], way: [TILE.SAND, C.flag, C.flag2],
};
function paint({ x, z, open, foot, wet, hedge, kind, up, way, n, patch }) {
  if (wet === 5) return { tile: TILE.OBSIDIAN, rgb: C.black, gain: 0 };
  if (wet) return { tile: TILE.GRAVEL, rgb: wet === 2 ? C.blood : C.bed, gain: 0.7 };
  if (hedge) return { tile: TILE.MOSS_STONE, rgb: mix3(C.hedge, C.hedge2, n).map((c) => c * 0.45), gain: 0.7 };
  if (!open) {
    const k = 0.86 + n * 0.12;
    const rgb = [C.wall, C.wall2, C.wall3][Math.floor(((x * 0.31 + z * 0.17) % 3 + 3) % 3)];
    return { tile: TILE.BRICK, rgb: mix3(rgb, C.moss, clamp01(patch * 1.6 - 0.9) * (up < 4 ? 1 : 0.5)).map((c) => c * k), gain: 1.25 };
  }
  const [tile, a, b] = FLOORS[kind];
  let rgb = mix3(a, b, clamp01(patch * 1.7 - 0.4));
  let t = tile;
  if (kind === 'lychyard' && way < 2.6 + patch) [t, rgb] = [TILE.GRAVEL, mix3(rgb, C.gravel, 0.8)];
  if (kind === 'lychyard' || kind === 'maze' || kind === 'parapet' || kind === 'causeway') rgb = mix3(rgb, C.moss, clamp01((n + patch - 1.15) * 3) * 0.7);
  if ((kind === 'gallows' || kind === 'kennels' || kind === 'stitchery') && patch > 0.62) rgb = mix3(rgb, C.blood, clamp01((patch - 0.62) * 6) * 0.6);
  if (foot && kind !== 'maze') rgb = mix3(rgb, C.damp, 0.5);
  return { tile: t, rgb: rgb.map((c) => c * (0.88 + n * 0.12)), gain: 1.35 };
}

const rect = (id) => {
  const r = V.rooms.find((o) => o.id === id);
  const [hw, hd] = r.box ?? [r.r * 1.12, r.r * 1.12];
  return `box(L, vec2(${r.x.toFixed(1)}, ${r.z.toFixed(1)}), vec2(${hw.toFixed(1)}, ${hd.toFixed(1)}))`;
};
const HEAD = `${SHAPE_GLSL}
  const vec3 GILT = vec3(0.36, 0.2, 0.05);
  float box(vec2 p, vec2 c, vec2 h){ return max(abs(p.x - c.x) - h.x, abs(p.y - c.y) - h.y); }
  // The Duke's sun, by the distance from its edge: a ring and nine rays round nothing.
  float sun(vec2 v, float r){ float d = length(v) / r; float a = atan(v.x, -v.y) / 0.69813; float k = abs(a - floor(a + 0.5));
    return r * min(abs(d - 0.62) - 0.1, max((k - (1.1 - d) * 0.6) * 0.69813 * d, 0.7 - d)); }
  // Stones in courses, each row pushed along by a share of \`shift\`: metres in from the edge, the stone's own number, and 1 on the edges that
  // look to the light, -1 on those that look from it. \`f\` is where on the stone this is, from its middle.
  vec3 laid(vec2 q, vec2 s, float shift, out vec2 f){ float row = floor(q.y / s.y); float x = q.x / s.x + shift * h21(vec2(row, 4.0));
    f = (vec2(fract(x), fract(q.y / s.y)) - 0.5) * s; vec2 w = abs(f) - s * 0.5; vec2 k = w + 0.05;
    return vec3(0.05 - length(max(k, 0.0)) - min(max(k.x, k.y), 0.0), h21(vec2(floor(x), row) + 2.0), w.x > w.y ? -sign(f.x) : -sign(f.y)); }
  // What is thinner than a pixel is drawn that much fainter.
  float fine(float w){ return clamp(w * 2.0 / aa, 0.0, 1.0); }
  // The joint round a stone, \`w\` metres to its side, and its arris: lit on one hand, in shade on the other.
  void joint(vec3 s, vec2 q, float w, float lit, inout float dark, inout vec3 col){
    float e = s.x + (vn(q * 5.0) - 0.5) * w * 1.6; float rim = within(abs(e - w - 0.026) - 0.018) * fine(0.03);
    dark = max(dark, 0.72 * within(e - w) * mix(0.5, 1.0, fine(w * 2.0))); dark = max(dark, 0.34 * rim * max(-s.z, 0.0)); col += vec3(0.075, 0.074, 0.07) * rim * max(s.z, 0.0) * lit; }
  // A crack from side to side of one stone in five.
  float crack(vec2 f, float id){ if (id < 0.8) return 0.0; float a = id * 91.0; float u = dot(f, vec2(-sin(a), cos(a)));
    float d = dot(f, vec2(cos(a), sin(a))) + (vn(vec2(u * 2.6, id * 50.0)) - 0.5) * 0.5 + (vn(vec2(u * 12.0, id * 90.0)) - 0.5) * 0.09;
    return within(abs(d) - 0.007 - 0.012 * vn(vec2(u * 7.0, id * 9.0))) * fine(0.02); }
  // Veins in marble, every slab off another part of the block.
  float vein(vec2 q, float id){ q = turned(id * 6.3) * q + id * 40.0; float s = q.x * 0.36 + q.y * 0.8 + vn(q * 1.1) * 1.3 + vn(q * 4.3) * 0.3;
    return smoothstep(0.1, 0.0, abs(fract(s) - 0.5)) * vn(q * 1.7 + 7.0) + 0.6 * smoothstep(0.05, 0.0, abs(fract(s * 1.7 + 0.3) - 0.5)) * vn(q * 2.6); }
  // Straws, blades or leaves lying as they fell, \`n\` to the metre, \`l\` and \`w\` half as long and as broad: how much of one is here, and its own number.
  vec2 litter(vec2 q, float n, float l, float w){ vec2 g = q * n; vec2 i = floor(g); float id = h21(i + n); vec2 f = turned(id * 57.0) * (fract(g) - 0.5 - (vec2(h21(i + 3.1), h21(i + 8.7)) - 0.5) * 0.3);
    return vec2(within((abs(f.y + f.x * f.x * 0.3) - w * (1.0 - f.x * f.x / (l * l))) / n) * fine(w / n), id); }`;
/** Over the stone: courses and arcading on the walls, leaf and rose on the maze's, and each room's own floor. */
const SKIN = `
  vec2 L = vW.xz - vec2(${V.ox.toFixed(1)}, ${V.oz.toFixed(1)});
  vec2 on = kind > 0.5 && kind < 1.5 ? p : L; aa = max(length(dFdx(on)), length(dFdy(on))) + 1e-5;
  float maze = ${rect('maze')};
  vec2 f;
  if (maze < 0.6 && kind > 0.5) {
    // Hedge: small leaves over smaller ones, the dark between, and a rose or two open.
    vec2 q = on + vec2(sin(uTime * 0.6 + on.y * 2.0) * 0.012, 0.0); float far = fine(0.1);
    vec2 under = plates(q * 7.3); vec2 over = plates(q * 4.6 + 9.0); float clump = vn(q * 0.9 + 7.0) * 0.6 + vn(q * 2.7) * 0.4; float top = kind > 1.5 ? 1.0 : 0.62 + 0.2 * smoothstep(0.0, 2.4, p.y);
    vec3 leaf = mix(vec3(0.012, 0.03, 0.016), vec3(0.028, 0.066, 0.026), under.y) * mix(0.7, 0.3 + smoothstep(0.02, 0.3, under.x), far);
    float on2 = step(0.45, over.y) * smoothstep(0.05, 0.12, over.x); leaf = mix(leaf, mix(vec3(0.03, 0.074, 0.03), vec3(0.066, 0.122, 0.05), over.y * 2.0 - 1.0) * (0.55 + 0.6 * smoothstep(0.1, 0.5, over.x)), on2 * far + 0.3 * (1.0 - far));
    dark = 0.94; col = leaf * smoothstep(0.05, 0.7, clump) * 2.1 * top * (0.85 + heat);
    vec2 c = floor(q / 1.1); float id = h21(c + 3.0); vec2 v = (fract(q / 1.1) - 0.5 - (vec2(h21(c), h21(c + 9.0)) - 0.5) * 0.5) * 1.1; float d = length(v); float a = atan(v.y, v.x);
    if (id > 0.8 && d < 0.2) { float r = 0.13 + id * 0.05; float lobe = r * (0.92 + 0.08 * cos(a * 5.0 + id * 40.0)); float fold = 0.5 + 0.5 * cos(a * 3.0 - d / r * 9.0 + id * 20.0);
      float open = within(d - lobe); col = mix(col, mix(vec3(0.05, 0.002, 0.008), vec3(0.34, 0.012, 0.035), fold * smoothstep(0.0, 0.7, d / r) * 0.8 + 0.1) * (0.7 + heat), open); dark = mix(dark, 1.0, open); }
  } else if (kind > 0.5 && kind < 1.5) {
    float below = smoothstep(0.0, -9.0, p.y); float lit = 0.55 + heat;
    // The stones are the land's own; over them the years, in streaks and in patches.
    dark = 0.3 * smoothstep(0.35, 0.8, vn(p * vec2(1.7, 0.4) + 3.0) * 0.6 + vn(p * vec2(5.0, 1.1)) * 0.4) + 0.14 * vn(p * 0.6 + 9.0);
    float great = min(${rect('hall')}, min(${rect('chapel')}, ${rect('throne')})) < 1.5 ? 1.0 : 0.0;
    if (great > 0.5 && p.y > 0.5 && p.y < 4.72) {
      // A blind arcade: shafts two metres apart, a moulding over each pair, the stone behind them in shade.
      vec2 g = vec2((fract(p.x / 2.0) - 0.5) * 2.0, p.y - 0.6); float side = abs(g.x); float in1 = g.y < 2.2 ? side - 0.78 : length(vec2(side + 0.5, g.y - 2.2)) - 1.28;
      float deep = within(in1); dark = mix(dark, 0.42 + 0.3 * smoothstep(-0.34, 0.0, in1) * (g.x < 0.0 || g.y > 2.2 ? 1.0 : 0.35) + dark * 0.3, deep); col *= 1.0 - deep * 0.7;
      for (int k = 0; k < 2; k++) { float m = in1 - 0.05 - float(k) * 0.1; float roll = clamp(1.0 - m * m / 0.0016, 0.0, 1.0); float face = 0.5 - m * 11.0 * (g.x < 0.0 ? -1.0 : 1.0); dark = mix(dark, 0.62 - 0.6 * clamp(face, 0.0, 1.0), step(0.02, roll)); col += vec3(0.05, 0.05, 0.054) * roll * clamp(face, 0.0, 1.0) * lit; }
      float cap = within(abs(g.y - 2.2) - 0.07) * within(abs(side - 0.88) - 0.14); dark = mix(dark, 0.1, cap); col += vec3(0.05, 0.05, 0.056) * cap * smoothstep(2.13, 2.27, g.y) * lit;
    }
    // Two string courses, rounded above and undercut below.
    for (int k = 0; k < 2; k++) { float y = (p.y - (k == 0 ? 4.92 : 9.2)) / 0.15; float band = within((abs(y) - 1.0) * 0.15); dark = mix(dark, 0.5 - 0.5 * smoothstep(-1.0, 0.4, y), band); col = mix(col, vec3(0.07, 0.071, 0.078) * smoothstep(-0.2, 0.9, y) * lit, band); dark = max(dark, 0.62 * within((abs(y + 1.35) - 0.35) * 0.15)); }
    // Where the lake stood, and where it still comes down.
    if (p.y < 1.8) { float fur = vn(p * 3.1); float tide = smoothstep(1.7, 0.2, p.y + vn(vec2(p.x * 0.6, 1.0)) * 0.7 + fur * 0.3) * smoothstep(-0.1, 0.0, p.y); dark = max(dark, tide * 0.4); col += vec3(0.012, 0.034, 0.014) * tide * smoothstep(0.4, 0.75, fur * 0.7 + vn(p * 9.0) * 0.3) * lit; }
    float run = smoothstep(0.62, 0.82, vn(vec2(p.x * 1.6, 5.0))) * smoothstep(0.35, 0.75, vn(L * 0.13 + 3.0));
    if (run > 0.0) { dark = max(dark, run * (0.3 + 0.2 * vn(vec2(p.x * 5.0, p.y * 0.6 - uTime * 0.7)))); col += vec3(0.03, 0.055, 0.065) * run * smoothstep(0.66, 0.86, vn(vec2(p.x * 7.0, p.y * 1.4 - uTime * 2.2))); }
    dark = mix(dark, 1.0, below); col *= 1.0 - below;
  } else if (kind > 1.5) {
    dark = 0.2 + 0.24 * smoothstep(0.3, 0.8, vn(L * 0.8) * 0.6 + vn(L * 3.0) * 0.4);
    col += vec3(0.01, 0.024, 0.01) * smoothstep(0.55, 0.8, vn(L * 0.9 + 4.0) * 0.7 + vn(L * 5.0) * 0.3) * (0.5 + heat);
  } else {
    float hall = ${rect('hall')}; float chapel = ${rect('chapel')}; float throne = ${rect('throne')}; float wood = min(${rect('gallery')}, ${rect('library')});
    float baths = ${rect('baths')}; float stitch = ${rect('stitchery')}; float tiled = min(min(baths, stitch), min(${rect('infirmary')}, ${rect('cloister')}));
    float yard = ${rect('lychyard')}; float pens = ${rect('kennels')}; float soil = min(min(yard, pens), min(${rect('gallows')}, maze)); float cobbled = min(${rect('door')}, ${rect('causeway')});
    float carpet = 9.0; vec3 cloth = vec3(0.17, 0.006, 0.016); float lit = 0.5 + heat; float grime = vn(L * 0.5 + 3.0) * 0.6 + vn(L * 2.1) * 0.4;
    if (throne < 1.0) {
      // Jet in great slabs with gold run into the joints, and the sun cut in the middle of it.
      vec2 v = L - vec2(${HOLLOWMERE_KIT.ring.x - V.ox}.0, ${(HOLLOWMERE_KIT.ring.z - V.oz).toFixed(1)}); float r = length(v);
      vec3 s = laid(L, vec2(3.0), 0.0, f); float vn1 = vein(f, s.y); dark = 0.2 + 0.36 * s.y + 0.16 * grime; col += vec3(0.05, 0.046, 0.06) * vn1 * lit; dark = max(dark, 0.7 * crack(f * 0.7, s.y));
      dark = max(dark, 0.8 * within(s.x - 0.055)); col += GILT * within(s.x - 0.034) * smoothstep(0.3, 0.55, grime) * (0.3 + heat) * 0.8;
      // It is let in with old gold, ruled across, and what burns under the floor shows at its edges and through its cracks.
      float m = min(sun(v, 17.0), min(abs(r - 19.4) - 0.16, abs(r - 6.4) - 0.14)); float beat = 0.62 + 0.38 * sin(uTime * 0.8 - r * 0.5); float gilt = within(m);
      vec3 ember = mix(vec3(0.6, 0.08, 0.012), vec3(1.0, 0.44, 0.1), beat * smoothstep(19.0, 5.0, r));
      if (gilt > 0.0) { vec2 b = plates(v * 0.62 + 3.0); float split = smoothstep(0.075, 0.0, b.x + (vn(L * 6.0) - 0.5) * 0.04) * smoothstep(0.3, 0.7, vn(L * 0.5 + 21.0)); float rule = 0.8 + 0.2 * smoothstep(0.2, 0.5, abs(fract(r * 3.0) - 0.5)) * fine(0.06);
        dark = mix(dark, 0.95, gilt); col = mix(col, GILT * (0.55 + 0.45 * b.y) * rule * (0.55 + heat * 0.8) * smoothstep(0.02, -0.16, m), gilt); col += ember * gilt * split * beat * 0.9; }
      col += ember * (within(abs(m) - 0.022) * 0.75 + 0.22 * smoothstep(0.7, 0.0, abs(m))) * (0.35 + 0.65 * beat);
      if (r < 6.3) { // Nothing at all, and its corona licking in over the edge of it.
        float a = atan(v.y, v.x); float lick = vn(vec2(a * 5.0, r * 0.7 - uTime * 0.5)) * 0.6 + vn(vec2(a * 14.0, r * 1.6 - uTime * 0.9)) * 0.4; float rim = smoothstep(3.6 + lick * 1.6, 6.3, r);
        dark = 0.98; col = mix(vec3(0.5, 0.05, 0.01), vec3(1.0, 0.42, 0.1), rim) * rim * rim * smoothstep(0.25, 0.7, lick) * 0.75; }
      carpet = max(abs(L.x - 150.0) - 2.3, 60.0 - L.y);
    } else if (min(hall, chapel) < 0.0) {
      // Chequered marble, veined and here and there cracked; one long carpet and one across it.
      vec2 c = floor(L / 1.8); float black = mod(c.x + c.y, 2.0); vec3 s = laid(L, vec2(1.8), 0.0, f); float vn1 = vein(f, s.y);
      dark = mix(0.1 + 0.2 * s.y * grime + 0.3 * vn1, 0.84 - 0.1 * s.y, black); col += vec3(0.075, 0.07, 0.068) * vn1 * black * lit; float split = crack(f * 0.8, s.y); dark = max(dark, 0.62 * split * (1.0 - black * 0.4)); col += vec3(0.05) * split * black * lit;
      joint(s, L, 0.014, lit, dark, col);
      if (hall < 0.0) { vec2 v = L - vec2(150.0, 194.0); float r = length(v); carpet = max(min(abs(L.x - 150.0) - 2.6, abs(L.y - 200.0) - 1.9), 9.1 - r);
        if (r < 9.0) { // The sun in gold leaf on black marble, trodden thin along the way through it.
          float m = min(sun(v, 8.0), abs(r - 8.6) - 0.09); float ground = within(r - 8.6); dark = mix(dark, max(dark, 0.8), ground); float leaf = within(m) * (1.0 - 0.8 * smoothstep(0.6, 0.74, vn(L * 0.9 + 31.0) * 0.6 + vn(L * 4.0) * 0.25 + smoothstep(2.4, 0.0, abs(v.x)) * 0.12));
          float rule = 0.78 + 0.22 * smoothstep(0.1, 0.4, abs(fract(atan(v.y, v.x) * 14.0) - 0.5)) * fine(0.1); dark = mix(dark, 0.92, leaf); col = mix(col, GILT * rule * (0.72 + 0.5 * vn(L * 1.3)) * (0.5 + heat * 0.9), leaf);
          col += GILT * 0.9 * within(abs(m + 0.05) - 0.022) * fine(0.022) * lit; dark = max(dark, 0.9 * within(abs(m - 0.03) - 0.025)); } }
      else { cloth = vec3(0.06, 0.012, 0.13); carpet = abs(L.x - 150.0) - 2.0;
        // The colours of the glass, lying across the floor in their lozenges and moving as the lake does.
        vec2 w = vec2(L.x + (L.y - 88.0) * 0.12, L.y); float beam = smoothstep(0.17, 0.12, abs(fract(w.x / 8.0) - 0.5)) * smoothstep(34.0, 4.0, L.y - 88.0);
        vec2 g = vec2(w.x * 1.3 + w.y * 0.7, w.x * 1.3 - w.y * 0.7); vec2 e = abs(fract(g) - 0.5); float pane = h21(floor(g)); beam *= 1.0 - 0.7 * smoothstep(0.42, 0.47, max(e.x, e.y));
        col += mix(vec3(0.17, 0.04, 0.3), mix(vec3(0.04, 0.1, 0.32), vec3(0.24, 0.05, 0.13), step(0.8, pane)), step(0.45, pane)) * beam * (0.5 + 0.5 * pane) * (0.5 + 0.35 * vn(L * 0.7 + uTime * 0.3)) * (1.0 - black * 0.5); }
    } else if (wood < 0.0) {
      // Oak boards, pegged at their ends.
      float n = floor(L.x / 0.42); vec2 q = vec2(L.x, L.y + h21(vec2(n, 1.0)) * 3.2); vec3 s = laid(q, vec2(0.42, 3.2), 0.0, f); float id = h21(vec2(n, floor(q.y / 3.2)));
      float grain = vn(vec2(L.x * 26.0, L.y * 1.3 + id * 40.0)) * 0.6 + vn(vec2(L.x * 9.0 + vn(L * 0.9) * 2.0, L.y * 0.5 + id * 9.0)) * 0.4;
      dark = 0.34 * id * id + 0.26 * smoothstep(0.4, 0.8, grain) + 0.12 * grime; joint(vec3(s.xy, s.z), L, 0.011, lit * 0.7, dark, col); dark = max(dark, 0.75 * within(length(vec2(abs(f.x) - 0.12, abs(f.y) - 1.5)) - 0.018) * fine(0.018));
      carpet = L.y > 178.0 ? abs(L.x - 101.0) - 2.2 : max(abs(L.x - 101.0) - 3.4, abs(L.y - 156.0) - 5.0);
    } else if (tiled < 0.0) {
      float bath = baths < 0.0 ? 1.0 : 0.0; vec3 s; vec2 q = stitch < 0.0 ? turned(0.7854) * L : L; vec2 c = floor(q / 0.6);
      if (bath > 0.5) {
        // Eight-sided marble, with a small red stone where four of them meet.
        vec2 g = q / 0.96; vec2 e = abs(fract(g) - 0.5); float cut = e.x + e.y - 0.74; f = (fract(g) - 0.5) * 0.96; c = floor(g); if (cut > 0.0) c = floor(g + 0.5) + 60.0;
        s = vec3((cut > 0.0 ? cut * 0.707 : min(0.5 - max(e.x, e.y), -cut * 0.707)) * 0.96, h21(c), e.x > e.y ? -sign(f.x) : -sign(f.y)); dark = 0.18 * s.y + 0.24 * vein(f, s.y);
        if (cut > 0.0) { dark = 0.86; col += vec3(0.13, 0.008, 0.014) * (0.6 + 0.7 * s.y) * lit; }
      } else { s = laid(q, vec2(0.6), 0.0, f); s.y = h21(c); dark = 0.2 * s.y * s.y + (s.y > 0.93 ? 0.22 : 0.0) + 0.3 * crack(f, h21(c + 7.0)); }
      dark += 0.16 * smoothstep(0.45, 0.8, grime); joint(s, q, 0.012, lit, dark, col);
      // Some have gone from their bed, and some have lost a corner.
      float worn = vn(c * 0.33 + 5.0); float gone = worn > 0.8 && h21(c + 2.0) > 0.4 ? within(-s.x) : worn > 0.66 && h21(c + 4.0) > 0.72 ? within(0.5 * s.x + 0.12 - dot(f, normalize(vec2(h21(c) - 0.5, h21(c + 6.0) - 0.5))) + (vn(L * 9.0) - 0.5) * 0.06) : 0.0;
      if (gone > 0.0) { dark = mix(dark, 0.6 + 0.12 * vn(L * 3.0) + 0.12 * vn(L * 13.0) + 0.16 * smoothstep(0.1, 0.0, s.x), gone); col *= 1.0 - gone * 0.7; }
      // What the drains no longer take stands in the joints.
      if ((bath > 0.5 || stitch < 0.0) && s.x < 0.16) { float red = max(bath, 0.8) * smoothstep(0.46, 0.72, vn(L * 0.24 + 11.0) * 0.75 + vn(L * 1.1) * 0.25); col += vec3(0.2, 0.006, 0.014) * red * within(s.x - 0.026) * (0.45 + 0.4 * vn(L * 1.2 - uTime * 0.4)) * fine(0.03); dark = max(dark, 0.3 * red * smoothstep(0.16, 0.0, s.x)); }
    } else if (soil < 0.0) {
      float lumps = vn(L * 1.3) * 0.5 + vn(L * 3.7) * 0.3 + vn(L * 9.0) * 0.2; dark = 0.42 * smoothstep(0.62, 0.3, lumps);
      // What lies on it: straw in the pens, grass and dead leaf about the graves, leaf and petal in the maze.
      vec4 lay = pens < 0.0 ? vec4(0.8, 0.56, 0.22, 0.8) : yard < 0.0 ? vec4(0.1, 0.15, 0.055, 0.6) : vec4(0.17, 0.1, 0.045, 0.34); vec2 size = pens < 0.0 ? vec2(0.5, 0.04) : yard < 0.0 ? vec2(0.42, 0.055) : vec2(0.28, 0.11);
      for (int k = 0; k < 3; k++) { float n = 2.3 + float(k) * 0.7; vec2 b = litter(turned(float(k) * 1.1 + 0.4) * L + float(k) * 5.0, n, size.x, size.y); float here = b.x * step(b.y, lay.w * smoothstep(0.3, 0.6, vn(L * 0.45 + 17.0 * float(k)) * 0.7 + 0.2)); 
        dark = mix(dark, 0.8, here); col = mix(col, (maze < 0.0 && b.y < 0.09 ? vec3(0.3, 0.012, 0.035) : lay.rgb * (0.5 + fract(b.y * 17.0))) * lit * 0.8, here); }
      // Puddles with whatever light there is lying in them, and wet ground about them.
      float lie = vn(L * 0.42 + 40.0) * 0.74 + vn(L * 1.7) * 0.18 + vn(L * 5.5) * 0.08; float pud = smoothstep(0.69, 0.715, lie); dark = max(dark, 0.5 * smoothstep(0.56, 0.7, lie)); dark = mix(dark, 0.78, pud); if (pud > 0.0) col = mix(col, vec3(0.03, 0.05, 0.056) * (0.6 + heat) * (0.5 + 0.9 * vn(L * 0.6 + vec2(uTime * 0.05, 3.0))) + vec3(0.05, 0.08, 0.09) * web(L * 0.8, uTime) * 0.4 * lit, pud);
      if (abs(lie - 0.703) < 0.012) col += vec3(0.05, 0.07, 0.075) * smoothstep(0.012, 0.0, abs(lie - 0.703)) * smoothstep(0.4, 0.7, vn(L * 1.9 + 8.0)) * lit;
    } else {
      float lie = vn(L * 0.3 + 9.0) * 0.78 + vn(L * 1.9) * 0.16 + vn(L * 6.0) * 0.06; float pud = smoothstep(0.69, 0.76, lie);
      if (cobbled > 0.0) {
        // Flags, worn and settled each its own way, moss in their joints.
        vec3 s = laid(L, vec2(1.6, 1.1), 1.0, f); dark = 0.3 * s.y * s.y + 0.18 * grime + 0.1 * vn(L * 8.0) + 0.08 * smoothstep(0.3, 0.0, s.x); dark = max(dark, 0.6 * crack(f, s.y)); joint(s, L, 0.02, lit, dark, col);
        if (s.x < 0.14) col += vec3(0.014, 0.036, 0.012) * within(s.x - 0.03 - 0.09 * vn(L * 4.0)) * smoothstep(0.45, 0.65, vn(L * 0.4 + 2.0)) * lit;
      } else dark = 0.2 * smoothstep(0.4, 0.8, grime);
      dark = max(dark, 0.46 * smoothstep(0.58, 0.72, lie)); dark = max(dark, 0.62 * pud); if (pud > 0.0) col += (vec3(0.012, 0.024, 0.03) + vec3(0.03, 0.055, 0.065) * web(L * 0.7, uTime) * 0.6) * pud * lit;
    }
    // The carpets: a border, a trellis with a small sun in every space of it, and a weave that is through to the floor where most have trodden.
    if (carpet < 0.12) {
      float thread = weave(L, 11.0); float bare = smoothstep(0.58, 0.8, vn(L * 0.32) * 0.72 + vn(L * 1.4 + 5.0) * 0.2 + vn(L * 6.0) * 0.08); float here = within(carpet + (vn(L * 11.0) - 0.5) * 0.05) * clamp(1.0 - bare * (1.75 - thread), 0.0, 1.0);
      vec2 k = fract(L / 1.3) - 0.5; float field = within(carpet + 0.62); float gold = max(within(abs(carpet + 0.2) - 0.045), within(abs(carpet + 0.62) - 0.014)); gold = max(gold, within(abs(carpet + 0.41) - 0.1 * abs(fract((L.x + L.y) * 1.6) - 0.5) * 2.0) * 0.8);
      gold = max(gold, field * max(within((abs(abs(k.x) + abs(k.y) - 0.5) - 0.013) * 1.3), within(sun(k * 1.3, 0.2)))); 
      vec3 c = mix(cloth * (0.66 + 0.5 * vn(L * 1.1)) * mix(0.75, 1.0, field), GILT * 0.85, gold) * (0.7 + 0.42 * thread) * (0.42 + heat * 1.3);
      dark = max(dark, 0.45 * smoothstep(0.12, 0.0, carpet)); dark = mix(dark, 0.97, here); col = mix(col, c, here);
    }
  }
`;

/* ------------------------------------------------------------ the gates ------------------------------------------------------------ */

/** One gate: two towers and their arch at the mouth of the way, the Duke's sun over it, and bars that go up out of sight. */
function ward(h, w, y) {
  const yaw = Math.atan2(w.nx, w.nz);
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
  const frame = new THREE.Group();
  frame.name = `hollowmere-gate-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  // The gateway stands apart from its bars, so that it can step out of the camera's way.
  const arch = new THREE.Group();
  arch.name = 'hollowmere-gate-arch';
  const [ax, az] = at(0, -w.mouth);
  arch.position.set(h.OX + ax, y, h.OZ + az);
  arch.rotation.y = yaw;
  for (const side of [-1, 1]) {
    const tower = h.model(M.tower[side > 0 ? 1 : 0]);
    tower.position.set(side * 5.7, -0.1, 0);
    // The haunch springs toward +x: the right-hand tower is the left one turned in a glass.
    arch.add(side > 0 ? mirrored(tower) : tower);
    h.hold(...at(side * 5.7, -w.mouth), 1.9, 1.7);
    const [bx, bz] = at(side * 7.9, -w.mouth - 1.8);
    if (h.claim(bx, bz, 0.7, { gap: 0 })) {
      h.put(M.candles[0], bx, y - 0.03, bz, 0, 1.2);
      h.lamp(bx, 2.6, bz, CANDLE, 7, 1);
      h.halo(bx, y + 2.7, bz, 1.9, CANDLE, 0.28, 0.3);
    }
  }
  const key = h.model(M.key[0]);
  key.position.set(0, 9, -0.7);
  arch.add(key);
  const eye = new THREE.Mesh(new THREE.CircleGeometry(0.34, 18), new THREE.MeshBasicMaterial({ color: RED, fog: false, toneMapped: false }));
  eye.position.set(0, 9, -1.32);
  eye.rotation.y = Math.PI;
  arch.add(eye);
  const bars = h.model(P.buildPortcullis(w.half * 2 + 0.7, 6));
  bars.position.y = 6;
  frame.add(bars);
  h.group.add(frame, arch);
  return {
    frame,
    eye,
    arch,
    top: 9.8,
    /** `shut` 1 the bars down across the way, 0 gone up into the arch. */
    set(shut) {
      bars.scale.y = Math.max(0.02, shut);
      bars.visible = shut > 0.03;
    },
  };
}
/** Castle Hollowmere as one of Casindora's dens. `buildCasDen` is passed in (it imports this file). */
export function buildHollowmere(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: HOLLOWMERE_KIT,
    mood: TEAL,
    kindMoods: MOODS,
    moodBoss: MOOD_DUKE,
    dress,
    walls,
    paint,
    rise,
    skin: { head: HEAD, body: SKIN, uniforms: {} },
    ward,
    seat: { x: THRONE.x, z: THRONE.z, hw: 9.5, hd: 8 },
    words: {
      opens: 'The gate goes up',
      again: (name) => `${name}: its host stands again, and the gate is down.`,
      held: (name, left) => `The bars are down. ${left} of the host of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: RED,
    dust: 0x8a93a4,
    light: CANDLE,
  });
}
