import * as THREE from 'three';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { noise, vnoise, segDist } from '../data/denPlans.js';
import { MORROW_DEN as V } from '../data/morrowgauntDen.js';
import { MORROW as C } from '../data/morrowgaunt.js';
import {
  DEN_LAND, archAcross, fireField, haloField, lampField, lightShafts, lin, mistSheet, moodBlend, moteField, paintMap, paintStone, propYard,
  reachOf, shelvesAt, skinGeometry, skinMesh, spacing, wallSpots, wayAt, wayDist,
} from './denCraft.js';
import {
  LANTERN_Y, THRONE_BOWLS, THRONE_LAMPS, buildBarrowGuardian, buildBarrowOutcrop, buildBarrowRoots, buildBoneNiche, buildCairnThrone, buildCandleStone,
  buildFallenStone, buildGraveMound, buildGraveShip, buildGraveSwords, buildHerdRibs, buildHoundBed, buildKingBier, buildRingStone, buildShroud,
  buildSkullHeap, buildStagTotem, buildStandingStone, buildTrilithon,
} from './barrowProps.js';

/**
 * The Antlered Barrow, built. The floor plan is in src/data/morrowgauntDen.js, shared with the World 1 server; this is
 * what a hunter sees and walks on. Everything comes from fixed seeds and what moves runs on World 1's clock, so it is
 * the same on every screen. The follow camera looks north from above and behind, so the walls on its side of a floor are
 * kept low and the ones one looks at climb in shelves.
 */
const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const LOW = FLOOR + 2.3;
const SHELF = 1.25;
const HX = V.hall.x - OX;
const HZ = V.hall.z - OZ;
const FIRE = { grave: C.fire, low: C.fireLo, pale: C.fireHi, candle: 0xffae5a, moon: 0xcfe2ff };

/** The passage, lit by grave lanterns and candles, and the chamber, where the moon comes in through the broken dome. */
const MOOD = { fog: 0x14211e, bg: 0x090f0e, near: 20, far: 78, sky: 0xc8dcd4, ground: 0x56604e, hemi: 1.42, sun: 0xc8dcf8, sunI: 0.6 };
const MOOD_VAULT = { fog: 0x1d2e2f, bg: 0x0c1415, near: 28, far: 100, sky: 0xd4e6e6, ground: 0x56645a, hemi: 1.42, sun: 0xdce8ff, sunI: 1.15 };

const entryHall = (x, z) => x >= 38 && x < 50 && z >= 162 && z < D;

/**
 * The barrow's floor plan: open ground (the passage, its hollows, the burial chamber and the entry hall), with
 * the standing stones of the broken ring in the chamber. Pure, so tests can check it.
 */
export function planMorrowDen() {
  const open = new Uint8Array(W * D);
  const vault = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 91);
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
      for (const [px, pz, pr] of V.stones) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) vault[i] = 0;
    }
  }
  return { open, vault };
}

/* ------------------------------------------------------------ what stands where, in local cells ------------------------------------------------------------ */

/** Side chambers cut into the walls, a step up from the way and not walked into: [x, z, radius]. */
const CELLS = [
  [27.4, 151.4, 5], [43.6, 143, 5], [17.8, 123.2, 6.6], [42.4, 124.6, 5], [30, 108, 5.2], [45, 99.2, 7.6], [62.4, 70.4, 6], [38.4, 84.4, 5.2],
  [33.4, 66.2, 4.3], [52.6, 65.4, 4.4], [16.4, 17.6, 5.2], [71.6, 17.6, 5.2], [12.2, 40, 5.2], [75.8, 40, 5.2],
];
/** What lies in them: the kings on their biers, the guardians cut from the rock, the ship, the shrines: [x, z, yaw, scale]. */
const BIERS = [[26.6, 151, 0.34, 1], [42.8, 124.4, -0.4, 1], [38, 83.6, 0.3, 1.05], [11.8, 39.6, 0.9, 1.1], [76.2, 39.6, -0.9, 1.1]];
const GUARDIANS = [[33.2, 65.4, 0.42, 0.9], [52.8, 64.6, -0.42, 0.9], [15.8, 17, 0.75, 1.25], [72.2, 17, -0.75, 1.25], [62.8, 68.8, -0.6, 1.15]];
const TOTEMS = [[43.8, 142.4, -0.45, 1.1], [30, 107.2, 0.45, 1.15], [14.2, 121, 0.4, 1.1], [40.4, 167.2, 0.35, 0.8]];
const SHIP = { x: 44.8, z: 98.6, yaw: 0.1, scale: 0.92 };
const RIBS = { x: 19.6, z: 124, yaw: 0.3, scale: 0.72 };
/** Trilithons over the passage: the stretch of the path each stands across, and how far along it. */
const ARCHES = [[1, 0.24], [1, 0.86], [3, 0.72], [4, 0.36], [6, 0.12], [8, 0.62]];
/** Where the hounds lie up. */
const LAIRS = [[39.4, 151.4], [26.4, 130.4], [29.6, 134.6], [54.4, 105.6], [50.8, 80], [44, 66]];

/**
 * The Antlered Barrow. A map of its own, far from the overworld: a passage grave under the moor, trilithons over the way
 * and the dead kings laid up in cells on both sides of it, where Gloamhounds lie up; and at its end a round burial
 * chamber with a broken ring of stones, open to the moon, where Morrowgaunt waits before the throne of its own antlers.
 */
export function buildMorrowDen(world) {
  const { open, vault } = planMorrowDen();
  const cave = Uint8Array.from(open);
  for (let z = 4; z < D - 3; z++) for (let x = 3; x < W - 3; x++) {
    const i = z * W + x;
    for (const [cx, cz, r] of CELLS) if (!open[i] && Math.hypot(x + 0.5 - cx, z + 0.5 - cz) < r - noise(x, z, 101) * 0.9) cave[i] = 1;
  }
  // A ring stone stands on the chamber's floor, not on a shelf of rock.
  for (const [sx, sz, r] of V.stones) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (Math.hypot(x + 0.5 - sx, z + 0.5 - sz) < r + 0.2) cave[z * W + x] = 1;
  const cellOpen = (x, z) => x >= 0 && z >= 0 && x < W && z < D && open[z * W + x] === 1;
  const inside = (x, z) => x >= 0 && z >= 0 && x < W && z < D && cave[z * W + x] === 1;
  const offWall = reachOf(cave.map((c) => 1 - c), W, D, 12);
  const H = new Float32Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    const n = noise(x, z, 92);
    const vaulted = Math.hypot(x + 0.5 - HX, z + 0.5 - HZ) < V.hall.r + 11 && z < HZ + 22;
    if (open[i]) H[i] = FLOOR + n * 0.03;
    else if (cave[i]) H[i] = FLOOR + (vault[i - 1] || vault[i + 1] || vault[i - W] || vault[i + W] ? 0 : 0.34 + (offWall[i] > 2 ? 0.2 : 0)) + n * 0.03;
    else H[i] = LOW + SHELF * shelvesAt(inside, x, z, { seed: 96, climb: vaulted ? 1.7 : 1.15 });
  }
  const group = new THREE.Group();
  group.name = 'morrowgaunt-den';
  group.visible = false;
  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return V.wall;
    return H[lz * W + lx];
  };

  /* ------------------------------ what blocks a step, and what gives light ------------------------------ */
  // Set out at once, so a hunter is stopped by the same stones on every screen; the models come with prepare().
  const lights = [];
  const lamps = [];
  /** A lamp: seen as a light when it is one of the nearest, and always laid into the stone round it. */
  const lamp = (lx, y, lz, color, r = 7, k = 1, seen = true) => {
    if (seen) lights.push({ x: OX + lx, y, z: OZ + lz, color });
    lamps.push({ x: lx, z: lz, r, k, color });
  };
  const arches = ARCHES.map(([seg, t], k) => {
    const a = { ...archAcross(cellOpen, V.path[seg], V.path[seg + 1], t, 4.4, 5.6), k };
    for (const s of [-1, 1]) world.circle(OX + a.x + a.nx * s * a.half, OZ + a.z + a.nz * s * a.half, 0.75);
    lamp(a.x, FLOOR + 3, a.z, FIRE.grave, 9, 1.1);
    return a;
  });
  const stones = V.stones.map(([sx, sz], k) => {
    const s = { x: sx, z: sz, yaw: Math.atan2(HX - sx, HZ + 10 - sz), k };
    lamp(sx + Math.sin(s.yaw) * 2, FLOOR + 3, sz + Math.cos(s.yaw) * 2, FIRE.grave, 7, 0.9, k % 2 === 0);
    return s;
  });
  for (const [lx, lz, yaw] of V.fallen) for (let s = -2; s <= 2; s++) world.circle(OX + lx + 0.5 + Math.sin(yaw) * s * 1.3, OZ + lz + 0.5 + Math.cos(yaw) * s * 1.3, 1);
  for (let dx = -7; dx <= 7; dx += 2) world.circle(V.throne.x + dx, V.throne.z + 1, 2.2);
  for (const [bx, , bz] of THRONE_BOWLS) {
    world.circle(V.throne.x + bx, V.throne.z + bz, 0.8);
    lamp(V.throne.x - OX + bx, FLOOR + 3, V.throne.z - OZ + bz + 0.6, FIRE.grave, 11, 1.5);
  }
  lamp(V.throne.x - OX, FLOOR + 10, V.throne.z - OZ + 5, FIRE.pale, 13, 0.6);
  lamp(HX, FLOOR + 8, HZ, FIRE.moon, 17, 0.8);
  for (const [x, z] of BIERS) lamp(x, FLOOR + 2, z + 1.6, FIRE.candle, 7, 1.5);
  for (const [x, z, yaw] of GUARDIANS) lamp(x + Math.sin(yaw) * 2.4, FLOOR + 2.4, z + Math.cos(yaw) * 2.4, FIRE.grave, 6, 0.8);
  for (const [x, z] of TOTEMS) lamp(x, FLOOR + 2.6, z + 1, FIRE.grave, 6.4, 1);
  lamp(SHIP.x + 2, FLOOR + 3, SHIP.z + 4, FIRE.candle, 11, 1.6);
  lamp(RIBS.x, FLOOR + 2, RIBS.z + 2, FIRE.grave, 7, 0.8);

  // Mounds, skulls and swords round the edge of the chamber, outside the ring of stones and clear of the door.
  const heaps = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + 0.2;
    const rr = V.hall.r - 2.3;
    const x = HX + Math.cos(a) * rr;
    const z = HZ + Math.sin(a) * rr;
    if (!cellOpen(Math.floor(x), Math.floor(z)) || (z > HZ + 18 && Math.abs(x - HX) < 9)) continue;
    if (Math.hypot(x - (V.throne.x - OX), z - (V.throne.z - OZ)) < 12.4 || V.stones.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 3.4)) continue;
    const kind = k % 3;
    heaps.push({ x, z, kind, k, yaw: Math.atan2(HX - x, HZ - z) });
    world.circle(OX + x, OZ + z, [1.7, 0.9, 0.6][kind]);
  }
  // In the hollows, what the hounds have dragged together: hard by the wall, one side clear.
  const kept = spacing();
  for (const [x, z] of LAIRS) kept(x, z, 0);
  for (const [px, pz, pr] of V.hollows) for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + px * 0.2;
    let r = pr + 2;
    while (r > 3 && !cellOpen(Math.floor(px + Math.cos(a) * r), Math.floor(pz + Math.sin(a) * r))) r -= 0.4;
    const x = px + Math.cos(a) * (r - 0.9);
    const z = pz + Math.sin(a) * (r - 0.9);
    if (wayDist(V.path, x, z) < 4.6 || V.guards.some(([gx, gz]) => Math.hypot(gx - OX - x, gz - OZ - z) < 2.6) || !kept(x, z, 4.2)) continue;
    heaps.push({ x, z, kind: 1 + (k % 2), k, yaw: Math.atan2(px - x, pz - z), small: true });
    world.circle(OX + x, OZ + z, k % 2 ? 0.6 : 0.9);
  }

  // Along the walls: bones laid up in niches, stones set on end, rock, roots and linen from the ledges, candles at their feet.
  const wall = [];
  const near = spacing();
  for (const a of arches) for (const s of [-1, 1]) near(a.x + a.nx * s * (a.half + 1), a.z + a.nz * s * (a.half + 1), 0);
  for (const s of wallSpots(inside, W, D, 95)) {
    if (s.nz < 0 && s.n > 0.2 && (s.n < 0.42 || s.n > 0.46)) continue;
    const x = s.x + 0.5;
    const z = s.z + 0.5;
    const h = H[s.z * W + s.x];
    const v = (s.n * 997) % 1;
    if (Math.hypot(x - (V.throne.x - OX), z - (V.throne.z - OZ)) < 10.5) continue;
    if (s.nz >= 0 && s.n < 0.2 && h > FLOOR + 3.4 && near(x, z, 4.2)) wall.push({ ...s, x, z, v, kind: 'niche' });
    else if (s.n > 0.42 && s.n < 0.5 && near(x, z, 3.4)) wall.push({ ...s, x, z, v, kind: 'candles' });
    else if (s.nz >= 0 && s.n < 0.42 && near(x, z, 3)) wall.push({ ...s, x, z, v, kind: v < 0.62 ? 'stone' : 'rock' });
    else if (h > FLOOR + 3.4 && s.n > 0.7 && near(x, z, 2)) wall.push({ ...s, x, z, v, h, kind: v < 0.6 ? 'roots' : 'shroud' });
  }
  wall.filter((s) => s.kind === 'niche').forEach((s, k) => lamp(s.x + s.nx * 1.4, FLOOR + 1.8, s.z + s.nz * 1.4, FIRE.candle, 6.6, 1.8, k % 2 === 0));
  wall.filter((s) => s.kind === 'candles').forEach((s, k) => lamp(s.x + s.nx * 1.2, FLOOR + 1.2, s.z + s.nz * 1.2, FIRE.candle, 5, 1.4, k % 3 === 0));
  wall.filter((s) => s.kind === 'stone').forEach((s, k) => lamp(s.x + s.nx, FLOOR + 2, s.z + s.nz, FIRE.low, 4, 0.7, k % 4 === 0));

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'morrowgaunt-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lamp(gateX - OX, FLOOR + 2.5, gateZ - OZ - 4, 0x9affc8, 8, 0.7);

  let made = null;
  /** The land, the props and the light in them, built the first time a hunter goes in. */
  const build = () => {
    if (made) return made;
    const time = { value: 0 };
    const litAt = lampField(lamps, W, D);
    group.add(buildLand(world, { open, vault, cave, H, litAt }));
    group.add(buildSkin({ open, cave, H, time }));

    const yard = propYard(world, group, { ox: OX, oz: OZ, name: 'morrowgaunt' });
    const niches = [1, 2, 3].map((s) => buildBoneNiche(s));
    const upright = [buildStandingStone(1, 30), buildStandingStone(2, 36), buildStandingStone(3, 33), buildStandingStone(4, 28), buildStandingStone(5, 34)];
    const rocks = [1, 2, 3, 4, 5].map((s) => buildBarrowOutcrop(s));
    const roots = [1, 2, 3].map((s) => buildBarrowRoots(s));
    const linen = [1, 2, 3].map((s) => buildShroud(s));
    const candles = [1, 2, 3].map((s) => buildCandleStone(s));
    const pick = (list, v) => list[Math.floor(v * list.length) % list.length];
    for (const s of wall) {
      const base = sample(OX + s.x + s.nx, OZ + s.z + s.nz);
      if (s.kind === 'niche') yard.put(pick(niches, s.v), s.x + s.nx * 0.24, base - 0.05, s.z + s.nz * 0.24, s.yaw, 1.12);
      else if (s.kind === 'stone') yard.put(pick(upright, s.v), s.x + s.nx * 0.2, base - 0.2, s.z + s.nz * 0.2, s.yaw + (s.v - 0.5) * 0.4, 0.86 + s.v * 0.3, 0, (s.v - 0.4) * 0.12);
      else if (s.kind === 'rock') yard.put(pick(rocks, s.v), s.x + s.nx * 0.16, base - 0.3, s.z + s.nz * 0.16, s.yaw + (s.v - 0.5) * 0.5, 0.7 + s.v * 0.5);
      else if (s.kind === 'candles') yard.put(pick(candles, s.v), s.x + s.nx * 0.86, base - 0.02, s.z + s.nz * 0.86, s.v * 6, 0.95);
      else yard.put(s.kind === 'roots' ? pick(roots, s.v) : pick(linen, s.v), s.x + s.nx * 0.56, s.h + 0.05, s.z + s.nz * 0.56, s.yaw, 0.9 + s.v * 0.5);
      if (s.kind === 'niche') yard.put(pick(candles, s.n * 5), s.x + s.nx * 0.9 + s.nz * 1.5, base - 0.02, s.z + s.nz * 0.9 - s.nx * 1.5, s.v * 6, 0.8);
    }
    const mounds = [buildGraveMound(1), buildGraveMound(2)];
    const skulls = [1, 2, 3].map((s) => buildSkullHeap(s));
    const swords = [1, 2, 3].map((s) => buildGraveSwords(s));
    for (const h of heaps) yard.put(pick([mounds, skulls, swords][h.kind], (h.k * 0.37) % 1), h.x, FLOOR - 0.04, h.z, h.yaw, h.kind === 0 ? 0.95 : h.small ? 0.8 : 1);
    const beds = [buildHoundBed(1), buildHoundBed(2)];
    LAIRS.forEach(([x, z], k) => yard.put(beds[k % 2], x, FLOOR + 0.02, z, k * 1.3, 1.1));
    const biers = [buildKingBier(1), buildKingBier(2)];
    BIERS.forEach(([x, z, yaw, s], k) => {
      yard.put(biers[k % 2], x, sample(OX + x, OZ + z) - 0.04, z, yaw, s);
      for (const d of [-1, 1]) yard.put(pick(candles, (k * 0.4 + d + 1) % 1), x + Math.cos(yaw) * d * 3.1, sample(OX + x, OZ + z) - 0.02, z - Math.sin(yaw) * d * 3.1 + 0.8, k + d, 0.95);
      yard.put(pick(swords, (k * 0.3) % 1), x - Math.sin(yaw) * 2.2, sample(OX + x, OZ + z) - 0.04, z - Math.cos(yaw) * 2.2, yaw, 1);
    });
    const guardian = [buildBarrowGuardian(1), buildBarrowGuardian(2)];
    GUARDIANS.forEach(([x, z, yaw, s], k) => yard.put(guardian[k % 2], x, sample(OX + x, OZ + z) - 0.1, z, yaw, s));
    const totem = [buildStagTotem(1), buildStagTotem(2)];
    TOTEMS.forEach(([x, z, yaw, s], k) => {
      yard.put(totem[k % 2], x, sample(OX + x, OZ + z) - 0.05, z, yaw, s);
      if (k < 3) yard.put(skulls[k], x + 2.2 * Math.cos(yaw), sample(OX + x, OZ + z) - 0.05, z + 1.4, k * 2, 0.7);
    });
    yard.put(buildHerdRibs(1), RIBS.x, FLOOR + 0.2, RIBS.z, RIBS.yaw, RIBS.scale);
    yard.one('morrowgaunt-grave-ship', buildGraveShip(1), SHIP.x, FLOOR + 0.1, SHIP.z, SHIP.yaw, SHIP.scale).rotation.order = 'YXZ';
    const ringStones = [buildRingStone(1), buildRingStone(2), buildRingStone(3)];
    for (const s of stones) yard.one('morrowgaunt-ring-stone', ringStones[s.k % 3], s.x, FLOOR - 0.2, s.z, s.yaw, 0.98 + (s.k % 2) * 0.12);
    V.fallen.forEach(([lx, lz, yaw], k) => yard.one('morrowgaunt-fallen-stone', buildFallenStone(k + 1), lx + 0.5, FLOOR - 0.1, lz + 0.5, yaw, 1.1));
    yard.one('morrowgaunt-cairn-throne', buildCairnThrone(), V.throne.x - OX, FLOOR - 0.1, V.throne.z - OZ, 0, 1);
    yard.flush();
    const archSight = arches.map((a) => {
      const g = yard.one('morrowgaunt-trilithon', buildTrilithon(a.half, a.k + 1), a.x, FLOOR - 0.15, a.z, a.along);
      return { g, line: archLine(g) };
    });

    /* what moves: the fires, the fog along the floor, corpse-lights, the moon through the dome and the dust in it */
    const at = (lx, y, lz, more) => ({ x: OX + lx, y, z: OZ + lz, ...more });
    const throne = ([x, y, z], more) => ({ x: V.throne.x + x, y: FLOOR - 0.1 + y, z: V.throne.z + z, ...more });
    group.add(fireField(THRONE_BOWLS.map((b) => throne(b, { w: 1.5, h: 2.1 })), time, 'morrowgaunt-fires', 'grave'));
    group.add(haloField([
      ...arches.map((a) => at(a.x, FLOOR + LANTERN_Y - 0.1, a.z, { r: 2.6, color: FIRE.grave, k: 0.3, flicker: 0.22 })),
      ...stones.map((s) => at(s.x + Math.sin(s.yaw) * 1.1, FLOOR + 4.4, s.z + Math.cos(s.yaw) * 1.1, { r: 2.6, color: FIRE.grave, k: 0.2 })),
      ...THRONE_BOWLS.map((b) => throne([b[0], b[1] + 0.9, b[2]], { r: 3.4, color: FIRE.grave, k: 0.22, flicker: 0.2 })),
      ...THRONE_LAMPS.map((b) => throne([b[0], b[1] + 0.1, b[2]], { r: 1.9, color: FIRE.grave, k: 0.2, flicker: 0.2 })),
      throne([0, 6, 2], { r: 9, color: 0x2ad87a, k: 0.045 }),
      ...BIERS.map(([x, z]) => at(x, FLOOR + 1.7, z + 0.8, { r: 3.4, color: FIRE.candle, k: 0.24, flicker: 0.2 })),
      ...TOTEMS.map(([x, z]) => at(x, FLOOR + 2.6, z + 0.6, { r: 2.6, color: FIRE.grave, k: 0.24, flicker: 0.2 })),
      ...wall.filter((s) => s.kind === 'candles').map((s) => at(s.x + s.nx * 0.9, FLOOR + 0.8, s.z + s.nz * 0.9, { r: 1.3, color: FIRE.candle, k: 0.24, flicker: 0.25 })),
      ...wall.filter((s) => s.kind === 'niche').map((s) => at(s.x + s.nx * 1.1, FLOOR + 1.7, s.z + s.nz * 1.1, { r: 1.7, color: FIRE.candle, k: 0.24, flicker: 0.25 })),
    ], time, 'morrowgaunt-halos'));
    const moon = lightShafts([V.hall.x + 9, FLOOR + 27, V.hall.z - 10], [V.hall.x, FLOOR, V.hall.z + 1], [[4.6, 8.4, 0], [2.2, 4.2, -3.4], [1.8, 3.4, 4.2]], FIRE.moon, 0.13, time, 'morrowgaunt-moon-shaft');
    group.add(moon);
    const fog = mistSheet({ x: OX + 2, y: FLOOR + 0.35, z: OZ + 2, w: W - 4, d: D - 4 }, { from: 0x5a7468, to: 0xb0d8c4, k: 0.26 }, time, 'morrowgaunt-fog');
    group.add(fog);
    group.add(moteField([
      // Corpse-lights along the passage: a few large ones, slow, and a drift of small.
      ...V.path.slice(1).map(([x, z]) => at(x, FLOOR + 1.1, z, { r: 5, rise: 1.6, n: 5, color: FIRE.grave, size: 0.34, speed: 0.05, sway: 1.6 })),
      ...V.path.slice(1).map(([x, z]) => at(x, FLOOR + 0.2, z, { r: 7, rise: 3, n: 26, color: 0x7affb0, size: 0.075, speed: 0.12, sway: 0.7 })),
      at(HX, FLOOR + 0.2, HZ, { r: 22, rise: 4, n: 90, color: 0x7affb0, size: 0.08, speed: 0.1, sway: 0.8 }),
      at(HX, FLOOR + 0.6, HZ, { r: 18, rise: 2.4, n: 14, color: FIRE.grave, size: 0.36, speed: 0.05, sway: 2 }),
      at(HX + 2, FLOOR + 16, HZ - 2, { r: 6, rise: -15, n: 80, color: 0xdce8ff, size: 0.06, speed: 0.1, sway: 0.5 }),
      ...THRONE_BOWLS.map((b) => throne([b[0], b[1] + 0.6, b[2]], { r: 0.6, rise: 4.4, n: 22, color: 0x7affb0, size: 0.09, speed: 0.35, sway: 0.5 })),
      ...BIERS.map(([x, z]) => at(x, FLOOR + 1.4, z + 0.6, { r: 2, rise: 2, n: 10, color: FIRE.candle, size: 0.05, speed: 0.16, sway: 0.4 })),
    ], time, 'morrowgaunt-motes'));
    made = { time, archSight, yard };
    return made;
  };

  let minimap = null;
  return {
    kind: 'morrowgaunt',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (minimap ||= paintBarrowMap(open, vault));
    },
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'Wyndmere Moor',
    areaBanner: ['The Monster Gate', 'Wyndmere Moor'],
    hint: `The Antlered Barrow — the lair of Morrowgaunt, the Barrow Stag. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Gloamhounds lie up along the passage grave. Morrowgaunt, the Barrow Stag, waits in the burial chamber at its end. Watch the ground and the lanterns in its antlers.',
    /** What stands where: the Gloamhounds along the passage, then Morrowgaunt in the chamber. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'gloamhound', x, z, delay: 30 })),
      { type: 'morrowgaunt', x: V.nest.x, z: V.nest.z, delay: 120 },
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
    /** The grave-fire, the fog, the corpse-lights and the moon, on World 1's clock. Called every frame while the barrow is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible || !made) return;
      made.time.value = worldSeconds() % 4096;
      if (game?.sky) game.sky.denMood = at ? moodBlend(MOOD, MOOD_VAULT, (36 - Math.hypot(at.x - V.hall.x, at.z - V.hall.z)) / 10) : MOOD;
      // A trilithon that stands between the camera and the hunter steps aside.
      for (const { g } of made.archSight) g.visible = true;
      if (at && game?.camera) stepAside(made.archSight, game.camera.position, at, 3.6);
      if (game) made.yard.thin(game);
    },
  };
}

/** Colours the floor and the rock are painted in, as linear light. */
const EARTH = { peat: lin(0x4a3e30), turf: lin(0x4c6238), flag: lin(0x8c938a), flagLo: lin(0x646e68), slab: lin(0x7a857e), slabHi: lin(0xa6aea2), ash: lin(0x39423e) };
const BEDS = [lin(0x4a5354), lin(0x5f6966), lin(0x3b4344), lin(0x6f7873), lin(0x565a52), lin(0x858a7c)];
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Flagstones worn down the middle of the passage, peat and turf at its sides, the chamber's great paved disc, and rock in beds. */
function buildLand(world, { open, vault, cave, H, litAt }) {
  const flat = new Float32Array(W * D);
  const land = { H, zone: new Uint8Array(W * D), top: new Uint8Array(W * D), tint: new Float32Array(W * D * 3), pathMask: flat, slope: flat, forest: flat };
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    const n = noise(x, z, 67);
    const shed = litAt(x + 0.5, z + 0.5);
    const patch = vnoise(x * 0.18, z * 0.18, 93) * 0.7 + vnoise(x * 0.5, z * 0.5, 94) * 0.3;
    if (cave[i]) {
      const hall = Math.hypot(x + 0.5 - HX, z + 0.5 - HZ);
      let base;
      let tile;
      if (vault[i] || (hall < V.hall.r && !open[i])) {
        // Paved in rings: the slabs pale where the moon falls, blackened round the middle where the grave-fire runs.
        const ring = hall < 9 ? EARTH.ash : Math.floor(hall / 3) % 2 ? EARTH.slab : EARTH.flagLo;
        base = mix3(ring, EARTH.slabHi, Math.max(0, 0.5 - hall / 34));
        if (hall > 23 && patch > 0.5) base = mix3(base, EARTH.turf, 0.6);
        tile = hall > 23 && patch > 0.5 ? TILE.MOSS_STONE : TILE.STONE;
      } else {
        const line = wayDist(V.path, x + 0.5, z + 0.5);
        const paved = open[i] && (line < 2.1 + patch * 1.4 || z > 160);
        base = paved ? mix3(EARTH.flagLo, EARTH.flag, Math.max(0, 1 - line / 3)) : open[i] ? (patch > 0.5 ? EARTH.turf : EARTH.peat) : EARTH.flagLo;
        tile = paved || !open[i] ? TILE.STONE : patch > 0.5 ? TILE.MOSS_STONE : TILE.DIRT;
      }
      paintStone(land, i, tile, base.map((c) => c * (0.8 + n * 0.14)), shed, 0.8);
    } else {
      const bed = Math.floor(H[i] / SHELF + vnoise(x * 0.1, z * 0.1, 76) * 2.4);
      const base = mix3(BEDS[((bed % 6) + 6) % 6], BEDS[(((bed + 1) % 6) + 6) % 6], vnoise(x * 0.3, z * 0.3, 81));
      const turf = vnoise(x * 0.2, z * 0.2, 83) > 0.64;
      paintStone(land, i, turf ? TILE.MOSS_STONE : bed % 2 ? TILE.STONE : TILE.DARK_STONE, (turf ? mix3(base, EARTH.turf, 0.4) : base).map((c) => c * (0.86 + n * 0.12)), shed, 1.1);
    }
  }
  return buildTerrainMeshes(land, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ, ...DEN_LAND });
}

/**
 * The skin of the barrow: flagstones, and down the middle of the way two strands of grave-fire plaited in a groove, along
 * which a light runs out from the throne; in the chamber the Stag's sign, three windings run together, cut across the
 * whole floor with a spoke to every stone of the ring; and walls of drystone over slabs cut with the old marks.
 */
function buildSkin({ cave, H, time }) {
  const way = new Map();
  // The middle of the way with its corners rounded off, so the plait bends with it.
  let line = V.path;
  for (let k = 0; k < 3; k++) line = [line[0], ...line.slice(1).flatMap(([x, z], i) => [[line[i][0] * 0.75 + x * 0.25, line[i][1] * 0.75 + z * 0.25], [line[i][0] * 0.25 + x * 0.75, line[i][1] * 0.25 + z * 0.75]]), line.at(-1)];
  const by = (x, z) => {
    const k = `${x},${z}`;
    if (!way.has(k)) way.set(k, wayAt(line, x, z));
    return way.get(k);
  };
  const length = by(0, 0).length;
  // Floor to the skin is all that is floor to the eye: the cells in the walls too.
  const geo = skinGeometry({ open: cave, reach: reachOf(cave, W, D), H, W, D, ox: OX, oz: OZ, heat: (x, z) => by(x, z).along, way: (x, z) => by(x, z).off, baseOf: () => FLOOR });
  return skinMesh(geo, `
    vec2 m = (vW.xz - uHall);
    float r = length(m);
    if (kind < 0.5) {
      vec2 s = plates(p * 0.62);
      float seam = smoothstep(0.075, 0.02, s.x);
      if (r > ${(V.hall.r - 0.6).toFixed(1)}) {
        float paved = smoothstep(3.1, 2.4, abs(way) - vn(p * 0.5) * 1.2);
        dark = (0.62 * seam + 0.26 * h21(vec2(s.y * 90.0, 3.0))) * paved + 0.3 * (1.0 - paved) * smoothstep(0.46, 0.68, vn(p * 1.3) * 0.7 + vn(p * 4.1) * 0.3);
        // The plait: two strands crossing, a dark groove round them, and the light that runs along it out of the chamber.
        float L = heat * ${length.toFixed(1)};
        float a = sin(L * 1.25) * 0.34;
        float over = step(0.0, cos(L * 1.25));
        float one = smoothstep(0.1, 0.055, abs(way - a));
        float two = smoothstep(0.1, 0.055, abs(way + a));
        float run = 0.0;
        for (int k = 0; k < 3; k++) { float at = 1.06 - fract(uTime / 24.0 + float(k) / 3.0) * 1.12; run += smoothstep(0.08, 0.0, heat - at) * step(at, heat); }
        float bed = smoothstep(0.62, 0.52, abs(way));
        float edge = smoothstep(0.05, 0.02, abs(abs(way) - 0.57));
        dark = mix(dark, 0.74, bed * 0.85);
        dark = max(dark, 0.7 * edge);
        float gone = step(0.24, vn(vec2(L * 0.35, 7.0)));
        vec3 fire = vec3(0.02, 0.42, 0.18) + vec3(0.12, 1.0, 0.46) * run * 1.5;
        col += fire * max(one * mix(0.55, 1.0, over), two * mix(1.0, 0.55, over)) * gone * bed;
      } else {
        // The chamber floor: slabs laid in rings.
        float row = floor(r / 1.5);
        float spun = atan(m.y, m.x) / 6.2832 + 0.5;
        float many = floor(4.0 + row * 5.0);
        float bit = fract(spun * many + h21(vec2(row, 3.0)));
        float round = r * 6.2832 / many;
        seam = max(smoothstep(0.07, 0.03, abs(fract(r / 1.5) * 1.5)), smoothstep(0.07, 0.03, min(bit, 1.0 - bit) * round));
        dark = 0.6 * seam + 0.3 * h21(vec2(floor(spun * many + h21(vec2(row, 3.0))), row));
        float beat = 0.55 + 0.45 * sin(uTime * 0.7 - r * 0.34);
        float cut = 0.0;
        // Three windings about the middle, each let into the next.
        for (int k = 0; k < 3; k++) {
          float b = float(k) * 2.0944 + 1.5708;
          vec2 q = m - vec2(cos(b), sin(b)) * 5.1;
          float qr = length(q);
          float w = fract(qr / 1.32 - (atan(q.y, q.x) - b) / 6.2832);
          cut = max(cut, smoothstep(0.19, 0.12, abs(w - 0.5)) * step(qr, 4.42));
          cut = max(cut, smoothstep(0.16, 0.08, abs(qr - 4.6)));
        }
        cut = max(cut, smoothstep(0.16, 0.08, abs(r - 10.1)) + smoothstep(0.13, 0.06, abs(r - 10.7)));
        // Cup marks between the rings, then a spoke out to every stone.
        vec2 cup = vec2(fract(spun * 48.0) - 0.5, 0.0);
        cut = max(cut, smoothstep(0.05, 0.0, abs(length(vec2(cup.x * r * 0.1309, r - 11.7)) - 0.34) - 0.03));
        for (int k = 0; k < 6; k++) {
          float b = 0.0 + float(k) * 1.0472;
          vec2 d = vec2(cos(b), sin(b));
          float u = dot(m, d);
          float o = m.x * d.y - m.y * d.x;
          cut = max(cut, smoothstep(0.13, 0.07, abs(o - 0.28 * sin(u * 1.5))) * step(12.4, u) * step(u, 20.2));
        }
        cut = max(cut, smoothstep(0.14, 0.07, abs(r - 23.2 - 0.3 * sin(spun * 6.2832 * 40.0))));
        float worn = smoothstep(0.24, 0.36, vn(p * 0.5 + 60.0));
        float ring = smoothstep(2.6, 0.0, abs(r - fract(uTime / 11.0) * 30.0));
        dark = mix(dark, 0.86, clamp(cut, 0.0, 1.0) * 0.9);
        col += (vec3(0.03, 0.62, 0.27) * (0.5 + 0.5 * beat) + vec3(0.12, 0.95, 0.44) * ring) * clamp(cut, 0.0, 1.0) * worn;
        // The moon lies on it, broken by the edge of the hole it comes in by.
        float pool = smoothstep(8.8, 6.6, length(m - vec2(0.0, 1.0)) + (vn(m * 0.5) - 0.5) * 3.0);
        col += vec3(0.12, 0.16, 0.22) * pool * (0.9 + 0.1 * sin(uTime * 0.4)) * (1.0 - 0.6 * seam);
      }
    } else if (kind < 1.5) {
      float y = p.y;
      float low = 1.95 + 0.35 * (h21(vec2(floor(p.x / 1.5), 5.0)) - 0.5);
      if (y < low) {
        // Slabs set on edge all along the foot of it, chevrons and rings pecked in some of them.
        float slab = floor(p.x / 1.5);
        float u = fract(p.x / 1.5) * 1.5;
        float kindOf = h21(vec2(slab, 9.0));
        dark = 0.2 + 0.24 * h21(vec2(slab, 2.0)) + 0.6 * smoothstep(0.1, 0.04, min(u, 1.5 - u)) + 0.6 * smoothstep(0.1, 0.03, low - y);
        float mark = 0.0;
        vec2 c = vec2(u - 0.75, y - 1.05);
        if (kindOf > 0.72) mark = smoothstep(0.07, 0.03, abs(abs(c.x) * 0.8 - fract(y * 2.0) * 0.5)) * step(abs(c.x), 0.6) * step(abs(c.y), 0.75);
        else if (kindOf > 0.44) { float q = length(c); mark = smoothstep(0.2, 0.1, abs(fract(q / 0.26 - atan(c.y, c.x) / 6.2832) - 0.5)) * step(q, 0.56); }
        dark = mix(dark, 0.8, mark * 0.7);
        col += vec3(0.02, 0.4, 0.17) * mark * (0.35 + 0.65 * sin(uTime * 0.6 + slab)) * step(0.5, h21(vec2(slab, 21.0))) * 0.9;
      } else {
        // Drystone over them, course on course, each stone its own length.
        float course = floor((y - low) / 0.42);
        float v = fract((y - low) / 0.42);
        float off = h21(vec2(course, 4.0)) * 3.0;
        float cell = floor((p.x + off) / 0.95);
        float u = fract((p.x + off) / 0.95) * 0.95;
        float gap = 0.06 + 0.05 * h21(vec2(cell, course));
        dark = 0.34 * h21(vec2(cell, course + 7.0)) + 0.62 * max(smoothstep(0.24, 0.15, v), smoothstep(gap + 0.02, gap - 0.03, u));
        // Moss and wet run down from the ledges.
        float moss = smoothstep(0.56, 0.7, vn(vec2(p.x * 0.7, p.y * 0.4 + 9.0)));
        col += vec3(0.02, 0.055, 0.015) * moss * smoothstep(0.15, 0.24, v);
      }
    } else {
      dark = 0.3 * smoothstep(0.52, 0.68, vn(p * 1.9)) * smoothstep(0.38, 0.54, vn(p * 0.4 + 30.0));
      col += vec3(0.03, 0.05, 0.015) * smoothstep(0.58, 0.74, vn(p * 2.6 + 4.0));
    }
  `, { uTime: time, uHall: { value: new THREE.Vector2(V.hall.x, V.hall.z) } }, 'morrowgaunt-skin', 82);
}

/**
 * The Monster Gate on Wyndmere Moor, at the head of the Barrow Track: the rune gate, and behind it an old barrow
 * mound with its broken ring of standing stones, a trilithon over its door and corpse-lights in the heather.
 */
export function placeBarrowMoor(world) {
  const g = V.outer.gate;
  placeRuneGate(world, { name: 'barrow-gate', x: g.x, z: g.z, yaw: g.yaw });
  const fx = Math.sin(g.yaw);
  const fz = Math.cos(g.yaw);
  // Back and to the side, in the gate's frame.
  const at = (back, side) => ({ x: g.x - fx * back + fz * side, z: g.z - fz * back - fx * side });
  const mound = at(11, 0);
  world.putAt(buildGraveMound(7), mound.x, mound.z, g.yaw, 2.2);
  world.circle(mound.x, mound.z, 4.6);
  const door = at(6.4, 0);
  world.putAt(buildTrilithon(3.8, 3), door.x, door.z, g.yaw, 1);
  for (const s of [-1, 1]) {
    const u = at(6.4, s * 3.8);
    world.circle(u.x, u.z, 0.7, door);
  }
  const stones = [buildStandingStone(11, 52), buildStandingStone(12, 58), buildStandingStone(13, 46)];
  const ring = [[-9, 1.05], [-6.6, 0.9], [-1.6, 1], [5.2, 0.95], [8.8, 1.1], [11.6, 0.8]];
  ring.forEach(([a, s], i) => {
    const ang = Math.PI + a * 0.16;
    const r = 13;
    const p = at(11 + Math.cos(ang) * -r * 0.55, Math.sin(ang) * r);
    world.putAt(stones[i % 3], p.x, p.z, g.yaw + a * 0.12, s);
    world.circle(p.x, p.z, 0.9 * s);
  });
  // A stone fallen on the track side, and corpse-lights about the gate.
  const lone = at(-3, 7.5);
  world.putAt(stones[0], lone.x, lone.z, g.yaw + 0.4, 0.9);
  world.circle(lone.x, lone.z, 0.9);
  world.lightSpots.push({ x: g.x + fx * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + fz * 2, color: C.fire });
  world.lightSpots.push({ x: door.x, y: world.heightAt(door.x, door.z) + 3, z: door.z, color: C.fireHi });
}

function paintBarrowMap(open, vault) {
  const c = paintMap(W, D, (i) => (vault[i] ? [128, 140, 128] : open[i] ? [96, 104, 92] : [30, 32, 30]));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3cff8a';
  ctx.fillRect(V.throne.x - OX - 4, V.throne.z - OZ - 1, 8, 3);
  ctx.fillStyle = '#bcb294';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}
