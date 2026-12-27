import * as THREE from 'three';
import { CASTLE_FLOORS, CELL, FALENSTINE as V, FALENSTINE_FURNITURE, FALENSTINE_WARPS, KEEP } from '../data/falenstine.js';
import { haloField, lampField, lightShafts, moodBlend, moteField, propYard, roomLight } from './denCraft.js';
import { buildCastleFloor, roomAt } from './falenstineFloor.js';
import { buildFloorShell, isStairwell, lookOf } from './falenstineShell.js';
import * as hung from './falenstineHangings.js';
import { addWoodFire } from './woodFire.js';
import { worldSeconds } from './worldClock.js';

/**
 * The fifteen rooms of Castle Falenstine as they are seen: floors (falenstineFloor.js), walls (falenstineShell.js), what hangs on
 * them (falenstineHangings.js), the furniture where the plan has it (src/data/falenstine.js) and a light of its own in each room.
 * Nothing here stands in anyone's way: the plan alone tells where a hunter can go.
 */

const KW = KEEP.lx1 - KEEP.lx0;
const CANDLE = 0xffb45c;
const FIRE = 0xff8a34;
const QUARTER = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
/** The room a spot of the plan lies in. */
const roomOf = (x, z) => roomAt(x - KEEP.lx0, z);
/** The way a piece on a room's north, south, west and east wall looks. */
const FACING = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 };

/** The light in each room. */
export const MOODS = {
  'great-hall': roomLight(0x34261a, 0x120d0a, 0xffe6c0, 0x6a543a, 0xffd49a, { hemi: 1.75, sunI: 1.05 }),
  kitchens: roomLight(0x3a2618, 0x140c08, 0xffe0b0, 0x704a30, 0xffc484, { hemi: 1.75, sunI: 1 }),
  guardroom: roomLight(0x22262e, 0x0c0e12, 0xe8e6e0, 0x4e4c4c, 0xffd6a0, { hemi: 1.65, sunI: 0.95 }),
  servants: roomLight(0x34281c, 0x120e0a, 0xffe8c4, 0x6a543c, 0xffd8a4, { hemi: 1.75, sunI: 0.95 }),
  armory: roomLight(0x241c1c, 0x0e0a0a, 0xf0dccc, 0x54403a, 0xffbe84, { hemi: 1.65, sunI: 1.05 }),
  'throne-room': roomLight(0x2a1c3c, 0x0e0916, 0xf4e6ff, 0x5c4a6c, 0xffe0b4, { hemi: 1.7, sunI: 1.1 }),
  council: roomLight(0x1e2a24, 0x0a0f0c, 0xf4ecd4, 0x4e4a38, 0xffd8a0, { hemi: 1.7, sunI: 0.95 }),
  library: roomLight(0x1e2634, 0x0a0d13, 0xf6eada, 0x5a4a38, 0xffd8a0, { hemi: 1.7, sunI: 0.95 }),
  ballroom: roomLight(0x3c3430, 0x14110f, 0xfff4e4, 0x786858, 0xffecc8, { hemi: 1.85, sunI: 1.1 }),
  chapel: roomLight(0x1c2a48, 0x090d18, 0xd8e6ff, 0x4a4e64, 0xffe2b4, { hemi: 1.6, sunI: 0.95 }),
  gallery: roomLight(0x34221e, 0x120c0a, 0xffecd4, 0x6a5040, 0xffe0b0, { hemi: 1.8, sunI: 1.05 }),
  chambers: roomLight(0x2a1c34, 0x0e0a12, 0xfae4f0, 0x5a4454, 0xffcf9c, { hemi: 1.65, sunI: 0.95 }),
  treasury: roomLight(0x2c2414, 0x0f0c06, 0xffeac0, 0x5e4c2c, 0xffd070, { hemi: 1.6, sunI: 1.1 }),
  observatory: roomLight(0x141c3a, 0x060912, 0xc4d4ff, 0x3c4260, 0xd8e2ff, { hemi: 1.6, sunI: 0.9 }),
  'war-room': roomLight(0x301a16, 0x100807, 0xffe4cc, 0x60443a, 0xffcc94, { hemi: 1.7, sunI: 1 }),
};

/** A hall's sides, by metres from its storey's north end: the middle of each bay between two piers. */
const BAY = { a: 6.25, b: 14.75, c: 30, d: 40, e: 50, f: 65.25, g: 73.75 };
/** A room's outer side: the bays of the north room and of the south room. */
const SIDE = { a: 6.7, b: 16.1, c: 25.4, d: 34.8, e: 44.3, f: 53.9, g: 63.6, h: 73.2 };

/** What hangs in each storey: [piece, its arguments, the wall it is on, where along it, how high, how broad]. A wall is [side, x or z]. */
const HUNG = [
  [
    // The Great Hall.
    ...['w', 'e'].flatMap((s, k) => [
      ['buildTapestry', [k * 2], s, BAY.c, 0.95, 5], ['buildTapestry', [k * 2 + 1], s, BAY.e, 0.95, 5], ['buildTrophy', [0], s, BAY.a, 1.95, 2], ['buildTrophy', [2], s, BAY.g, 1.95, 2],
    ].map((h) => ['hall', ...h])),
    ['hall', 'buildTrophy', [1], 'n', 325, 1.95, 2], ['hall', 'buildTrophy', [1], 'n', 355, 1.95, 2],
    // Kitchens.
    ['west', 'buildPanRail', [], 'w', SIDE.a, 0, 4], ['west', 'buildPanRail', [], 'w', 31, 0, 4], ['west', 'buildPanRail', [], 'n', 304.5, 0, 4], ['west', 'buildPegRail', [0], 'n', 313.4, 0, 3], ['west', 'buildPanRail', [], 'n', 287, 0, 4], ['west', 'buildPegRail', [0], 's', 296, 0, 3],
    // Guardroom.
    ['west', 'buildArmsRack', [0], 'w', SIDE.e, 0, 3.6], ['west', 'buildHouseShields', [], 'w', SIDE.f, 2.05, 5], ['west', 'buildArmsRack', [1], 'w', SIDE.g, 0, 3.6], ['west', 'buildPegRail', [1], 'n2', 288, 0, 3], ['west', 'buildTrophy', [0], 'n2', 296, 1.95, 2], ['west', 'buildArmsRack', [2], 'n2', 312, 0, 3.6], ['west', 'buildArmsRack', [2], 's2', 304.5, 0, 3.6], ['west', 'buildTrophy', [1], 's2', 295.5, 1.95, 2],
    // The servants' hall.
    ['east', 'buildPegRail', [0], 'e', SIDE.a, 0, 3], ['east', 'buildPanRail', [], 'e', SIDE.b, 0, 4], ['east', 'buildPegRail', [1], 'e', SIDE.c, 0, 3], ['east', 'buildPegRail', [0], 'e', SIDE.d, 0, 3], ['east', 'buildPegRail', [1], 'n', 366.5, 0, 3], ['east', 'buildPanRail', [], 'n', 385.5, 0, 4], ['east', 'buildPegRail', [0], 'n', 393.2, 0, 3],
    // The armory.
    ...[0, 1, 2, 0].map((k, i) => ['east', 'buildArmsRack', [k], 'e', [SIDE.e, SIDE.f, SIDE.g, SIDE.h][i], 0, 3.6]), ['east', 'buildArmsRack', [1], 'n2', 384.4, 0, 3.6], ['east', 'buildTrophy', [1], 'n2', 392.5, 1.95, 2], ['east', 'buildTrophy', [0], 'n2', 368, 1.95, 2],
    ['east', 'buildHouseShields', [], 's2', 375.5, 2.05, 5], ['east', 'buildArmsRack', [0], 's2', 366.5, 0, 3.6], ['east', 'buildArmsRack', [2], 's2', 384.5, 0, 3.6], ['east', 'buildTrophy', [0], 'w2', 65.25, 1.95, 2], ['east', 'buildTrophy', [2], 'w2', 73.75, 1.95, 2],
  ], [
    // The Throne Room.
    ...['w', 'e'].flatMap((s, k) => [
      ['buildTapestry', [k + 2], s, BAY.c, 0.95, 5], ['buildTapestry', [1 - k], s, BAY.e, 0.95, 5], ['buildPortrait', [k * 2 + 1], s, BAY.a, 1.35, 2.2], ['buildPortrait', [k * 2 + 2], s, BAY.g, 1.35, 2.2],
    ].map((h) => ['hall', ...h])),
    ['hall', 'buildRoyalArms', [], 'n', 328, 2.1, 4], ['hall', 'buildRoyalArms', [], 'n', 352, 2.1, 4], ['hall', 'buildTapestry', [0], 's2', 325.2, 0.95, 5], ['hall', 'buildTapestry', [2], 's2', 354.8, 0.95, 5],
    // The council chamber.
    ['west', 'buildPortrait', [5], 'w', SIDE.a, 1.35, 2.2], ['west', 'buildTapestry', [2], 'w', SIDE.b, 0.95, 5], ['west', 'buildTapestry', [0], 'w', SIDE.c, 0.95, 5], ['west', 'buildPortrait', [6], 'w', SIDE.d, 1.35, 2.2], ['west', 'buildPortrait', [7], 'n', 286.5, 1.35, 2.2], ['west', 'buildWarMap', [], 'n', 300, 1.15, 5.2], ['west', 'buildPortrait', [8], 'n', 313.5, 1.35, 2.2],
    // The library: books from the floor up, wherever there is a wall to stand them on.
    ...[SIDE.e, SIDE.f, SIDE.g, SIDE.h].flatMap((z, k) => [-1.45, 1.45].map((d, i) => ['west', 'buildBookWall', [1 + ((k * 2 + i) % 3)], 'w', z + d, 0, 2.9])), ...[286.6, 292.2, 297.6, 309.4, 314.6].map((x, k) => ['west', 'buildBookWall', [1 + (k % 3)], 'n2', x, 0, 2.9]),
    ...[45.4, 48.4, 51.4, 65.4, 68.4, 73.8].map((z, k) => ['west', 'buildBookWall', [1 + (k % 3)], 'e2', z, 0, 2.9]),
    // The ballroom.
    ...[SIDE.a, SIDE.b, SIDE.c, SIDE.d].flatMap((z) => [-1.4, 1.4].map((d) => ['east', 'buildMirror', [1], 'e', z + d, 0.62, 1.7])), ...[366.5, 375.5, 384.5, 393.5].flatMap((x) => [-1.4, 1.4].map((d) => ['east', 'buildMirror', [2], 'n', x + d, 0.62, 1.7])),
  ], [
    // The Royal Gallery: the whole house, two and two.
    ...['w', 'e'].flatMap((s, k) => [BAY.a, BAY.c, BAY.e, BAY.g].flatMap((z, i) => [-1.35, 1.35].map((d, j) => ['hall', 'buildPortrait', [1 + k * 8 + i * 2 + j], s, z + d, 1.35, 2.2]))),
    ['hall', 'buildRoyalArms', [], 'n', 340, 2.1, 4], ['hall', 'buildTapestry', [2], 'n', 330.6, 0.95, 5], ['hall', 'buildTapestry', [0], 'n', 349.4, 0.95, 5], ['hall', 'buildPortrait', [3], 'n', 324, 1.35, 2.2], ['hall', 'buildPortrait', [10], 'n', 356, 1.35, 2.2], ['hall', 'buildTapestry', [3], 's2', 325.2, 0.95, 5], ['hall', 'buildTapestry', [1], 's2', 354.8, 0.95, 5],
    // The royal chambers.
    ['west', 'buildDrapes', [0x6a2a90], 'n', 292, 0, 5], ['west', 'buildDrapes', [0x24487a], 'n', 306, 0, 5], ['west', 'buildPortrait', [11], 'n', 299, 1.35, 2.2], ['west', 'buildMirror', [1], 'n', 313.6, 0.62, 1.7], ['west', 'buildPortrait', [12], 'w', SIDE.a, 1.35, 2.2], ['west', 'buildTapestry', [1], 'w', SIDE.b, 0.95, 5], ['west', 'buildMirror', [2], 'w', 24.6, 0.62, 1.7],
    // The treasury.
    ...[SIDE.e, SIDE.f, SIDE.g, SIDE.h].map((z, k) => ['west', 'buildStrongNiche', [k], 'w', z, 0, 3]), ...[288, 296, 312].map((x, k) => ['west', 'buildStrongNiche', [k], 'n2', x, 0, 3]), ...[286.5, 295.5, 304.5, 313.5].map((x, k) => ['west', 'buildStrongNiche', [k], 's2', x, 0, 3]),
    // The observatory.
    ['east', 'buildStarDial', [], 'n', 375.5, 2.45, 3.6], ['east', 'buildStarDial', [], 'e', SIDE.b, 2.45, 3.6], ['east', 'buildBookWall', [1], 'e', SIDE.a, 0, 2.9], ['east', 'buildBookWall', [2], 'e', SIDE.c, 0, 2.9], ['east', 'buildBookWall', [3], 'n', 365.4, 0, 2.9], ['east', 'buildTapestry', [2], 'n', 393.2, 0.95, 5],
    // The war room.
    ['east', 'buildWarMap', [], 'e', SIDE.f, 1.15, 5.2], ['east', 'buildHouseShields', [], 'e', SIDE.g, 2.05, 5], ['east', 'buildArmsRack', [0], 'e', SIDE.e, 0, 3.6], ['east', 'buildArmsRack', [1], 'e', SIDE.h, 0, 3.6], ['east', 'buildTrophy', [2], 'n2', 384, 1.95, 2], ['east', 'buildArmsRack', [2], 'n2', 392, 0, 3.6], ['east', 'buildTrophy', [0], 'n2', 368, 1.95, 2], ['east', 'buildTapestry', [3], 's2', 375.5, 0.95, 5], ['east', 'buildTrophy', [1], 's2', 384.5, 1.95, 2],
  ],
];

/** Where a wall's face lies: `n2`, `s2` ... are those of the southern room of a side. */
function placeOn(f, wing, wall, along) {
  const s = wall[0];
  const south = wing !== 'hall' && wall[1] === '2';
  const [x0, x1] = wing === 'hall' ? [f.hall.x0, f.hall.x1] : wing === 'west' ? [f.x0 + 2, f.hall.x0 - 2] : [f.hall.x1 + 2, f.x1 - 2];
  const [z0, z1] = wing === 'hall' ? [f.z0 + 2, f.z1 - 2] : south ? [f.z0 + 41, f.z1 - 2] : [f.z0 + 2, f.z0 + 38];
  if (s === 'n' || s === 's') return { x: along, z: s === 'n' ? z0 : z1, yaw: FACING[s], side: (s === 'n') === south && wing !== 'hall' ? 'in' : s };
  return { x: s === 'w' ? x0 : x1, z: f.z0 + along, yaw: FACING[s], side: (s === 'w' && wing === 'west') || (s === 'e' && wing === 'east') ? s : 'in' };
}

/** What hangs in storey `st` (0, 1, 2): { name, args, x, z, yaw, side, up, wide }, x and z in the plan's cells on the wall's face. */
export const hangingsOf = (st) => HUNG[st].map(([wing, name, args, wall, along, up, wide]) => ({ name, args, up, wide, ...placeOn(CASTLE_FLOORS[st], wing, wall, along) }));

/**
 * Builds all that is seen of the castle into `group`, a group to each storey. `M` holds the furniture's models.
 * Returns { update(dt, at, game) }.
 */
export function dressRooms({ world, group, plan, M }) {
  const time = { value: 0 };
  const y = V.ground;
  const cls = (x, z) => plan.cls[z * plan.W + KEEP.lx0 + x];
  const m = world.models;
  const lamps = [];
  const storeys = CASTLE_FLOORS.map((f, st) => {
    const g = new THREE.Group();
    g.name = `falenstine-storey-${f.level}`;
    group.add(g);
    // What closes the storey to each side, with all that hangs on it, is a group of its own: see `update`.
    const sides = Object.fromEntries(['in', 'n', 's', 'w', 'e'].map((k) => {
      const part = new THREE.Group();
      part.name = `falenstine-${f.level}-${k}`;
      g.add(part);
      return [k, { part, yard: propYard(world, part, { ox: KEEP.ox, oz: KEEP.oz, name: `falenstine-${f.level}${k}` }) }];
    }));
    const { yard } = sides.in;
    const halos = [];
    const motes = [];
    const here = [];
    const shed = (x, z, color, r, k) => here.push({ x: x - KEEP.lx0, z, r, k, color });
    const glow = (x, up, z, r, color, k, flicker = 0.12) => halos.push({ x: KEEP.ox + x, y: y + up, z: KEEP.oz + z, r, color, k, flicker });
    const models = new Map();
    const model = (name, args) => { const key = name + args.join(); if (!models.has(key)) models.set(key, hung[name](...args)); return models.get(key); };

    const shell = buildFloorShell(plan, f);
    for (const [k, q] of Object.entries(sides)) q.yard.one(`falenstine-walls-${f.level}${k}`, shell.walls[k], f.x0, y, f.z0);

    // What hangs on the walls, and candles between.
    const taken = [];
    for (const p of hangingsOf(st)) {
      const { name, args, up, wide } = p;
      const off = lookOf(roomOf(p.x + Math.sin(p.yaw), p.z + Math.cos(p.yaw))).kind === 'panel' ? 0.1 : 0.06;
      sides[p.side].yard.put(model(name, args), p.x + Math.sin(p.yaw) * off, y + up, p.z + Math.cos(p.yaw) * off, p.yaw);
      taken.push(p);
      if (name === 'buildStrongNiche') { shed(p.x + Math.sin(p.yaw), p.z + Math.cos(p.yaw), 0xffc040, 5, 0.5); glow(p.x + Math.sin(p.yaw) * 0.5, 1.6, p.z + Math.cos(p.yaw) * 0.5, 2.2, 0xffc040, 0.1); }
    }
    const banners = FALENSTINE_FURNITURE.filter((q) => q.kind === 'banner' && q.z > f.z0 && q.z < f.z1);
    for (const l of shell.lamps) {
      const [x, z] = [f.x0 + l.x, f.z0 + l.z];
      const [nx, nz] = [Math.sin(l.yaw), Math.cos(l.yaw)];
      // None behind a hearth, a case or a picture.
      const prop = [0.6, 1.6, 2.6].some((d) => plan.cls[Math.floor(z + nz * d) * plan.W + Math.floor(x + nx * d)] === CELL.PROP);
      if (prop || taken.some((t) => t.yaw === l.yaw && Math.hypot(t.x - x, t.z - z) < t.wide / 2 + 0.5) || banners.some((b) => Math.hypot(b.x - x, b.z - z) < 1.6)) continue;
      sides[l.side].yard.put(model('buildWallLight', [1 + (Math.round(x + z) % 2)]), x + nx * l.out, y + 2.35, z + nz * l.out, l.yaw);
      shed(x + nx * 1.4, z + nz * 1.4, CANDLE, 9.5, 0.85);
      glow(x + nx * 0.55, 2.85, z + nz * 0.55, 1.9, CANDLE, 0.2);
    }

    // The furniture, where the plan has it.
    const furn = {
      table: (q) => M.table(q.len, q.c), banner: (q) => M.banner(q.c), hearth: () => M.hearth(), shelf: () => M.shelf(), throne: () => M.throne(), bed: (q) => M.bed(q.c), treasure: () => M.treasure(), telescope: () => M.telescope(),
      altar: () => M.altar(), chest: () => m.chest, barrel: () => m.barrel?.[0], cauldron: () => m.cauldron,
    };
    for (const q of FALENSTINE_FURNITURE) {
      if (q.x < KEEP.lx0 || q.z < f.z0 || q.z >= f.z1) continue;
      const parts = furn[q.kind]?.(q);
      if (!parts) continue;
      const yaw = q.kind === 'table' ? ((q.rot || 0) % 2 ? Math.PI / 2 : 0) : QUARTER[q.rot || 0];
      const [nx, nz] = [Math.sin(yaw), Math.cos(yaw)];
      if (q.kind === 'hearth') {
        const prop = sides.w.yard.one('falenstine-hearth', parts, q.x, y, q.z, yaw);
        addWoodFire(prop, world.mats, 0, 0.2, 0.37, 0, 2.05);
        shed(q.x + nx * 3, q.z + nz * 3, FIRE, 15, 1.25);
        glow(q.x + nx * 1.2, 1.4, q.z + nz * 1.2, 4.6, FIRE, 0.26, 0.3);
        motes.push({ x: KEEP.ox + q.x + nx, y: y + 0.8, z: KEEP.oz + q.z + nz, r: 0.9, rise: 3, n: 14, color: 0xff9a40, size: 0.06, speed: 0.5, sway: 0.3 });
        continue;
      }
      // Banners hang on the wall by a scale of their own; everything else stands on the floor.
      if (q.kind === 'banner') { yard.put(parts, q.x, y - 0.15, q.z, yaw, 0.56); continue; }
      yard.put(parts, q.x, y, q.z, yaw);
      if (q.kind === 'table') for (let k = 0; k < q.len / 9; k++) { const l = ((k + 0.5) / Math.ceil(q.len / 9) - 0.5) * q.len; shed(q.x + (yaw ? 0 : l), q.z + (yaw ? l : 0), CANDLE, 6.5, 0.42); }
      if (q.kind === 'treasure') { shed(q.x, q.z, 0xffc24a, 8, 0.8); glow(q.x, 1.4, q.z, 4.5, 0xffc24a, 0.12); motes.push({ x: KEEP.ox + q.x, y: y + 0.8, z: KEEP.oz + q.z, r: 3, rise: 1.6, n: 26, color: 0xffe08a, size: 0.05, speed: 0.12, sway: 0.2 }); }
      if (q.kind === 'throne') shed(q.x, q.z + 3, 0xffd890, 12, 0.7);
      if (q.kind === 'altar') { shed(q.x + nx * 2, q.z, CANDLE, 9, 0.8); glow(q.x + nx * 0.6, 2.4, q.z, 3.4, CANDLE, 0.16); }
      if (q.kind === 'telescope') shed(q.x, q.z, 0x7c9cff, 8, 0.6);
    }
    for (const w of FALENSTINE_WARPS) {
      if (w.from !== 'keep' || w.z < f.z0 || w.z >= f.z1) continue;
      if (/-up$/.test(w.id)) { sides.n.yard.one('falenstine-stairs', M.stairs(), w.x, y, w.z - 2.4); shed(w.x, w.z + 1, CANDLE, 10, 0.6); glow(w.x, 7, f.z0 - 1.6, 3, CANDLE, 0.16); }
      else if (/-down$/.test(w.id)) { shed(w.x, w.z, CANDLE, 8, 0.5); }
      else { sides.s.yard.one('falenstine-portal', M.portal(), w.x, y, f.z1 - 2.1, Math.PI); shed(w.x, w.z, 0xffe0a0, 10, 0.7); }
    }

    // Light through the windows of the outer walls: pale on the floor under them, coloured in the chapel.
    for (let x = f.x0 + 6; x < f.x1 - 4; x += 9) for (const z of [f.z0 + 6, f.z1 - 6]) shed(x, z, lookOf(roomOf(x, z)).glass, 8, 0.3);
    for (let z = f.z0 + 8; z < f.z1 - 4; z += 9) for (const x of [f.x0 + 6, f.x1 - 6]) shed(x, z, lookOf(roomOf(x, z)).glass, 8, 0.3);
    if (st === 1) {
      const at = (x, up, z) => [KEEP.ox + x, y + up, KEEP.oz + z];
      [SIDE.e, SIDE.f, SIDE.g, SIDE.h].forEach((z, k) => {
        g.add(lightShafts(at(397.6, 7.2, f.z0 + z), at(386, 0, f.z0 + z), [[0.8, 1.7, 0]], [0x6aa0ff, 0xffc060, 0xff7080, 0x6aa0ff][k], 0.16, time, 'falenstine-chapel-shaft'));
        shed(386, f.z0 + z, [0x4a80ff, 0xffb040, 0xff5060, 0x4a80ff][k], 6, 0.9);
      });
      motes.push({ x: KEEP.ox + 380, y: y + 5, z: KEEP.oz + 170, r: 15, rise: -3.4, n: 70, color: 0xcfe0ff, size: 0.04, speed: 0.06, sway: 0.5 });
      motes.push({ x: KEEP.ox + 300, y: y + 4.5, z: KEEP.oz + 170, r: 15, rise: -3, n: 50, color: 0xffe0b0, size: 0.04, speed: 0.06, sway: 0.5 });
    }
    if (st === 2) motes.push({ x: KEEP.ox + 380, y: y + 0.6, z: KEEP.oz + 220, r: 15, rise: 4, n: 60, color: 0x9cc0ff, size: 0.05, speed: 0.08, sway: 0.4 });
    for (const q of Object.values(sides)) q.yard.flush();
    g.add(haloField(halos, time, `falenstine-halos-${f.level}`));
    if (motes.length) g.add(moteField(motes, time, `falenstine-air-${f.level}`));
    lamps.push(...here);
    return { f, g, sides };
  });
  const field = lampField(lamps, KW, KEEP.d);
  const floors = buildCastleFloor({ cls: (x, z) => { const f = CASTLE_FLOORS.find((q) => z >= q.z0 && z < q.z1); return f && isStairwell(f, x + KEEP.lx0, z) ? 0 : cls(x, z); }, W: KW, D: KEEP.d, ox: KEEP.ox + KEEP.lx0, oz: KEEP.oz, y, lampAt: field });
  floors.forEach((mesh, k) => storeys[k].g.add(mesh));

  // The light of the room a hunter stands in, come to slowly from that of the last.
  const mood = { from: MOODS['great-hall'], to: MOODS['great-hall'], now: MOODS['great-hall'], t: 1 };
  let last = -1;
  return {
    update(dt, at, game) {
      time.value = worldSeconds() % 4096;
      const z = at ? at.z - KEEP.oz : CASTLE_FLOORS[0].z0;
      const st = Math.max(0, CASTLE_FLOORS.findLastIndex((f) => z >= f.z0 - 5));
      storeys.forEach((s, k) => { s.g.visible = k === st; });
      if (at) {
        const to = MOODS[roomOf(at.x - KEEP.ox, z)];
        // Up or down a stair the light is there at once; from room to room it follows.
        if (st !== last) Object.assign(mood, { from: to, to, now: to, t: 1 });
        else if (to !== mood.to) Object.assign(mood, { from: mood.now, to, t: 0 });
        last = st;
        mood.t = Math.min(1, mood.t + dt / 1.2);
        mood.now = moodBlend(mood.from, mood.to, mood.t);
      }
      if (game?.sky) game.sky.denMood = mood.now;
      if (!game) return;
      // A camera drawn back through the wall behind a hunter looks in past it: that side is not there for as long.
      const { f, sides } = storeys[st];
      const eye = game.camera?.position;
      const [x, d] = eye ? [eye.x - KEEP.ox, eye.z - KEEP.oz] : [340, f.z0 + 40];
      const gone = { n: d < f.z0 + 2, s: d > f.z1 - 2, w: x < f.x0 + 2, e: x > f.x1 - 2 };
      for (const [k, q] of Object.entries(sides)) if ((q.part.visible = !gone[k])) q.yard.thin(game);
    },
  };
}
