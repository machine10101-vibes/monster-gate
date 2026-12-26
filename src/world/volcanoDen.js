import { worldSeconds } from './worldClock.js';
import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { VOLCANO_DEN as V } from '../data/volcanoDen.js';
import { noise, vnoise, segDist, planVolcanoDen } from '../data/denPlans.js';
import {
  DEN_LAND, archAcross, fireField, fountainField, haloField, lampField, lightShafts, lin, moodBlend, moteField, paintMap, paintStone,
  poolSheet, pourSheet, propYard, reachOf, shelvesAt, skinGeometry, skinMesh, smokeField, spacing, wallSpots, wayDist,
} from './denCraft.js';
import { buildAshHeap, buildBasalt, buildCinders, buildObsidian, buildPoolRim, buildSmokers, buildVent } from './emberProps.js';
import {
  buildClawBowl, buildDragonRibs, buildEmberClutch, buildFallenHunter, buildFrozenDrip, buildFumarole, buildMoltenHoard, buildNestWall,
  buildPillows, buildRibArch, buildScoriaOutcrop, buildShedScales, buildShoreCrust, buildSkullGate, buildSpoutCone, buildTalon, buildTubeArch,
} from './craterProps.js';

// The floor plan and the noise it is drawn with live in src/data/denPlans.js, so World 1 can read it too.
export { noise, vnoise, segDist, planVolcanoDen };

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const LOW = 4.6;
const SHELF = 1.25;
const LAVA_H = 0.9;
/** Where the fire lies in the lake and the pools: a hand's breadth under the shore. */
const FIRE_Y = 1.42;
/** The land drawn past the edge of the den's own map, so the crater climbs away behind Volcanum: cells to each side, and to the north. */
const SIDE = 14;
const NORTH = 24;
const LW = W + SIDE * 2;
const LD = D + NORTH;
const CX = V.chamber.x - OX;
const CZ = V.chamber.z - OZ;
const NEST = { x: V.nest.x - OX, z: V.nest.z - OZ };
const LAKE = { x: V.lake.x - OX, z: V.lake.z - OZ, r: V.lake.r };
const POOLS = [[15.5, 99, 2.2], [47, 74, 2.4], [40.5, 49.5, 2], [22, 114, 1.6], ...V.falls.map(([x, z]) => [x, z, 1.8])];

const FIRE = 0xff6a1e;
const GLOW = 0xff8a34;
const BRIM = 0xffc648;

/** The cave, lit by its own floor, and the crater, where what is left of the day comes down the volcano's mouth through its smoke. */
const MOOD = { fog: 0x2c140e, bg: 0x110706, near: 20, far: 84, sky: 0xf0ccb4, ground: 0x94503a, hemi: 1.24, sun: 0xffcca4, sunI: 0.7 };
const MOOD_CRATER = { fog: 0x4a2018, bg: 0x220d0a, near: 34, far: 124, sky: 0xe8ccc4, ground: 0x84483a, hemi: 1.16, sun: 0xffc896, sunI: 1.1 };

/* ------------------------------------------------------------ what stands where ------------------------------------------------------------ */
// In local cells: [x, z, turn, size].

/** Bowls of coals in iron claws, one at every bend. */
const BOWLS = [
  [27.5, 132, 0.4, 1.05], [36.5, 132, -0.4, 1.05], [24.4, 121.8, 0.9, 1], [18.9, 109.4, 0.4, 1], [12.4, 103.8, 0.2, 1], [26.6, 100.6, 1, 1], [32.6, 86.8, 0.3, 1],
  [33.2, 78, 0.7, 1], [48.6, 80, 0.2, 1], [38.5, 67.4, 0.5, 1], [47.6, 60.8, 0.3, 1], [29.4, 53.8, 0.6, 1], [43.2, 55.2, 0.8, 1],
  [23.4, 41.6, 0.4, 1.15], [41.4, 41.4, 0.1, 1.15], [12.4, 30, 0.7, 1.15], [51.6, 30, 0.2, 1.15], [12.9, 17, 0.5, 1.15], [50.2, 17, 0.9, 1.15],
];
const CLUTCHES = [
  [12.8, 94.8, 0.3, 0.95], [14.6, 105, 1.2, 0.85], [26.2, 104.6, 2, 0.8], [33.6, 72.6, 0.7, 1], [48.2, 70.2, 1.6, 0.85], [31, 80.8, 2.6, 0.8],
  [30.2, 57, 0.4, 0.8], [30, 50.4, 1.9, 0.85], [17.2, 35.6, 0.9, 1], [47.4, 35.4, 2.2, 0.95],
];
const FUMAROLES = [
  [27.2, 126.6, 0.2, 0.85], [32.4, 121.4, 1.4, 0.7], [21.8, 118, 0.3, 0.75], [12.4, 98, 2, 0.8], [27.4, 95.4, 0.8, 0.8], [23, 88.4, 1.1, 0.75], [37.6, 82.6, 2.4, 0.8],
  [49.2, 77, 0.7, 0.9], [41.2, 63.8, 1.8, 0.75], [36.2, 59.8, 0.5, 0.75], [11.8, 25.4, 0.4, 1.1], [52.2, 25.4, 1.9, 1.1], [21, 38.6, 2.8, 0.9], [44, 38.4, 0.3, 0.9],
];
const VENTS = [[34.6, 127.4, 0], [28.6, 113.6, 1], [22.2, 92.2, 0], [44.6, 83.2, 1], [37.4, 70.8, 0], [43, 58.8, 1], [13.2, 33, 0], [50.6, 33.9, 1], [15.8, 12.6, 1], [48.2, 12.4, 0]];
/** What is left of hunters: 3 on its knees, 1 and 2 a blade and a shield. */
const HUNTERS = [[34.8, 124.8, -0.5, 3], [28.8, 117.2, -0.7, 1], [17.4, 103.4, 0.6, 2], [30.8, 90.6, -0.9, 3], [35.4, 82.4, 0.3, 1], [46.2, 62.6, -0.8, 2], [24, 37.4, 0.4, 3], [42.2, 36, -0.5, 1], [20.6, 14.8, 0.8, 2], [44.6, 15.2, -0.7, 3]];
/** Round the shore of the lake: how far round (radians, 0 is east, a quarter turn south), what (0 pillows, 1 glass), how big. */
const SHORE = [[0.35, 0, 1], [0.95, 1, 0.8], [2.2, 0, 0.9], [2.85, 1, 0.9], [3.5, 0, 1.05], [4.1, 1, 0.75], [5.3, 0, 0.85], [5.9, 1, 0.95]];
/** Talons of glass over the nest: how far round from due north, how tall. */
const TALONS = [[-0.21, 12.5], [0.21, 12.5], [-0.4, 10.5], [0.4, 10.5], [-0.8, 9], [0.8, 9]];
/** Columns of basalt round the crater's foot, the same way. */
const COLUMNS = [[-1.0, 1], [1.0, 1], [-1.36, 0], [1.36, 0], [-1.9, 1], [1.9, 1], [-2.3, 0], [2.3, 0]];
const NEST_WALLS = [[-7.6, 1.4, 1.2, 1], [7.6, 1.4, -1.2, 1], [-7.2, -3, 1.9, 0.85], [7.2, -3, -1.9, 0.85]];
const HOARDS = [[25.4, 5.6, 0.4, 0.92], [38.8, 5.6, 2.2, 0.92]];
const RIBS = { x: 15.6, z: 22.4, yaw: 1.45 };
const ASH = [[30.2, 112, 0.9], [20.4, 88.6, 0.8], [35.8, 69.4, 0.85], [48.8, 40, 0], [18.6, 39, 0.9], [51.4, 21, 1], [38.4, 47.6, 0.8]];
/** The way under each of the tunnel's own arches, and through the old dragon's ribs: [stretch of the path, how far along it]. */
const TUBES = [[1, 0.5], [3, 0.82]];
const CAGE = [[5, 0.36, 8.4], [5, 0.56, 9], [5, 0.76, 9], [5, 0.95, 8.2]];
const SKULL = { x: 33.4, z: 45.6, yaw: 0.3, scale: 1.24, half: 4.8 };

/**
 * The Volcano Den. A map of its own, far from the overworld: a tunnel the lava left, its floor still split by it, winds
 * from the entry gate past the roosts of the Lava Budge Dragons, through the ribs and out between the jaws of the dragon
 * that held the crater before. A lake of lava fills the middle of the crater and throws fire up toward the volcano's
 * mouth; more of it comes down the terraces behind. Volcanum waits on the far shore, in his nest under talons of glass.
 *
 * The floor plan is World 1's (src/data/denPlans.js); this is what a hunter sees. Everything comes from fixed seeds and
 * what moves runs on World 1's clock, so it is the same on every screen.
 */
export function buildVolcanoDen(world) {
  const { open, lava, shore } = planVolcanoDen();
  const cellOpen = (x, z) => x >= 0 && z >= 0 && x < W && z < D && open[z * W + x] === 1;
  const H = new Float32Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    if (!open[i]) H[i] = wallHeight(cellOpen, x, z);
    else if (lava[i]) H[i] = LAVA_H;
    else if (shore[i]) H[i] = FLOOR - 0.4;
    else H[i] = FLOOR + noise(x, z, 5) * 0.05 + vnoise(x * 0.17, z * 0.17, 6) * 0.08;
  }
  const group = new THREE.Group();
  group.name = 'volcano-den';
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return 30;
    return H[lz * W + lx];
  };

  /* ------------------------------ what blocks a step, and what gives light ------------------------------ */
  // Set out at once (the den's shared decor and the monsters keep clear of these); the models come with prepare().
  const lights = [];
  const lamps = [];
  /** A lamp: seen as a light when it is one of the nearest, and always laid into the stone round it. */
  const lamp = (lx, up, lz, color, r = 6.5, k = 1) => {
    lights.push({ x: OX + lx, y: FLOOR + up, z: OZ + lz, color });
    lamps.push({ x: lx, z: lz, r, k, color });
  };
  const circle = (lx, lz, r) => world.circle(OX + lx, OZ + lz, r);
  /** A row of `n` circles along something that lies `yaw` about (lx, lz). */
  const row = (lx, lz, yaw, n, step, r) => {
    for (let k = 0; k < n; k++) circle(lx + Math.cos(yaw) * (k - (n - 1) / 2) * step, lz - Math.sin(yaw) * (k - (n - 1) / 2) * step, r);
  };

  for (const [dx, dz, r, k] of [[0, 0, 17, 0.95], [-9, -4, 11, 0.4], [9, 4, 11, 0.4]]) lamp(LAKE.x + dx, 3.4, LAKE.z + dz, FIRE, r, k);
  lamp(NEST.x, 4, NEST.z + 3, 0xffa060, 12, 0.4);
  for (const [px, pz, pr] of POOLS) {
    // The middle fall lands right behind Volcanum: only the fire itself stops a step there.
    circle(px, pz, pr + (px === NEST.x ? 0.2 : 0.75));
    lamp(px, 1.4, pz, FIRE, pz < 10 ? 7 : 9 + pr, pz < 10 ? 0.75 : 1.3);
  }
  for (const [lx, lz, , s] of BOWLS) {
    circle(lx, lz, 0.55 * s);
    lamp(lx, 2.7 * s, lz, GLOW, 8.5, 1.1);
  }
  CLUTCHES.forEach(([lx, lz, , s]) => {
    circle(lx, lz, 1.75 * s);
    lamp(lx, 1.1, lz, FIRE, 5.6, 0.95);
  });
  for (const [lx, lz, , s] of FUMAROLES) {
    circle(lx, lz, 1.3 * s);
    lamp(lx, 1.2, lz, BRIM, 5, 0.8);
  }
  for (const [lx, lz] of VENTS) {
    circle(lx, lz, 1.15);
    lamp(lx, 1.9, lz, GLOW, 6.4, 0.95);
  }
  for (const [lx, lz] of HUNTERS) circle(lx, lz, 0.62);
  for (const [lx, lz, s] of ASH) if (s) circle(lx, lz, 1.2 * s);
  const shoreAt = SHORE.map(([a, kind, s]) => ({ lx: LAKE.x + Math.cos(a) * 9.9, lz: LAKE.z + Math.sin(a) * 9.9, yaw: a * 2.3, kind, s }));
  for (const p of shoreAt) circle(p.lx, p.lz, 1.05 * p.s);
  const rim = (a, r) => [CX + Math.sin(a) * r, CZ - Math.cos(a) * r];
  const talons = TALONS.map(([a, tall]) => ({ at: rim(a, 20.6), yaw: Math.atan2(-Math.sin(a), Math.cos(a)), tall }));
  for (const t of talons) circle(...t.at, 1.25);
  const columns = COLUMNS.map(([a, k]) => ({ at: rim(a, 20.4), k, yaw: a * 3 }));
  for (const c of columns) {
    circle(...c.at, 1.75);
    lamp(c.at[0], 1.2, c.at[1], FIRE, 5.5, 0.6);
  }
  const nestWalls = NEST_WALLS.map(([dx, dz, yaw, s]) => ({ lx: NEST.x + dx, lz: NEST.z + dz, yaw, s }));
  for (const w of nestWalls) row(w.lx, w.lz, w.yaw, 4, 1.3 * w.s, 0.8);
  for (const [lx, lz, , s] of HOARDS) {
    circle(lx, lz, 1.9 * s);
    lamp(lx, 1.4, lz, 0xffd060, 5, 0.6);
  }
  row(RIBS.x, RIBS.z, RIBS.yaw, 5, 1.7, 1.1);
  const across = (seg, t) => archAcross(cellOpen, V.path[seg], V.path[seg + 1], t, 4.2, 6.4);
  const tubes = TUBES.map(([seg, t]) => across(seg, t));
  const cage = CAGE.map(([seg, t, tall]) => ({ ...across(seg, t), tall }));
  for (const a of [...tubes, ...cage]) for (const s of [-1, 1]) circle(a.x + a.nx * s * (a.half + 0.4), a.z + a.nz * s * (a.half + 0.4), 0.95);
  for (const a of tubes) lamp(a.x, 5, a.z, FIRE, 6.5, 0.6);
  // The jaws of the skull, along both sides of the way out into the crater, and its cheeks.
  const skullAt = (x, z) => {
    const [c, s] = [Math.cos(SKULL.yaw), Math.sin(SKULL.yaw)];
    return [SKULL.x + (c * x + s * z) * SKULL.scale, SKULL.z + (c * z - s * x) * SKULL.scale];
  };
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) circle(...skullAt(s * (SKULL.half + 0.62 - k * 0.11), k * 1.3), 0.82 * SKULL.scale);
  const [jawX, jawZ] = skullAt(0, 3.4);
  lamp(jawX, 5.4, jawZ, 0xffa050, 8, 0.8);

  // Black glass and small columns grow out of the foot of the walls wherever nothing else stands.
  const taken = [
    ...POOLS.map(([x, z, r]) => [x, z, r + 1.4]), ...BOWLS.map(([x, z]) => [x, z, 1.6]), ...CLUTCHES.map(([x, z]) => [x, z, 3]), ...FUMAROLES.map(([x, z]) => [x, z, 2.4]),
    ...VENTS.map(([x, z]) => [x, z, 2.2]), ...HUNTERS.map(([x, z]) => [x, z, 1.8]), ...ASH.map(([x, z]) => [x, z, 2.2]), ...HOARDS.map(([x, z]) => [x, z, 3]),
    ...[...talons, ...columns].map((t) => [...t.at, 3]), ...nestWalls.map((w) => [w.lx, w.lz, 3.6]), ...V.dragons.map(([x, z]) => [x - OX, z - OZ, 2.6]),
    ...[...tubes, ...cage].flatMap((a) => [-1, 1].map((s) => [a.x + a.nx * s * a.half, a.z + a.nz * s * a.half, 2.2])),
    ...[0, 2, 4, 6, 8].flatMap((z) => [-1, 1].map((s) => [...skullAt(s * SKULL.half, z), 2.4])), [RIBS.x, RIBS.z, 7], [V.gate.x - OX, V.gate.z - OZ, 6],
  ];
  const free = (x, z, r) => !taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < r + tr - 0.6);
  const spots = wallSpots(cellOpen, W, D, 79);
  const apart = spacing();
  const glass = [];
  for (const s of spots) {
    const lx = s.x + 0.5 + s.nx * 0.95;
    const lz = s.z + 0.5 + s.nz * 0.95;
    if (s.n < 0.34 || lava[Math.floor(lz) * W + Math.floor(lx)] || wayDist(V.path, lx, lz) < 3.5 || !free(lx, lz, 1) || !apart(lx, lz, 4.6)) continue;
    const v = (s.n * 977) % 1;
    glass.push({ lx, lz, yaw: s.n * 40, s: 0.55 + v * 0.42, k: Math.floor(s.n * 991) % 5 });
    circle(lx, lz, 0.75 * (0.55 + v * 0.42) + 0.25);
    lamp(lx, 1.2, lz, FIRE, 4.6, 0.55);
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'volcano-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);

  let made = null;
  /** The land, the props and the fire, built the first time a hunter goes in. */
  const build = () => {
    if (made) return made;
    const time = { value: 0 };
    const land = plotLand({ cellOpen, open, lava, shore, H, lamps });
    group.add(buildTerrainMeshes(land, world.mats.terrain, { width: LW, depth: LD, ox: OX - SIDE, oz: OZ - NORTH, ...DEN_LAND }));
    group.add(buildSkin(land, time));
    const yard = propYard(world, group, { ox: OX, oz: OZ, name: 'volcano' });
    const floorAt = (lx, lz) => sample(OX + lx, OZ + lz);
    const at = (lx, y, lz, more) => ({ x: OX + lx, y, z: OZ + lz, ...more });
    const fires = [];
    const halos = [];
    const motes = [];
    const smoke = [];
    const steam = [];

    /* the lake, the pools, and the lavafalls down the terraces of the crater */
    const wet = [];
    // It runs on in under the shore, so its hot rim lies along the crust and not along the steps of the map.
    for (let i = 0; i < W * D; i++) if (lava[i]) wet.push({ x: OX + (i % W), y: FIRE_Y, z: OZ + Math.floor(i / W) });
      else if (shore[i] && (lava[i - 1] || lava[i + 1] || lava[i - W] || lava[i + W])) wet.push({ x: OX + (i % W), y: FIRE_Y, z: OZ + Math.floor(i / W) });
    group.add(poolSheet(wet, 'lava', time, 'volcano-lava-lake'));
    const { pours, ledges } = lavafalls(land);
    group.add(pourSheet(pours, 'lava', time, 'volcano-lavafalls'), poolSheet(ledges, 'lava', time, 'volcano-ledges'));
    const rims = [buildPoolRim(1), buildPoolRim(2)];
    POOLS.forEach(([x, z, r], k) => {
      if (x !== NEST.x) yard.put(rims[k % 2], x, FLOOR - 0.12, z, k * 1.3, r / 1.72);
      halos.push(at(x, FLOOR + 0.6, z, { r: r + 2.2, color: FIRE, k: 0.26, flicker: 0.2 }));
      motes.push(at(x, FLOOR, z, { r: r * 0.8, rise: 3.6, n: 20, color: 0xff9030, size: 0.08, speed: 0.3, sway: 0.5 }));
    });
    for (const [x, z] of V.falls) {
      fires.push(at(x - 1, FIRE_Y - 0.1, z - 0.4, { w: 1.5, h: 1.6 }), at(x + 1, FIRE_Y - 0.1, z - 0.3, { w: 1.3, h: 1.3 }));
      halos.push(at(x, FLOOR + 6, z - 2.4, { r: 4.6, color: FIRE, k: 0.11, flicker: 0.1 }));
      smoke.push(at(x, FLOOR + 1, z, { r: 1.4, rise: 11, n: 7, size: 2.6, speed: 0.09, drift: 1.4 }));
    }
    const cones = [buildSpoutCone(1), buildSpoutCone(2)];
    const throws = [];
    V.spouts.forEach(([x, z], k) => {
      const s = [1.05, 0.72, 0.78, 0.66][k];
      yard.put(cones[k % 2], x, FIRE_Y - 0.4, z, k * 1.9, s);
      const y = FIRE_Y + 2.6 * s;
      throws.push(at(x, y, z, { r: 0.5 * s, vy: 19 * s, out: 1.5, n: 90, size: 0.42 }), at(x, y, z, { r: 0.4 * s, vy: 9.5, out: 2.6, n: 60, size: 0.3 }));
      fires.push(at(x, y - 0.5, z, { w: 2.1 * s, h: 5.4 * s }));
      halos.push(at(x, y + 1.6, z, { r: 4.6 * s, color: 0xff7428, k: 0.24, flicker: 0.3 }));
      smoke.push(at(x, y + 3, z, { r: 1.2, rise: 20, n: 9, size: 4, speed: 0.07, drift: 2.6 }));
    });
    // Where the falls land and the falls leap: gouts of it.
    for (const [x, z] of V.falls) throws.push(at(x, FIRE_Y, z - 0.8, { r: 0.9, vy: 5, out: 1.6, n: 34, size: 0.2 }));
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4;
      const r = LAKE.r * Math.sqrt((k + 0.5) / 9) * 0.86;
      throws.push(at(LAKE.x + Math.cos(a) * r, FIRE_Y, LAKE.z + Math.sin(a) * r, { r: 0.3, vy: 4.4, out: 0.9, n: 12, size: 0.24 }));
      if (k % 3 === 0) fires.push(at(LAKE.x + Math.cos(a) * r, FIRE_Y - 0.1, LAKE.z + Math.sin(a) * r, { w: 1.8, h: 1.5 }));
    }
    halos.push(at(LAKE.x, FLOOR + 2.4, LAKE.z, { r: 13, color: 0xff5a18, k: 0.12, flicker: 0.12 }));
    motes.push(at(LAKE.x, FLOOR, LAKE.z, { r: LAKE.r, rise: 15, n: 150, color: 0xff9a3a, size: 0.13, speed: 0.13, sway: 1.1 }));

    /* the way in: bowls, clutches, vents, brimstone, and the hunters who came before */
    const bowls = [buildClawBowl(1), buildClawBowl(2)];
    BOWLS.forEach(([x, z, yaw, s], k) => {
      const y = floorAt(x, z);
      yard.put(bowls[k % 2], x, y - 0.06, z, yaw, s);
      fires.push(at(x, y + 2.05 * s, z, { w: 1.6 * s, h: 2.1 * s }));
      halos.push(at(x, y + 2.8 * s, z, { r: 3 * s, color: GLOW, k: 0.4, flicker: 0.3 }));
      motes.push(at(x, y + 2.6 * s, z, { r: 0.5, rise: 2.8, n: 9, color: 0xffa040, size: 0.07, speed: 0.4, sway: 0.4 }));
    });
    const clutches = [buildEmberClutch(1), buildEmberClutch(2), buildEmberClutch(3)];
    CLUTCHES.forEach(([x, z, yaw, s], k) => {
      yard.put(clutches[k % 3], x, floorAt(x, z) - 0.08, z, yaw, s);
      halos.push(at(x, FLOOR + 0.9, z, { r: 2.7 * s, color: FIRE, k: 0.3, flicker: 0.12 }));
      motes.push(at(x, FLOOR + 0.8, z, { r: 1.4, rise: 2.4, n: 8, color: 0xff8030, size: 0.07, speed: 0.2, sway: 0.4 }));
    });
    const mouths = [buildFumarole(1), buildFumarole(2), buildFumarole(3)];
    FUMAROLES.forEach(([x, z, yaw, s], k) => {
      yard.put(mouths[k % 3], x, floorAt(x, z) - 0.06, z, yaw, s);
      halos.push(at(x, FLOOR + 1, z, { r: 2.2 * s, color: BRIM, k: 0.22, flicker: 0.1 }));
      steam.push(at(x, FLOOR + 0.7 * s, z, { r: 0.25, rise: 4.6, n: 8, size: 1.1 * s, speed: 0.2, drift: 0.7 }));
    });
    const vents = [buildVent(1), buildVent(2, 2.3)];
    VENTS.forEach(([x, z, k]) => {
      yard.put(vents[k], x, floorAt(x, z) - 0.08, z, x, 0.95);
      const y = FLOOR + (k ? 1.8 : 1.45);
      fires.push(at(x, y, z, { w: 0.9, h: 1.6 }));
      halos.push(at(x, y + 0.5, z, { r: 2.4, color: GLOW, k: 0.34, flicker: 0.3 }));
      smoke.push(at(x, y + 1, z, { r: 0.2, rise: 6, n: 6, size: 1.5, speed: 0.15, drift: 0.8 }));
      motes.push(at(x, y, z, { r: 0.4, rise: 3.4, n: 12, color: 0xffa040, size: 0.07, speed: 0.4, sway: 0.5 }));
    });
    const dead = [null, buildFallenHunter(1), buildFallenHunter(2), buildFallenHunter(3)];
    for (const [x, z, yaw, k] of HUNTERS) yard.put(dead[k], x, floorAt(x, z) - 0.06, z, yaw, 1);
    const heaps = [buildAshHeap(1), buildAshHeap(2), buildAshHeap(3)];
    ASH.forEach(([x, z, s], k) => s && yard.put(heaps[k % 3], x, floorAt(x, z) - 0.05, z, k * 1.7, s));
    const shards = [buildObsidian(1), buildObsidian(2, 5.6), buildObsidian(3, 3.4), buildBasalt(1, 5.4), buildSmokers(1)];
    for (const g of glass) {
      yard.put(shards[g.k], g.lx, floorAt(g.lx, g.lz) - 0.1, g.lz, g.yaw, g.s);
      if (g.k === 4) steam.push(at(g.lx, FLOOR + 4.6 * g.s, g.lz, { r: 0.3, rise: 3.6, n: 5, size: 1, speed: 0.17, drift: 0.6 }));
    }
    const pillows = [buildPillows(1), buildPillows(2)];
    for (const p of shoreAt) yard.put(p.kind ? shards[p.lx > LAKE.x ? 0 : 2] : pillows[p.lx > LAKE.x ? 0 : 1], p.lx, FLOOR - 0.55, p.lz, p.yaw, p.kind ? p.s * 0.8 : p.s);

    const crusts = [buildShoreCrust(1), buildShoreCrust(2), buildShoreCrust(3)];
    for (let k = 0; k < 19; k++) {
      const a = (k / 19) * Math.PI * 2;
      const d = LAKE.r + 0.62 + (hash3(k, 7, 1, 71) - 0.5) * 0.3;
      yard.put(crusts[k % 3], LAKE.x + Math.cos(a) * d, FLOOR - 0.52, LAKE.z + Math.sin(a) * d, Math.PI / 2 - a, 0.98 + hash3(k, 8, 1, 71) * 0.2);
    }

    /* the crater: columns, the old dragon's bones, and Volcanum's nest under its talons */
    const stands = [buildBasalt(2, 7.4), buildBasalt(4, 12)];
    for (const c of columns) yard.put(stands[c.k], c.at[0], FLOOR - 0.1, c.at[1], c.yaw, 1);
    yard.put(buildDragonRibs(2), RIBS.x, FLOOR - 0.25, RIBS.z, RIBS.yaw);
    talons.forEach((t, k) => yard.one('volcano-talon', buildTalon(k + 1, t.tall), t.at[0], FLOOR - 0.3, t.at[1], t.yaw));
    const banks = [buildNestWall(1), buildNestWall(2)];
    nestWalls.forEach((w, k) => yard.put(banks[k % 2], w.lx, FLOOR - 0.08, w.lz, w.yaw, w.s));
    const gold = [buildMoltenHoard(1), buildMoltenHoard(2)];
    HOARDS.forEach(([x, z, yaw, s], k) => {
      yard.put(gold[k], x, FLOOR - 0.08, z, yaw, s);
      halos.push(at(x, FLOOR + 1.2, z, { r: 2.8, color: 0xffd060, k: 0.3, flicker: 0.1 }));
      motes.push(at(x, FLOOR + 0.9, z, { r: 1.6, rise: 1.4, n: 12, color: 0xffe08a, size: 0.09, speed: 0.22, sway: 0.2 }));
    });

    /* underfoot: scales the dragons have shed, and cinders. Nothing a hunter trips on. */
    const litter = [buildShedScales(1), buildShedScales(2), buildCinders(1), buildCinders(2), buildCinders(3)];
    const lay = spacing();
    for (let k = 0; k < 900; k++) {
      const x = 4 + hash3(k, 1, 3, 71) * (W - 8);
      const z = 4 + hash3(k, 2, 3, 71) * (D - 12);
      const i = Math.floor(z) * W + Math.floor(x);
      if (!open[i] || lava[i] || shore[i] || Math.hypot(x - NEST.x, z - NEST.z) < 3 || !free(x, z, 0.2) || !lay(x, z, 5.4)) continue;
      yard.put(litter[k % 5], x, floorAt(x, z) + 0.02, z, k, 0.85 + (k % 4) * 0.12);
    }

    /* the walls: shoulders of scoria standing out of them, lava frozen as it ran over their edges */
    const outcrops = [1, 2, 3, 4, 5, 6].map((s) => buildScoriaOutcrop(s));
    const drips = [1, 2, 3, 4].map((s) => buildFrozenDrip(s));
    const room = spacing();
    for (const s of spots) {
      if (s.nz < 0 || s.z > D - 9) continue;
      const h = H[s.z * W + s.x];
      const x = s.x + 0.5;
      const z = s.z + 0.5;
      const v = (s.n * 997) % 1;
      if (POOLS.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < pr + 2.2)) continue;
      if (s.n < 0.24 && free(x, z, 0.6) && room(x, z, 3.4)) yard.put(outcrops[Math.floor(v * 6)], x + s.nx * 0.1, FLOOR - 0.15, z + s.nz * 0.1, s.yaw + (v - 0.5) * 0.5, 0.8 + ((s.n * 53) % 1) * 0.6);
      else if (h > 5.4 && s.n > 0.6 && room(x, z, 2.4)) yard.put(drips[Math.floor(v * 4)], x + s.nx * 0.56, h + 0.05, z + s.nz * 0.56, s.yaw, 0.8 + v * 0.55);
    }
    // And up the terraces behind the nest, where nobody walks.
    for (let k = 0; k < 44; k++) {
      const a = (hash3(k, 4, 3, 73) - 0.5) * 2.7;
      const r = V.chamber.r + 1.5 + hash3(k, 5, 3, 73) * 17;
      const [x, z] = rim(a, r);
      const y = land.at(Math.floor(x), Math.floor(z));
      if (y === null || V.falls.some(([fx, fz]) => Math.abs(fx - x) < 3.4 && z < fz) || !room(x, z, 4.6)) continue;
      yard.put(shards[k % 4], x, y - 0.4, z, k, 0.9 + hash3(k, 6, 3, 73) * 0.9);
    }
    yard.flush();

    /* what a hunter walks under */
    const arches = [
      ...tubes.map((a, k) => yard.one('volcano-tube-arch', buildTubeArch(a.half, k + 1), a.x, FLOOR - 0.2, a.z, a.along)),
      ...cage.map((a, k) => yard.one('volcano-rib-arch', buildRibArch(a.half, a.tall, k + 1), a.x, FLOOR - 0.2, a.z, a.along)),
      yard.one('volcano-skull-gate', buildSkullGate(SKULL.half), SKULL.x, FLOOR - 0.15, SKULL.z, SKULL.yaw, SKULL.scale),
    ];
    // The skull is deep as well as wide: all of its head counts, from the hinge to the nose, and not only a line across it.
    const head = [0, 3, 6, 9, 12].flatMap((z) => [-3.6, 0, 3.6].map((x) => (([px, pz]) => [OX + px, FLOOR + 7.4 * SKULL.scale, OZ + pz])(skullAt(x, z))));
    const sight = arches.map((g) => ({ g, line: g.name === 'volcano-skull-gate' ? head : archLine(g) }));
    for (const s of [-1, 1]) halos.push(at(...(([x, z]) => [x, FLOOR + 7.6 * SKULL.scale, z])(skullAt(s * 3.4, 3)), { r: 2.8, color: 0xff9a30, k: 0.42, flicker: 0.18 }));

    /* the air: fire thrown up, embers, ash coming down, smoke, and the light from the volcano's mouth */
    const reach = [];
    for (let k = 0; k < 40; k++) {
      const z = 8 + k * 3.2;
      const p = V.path.reduce((best, [px, pz]) => (Math.abs(pz - z) < Math.abs(best[1] - z) ? [px, pz] : best), V.path[0]);
      reach.push(at(z < 46 ? CX : p[0], FLOOR + 0.3, z, { r: z < 46 ? 19 : 7, rise: 5, n: z < 46 ? 9 : 6, color: 0xff8a34, size: 0.07, speed: 0.16, sway: 0.9 }));
    }
    group.add(
      fireField(fires, time, 'volcano-fires'), haloField(halos, time, 'volcano-halos'), fountainField(throws, time, 'volcano-lava-spouts'),
      moteField([...motes, ...reach, at(CX, FLOOR + 24, CZ, { r: 20, rise: -24, n: 260, color: 0xb8a49a, size: 0.08, speed: 0.045, sway: 1.6 })], time, 'volcano-embers'),
      smokeField(smoke, { low: 0x6a2c16, high: 0x1c1416, k: 0.6 }, time, 'volcano-smoke'),
      smokeField(steam, { low: 0xd8bc6a, high: 0x8c7c6c, k: 0.34 }, time, 'volcano-steam'),
      lightShafts([V.chamber.x - 5, FLOOR + 34, V.chamber.z - 16], [V.chamber.x, FLOOR, V.chamber.z - 4], [[6, 13, 0], [3, 6, -5], [2.4, 5, 7]], 0xffb888, 0.075, time, 'volcano-mouth-light'),
      heatHaze(time),
    );
    made = { time, sight, yard };
    return made;
  };

  let minimap = null;
  return {
    kind: 'volcano',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (minimap ||= paintDenMap(open, lava));
    },
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    enterNote: 'Lava Budge Dragons guard the long cave. Volcanum waits beyond the lava lake.',
    /** What stands where: the Lava Budge Dragons along the cave, then Volcanum on the far shore. */
    posts: [
      ...V.dragons.map(([x, z]) => ({ type: 'lavabudgedragon', x, z, delay: 45 })),
      { type: 'volcanum', x: V.nest.x, z: V.nest.z, delay: 120 },
    ],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    prepare() {
      build();
    },
    heightAt: sample,
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
    walkable(x, z) {
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return false;
      return open[lz * W + lx] === 1 && !lava[lz * W + lx];
    },
    /** The shared decor keeps off the middle of the way. */
    noDecor(x, z) {
      return wayDist(V.path, x - OX, z - OZ) < 1.6;
    },
    /** The lava, the fire, the embers and the smoke, on World 1's clock. Called every frame while the den is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible || !made) return;
      made.time.value = worldSeconds() % 4096;
      if (game?.sky) game.sky.denMood = at ? moodBlend(MOOD, MOOD_CRATER, (V.chamber.r + 9 - Math.hypot(at.x - V.chamber.x, at.z - V.chamber.z)) / 12) : MOOD;
      for (const { g } of made.sight) g.visible = true;
      if (at && game?.camera) stepAside(made.sight, game.camera.position, at, 3.4);
      if (game) made.yard.thin(game);
    },
  };
}

/** How high the rock stands at a wall cell, on the den's map or past the edge of it. */
function wallHeight(cellOpen, x, z) {
  if (z >= 130) return LOW + SHELF * (noise(x >> 1, z >> 1, 65) > 0.6 ? 1 : 0);
  const swell = vnoise(x * 0.24, z * 0.24, 77);
  const crater = z < CZ + 10 && Math.hypot(x + 0.5 - CX, z + 0.5 - CZ) - V.chamber.r < 40;
  if (!crater) return LOW + SHELF * shelvesAt(cellOpen, x, z, { seed: 77 });
  // The crater wall behind Volcanum climbs in terraces to the volcano's mouth; toward the way in it stays low.
  const back = Math.max(0, Math.min(1, (CZ + 10 - z) / 22));
  const beyond = (Math.hypot(x + 0.5 - CX, z + 0.5 - CZ) - V.chamber.r + (vnoise(x * 0.16, z * 0.16, 78) - 0.5) * 2.4) * (0.3 + back * 0.7);
  let h = beyond < 2 ? 7.2 : beyond < 4.6 ? 10.6 : beyond < 8 ? 14.4 : beyond < 12 ? 18.6 : beyond < 16.5 ? 23.4 : 28.6;
  h += SHELF * (Math.round(swell * 1.6) + (noise(x, z, 79) > 0.9 ? 1 : 0));
  return h;
}

/* ------------------------------------------------------------ the stone ------------------------------------------------------------ */

const C = Object.fromEntries(Object.entries({
  floor: 0x5a4c4c, pale: 0x86746c, trod: 0x8e7a6e, ash: 0x968c8a, cinder: 0x7c4234, burnt: 0x38221e, nest: 0x6a5244, coal: 0x2a2224,
  scoria: 0x8a4230, rust: 0x6a3026, plum: 0x4c3a44, char: 0x3c3438, tuff: 0x9a8064, basalt: 0x565056,
}).map(([k, v]) => [k, lin(v)]));
const BEDS = [C.char, C.scoria, C.basalt, C.rust, C.plum, C.basalt, C.scoria, C.tuff];
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** The land as it is drawn, with the crater's terraces past the edge of the map, painted: { H, top, tint, ..., at(x, z), open, heat }. */
function plotLand({ cellOpen, open, lava, shore, H, lamps }) {
  const N = LW * LD;
  const flat = new Float32Array(N);
  const land = { H: new Float32Array(N), zone: new Uint8Array(N), top: new Uint8Array(N), tint: new Float32Array(N * 3), pathMask: flat, slope: flat, forest: flat, open: new Uint8Array(N) };
  // Distance to the nearest lava, for the heat in the ground round it.
  const cool = new Float32Array(W * D).fill(99);
  for (let i = 0; i < W * D; i++) if (lava[i]) cool[i] = 0;
  for (let pass = 0; pass < 8; pass++) for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const i = z * W + x;
    cool[i] = Math.min(cool[i], cool[i - 1] + 1, cool[i + 1] + 1, cool[i - W] + 1, cool[i + W] + 1);
  }
  const shedAt = lampField(lamps, W, D);
  for (let lz = 0; lz < LD; lz++) for (let lx = 0; lx < LW; lx++) {
    const x = lx - SIDE;
    const z = lz - NORTH;
    const j = lz * LW + lx;
    const on = x >= 0 && z >= 0 && x < W && z < D;
    const i = z * W + x;
    const n = noise(x, z, 67);
    const shed = shedAt(x + 0.5, z + 0.5);
    land.H[j] = on ? H[i] : wallHeight(cellOpen, x, z);
    if (!on || !open[i]) {
      // Beds of red scoria, grey basalt and pale tuff, one eruption over another, that follow the shelves.
      const bed = Math.floor(land.H[j] / 1.5 + vnoise(x * 0.09, z * 0.09, 76) * 2.6);
      const base = mix3(BEDS[((bed % 8) + 8) % 8], BEDS[(((bed + 1) % 8) + 8) % 8], vnoise(x * 0.3, z * 0.3, 81));
      const k = (0.8 + n * 0.14) * (1 + clamp01((land.H[j] - 9) / 16) * 0.3);
      paintStone(land, j, TILE.DARK_STONE, base.map((c) => c * k), shed, 1.25);
      continue;
    }
    land.open[j] = 1;
    const warm = clamp01(1 - cool[i] / 5);
    if (lava[i] || shore[i]) {
      paintStone(land, j, shore[i] && n > 0.4 ? TILE.DARK_STONE : TILE.BASALT, (lava[i] ? C.burnt : mix3(C.coal, C.burnt, n)).map((c) => c * (0.8 + n * 0.3)), shed, 1);
      continue;
    }
    const patch = vnoise(x * 0.16, z * 0.16, 11) * 0.7 + vnoise(x * 0.45, z * 0.45, 12) * 0.3;
    const foot = !cellOpen(x - 1, z) || !cellOpen(x + 1, z) || !cellOpen(x, z - 1) || !cellOpen(x, z + 1);
    // One crust all over, with no joints of its own: the skin over it (buildSkin) draws where it split. Ash lies in its hollows, cinders on its swells.
    let base = mix3(C.floor, C.pale, clamp01(patch * 1.5 - 0.35));
    base = mix3(base, C.ash, 0.6 * clamp01((0.4 - patch) * 6));
    base = mix3(base, C.cinder, 0.6 * clamp01((patch - 0.56) * 6));
    base = mix3(base, C.trod, 0.6 * Math.max(0, 1 - wayDist(V.path, x + 0.5, z + 0.5) / 3));
    base = mix3(base, C.nest, 0.7 * clamp01(1.4 - Math.hypot(x + 0.5 - NEST.x, z + 0.5 - NEST.z) / 6));
    if (foot) base = mix3(base, C.coal, 0.5);
    base = mix3(base, C.burnt, warm * 0.75);
    paintStone(land, j, TILE.ASH, base.map((c) => c * (0.88 + n * 0.08)), shed, 1.25);
  }
  land.at = (x, z) => (x < -SIDE || z < -NORTH || x >= W + SIDE || z >= D ? null : land.H[(z + NORTH) * LW + x + SIDE]);
  land.heat = (x, z) => {
    const cx = Math.max(0, Math.min(W - 1, Math.floor(x)));
    const cz = Math.max(0, Math.min(D - 1, Math.floor(z)));
    return clamp01(1 - cool[cz * W + cx] / 7);
  };
  return land;
}

/**
 * Lava down the crater wall: each of the falls climbs back from its pool, terrace by terrace. A sheet of it pours over
 * every step and lies in a runnel across every ledge between.
 */
function lavafalls(land) {
  const pours = [];
  const ledges = [];
  for (const [fx, fz] of V.falls) {
    const x = Math.floor(fx);
    let low = FIRE_Y;
    let edge = null;
    for (let z = Math.floor(fz); z > -NORTH + 2; z--) {
      const h = Math.max(land.at(x, z), land.at(x - 1, z));
      if (h < 5) continue;
      if (h > low + 0.8) {
        pours.push({ x: OX + x, y: low - 0.05, z: OZ + z + 1.02, yaw: 0, w: edge === null ? 2.5 : 2.1, h: h - low + 0.12, out: edge === null ? 0.9 : 0.35 });
        low = h;
        edge = z;
      }
      // The runnel is cut into the ledge: both its cells are let down to one level.
      for (const c of [x - 1, x]) {
        land.H[(z + NORTH) * LW + c + SIDE] = low;
        ledges.push({ x: OX + c, y: low + 0.07, z: OZ + z });
      }
    }
  }
  return { pours, ledges };
}

/** Over the stone: ropes of cooled lava and the glowing fissures between them, the beds of the walls, and fire run down their joints. */
function buildSkin(land, time) {
  const geo = skinGeometry({
    open: land.open, reach: reachOf(land.open, LW, LD, 14), H: land.H, W: LW, D: LD, ox: OX - SIDE, oz: OZ - NORTH, deep: 13, baseOf: () => 0,
    heat: (x, z) => land.heat(x - SIDE, z - NORTH),
    // How much of the crater a place is: 1 in it and up its terraces, 0 in the cave.
    way: (x, z) => clamp01((V.chamber.r + 6 - Math.hypot(x - SIDE - CX, Math.max(0, z - NORTH - CZ))) / 6),
  });
  return skinMesh(geo, `
    float breath = 0.7 + 0.3 * sin(uTime * 0.8 + vn(vW.xz * 0.12) * 12.0);
    if (kind > 0.5 && kind < 1.5) {
      // Beds of scoria and ash, wavering, a dark joint under each and a pale lip over it.
      float y = p.y + vn(vec2(p.x * 0.16, 3.0)) * 2.4 + vn(vec2(p.x * 0.9, 8.0)) * 0.36;
      float bed = floor(y / 0.86); float up = fract(y / 0.86);
      float deep = 0.05 + 0.13 * h21(vec2(bed, 2.0)) * vn(vec2(p.x * 0.7, bed + 9.0));
      dark = 0.3 * h21(vec2(bed, 5.0)) + 0.34 * smoothstep(deep + 0.05, deep - 0.02, up) + 0.16 * smoothstep(0.55, 0.0, up);
      col += vec3(0.09, 0.045, 0.03) * smoothstep(0.8, 0.95, up) * smoothstep(0.3, 0.6, vn(vec2(p.x * 0.9, bed + 20.0)));
      // Where the rock cooled slowly it stands in columns.
      float stand = smoothstep(0.52, 0.6, vn(vec2(p.x * 0.11, 41.0)));
      float w = 0.8; float px = p.x + (vn(vec2(p.x * 0.7, p.y * 0.45)) - 0.5) * 0.7; float id = floor(px / w); float u = fract(px / w); float tone = h21(vec2(id, 3.0));
      dark = mix(dark, max(0.3 * tone + 0.42 * smoothstep(0.09, 0.02, min(u, 1.0 - u)), 0.24 * smoothstep(0.07, 0.0, fract((p.y + tone * 3.0) / (1.3 + tone) + vn(p * 1.7) * 0.06))), stand);
      // Bubbles in the scoria.
      dark = max(dark, 0.4 * smoothstep(0.78, 0.86, vn(p * 3.1)) * (1.0 - stand));
      // Fire in the joints low down, and threads of it running down out of the crater wall.
      float foot = smoothstep(1.6, 0.0, p.y - 1.6) * step(0.56, vn(vec2(p.x * 0.8, 2.0)) + vn(p * 2.6) * 0.2);
      float bend = p.x + (vn(vec2(p.y * 0.7, floor(p.x / 2.6))) - 0.5) * 1.1;
      float lane = floor(bend / 2.6); float off = abs(fract(bend / 2.6) - 0.5) * 2.6;
      float run = step(0.66, h21(vec2(lane, 17.0))) * step(off, 0.06 + 0.1 * vn(vec2(lane, p.y * 1.4 + uTime * 0.9))) * step(0.2, vn(vec2(lane * 7.0, p.y * 0.4 + uTime * 0.35)));
      float k = max(foot * (0.3 + 0.7 * heat), run * way) * breath;
      col += (k > 0.62 ? vec3(1.0, 0.5, 0.1) : vec3(0.9, 0.16, 0.012)) * smoothstep(0.1, 0.4, k);
      dark = max(dark, smoothstep(0.1, 0.4, k));
    } else if (kind < 0.5) {
      // Ropes: each tongue of lava wrinkled as it slowed, its folds bowed the way it was going.
      vec2 q = p + vec2(vn(p * 0.5), vn(p * 0.5 + 7.0)) * 1.4;
      vec2 a = plates(q * 0.24);
      float ang = a.y * 6.283; vec2 d = vec2(cos(ang), sin(ang)); vec2 e = vec2(dot(q, d), dot(q, vec2(-d.y, d.x)));
      float fold = fract(e.x * 1.15 + sin(e.y * 1.3) * 0.42 + vn(q * 1.1) * 0.5);
      float roped = smoothstep(0.42, 0.62, vn(p * 0.16 + 31.0) * 0.6 + a.y * 0.4);
      dark = roped * 0.4 * smoothstep(0.55, 0.95, fold);
      col += vec3(0.07, 0.05, 0.045) * roped * smoothstep(0.32, 0.1, fold);
      dark = max(dark, 0.2 * a.y);
      // Glowing fissures: between the tongues, and in a finer net where the ground is hot.
      float alive = smoothstep(0.44, 0.7, vn(vW.xz * 0.08 + 21.0) * 0.72 + heat * 0.5);
      float seamHot = max(alive, heat);
      float seam = smoothstep(0.055, 0.0, a.x);
      vec2 b = plates(q * 0.9 + 13.0);
      float fine = smoothstep(0.13, 0.0, b.x) * smoothstep(0.25, 0.75, heat + (vn(p * 0.5) - 0.5) * 0.5);
      // Cold, a split is a thin black line, its lips worn pale; it gapes where the fire is still in it.
      float gape = 0.012 + 0.016 * vn(q * 2.3) + 0.03 * seamHot;
      dark = max(dark, max(0.6 * smoothstep(gape + 0.012, gape, a.x), 0.45 * smoothstep(0.1, 0.05, b.x) * smoothstep(0.15, 0.4, heat)));
      dark = max(dark, 0.22 * smoothstep(0.1, 0.0, a.x));
      col += vec3(0.05, 0.036, 0.03) * smoothstep(gape + 0.012, gape + 0.03, a.x) * smoothstep(0.1, 0.05, a.x);
      float flow = 0.5 + 0.5 * vn(q * 0.9 + vec2(uTime * 0.18, -uTime * 0.12));
      float k = max(seam * seamHot, fine) * flow * breath * 1.2;
      // The scrape of the nest: gouges from his claws, the fire showing in them.
      vec2 n = vW.xz - uNest; float r = length(n);
      float claw = 0.0;
      for (int i = 0; i < 5; i++) { float f = float(i); float t = f * 1.257 + 0.5; vec2 o = vec2(dot(n, vec2(cos(t), sin(t))) - 4.6, dot(n, vec2(-sin(t), cos(t))));
        for (int j = -1; j <= 1; j++) claw = max(claw, step(abs(o.y - float(j) * 0.52 - o.x * o.x * 0.05), 0.09 * (1.0 - abs(o.x) / 2.2)) * step(abs(o.x), 2.2)); }
      k = max(k, claw * 0.7 * breath);
      dark = max(dark, claw);
      dark = max(dark, 0.4 * smoothstep(0.8, 0.0, abs(r - 5.6)) * vn(p * 1.3));
      col += (k > 0.62 ? vec3(1.0, 0.56, 0.14) : k > 0.34 ? vec3(0.98, 0.2, 0.018) : vec3(0.45, 0.04, 0.004)) * smoothstep(0.07, 0.22, k);
      col += vec3(0.4, 0.07, 0.008) * smoothstep(0.4, 0.0, a.x) * seamHot * 0.26 * breath;
      col += vec3(0.3, 0.06, 0.008) * heat * heat * 0.5 * breath;
      dark = max(dark, smoothstep(0.07, 0.3, k));
    } else dark = 0.34 * smoothstep(0.46, 0.7, vn(p * 1.5)) * smoothstep(0.32, 0.5, vn(p * 0.4 + 30.0));
  `, { uTime: time, uNest: { value: new THREE.Vector2(V.nest.x, V.nest.z) } }, 'volcano-skin', 96);
}

/** The heat haze over the lake: the air itself alight, thickest at the shore, shaking as it climbs. */
function heatHaze(time) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: time },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      void main(){ float x = vUv.x * 6.2832;
        float wave = 0.5 + 0.5 * sin(x * 7.0 + sin(vUv.y * 9.0 - uTime * 1.6) * 1.4 + uTime * 0.3);
        float a = (1.0 - vUv.y) * (1.0 - vUv.y) * (0.45 + 0.55 * wave) * 0.2;
        gl_FragColor = vec4(vec3(1.0, 0.3, 0.05) * a, 1.0); }`,
  });
  const haze = new THREE.Mesh(new THREE.CylinderGeometry(V.lake.r + 1.4, V.lake.r + 0.2, 5, 40, 1, true), mat);
  haze.position.set(V.lake.x, FIRE_Y + 2.5, V.lake.z);
  haze.renderOrder = 5;
  haze.name = 'volcano-heat-haze';
  return haze;
}

const paintDenMap = (open, lava) => {
  const c = paintMap(W, D, (i) => (lava[i] ? [255, 112, 30] : open[i] ? [112, 74, 60] : [44, 28, 30]));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e8d2a4';
  ctx.fillRect(Math.round(SKULL.x) - 3, Math.round(SKULL.z) - 1, 6, 2);
  ctx.fillStyle = '#ff2a10';
  ctx.fillRect(NEST.x - 2, NEST.z - 2, 4, 4);
  return c;
};
