import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { noise, vnoise } from '../data/denPlans.js';
import { DARKSYCLE_DEN as V, darksycleFloorAt, darksycleWayDist, inDarksycleHall, planDarksycleDen } from '../data/darksycleDen.js';
import { buildTerrainMeshes } from './terrain.js';
import { CAVE_MOUTH, CAVE_OUTSIDE } from './southford.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { worldSeconds } from './worldClock.js';
import {
  buildClawMarks, buildDragonRibs, buildDragonSkull, buildDuskCluster, buildDuskEggs, buildFallenHunter, buildGloamcaps,
  buildHornArch, buildLairColumn, buildMoonCleft, buildOutcrop, buildRootFall, buildShedBlade,
} from './darksycleProps.js';

/**
 * The Darksycle Den, under the bluff in Southford: a winding cave of dusk crystal, gloamcaps and shed scythe blades
 * that leads down to the dragon's lair, where a cleft in the rock lets the moon in over its nest. The floor plan is
 * in src/data/darksycleDen.js, shared with the World 1 server; this builds what a hunter sees and walks on. All of it
 * comes from fixed seeds and what moves runs on World 1's clock, so it is the same on every screen.
 *
 * The follow camera stands above and behind a hunter who walks north. So the rock on the camera's side of the way is
 * kept low, just over a hunter's head, and the rock on the far side, the side one looks at, climbs in shelves.
 */
const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const LOW = 4.6;
const VIOLET = 0xb25cff;
const TEAL = 0x46e8d8;
const MOON = 0xbccaff;

/** The dusk of the cave, and the moonlit lair at its end. */
const MOOD = { fog: 0x1a1233, bg: 0x0c0819, near: 20, far: 78, sky: 0xb7a4ff, ground: 0x4a2f6e, hemi: 1.42, sun: 0xc9c6ff, sunI: 0.7 };
const MOOD_LAIR = { ...MOOD, fog: 0x1b1a42, bg: 0x0d0c20, near: 30, far: 104, sky: 0xb9c0ff, ground: 0x4c3a7c, hemi: 1.5, sun: 0xd4deff, sunI: 1.1 };

const NOISE_GLSL = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }`;

/** Where the big pieces stand, in local cells: [x, z, yaw, scale, ...]. */
const BLADES = [
  // The Shed Blades: driven into the rock all round the hollow.
  [85.3, 90.6, 0.5, 1.05], [86.6, 94.8, 1.4, 0.85], [80.6, 101.8, 2.7, 1], [73.4, 89.3, -0.7, 0.8], [83, 88.9, 0.1, 1.2],
  // The lair: standing about the nest like a crown, the way in from the south left open.
  [38.6, 21.6, 2.5, 1.35], [57.4, 21.6, 0.65, 1.35], [40.4, 32.6, 3.6, 1.1], [55.8, 32.8, -0.5, 1.1],
  [29.6, 30, 2.9, 1.2], [67, 30.6, 0.3, 1.2], [38.4, 49.4, 3.4, 0.9],
];
const CRYSTALS = [
  // [x, z, yaw, scale, cold?]
  [41, 163.6, 0.2, 0.75], [55.2, 163.8, 1.1, 0.75, true], [41.4, 147.6, 0.7, 0.9], [30.4, 134, 2, 0.8, true],
  [21.2, 114, 0.4, 0.95], [35.6, 113.8, 1.9, 0.8, true], [47, 103.8, 0.9, 1], [61.6, 109.4, 2.4, 0.8],
  [73.8, 82.9, 0.3, 0.9, true], [55, 84.2, 1.2, 0.85], [43.6, 74.6, 2.2, 0.8, true], [35.5, 58.6, 0.6, 0.9],
  // The lair.
  [44.6, 17.2, 0.8, 1.25, true], [51.8, 17.2, 2, 1.25, true], [28.8, 41.4, 0.2, 1.4], [66.3, 41.8, 1.4, 1.4],
  [36, 15.4, 2.8, 1.5], [60.4, 15.4, 0.5, 1.5], [57.6, 50.4, 1, 0.9],
];
const CAPS = [
  // [x, z, yaw, scale, big?]
  [9.4, 131.8, 0.3, 1.05, true], [13.8, 134.8, 1.2, 0.85, true], [11.8, 121.4, 2.1, 0.95, true], [15.6, 122, 0.6, 1, false],
  [24.4, 131, 1.5, 0.8, false], [8.6, 126, 0.4, 0.8, false], [14.8, 128.6, 2.6, 0.7, false],
  [34.9, 135.9, 0.2, 0.9, false], [29.3, 115.5, 1.1, 0.8, false], [55.4, 103.6, 2.4, 1, false], [79.8, 100, 0.9, 0.8, false],
  [67.8, 80.4, 2, 0.9, false], [34.4, 78.4, 1.4, 0.8, false], [29.4, 38.8, 0.7, 0.9, false], [66.4, 35.2, 2.2, 0.9, false],
];
const CLAWS = [[47.6, 146.4, 0.4], [40.6, 109.4, 1.2], [72.6, 91.8, 0.2], [54.4, 79.6, 2.6], [45.6, 55.6, 0.9], [49.4, 40.8, 1.5], [41.6, 38.4, 0.5], [54.8, 41.2, 2.5], [60, 28.4, 0.2]];
/** Horn arches over the way: the segment of the path each stands across, how far along it, and how high it is built. */
const ARCHES = [[1, 0.1, 1], [2, 0.55, 1], [7, 0.5, 1.05], [11, 0.6, 1], [15, 0.55, 1.22]];

export function buildDarksycleDen(world) {
  const { open } = planDarksycleDen();
  const cellOpen = (x, z) => x >= 0 && z >= 0 && x < W && z < D && open[z * W + x] === 1;
  const columnAt = (x, z) => V.columns.some(([px, pz, pr]) => Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr);
  const pool = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (cellOpen(x, z)) for (const [px, pz, pr] of V.pools) if (Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr + noise(x, z, 64) * 0.6) pool[z * W + x] = 1;
  const H = new Float32Array(W * D);
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (open[i]) H[i] = pool[i] ? FLOOR - 0.12 : darksycleFloorAt(OX + x + 0.5, OZ + z + 0.5);
      else H[i] = columnAt(x, z) ? FLOOR : wallHeight(cellOpen, x, z);
    }
  }

  const group = new THREE.Group();
  group.name = 'darksycle-cave';
  group.visible = false;

  const cell = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    return lx < 0 || lz < 0 || lx >= W || lz >= D ? -1 : lz * W + lx;
  };
  const sample = (x, z) => {
    const i = cell(x, z);
    return i < 0 ? 30 : H[i];
  };

  /* ------------------------------ what blocks a step, and what gives light ------------------------------ */
  // Set out at once (the den's shared decor and the monsters keep clear of these); the models come with prepare().
  const lights = [];
  const light = (lx, y, lz, color) => lights.push({ x: OX + lx, y, z: OZ + lz, color });
  const circle = (lx, lz, r) => world.circle(OX + lx, OZ + lz, r);
  for (const [lx, lz, r] of V.columns) {
    circle(lx, lz, r + 0.25);
    light(lx + (lx < V.nest.x ? 2.6 : -2.6), FLOOR + 3.4, lz + 1, VIOLET);
  }
  for (const [lx, lz, , s] of BLADES) circle(lx, lz, 0.65 * s);
  CRYSTALS.forEach(([lx, lz, , s, cold]) => {
    circle(lx, lz, 0.75 * s);
    light(lx, FLOOR + 1.8 * s, lz, cold ? 0x5c9cff : VIOLET);
  });
  CAPS.forEach(([lx, lz, , s, big]) => {
    circle(lx, lz, big ? 0.6 * s : 0.45);
    if (big || Math.round(lx) % 2) light(lx, FLOOR + (big ? 2.2 : 1.1), lz, TEAL);
  });
  // The old dragon lies along the west wall of its hollow, its skull at the end of its neck.
  const ribs = { x: 23, z: 71.5, yaw: Math.PI / 2 };
  for (let k = -3; k <= 3; k++) circle(ribs.x, ribs.z + k * 1.35, 1.05);
  const skull = { x: 25.2, z: 63.6, yaw: 0.6 };
  circle(skull.x, skull.z, 1.5);
  light(skull.x + 1.4, FLOOR + 1.8, skull.z + 1.2, VIOLET);
  const eggs = { x: 48, z: 16.6 };
  circle(eggs.x, eggs.z, 1.3);
  light(eggs.x, FLOOR + 1.6, eggs.z + 1.4, 0xff8ad8);
  const fallen = { x: 86.4, z: 98.2, yaw: -1.9 };
  circle(fallen.x, fallen.z, 0.7);
  light(fallen.x - 0.8, FLOOR + 0.9, fallen.z - 0.6, 0xffb45a);
  const torches = [[41.2, 156.6], [54.8, 156.6], [40.8, 52.4], [54.4, 51.6]];
  for (const [lx, lz] of torches) {
    circle(lx, lz, 0.15);
    light(lx, FLOOR + 1.55, lz, VIOLET);
  }
  // The moon over the nest.
  light(V.nest.x, FLOOR + 7, V.nest.z - 4, MOON);
  light(V.nest.x, FLOOR + 5, V.nest.z + 6, MOON);

  const arches = ARCHES.map(([seg, t, tall], k) => {
    const [ax, az] = V.path[seg];
    const [bx, bz] = V.path[seg + 1];
    const along = Math.atan2(bx - ax, bz - az);
    const nx = Math.cos(along);
    const nz = -Math.sin(along);
    // It stands from wall to wall, so its feet are out of the way whatever the rock does there.
    const px = ax + (bx - ax) * t;
    const pz = az + (bz - az) * t;
    const reach = (s) => {
      let d = 0;
      while (d < 9 && cellOpen(Math.floor(px + nx * s * d), Math.floor(pz + nz * s * d))) d += 0.25;
      return d;
    };
    const R = reach(1);
    const L = reach(-1);
    const half = Math.max(4.4, Math.min(8, (R + L) / 2 + 0.2));
    const mid = (R - L) / 2;
    const a = { x: px + nx * mid, z: pz + nz * mid, along, half, tall, k, nx, nz };
    for (const s of [-1, 1]) circle(a.x + nx * s * half, a.z + nz * s * half, 1);
    light(a.x, FLOOR + 4.6, a.z, VIOLET);
    return a;
  });

  // The way out is a rune gate across the hall. Walk into its opening to leave.
  const gateX = OX + V.gate.x;
  const gateZ = OZ + V.gate.z;
  placeRuneGate(world, { name: 'darksycle-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  // The gate's ends, between its pillars and the corridor walls, under its own stone.
  for (const lx of [-4, 4]) world.circle(gateX + lx, gateZ, 1);
  light(V.gate.x, FLOOR + 2.5, V.gate.z - 4, 0xff9a5a);

  let made = null;
  /** The land, the props and the lights in the rock, built the first time a hunter goes in. */
  const build = () => {
    if (made) return made;
    const time = { value: 0 };
    group.add(buildLand(world, open, pool, H, columnAt, lights));
    const seen = buildProps(world, { group, cellOpen, H, arches, ribs, skull, eggs, fallen, torches });
    group.add(buildVeins(open, H, time), buildDuskWater(pool, time));
    buildMoon(world, group, time);
    made = { time, archSight: seen };
    return made;
  };

  let minimap = null;
  return {
    kind: 'darksycle',
    name: 'Darksycle Den',
    banner: ['Dragon Cave', 'Darksycle Den'],
    enterNote: 'The cave winds down to the Darksycle Dragon\'s lair. Its brood of wraiths and void slimes waits in the hollows on the way. Walk back into the gate to leave.',
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (minimap ||= paintCaveMap(open, pool));
    },
    lights,
    nest: { x: OX + V.nest.x, z: OZ + V.nest.z },
    spawn: { x: OX + V.spawn.x, z: OZ + V.spawn.z },
    exitZ: gateZ,
    gateX,
    /** The cave runs north from its gate, so the camera starts behind the hunter, looking into it. */
    northward: true,
    /** The hollows along the way, for the map. */
    rooms: V.hollows.map((h) => ({ name: h.name, x: OX + h.x, z: OZ + h.z, r: h.r })),
    mouth: CAVE_MOUTH,
    outside: { x: CAVE_OUTSIDE.x, y: 3, z: CAVE_OUTSIDE.z },
    cool: 0,
    respawn: 0,
    state: [],
    hinted: false,
    prepare() {
      build();
    },
    heightAt: sample,
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
    walkable(x, z) {
      const i = cell(x, z);
      return i >= 0 && open[i] === 1;
    },
    /** The shared decor keeps off the middle of the way and the dusk-water. */
    noDecor(x, z) {
      const i = cell(x, z);
      return (i >= 0 && pool[i] === 1) || darksycleWayDist(x - OX, z - OZ) < 1.6;
    },
    /** The light in the rock, the water and the moon, on World 1's clock. Called every frame while the den is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible || !made) return;
      made.time.value = worldSeconds() % 4096;
      if (game?.sky) game.sky.denMood = at ? moodAt(Math.hypot(at.x - OX - V.lair.x, at.z - OZ - V.lair.z)) : MOOD;
      for (const { g } of made.archSight) g.visible = true;
      if (at && game?.camera) stepAside(made.archSight, game.camera.position, at, 3.4);
    },
  };
}

const _a = new THREE.Color();
const _b = new THREE.Color();
/** The light at `d` metres from the middle of the lair: the cave's dusk gives way to the moon over its last stretch. */
function moodAt(d) {
  const k = Math.max(0, Math.min(1, (V.lair.r + 9 - d) / 12));
  if (k <= 0) return MOOD;
  if (k >= 1) return MOOD_LAIR;
  const out = {};
  for (const key of ['near', 'far', 'hemi', 'sunI']) out[key] = MOOD[key] + (MOOD_LAIR[key] - MOOD[key]) * k;
  for (const key of ['fog', 'bg', 'sky', 'ground', 'sun']) out[key] = _a.setHex(MOOD[key]).lerp(_b.setHex(MOOD_LAIR[key]), k).getHex();
  return out;
}

/** The rock is cut in shelves this high: more than the metre under which the land's mesh rounds a step into a ramp. */
const SHELF = 1.25;
/** The ledge under the moon's cleft, in the back wall of the lair. */
const onLedge = (x, z) => Math.abs(x + 0.5 - V.nest.x) < 8.5 && z >= 8 && z < 14;

/** How high the rock stands at a wall cell: low where it is between the camera and the way, climbing in shelves beyond it. */
function wallHeight(cellOpen, x, z) {
  if (inDarksycleHall(x, z) || z >= V.arrival.z1 - 1) return LOW + SHELF * (noise(x >> 1, z >> 1, 65) > 0.6 ? 1 : 0);
  if (onLedge(x, z)) return LOW + SHELF;
  // The rock swells and dips over a few metres, so the shelves come in broad steps and not cell by cell.
  const swell = vnoise(x * 0.24, z * 0.24, 66);
  const chip = noise(x, z, 65) > 0.86 ? 1 : 0;
  let north = 99; // how far north the nearest floor is: this rock stands on the camera's side of it
  let south = 99;
  let side = 99;
  for (let d = 1; d <= 9; d++) {
    if (north === 99 && cellOpen(x, z - d)) north = d;
    if (south === 99 && cellOpen(x, z + d)) south = d;
    if (side === 99 && (cellOpen(x - d, z) || cellOpen(x + d, z))) side = d;
  }
  let up;
  // Round the back of the lair the rock climbs to the roof.
  const out = Math.hypot(x + 0.5 - V.lair.x, z + 0.5 - V.lair.z) - V.lair.r;
  if (out < 12 && z < V.lair.z + 8) {
    const back = Math.max(0, Math.min(1, (V.lair.z + 8 - z) / 22));
    up = 2 + back * (out < 2 ? 2 : out < 4.4 ? 5 : 8) + (out < 2 ? 0 : 1) + swell * 1.8;
  } else if (north <= 5) up = (north - 1) * 0.3 + swell * 0.9 - 0.3;
  else if (south <= 6) up = 1.8 + Math.floor((south - 1) / 2) * 1.2 + swell * 1.8;
  else if (side <= 6) up = 1.1 + Math.floor((side - 1) / 2) * 0.9 + swell * 1.5;
  else up = 2 + swell * 2.6;
  return LOW + SHELF * Math.max(0, Math.round(up) + chip);
}

/** What each stone's colour is multiplied by to sit at one brightness and hue with the rest: slate is the measure. */
const EVEN = new Map([
  [TILE.DARK_STONE, [1, 1, 1]], [TILE.BASALT, [2.5, 2.6, 2.35]], [TILE.OBSIDIAN, [5.4, 5.4, 5]],
  [TILE.GRAVEL, [0.4, 0.45, 0.54]], [TILE.MOSS_STONE, [0.42, 0.42, 0.42]], [TILE.SAND, [0.3, 0.3, 0.3]],
]);
/** The walls wear their own stone all the way down. */
const SIDES = new Map([[TILE.DARK_STONE, [TILE.DARK_STONE, TILE.DARK_STONE]], [TILE.MOSS_STONE, [TILE.DARK_STONE, TILE.DARK_STONE]]]);

/** The ground and the rock: worn slate down the middle of the way, scree along the walls, bedded walls in dusk colours. */
function buildLand(world, open, pool, H, columnAt, lights) {
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const flat = new Float32Array(W * D);
  // Only the few nearest lamps light a scene, so what every crystal and gloamcap sheds is laid into the stone round it.
  const lamps = lights.map((l) => ({ x: l.x - OX, z: l.z - OZ, r: l.color === MOON ? 11 : 6.5, k: l.color === MOON ? 0.6 : 1.2, c: new THREE.Color(l.color) }));
  const shed = [0, 0, 0];
  const shedAt = (x, z) => {
    shed.fill(0);
    for (const l of lamps) {
      const d = Math.hypot(x + 0.5 - l.x, z + 0.5 - l.z);
      if (d >= l.r) continue;
      const w = (1 - d / l.r) ** 2 * l.k;
      shed[0] += w * l.c.r;
      shed[1] += w * l.c.g;
      shed[2] += w * l.c.b;
    }
    return shed;
  };
  const shut = (x, z) => x < 0 || z < 0 || x >= W || z >= D || !open[z * W + x];
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 67);
      let tile;
      let r;
      let g;
      let b;
      if (open[i] || columnAt(x, z)) {
        const patch = vnoise(x * 0.2, z * 0.2, 68);
        const way = darksycleWayDist(x + 0.5, z + 0.5);
        const near = shut(x - 1, z) || shut(x + 1, z) || shut(x, z - 1) || shut(x, z + 1);
        const nest = Math.hypot(x + 0.5 - V.nest.x, z + 0.5 - V.nest.z);
        tile = patch + n * 0.12 > 0.72 ? TILE.GRAVEL : patch - n * 0.12 < 0.22 ? TILE.BASALT : TILE.DARK_STONE;
        let k = 0.7 + patch * 0.24 + n * 0.07;
        // Feet and claws have worn the middle of the way pale.
        if (nest > 20) k += 0.42 * Math.max(0, 1 - way / 3);
        r = k * 0.94;
        g = k * 0.83;
        b = k * 1.24;
        if (near) {
          // Scree and a little moss along the foot of the walls.
          tile = n > 0.5 ? TILE.GRAVEL : n > 0.28 ? TILE.MOSS_STONE : tile;
          r *= 0.7;
          g *= 0.78;
          b *= 0.8;
        }
        if (pool[i]) {
          tile = TILE.SAND;
          r = 0.1;
          g = 0.1;
          b = 0.26;
        } else if (nest < V.nest.r) {
          // The nest: glassy black stone, scorched where the dragon lies.
          tile = TILE.OBSIDIAN;
          const s = nest < 3 ? 0.2 : 0.3;
          r = s * 0.95;
          g = s * 0.8;
          b = s * 1.5;
        } else if (nest < V.step.r) {
          tile = n > 0.4 ? TILE.BASALT : TILE.OBSIDIAN;
          r = 0.46;
          g = 0.4;
          b = 0.72;
        } else if (nest < 20 && Math.abs((nest + vnoise(x * 0.3, z * 0.3, 69) * 1.6) % 4.2 - 2.1) < 0.5) {
          // Rings raked in the lair's floor by the sweep of its tail.
          r *= 0.7;
          g *= 0.68;
          b *= 0.78;
        }
      } else {
        const bed = vnoise(x * 0.11, z * 0.13, 70) * 0.6 + vnoise(x * 0.38, z * 0.38, 71) * 0.4;
        tile = bed + n * 0.1 > 0.56 ? TILE.BASALT : TILE.DARK_STONE;
        const k = 0.46 + bed * 0.24 + n * 0.04;
        // Plum in the low rock, cold slate where it climbs to the moon.
        const high = Math.max(0, Math.min(1, (H[i] - 8) / 10));
        r = k * (1.06 - high * 0.36);
        g = k * (0.74 + high * 0.14);
        b = k * (1.24 + high * 0.14);
      }
      top[i] = tile;
      const even = EVEN.get(tile);
      const glow = pool[i] ? [0, 0, 0] : shedAt(x, z);
      tint[i * 3] = (r + glow[0]) * even[0];
      tint[i * 3 + 1] = (g + glow[1]) * even[1];
      tint[i * 3 + 2] = (b + glow[2]) * even[2];
    }
  }
  const data = { H, zone, top, tint, pathMask: flat, slope: flat, forest: flat };
  return buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ, sides: SIDES, sideTint: 1, sideGain: 1.7 });
}

/**
 * Everything that stands, lies or hangs in the den. The repeated pieces are drawn as instances, one batch per model
 * and stretch of cave, so a stretch out of sight costs nothing. Returns the arches, which step out of the camera's way.
 */
function buildProps(world, { group, cellOpen, H, arches, ribs, skull, eggs, fallen, torches }) {
  const matOf = (kind) => (kind === 'glow' ? world.mats.glow : kind === 'window' ? world.mats.window : world.mats.solid);
  const batches = new Map();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const q = new THREE.Quaternion();
  const put = (model, lx, y, lz, yaw = 0, scale = 1, pitch = 0, roll = 0) => {
    const key = `${Math.floor(lx / 48)},${Math.floor(lz / 43)}`;
    if (!batches.has(model)) batches.set(model, new Map());
    const places = batches.get(model);
    if (!places.has(key)) places.set(key, []);
    q.setFromEuler(e.set(pitch, yaw, roll));
    places.get(key).push(new THREE.Matrix4().compose(new THREE.Vector3(OX + lx, y, OZ + lz), q, new THREE.Vector3(scale, scale, scale)));
  };
  const one = (name, model, lx, y, lz, yaw, scale = 1) => {
    const g = new THREE.Group();
    g.name = name;
    for (const p of model) if (p.geo) g.add(new THREE.Mesh(p.geo, matOf(p.kind)));
    g.position.set(OX + lx, y, OZ + lz);
    g.rotation.y = yaw;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };

  const blades = [buildShedBlade(1), buildShedBlade(2), buildShedBlade(3)];
  BLADES.forEach(([lx, lz, yaw, s], k) => put(blades[k % 3], lx, FLOOR - 0.15, lz, yaw, s, 0.1 * (k % 2 ? 1 : -1), 0.14 * (hash3(k, 1, 1, 72) - 0.5)));
  const warm = [buildDuskCluster(1), buildDuskCluster(2, { n: 7, tall: 22 })];
  const cold = [buildDuskCluster(3, { cold: true }), buildDuskCluster(4, { n: 5, tall: 24, cold: true })];
  CRYSTALS.forEach(([lx, lz, yaw, s, blue], k) => put((blue ? cold : warm)[k % 2], lx, FLOOR - 0.1, lz, yaw, s));
  const caps = [buildGloamcaps(1), buildGloamcaps(2)];
  const small = [buildGloamcaps(3, false), buildGloamcaps(4, false)];
  CAPS.forEach(([lx, lz, yaw, s, big], k) => put((big ? caps : small)[k % 2], lx, FLOOR - 0.1, lz, yaw, s));
  V.columns.forEach(([lx, lz, r], k) => one('darksycle-column', buildLairColumn(k + 1, r, 15 + (k % 2) * 2), lx, FLOOR - 0.2, lz, k * 1.1));
  one('darksycle-old-bones', buildDragonRibs(1), ribs.x, FLOOR - 0.25, ribs.z, ribs.yaw);
  one('darksycle-old-skull', buildDragonSkull(1), skull.x, FLOOR - 0.12, skull.z, skull.yaw);
  one('darksycle-eggs', buildDuskEggs(1), eggs.x, FLOOR - 0.05, eggs.z, 0.4);
  one('darksycle-fallen-hunter', buildFallenHunter(1), fallen.x, FLOOR - 0.05, fallen.z, fallen.yaw);
  for (const [lx, lz] of torches) if (world.models?.torchPurple) put(world.models.torchPurple, lx, FLOOR, lz);
  const claws = [buildClawMarks(1), buildClawMarks(2)];
  CLAWS.forEach(([lx, lz, yaw], k) => put(claws[k % 2], lx, H[Math.floor(lz) * W + Math.floor(lx)] + 0.02, lz, yaw, 0.9));

  // The cave walls: shoulders of rock standing out of them, roots trailing over their edges, a claw mark here and there.
  const outcrops = [1, 2, 3, 4, 5, 6].map((s) => buildOutcrop(s));
  const roots = [1, 2, 3].map((s) => buildRootFall(s));
  const used = [];
  const roomFor = (x, z, r) => !used.some((u) => Math.hypot(u[0] - x, u[1] - z) < r) && (used.push([x, z]), true);
  for (let z = 4; z < D - 9; z++) {
    for (let x = 3; x < W - 3; x++) {
      if (cellOpen(x, z)) continue;
      const side = [[0, 1], [1, 0], [-1, 0], [0, -1]].find(([dx, dz]) => cellOpen(x + dx, z + dz));
      if (!side || onLedge(x, z) || V.columns.some(([px, pz]) => Math.hypot(px - x, pz - z) < 4)) continue;
      const [nx, nz] = side;
      const n = hash3(x, z, 3, 73);
      const h = H[z * W + x];
      const yaw = Math.atan2(nx, nz);
      // On the camera's side of the way only its back would show.
      if (nz >= 0 && n < 0.2 && roomFor(x, z, 3.6)) {
        put(outcrops[Math.floor(n * 997) % 6], x + 0.5 + nx * 0.1, FLOOR - 0.15, z + 0.5 + nz * 0.1, yaw + (hash3(x, z, 4, 73) - 0.5) * 0.5, 0.8 + hash3(x, z, 5, 73) * 0.45);
      } else if (nz >= 0 && h > 6.8 && n > 0.72 && roomFor(x, z, 2.6)) {
        put(roots[Math.floor(n * 991) % 3], x + 0.5 + nx * 0.56, h + 0.06, z + 0.5 + nz * 0.56, yaw, 0.85 + hash3(x, z, 6, 73) * 0.5);
      } else if (nz >= 0 && h > 6 && n > 0.66 && n < 0.7 && roomFor(x, z, 3)) {
        put(claws[(x + z) & 1], x + 0.5 + nx * 0.53, FLOOR + 2.3 + n, z + 0.5 + nz * 0.53, yaw, 0.8, Math.PI / 2);
      }
    }
  }

  for (const [model, places] of batches) {
    for (const [key, at] of places) {
      for (const p of model) {
        if (!p.geo) continue;
        const mesh = new THREE.InstancedMesh(p.geo, matOf(p.kind), at.length);
        at.forEach((m, k) => mesh.setMatrixAt(k, m));
        mesh.computeBoundingSphere();
        mesh.name = `darksycle-prop-${key}`;
        group.add(mesh);
      }
    }
  }

  return arches.map((a) => {
    const g = one('darksycle-horn-arch', buildHornArch(a.half, a.k + 1), a.x, FLOOR - 0.2, a.z, a.along);
    g.scale.y = a.tall;
    return { g, line: archLine(g) };
  });
}

/**
 * The dusk that runs in the rock: thin veins of light over the floor and up the walls, faint at the gate and bright at
 * the nest, and the beds of the rock in its walls. Every few seconds a beat of the dragon's heart runs out along them, from the nest to the gate. The moon
 * that falls through the cleft lies on the nest as a crescent.
 */
function buildVeins(open, H, time) {
  const pos = [];
  const surf = [];
  const way = [];
  const idx = [];
  const lens = [0];
  for (let k = 1; k < V.path.length; k++) lens.push(lens[k - 1] + Math.hypot(V.path[k][0] - V.path[k - 1][0], V.path[k][1] - V.path[k - 1][1]));
  const all = lens[lens.length - 1] + V.lair.r;
  /** How far along the cave a point is: 0 at the gate, 1 at the nest. */
  const along = (x, z) => {
    const d = Math.hypot(x - V.nest.x, z - V.nest.z);
    if (Math.hypot(x - V.lair.x, z - V.lair.z) < V.lair.r + 1) return Math.max(0, 1 - d / all);
    let best = Infinity;
    let at = 0;
    for (let k = 0; k < V.path.length - 1; k++) {
      const [ax, az] = V.path[k];
      const dx = V.path[k + 1][0] - ax;
      const dz = V.path[k + 1][1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      const far = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (far < best) {
        best = far;
        at = lens[k] + (lens[k + 1] - lens[k]) * t;
      }
    }
    return at / all;
  };
  const quad = (corners, wall) => {
    const base = pos.length / 3;
    for (const [x, y, z, u, v] of corners) {
      pos.push(OX + x, y, OZ + z);
      surf.push(u, v, wall);
      way.push(along(x, z));
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (!open[i]) continue;
      const y = H[i] + 0.03;
      quad([[x, y, z, x, z], [x, y, z + 1, x, z + 1], [x + 1, y, z + 1, x + 1, z + 1], [x + 1, y, z, x + 1, z]], 0);
      const e = 0.03;
      const wall = (a, b) => (a >= 0 && b >= 0 && a < W && b < D && !open[b * W + a] && H[b * W + a] > FLOOR + 1 ? H[b * W + a] : 0);
      let t = wall(x, z - 1);
      if (t) quad([[x, FLOOR, z + e, x, 0], [x + 1, FLOOR, z + e, x + 1, 0], [x + 1, t, z + e, x + 1, t], [x, t, z + e, x, t]], 1);
      t = wall(x, z + 1);
      if (t) quad([[x + 1, FLOOR, z + 1 - e, x + 1, 0], [x, FLOOR, z + 1 - e, x, 0], [x, t, z + 1 - e, x, t], [x + 1, t, z + 1 - e, x + 1, t]], 1);
      t = wall(x - 1, z);
      if (t) quad([[x + e, FLOOR, z + 1, z + 41, 0], [x + e, FLOOR, z, z + 40, 0], [x + e, t, z, z + 40, t], [x + e, t, z + 1, z + 41, t]], 1);
      t = wall(x + 1, z);
      if (t) quad([[x + 1 - e, FLOOR, z, z + 40, 0], [x + 1 - e, FLOOR, z + 1, z + 41, 0], [x + 1 - e, t, z + 1, z + 41, t], [x + 1 - e, t, z, z + 40, t]], 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSurf', new THREE.Float32BufferAttribute(surf, 3));
  geo.setAttribute('aWay', new THREE.Float32BufferAttribute(way, 1));
  geo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // The glow is added and the seams take light away, in one pass: colour + ground * (1 - alpha).
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    uniforms: { uTime: time, uNest: { value: new THREE.Vector2(OX + V.nest.x, OZ + V.nest.z) } },
    vertexShader: `
      attribute vec3 aSurf; attribute float aWay; varying vec3 vS; varying float vWay; varying vec3 vW; varying float vFar;
      void main(){ vS = aSurf; vWay = aWay; vW = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vFar = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vS; varying float vWay; varying vec3 vW; varying float vFar;
      uniform float uTime; uniform vec2 uNest;
      ${NOISE_GLSL}
      void main(){
        // On a 1/10 m grid, as the stone's own texture is, so it stays pixel art.
        vec2 p = floor(vS.xy * 10.0) / 10.0;
        vec2 q = p + vec2(vn(p * 0.7), vn(p * 0.7 + 9.0)) * 1.4;
        float field = vn(q * 0.34 + 3.1) * 0.7 + vn(q * 0.95 + 7.0) * 0.3;
        float off = abs(field - 0.5);
        float where = smoothstep(0.42, 0.62, vn(p * 0.13 + 40.0 + vS.z * 11.0));
        float thin = smoothstep(0.016, 0.006, off);
        float halo = smoothstep(0.085, 0.0, off);
        // The heart: a beat every eight seconds, and a softer one close behind, running from the nest to the gate.
        float run = 1.12 - fract(uTime / 8.0) * 1.3;
        float beat = smoothstep(0.055, 0.0, abs(vWay - run)) + 0.6 * smoothstep(0.045, 0.0, abs(vWay - run - 0.09));
        float strong = mix(0.34, 1.0, vWay * vWay);
        vec3 dusk = mix(vec3(0.42, 0.13, 0.95), vec3(0.98, 0.5, 1.0), thin * (0.35 + 0.65 * beat));
        vec3 col = dusk * (thin * 0.75 + halo * 0.13) * where * strong * (0.75 + 1.7 * beat) * mix(1.0, 0.8, vS.z);
        float dark = 0.0;
        if (vS.z > 0.5) {
          // The rock lies in beds: uneven bands, a dark seam between them, a pale lip where one stands proud.
          float y = p.y + vn(vec2(p.x * 0.22, 3.0)) * 2.2 + vn(vec2(p.x * 1.1, 8.0)) * 0.35;
          float bed = floor(y / 0.9);
          float up = fract(y / 0.9);
          float thick = 0.1 + 0.14 * h21(vec2(bed, 2.0));
          dark = 0.34 * h21(vec2(bed, 5.0)) + 0.46 * step(up, thick) * step(0.2, vn(vec2(p.x * 0.8, bed)));
          dark = max(dark, 0.5 * smoothstep(1.1, 0.0, p.y - 2.0));
          col += vec3(0.03, 0.024, 0.07) * step(0.86, up) * step(0.45, vn(vec2(p.x * 0.9, bed + 20.0)));
        } else {
          // The moon on the nest: a crescent, dimmed now and then by cloud.
          vec2 m = floor((vW.xz - uNest) * 10.0) / 10.0;
          float moon = step(length(m), 7.1) * step(5.9, length(m - vec2(1.5, -1.9)));
          float cloud = 0.62 + 0.38 * vn(vec2(uTime * 0.09, 2.0));
          col += vec3(0.5, 0.6, 1.0) * moon * 0.34 * cloud;
          // Dusk lying in the hollows of the floor, drifting.
          float mist = vn(p * 0.16 + vec2(uTime * 0.03, uTime * 0.021)) * vn(p * 0.4 - vec2(uTime * 0.05, 0.0));
          col += vec3(0.2, 0.12, 0.42) * smoothstep(0.22, 0.6, mist) * 0.3;
        }
        float near = smoothstep(74.0, 22.0, vFar);
        gl_FragColor = vec4(col * near, dark * near);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'darksycle-veins';
  mesh.renderOrder = 2;
  return mesh;
}

/** Dusk-water: still, near black, a violet sheen and slow rings on it, a lit edge where it meets the stone. */
function buildDuskWater(pool, time) {
  const pos = [];
  const edge = [];
  const idx = [];
  const wet = (x, z) => x >= 0 && z >= 0 && x < W && z < D && pool[z * W + x] === 1;
  const edgeAt = (x, z) => {
    let best = 3;
    for (let dz = -3; dz < 3; dz++) for (let dx = -3; dx < 3; dx++) if (!wet(x + dx, z + dz)) best = Math.min(best, Math.hypot(dx + 0.5, dz + 0.5) - 0.7);
    return Math.max(0, best / 2.3);
  };
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (!wet(x, z)) continue;
    const base = pos.length / 3;
    for (const [cx, cz] of [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]]) {
      pos.push(OX + cx, FLOOR - 0.02, OZ + cz);
      edge.push(edgeAt(cx, cz));
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: time },
    vertexShader: 'attribute float aEdge; varying float vE; varying vec3 vW; void main(){ vE = aEdge; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying float vE; varying vec3 vW; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        vec2 p = floor(vW.xz * 9.0) / 9.0;
        float a = vn(p * 0.8 + vec2(uTime * 0.1, uTime * 0.06));
        float b = vn(p * 1.3 - vec2(uTime * 0.07, uTime * 0.09));
        vec3 col = mix(vec3(0.003, 0.002, 0.012), vec3(0.012, 0.008, 0.05), a);
        col += vec3(0.12, 0.3, 0.5) * smoothstep(0.04, 0.0, abs(a - b)) * 0.3;
        // A drop falls somewhere in each 3 m of water every few seconds and rings outward.
        vec2 c = floor(p / 3.0);
        float seed = h21(c);
        float t = fract(uTime * (0.16 + seed * 0.1) + seed);
        vec2 at = (c + 0.5 + (vec2(h21(c + 3.0), h21(c + 5.0)) - 0.5) * 0.7) * 3.0;
        float ring = smoothstep(0.09, 0.0, abs(length(p - at) - t * 1.7)) * (1.0 - t);
        col += vec3(0.4, 0.28, 0.9) * ring * 0.45;
        float lip = smoothstep(0.32, 0.0, vE + (vn(p * 2.0) - 0.5) * 0.2);
        col = mix(col, vec3(0.1, 0.055, 0.32), lip * 0.75);
        gl_FragColor = vec4(col, mix(0.94, 0.72, lip));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'darksycle-dusk-water';
  mesh.renderOrder = 3;
  return mesh;
}

/** The cleft in the lair's back wall: a crescent moon and the night beyond it, and its light slanting down to the nest. */
function buildMoon(world, group, time) {
  const at = { x: OX + V.nest.x, y: FLOOR + 9.6, z: OZ + 8.1 };
  const R = 4.6;
  const cleft = new THREE.Group();
  cleft.name = 'darksycle-moon-cleft';
  for (const p of buildMoonCleft(R)) if (p.geo) cleft.add(new THREE.Mesh(p.geo, p.kind === 'glow' ? world.mats.glow : world.mats.solid));
  cleft.position.set(at.x, at.y, at.z + 0.1);
  group.add(cleft);
  const sky = new THREE.Mesh(new THREE.CircleGeometry(R * 1.22, 40), new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uTime: time },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vP; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        vec2 p = floor(vP * 9.0) / 9.0;
        vec3 col = mix(vec3(0.16, 0.13, 0.42), vec3(0.035, 0.04, 0.16), smoothstep(-4.5, 4.5, p.y));
        vec2 s = floor(vP * 5.0);
        float star = step(0.955, h21(s)) * (0.45 + 0.55 * sin(uTime * (0.7 + h21(s + 2.0)) + h21(s + 4.0) * 6.28));
        col += vec3(0.8, 0.85, 1.0) * max(0.0, star);
        float moon = step(length(p), 2.7) * step(2.5, length(p - vec2(1.25, 0.75)));
        float glow = smoothstep(5.2, 1.4, length(p + vec2(0.6, 0.4)));
        col += vec3(0.3, 0.34, 0.72) * glow * 0.55;
        col = mix(col, vec3(0.93, 0.95, 1.0) * (0.86 + 0.14 * vn(p * 2.4)), moon);
        float cloud = smoothstep(0.52, 0.78, vn(vec2(p.x * 0.32 + uTime * 0.05, p.y * 0.9)));
        col = mix(col, vec3(0.2, 0.18, 0.44), cloud * 0.6);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  sky.position.set(at.x, at.y, at.z);
  sky.name = 'darksycle-moon';
  group.add(sky);
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: time },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        float ray = 0.35 + 0.65 * vn(vec2(vUv.x * 26.0, uTime * 0.12));
        float a = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.9, vUv.y) * ray * (0.62 + 0.38 * vn(vec2(uTime * 0.09, 2.0))) * 0.1;
        gl_FragColor = vec4(vec3(0.62, 0.7, 1.0) * a, 1.0);
      }`,
  });
  // Slanting from the cleft to the nest.
  const to = new THREE.Vector3(at.x, FLOOR + 0.6, OZ + V.nest.z + 2);
  const from = new THREE.Vector3(at.x, at.y, at.z + 0.6);
  const axis = from.clone().sub(to);
  for (const [r0, r1, dx] of [[3.2, 5.6, 0], [1.7, 3, -1.6], [1.3, 2.4, 2]]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, axis.length(), 24, 1, true), shaftMat);
    shaft.position.copy(from).add(to).multiplyScalar(0.5);
    shaft.position.x += dx;
    shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    shaft.renderOrder = 5;
    shaft.name = 'darksycle-moonlight';
    group.add(shaft);
  }
}

function paintCaveMap(open, pool) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    const nest = Math.hypot(x + 0.5 - V.nest.x, z + 0.5 - V.nest.z);
    const rgb = !open[i] ? [30, 24, 46] : pool[i] ? [62, 84, 168] : nest < V.nest.r ? [170, 110, 226] : nest < V.step.r ? [128, 94, 182] : [96, 74, 134];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#f0c8ff';
  ctx.fillRect(V.nest.x - 2, V.nest.z - 2, 4, 4);
  return c;
}
