import * as THREE from 'three';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { noise, vnoise, segDist } from '../data/denPlans.js';
import { BELLWARDEN_DEN as V } from '../data/bellwardenDen.js';
import { BELL } from '../data/bellwarden.js';
import {
  DEN_LAND, NOISE_GLSL, archAcross, haloField, lampField, lightShafts, lin, mistSheet, moodBlend, moteField, paintMap, paintStone, propYard,
  reachOf, seaSheet, shelvesAt, skinGeometry, skinMesh, spacing, wallSpots, wayAt, wayDist,
} from './denCraft.js';
import {
  EAST, LANCET, STORM_Y, buildAltar, buildAnchor, buildBellFrame, buildChandelier, buildEastWindow, buildFallenBell, buildJawArch, buildKeelArch,
  buildLancet, buildNetRack, buildOrgan, buildPew, buildPier, buildPortal, buildPots, buildProw, buildRubble, buildSaint, buildStormLamp, buildTomb,
  buildVotive, buildWreck,
} from './belfryProps.js';
import {
  buildAnemoneBed, buildBrainCoral, buildDripstone, buildGiantClam, buildKelp, buildSeaCrystal, buildSeaFan, buildSeaOutcrop, buildSeaStack, buildShellLitter,
  buildStaghorn, buildTubeSponge, buildWeedFall, buildWrack,
} from './seaProps.js';

export { buildWreck };

/**
 * The Sunken Belfry, built. The floor plan is in src/data/bellwardenDen.js, shared with the World 1 server; this is what
 * a hunter sees and walks on. Everything comes from fixed seeds and what moves runs on World 1's clock, so it is the same
 * on every screen. The follow camera looks north from above and behind, so the rock on its side of a floor is kept low
 * and the walls one looks at climb: in shelves along the tunnel, and in the church as masonry up to its broken vault.
 */
const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const LOW = FLOOR + 2.3;
const SHELF = 1.25;
/** The pools along the tunnel lie a hand under its floor. The church's water stands over the church's: a sill at its door holds it. */
const POOL = FLOOR - 0.12;
const SILL = V.water + 0.08;
const SEA = { green: BELL.glow, pale: BELL.glowHi, blue: 0x5ab0ff, pink: 0xff7aae, violet: 0xa070ff, amber: 0xffb860, day: 0xd8f4ff };

/** The tunnel, lit by storm lanterns and what grows in the pools, and the church, where the day comes in with the tide. */
const MOOD = { fog: 0x0f2428, bg: 0x070f12, near: 20, far: 78, sky: 0xc4dedc, ground: 0x4a5c56, hemi: 1.3, sun: 0xd8ecea, sunI: 0.72 };
const MOOD_NAVE = { fog: 0x1b3a40, bg: 0x0c1c20, near: 30, far: 104, sky: 0xcdeef0, ground: 0x446864, hemi: 1.32, sun: 0xe6f6ff, sunI: 1.15 };

const entryHall = (x, z) => x >= 39 && x < 52 && z >= 166 && z < D;
const hx = V.hall.x - OX;
const hz = V.hall.z - OZ;
/** The drowned church: a squared-off ellipse round the nave, its long axis running north to the sea-arch. */
const churchShape = (x, z) => (Math.abs(x - hx) / 31) ** 3.2 + (Math.abs(z - hz) / 34) ** 3.2;

/**
 * The belfry's floor plan: open ground (the tunnel, its grottos, the drowned church and the entry hall), the
 * church itself, and the shallow water (the church floor and the tide pools). The broken pillars of the nave
 * are closed. Pure, so tests can check it.
 */
export function planBellwardenDen() {
  const open = new Uint8Array(W * D);
  const church = new Uint8Array(W * D);
  const wet = new Uint8Array(W * D);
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
      let isOpen = dPath < V.halfWidth + n * 1.1;
      for (const [px, pz, pr] of V.hollows) if (Math.hypot(cx - px, cz - pz) < pr + n * 1.1) isOpen = true;
      if (entryHall(x, z)) isOpen = true;
      if (churchShape(cx, cz) < 1 + (n - 0.5) * 0.12) {
        isOpen = true;
        church[i] = 1;
        wet[i] = 1;
      }
      for (const [px, pz, pr] of V.pools) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.6) wet[i] = 1;
      for (const [px, pz, pr] of V.pillars) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) {
        church[i] = 0;
        wet[i] = 0;
      }
    }
  }
  return { open, church, wet };
}

/* ------------------------------------------------------------ what stands where, in local cells ------------------------------------------------------------ */

/** Coves off the tunnel, full of the sea: [x, z, radius]. */
const COVES = [
  [36, 157.4, 5.4], [62.6, 160, 7.6], [43.6, 141.6, 8.4], [73.4, 131, 6], [65.4, 117.4, 8], [21.6, 118.4, 7.4], [14.4, 101.6, 7], [44.2, 101.4, 7.4], [25.6, 83.4, 6], [57.6, 82.4, 7.4],
];
/** Bays in the walls of the church, for what is too large to stand in it: [x, z, radius]. */
const BAYS = [[9.6, 32.5, 7], [81, 32.5, 6.6], [21.4, 9.6, 5.4], [68.6, 9.6, 5.4]];
/** Windows in the side walls of the nave: how far up it, and the colour of the light through each. The saints stand between. */
const LIGHTS = [[20, 0x4a8cff, 1], [45, 0xffb63c, 2], [56, 0x30d8a0, 3]];
const SAINTS = [25.4, 39.6, 50.5];
/** Arches over the tunnel: the stretch of the path each stands across, how far along it, and what it is made of. */
const ARCHES = [[1, 0.3, 'keel'], [4, 0.36, 'jaw'], [5, 0.62, 'keel'], [7, 0.16, 'jaw']];
const LAMPS = [[41, 163, 0], [49, 163, 2.6], [59, 147, 2.9], [50.5, 127.6, 0.2], [35.6, 107, 2.6], [37.6, 88.4, 0.4], [40.6, 76.4, 0.2], [48.6, 76.2, 2.8]];
/** Boats in the coves: [x, z, yaw, scale]. The ones aground on the way are in V.wrecks. */
const HULLS = [[42.4, 140.8, 0.3, 1.15], [66.6, 116.4, -0.5, 1.1], [13.2, 101, 0.9, 1], [58.8, 81.6, -0.3, 1.05]];
const CLAMS = [[37.4, 156, 0.6, 1], [59.4, 162.6, -0.8, 1.1], [71, 133.6, -1, 1.1], [23.6, 115, 0.5, 1.15], [45, 104.6, -0.4, 1.1], [27.6, 86, 0.6, 1]];
const FRAMES = [[60.4, 156.8, -0.7, 1.1], [24.4, 120.6, 0.7, 1.15], [44.8, 98.6, -0.5, 1.15]];
const TOMBS = [[21.8, 9.4, 0.7, 1.1], [68.2, 9.4, -0.7, 1.1]];
/** Pieces that stand on the church's floor, out at its edges: [x, z, yaw, scale, how wide it blocks]. */
const HEAPS = [[27.6, 65.4, 0.4, 1, 1.7], [64.6, 65, 2, 1.1, 1.8], [17.6, 27.2, 1.1, 0.8, 1.3], [72.6, 40.4, 0.2, 0.8, 1.3]];
const FALLEN_BELL = { x: 59.4, z: 13.4, yaw: 2.5, scale: 1.05 };
const CHANDELIER = { x: 30.6, z: 14.8, yaw: 0.5, scale: 1.05 };

/**
 * The Sunken Belfry. A map of its own, far from the overworld: a sea cave under Greywatch Strand, its way laid with ship's
 * boards between black pools where the wrecks have drifted, winds north under keels and whalebone past Shellscuttlers, to
 * the door of a church that drowned long ago. Bellwarden waits in the nave, in the light of the great east window.
 */
export function buildBellwardenDen(world) {
  const { open, church, wet } = planBellwardenDen();
  const cave = Uint8Array.from(open);
  /** 0 none, 1 a cove of the tunnel, 2 a bay of the church. */
  const bay = new Uint8Array(W * D);
  for (let z = 2; z < D - 3; z++) for (let x = 3; x < W - 3; x++) {
    const i = z * W + x;
    if (open[i]) continue;
    const at = (list) => list.some(([cx, cz, r]) => Math.hypot(x + 0.5 - cx, z + 0.5 - cz) < r - vnoise(x * 0.3, z * 0.3, 101) * 1.6);
    if (at(BAYS) || (Math.abs(x + 0.5 - hx) < 8 && z < 12)) bay[i] = 2;
    else if (z > 73 && at(COVES)) bay[i] = 1;
    for (const [px, pz, pr] of V.pillars) if (Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr + 0.4) bay[i] = 2;
    if (bay[i]) cave[i] = 1;
  }
  const cellOpen = (x, z) => x >= 0 && z >= 0 && x < W && z < D && open[z * W + x] === 1;
  const inside = (x, z) => x >= 0 && z >= 0 && x < W && z < D && cave[z * W + x] === 1;
  const flooded = (i) => church[i] === 1 || bay[i] === 2;
  const offWall = reachOf(cave.map((c) => 1 - c), W, D, 12);
  const offFloor = reachOf(open, W, D, 12);
  /** The sill across the church's door, two cells deep. */
  const sill = (x, z) => church[z * W + x] === 1 && z > 66 && [[0, 1], [0, 2], [1, 0], [-1, 0]].some(([dx, dz]) => cellOpen(x + dx, z + dz) && !church[(z + dz) * W + x + dx]);
  // Where the nave's walls are to be found, at each window's and each saint's height up it.
  const wallAt = (z, s) => {
    let x = Math.floor(hx + s * 24);
    while (x > 2 && x < W - 3 && cellOpen(x, z)) x += s;
    return x + 0.5 - s * 0.5;
  };
  const windows = LIGHTS.flatMap(([z, color, seed]) => [-1, 1].map((s) => ({ x: wallAt(z, s), z: z + 0.5, s, color, seed: seed + (s > 0 ? 3 : 0) })));
  const saints = SAINTS.flatMap((z, k) => [-1, 1].map((s) => ({ x: wallAt(Math.floor(z), s), z, s, k: k * 2 + (s > 0 ? 1 : 0) })));
  const H = new Float32Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    const n = noise(x, z, 92);
    const beyond = churchShape(x + 0.5, z + 0.5);
    if (open[i]) H[i] = church[i] ? (sill(x, z) ? SILL : FLOOR + n * 0.02) : wet[i] ? POOL - 0.34 + n * 0.06 : FLOOR + n * 0.05;
    else if (bay[i] === 2) H[i] = z < 6 ? FLOOR - 0.7 : FLOOR + n * 0.02;
    else if (bay[i]) H[i] = Math.max(0.35, POOL - 0.3 - Math.min(offWall[i], offFloor[i]) * 0.34) + n * 0.16;
    else {
      let up = shelvesAt(inside, x, z, { seed: 96, climb: beyond < 2 && z < hz + 26 ? 1.6 : 1.15 });
      // The church's walls go up sheer, to where the vault sprang from them.
      if (beyond < 1.7 && z < hz + 24) up = Math.max(up, 6 + Math.min(4, (beyond - 1) * 8) + vnoise(x * 0.16, z * 0.16, 98) * 3);
      H[i] = LOW + SHELF * Math.round(up);
    }
  }
  const group = new THREE.Group();
  group.name = 'bellwarden-den';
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
  /** A lamp: seen as a light when it is one of the nearest, and always laid into the stone and the water round it. */
  const lamp = (lx, y, lz, color, r = 7, k = 1, seen = true) => {
    if (seen) lights.push({ x: OX + lx, y, z: OZ + lz, color });
    lamps.push({ x: lx, z: lz, r, k, color });
  };
  const posts = LAMPS.map(([x, z, yaw], k) => {
    world.circle(OX + x, OZ + z, 0.32);
    lamp(x, FLOOR + STORM_Y, z, SEA.amber, 8.4, 1.3);
    return { x, z, yaw, k };
  });
  const arches = ARCHES.map(([seg, t, made], k) => {
    const a = { ...archAcross(cellOpen, V.path[seg], V.path[seg + 1], t, 4.6, 6.2), made, k };
    for (const s of [-1, 1]) world.circle(OX + a.x + a.nx * s * (a.half + 0.3), OZ + a.z + a.nz * s * (a.half + 0.3), 0.7);
    lamp(a.x, FLOOR + 4, a.z, made === 'keel' ? SEA.amber : SEA.green, 9, 1.1);
    return a;
  });
  const door = archAcross(cellOpen, V.path[8], V.path[9], 0.5, 5.2, 6.4);
  lamp(door.x, FLOOR + 5, door.z, SEA.pale, 9, 0.8);
  V.pillars.forEach(([x, z, r]) => {
    lamp(x, FLOOR + 1.4, z + r + 1, SEA.green, 5.4, 0.55, false);
  });
  V.pews.forEach(([lx, lz, yaw]) => {
    for (let s = -2; s <= 2; s++) world.circle(OX + lx + 0.5 + Math.cos(yaw) * s * 1.1, OZ + lz + 0.5 - Math.sin(yaw) * s * 1.1, 0.6);
  });
  V.wrecks.forEach(([lx, lz, yaw, s]) => {
    for (let d = -2; d <= 2; d++) world.circle(OX + lx + 0.5 + Math.cos(yaw) * d * 1.3 * s, OZ + lz + 0.5 - Math.sin(yaw) * d * 1.3 * s, 1.1 * s);
    lamp(lx, FLOOR + 1.4, lz + 2, SEA.green, 5, 0.5, false);
  });
  for (let dx = -4; dx <= 4; dx += 2) world.circle(V.arch.x + dx, V.arch.z + 10, 1.6);
  for (const [x, z, , , r] of HEAPS) world.circle(OX + x, OZ + z, r);
  for (const d of [-1.6, 0, 1.6]) world.circle(OX + FALLEN_BELL.x + Math.cos(FALLEN_BELL.yaw) * d, OZ + FALLEN_BELL.z - Math.sin(FALLEN_BELL.yaw) * d, 1.6);
  world.circle(OX + CHANDELIER.x, OZ + CHANDELIER.z, 2.3);
  // The prow stands out of its bay over the floor of the nave.
  for (const [x, z, r] of [[76.6, 32.5, 3.2], [74.4, 32.5, 1.5]]) world.circle(OX + x, OZ + z, r);
  for (const w of windows) {
    lamp(w.x - w.s * 5, FLOOR + 4, w.z, w.color, 9, 1.5);
    lamp(w.x - w.s * 11, FLOOR + 2, w.z + 1, w.color, 7, 0.8, false);
  }
  for (const s of saints) lamp(s.x - s.s * 1.6, FLOOR + 2, s.z, SEA.green, 4, 0.8, false);
  lamp(hx, FLOOR + 8, 9, SEA.day, 20, 1.1);
  lamp(hx, FLOOR + 6, 26, SEA.day, 14, 0.8);
  lamp(hx, FLOOR + 6, hz + 4, SEA.pale, 17, 0.6);
  lamp(V.arch.x - OX, FLOOR + 5, V.arch.z - OZ + 13, SEA.green, 8, 1);
  lamp(12.6, FLOOR + 3, 32.5, SEA.amber, 9, 1.2);
  lamp(72.6, FLOOR + 5, 32.5, SEA.pale, 9, 1.1);
  for (const [x, z] of TOMBS) lamp(x, FLOOR + 2, z + 2, SEA.green, 6, 1);
  lamp(CHANDELIER.x, FLOOR + 2, CHANDELIER.z, SEA.green, 6, 0.9);
  lamp(FALLEN_BELL.x, FLOOR + 2, FALLEN_BELL.z + 2, SEA.amber, 5, 0.6, false);
  for (const [x, z] of FRAMES) lamp(x, POOL + 1.4, z + 1, SEA.amber, 6, 1.1);
  for (const [x, z] of CLAMS) lamp(x, POOL + 1.2, z, SEA.blue, 5, 0.75, false);
  for (const [x, z] of HULLS) lamp(x, POOL + 1.6, z + 2.4, SEA.green, 6, 0.6, false);

  // Candles set afloat for the drowned: out at the sides of the nave, and a few before the altar.
  const votives = [];
  const spread = spacing();
  for (const [x, z] of V.pillars) spread(x, z, 0);
  for (let z = 9; z < 71; z++) for (let x = 14; x < 76; x++) {
    const i = z * W + x;
    if (!church[i] || sill(x, z) || Math.hypot(x + 0.5 - (V.ring.x - OX), z + 0.5 - (V.ring.z - OZ)) < V.ring.r + 1) continue;
    if (noise(x, z, 157) < 0.11 && Math.abs(x - hx) > 6 && offWall[i] > 1 && spread(x, z, 3)) votives.push({ x: x + 0.5, z: z + 0.5, n: noise(x, z, 158) });
  }
  votives.forEach((v, k) => lamp(v.x, V.water + 0.6, v.z, SEA.green, 3.2, 0.45, k % 5 === 0));

  // What has grown in the coves and along the edges of the pools. Set out by fixed noise.
  const grown = [];
  const room = spacing();
  for (const [x, z] of [...CLAMS, ...FRAMES]) room(x, z, 0);
  for (const [x, z, yaw] of HULLS) for (let d = -3; d <= 3; d += 1.5) room(x + Math.cos(yaw) * d, z - Math.sin(yaw) * d, 0);
  for (let z = 72; z < D - 12; z++) for (let x = 4; x < W - 4; x++) {
    const i = z * W + x;
    if (bay[i] !== 1 || offFloor[i] < 2) continue;
    const n = noise(x, z, 151);
    const v = noise(x, z, 152);
    const u = noise(x, z, 153);
    if (n < 0.44) continue;
    const px = x + 0.2 + u * 0.6;
    const pz = z + 0.2 + v * 0.6;
    if (!room(px, pz, 2.1)) continue;
    grown.push({ x: px, z: pz, kind: Math.floor(v * 7.99), k: Math.floor(u * 40), n: u, y: Math.max(H[i], POOL - 0.8) });
  }
  grown.forEach((g, k) => {
    if (g.kind < 4 && k % 2 === 0) lamp(g.x, POOL + 1, g.z, [SEA.green, SEA.pink, SEA.amber, SEA.violet][g.k % 4], 4.4, 0.5, k % 8 === 0);
    if (g.kind === 6) lamp(g.x, POOL + 1.4, g.z, SEA.green, 6, 0.6);
  });

  // The fishermen's things, on the sand against the wall and clear of the way.
  const gear = [];
  const by = spacing();
  for (const p of posts) by(p.x, p.z, 0);
  for (const a of arches) for (const s of [-1, 1]) by(a.x + a.nx * s * a.half, a.z + a.nz * s * a.half, 0);
  for (const [lx, lz] of V.wrecks) by(lx, lz, 0);
  for (const [gx, gz] of V.guards) by(gx - OX, gz - OZ, 0);
  for (let z = 78; z < 164; z++) for (let x = 4; x < W - 4; x++) {
    const i = z * W + x;
    if (!open[i] || wet[i] || offWall[i] !== 1 || wayDist(V.path, x + 0.5, z + 0.5) < 4.4 || noise(x, z, 159) > 0.3) continue;
    if (!by(x + 0.5, z + 0.5, 4.4)) continue;
    gear.push({ x: x + 0.5, z: z + 0.5, k: gear.length, yaw: noise(x, z, 160) * 6.2 });
    world.circle(OX + x + 0.5, OZ + z + 0.5, 0.95);
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'bellwarden-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lamp(gateX - OX, FLOOR + 2.5, gateZ - OZ - 4, 0x9ff0e0, 8, 0.7);

  let made = null;
  /** The land, the water, the props and the light in them, built the first time a hunter goes in. */
  const build = () => {
    if (made) return made;
    const time = { value: 0 };
    const litAt = lampField(lamps, W, D);
    group.add(buildLand(world, { open, church, wet, bay, cave, H, litAt, sill }));
    group.add(buildSkin({ cave, H, time }));
    const glowAt = (x, z) => litAt(x - OX, z - OZ);
    const nave = [];
    const pools = [];
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (flooded(i) && H[i] < V.water) nave.push({ x: OX + x, y: V.water, z: OZ + z, deep: 0.02 });
      else if (bay[i] === 1 || (wet[i] && !church[i])) pools.push({ x: OX + x, y: POOL, z: OZ + z, deep: Math.min(1, (POOL - H[i] - 0.2) / 1.3) });
    }
    group.add(seaSheet(nave, { shallow: 0x2a7470, deep: 0x0d3038, crest: 0x86e0d2 }, glowAt, time, 'bellwarden-water', { drips: true, foam: 0.6 }));
    group.add(seaSheet(pools, { shallow: 0x1c6a6c, deep: 0x04191f, crest: 0x6ad8cc }, glowAt, time, 'bellwarden-pools', { drips: true, foam: 0.5 }));

    const yard = propYard(world, group, { ox: OX, oz: OZ, name: 'bellwarden' });
    const pick = (list, v) => list[Math.floor(v * list.length) % list.length];

    /* the church */
    // Each pier keeps the stumps of the ribs that sprang from it: toward the nave, along the arcade, and to the wall behind.
    const piers = [
      buildPier(1, 62, [[0, 5.6], [1.571, 4.4], [3.142, 2.6], [4.712, 1.6]]), buildPier(2, 46, [], true), buildPier(3, 62, [[0, 3.4], [1.571, 2.2], [3.142, 3.6], [4.712, 5]]),
      buildPier(4, 34, [], true), buildPier(5, 62, [[0, 6.2], [1.571, 1.6], [3.142, 2], [4.712, 3.4]]),
    ];
    const which = [0, 2, 1, 4, 3, 1];
    V.pillars.forEach(([lx, lz, pr], k) => yard.one('bellwarden-pillar', piers[which[k]], lx, FLOOR - 0.15, lz, lx > hx ? Math.PI : 0, pr / 1.8));
    const pews = [buildPew(1), buildPew(2), buildPew(3)];
    V.pews.forEach(([lx, lz, yaw], k) => yard.put(pews[k % 3], lx + 0.5, FLOOR - 0.2, lz + 0.5, yaw + Math.PI, 1.05, 0, k % 2 ? 0.05 : -0.06));
    const lancets = new Map();
    for (const w of windows) {
      if (!lancets.has(w.seed)) lancets.set(w.seed, buildLancet(w.seed));
      yard.put(lancets.get(w.seed), w.x + w.s * 0.1, FLOOR + 0.9, w.z, -w.s * Math.PI / 2, 1);
    }
    const holy = [1, 2, 3, 4].map((s) => buildSaint(s));
    for (const s of saints) yard.put(holy[s.k % 4], s.x - s.s * 0.05, FLOOR - 0.1, s.z, -s.s * Math.PI / 2, 1);
    yard.one('bellwarden-east-window', buildEastWindow(1), V.arch.x - OX, FLOOR - 0.6, V.arch.z - OZ, 0, 1);
    yard.one('bellwarden-altar', buildAltar(1), V.arch.x - OX, FLOOR - 0.1, V.arch.z - OZ + 10, 0, 1);
    yard.one('bellwarden-organ', buildOrgan(1), 8.6, FLOOR - 0.1, 32.5, Math.PI / 2, 1.05);
    const prow = yard.one('bellwarden-prow', buildProw(1), 84.4, FLOOR - 0.4, 32.5, -Math.PI / 2, 1);
    prow.rotation.order = 'YXZ';
    prow.rotation.z = 0.1;
    prow.rotation.x = -0.05;
    const tombs = [buildTomb(1), buildTomb(2)];
    TOMBS.forEach(([x, z, yaw, s], k) => yard.put(tombs[k], x, FLOOR - 0.05, z, yaw, s));
    const rubble = [buildRubble(1), buildRubble(2), buildRubble(3)];
    HEAPS.forEach(([x, z, yaw, s], k) => yard.put(rubble[k % 3], x, FLOOR - 0.1, z, yaw, s));
    yard.one('bellwarden-fallen-bell', buildFallenBell(1), FALLEN_BELL.x, FLOOR - 0.1, FALLEN_BELL.z, FALLEN_BELL.yaw, FALLEN_BELL.scale);
    const crown = yard.one('bellwarden-chandelier', buildChandelier(1), CHANDELIER.x, FLOOR + 0.1, CHANDELIER.z, CHANDELIER.yaw, CHANDELIER.scale);
    crown.rotation.order = 'YXZ';
    crown.rotation.x = 0.16;
    const candle = [buildVotive(1), buildVotive(2), buildVotive(3)];
    for (const v of votives) yard.put(pick(candle, v.n), v.x, V.water - 0.04, v.z, v.n * 40, 1);

    /* the tunnel */
    const lampPost = [buildStormLamp(1), buildStormLamp(2)];
    for (const p of posts) yard.put(lampPost[p.k % 2], p.x, FLOOR - 0.05, p.z, p.yaw, 1);
    const hulls = [buildWreck(1), buildWreck(2), buildWreck(3)];
    V.wrecks.forEach(([lx, lz, yaw, s], k) => yard.one('bellwarden-wreck', hulls[k % 3], lx + 0.5, FLOOR - 0.12, lz + 0.5, yaw, s * 0.86));
    HULLS.forEach(([x, z, yaw, s], k) => yard.put(hulls[(k + 1) % 3], x, POOL - 0.36, z, yaw, s, 0, k % 2 ? 0.09 : -0.1));
    const clams = [buildGiantClam(1), buildGiantClam(2)];
    CLAMS.forEach(([x, z, yaw, s], k) => yard.put(clams[k % 2], x, POOL - 0.4, z, yaw, s));
    const frames = [buildBellFrame(1), buildBellFrame(2)];
    FRAMES.forEach(([x, z, yaw, s], k) => yard.put(frames[k % 2], x, POOL - 0.35, z, yaw, s));
    const things = [buildPots(1), buildAnchor(1), buildPots(3), buildPots(2)];
    for (const g of gear) yard.put(things[g.k % 4], g.x, FLOOR - 0.04, g.z, g.yaw, 0.85);

    const staghorn = [buildStaghorn(1, 0), buildStaghorn(2, 1), buildStaghorn(4, 3)];
    const fans = [buildSeaFan(1, 1), buildSeaFan(3, 3), buildSeaFan(4, 2)];
    const sponges = [buildTubeSponge(1, 3), buildTubeSponge(3, 1)];
    const beds = [buildAnemoneBed(1, 0), buildAnemoneBed(2, 1), buildAnemoneBed(3, 3)];
    const brains = [buildBrainCoral(1), buildBrainCoral(3, 1)];
    const drips = [buildDripstone(1), buildDripstone(2)];
    const crystals = [buildSeaCrystal(1), buildSeaCrystal(2, { n: 7, tall: 21 })];
    const stacks = [buildSeaStack(1), buildSeaStack(2, 31), buildSeaStack(3, 21)];
    const kelps = [buildKelp(1), buildKelp(2, 46), buildKelp(3, 58)];
    const swaying = [];
    const sway = (k, x, y, z, yaw, s) => {
      const g = yard.one('bellwarden-kelp', kelps[k % 3], x, y, z, yaw, s);
      g.userData.phase = yaw;
      swaying.push(g);
    };
    for (const g of grown) {
      const yaw = g.n * 41;
      const list = [staghorn, fans, sponges, beds, brains, drips, crystals, stacks][g.kind];
      if (g.kind === 5 && g.k % 2) sway(g.k, g.x, g.y - 0.1, g.z, yaw, 0.85 + g.n * 0.3);
      else yard.put(list[g.k % list.length], g.x, g.y - 0.08, g.z, g.kind === 1 ? (g.n - 0.5) * 1.6 : yaw, 0.8 + g.n * 0.55);
    }
    // Weed stands along the walls of the nave too, between the windows and the saints.
    for (const [z, k] of [[16, 1], [30, 2], [36, 3], [42, 4], [48, 5], [60, 6]]) for (const s of [-1, 1]) {
      if (s > 0 && z > 26 && z < 40) continue;
      sway(k + s, wallAt(z, s) - s * 0.7, FLOOR - 0.1, z + 0.5, k * 1.3 + s, 0.8 + (k % 3) * 0.12);
    }

    // The walls of the tunnel: shoulders of wet rock, weed trailing from the ledges, nets hung to dry that never have.
    const outcrops = [1, 2, 3, 4, 5].map((s) => buildSeaOutcrop(s, s === 3));
    const weeds = [1, 2, 3].map((s) => buildWeedFall(s));
    const nets = [buildNetRack(1), buildNetRack(2)];
    const wallRoom = spacing();
    for (const a of [...arches, { ...door, half: door.half + 2 }]) for (const s of [-1, 1]) wallRoom(a.x + a.nx * s * (a.half + 1), a.z + a.nz * s * (a.half + 1), 0);
    for (const s of wallSpots(inside, W, D, 95)) {
      const x = s.x + 0.5;
      const z = s.z + 0.5;
      const h = H[s.z * W + s.x];
      const v = (s.n * 997) % 1;
      const nave2 = churchShape(x, z) < 1.7 && z < hz + 26;
      if (nave2) {
        if (h > FLOOR + 6 && s.n > 0.9 && wallRoom(x, z, 3.4)) yard.put(pick(weeds, v), x + s.nx * 0.56, h + 0.06, z + s.nz * 0.56, s.yaw, 1.1 + v * 0.5);
        continue;
      }
      if (s.nz < 0) continue;
      const base = sample(OX + x + s.nx, OZ + z + s.nz);
      const dry = cellOpen(Math.floor(x + s.nx), Math.floor(z + s.nz));
      if (s.n < 0.26 && wallRoom(x, z, 3)) yard.put(pick(outcrops, v), x + s.nx * 0.2, Math.max(base, POOL - 0.6) - 0.3, z + s.nz * 0.2, s.yaw + (v - 0.5) * 0.5, 0.85 + ((s.n * 53) % 1) * 0.6);
      else if (dry && s.n > 0.9 && h > FLOOR + 3 && wallRoom(x, z, 4.4)) yard.put(pick(nets, v), x + s.nx * 0.56, base - 0.05, z + s.nz * 0.56, s.yaw, 0.95);
      else if (h > FLOOR + 3 && s.n > 0.7 && wallRoom(x, z, 2.2)) yard.put(pick(weeds, v), x + s.nx * 0.56, h + 0.06, z + s.nz * 0.56, s.yaw, 0.9 + v * 0.5);
    }
    // What the tide has left on the sand.
    const litter = [1, 2, 3, 4].map((s) => buildShellLitter(s));
    const wrack = [1, 2].map((s) => buildWrack(s));
    for (let z = 76; z < 168; z++) for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 156);
      if (!open[i] || wet[i] || n > 0.075 || wayDist(V.path, x + 0.5, z + 0.5) < 2.2) continue;
      if (n < 0.045) yard.put(litter[Math.floor(n * 900) % 4], x + 0.5, FLOOR + 0.04, z + 0.5, n * 160, 1);
      else yard.put(wrack[Math.floor(n * 900) % 2], x + 0.5, FLOOR - 0.01, z + 0.5, n * 160, 0.85);
    }
    yard.flush();
    const archSight = arches.map((a) => {
      const g = yard.one(`bellwarden-${a.made}-arch`, (a.made === 'keel' ? buildKeelArch : buildJawArch)(a.half, a.k + 1), a.x, FLOOR - 0.15, a.z, a.along);
      return { g, line: archLine(g) };
    });
    const portal = yard.one('bellwarden-portal', buildPortal(door.half, 1), door.x, FLOOR - 0.15, door.z, door.along);
    archSight.push({ g: portal, line: archLine(portal) });

    /* what moves: the open sea past the window, the light through the glass, candle flames, drips, spray and mist */
    group.add(openSea(time));
    const at = (lx, y, lz, more) => ({ x: OX + lx, y, z: OZ + lz, ...more });
    const flame = (lx, y, lz, r = 1.5, k = 0.3) => at(lx, y, lz, { r, color: SEA.green, k, flicker: 0.24 });
    group.add(haloField([
      ...posts.map((p) => at(p.x + Math.cos(p.yaw) * 0.36, FLOOR + STORM_Y - 0.05, p.z - Math.sin(p.yaw) * 0.36, { r: 2.4, color: SEA.amber, k: 0.36, flicker: 0.24 })),
      ...arches.map((a) => at(a.x, FLOOR + 4.1, a.z, { r: 2.8, color: a.made === 'keel' ? SEA.amber : SEA.green, k: 0.34, flicker: 0.24 })),
      ...votives.map((v) => flame(v.x, V.water + 0.42, v.z, 1.1, 0.26)),
      ...FRAMES.map(([x, z]) => at(x, POOL + 0.8, z + 0.4, { r: 2.2, color: SEA.amber, k: 0.3, flicker: 0.24 })),
      ...CLAMS.map(([lx, lz, , s]) => at(lx, POOL + 0.7 * s, lz, { r: 2 * s, color: SEA.blue, k: 0.26 })),
      ...grown.filter((g) => g.kind < 4 || g.kind === 6).map((g) => at(g.x, POOL + 0.7, g.z, { r: 1.8, color: [SEA.green, SEA.pink, SEA.amber, SEA.violet][g.k % 4], k: 0.09 })),
      ...windows.map((w) => at(w.x - w.s * 1.6, FLOOR + 1 + LANCET.y, w.z, { r: 5, color: w.color, k: 0.13 })),
      at(hx, FLOOR + 2.4, 8, { r: 12, color: 0x7fc4e0, k: 0.07 }),
      ...[-2.4, 2.4].map((d) => flame(V.arch.x - OX + d, FLOOR + 3.9, V.arch.z - OZ + 10.4, 1.7, 0.16)),
      flame(72, FLOOR + 7.2, 32.5, 2.6, 0.34),
      flame(CHANDELIER.x, FLOOR + 1.6, CHANDELIER.z, 3.4, 0.22),
    ], time, 'bellwarden-halos'));
    group.add(lightShafts([V.arch.x, FLOOR + EAST.y + 5, V.arch.z - 2], [V.arch.x, V.water, V.hall.z - 4], [[3.4, 7.4, 0], [1.7, 3.6, -4.6], [1.5, 3.2, 4.8]], SEA.day, 0.085, time, 'bellwarden-light-shaft'));
    for (const w of windows) group.add(lightShafts([OX + w.x + w.s * 1.5, FLOOR + LANCET.y + 5, OZ + w.z], [OX + w.x - w.s * 12, V.water, OZ + w.z], [[1.5, 2.7, 0]], w.color, 0.2, time, 'bellwarden-window-shaft'));
    const mist = mistSheet({ x: OX + 3, y: V.water + 0.3, z: OZ + 3, w: W - 6, d: D - 6 }, { from: 0x36605f, to: 0xa6d8d0, k: 0.15 }, time, 'bellwarden-mist');
    group.add(mist);
    group.add(moteField([
      // Drips from the roof, all down the cave and in the nave.
      ...V.path.slice(1).map(([x, z]) => at(x, FLOOR + 9, z, { r: 9, rise: -8.8, n: 26, color: 0xc8f0ff, size: 0.055, speed: 0.55, sway: 0 })),
      at(hx, FLOOR + 14, hz, { r: 28, rise: -13.6, n: 130, color: 0xc8f0ff, size: 0.06, speed: 0.45, sway: 0 }),
      // Sparks of the sea's own light over the pools, dust in the light of the windows.
      ...COVES.map(([x, z, r]) => at(x, POOL + 0.2, z, { r: r * 0.8, rise: 2, n: 16, color: SEA.green, size: 0.085, speed: 0.12, sway: 0.6 })),
      ...windows.map((w) => at(w.x - w.s * 5, FLOOR + 1, w.z, { r: 3, rise: 5, n: 22, color: w.color, size: 0.075, speed: 0.07, sway: 0.7 })),
      at(hx, FLOOR + 1, 20, { r: 9, rise: 8, n: 90, color: SEA.day, size: 0.07, speed: 0.06, sway: 0.8 }),
      // Spray where the sea comes in at the window.
      ...[-4.4, 0, 4.4].map((d) => at(hx + d, FLOOR - 0.2, 5.6, { r: 1.8, rise: 2.4, n: 34, color: 0xe8fbff, size: 0.1, speed: 0.55, sway: 0.6 })),
    ], time, 'bellwarden-motes'));
    made = { time, archSight, swaying, yard };
    return made;
  };

  let minimap = null;
  return {
    kind: 'bellwarden',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (minimap ||= paintBelfryMap(open, church, wet));
    },
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'Greywatch Strand',
    areaBanner: ['The Monster Gate', 'Greywatch Strand'],
    hint: `The Sunken Belfry — the lair of Bellwarden, the Drowned Belfry. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Shellscuttlers scuttle in the tide pools along the tunnel. Bellwarden waits in the drowned church at its end. When the bell rings, get clear.',
    /** What stands where: the Shellscuttlers along the tunnel, then Bellwarden in the nave. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'shellscuttler', x, z, delay: 30 })),
      { type: 'bellwarden', x: V.nest.x, z: V.nest.z, delay: 120 },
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
    /** True over the shallow water (for splashes). */
    wet(x, z) {
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      return lx >= 0 && lz >= 0 && lx < W && lz < D && wet[lz * W + lx] === 1;
    },
    /** The sea, the light through the glass, the candles, the drips and the weed, on World 1's clock. Called every frame while the belfry is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible || !made) return;
      const t = worldSeconds() % 4096;
      made.time.value = t;
      if (game?.sky) game.sky.denMood = at ? moodBlend(MOOD, MOOD_NAVE, (40 - Math.hypot(at.x - V.hall.x, at.z - V.hall.z)) / 10) : MOOD;
      // An arch that stands between the camera and the hunter steps aside.
      for (const { g } of made.archSight) g.visible = true;
      if (at && game?.camera) stepAside(made.archSight, game.camera.position, at, 3.6);
      if (game) made.yard.thin(game);
      for (const k of made.swaying) {
        const p = k.userData.phase;
        k.rotation.z = Math.sin(t * 0.8 + p) * 0.08;
        k.rotation.x = Math.cos(t * 0.6 + p * 1.3) * 0.06;
      }
    },
  };
}

/** The open sea past the great window: cloud over a low sun, sea-stacks standing off, and swell after swell coming in. */
function openSea(time) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        vec2 m = vec2((vUv.x - 0.5) * 17.0, vUv.y * 15.0);
        float horizon = 3.1;
        float sun = length(m - vec2(-2.4, 5.2));
        vec3 sky = mix(vec3(0.62, 0.78, 0.8), vec3(0.13, 0.32, 0.46), smoothstep(horizon, 15.0, m.y));
        float cloud = vn(vec2(m.x * 0.34 + uTime * 0.03, m.y * 1.1)) * 0.56 + vn(vec2(m.x * 0.9 + uTime * 0.05, m.y * 2.4)) * 0.3 + vn(vec2(m.x * 2.4 + uTime * 0.07, m.y * 5.6)) * 0.14;
        sky = mix(sky, vec3(0.86, 0.86, 0.78), smoothstep(0.5, 0.74, cloud) * 0.7);
        sky += vec3(0.7, 0.5, 0.26) * smoothstep(5.4, 0.0, sun) * 0.7 + vec3(0.9, 0.8, 0.5) * smoothstep(0.86, 0.78, sun);
        // Stacks of rock standing off the shore, broader at the foot, lit on the side of the sun.
        vec2 rock = vec2(m.x - 4.2, m.x + 6.0);
        vec2 crown = vec2(6.4 + vn(vec2(m.x * 3.0, 1.0)) * 1.6, 4.9 + vn(vec2(m.x * 4.0, 2.0)) * 1.2);
        vec2 wide = vec2(0.86, 0.56) + (crown - m.y) * 0.07 + (vn(vec2(m.y * 2.6, m.x * 0.6)) - 0.5) * 0.3;
        vec2 stack = smoothstep(wide + 0.04, wide - 0.04, abs(rock)) * smoothstep(crown + 0.05, crown - 0.05, vec2(m.y));
        float beds = 0.75 + 0.5 * vn(vec2(m.x * 0.7, m.y * 4.4));
        sky = mix(sky, vec3(0.11, 0.2, 0.24) * beds, max(stack.x, stack.y));
        sky += vec3(0.16, 0.13, 0.08) * (stack.x * smoothstep(0.1, -0.9, rock.x) + stack.y * smoothstep(-0.2, 0.6, rock.y));
        // The swell running in, its crests breaking, the sun's road across it.
        float near = 1.0 - min(m.y / horizon, 1.0);
        float row = pow(max(near, 0.0), 1.7) * 9.0 - uTime * 0.5 + vn(vec2(m.x * 0.4, near * 5.0)) * 0.9;
        float swell = fract(row);
        float rise = swell * smoothstep(1.0, 0.94, swell);
        float broken = vn(vec2(m.x * 1.6, floor(row) * 3.0)) * 0.7 + vn(vec2(m.x * 6.0, row * 3.0)) * 0.3;
        vec3 sea = mix(vec3(0.24, 0.5, 0.52), vec3(0.03, 0.2, 0.24), near) + vec3(0.1, 0.22, 0.2) * rise;
        sea = mix(sea, vec3(0.86, 0.95, 0.94), smoothstep(0.78, 0.9, rise) * smoothstep(0.42, 0.56, broken) * 0.8);
        sea += vec3(0.9, 0.72, 0.4) * smoothstep(0.62, 0.8, vn(vec2(m.x * 3.0, m.y * 9.0 - uTime))) * smoothstep(1.7, 0.0, abs(m.x + 2.4)) * (1.0 - near * 0.6);
        vec3 col = mix(sea, sky, smoothstep(horizon - 0.02, horizon + 0.02, m.y));
        gl_FragColor = vec4(col * col * 0.42, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(17, 15), mat);
  sea.position.set(V.arch.x, FLOOR - 0.7 + 7.5, V.arch.z - 3.4);
  sea.name = 'bellwarden-open-sea';
  return sea;
}

/** Colours the sand, the church's floor and the rock are painted in, as linear light. */
const SAND = { dry: lin(0x9c947c), damp: lin(0x6c6e60), moss: lin(0x4a6a4a), bed: lin(0x5a8078), deep: lin(0x1a3a40) };
const SLAB = { pale: lin(0xa6b4aa), dark: lin(0x3e5452), aisle: lin(0x8a9a90), weed: lin(0x3e6a50) };
const BEDS = [lin(0x36474a), lin(0x465a5a), lin(0x2a383c), lin(0x546a68), lin(0x3c4e4c), lin(0x64786f)];
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Sand and wet stone in the tunnel, black and white marble under the church's water, its masonry, and rock in beds. */
function buildLand(world, { church, wet, bay, cave, H, litAt, sill }) {
  const flat = new Float32Array(W * D);
  const land = { H, zone: new Uint8Array(W * D), top: new Uint8Array(W * D), tint: new Float32Array(W * D * 3), pathMask: flat, slope: flat, forest: flat };
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    const n = noise(x, z, 67);
    const shed = litAt(x + 0.5, z + 0.5);
    const patch = vnoise(x * 0.18, z * 0.18, 93) * 0.7 + vnoise(x * 0.5, z * 0.5, 94) * 0.3;
    if (church[i] || bay[i] === 2) {
      const cd = Math.min(1, churchShape(x + 0.5, z + 0.5));
      const aisle = Math.abs(x + 0.5 - hx) < 3;
      // Pale all over: the black slabs are laid by the skin, so their edges are cut clean (buildSkin).
      let base = aisle && !sill(x, z) ? SLAB.aisle : SLAB.pale;
      base = mix3(base, SLAB.weed, Math.max(0, cd - 0.55) * (patch > 0.5 ? 1.3 : 0.5));
      paintStone(land, i, TILE.STONE, base.map((c) => c * (0.82 + n * 0.12)), shed, 0.75);
    } else if (cave[i]) {
      const line = wayDist(V.path, x + 0.5, z + 0.5);
      let base;
      let tile = TILE.SAND;
      if (bay[i] === 1 || wet[i]) {
        const deep = Math.max(0, Math.min(1, (POOL - H[i] - 0.3) / 1.1));
        base = mix3(SAND.bed, SAND.deep, deep);
        if (deep > 0.4 && patch > 0.5) tile = TILE.MOSS_STONE;
      } else {
        base = mix3(patch > 0.62 ? SAND.moss : SAND.damp, SAND.dry, Math.max(0, 0.9 - line / 5) * 0.8);
        if (patch > 0.62 && line > 1.8) tile = TILE.MOSS_STONE;
        else if (patch < 0.3) tile = TILE.GRAVEL;
      }
      paintStone(land, i, tile, base.map((c) => c * (0.8 + n * 0.16)), shed, 0.75);
    } else {
      const nave = churchShape(x + 0.5, z + 0.5) < 1.7 && z < hz + 26;
      const bed = Math.floor(H[i] / SHELF + vnoise(x * 0.1, z * 0.1, 76) * 2.4);
      const base = nave ? mix3(SLAB.aisle, BEDS[3], 0.45 + n * 0.3) : mix3(BEDS[((bed % 6) + 6) % 6], BEDS[(((bed + 1) % 6) + 6) % 6], vnoise(x * 0.3, z * 0.3, 81));
      const moss = vnoise(x * 0.2, z * 0.2, 83) > 0.62;
      paintStone(land, i, moss ? TILE.MOSS_STONE : nave || bed % 2 ? TILE.STONE : TILE.DARK_STONE, (moss ? mix3(base, SAND.moss, 0.5) : base).map((c) => c * (0.86 + n * 0.12)), shed, 1);
    }
  }
  return buildTerrainMeshes(land, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ, ...DEN_LAND });
}

/**
 * The skin of the belfry: ship's boards laid over the sand with rope down both sides, and the sea's cold fire that washes
 * up them from the church; in the nave a marble floor with a mariner's star let into it in brass, and the windows' colours
 * lying across it; walls of blind arches as high as the vault began; and round the tunnel black rock with the tide's
 * crust on it and the light off the water moving over it all.
 */
function buildSkin({ cave, H, time }) {
  let line = V.path;
  for (let k = 0; k < 3; k++) line = [line[0], ...line.slice(1).flatMap(([x, z], i) => [[line[i][0] * 0.75 + x * 0.25, line[i][1] * 0.75 + z * 0.25], [line[i][0] * 0.25 + x * 0.75, line[i][1] * 0.25 + z * 0.75]]), line.at(-1)];
  const way = new Map();
  const by = (x, z) => {
    const k = `${x},${z}`;
    if (!way.has(k)) way.set(k, wayAt(line, x, z));
    return way.get(k);
  };
  const { length } = by(0, 0);
  const geo = skinGeometry({ open: cave, reach: reachOf(cave, W, D), H, W, D, ox: OX, oz: OZ, heat: (x, z) => by(x, z).along, way: (x, z) => by(x, z).off, baseOf: () => FLOOR });
  const star = `
        // A mariner's star: sixteen points, the four great ones longest, split down the middle light and dark.
        float a = atan(m.x, -m.y);
        float brass = 0.0;
        vec3 inlay = vec3(0.0);
        for (int k = 0; k < 3; k++) {
          float many = k == 0 ? 4.0 : k == 1 ? 4.0 : 8.0;
          float turn = k == 0 ? 0.0 : k == 1 ? 0.7854 : 0.3927;
          float far1 = k == 0 ? 8.6 : k == 1 ? 6.4 : 4.6;
          float step1 = 6.2832 / many;
          float b = mod(a + turn + step1 * 0.5, step1) - step1 * 0.5;
          float x1 = r * sin(b);
          float y1 = r * cos(b);
          float wide = (far1 - y1) * (k == 0 ? 0.2 : k == 1 ? 0.22 : 0.18);
          wide = min(wide, y1 * 0.62);
          float in1 = step(abs(x1), wide) * step(y1, far1);
          if (in1 > 0.5 && brass < 0.5) { brass = 1.0; inlay = x1 > 0.0 ? vec3(0.62, 0.42, 0.13) : vec3(0.05, 0.2, 0.22); if (wide - abs(x1) < 0.09 || abs(x1) < 0.05) inlay = vec3(0.012, 0.03, 0.035); }
        }
        float rings = max(smoothstep(0.13, 0.07, abs(r - 9.4)), max(smoothstep(0.1, 0.05, abs(r - 10.7)), smoothstep(0.08, 0.04, abs(r - 3.1)) * (1.0 - brass)));
        float tick = step(9.5, r) * step(r, 10.6) * smoothstep(0.1, 0.05, abs(fract(a * 32.0 / 6.2832 + 0.5) - 0.5) * r * 0.196);
        float fine = step(9.9, r) * step(r, 10.6) * smoothstep(0.09, 0.05, abs(fract(a * 64.0 / 6.2832 + 0.5) - 0.5) * r * 0.098);`;
  return skinMesh(geo, `
    vec2 m = (vW.xz - uNave);
    vec2 h = vW.xz - uHall;
    float shape = pow(abs(h.x) / 31.0, 3.2) + pow(abs(h.y) / 34.0, 3.2);
    float nave = step(shape, kind < 0.5 ? 1.06 : 1.62) * step(h.y, 31.0);
    float r = length(m);
    if (kind < 0.5) {
      if (nave > 0.5) {
        // Marble, two metres to a slab, veined, chipped at its corners.
        vec2 s = fract(vW.xz * 0.5) * 2.0;
        float seam = smoothstep(0.07, 0.03, min(min(s.x, 2.0 - s.x), min(s.y, 2.0 - s.y)));
        float off = abs(vW.x - uHall.x);
        vec2 slab = floor(vW.xz * 0.5);
        float luck = h21(slab);
        // Black slabs and white by turns, each cut from its own place in the block, so no vein runs on into the next.
        float black = step(0.5, mod(slab.x + slab.y, 2.0)) * step(3.0, off);
        vec2 q = mat2(cos(luck * 6.0), sin(luck * 6.0), -sin(luck * 6.0), cos(luck * 6.0)) * (s - 1.0) + slab * 7.3;
        float bend = vn(q * 1.1) + 0.35 * vn(q * 3.7);
        float vein = smoothstep(0.045, 0.0, abs(bend - 0.62)) + 0.5 * smoothstep(0.03, 0.0, abs(bend - 0.84 + 0.2 * vn(q * 2.3 + 40.0)));
        float cloud = vn(q * 1.9 + 70.0) * 0.6 + vn(q * 5.1) * 0.4;
        dark = 0.1 * luck + 0.16 * cloud + 0.34 * vein;
        dark = mix(dark, 0.8 + 0.08 * luck - 0.1 * cloud, black);
        col += vec3(0.1, 0.135, 0.13) * vein * black;
        // Worn round at the edge, where it takes the light, and chipped at a corner here and there.
        float lip = min(min(s.x, 2.0 - s.x), min(s.y, 2.0 - s.y));
        col += vec3(0.05, 0.07, 0.068) * smoothstep(0.16, 0.08, lip) * smoothstep(0.03, 0.07, lip) * (0.5 + 0.5 * step(s.y, s.x));
        vec2 nook = 1.0 - abs(s - 1.0);
        float chip = smoothstep(0.3, 0.24, nook.x + nook.y + (vn(p * 5.0) - 0.5) * 0.22) * step(0.7, h21(slab + floor(s) * 0.37 + 5.0));
        dark = max(dark, max(0.72 * seam, 0.6 * chip));
        // The aisle, edged in brass, out to the door and up to the altar.
        if (r > 11.0) {
          float edge = smoothstep(0.1, 0.05, abs(off - 2.75)) + smoothstep(0.07, 0.03, abs(off - 2.45));
          float knot = smoothstep(0.09, 0.05, abs(abs(sin(vW.z * 1.6)) * 0.55 - abs(off - 1.6))) * step(off, 2.4);
          dark = mix(dark, 0.7, clamp(edge + knot, 0.0, 1.0) * 0.8);
          col += vec3(0.42, 0.29, 0.09) * clamp(edge + knot, 0.0, 1.0) * step(0.24, vn(p * 0.7 + 12.0));
        } else {
          ${star}
          // A light goes round it, as it does from a tower on a headland.
          float beam = pow(max(0.5 + 0.5 * cos(a - uTime * 0.5), 0.0), 14.0);
          float all = clamp(max(brass, max(rings, max(tick, fine))), 0.0, 1.0);
          if (brass < 0.5) inlay = vec3(0.5, 0.35, 0.11);
          dark = mix(dark, 0.92, all);
          col += inlay * all * (0.75 + 1.3 * beam) * step(0.14, vn(p * 0.8 + 50.0)) * 1.5;
          col += vec3(0.05, 0.3, 0.26) * beam * 0.24;
        }
        // The windows, thrown down across the floor in their own colours.
        for (int k = 0; k < 3; k++) {
          float at = k == 0 ? 20.5 : k == 1 ? 45.5 : 56.5;
          float u = vW.z - uHall.y + ${hz.toFixed(1)} - at;
          float v = 27.0 - abs(h.x);
          float head = 9.6 - 0.3 * u * u;
          float lit = step(abs(u), 2.7) * step(0.0, v) * step(v, head) * step(0.16, abs(u));
          if (lit > 0.5) {
            vec2 c = floor(vec2(u * 2.2, v * 1.7));
            float t = h21(c + float(k) * 17.0 + step(0.0, h.x) * 5.0);
            vec3 glass = t > 0.78 ? vec3(0.9, 1.0, 0.94) : t > 0.56 ? vec3(1.0, 0.56, 0.12) : t > 0.36 ? vec3(0.1, 0.36, 1.0) : t > 0.18 ? vec3(0.06, 0.8, 0.5) : vec3(0.95, 0.12, 0.22);
            float came = step(0.1, fract(u * 2.2)) * step(0.08, fract(v * 1.7));
            col += glass * came * 0.36 * (0.75 + 0.25 * vn(p * 0.6 + uTime * 0.25)) * smoothstep(9.8, 4.0, v);
          }
        }
        col += vec3(0.06, 0.3, 0.28) * web(p * 0.8, uTime * 1.1) * 0.8;
      } else {
        // Boards out of broken ships, laid across the way and roped down.
        float L = heat * ${length.toFixed(1)};
        float side = abs(way);
        float board = floor(L / 0.52);
        float gone = step(0.13, h21(vec2(board, 31.0)));
        float reachOut = 1.72 + 0.44 * (h21(vec2(board, 5.0)) - 0.5);
        float on = step(side, reachOut) * gone * step(L, ${(length - 7).toFixed(1)});
        if (on > 0.5 && vW.y > ${(FLOOR - 0.04).toFixed(2)}) {
          float up = fract(L / 0.52);
          float grain = vn(vec2(way * 1.3 + board * 7.0, up * 5.0));
          vec3 wood = mix(vec3(0.075, 0.05, 0.032), vec3(0.2, 0.145, 0.095), h21(vec2(board, 8.0)) * 0.7 + grain * 0.3);
          wood = mix(wood, vec3(0.045, 0.1, 0.05), smoothstep(0.54, 0.7, vn(vec2(way * 1.1, board * 0.7 + 60.0))) * 0.7);
          float gap = step(0.13, up) * step(0.05, reachOut - side);
          float nail = smoothstep(0.075, 0.05, length(vec2(side - 1.2, (up - 0.55) * 0.52)));
          dark = 0.94;
          col = wood * gap * (1.0 - 0.7 * nail);
        } else {
          // Hollows where the sand has stayed wet.
          dark = 0.3 * smoothstep(0.5, 0.74, vn(p * 1.1) * 0.7 + vn(p * 3.7) * 0.3) * smoothstep(0.34, 0.56, vn(p * 0.6)) + 0.3 * smoothstep(1.0, 0.0, side - reachOut) * gone;
          // Ripples the tide has left in the sand.
          dark += 0.2 * smoothstep(0.25, 0.0, abs(fract(p.y * 1.4 + vn(p * 0.5) * 3.0) - 0.5) - 0.2);
        }
        float rope = smoothstep(0.1, 0.06, abs(side - 2.05 - 0.12 * sin(L * 0.9)));
        dark = mix(dark, 0.85, rope);
        col = mix(col, vec3(0.24, 0.17, 0.085) * (0.6 + 0.6 * step(0.5, fract(L * 3.2 + way * 2.0))), rope);
        // Cold fire in the wash of the tide: it runs down from the church and sinks away.
        float wash = 0.0;
        for (int k = 0; k < 3; k++) { float at = 1.06 - fract(uTime / 26.0 + float(k) / 3.0) * 1.14 + (vn(vec2(way * 0.7, uTime * 0.2 + float(k) * 9.0)) - 0.5) * 0.03; wash += smoothstep(0.075, 0.0, heat - at) * step(at, heat); }
        float spark = step(0.8, h21(floor(vW.xz * 6.0) + floor(uTime * 0.8))) * smoothstep(0.42, 0.1, length(fract(vW.xz * 6.0) - 0.5));
        float veins = web(p * 0.95, uTime * 0.5);
        col += vec3(0.02, 0.62, 0.5) * wash * (veins * 1.1 + spark * 0.8 + 0.1) * smoothstep(5.0, 1.0, side);
        if (vW.y < ${(POOL - 0.1).toFixed(2)}) {
          dark = 0.24 * smoothstep(0.46, 0.68, vn(p * 1.3));
          col = vec3(0.12, 0.52, 0.48) * web(p * 0.8, uTime * 1.2) * 0.8;
        }
      }
    } else if (kind < 1.5) {
      float y = p.y;
      float torn = 9.6 + vn(vec2(p.x * 0.22, 5.0)) * 3.4 + vn(vec2(p.x * 1.1, 9.0)) * 0.8;
      if (nave > 0.5 && y < torn) {
        // Blind arches on a plinth, a string course over them, then coursed stone.
        float bay = fract(p.x / 2.4) * 2.4 - 1.2;
        float head = 4.4 - max(0.0, abs(bay) - 0.0) * 1.5 - bay * bay * 0.35;
        float course = floor(y / 0.52);
        float stone1 = floor((p.x + mod(course, 2.0) * 0.55) / 1.1);
        float joint = max(step(fract(y / 0.52) * 0.52, 0.07), step(fract((p.x + mod(course, 2.0) * 0.55) / 1.1) * 1.1, 0.07));
        dark = 0.2 * h21(vec2(stone1, course)) + 0.5 * joint;
        col += vec3(0.05, 0.075, 0.07);
        if (y < 0.55) dark = 0.3 + 0.4 * step(0.42, y);
        else if (y < 5.0) {
          float in1 = step(abs(bay), 0.86) * step(y, head);
          float mould = smoothstep(0.12, 0.06, abs(y - head)) * step(abs(bay), 1.06) + smoothstep(0.1, 0.05, abs(abs(bay) - 0.92)) * step(y, head);
          dark = mix(dark, 0.74 + 0.1 * h21(vec2(stone1, course)), in1);
          col *= 1.0 - in1;
          col += vec3(0.12, 0.16, 0.145) * clamp(mould, 0.0, 1.0) * (1.0 - in1 * 0.4);
          // Shafts between them, and a painted saint gone to a ghost in some.
          if (abs(bay) > 1.02) { dark = 0.05; col += vec3(0.05, 0.065, 0.06); }
          float ghost = in1 * step(0.55, h21(vec2(floor(p.x / 2.4), 3.0))) * smoothstep(0.42, 0.3, abs(bay) + max(0.0, y - 3.0) * 0.8) * step(1.0, y) * step(y, 3.5);
          col += vec3(0.02, 0.24, 0.2) * ghost * (0.5 + 0.3 * sin(uTime * 0.6 + floor(p.x / 2.4)));
        } else if (y < 5.5) { dark = 0.1 + 0.5 * step(y, 5.12) + 0.5 * step(0.62, fract(p.x * 1.6)) * step(y, 5.36); col += vec3(0.06, 0.08, 0.07); }
        // The tide's marks, weed under them, and green running down.
        float tide = y - 1.1 - vn(vec2(p.x * 0.5, 4.0)) * 0.5;
        float crust = smoothstep(0.5, 0.1, abs(tide)) * smoothstep(0.46, 0.6, vn(p * 5.0) * 0.6 + vn(p * 11.0) * 0.4);
        dark = mix(dark, 0.85, crust * 0.8);
        col += vec3(0.36, 0.36, 0.3) * crust * 0.7 + vec3(0.02, 0.08, 0.03) * smoothstep(0.2, -0.6, tide);
        float run = smoothstep(0.66, 0.8, vn(vec2(p.x * 1.5, y * 0.12 + 40.0)));
        col += vec3(0.015, 0.07, 0.03) * run;
        dark += 0.16 * run;
        col += vec3(0.08, 0.36, 0.34) * web(vec2(p.x, y * 1.3) * 0.7, uTime * 1.1) * smoothstep(8.0, 0.0, y) * 0.7;
      } else {
        float yy = y + vn(vec2(p.x * 0.2, 3.0)) * 1.8 + vn(vec2(p.x * 1.1, 8.0)) * 0.3;
        float bed = floor(yy / 0.62);
        float up = fract(yy / 0.62);
        dark = 0.36 * h21(vec2(bed, 5.0)) + 0.42 * smoothstep(0.04, -0.04, up - 0.12 - 0.16 * h21(vec2(bed, 2.0))) * smoothstep(0.2, 0.34, vn(vec2(p.x * 0.8, bed)));
        col += vec3(0.04, 0.085, 0.085) * smoothstep(0.8, 0.92, up) * smoothstep(0.36, 0.5, vn(vec2(p.x * 0.9, bed + 20.0)));
        float thread = smoothstep(0.8, 0.95, vn(vec2(p.x * 3.1, floor(p.x) * 7.0))) * smoothstep(0.38, 0.54, vn(vec2(p.x * 2.0, p.y * 1.4 + uTime * 1.6)));
        col += vec3(0.08, 0.2, 0.2) * thread;
        float tide = y - 0.7 - vn(vec2(p.x * 0.6, 4.0)) * 0.6;
        float crust = smoothstep(0.42, 0.1, abs(tide)) * smoothstep(0.44, 0.58, vn(p * 5.0) * 0.6 + vn(p * 11.0) * 0.4);
        dark = mix(dark, 0.85, crust * 0.8);
        col += vec3(0.38, 0.38, 0.31) * crust * 0.75;
        dark = max(dark, 0.4 * smoothstep(0.1, -0.5, tide));
        col += vec3(0.07, 0.4, 0.38) * web(vec2(p.x, y * 1.3) * 0.8, uTime * 1.2) * smoothstep(6.0, 0.0, y) * 0.75;
      }
    } else dark = 0.28 * smoothstep(0.54, 0.7, vn(p * 1.9)) * smoothstep(0.42, 0.58, vn(p * 0.4 + 30.0));
    if (kind > 0.5 && nave < 0.5) {
      // Seams of something living in the rock, that brighten and fade together.
      vec2 q = p + vec2(vn(p * 0.7), vn(p * 0.7 + 9.0)) * 1.5;
      float off = abs(vn(q * 0.34 + 3.1) * 0.7 + vn(q * 0.9 + 7.0) * 0.3 - 0.5);
      float where = smoothstep(0.58, 0.74, vn(p * 0.13 + 40.0 + kind * 11.0));
      col += vec3(0.06, 0.72, 0.56) * (smoothstep(0.02, 0.008, off) * 0.8 + smoothstep(0.09, 0.0, off) * 0.1) * where * (0.55 + 0.45 * sin(uTime * 0.7 + p.x * 0.3));
    }
  `, { uTime: time, uNave: { value: new THREE.Vector2(V.nest.x, V.nest.z) }, uHall: { value: new THREE.Vector2(V.hall.x, V.hall.z) } }, 'bellwarden-skin', 84);
}

function paintBelfryMap(open, church, wet) {
  const c = paintMap(W, D, (i) => (church[i] ? [96, 150, 140] : wet[i] ? [82, 140, 136] : open[i] ? [122, 116, 98] : [28, 34, 38]));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8fff0';
  ctx.fillRect(V.arch.x - OX - 6, V.arch.z - OZ - 1, 12, 3);
  ctx.fillStyle = '#3fa58c';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}
