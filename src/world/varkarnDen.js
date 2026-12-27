import * as THREE from 'three';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { noise, vnoise, segDist } from '../data/denPlans.js';
import { VARKARN_DEN as V } from '../data/varkarnDen.js';
import { VARK } from '../data/varkarn.js';
import {
  DEN_LAND, archAcross, haloField, lampField, lightShafts, lin, moodBlend, moteField, paintStone, pourSheet, propYard, reachOf,
  shelvesAt, skinGeometry, skinMesh, spacing, wallSpots, wayDist,
} from './denCraft.js';
import {
  buildAgave, buildAmberCluster, buildBeastRibs, buildBurrowMouth, buildDigCamp, buildDryRoots, buildEggClutch, buildRoofSlab,
  buildSandHeap, buildSandOutcrop, buildScarabStele, buildShedCase, buildShellShards, buildTuskArch, buildVeinHeart, buildWindPillar,
} from './hollowProps.js';

/**
 * The Ironhide Hollow, built. The floor plan is in src/data/varkarnDen.js, shared with the World 1 server; this is what
 * a hunter sees and walks on. Everything comes from fixed seeds and what moves runs on World 1's clock, so it is the
 * same on every screen. The follow camera looks north from above and behind, so the rock on its side of the way is
 * kept low and the rock one looks at climbs in shelves.
 */
const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const LOW = 4.6;
const SHELF = 1.25;
const AMBER = VARK.crystal;
const HALL = { x: V.hall.x - OX, z: V.hall.z - OZ, r: V.hall.r };
const HEART = { x: V.heart.x - OX, z: V.heart.z - OZ };

/** The burrow, lit by the vein alone, and the vault, where the desert's own light falls in. */
const MOOD = { fog: 0x3b1f10, bg: 0x1a0d07, near: 20, far: 80, sky: 0xffd8a6, ground: 0x7d4526, hemi: 1.28, sun: 0xffdcae, sunI: 0.72 };
const MOOD_VAULT = { fog: 0x6b4526, bg: 0x2a170c, near: 32, far: 112, sky: 0xffeed2, ground: 0x9a683c, hemi: 1.5, sun: 0xfff0d2, sunI: 1.35 };

const entryHall = (x, z) => x >= 30 && x < 42 && z >= 136 && z < D;

/**
 * The hollow's floor plan: open ground (the burrow, its hollows, the vault and the entry hall), with the
 * pillars standing in the vault. Pure, so tests can check it.
 */
export function planVarkarnDen() {
  const open = new Uint8Array(W * D);
  const vault = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 71);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [px, pz, pr] of V.hollows) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.9) isOpen = true;
      if (entryHall(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, cz - hz) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        vault[i] = 1;
      }
      for (const [px, pz, pr] of V.pillars) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) vault[i] = 0;
    }
  }
  return { open, vault };
}

/** Where the big pieces stand, in local cells: [x, z, yaw, scale]. */
const EGGS = [
  [57.2, 108.2, 0.3, 1.05], [55.4, 113.2, 1.4, 0.85], [56.6, 102.2, 2.2, 0.95], [51.6, 99.6, 0.9, 0.8],
  [34.8, 80, 0.5, 0.95], [21.2, 91, 1.8, 1.05], [25, 93.4, 2.9, 0.8], [19.9, 85, 0.1, 0.85],
  [16.4, 73.6, 1.1, 1], [16.4, 66.2, 2.4, 0.9], [21.2, 62.8, 0.7, 0.8], [29.6, 72.6, 1.6, 0.75],
];
const STELES = [[31.4, 137.4, 0.25, 1], [40.6, 137.4, -0.25, 1.05], [28.4, 48.2, 0.3, 1.15], [43.8, 48.2, -0.3, 1.15]];
const SLABS = [[20.2, 42.2, 0.7, 1], [58.6, 20.4, -1.2, 0.95], [56, 38.4, 2.3, 0.85], [47.4, 120, 1.9, 0.7]];
const SHARDS = [[17.5, 28.6, 0.4, 1], [54.4, 30.4, 1.6, 1.1], [27.4, 11, 2.2, 1], [45, 11.6, 0.8, 1.1], [44.4, 38.6, 2.8, 0.9], [28.6, 40.2, 1.3, 0.8], [40.4, 112, 0.6, 0.8]];
const AGAVES = [[19, 24.4, 1, 1.1], [53.4, 22.6, 2, 1], [22.6, 38.6, 3, 1], [50.6, 33.8, 4, 1.2], [30.6, 45.6, 5, 0.9], [43.2, 45.4, 6, 1], [25.2, 17.6, 7, 0.9], [47.6, 16.8, 8, 1]];
/** The bones of something Varkarn brought down, along the vault's south-east wall. */
const RIBS = { x: 50.4, z: 42.6, yaw: 0.77 };
const CAMP = { x: 32.3, z: 142.3, yaw: 0.12 };
/** Tusk arches over the way: the stretch of the path each stands across, how far along it, and how high it is built. */
const ARCHES = [[1, 0.1, 1], [4, 0.12, 1.02], [7, 0.5, 1.28]];

/**
 * The Ironhide Hollow. A map of its own, far from the overworld: a sandstone burrow under the dunes, lit by
 * the living crystal vein in its walls and guarded by Tusk Beetles, winds north into a vault whose roof has
 * fallen in. Varkarn the Unbreakable stands there before the heart of the vein.
 */
export function buildVarkarnDen(world) {
  const { open, vault } = planVarkarnDen();
  const cellOpen = (x, z) => x >= 0 && z >= 0 && x < W && z < D && open[z * W + x] === 1;
  const pillarAt = (x, z) => V.pillars.some(([px, pz, pr]) => Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr);
  const way = (x, z) => wayDist([...V.path, [HALL.x, HALL.z]], x, z);
  const H = new Float32Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    if (!open[i]) {
      H[i] = pillarAt(x, z) ? FLOOR : wallHeight(cellOpen, x, z);
      continue;
    }
    // Drifted sand: a low swell everywhere, a dune in the middle of the vault where the roof came in.
    const lit = vault[i] ? Math.max(0, 1 - Math.hypot(x + 0.5 - HALL.x, z + 0.5 - HALL.z) / 11) : 0;
    H[i] = FLOOR + noise(x, z, 72) * 0.05 + vnoise(x * 0.16, z * 0.16, 74) * 0.1 + lit * 0.25 * vnoise(x * 0.3, z * 0.3, 75);
  }
  const group = new THREE.Group();
  group.name = 'varkarn-den';
  group.visible = false;

  const cell = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    return lx < 0 || lz < 0 || lx >= W || lz >= D ? -1 : lz * W + lx;
  };
  const sample = (x, z) => {
    const i = cell(x, z);
    return i < 0 ? V.wall : H[i];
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
  for (const [lx, lz, pr] of V.pillars) {
    circle(lx, lz, pr + 0.9);
    lamp(lx + (lx < HALL.x ? 2.4 : -2.4), 2.4, lz + 1, AMBER, 7.5);
  }
  for (let dx = -5; dx <= 5; dx += 2) world.circle(V.heart.x + dx, V.heart.z + 0.6, 1.6);
  lamp(HEART.x, 5, HEART.z + 4, VARK.crystalHi, 15, 1.5);
  lamp(HEART.x - 6, 3, HEART.z + 5, AMBER, 9);
  lamp(HEART.x + 6, 3, HEART.z + 5, AMBER, 9);
  const cases = V.plates.map(([px, pz, turn], k) => {
    const lx = px + 0.5;
    const lz = pz + 0.5;
    // Each leans back against the wall behind it, its outer face to the vault.
    const face = Math.atan2(HALL.x - lx, HALL.z - lz);
    for (let s = -2; s <= 2; s++) circle(lx + Math.cos(face) * s * 1.5, lz - Math.sin(face) * s * 1.5, 1.5);
    return { lx, lz, yaw: face + turn * 0.3, scale: 1.02 + (k % 2) * 0.12, k };
  });
  EGGS.forEach(([lx, lz, , s], k) => {
    circle(lx, lz, 1.15 * s);
    lamp(lx, 1.2, lz, k % 2 ? AMBER : 0xff8a2c, 5.4, 1.1);
  });
  for (const [lx, lz, , s] of STELES) {
    circle(lx, lz, 0.85 * s);
    lamp(lx, 3.2 * s, lz + 0.7, AMBER, 4, 0.6);
  }
  for (const [lx, lz, , s] of SLABS) circle(lx, lz, 1.7 * s);
  for (let k = -2; k <= 2; k++) circle(RIBS.x + Math.cos(RIBS.yaw) * k * 1.7, RIBS.z - Math.sin(RIBS.yaw) * k * 1.7, 1.1);
  circle(CAMP.x - 0.3, CAMP.z, 0.8);
  circle(CAMP.x + 1.1, CAMP.z - 0.4, 0.5);
  lamp(CAMP.x - 0.4, 1.4, CAMP.z + 0.3, 0xffd070, 7, 1.3);
  const arches = ARCHES.map(([seg, t, tall], k) => {
    const a = { ...archAcross(cellOpen, V.path[seg], V.path[seg + 1], t), tall, k };
    for (const s of [-1, 1]) circle(a.x + a.nx * s * a.half, a.z + a.nz * s * a.half, 1);
    lamp(a.x, 4.4, a.z, AMBER, 6, 0.6);
    return a;
  });
  // Amber grows out of the foot of the walls wherever a seam of the vein meets open ground: there are no torches here.
  const taken = [...EGGS, ...STELES, ...SLABS, ...V.pillars.map(([x, z]) => [x, z]), ...cases.map((c) => [c.lx, c.lz]), ...V.guards.map(([x, z]) => [x - OX, z - OZ])];
  for (const a of arches) for (const s of [-1, 1]) taken.push([a.x + a.nx * s * a.half, a.z + a.nz * s * a.half]);
  const free = (x, z, r) => !taken.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < r)
    && Math.hypot(x - RIBS.x, z - RIBS.z) > 7 && Math.hypot(x - CAMP.x, z - CAMP.z) > 3.6 && z < 138.5;
  const spots = wallSpots(cellOpen, W, D, 79);
  const apart = spacing();
  const amber = [];
  for (const s of spots) {
    const lx = s.x + 0.5 + s.nx * 0.95;
    const lz = s.z + 0.5 + s.nz * 0.95;
    if (s.n < 0.4 || seam(s.x, s.z) < 0.12 || Math.hypot(lx - HEART.x, lz - HEART.z) < 9 || way(lx, lz) < 3.4) continue;
    if (!free(lx, lz, 2.9) || !apart(lx, lz, 4.8)) continue;
    const scale = 0.72 + ((s.n * 977) % 1) * 0.5 + (vault[Math.floor(lz) * W + Math.floor(lx)] ? 0.25 : 0);
    amber.push({ lx, lz, yaw: s.n * 40, scale, k: Math.floor(s.n * 991) % 3 });
    circle(lx, lz, 0.72 * scale);
    lamp(lx, 1.8 * scale, lz, AMBER, 6.8);
  }
  // Sand runs down where the roof has cracked, and heaps up under it.
  const falls = [];
  const sandApart = spacing();
  for (const s of spots) {
    const lx = s.x + 0.5;
    const lz = s.z + 1.5;
    if (s.nz !== 1 || !cellOpen(s.x - 1, s.z + 1) || !cellOpen(s.x + 1, s.z + 1) || cellOpen(s.x - 1, s.z) || cellOpen(s.x + 1, s.z)) continue;
    if (H[s.z * W + s.x] < 7.4 || way(lx, lz + 1) < 3.4 || !free(lx, lz, 3.4) || amber.some((a) => Math.hypot(a.lx - lx, a.lz - lz) < 3)) continue;
    if (!sandApart(lx, lz, 9)) continue;
    falls.push({ lx, lz: s.z + 1.06, h: H[s.z * W + s.x] - FLOOR, w: 0.9 + ((s.n * 53) % 1) * 0.7 });
    circle(lx, lz + 0.4, 1.1);
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'varkarn-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lamp(gateX - OX, 2.5, gateZ - OZ - 4, 0xffc070, 8, 0.8);
  // The desert's light, through the hole in the vault's roof.
  lamp(HALL.x, 6, HALL.z, 0xffe2b0, 19, 1.3);

  let made = null;
  /** The land, the props and the light in the rock, built the first time a hunter goes in. */
  const build = () => {
    if (made) return made;
    const time = { value: 0 };
    group.add(buildLand(world, { open, vault, H, lamps, way, pillarAt }));
    group.add(buildVeins({ open, H, time }));
    const yard = propYard(world, group, { ox: OX, oz: OZ, name: 'varkarn' });
    const floorAt = (lx, lz) => sample(OX + lx, OZ + lz);

    const crystals = [buildAmberCluster(1), buildAmberCluster(2, { n: 7, tall: 22 }), buildAmberCluster(3, { n: 5, tall: 25 })];
    for (const a of amber) yard.put(crystals[a.k], a.lx, FLOOR - 0.1, a.lz, a.yaw, a.scale);
    yard.one('varkarn-vein-heart', buildVeinHeart(), HEART.x, FLOOR - 0.3, HEART.z);
    V.pillars.forEach(([lx, lz, r], k) => yard.one('varkarn-pillar', buildWindPillar(k + 1, r + 0.3, 13 + (k % 2) * 1.5), lx, FLOOR - 0.2, lz, k * 1.3));
    const shells = [buildShedCase(1), buildShedCase(2)];
    for (const c of cases) {
      const g = yard.one('varkarn-shed-plate', shells[c.k % 2], c.lx, FLOOR - 0.35, c.lz, c.yaw, c.scale);
      g.rotation.order = 'YXZ';
      g.rotation.x = -0.3;
    }
    const clutches = [buildEggClutch(1), buildEggClutch(2), buildEggClutch(3)];
    EGGS.forEach(([lx, lz, yaw, s], k) => yard.put(clutches[k % 3], lx, floorAt(lx, lz) - 0.12, lz, yaw, s));
    const stones = [buildScarabStele(1), buildScarabStele(2)];
    STELES.forEach(([lx, lz, yaw, s], k) => yard.put(stones[k % 2], lx, FLOOR - 0.05, lz, yaw, s, 0, k % 2 ? 0.05 : -0.04));
    const slabs = [buildRoofSlab(1), buildRoofSlab(2)];
    SLABS.forEach(([lx, lz, yaw, s], k) => yard.put(slabs[k % 2], lx, FLOOR - 0.1, lz, yaw, s));
    const shards = [buildShellShards(1), buildShellShards(2)];
    SHARDS.forEach(([lx, lz, yaw, s], k) => yard.put(shards[k % 2], lx, floorAt(lx, lz) + 0.02, lz, yaw, s));
    const agaves = [buildAgave(1), buildAgave(2), buildAgave(3)];
    AGAVES.forEach(([lx, lz, yaw, s], k) => yard.put(agaves[k % 3], lx, floorAt(lx, lz) - 0.05, lz, yaw, s));
    yard.put(buildBeastRibs(2), RIBS.x, FLOOR - 0.3, RIBS.z, RIBS.yaw);
    yard.one('varkarn-dig-camp', buildDigCamp(1), CAMP.x, FLOOR, CAMP.z, CAMP.yaw);
    const heaps = [buildSandHeap(1), buildSandHeap(2)];
    falls.forEach((f, k) => yard.put(heaps[k % 2], f.lx, FLOOR - 0.05, f.lz, 0, 0.9 + (k % 3) * 0.12));

    // The walls themselves: shoulders of sandstone standing out of them, burrows, roots trailing over their edges.
    const outcrops = [1, 2, 3, 4, 5, 6].map((s) => buildSandOutcrop(s));
    const roots = [1, 2, 3].map((s) => buildDryRoots(s));
    const mouths = [buildBurrowMouth(1, true), buildBurrowMouth(2), buildBurrowMouth(3, true)];
    const room = spacing();
    for (const c of cases) room(c.lx, c.lz, 0);
    for (const f of falls) room(f.lx, f.lz - 1, 0);
    for (const s of STELES) room(s[0], s[1], 0);
    const hollow = (x, z) => V.hollows.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + 2.5);
    for (const s of spots) {
      if (s.nz < 0 || s.z > D - 9 || pillarAt(s.x, s.z)) continue;
      const h = H[s.z * W + s.x];
      const x = s.x + 0.5;
      const z = s.z + 0.5;
      const v = (s.n * 997) % 1;
      if (hollow(s.x, s.z) && s.n > 0.62 && s.n < 0.8 && h > 5 && room(x, z, 4.4)) yard.put(mouths[Math.floor(v * 3)], x + s.nx * 0.5, FLOOR + (v > 0.6 ? 0.1 : 0.5), z + s.nz * 0.5, s.yaw, 0.82 + v * 0.2);
      else if (s.n < 0.22 && room(x, z, 3.6)) yard.put(outcrops[Math.floor(v * 6)], x + s.nx * 0.1, FLOOR - 0.15, z + s.nz * 0.1, s.yaw + (v - 0.5) * 0.5, 0.8 + ((s.n * 53) % 1) * 0.5);
      else if (h > 6.8 && s.n > 0.8 && room(x, z, 2.6)) yard.put(roots[Math.floor(v * 3)], x + s.nx * 0.56, h + 0.06, z + s.nz * 0.56, s.yaw, 0.85 + v * 0.5);
    }
    yard.flush();
    const archSight = arches.map((a) => {
      const g = yard.one('varkarn-tusk-arch', buildTuskArch(a.half, a.k + 1), a.x, FLOOR - 0.2, a.z, a.along);
      g.scale.y = a.tall;
      return { g, line: archLine(g) };
    });

    /* what moves: sand running down the walls, the vein's light, dust in the sun */
    const at = (lx, y, lz, more) => ({ x: OX + lx, y, z: OZ + lz, ...more });
    group.add(pourSheet(falls.map((f) => at(f.lx, FLOOR + 0.7, f.lz, { yaw: 0, w: f.w, h: f.h - 0.7, out: 0.8 })), 'sand', time, 'varkarn-sand-falls'));
    group.add(haloField([
      ...amber.map((a) => at(a.lx, FLOOR + 1.5 * a.scale, a.lz, { r: 3 * a.scale, color: AMBER, k: 0.3 })),
      ...EGGS.map(([lx, lz, , s]) => at(lx, FLOOR + 0.9, lz, { r: 2.4 * s, color: 0xff9a34, k: 0.3 })),
      at(HEART.x, FLOOR + 5.5, HEART.z + 2.5, { r: 11, color: 0xff9a2c, k: 0.16 }),
      at(CAMP.x - 0.4, FLOOR + 1, CAMP.z + 0.1, { r: 2, color: 0xffd070, k: 0.5, flicker: 0.3 }),
    ], time, 'varkarn-halos'));
    group.add(lightShafts([V.hall.x - 7, FLOOR + 25, V.hall.z - 9], [V.hall.x, FLOOR + 0.2, V.hall.z], [[5, 9, 0], [2.6, 4.6, -2.4], [2, 3.8, 3.2]], 0xffe6b4, 0.13, time, 'varkarn-light-shaft'));
    group.add(moteField([
      at(HALL.x - 2, FLOOR + 14, HALL.z - 2, { r: 8, rise: -14, n: 150, color: 0xffe6b0, size: 0.07, speed: 0.05, sway: 1 }),
      ...falls.map((f) => at(f.lx, FLOOR + f.h - 0.4, f.lz + 0.5, { r: 0.7, rise: -f.h + 1, n: 16, color: 0xf0c078, size: 0.07, speed: 0.5, sway: 0.2 })),
      ...amber.map((a) => at(a.lx, FLOOR + 0.6, a.lz, { r: 1.5, rise: 3.6, n: 7, color: 0xffb84c, size: 0.09, speed: 0.13, sway: 0.4 })),
      at(HEART.x, FLOOR + 1, HEART.z + 3.5, { r: 5, rise: 11, n: 60, color: 0xffd27a, size: 0.12, speed: 0.1, sway: 0.7 }),
    ], time, 'varkarn-motes'));
    made = { time, archSight, yard };
    return made;
  };

  let minimap = null;
  return {
    kind: 'varkarn',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (minimap ||= paintHollowMap(open, vault));
    },
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'The Oasis',
    areaBanner: ['The Monster Gate', 'The Oasis'],
    hint: `The Ironhide Hollow — the lair of Varkarn the Unbreakable. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Tusk Beetles nest along the burrow. Varkarn the Unbreakable stands in the vault at its end, and its plates regrow if you let it rest.',
    /** What stands where: the Tusk Beetles along the burrow, then Varkarn in the vault. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'tuskbeetle', x, z, delay: 30 })),
      { type: 'varkarn', x: V.nest.x, z: V.nest.z, delay: 120 },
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
      return open[lz * W + lx] === 1;
    },
    /** The shared decor keeps off the middle of the way. */
    noDecor(x, z) {
      return wayDist(V.path, x - OX, z - OZ) < 1.6;
    },
    /** The vein's heartbeat, the falling sand and the sun, on World 1's clock. Called every frame while the hollow is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible || !made) return;
      made.time.value = worldSeconds() % 4096;
      if (game?.sky) game.sky.denMood = at ? moodBlend(MOOD, MOOD_VAULT, (HALL.r + 10 - Math.hypot(at.x - V.hall.x, at.z - V.hall.z)) / 13) : MOOD;
      for (const { g } of made.archSight) g.visible = true;
      if (at && game?.camera) stepAside(made.archSight, game.camera.position, at, 3.4);
      if (game) made.yard.thin(game);
    },
  };
}

/** Where a seam of the vein runs through the rock, 0 to 1: a few long lines slanting across the hollow. */
function seam(x, z) {
  const a = Math.abs(Math.sin(x * 0.11 + z * 0.05) * 14 + Math.sin(z * 0.09) * 6 - ((x + z * 0.4) % 23) + 11);
  return Math.max(0, 1 - a / 3.2);
}

/** How high the rock stands at a wall cell. Round the back of the vault it climbs to the hole in the roof. */
function wallHeight(cellOpen, x, z) {
  if (z >= 135) return LOW + SHELF * (noise(x >> 1, z >> 1, 65) > 0.6 ? 1 : 0);
  const swell = vnoise(x * 0.24, z * 0.24, 77);
  const out = Math.hypot(x + 0.5 - HALL.x, z + 0.5 - HALL.z) - HALL.r;
  if (out < 12 && z < HALL.z + 8) {
    const back = Math.max(0, Math.min(1, (HALL.z + 8 - z) / 22));
    return LOW + SHELF * Math.max(0, Math.round(2 + back * (out < 1.4 ? 4 : out < 4 ? 6 : 8) + swell * 2) + (noise(x, z, 78) > 0.88 ? 1 : 0));
  }
  return LOW + SHELF * shelvesAt(cellOpen, x, z, { seed: 77 });
}

/** Colours the sand and the rock are painted in, as linear light. */
const DUNE = { sand: lin(0xb98148), pale: lin(0xe0ae6c), sun: lin(0xf2cd8e), trod: lin(0xd6a262), damp: lin(0x8a5630), shale: lin(0x9c6238) };
const BEDS = [lin(0x7c4524), lin(0x985a30), lin(0x6c3a22), lin(0xa86a3c), lin(0x8a4c2a), lin(0xb27a48)];
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** The ground and the rock: drifted sand trodden pale down the middle of the way, grit at the walls, sandstone in bands. */
function buildLand(world, { open, vault, H, lamps, way, pillarAt }) {
  const flat = new Float32Array(W * D);
  const land = { H, zone: new Uint8Array(W * D), top: new Uint8Array(W * D), tint: new Float32Array(W * D * 3), pathMask: flat, slope: flat, forest: flat };
  const shedAt = lampField(lamps, W, D);
  const shut = (x, z) => x < 0 || z < 0 || x >= W || z >= D || !open[z * W + x];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    const n = noise(x, z, 67);
    const shed = shedAt(x + 0.5, z + 0.5);
    if (open[i] || pillarAt(x, z)) {
      const patch = vnoise(x * 0.16, z * 0.16, 73) * 0.7 + vnoise(x * 0.45, z * 0.45, 74) * 0.3;
      const foot = shut(x - 1, z) || shut(x + 1, z) || shut(x, z - 1) || shut(x, z + 1);
      const line = way(x + 0.5, z + 0.5);
      let base = mix3(DUNE.sand, DUNE.pale, Math.max(0, Math.min(1, patch * 1.5 - 0.35)));
      if (!vault[i]) base = mix3(base, DUNE.trod, 0.75 * Math.max(0, 1 - line / 3));
      // Where the sand lies thin the rock under it shows through as a darker stain.
      base = mix3(base, DUNE.shale, 0.5 * Math.max(0, Math.min(1, (0.36 - patch) * 7)));
      if (foot) base = mix3(base, DUNE.damp, 0.6);
      const sun = vault[i] ? Math.max(0, 1 - Math.hypot(x + 0.5 - HALL.x, z + 0.5 - HALL.z) / 11) : 0;
      base = mix3(base, DUNE.sun, sun * 0.8);
      paintStone(land, i, TILE.SAND, base.map((c) => c * (0.72 + n * 0.08)), shed, 0.85);
      continue;
    }
    // Sandstone in broad warm bands that follow its shelves, redder where it is deep.
    const bed = Math.floor(H[i] / SHELF + vnoise(x * 0.1, z * 0.1, 76) * 2.4);
    const base = mix3(BEDS[((bed % 6) + 6) % 6], BEDS[(((bed + 1) % 6) + 6) % 6], vnoise(x * 0.3, z * 0.3, 81));
    const high = Math.max(0, Math.min(1, (H[i] - 8) / 12));
    const k = (0.8 + n * 0.1) * (1 + high * 0.3);
    paintStone(land, i, bed % 2 ? TILE.SAND : TILE.PATH, base.map((c) => c * k), shed, 1);
  }
  return buildTerrainMeshes(land, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ, ...DEN_LAND });
}

/**
 * The skin of the hollow: wind ripples over the sand, the beds of the sandstone, and the living vein, which beats like
 * the heart it is: every few seconds light runs out along it from the vault to the gate.
 */
function buildVeins({ open, H, time }) {
  const lens = [0];
  for (let k = 1; k < V.path.length; k++) lens.push(lens[k - 1] + Math.hypot(V.path[k][0] - V.path[k - 1][0], V.path[k][1] - V.path[k - 1][1]));
  const all = lens[lens.length - 1] + HALL.r * 2;
  /** How far along the hollow a point is: 0 at the gate, 1 at the heart of the vein. */
  const along = (x, z) => {
    if (Math.hypot(x - HALL.x, z - HALL.z) < HALL.r + 1) return Math.max(0, 1 - Math.hypot(x - HEART.x, z - HEART.z) / all);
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
  const geo = skinGeometry({ open, reach: reachOf(open, W, D), H, W, D, ox: OX, oz: OZ, heat: seam, way: along, baseOf: () => 0 });
  return skinMesh(geo, `
    vec2 q = p + vec2(vn(p * 0.7), vn(p * 0.7 + 9.0)) * 1.5;
    float field = vn(q * 0.3 + 3.1) * 0.7 + vn(q * 0.9 + 7.0) * 0.3;
    float off = abs(field - 0.5);
    float where = max(smoothstep(0.5, 0.68, vn(p * 0.12 + 40.0 + kind * 11.0)), smoothstep(0.1, 0.8, heat));
    float thin = smoothstep(0.017, 0.007, off);
    float halo = smoothstep(0.1, 0.0, off);
    // The heart: a beat every seven seconds and a softer one close behind, running from the vault to the gate.
    float run = 1.12 - fract(uTime / 7.0) * 1.3;
    float beat = smoothstep(0.055, 0.0, abs(way - run)) + 0.6 * smoothstep(0.045, 0.0, abs(way - run - 0.09));
    float strong = mix(0.4, 1.0, way * way) * (kind < 0.5 ? 0.55 : 1.0);
    vec3 amber = mix(vec3(1.0, 0.3, 0.02), vec3(1.0, 0.74, 0.24), thin * (0.35 + 0.65 * beat));
    col = amber * (thin * 0.8 + halo * 0.12) * where * strong * (0.7 + 1.5 * beat);
    if (kind > 0.5 && kind < 1.5) {
      // The rock lies in beds: uneven bands, a dark seam between them, a pale lip where one stands proud of the next.
      float y = p.y + vn(vec2(p.x * 0.2, 3.0)) * 1.8 + vn(vec2(p.x * 1.1, 8.0)) * 0.3;
      float bed = floor(y / 0.72);
      float up = fract(y / 0.72);
      float deep = 0.03 + 0.14 * h21(vec2(bed, 2.0)) * vn(vec2(p.x * 0.8, bed));
      dark = 0.3 * h21(vec2(bed, 5.0)) + 0.32 * smoothstep(deep + 0.05, deep - 0.02, up) + 0.14 * smoothstep(0.5, 0.0, up);
      dark = max(dark, 0.42 * smoothstep(1.0, 0.0, p.y - 2.0));
      // Pits the wind has worn in the soft beds.
      float pit = vn(vec2(p.x * 2.6, y * 3.4));
      dark = max(dark, 0.4 * smoothstep(0.76, 0.86, pit) * step(0.5, h21(vec2(bed, 9.0))));
      col += vec3(0.1, 0.055, 0.02) * smoothstep(0.78, 0.94, up) * smoothstep(0.3, 0.6, vn(vec2(p.x * 0.9, bed + 20.0)));
    } else if (kind < 0.5) {
      // Ripples in the sand, bent round whatever stood in the wind, broken where feet have crossed them.
      vec2 w = p + vec2(vn(p * 0.35), vn(p * 0.35 + 5.0)) * 3.2;
      float s = fract((w.x * 0.34 + w.y) * 1.05 + vn(w * 0.6) * 0.8);
      float where2 = smoothstep(0.32, 0.6, vn(p * 0.17 + 60.0));
      dark = 0.24 * smoothstep(0.62, 0.9, s) * where2;
      col += vec3(0.12, 0.07, 0.03) * smoothstep(0.0, 0.1, s) * smoothstep(0.3, 0.1, s) * where2 * 0.8;
      // The sun on the vault's floor: a broken circle, as the hole in the roof is, dimmed now and then by blown sand.
      vec2 m = (vW.xz - uHall);
      float edge = 8.6 + (vn(vec2(atan(m.y, m.x) * 2.6 + 9.0, 3.0)) - 0.5) * 4.0;
      float sun = smoothstep(edge, edge - 0.9, length(m));
      col += vec3(0.6, 0.42, 0.2) * sun * (0.5 + 0.22 * vn(vec2(uTime * 0.11, 2.0)) + 0.14 * vn(p * 0.5 + uTime * 0.16));
    } else dark = 0.22 * smoothstep(0.5, 0.75, vn(p * 1.9)) * smoothstep(0.4, 0.6, vn(p * 0.4 + 30.0));
  `, { uTime: time, uHall: { value: new THREE.Vector2(V.hall.x, V.hall.z) } }, 'varkarn-skin', 84);
}

function paintHollowMap(open, vault) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = vault[i] ? [226, 196, 132] : open[i] ? [196, 164, 104] : [74, 48, 34];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#ffb040';
  ctx.fillRect(V.heart.x - OX - 3, V.heart.z - OZ - 1, 6, 3);
  ctx.fillStyle = '#9a3a36';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}
