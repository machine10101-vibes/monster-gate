import * as THREE from 'three';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { meadowField } from './groundCover.js';
import { noise, segDist, vnoise } from '../data/denPlans.js';
import { BUDGE_NEST as V, budgeNestFloor } from '../data/budgeNest.js';
import { DEN_LAND, haloField, lin, moteField, paintStone, pourSheet, poolSheet, propYard, reachOf, skinGeometry, skinMesh, smokeField, spacing, wayDist } from './denCraft.js';
import { cloudSea, daylight, flagLines, wheelingDragons } from './nestAir.js';
import {
  buildAlpineFlowers, buildAlpineOutcrop, buildClawStone, buildCloudPine, buildClutchEgg, buildDragonLitter, buildFarPeak, buildFlagPole,
  buildHornGate, buildNestRun, buildOldBones, buildStoneLantern, buildUproot, buildVineFall,
} from './nestProps.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
/** The cloud sea the mountain rises out of, well below the path. */
const CLOUD_Y = -5;
/** How deep the cliffs drop before the cloud hides them. */
const VOID_H = -14;
/** The land drawn past the edge of the den's own map, so the mountain falls away on every side: cells to each side, north and south. */
const SIDE = 18;
const NORTH = 20;
const SOUTH = 12;
const LW = W + SIDE * 2;
const LD = D + NORTH + SOUTH;
const R = { x: V.ring.x - OX, z: V.ring.z - OZ, r: V.ring.r, gap: V.ring.gap };

/* what stands where, in local cells */
/** Stone lanterns at the bends, so the way up reads from far off. */
const LANTERNS = [[28, 118], [36, 118], [40, 106], [49, 94], [41, 82], [27, 73], [14, 64], [22, 52], [26, 46], [38, 46]];
/** Poles for the prayer flags, tied in pairs over the way. */
const POLES = [[27.4, 113.4], [37.2, 111.2], [40.2, 92.6], [51, 91.4], [24.6, 72.8], [19.4, 73.6], [13.6, 53.6], [23.6, 50.4]];
const OLD_BONES = [[47.4, 103.4, 0.6, 0.62], [38.4, 81.6, 2.2, 0.55], [15.6, 66, 1.1, 0.6], [44.6, 36.6, 0.5, 0.7]];
const CLAW_STONES = [[38.6, 103.4, 0.4], [48.4, 96, -0.6], [29.6, 80.6, 0.5], [24.4, 60.4, -0.4], [18.6, 41.4, 0.5], [46.8, 40.6, -0.5]];
/** The clutch at the back of the nest: [dx, dz from the ring's middle, whole, cracked or hatching, size, turn]. */
const EGGS = [[-2.6, -7.2, 0, 0.92, 0.4], [0.4, -8.2, 1, 1.02, 0], [3.2, -7, 2, 0.95, -0.25], [-5.4, -5.6, 1, 0.8, 0.9]];
/** Streams off the edge of the mountain: the row they leave by and which side, -1 west and 1 east. */
const STREAMS = [[101.5, -1], [84.5, 1], [57.5, -1], [47.5, 1], [28.5, -1], [24.5, 1]];

/** The nest's floor plan: open ground (the path, its ledges, the summit and the entry ledge). Pure, so tests can check it. */
export function planBudgeNest() {
  const open = new Uint8Array(W * D);
  const summit = new Uint8Array(W * D);
  const sx = V.summit.x - OX;
  const sz = V.summit.z - OZ;
  const entry = (x, z) => x >= 26 && x < 38 && z >= 117 && z < D;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 41);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.8;
      for (const [px, pz, pr] of V.ledges) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.8) isOpen = true;
      if (entry(x, z)) isOpen = true;
      if (Math.hypot(cx - sx, cz - sz) < V.summit.r + (n - 0.5) * 1.4) {
        isOpen = true;
        summit[i] = 1;
      }
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entry(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) summit[i] = 0;
    }
  }
  return { open, summit };
}

/** True when a point is on the nest's own ring of branches (not walkable), leaving the opening toward the path. */
export function onNestRing(x, z) {
  const R = V.ring;
  const d = Math.hypot(x - R.x, z - R.z);
  if (Math.abs(d - R.r) > 1.6) return false;
  const a = Math.atan2(z - R.z, x - R.x);
  let off = Math.abs(a - Math.PI / 2);
  if (off > Math.PI) off = Math.PI * 2 - off;
  return off > R.gap;
}

/**
 * The Budge Nest. A map of its own, far from the overworld: a narrow mountain path above a sea of cloud, hung with
 * prayer flags and guarded by Green Budge Dragons on three ledges, climbs to the summit. There, between the horns of
 * the one that built it, lies the nest: whole trees woven in a ring, where the Giant Budge Dragon sits with its eggs.
 * Outdoors, under the open sky: everything here takes the light of World 1's own hour.
 */
export function buildBudgeNest(world) {
  const { open, summit } = planBudgeNest();
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;
  // How far each cell lies from open ground, past the edges of the map too.
  const wide = new Uint8Array(LW * LD);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) wide[(z + NORTH) * LW + x + SIDE] = open[z * W + x];
  const depth = reachOf(wide, LW, LD, 40);
  const depthAt = (x, z) => depth[(z + NORTH) * LW + x + SIDE] ?? 40;
  const H = new Float32Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) H[z * W + x] = open[z * W + x] ? budgeNestFloor(OX, OZ + z) + noise(x, z, 6) * 0.06 : cliffHeight(cellOpen, x, z, depthAt(x, z));
  const group = new THREE.Group();
  group.name = 'budge-nest';
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return VOID_H;
    return H[lz * W + lx];
  };

  /* ------------------------------ what blocks a step, and what gives light ------------------------------ */
  // Set out at once (the den's shared decor and the monsters keep clear of these); the models come with prepare().
  const lights = [];
  const circle = (lx, lz, r) => world.circle(OX + lx, OZ + lz, r);
  const lanterns = LANTERNS.filter(([x, z]) => cellOpen(x, z)).map(([x, z]) => [x + 0.5, z + 0.5]);
  for (const [lx, lz] of lanterns) {
    circle(lx, lz, 0.5);
    lights.push({ x: OX + lx, y: sample(OX + lx, OZ + lz) + 1.6, z: OZ + lz, color: 0xffa040 });
  }
  for (const [lx, lz] of POLES) circle(lx, lz, 0.3);
  for (const [lx, lz, , s] of OLD_BONES) circle(lx, lz, 1.5 * s);
  for (const [lx, lz] of CLAW_STONES) circle(lx, lz, 1);
  const span = Math.PI * 2 - R.gap * 2;
  for (let a = Math.PI / 2 + R.gap; a < Math.PI / 2 + Math.PI * 2 - R.gap; a += 0.16) circle(R.x + Math.cos(a) * R.r, R.z + Math.sin(a) * R.r, 1.9);
  for (const [dx, dz, , s] of EGGS) circle(R.x + dx, R.z + dz, 1.25 * s);
  // The feet of the horn gate.
  for (const s of [-1, 1]) circle(R.x + s * 7.6, R.z + R.r * Math.cos(R.gap) + 1.2, 1.2);
  lights.push({ x: OX + R.x, y: sample(OX + R.x, OZ + R.z) + 3, z: OZ + R.z - 6, color: 0xc8ff9a });

  // Wind-bent pines and shoulders of rock along the edges of the path and the summit, never in the walking line.
  const taken = [
    ...lanterns.map(([x, z]) => [x, z, 1.4]), ...POLES.map(([x, z]) => [x, z, 1.4]), ...OLD_BONES.map(([x, z]) => [x, z, 3]), ...CLAW_STONES.map(([x, z]) => [x, z, 2.4]),
    ...V.guards.map(([x, z]) => [x - OX, z - OZ, 2.2]), [V.gate.x - OX, V.gate.z - OZ, 6],
  ];
  const free = (x, z, r) => !taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < r + tr) && Math.hypot(x - R.x, z - R.z) > R.r + 3;
  const pines = [];
  const rocks = [];
  const apart = spacing();
  for (let z = 3; z < D - 3; z++) for (let x = 3; x < W - 3; x++) {
    if (!cellOpen(x, z) || depthAt(x, z - 1) + depthAt(x, z + 1) + depthAt(x - 1, z) + depthAt(x + 1, z) === 0) continue;
    const n = noise(x, z, 19);
    const [lx, lz] = [x + 0.5, z + 0.5];
    if (wayDist(V.path, lx, lz) < 2.9 || !free(lx, lz, 0.8)) continue;
    // Out over the drop: a pine leans away from the ground behind it.
    const dx = (cellOpen(x - 1, z) ? 0 : -1) + (cellOpen(x + 1, z) ? 0 : 1);
    const dz = (cellOpen(x, z - 1) ? 0 : -1) + (cellOpen(x, z + 1) ? 0 : 1);
    // Never where its crown would hang between the camera and the way.
    if (n > 0.62 && !(dz > 0 && cellOpen(x, z - 5)) && apart(lx, lz, 6.4)) {
      pines.push({ lx, lz, yaw: Math.atan2(-dz, dx) + (n - 0.8), s: 0.9 + ((n * 53) % 1) * 0.45, k: Math.floor(n * 997) % 4 });
      circle(lx, lz, 0.5);
    } else if (n < 0.2 && apart(lx, lz, 3)) {
      rocks.push({ lx, lz, yaw: n * 60, k: Math.floor(n * 997) % 5, s: 0.62 + ((n * 71) % 1) * 0.5 });
      circle(lx, lz, 0.62);
    }
  }
  const poleAt = ([lx, lz]) => [OX + lx, sample(OX + lx, OZ + lz) + 5, OZ + lz];

  // The way out is a rune gate across the entry ledge. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'budge-nest-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);

  let made = null;
  /** The mountain, the nest and the cloud under it, built the first time a hunter goes up. */
  const build = () => {
    if (made) return made;
    const air = { time: { value: 0 }, light: { value: new THREE.Vector3(1, 1, 1) }, sun: { value: new THREE.Vector3(0.35, 0.8, 0.42) }, fog: { value: new THREE.Color(0xcfe0f0) } };
    const { time, light } = air;
    const land = plotLand({ cellOpen, open, summit, H, depthAt });
    const water = streams(land, cellOpen);
    group.add(buildTerrainMeshes(land, world.mats.terrain, { width: LW, depth: LD, ox: OX - SIDE, oz: OZ - NORTH, ...DEN_LAND }));
    group.add(buildSkin(land, depth, wide, time, light));
    const yard = propYard(world, group, { ox: OX, oz: OZ, name: 'budge' });
    const floorAt = (lx, lz) => sample(OX + lx, OZ + lz);
    const at = (lx, y, lz, more) => ({ x: OX + lx, y, z: OZ + lz, ...more });
    const halos = [];
    const motes = [];

    /* ---------------------------------- the nest ---------------------------------- */
    // A ring of woven boughs on the summit, open toward the path.
    const runs = [buildNestRun(1), buildNestRun(2), buildNestRun(3)];
    const pieces = 11;
    const top = floorAt(R.x, R.z);
    for (let k = 0; k < pieces; k++) {
      const a = Math.PI / 2 + R.gap + 0.2 + (k / (pieces - 1)) * (span - 0.4);
      yard.put(runs[k % 3], R.x + Math.cos(a) * R.r, floorAt(R.x + Math.cos(a) * R.r, R.z + Math.sin(a) * R.r) - 0.3, R.z + Math.sin(a) * R.r, Math.PI / 2 - a, 1.03);
    }
    // Whole trees laid along the top of the wall, leaning out over it root and all.
    const trees = [buildUproot(1), buildUproot(2), buildUproot(3)];
    for (let k = 0; k < 13; k++) {
      const a = Math.PI / 2 + R.gap + 0.12 + (k / 12) * (span - 0.24);
      const r = R.r + 0.2 + noise(k, 1, 44) * 0.6;
      yard.put(trees[k % 3], R.x + Math.cos(a) * r, top + 1.1 + noise(k, 2, 44) * 0.7, R.z + Math.sin(a) * r, Math.PI / 2 - a + (noise(k, 3, 44) - 0.5) * 1.3, 0.86 + noise(k, 4, 44) * 0.34, 0.25 + noise(k, 5, 44) * 0.35);
    }
    // Eggs at the back of the nest, a nest of down under them, and what the Giant has left.
    const eggs = EGGS.map(([, , state], k) => buildClutchEgg(k + 1, state));
    EGGS.forEach(([dx, dz, state, s, yaw], k) => {
      const [x, z] = [R.x + dx, R.z + dz];
      yard.one('budge-nest-egg', eggs[k], x, floorAt(x, z) - 0.04, z, yaw, s);
      if (state) halos.push(at(x, floorAt(x, z) + 1.7 * s, z, { r: 2.4, color: 0xd8f070, k: 0.2, flicker: 0.3 }));
      motes.push(at(x, floorAt(x, z) + 0.6, z, { r: 1.2, rise: 1.8, n: 8, color: 0xe8f0a0, size: 0.06, speed: 0.16, sway: 0.3 }));
    });
    const bones = [buildOldBones(1), buildOldBones(2)];
    yard.put(bones[0], R.x + 6.2, floorAt(R.x + 6, R.z - 1.4) - 0.35, R.z - 1.4, 1.2, 0.42);
    yard.put(bones[1], R.x - 6.6, floorAt(R.x - 6, R.z + 3) - 0.35, R.z + 3, 2, 0.4);
    const horns = yard.one('budge-horn-gate', buildHornGate(R.r * Math.sin(R.gap)), R.x, floorAt(R.x, R.z + R.r) - 0.25, R.z + R.r * Math.cos(R.gap) + 1.2, 0);

    /* ------------------------------ mountain dressing ------------------------------ */
    const stand = [buildStoneLantern(1), buildStoneLantern(2)];
    lanterns.forEach(([x, z], k) => {
      const y = floorAt(x, z);
      yard.put(stand[k % 2], x, y - 0.05, z, k * 1.3, 1);
      halos.push(at(x, y + 1.35, z, { r: 1.7, color: 0xffb050, k: 0.34, flicker: 0.24 }));
      motes.push(at(x, y + 1.5, z, { r: 1.6, rise: 1.4, n: 5, color: 0xffe08a, size: 0.05, speed: 0.12, sway: 0.9 }));
    });
    const poles = [buildFlagPole(1), buildFlagPole(2)];
    POLES.forEach(([x, z], k) => yard.put(poles[k % 2], x, floorAt(x, z) - 0.05, z, k, 1));
    const cords = [];
    for (let k = 0; k < POLES.length; k += 2) {
      const [a, b] = [poleAt(POLES[k]), poleAt(POLES[k + 1])];
      cords.push({ a, b, sag: 0.9, n: 9 });
      // And one from each pole down to a stone at the edge.
      for (const [p, s] of [[a, -1], [b, 1]]) cords.push({ a: p, b: [p[0] + s * 2.6, p[1] - 4.4, p[2] + 2.4], sag: 0.35, n: 5 });
    }
    group.add(flagLines(cords, air, 'budge-prayer-flags'));
    OLD_BONES.forEach(([x, z, yaw, s], k) => yard.put(bones[k % 2], x, floorAt(x, z) - 0.3, z, yaw, s));
    const clawed = [buildClawStone(1), buildClawStone(2)];
    CLAW_STONES.forEach(([x, z, yaw], k) => yard.put(clawed[k % 2], x, floorAt(x, z) - 0.12, z, yaw, 0.95));
    const crooked = [buildCloudPine(1), buildCloudPine(2, 6), buildCloudPine(3, 5.4), buildCloudPine(5, 4.4)];
    for (const p of pines) yard.put(crooked[p.k], p.lx, floorAt(p.lx, p.lz) - 0.08, p.lz, p.yaw, p.s);
    const crags = [1, 2, 3, 4, 5].map((s) => buildAlpineOutcrop(s));
    for (const r of rocks) yard.put(crags[r.k], r.lx, floorAt(r.lx, r.lz) - 0.3, r.lz, r.yaw, r.s * 0.72);

    // Down the cliffs: vines over their edges, rock standing out of them, and woods on every ledge that will hold them.
    const vines = [1, 2, 3, 4].map((s) => buildVineFall(s));
    const wood = world.models.pines;
    const room = spacing();
    for (let z = -NORTH + 2; z < D + SOUTH - 2; z++) for (let x = -SIDE + 2; x < W + SIDE - 2; x++) {
      const d = depthAt(x, z);
      if (!d) continue;
      const n = noise(x, z, 23);
      const h = land.at(x, z);
      const [lx, lz] = [x + 0.5, z + 0.5];
      if (h < CLOUD_Y + 0.4 || water.wet.has(`${x},${z}`)) continue;
      for (const [dx, dz, yaw] of [[0, 1, 0], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) {
        const drop = h - (land.at(x + dx, z + dz) ?? h);
        if (drop > 2.2 && ((n * 31 + dx * 0.3) % 1) > 0.78 && room(lx + dx, lz + dz, 3.2)) yard.put(vines[Math.floor(n * 97) % 4], lx + dx * 0.56, h + 0.05, lz + dz * 0.56, yaw, 0.7 + ((n * 17) % 1) * 0.5);
      }
      const flat = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dz]) => Math.abs((land.at(x + dx, z + dz) ?? h) - h) < 1.2);
      const base = budgeNestFloor(OX, OZ + z);
      if (d > 2 && flat && n > 0.42 && (h > base ? !southOf(cellOpen, x, z, 16) : h < base - (southOf(cellOpen, x, z, 12) ? 4 : 1)) && room(lx, lz, 3.1)) yard.put(n > 0.93 ? crooked[Math.floor(n * 97) % 4] : wood[Math.floor(n * 97) % 4], lx, h - 0.1, lz, n * 40, 0.8 + ((n * 37) % 1) * 0.45);
      else if (d > 1 && n < 0.05 && h > base - 6 && room(lx, lz, 3)) yard.put(crags[Math.floor(n * 997) % 5], lx, h - 0.4, lz, n * 200, 0.8 + n * 8);
    }

    // Flowers, and what the dragons have dropped. Nothing a hunter trips on.
    const blooms = [buildAlpineFlowers(1, 0), buildAlpineFlowers(2, 1), buildAlpineFlowers(3, 2), buildAlpineFlowers(4, 0), buildAlpineFlowers(5, 1)];
    const litter = [buildDragonLitter(1), buildDragonLitter(2), buildDragonLitter(3)];
    const lay = spacing();
    const tufts = [];
    const [lush, dry] = [lin(0x5c8a34), lin(0x96a24a)];
    for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
      if (!cellOpen(x, z)) continue;
      const n = noise(x, z, 29);
      const [lx, lz] = [x + noise(x, z, 24), z + noise(x, z, 25)];
      const way = wayDist(V.path, lx, lz);
      const inNest = Math.hypot(lx - R.x, lz - R.z) < R.r + 1.6;
      const drift = vnoise(x * 0.17, z * 0.17, 45);
      if (!inNest && (way > 2.2 || summit[z * W + x]) && lz < D - 6 && drift > 0.45 && n > 0.74 && lay(lx, lz, 2)) yard.put(blooms[Math.floor(vnoise(x * 0.09, z * 0.09, 46) * 9.99) % 5], lx, floorAt(lx, lz) - 0.02, lz, n * 90, 0.62 + (n - 0.72) * 1.6);
      else if (n < 0.03 && lay(lx, lz, 3)) yard.put(litter[Math.floor(n * 997) % 3], lx, floorAt(lx, lz) + 0.02, lz, n * 900, 1);
      if (inNest || lz > D - 4) continue;
      const thick = (way < 1.9 && !summit[z * W + x] ? 0.4 : 3.2) * (0.35 + drift * 1.2);
      for (let k = 0; k < thick; k++) {
        const [px, pz] = [x + noise(x, z, 60 + k), z + noise(x, z, 70 + k)];
        const v = noise(x, z, 80 + k);
        const tone = 0.74 + v * 0.42;
        const t = Math.min(1, Math.max(0, vnoise(px * 0.2, pz * 0.2, 47) * 1.4 - 0.3));
        tufts.push(at(px, floorAt(px, pz), pz, { yaw: v * 6.28, color: lush.map((c, i) => (c + (dry[i] - c) * t) * tone), size: 0.75 + drift * 0.7 + v * 0.3 }));
      }
    }
    group.add(meadowField(tufts, 'budge-meadow'));
    yard.flush();

    /* ------------------------------ water, cloud and sky ------------------------------ */
    group.add(pourSheet(water.pours, 'water', time, 'budge-waterfalls', light), poolSheet(water.pools, 'water', time, 'budge-streams'));
    group.add(cloudSea({ x: OX + W / 2, y: CLOUD_Y, z: OZ + D / 2 }, air, 'budge-cloud-sea'));
    // Banks of it drifting against the foot of the cliffs, and spray where the water goes down into it.
    const banks = [];
    for (let k = 0; k < 46; k++) {
      const z = -14 + noise(k, 1, 51) * (D + 22);
      const side = k % 2 ? 1 : -1;
      let x = side > 0 ? W + SIDE - 2 : -SIDE + 2;
      while (Math.abs(x - W / 2) > 4 && depthAt(Math.floor(x), Math.floor(z)) > 9) x -= side;
      banks.push(at(x, CLOUD_Y - 1 + noise(k, 2, 51) * 2.4, z, { r: 4, rise: 3.4, n: 2, size: 8, speed: 0.022, drift: 6 }));
    }
    const spray = water.feet.map((f) => ({ ...f, r: 0.8, rise: 2.6, n: 7, size: 1.7, speed: 0.22, drift: 0.8 }));
    group.add(smokeField(banks, { low: 0xe4ecf6, high: 0xffffff, k: 0.5 }, time, 'budge-cloud-banks', light), smokeField(spray, { low: 0xd8f0fa, high: 0xffffff, k: 0.4 }, time, 'budge-spray', light));
    // The ranges beyond, standing out of the cloud on every side.
    const peaks = [buildFarPeak(1), buildFarPeak(2), buildFarPeak(3)];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + noise(k, 3, 50) * 0.4;
      const far = 84 + noise(k, 5, 51) * 26;
      yard.put(peaks[k % 3], W / 2 + Math.cos(a) * far, CLOUD_Y - 9 - noise(k, 6, 52) * 8, D / 2 + Math.sin(a) * far * 1.2, a * 3, 0.62 + noise(k, 7, 52) * 0.5);
    }
    yard.flush();
    const flock = [];
    for (let k = 0; k < 9; k++) flock.push(at(W / 2 + (noise(k, 1, 53) - 0.5) * 60, 31 + noise(k, 2, 53) * 18, 10 + noise(k, 3, 53) * 90, { r: 24 + noise(k, 4, 53) * 34, size: 0.9 + noise(k, 5, 53) * 0.8, turn: (k % 3 ? 1 : -1) * (0.1 + noise(k, 6, 53) * 0.08), phase: k * 2.4 }));
    group.add(wheelingDragons(flock, air, 'budge-wheeling-dragons'));
    // Leaves, down and the odd feather blown across the mountain by the wind.
    const blown = [];
    for (let k = 0; k < 26; k++) blown.push(at(noise(k, 1, 54) * W, 3 + (1 - k / 26) * 7, D - 6 - (k / 26) * (D - 14), { r: 9, rise: 2.2, n: 5, color: k % 3 ? 0x8aa850 : 0xd8dcc0, size: 0.09, speed: 0.12, sway: 3.4 }));
    group.add(haloField(halos, time, 'budge-halos'), moteField([...motes, ...blown], time, 'budge-motes'));
    made = { air, yard, sight: [{ g: horns, line: archLine(horns) }] };
    return made;
  };

  const walk = new Uint8Array(W * D);
  for (let i = 0; i < W * D; i++) if (open[i]) walk[i] = onNestRing(OX + (i % W) + 0.5, OZ + Math.floor(i / W) + 0.5) ? 0 : 1;

  let minimap = null;
  return {
    kind: 'budge',
    name: V.name,
    banner: V.banner,
    /** Under the open sky: the daylight stays on. */
    outdoor: true,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (minimap ||= paintNestMap(open, Uint8Array.from({ length: W * D }, (_, i) => depthAt(i % W, Math.floor(i / W)))));
    },
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'Oakhollow',
    areaBanner: ['The Monster Gate', 'Oakhollow'],
    hint: `The Budge Nest — the Giant Budge Dragon's lair. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Green Budge Dragons guard the mountain path. The Giant Budge Dragon waits in its nest on the summit.',
    /** What stands where: the Green Budge Dragons along the path, then the Giant Budge Dragon in its nest. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'budgedragon', x, z, delay: 30 })),
      { type: 'giantbudgedragon', x: V.nest.x, z: V.nest.z, delay: 90 },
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
      return walk[lz * W + lx] === 1;
    },
    /** The shared decor keeps off the middle of the way. */
    noDecor(x, z) {
      return wayDist(V.path, x - OX, z - OZ) < 1.6;
    },
    /** The cloud, the water, the flags and the dragons overhead, on World 1's clock and in its daylight. Called every frame while the nest is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible || !made) return;
      const { air } = made;
      air.time.value = worldSeconds() % 4096;
      if (game?.sky) {
        daylight(game.sky, air.light.value);
        air.sun.value.copy(game.sky.sun.position).sub(game.sky.sun.target.position).normalize();
        air.fog.value.copy(game.sky.fog.color);
      }
      for (const { g } of made.sight) g.visible = true;
      if (at && game?.camera) stepAside(made.sight, game.camera.position, at, 3.4);
      if (game) made.yard.thin(game);
    },
  };
}

/** Whether open ground lies within `n` cells to the north of a cell: then it is on the camera's side, and has to stay low. */
function southOf(cellOpen, x, z, n) {
  for (let k = 1; k <= n; k++) if (cellOpen(x, z - k)) return true;
  return false;
}

/**
 * How high the mountain stands at a cell `d` from open ground. A low rim: enough to stop a hunter, low enough for the
 * camera to see over. Past it the mountain either climbs in crags, where they stand behind the way and not before it,
 * or goes down in ledges to the cloud.
 */
function cliffHeight(cellOpen, x, z, d) {
  const base = budgeNestFloor(OX, OZ + Math.max(0, Math.min(D - 1, z)));
  const n = noise(x, z, 6);
  if (d <= 2) return base + 1.1 + d * 0.45 + n * 0.8 + vnoise(x * 0.4, z * 0.4, 36) * 0.8;
  const step = d + (vnoise(x * 0.22, z * 0.22, 38) - 0.5) * 3.4;
  const back = z < 5 && x > 6 && x < W - 6;
  const crag = back || (vnoise(x * 0.075, z * 0.075, 37) > 0.56 && !southOf(cellOpen, x, z, 15));
  if (crag && step < (back ? 15 : 7.6)) {
    const rise = back ? [2.8, 4.6, 6.8, 9.2, 11.4][Math.min(4, Math.floor(Math.max(0, step - 2) / 2.6))] : [2.6, 4.4, 6.4][Math.min(2, Math.floor(Math.max(0, step - 2) / 2.1))];
    return base + rise + (n > 0.88 ? 0.9 : 0) + vnoise(x * 0.3, z * 0.3, 39) * 0.7;
  }
  const low = crag ? step - (back ? 11.4 : 4.4) : step;
  const rough = n * 0.5 + vnoise(x * 0.35, z * 0.35, 40) * 0.6;
  if (low < 4) return base - 1.8 + rough;
  if (low < 6.4) return base - 5.2 + rough;
  if (low < 8.8) return Math.max(CLOUD_Y + 1.2, base - 9.5) + rough;
  if (low < 11) return CLOUD_Y - 1.2 + rough;
  return VOID_H;
}

const C = Object.fromEntries(Object.entries({
  pale: 0xa8a69c, grey: 0x84888a, blue: 0x6e7a86, warm: 0x9a8c78, moss: 0x6c8444, slab: 0xc8bca0, slabLo: 0xa29a86, soil: 0x7a5c3e, straw: 0xb89a5a, thatch: 0x8a6c3c,
}).map(([k, v]) => [k, lin(v)]));
const BEDS = [C.grey, C.pale, C.blue, C.grey, C.warm, C.pale];
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** The mountain as it is drawn, past the edges of the den's own map, painted. */
function plotLand({ cellOpen, open, summit, H, depthAt }) {
  const N = LW * LD;
  const flat = new Float32Array(N);
  const land = { H: new Float32Array(N), zone: new Uint8Array(N), top: new Uint8Array(N), tint: new Float32Array(N * 3), pathMask: new Float32Array(N), slope: flat, forest: flat };
  // Lit a little everywhere, so the paint is the stone's own colour and not a lamp's.
  const none = [0, 0, 0];
  for (let lz = 0; lz < LD; lz++) for (let lx = 0; lx < LW; lx++) {
    const x = lx - SIDE;
    const z = lz - NORTH;
    const j = lz * LW + lx;
    const on = x >= 0 && z >= 0 && x < W && z < D;
    const i = z * W + x;
    const n = noise(x, z, 67);
    const d = depthAt(x, z);
    const h = on ? H[i] : cliffHeight(cellOpen, x, z, d);
    land.H[j] = h;
    const patch = vnoise(x * 0.16, z * 0.16, 31) * 0.7 + vnoise(x * 0.5, z * 0.5, 32) * 0.3;
    const tint = (r, g, b) => land.tint.set([r, g, b], j * 3);
    if (!d) {
      const radius = Math.hypot(x + 0.5 - R.x, z + 0.5 - R.z);
      const way = wayDist(V.path, x + 0.5, z + 0.5);
      if (radius < R.r + 0.6) {
        // Trodden straw and earth inside the ring.
        paintStone(land, j, TILE.DIRT, mix3(mix3(C.soil, C.thatch, patch), C.straw, Math.max(0, n * 1.4 - 0.5)), none, 1);
      } else if (way < 2 + (patch - 0.5) * 1.6 && !(on && summit[i] && radius > R.r + 6 && patch > 0.55)) {
        land.top[j] = TILE.FLAGSTONE;
        land.pathMask[j] = 1;
        paintStone(land, j, TILE.FLAGSTONE, mix3(C.slabLo, C.slab, 0.2 + n * 0.8), none, 1);
      } else if (patch > 0.7) paintStone(land, j, TILE.MOSS_STONE, mix3(C.moss, C.grey, n * 0.7), none, 1);
      else {
        land.top[j] = TILE.GRASS;
        // Alpine turf: greener in the hollows, gone to hay on the brows.
        const hay = Math.max(0, vnoise(x * 0.09, z * 0.09, 48) - 0.42) * 1.5;
        tint(0.86 + hay * 0.62, 0.98 + hay * 0.14, 0.78 - hay * 0.1);
      }
      continue;
    }
    // Beds of grey and buff rock; turf on every ledge flat enough to hold it.
    const flatTop = d > 2 && n > 0.22 && h > CLOUD_Y - 1;
    if (flatTop || (d <= 2 && vnoise(x * 0.3, z * 0.3, 35) > 0.5)) {
      land.top[j] = TILE.GRASS;
      tint(0.8 + patch * 0.3, 0.9 + patch * 0.16, 0.74);
    } else {
      const bed = Math.floor(h / 1.7 + vnoise(x * 0.08, z * 0.08, 76) * 2.4);
      paintStone(land, j, bed % 2 ? TILE.STONE : TILE.COBBLE, mix3(BEDS[((bed % 6) + 6) % 6], BEDS[(((bed + 1) % 6) + 6) % 6], n * 0.6).map((c) => c * (0.86 + n * 0.2)), none, 1);
    }
  }
  land.at = (x, z) => (x < -SIDE || z < -NORTH || x >= W + SIDE || z >= D + SOUTH ? null : land.H[(z + NORTH) * LW + x + SIDE]);
  return land;
}

/** Springs that rise under the rim and go down the ledges into the cloud. Cuts their beds into `land`. */
function streams(land, cellOpen) {
  const pours = [];
  const pools = [];
  const feet = [];
  const wet = new Set();
  const cut = (x, z, h) => {
    land.H[(z + NORTH) * LW + x + SIDE] = h;
    land.top[(z + NORTH) * LW + x + SIDE] = TILE.MOSS_STONE;
    wet.add(`${x},${z}`);
  };
  /** Down from cell (x, z) in steps of (dx, dz), two cells wide. */
  const run = (x, z, dx, dz) => {
    const [sx, sz] = [dz ? 1 : 0, dx ? 1 : 0];
    let level = Math.min(land.at(x, z), land.at(x + sx, z + sz)) - 0.35;
    const yaw = Math.atan2(dx, dz);
    for (let k = 0; k < 40; k++) {
      const next = Math.min(land.at(x + dx, z + dz) ?? VOID_H, land.at(x + dx + sx, z + dz + sz) ?? VOID_H);
      for (const [a, b] of [[x, z], [x + sx, z + sz]]) {
        cut(a, b, level);
        pools.push({ x: OX + a, y: level + 0.12, z: OZ + b });
      }
      if (next < level - 0.8) {
        const foot = Math.max(next - 0.35, CLOUD_Y - 2);
        // The lip is the far edge of this cell; the middle of the two cells' width.
        const lip = { x: OX + x + (dx ? (dx > 0 ? 1 : 0) : 1), z: OZ + z + (dz ? (dz > 0 ? 1 : 0) : 1) };
        pours.push({ x: lip.x + dx * 0.05, y: foot, z: lip.z + dz * 0.05, yaw, w: 1.9, h: level + 0.14 - foot, out: Math.min(1.3, 0.3 + (level - foot) * 0.12) });
        feet.push({ x: lip.x + dx, y: Math.max(foot, CLOUD_Y), z: lip.z + dz });
        level = next - 0.35;
        if (foot <= CLOUD_Y - 1.9) return;
      }
      x += dx;
      z += dz;
      if (land.at(x + dx, z + dz) === null) return;
    }
  };
  for (const [row, side] of STREAMS) {
    const z = Math.floor(row);
    let x = side > 0 ? W - 1 : 0;
    while (x > 0 && x < W - 1 && !cellOpen(x, z)) x -= side;
    if (x <= 0 || x >= W - 1) for (x = side > 0 ? W - 2 : 1; x > 0 && x < W - 1 && !cellOpen(x, z) && !cellOpen(x, z + 1); x -= side);
    run(x + side * 2, z, side, 0);
  }
  // Two that come down the crag behind the nest, seen over the back of it.
  for (const x of [20, 43]) run(x, -9, 0, 1);
  return { pours, pools, feet, wet };
}

/** Over the ground: worn slabs with turf in their joints, straw trodden round the nest, moss and cracks down the cliffs. */
function buildSkin(land, depth, wide, time, light) {
  const geo = skinGeometry({
    open: wide, reach: depth, H: land.H, W: LW, D: LD, ox: OX - SIDE, oz: OZ - NORTH, deep: 13, baseOf: () => 0,
    heat: (x, z) => Math.max(0, Math.min(1, (R.r + 1 - Math.hypot(x - SIDE - R.x, z - NORTH - R.z)) / 2)),
    way: (x, z) => Math.max(0, Math.min(1, 1.6 - wayDist(V.path, x - SIDE, z - NORTH) / 1.9)),
  });
  return skinMesh(geo, `
    if (kind > 0.5 && kind < 1.5) {
      // Thin beds with a dark joint under each, long cracks across them, and moss that hangs where water has run.
      float y = p.y + vn(vec2(p.x * 0.14, 3.0)) * 2.0 + vn(vec2(p.x * 0.8, 8.0)) * 0.3;
      float bed = floor(y / 0.7); float up = fract(y / 0.7);
      dark = 0.24 * h21(vec2(bed, 5.0)) + 0.46 * step(up, 0.14 + 0.16 * h21(vec2(bed, 2.0)));
      dark = max(dark, 0.55 * smoothstep(0.045, 0.02, abs(vn(vec2(p.x * 0.55 + p.y * 0.1, p.y * 0.16 + 9.0)) - 0.5)));
      float hang = smoothstep(0.52, 0.66, vn(vec2(p.x * 0.42, p.y * 0.12 + 30.0)) * 0.7 + vn(p * 1.3) * 0.36);
      col += mix(vec3(0.035, 0.075, 0.012), vec3(0.11, 0.17, 0.035), vn(p * 2.3)) * hang * 0.8 * uLight;
      dark = max(dark, hang * 0.8);
    } else if (kind < 0.5) {
      float slab = step(0.34, way + (vn(p * 0.7) - 0.5) * 0.6) * step(heat, 0.2);
      vec2 a = plates(p * 0.82);
      float joint = step(a.x, 0.085);
      dark = slab * max(0.62 * joint, 0.26 * a.y * (0.6 + 0.4 * vn(p * 3.0)));
      // Turf in the joints, and worn hollows in the slabs.
      col += vec3(0.05, 0.1, 0.018) * slab * joint * step(0.4, vn(p * 1.7)) * uLight;
      dark = max(dark, slab * 0.3 * step(0.74, vn(p * 0.6 + 14.0)));
      // Out on the turf: shadow in the hollows.
      dark = max(dark, (1.0 - slab) * 0.2 * step(0.6, vn(p * 1.3)));
      // The floor of the nest: straw laid round and round, and four long gouges where the Giant turns.
      vec2 n = vW.xz - uNest; float r = length(n); float ang = atan(n.y, n.x);
      float straw = vn(vec2(r * 5.0 + vn(p * 0.8) * 3.0, ang * 7.0));
      float inside = smoothstep(0.2, 0.7, heat);
      dark = mix(dark, 0.26 * step(straw, 0.42), inside);
      col += vec3(0.2, 0.14, 0.05) * inside * step(0.72, straw) * uLight;
      for (int i = 0; i < 4; i++) { float f = float(i); float t = f * 1.571 + 0.6; vec2 o = vec2(dot(n, vec2(cos(t), sin(t))) - 5.4, dot(n, vec2(-sin(t), cos(t))));
        for (int j = -1; j <= 2; j++) dark = max(dark, 0.72 * inside * step(abs(o.y - float(j) * 0.5 - o.x * o.x * 0.06), 0.09 * (1.0 - abs(o.x) / 1.9)) * step(abs(o.x), 1.9)); }
    } else {
      float moss = step(0.56, vn(p * 0.9) * 0.7 + vn(p * 2.1) * 0.3);
      dark = 0.26 * moss + 0.2 * step(0.7, vn(p * 1.9 + 11.0));
    }
  `, { uTime: time, uLight: light, uNest: { value: new THREE.Vector2(V.ring.x, V.ring.z) } }, 'budge-skin', 96);
}

function paintNestMap(open, depth) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    let rgb = [214, 226, 240];
    if (open[i]) rgb = [118, 168, 92];
    else if (depth[i] <= 2) rgb = [108, 112, 120];
    else if (depth[i] <= 4) rgb = [150, 158, 170];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = '#7a5432';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(V.ring.x - OX, V.ring.z - OZ, V.ring.r, Math.PI / 2 + V.ring.gap, Math.PI / 2 + Math.PI * 2 - V.ring.gap);
  ctx.stroke();
  ctx.fillStyle = '#8be05a';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}
