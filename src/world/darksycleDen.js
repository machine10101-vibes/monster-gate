import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { noise, vnoise } from '../data/denPlans.js';
import { DARKSYCLE_DEN as V, darksycleFloorAt, darksycleWayDist, inDarksycleHall, planDarksycleDen } from '../data/darksycleDen.js';
import { buildDarksycleLand, buildDuskWater } from './darksycleLand.js';
import { NOISE_GLSL, lampField, propYard } from './denCraft.js';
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
    // Only the few nearest lamps light a scene, so what every crystal and gloamcap sheds is laid into the stone round it.
    const lampAt = lampField(lights.map((l) => ({ x: l.x - OX, z: l.z - OZ, r: l.color === MOON ? 11 : 6.5, k: l.color === MOON ? 0.6 : 1.2, color: l.color })), W, D);
    group.add(...buildDarksycleLand({ H, open, lampAt, time }), buildDuskWater(time));
    const { yard, archSight } = buildProps(world, { group, cellOpen, H, arches, ribs, skull, eggs, fallen, torches });
    buildMoon(world, group, time);
    made = { time, yard, archSight };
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
      if (game) made.yard.thin(game);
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

/**
 * Everything that stands, lies or hangs in the den. Returns the yard that draws the repeated pieces, and the arches, which
 * step out of the camera's way.
 */
function buildProps(world, { group, cellOpen, H, arches, ribs, skull, eggs, fallen, torches }) {
  const yard = propYard(world, group, { ox: OX, oz: OZ, name: 'darksycle' });
  const { put, one } = yard;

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

  yard.flush();

  const archSight = arches.map((a) => {
    const g = one('darksycle-horn-arch', buildHornArch(a.half, a.k + 1), a.x, FLOOR - 0.2, a.z, a.along);
    g.scale.y = a.tall;
    return { g, line: archLine(g) };
  });
  return { yard, archSight };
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
        vec2 p = vP;
        vec3 col = mix(vec3(0.16, 0.13, 0.42), vec3(0.035, 0.04, 0.16), smoothstep(-4.5, 4.5, p.y));
        // Stars, each a point with its own size, colour and pace of twinkling.
        for (int k = 0; k < 2; k++) { vec2 g = vP * (k == 0 ? 1.7 : 3.4) + float(k) * 7.0; vec2 s = floor(g); vec2 o = fract(g) - 0.5 - (vec2(h21(s + 1.0), h21(s + 6.0)) - 0.5) * 0.7; float luck = h21(s + 9.0);
          float d = length(o); float on = step(k == 0 ? 0.62 : 0.5, luck) * (0.6 + 0.4 * sin(uTime * (0.7 + h21(s + 2.0)) + luck * 40.0));
          float point = smoothstep(0.07, 0.02, d) + 0.25 * smoothstep(0.2, 0.0, d) + (k == 0 ? 0.6 * smoothstep(0.016, 0.0, min(abs(o.x), abs(o.y))) * smoothstep(0.24, 0.0, d) : 0.0);
          col += mix(vec3(0.7, 0.78, 1.0), vec3(1.0, 0.86, 0.95), fract(luck * 13.0)) * point * on; }
        float moon = smoothstep(0.03, -0.03, length(p) - 2.7) * smoothstep(-0.05, 0.05, length(p - vec2(1.25, 0.75)) - 2.5);
        float glow = smoothstep(5.2, 1.4, length(p + vec2(0.6, 0.4)));
        col += vec3(0.3, 0.34, 0.72) * glow * 0.55;
        col = mix(col, vec3(0.93, 0.95, 1.0) * (0.8 + 0.16 * vn(p * 1.9) + 0.08 * vn(p * 6.0)) * (0.8 + 0.2 * smoothstep(0.0, 0.5, length(p - vec2(1.25, 0.75)) - 2.5)), moon);
        float cloud = smoothstep(0.52, 0.78, vn(vec2(p.x * 0.32 + uTime * 0.05, p.y * 0.9)));
        col = mix(col, vec3(0.2, 0.18, 0.44), cloud * 0.6);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  // (Before the wall's own beds, which stand out of it by a hand's breadth or two.)
  sky.position.set(at.x, at.y, at.z + 0.6);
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
