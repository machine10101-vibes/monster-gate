import * as THREE from 'three';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { noise, vnoise } from '../data/denPlans.js';
import { TIDE_DEN as V, onTideGround, trailDistance, tideGuardPosts } from '../data/tideDen.js';
import {
  DEN_LAND, archAcross, haloField, lampField, lightShafts, lin, mistSheet, moodBlend, moteField, paintMap, paintStone, pourSheet, propYard,
  reachOf, seaSheet, shelvesAt, skinGeometry, skinMesh, spacing, wallSpots,
} from './denCraft.js';
import {
  buildAnemoneBed, buildBrainCoral, buildDripstone, buildGiantClam, buildKelp, buildNautilus, buildSeaCrystal, buildSeaFan, buildSeaOutcrop, buildSeaStack,
  buildShellLitter, buildStaghorn, buildTubeSponge, buildWeedFall, buildWrack,
} from './seaProps.js';
import {
  SPOUT, buildDragonArch, buildDragonSpout, buildFallenColumn, buildFallenKing, buildKerb, buildKingsTrident, buildSerpentLamp, buildSunkenHoard,
  buildTideColumn, buildTideHeart, buildTideStone,
} from './tideProps.js';

/**
 * The Drowned Grotto, built. The floor plan is in src/data/tideDen.js, shared with the World 1 server; this is what a
 * hunter sees and walks on. Everything comes from fixed seeds and what moves runs on World 1's clock, so it is the same
 * on every screen. The follow camera looks north from above and behind, so the rock on its side of the water is kept
 * low and the rock one looks at climbs in shelves.
 */
const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WATER = V.water;
const LOW = WATER + 2.5;
const SHELF = 1.25;
const SEA = { teal: 0x3fe0d0, blue: 0x4ac8ff, pearl: 0xa8ecff, pink: 0xff7aae, violet: 0x9a80ff, amber: 0xffb860 };
const PLAT = { x: V.platform.x - OX, z: V.platform.z - OZ, r: V.platform.r };

/** The winding cave, lit by its lamps and whatever grows in it, and Grandiose's pool, where the lake's own light comes down. */
const MOOD = { fog: 0x0b3039, bg: 0x06181f, near: 20, far: 80, sky: 0xaee8f0, ground: 0x1f5660, hemi: 1.18, sun: 0xc6eeff, sunI: 0.8 };
const MOOD_POOL = { fog: 0x123c48, bg: 0x08202a, near: 28, far: 96, sky: 0xc8f2ff, ground: 0x2a6672, hemi: 1.3, sun: 0xdcf6ff, sunI: 1.2 };

/** Ground plan: 1 where a hunter can stand (trail, landings, platform). Pure, so tests can check it. */
export function planTideDen() {
  const open = new Uint8Array(W * D);
  for (let lz = 0; lz < D; lz++) {
    for (let lx = 0; lx < W; lx++) if (onTideGround(OX + lx + 0.5, OZ + lz + 0.5)) open[lz * W + lx] = 1;
  }
  return open;
}

/** Bays off the winding water, where the big ruins stand: [x, z, radius] in local cells. */
const COVES = [[23, 100, 12], [62, 118, 10], [66, 78, 10], [16, 143, 9], [58, 150, 11], [22, 62, 10]];
/** Everything inside the cave's walls, water and trail: the water widens and narrows round the trail, then opens on the pool. */
function planCavern(open) {
  const cave = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const cx = x + 0.5;
    const cz = z + 0.5;
    const rag = vnoise(x * 0.17, z * 0.17, 43) * 3.4 + noise(x, z, 41) * 0.9;
    const edge = Math.min(cx, cz, W - cx, D - cz);
    // The pool: the whole width of the cave, its corners rounded off.
    const cornerX = Math.max(0, Math.abs(cx - W / 2) - 28);
    const cornerZ = Math.max(0, 14 - cz, cz - 46);
    let inside = cz < 60 && edge > 2.4 + rag * 0.5 && Math.hypot(cornerX, cornerZ) < 13 - rag * 0.5;
    const d = trailDistance(OX + cx, OZ + cz);
    if (edge > 3 + rag * 0.4 && d < 9 + vnoise(x * 0.055, z * 0.055, 47) * 9 + rag) inside = true;
    if (edge > 3) for (const [px, pz, pr] of COVES) if (Math.hypot(cx - px, cz - pz) < pr - rag * 0.6) inside = true;
    if (inside || open[z * W + x]) cave[z * W + x] = 1;
  }
  return cave;
}

/* ------------------------------------------------------------ where the big pieces stand, in local cells ------------------------------------------------------------ */

/** Dragon arches over the trail: the stretch of the path each stands across, and how far along it. */
const ARCHES = [[1, 0.3], [4, 0.42], [7, 0.84]];
const LAMPS = [[36, 160], [44, 160], [24, 124], [30, 119], [48, 98], [54, 94], [35, 70], [41, 66], [36, 47], [44, 47]];
/** Dragons' heads in the walls with the lake pouring through them: from where one looks for the wall, and which way. */
const SPOUTS = [[27, 121, -1, 0], [51, 95, 1, 0], [38, 71, -1, 0], [46, 143, 1, 0], [17, 14, 0, -1], [63, 14, 0, -1]];
/** Tide-stones at the water's edge: [x, z, yaw, scale]. */
const STONES = [[32.6, 154.6, 0.5, 1], [47.6, 154.4, -0.5, 1.05], [20.8, 117, 0.7, 1.1], [57.4, 91, -0.7, 1.1], [44.4, 63.2, -0.6, 1], [31.8, 63.4, 0.6, 1.05]];
/** The temple's columns: [x, z, kind (0 whole, 1 broken high, 2 broken low), yaw, scale]. */
const COLUMNS = [
  [4.6, 14, 1, 0.3, 1.25], [4.4, 27, 0, 0, 1.25], [4.6, 40, 2, 1, 1.25], [75.4, 14, 0, 0, 1.25], [75.6, 27, 1, 2, 1.25], [75.4, 40, 0, 0, 1.25],
  [17, 55, 0, 0, 1.1], [27, 55.6, 2, 1.4, 1.1], [52, 56, 1, 0.6, 1.1], [63, 55, 0, 0, 1.1],
  [47.4, 135, 1, 0.4, 1], [40.6, 128, 2, 2, 1], [16.4, 131, 2, 0.8, 1], [63.6, 104, 1, 1.1, 1], [60, 86, 2, 0.2, 1], [29.6, 80, 1, 2.2, 1], [38.4, 90, 2, 1.7, 1],
];
const DRUMS = [[45.6, 118.6, 0.5, 1], [23.4, 87.4, -0.4, 1], [58, 66, 0.9, 1], [53.6, 158, 1.3, 0.9]];
const KING = { x: 24, z: 99.6, yaw: 0.62 };
const HAND = { x: 14.6, z: 104, yaw: 0.8 };
const CLAMS = [[33.4, 146.4, 0.7, 1], [19.6, 126.8, 1.1, 1.15], [34.4, 116.8, -0.4, 0.95], [45.6, 91.4, 0.5, 1.1], [58.6, 99.4, -1.2, 1], [31.2, 72.6, 0.9, 1.1], [46.4, 71, -0.8, 1], [27.4, 48.6, 0.8, 1.2], [53, 48.8, -0.8, 1.2]];
const HOARDS = [[9.6, 9.4, 0.4, 1.5], [70.6, 9, -0.6, 1.5]];
const HEART = { x: 40, z: 4.4 };
/** Where the lake's light falls through the roof. */
const SHAFTS = [[51, 95], [23, 101]];

/**
 * The Drowned Grotto. A long sea cave under Mirrormere, and the temple its people cut in it for the dragon: a causeway
 * winds over dark water, under stone sea-dragons and past falls that pour from the lake above, to a round platform at
 * the far end. Grandiose lives in the pool beyond it.
 */
export function buildTideDen(world) {
  const open = planTideDen();
  const cave = planCavern(open);
  const inside = (x, z) => x >= 0 && z >= 0 && x < W && z < D && cave[z * W + x] === 1;
  const onTrail = (x, z) => x >= 0 && z >= 0 && x < W && z < D && open[z * W + x] === 1;
  /** Water that Grandiose swims: nothing is stood in it but what hugs the walls. */
  const his = (x, z) => z < 53 && x > 7 && x < W - 7 && z > 7;

  // The dragons' heads are set where the wall is met from the trail, and the rock is raised behind them.
  const spouts = SPOUTS.map(([x0, z0, dx, dz]) => {
    let x = x0;
    let z = z0;
    while (inside(x, z)) {
      x += dx;
      z += dz;
    }
    return { x: x + 0.5 - dx * 0.4, z: z + 0.5 - dz * 0.4, yaw: Math.atan2(-dx, -dz), dx: -dx, dz: -dz };
  });

  // How far each cell of water lies from the trail, and from the cave's wall.
  const offTrail = reachOf(open, W, D, 12);
  const rock = cave.map((c) => 1 - c);
  const offWall = reachOf(rock, W, D, 12);
  const reefAt = (x, z) => (z > 57 ? vnoise(x * 0.13, z * 0.13, 48) : 0);
  const H = new Float32Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    const n = noise(x, z, 42);
    if (open[i]) H[i] = FLOOR + n * 0.03;
    else if (cave[i]) {
      // A shelf round the foot of the trail and along the walls, reefs that all but break the surface, and the deeps between.
      let h = WATER - 0.36 - Math.max(0, offTrail[i] - 1.4) * 0.5;
      h = Math.max(h, WATER - 0.3 - (offWall[i] - 1) * 0.85);
      if (reefAt(x, z) > 0.6) h = Math.max(h, WATER - 0.36 - (0.78 - reefAt(x, z)) * 3);
      H[i] = Math.max(V.bed, h) + n * 0.16;
      for (const [hx, hz] of HOARDS) if (Math.hypot(x + 0.5 - hx, z + 0.5 - hz) < 3.6 + n) H[i] = WATER + 0.28;
    } else {
      let up = shelvesAt(inside, x, z, { seed: 77, climb: z < 58 ? 1.5 : 1.2 });
      if (z < 6) up = Math.max(up, 5 + (6 - z) * 0.7 + vnoise(x * 0.2, 2, 78) * 3);
      let h = LOW + SHELF * Math.round(up);
      for (const s of spouts) {
        const far = Math.hypot(x + 0.5 - s.x, z + 0.5 - s.z);
        const beside = (x + 0.5 - s.x) * s.dx + (z + 0.5 - s.z) * s.dz;
        if (far < 6.6 && beside < 0.4) h = Math.max(h, LOW + SHELF * Math.round(8.4 - far * 0.62 + n * 0.9));
      }
      H[i] = h;
    }
  }
  const group = new THREE.Group();
  group.name = 'tide-den';
  group.visible = false;
  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return V.bed;
    return H[lz * W + lx];
  };

  /* ------------------------------ what blocks a step, and what gives light ------------------------------ */
  // Set out at once; the models come with prepare(). Whatever stands in the water needs no collider: no hunter gets there.
  const lights = [];
  const lamps = [];
  /** A lamp: seen as a light when it is one of the nearest, and always laid into the stone and the water round it. */
  const lamp = (lx, y, lz, color, r = 7, k = 1, seen = true) => {
    if (seen) lights.push({ x: OX + lx, y, z: OZ + lz, color });
    lamps.push({ x: lx, z: lz, r, k, color });
  };
  const posts = LAMPS.filter(([lx, lz]) => onTideGround(OX + lx + 0.5, OZ + lz + 0.5)).map(([lx, lz], k) => {
    world.circle(OX + lx + 0.5, OZ + lz + 0.5, 0.3);
    lamp(lx + 0.5, FLOOR + 3.2, lz + 0.5, SEA.blue, 8.5, 0.85);
    return { x: lx + 0.5, z: lz + 0.5, k };
  });
  const arches = ARCHES.map(([seg, t], k) => {
    const a = { ...archAcross(onTrail, V.path[seg], V.path[seg + 1], t, 5.2, 6.4), k };
    lamp(a.x, FLOOR + 5.6, a.z, SEA.pearl, 10, 1.3);
    return a;
  });
  for (const s of STONES) lamp(s[0], FLOOR + 2.6, s[1] + 0.8, SEA.blue, 5, 0.9, false);
  for (const c of CLAMS) lamp(c[0], WATER + 1.2, c[1], SEA.blue, 5.4, 0.75);
  for (const s of spouts) lamp(s.x + s.dx * 4, WATER + 2.6, s.z + s.dz * 4, SEA.pearl, 8, 0.7);
  lamp(HEART.x, 6, HEART.z + 4, SEA.pearl, 20, 1.4);
  lamp(HEART.x - 9, 3, HEART.z + 6, SEA.blue, 12, 0.9);
  lamp(HEART.x + 9, 3, HEART.z + 6, SEA.blue, 12, 0.9);
  for (const h of HOARDS) lamp(h[0], WATER + 1.6, h[1], SEA.amber, 7, 1.3);
  lamp(PLAT.x, 8, PLAT.z, 0xc8f4ff, 15, 1);
  for (const [x, z] of SHAFTS) lamp(x, 8, z, 0xc8f4ff, 11, 1);

  // What has grown here: along the foot of the walls, on the reefs and round the trail's shelf. Set out by fixed noise.
  const taken = [...STONES, ...COLUMNS, ...CLAMS, ...DRUMS.map(([x, z]) => [x, z]), ...DRUMS.map(([x, z, a]) => [x + Math.cos(a) * 3, z - Math.sin(a) * 3]), ...DRUMS.map(([x, z, a]) => [x - Math.cos(a) * 3, z + Math.sin(a) * 3]), ...HOARDS, [KING.x, KING.z], [HAND.x, HAND.z], [KING.x + 2, KING.z + 2]];
  for (const a of arches) for (const s of [-1, 1]) taken.push([a.x + a.nx * s * a.half, a.z + a.nz * s * a.half]);
  for (const s of spouts) for (let k = 0; k < 3; k++) taken.push([s.x + s.dx * k * 2.4, s.z + s.dz * k * 2.4]);
  const free = (x, z, r) => !taken.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < r) && Math.hypot(x - HEART.x, z - HEART.z) > 9;
  const grown = [];
  const room = spacing();
  for (let z = 3; z < D - 3; z++) for (let x = 3; x < W - 3; x++) {
    const i = z * W + x;
    if (!cave[i] || open[i] || his(x, z) || offTrail[i] < 2) continue;
    const n = noise(x, z, 151);
    const v = noise(x, z, 152);
    const u = noise(x, z, 153);
    const px = x + 0.2 + u * 0.6;
    const pz = z + 0.2 + v * 0.6;
    const reef = reefAt(x, z) > 0.6;
    const deep = WATER - H[i];
    if (reef && n > 0.5 && free(px, pz, 2.1) && room(px, pz, 1.7)) grown.push({ x: px, z: pz, kind: Math.floor(v * 6), k: Math.floor(u * 40), n: u, y: H[i] });
    else if (!reef && offWall[i] <= 2 && n > 0.66 && free(px, pz, 2.2) && room(px, pz, 2)) grown.push({ x: px, z: pz, kind: Math.floor(v * 6.99), k: Math.floor(u * 40), n: u, y: Math.max(H[i], WATER - 0.7) });
    else if (deep > 1.3 && n < 0.05 && offTrail[i] > 4 && free(px, pz, 4) && room(px, pz, 5.4)) grown.push({ x: px, z: pz, kind: 7, k: Math.floor(u * 40), n: u, y: WATER - 1.4 });
    else if (deep > 0.9 && n > 0.88 && offTrail[i] > 3 && free(px, pz, 2.6) && room(px, pz, 3.4)) grown.push({ x: px, z: pz, kind: 8, k: Math.floor(u * 40), n: u, y: H[i] });
  }
  grown.forEach((g, k) => {
    if (g.kind < 4 && k % 4 === 0) lamp(g.x, WATER + 1, g.z, [SEA.teal, SEA.pink, SEA.amber, SEA.violet][g.k % 4], 4.6, 0.5, k % 8 === 0);
    if (g.kind === 6) lamp(g.x, WATER + 1.4, g.z, SEA.teal, 6, 0.6);
  });

  // The way out is a rune gate across the entry landing. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'tide-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);

  let made = null;
  /** The land, the water, the props and the light in them, built the first time a hunter goes in. */
  const build = () => {
    if (made) return made;
    const time = { value: 0 };
    const litAt = lampField(lamps, W, D);
    group.add(buildLand(world, { open, cave, H, litAt, offWall, reefAt }));
    group.add(buildSkin({ open, cave, H, time }));
    const cells = [];
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (cave[i] && !open[i] && H[i] < WATER) cells.push({ x: OX + x, y: WATER, z: OZ + z, deep: Math.min(1, (WATER - H[i] - 0.1) / 2.4) });
    }
    group.add(seaSheet(cells, { shallow: 0x1f7c84, deep: 0x04222f, crest: 0x7adfe6 }, (x, z) => litAt(x - OX, z - OZ), time, 'tide-water'));

    const yard = propYard(world, group, { ox: OX, oz: OZ, name: 'tide' });
    const lampPost = [buildSerpentLamp(1), buildSerpentLamp(3)];
    for (const p of posts) yard.put(lampPost[p.k % 2], p.x, FLOOR - 0.05, p.z, noise(p.x, p.z) * 6);
    const stones = [buildTideStone(1), buildTideStone(2)];
    STONES.forEach(([lx, lz, yaw, s], k) => yard.put(stones[k % 2], lx, WATER - 0.5, lz, yaw, s, 0, k % 2 ? 0.05 : -0.05));
    const columns = [buildTideColumn(1, 52), buildTideColumn(2, 40, true), buildTideColumn(3, 26, true)];
    for (const [lx, lz, kind, yaw, s] of COLUMNS) yard.put(columns[kind], lx, WATER - 1.3, lz, yaw, s, 0, kind ? 0.05 : 0);
    const drums = buildFallenColumn(1);
    DRUMS.forEach(([lx, lz, yaw, s], k) => yard.put(drums, lx, WATER - 0.9, lz, yaw, s, 0, k % 2 ? 0.07 : -0.06));
    const clams = [buildGiantClam(1), buildGiantClam(2)];
    CLAMS.forEach(([lx, lz, yaw, s], k) => yard.put(clams[k % 2], lx, WATER - 0.42, lz, yaw, s));
    const hoards = [buildSunkenHoard(1), buildSunkenHoard(2)];
    HOARDS.forEach(([lx, lz, yaw, s], k) => yard.put(hoards[k], lx, WATER + 0.1, lz, yaw, s));
    const king = yard.one('tide-fallen-king', buildFallenKing(1), KING.x, WATER - 0.6, KING.z, KING.yaw, 1.5);
    king.rotation.order = 'YXZ';
    king.rotation.z = 0.34;
    king.rotation.x = -0.16;
    const hand = yard.one('tide-kings-trident', buildKingsTrident(1), HAND.x, WATER - 0.6, HAND.z, HAND.yaw, 1.15);
    hand.rotation.order = 'YXZ';
    hand.rotation.z = -0.12;
    yard.one('tide-heart', buildTideHeart(), HEART.x, WATER - 0.7, HEART.z - 1.2, 0, 1.15);
    const head = buildDragonSpout(1);
    for (const s of spouts) yard.put(head, s.x, WATER - 1, s.z, s.yaw);

    // The kerb of the causeway, stone by stone, with its gaps.
    const kerbs = [1, 2, 3, 4].map((s) => buildKerb(s));
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      if (!onTrail(x, z)) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (onTrail(x + dx, z + dz) || z > 166) continue;
        const n = noise(x * 3 + dx, z * 3 + dz, 154);
        if (n < 0.1) continue;
        yard.put(kerbs[n > 0.84 ? 3 : n > 0.7 ? 2 : n > 0.4 ? 1 : 0], x + 0.5 + dx * 0.62, FLOOR - 0.3 - (n > 0.7 ? 0.05 : 0), z + 0.5 + dz * 0.62, Math.atan2(dx, dz));
      }
    }

    // What grows.
    const staghorn = [buildStaghorn(1, 0), buildStaghorn(2, 1), buildStaghorn(3, 2), buildStaghorn(4, 3), buildStaghorn(5, 0, 30)];
    const fans = [buildSeaFan(1, 1), buildSeaFan(2, 0), buildSeaFan(3, 3), buildSeaFan(4, 2)];
    const sponges = [buildTubeSponge(1, 3), buildTubeSponge(2, 2), buildTubeSponge(3, 1)];
    const beds = [buildAnemoneBed(1, 0), buildAnemoneBed(2, 1), buildAnemoneBed(3, 3), buildAnemoneBed(4, 2)];
    const brains = [buildBrainCoral(1), buildBrainCoral(2, 0), buildBrainCoral(3, 1)];
    const drips = [buildDripstone(1), buildDripstone(2)];
    const crystals = [buildSeaCrystal(1), buildSeaCrystal(2, { n: 7, tall: 21 }), buildSeaCrystal(3, { n: 5, tall: 31 })];
    const stacks = [buildSeaStack(1), buildSeaStack(2, 31), buildSeaStack(3, 21)];
    const kelps = [buildKelp(1), buildKelp(2, 46), buildKelp(3, 58)];
    const swaying = [];
    const pick = (list, k) => list[k % list.length];
    for (const g of grown) {
      const yaw = g.n * 41;
      const up = g.y - 0.08;
      if (g.kind === 0) yard.put(pick(staghorn, g.k), g.x, up, g.z, yaw, 0.95 + g.n * 0.6);
      else if (g.kind === 1) yard.put(pick(fans, g.k), g.x, up, g.z, (g.n - 0.5) * 1.6, 0.8 + g.n * 0.5);
      else if (g.kind === 2) yard.put(pick(sponges, g.k), g.x, up, g.z, yaw, 0.8 + g.n * 0.5);
      else if (g.kind === 3) yard.put(pick(beds, g.k), g.x, up + 0.1, g.z, yaw, 1 + g.n * 0.6);
      else if (g.kind === 4) yard.put(pick(brains, g.k), g.x, up, g.z, yaw, 0.7 + g.n * 0.7);
      else if (g.kind === 5) yard.put(pick(drips, g.k), g.x, up, g.z, yaw, 0.7 + g.n * 0.6);
      else if (g.kind === 6) yard.put(pick(crystals, g.k), g.x, up, g.z, yaw, 0.85 + g.n * 0.5);
      else if (g.kind === 7) yard.put(pick(stacks, g.k), g.x, up, g.z, yaw, 0.8 + g.n * 0.45);
      else {
        const k = yard.one('tide-kelp', pick(kelps, g.k), g.x, up, g.z, yaw, 0.85 + g.n * 0.3);
        k.userData.phase = g.n * 40;
        swaying.push(k);
      }
    }

    // The walls: shoulders of wet rock, old shells turned to stone, weed trailing from the ledges.
    const outcrops = [1, 2, 3, 4, 5, 6].map((s) => buildSeaOutcrop(s));
    const weeds = [1, 2, 3].map((s) => buildWeedFall(s));
    const fossils = [buildNautilus(1), buildNautilus(2)];
    const wallRoom = spacing();
    for (const s of spouts) for (const k of [-3, 0, 3]) wallRoom(s.x + s.dz * k, s.z + s.dx * k, 0);
    for (const s of wallSpots(inside, W, D, 79)) {
      if (s.nz < 0 || Math.hypot(s.x - HEART.x, s.z - HEART.z) < 9) continue;
      const h = H[s.z * W + s.x];
      const x = s.x + 0.5;
      const z = s.z + 0.5;
      const v = (s.n * 997) % 1;
      if (s.n < 0.3 && wallRoom(x, z, 3.2)) yard.put(outcrops[Math.floor(v * 6)], x + s.nx * 0.2, WATER - 0.7, z + s.nz * 0.2, s.yaw + (v - 0.5) * 0.5, 0.9 + ((s.n * 53) % 1) * 0.6);
      else if (s.n > 0.94 && h > 5 && wallRoom(x, z, 4)) yard.put(fossils[Math.floor(v * 2)], x + s.nx * 0.3, WATER - 0.5, z + s.nz * 0.3, s.yaw, 0.85 + v * 0.3, 0, (v - 0.5) * 0.7);
      else if (h > 5.4 && s.n > 0.72 && wallRoom(x, z, 2.2)) yard.put(weeds[Math.floor(v * 3)], x + s.nx * 0.56, h + 0.06, z + s.nz * 0.56, s.yaw, 0.9 + v * 0.5);
    }
    // What the tide has left on the stones of the trail: clear of its middle.
    const litter = [1, 2, 3, 4].map((s) => buildShellLitter(s));
    const wrack = [1, 2].map((s) => buildWrack(s));
    for (let z = 28; z < 165; z++) for (let x = 0; x < W; x++) {
      if (!onTrail(x, z) || offWall[z * W + x] < 1) continue;
      const edge = !onTrail(x + 1, z) || !onTrail(x - 1, z) || !onTrail(x, z - 1);
      const n = noise(x, z, 156);
      if (!edge || n > 0.24) continue;
      if (n < 0.13) yard.put(litter[Math.floor(n * 300) % 4], x + 0.5, FLOOR + 0.03, z + 0.5, n * 60, 1);
      else yard.put(wrack[Math.floor(n * 300) % 2], x + 0.5, FLOOR - 0.02, z + 0.5, n * 60, 0.8);
    }
    yard.flush();
    const archSight = arches.map((a) => {
      const g = yard.one('tide-dragon-arch', buildDragonArch(a.half, a.k + 1), a.x, WATER - 0.4, a.z, a.along);
      return { g, line: archLine(g) };
    });

    /* what moves: the falls and their spray, the light in the water, bubbles, drips and mist */
    const at = (lx, y, lz, more) => ({ x: OX + lx, y, z: OZ + lz, ...more });
    const mouth = WATER - 1 + SPOUT.y;
    group.add(pourSheet(spouts.map((s) => at(s.x + s.dx * SPOUT.z, WATER, s.z + s.dz * SPOUT.z, { yaw: s.yaw, w: 1.15, h: mouth - WATER, out: 1.3 })), 'water', time, 'tide-falls'));
    group.add(haloField([
      ...posts.map((p) => at(p.x, FLOOR + 3.35, p.z, { r: 2.4, color: SEA.blue, k: 0.34, flicker: 0.16 })),
      ...arches.map((a) => at(a.x, WATER + 6.7, a.z, { r: 4, color: SEA.pearl, k: 0.34, flicker: 0.1 })),
      ...CLAMS.map(([lx, lz, , s]) => at(lx, WATER + 0.7 * s, lz, { r: 2 * s, color: SEA.blue, k: 0.26 })),
      ...grown.filter((g) => g.kind < 4 || g.kind === 6).map((g) => at(g.x, WATER + 0.7, g.z, { r: 1.8, color: [SEA.teal, SEA.pink, SEA.amber, SEA.violet][g.k % 4], k: 0.09 })),
      ...spouts.map((s) => at(s.x + s.dx * 4.6, WATER + 0.6, s.z + s.dz * 4.6, { r: 2.8, color: 0xd8f6ff, k: 0.3 })),
      ...HOARDS.map(([lx, lz]) => at(lx, WATER + 1.4, lz, { r: 3.6, color: SEA.amber, k: 0.28 })),
      at(HEART.x, WATER + 1.7, HEART.z + 1.6, { r: 5.4, color: SEA.pearl, k: 0.24 }),
      at(HEART.x, WATER + 5, HEART.z + 1, { r: 13, color: 0x4ab8e8, k: 0.1 }),
    ], time, 'tide-halos'));
    group.add(lightShafts([V.platform.x - 6, FLOOR + 25, V.platform.z - 11], [V.platform.x, WATER, V.platform.z - 1], [[4.4, 8, 0], [2.4, 4.4, -3], [2, 3.6, 4]], 0xbfeeff, 0.12, time, 'tide-light-shaft'));
    for (const [x, z] of SHAFTS) group.add(lightShafts([OX + x - 4, FLOOR + 22, OZ + z - 8], [OX + x, WATER, OZ + z], [[2.6, 5, 0], [1.5, 3, 2.4]], 0xbfeeff, 0.12, time, 'tide-light-shaft'));
    group.add(mistSheet({ x: OX + 3, y: WATER + 0.34, z: OZ + 3, w: W - 6, d: D - 6 }, { from: 0x3a7a88, to: 0xa8dce0, k: 0.13 }, time, 'tide-mist'));
    group.add(moteField([
      ...spouts.map((s) => at(s.x + s.dx * 4.6, WATER, s.z + s.dz * 4.6, { r: 1.2, rise: 1.5, n: 34, color: 0xd8f8ff, size: 0.1, speed: 0.75, sway: 0.5 })),
      ...grown.filter((g) => g.kind === 6 || g.kind === 3).map((g) => at(g.x, WATER + 0.3, g.z, { r: 1.1, rise: 2.8, n: 6, color: SEA.teal, size: 0.09, speed: 0.13, sway: 0.4 })),
      ...arches.map((a) => at(a.x, WATER + 6.6, a.z, { r: 0.8, rise: -4.6, n: 14, color: SEA.pearl, size: 0.08, speed: 0.12, sway: 0.4 })),
      // The pool breathes: bubbles all over it, thickest where he lies.
      at(PLAT.x, WATER + 0.02, 20, { r: 28, rise: 0.8, n: 110, color: 0xbff4ff, size: 0.13, speed: 0.4, sway: 0.1 }),
      at(PLAT.x, WATER + 0.02, 18, { r: 9, rise: 1.4, n: 60, color: 0xd8fbff, size: 0.12, speed: 0.55, sway: 0.15 }),
      // Drips from the roof, all down the cave.
      ...V.path.slice(1).map(([x, z]) => at(x, FLOOR + 10, z, { r: 11, rise: -9.6, n: 24, color: 0xc8f0ff, size: 0.055, speed: 0.55, sway: 0 })),
      at(HEART.x, WATER + 1, HEART.z + 4, { r: 5, rise: 8, n: 50, color: SEA.pearl, size: 0.1, speed: 0.1, sway: 0.8 }),
    ], time, 'tide-motes'));
    made = { time, archSight, swaying, yard };
    return made;
  };

  let minimap = null;
  return {
    kind: 'tide',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (minimap ||= paintTideMap(open, cave));
    },
    lights,
    spawn: { x: V.spawn.x, z: V.spawn.z },
    /** The platform where Grandiose is fought: the boss floor the den's decor keeps clear of (instanceLife.js). */
    lairFloor: { x: V.platform.x, z: V.platform.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    area: 'Mirrormere Falls',
    areaBanner: ['The Monster Gate', 'Mirrormere Falls'],
    hint: `The Drowned Grotto — Grandiose's lair. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Water on every side. Grandiose waits in the pool at the end of the trail.',
    posts: [
      ...tideGuardPosts().map(([x, z]) => ({ type: 'shellscuttler', x, z, delay: 30 })),
      { type: 'grandiose', x: V.lair.x, z: V.lair.z, delay: 120 },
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
    /** The falls, the water and its light, the mist and the weed, on World 1's clock. Called every frame while the grotto is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible || !made) return;
      const t = worldSeconds() % 4096;
      made.time.value = t;
      if (game?.sky) game.sky.denMood = at ? moodBlend(MOOD, MOOD_POOL, (30 - Math.hypot(at.x - V.platform.x, at.z - V.platform.z)) / 14) : MOOD;
      for (const { g } of made.archSight) g.visible = true;
      if (at && game?.camera) stepAside(made.archSight, game.camera.position, at, 3.4);
      if (game?.camera) made.yard.thin(game.camera, MOOD_POOL.far + 4);
      for (const k of made.swaying) {
        const p = k.userData.phase;
        k.rotation.z = Math.sin(t * 0.8 + p) * 0.09;
        k.rotation.x = Math.cos(t * 0.6 + p * 1.3) * 0.07;
      }
    },
  };
}

/** Colours the bed, the causeway and the rock are painted in, as linear light. */
const SAND = [lin(0x9db8a4), lin(0x5f9490), lin(0x1f4a54)];
const PAVE = { worn: lin(0xa8b8b0), old: lin(0x748c8c), moss: lin(0x4e7a5c), foot: lin(0x46605f) };
const BEDS = [lin(0x2c444c), lin(0x3b5a62), lin(0x223840), lin(0x4a6c72), lin(0x30505a), lin(0x567a7c)];
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** The causeway of fitted stone, the sand and weed under the water, and wet rock in beds. */
function buildLand(world, { open, cave, H, litAt, offWall, reefAt }) {
  const flat = new Float32Array(W * D);
  const land = { H, zone: new Uint8Array(W * D), top: new Uint8Array(W * D), tint: new Float32Array(W * D * 3), pathMask: flat, slope: flat, forest: flat };
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    const n = noise(x, z, 67);
    const shed = litAt(x + 0.5, z + 0.5);
    if (open[i]) {
      const patch = vnoise(x * 0.22, z * 0.22, 73) * 0.7 + vnoise(x * 0.6, z * 0.6, 74) * 0.3;
      const line = trailDistance(OX + x + 0.5, OZ + z + 0.5);
      const base = mix3(patch > 0.66 ? PAVE.moss : PAVE.old, PAVE.worn, Math.max(0, 0.9 - line / 3.2));
      paintStone(land, i, patch > 0.66 && line > 1.6 ? TILE.MOSS_STONE : TILE.STONE, base.map((c) => c * (0.78 + n * 0.12)), shed, 0.6);
    } else if (cave[i]) {
      const deep = Math.max(0, Math.min(1, (WATER - H[i]) / 2.4));
      const base = deep < 0.35 ? mix3(SAND[0], SAND[1], deep / 0.35) : mix3(SAND[1], SAND[2], (deep - 0.35) / 0.65);
      const reef = reefAt(x, z) > 0.6;
      paintStone(land, i, reef || offWall[i] < 3 ? TILE.MOSS_STONE : TILE.SAND, base.map((c) => c * (0.8 + n * 0.2)), shed, 0.5);
    } else {
      const bed = Math.floor(H[i] / SHELF + vnoise(x * 0.1, z * 0.1, 76) * 2.4);
      const base = mix3(BEDS[((bed % 6) + 6) % 6], BEDS[(((bed + 1) % 6) + 6) % 6], vnoise(x * 0.3, z * 0.3, 81));
      const k = (0.86 + n * 0.12) * (1 + Math.max(0, Math.min(1, (H[i] - 6) / 10)) * 0.3);
      const moss = vnoise(x * 0.2, z * 0.2, 83) > 0.62;
      paintStone(land, i, moss ? TILE.MOSS_STONE : bed % 2 ? TILE.STONE : TILE.DARK_STONE, (moss ? mix3(base, PAVE.moss, 0.5) : base).map((c) => c * k), shed, 1);
    }
  }
  return buildTerrainMeshes(land, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ, ...DEN_LAND });
}

/**
 * The skin of the grotto: the causeway's fitted slabs and the wave inlaid down both its edges, along which a light runs
 * to the platform; the mosaic of the dragon there; rock in beds with the tide's crust on it; and the net of light the
 * water throws over all of it.
 */
function buildSkin({ open, cave, H, time }) {
  const lens = [0];
  for (let k = 1; k < V.path.length; k++) lens.push(lens[k - 1] + Math.hypot(V.path[k][0] - V.path[k - 1][0], V.path[k][1] - V.path[k - 1][1]));
  const all = lens[lens.length - 1];
  /** How far along the trail a point is, 0 at the gate, 1 at the platform. */
  const along = (x, z) => {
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
  const geo = skinGeometry({ open, reach: reachOf(cave, W, D), H, W, D, ox: OX, oz: OZ, heat: along, way: (x, z) => trailDistance(OX + x, OZ + z), baseOf: () => 0 });
  return skinMesh(geo, `
    vec2 m = floor((vW.xz - uPlat) * 10.0) / 10.0;
    float r = length(m);
    if (kind < 0.5) {
      // Slabs fitted by hand, each its own tone, wet in the hollows.
      vec2 s = plates(p * 0.58);
      dark = 0.6 * smoothstep(0.075, 0.02, s.x) + 0.24 * h21(vec2(s.y * 90.0, 3.0));
      float wet = smoothstep(0.56, 0.72, vn(p * 0.4 + 20.0));
      dark = max(dark, 0.42 * wet);
      col += vec3(0.05, 0.2, 0.22) * web(p * 1.1, uTime) * (0.25 + wet);
      if (r > 9.4) {
        // The wave, inlaid down both edges, and the light that runs along it.
        float L = heat * ${all.toFixed(1)};
        float line = way - 1.92;
        float strip = smoothstep(0.34, 0.3, abs(line));
        float wave = smoothstep(0.075, 0.045, abs(line - sin(L * 2.1) * 0.15)) * strip;
        float edge = smoothstep(0.03, 0.01, abs(abs(line) - 0.31));
        float run = 0.0;
        for (int k = 0; k < 3; k++) { float at = fract(uTime / 21.0 + float(k) / 3.0) * 1.1; run += smoothstep(0.075, 0.0, at - heat) * step(heat, at); }
        dark = mix(dark, 0.72, strip * 0.75);
        col += vec3(0.08, 0.5, 0.56) * (wave * (0.45 + 2.2 * run) + edge * (0.12 + 0.5 * run));
      } else {
        // The dragon of the pool, coiled three times about itself in blue glass and gold.
        float a = atan(m.y, m.x);
        float turn = a / 6.2832;
        vec2 t = floor(vW.xz * 7.0);
        float bit = 0.72 + 0.42 * h21(t);
        float grout = step(0.12, fract(vW.x * 7.0)) * step(0.12, fract(vW.z * 7.0));
        vec3 field = mix(vec3(0.012, 0.045, 0.075), vec3(0.03, 0.12, 0.16), smoothstep(0.35, 0.7, vn(m * 0.7 + 9.0)));
        // The water it lies in: ripples drawn as rings.
        field += vec3(0.02, 0.12, 0.13) * smoothstep(0.16, 0.0, abs(fract(r * 1.1 + 0.12 * sin(a * 9.0)) - 0.5));
        float coil = (r - 1.1) / 2.05 - turn;
        float body = fract(coil);
        float on = step(1.3, r) * step(r, 7.2);
        float fat = 0.3 * smoothstep(7.4, 5.2, r) * smoothstep(0.9, 2.6, r) + 0.06;
        float hide = smoothstep(fat, fat - 0.05, abs(body - 0.5)) * on;
        float scale = fract(a * r * 0.62 + floor(r * 3.0) * 0.5);
        vec3 blue = mix(vec3(0.03, 0.24, 0.42), vec3(0.12, 0.62, 0.72), step(0.5, scale)) + vec3(0.5, 0.36, 0.08) * smoothstep(0.06, 0.02, abs(abs(body - 0.5) - fat + 0.03));
        vec3 tile = mix(field, blue, hide);
        // Gold and shell round the rim, cut with the same wave.
        float rim = smoothstep(7.5, 7.6, r) * smoothstep(8.8, 8.7, r);
        float curl = smoothstep(0.2, 0.12, abs(r - 8.15 - 0.34 * sin(a * 18.0)));
        tile = mix(tile, mix(vec3(0.03, 0.09, 0.1), vec3(0.62, 0.44, 0.12), curl), rim);
        tile = mix(tile, vec3(0.5, 0.52, 0.46), smoothstep(0.09, 0.05, min(abs(r - 7.55), abs(r - 8.75))));
        float pulse = smoothstep(1.3, 0.0, abs(r - fract(uTime / 9.0) * 12.0)) ;
        dark = 0.94;
        col = tile * bit * mix(0.35, 1.0, grout) * (1.15 + 1.1 * pulse) + vec3(0.03, 0.14, 0.16) * web(p * 0.9, uTime);
        // Its eye.
        col += vec3(0.4, 0.95, 1.0) * smoothstep(0.42, 0.3, length(m - vec2(0.55, 0.35))) * (0.8 + 0.4 * sin(uTime * 1.3));
      }
    } else if (vW.y < ${(WATER - 0.02).toFixed(2)}) {
      // Under the water: light in a net over the sand, finer the shallower it lies.
      float deep = clamp((${WATER.toFixed(2)} - vW.y) / 2.4, 0.0, 1.0);
      col += vec3(0.16, 0.6, 0.58) * web(p * 0.75, uTime * 1.2) * mix(0.9, 0.16, deep);
      dark = 0.3 * smoothstep(0.5, 0.8, vn(p * 1.3)) + 0.2 * deep;
    } else {
      float y = kind < 1.5 ? p.y + vn(vec2(p.x * 0.2, 3.0)) * 1.8 + vn(vec2(p.x * 1.1, 8.0)) * 0.3 : vW.y;
      if (kind < 1.5) {
        // The rock lies in beds, a dark seam between them and a wet lip on each.
        float bed = floor(y / 0.66);
        float up = fract(y / 0.66);
        dark = 0.34 * h21(vec2(bed, 5.0)) + 0.4 * step(up, 0.12 + 0.16 * h21(vec2(bed, 2.0))) * step(0.25, vn(vec2(p.x * 0.8, bed)));
        col += vec3(0.04, 0.09, 0.1) * step(0.84, up) * step(0.4, vn(vec2(p.x * 0.9, bed + 20.0)));
        // Water running down it in threads.
        float thread = smoothstep(0.8, 0.95, vn(vec2(p.x * 3.1, floor(p.x) * 7.0))) * step(0.45, vn(vec2(p.x * 2.0, p.y * 1.4 + uTime * 1.6)));
        col += vec3(0.08, 0.2, 0.22) * thread;
        // The tide's crust: a pale line of barnacles, and weed hanging under it.
        float tide = vW.y - 1.25 - vn(vec2(p.x * 0.6, 4.0)) * 0.5;
        float crust = smoothstep(0.45, 0.1, abs(tide)) * step(0.52, h21(floor(vec2(p.x * 7.0, p.y * 7.0))));
        dark = mix(dark, 0.85, crust * 0.8);
        col += vec3(0.4, 0.42, 0.34) * crust * 0.8;
        dark = max(dark, 0.4 * smoothstep(0.1, -0.5, tide));
        // Light thrown up off the water dances on it, fading with height.
        col += vec3(0.09, 0.46, 0.5) * web(vec2(p.x, p.y * 1.3) * 0.8, uTime * 1.2) * smoothstep(8.5, 1.0, vW.y) * 0.85;
      } else dark = 0.26 * step(0.62, vn(p * 1.9)) * step(0.5, vn(p * 0.4 + 30.0));
      // Seams of something living, that brighten and fade together.
      vec2 q = p + vec2(vn(p * 0.7), vn(p * 0.7 + 9.0)) * 1.5;
      float off = abs(vn(q * 0.34 + 3.1) * 0.7 + vn(q * 0.9 + 7.0) * 0.3 - 0.5);
      float where = smoothstep(0.56, 0.72, vn(p * 0.13 + 40.0 + kind * 11.0));
      col += vec3(0.05, 0.75, 0.68) * (smoothstep(0.02, 0.008, off) * 0.9 + smoothstep(0.09, 0.0, off) * 0.12) * where * (0.55 + 0.45 * sin(uTime * 0.7 + p.x * 0.3));
    }
  `, { uTime: time, uPlat: { value: new THREE.Vector2(V.platform.x, V.platform.z) } }, 'tide-skin', 84);
}

function paintTideMap(open, cave) {
  const c = paintMap(W, D, (i) => (open[i] ? [168, 184, 176] : cave[i] ? [24, 92, 116] : [30, 44, 50]));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5ad8e6';
  ctx.fillRect(V.lair.x - OX - 2, V.lair.z - OZ - 2, 4, 4);
  return c;
}
