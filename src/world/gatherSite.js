import * as THREE from 'three';
import { DOCK, LAKE, MINE, TOWN, WATER_Y, ZONE } from './terrain.js';
import { FISH } from '../data/gathering.js';
import { SHEEP } from '../data/weaving.js';
import { SHEEP_SPOTS } from '../data/sheep.js';
import { sheepParts, sheepPose } from '../entities/sheepModel.js';
import { CHARTER_FISH_SPOTS, FISHING_CHARTER } from '../data/fishingCharter.js';
import { SPECIAL_ORE_SITES } from '../data/specialOres.js';
import { DEEPWELL_ORE_BASE, DEEPWELL_SPOTS } from '../data/deepwellOres.js';
import { CAS_FISH_SPOTS } from '../data/casindoraFishing.js';
import { WINDWARD_FISH_SPOTS } from '../data/windwardFishing.js';
import { SAND_MINE } from './desert.js';
import { originOf, TILES } from './tiles.js';
import { buildMooringLine, buildPierPiece, buildRowboat, pierLamps } from './windwardModels.js';
import { buildWoodStump } from './gatherModels.js';
import { buildMineCart, buildMineFrame, buildOrePile, buildOreRock } from './oreRocks.js';
import { buildOak } from './models.js';
import { goodsVoxels } from './gatherModels.js';
import { meshFrom } from '../entities/humanoid.js';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { textSeed } from '../engine/sparkDice.js';
import { seededRng } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';

/** Irregular ore seams around the Greyrock floor; offsets form natural clusters. */
export const ROCK_SPOTS = [
  { type: 'copper', dx: -4.4, dz: -2.6 },
  { type: 'copper', dx: -2.2, dz: -3.5 },
  { type: 'copper', dx: -3.2, dz: -0.6 },
  { type: 'copper', dx: 3.1, dz: -3.8 },
  { type: 'copper', dx: 4.5, dz: -1.7 },
  { type: 'iron', dx: -0.8, dz: 4.4 },
  { type: 'iron', dx: 2.5, dz: 4.1 },
];

/** Higher-tier seams on later tiles, local tile coords. */
export const ZONE_MINES = [
  { kind: 'cinderfall', type: 'titanium', spots: [[106, 96], [109, 99], [112, 95]] },
  { kind: 'glimmerfrost', type: 'platinum', spots: [[112, 36], [115, 39], [110, 41]] },
  ...SPECIAL_ORE_SITES,
];

export const FISH_SPOTS = [
  { kind: 'net', site: 'lake', title: 'Net fishing spot', catches: ['shrimp'], x: 56.6, z: 98.6 },
  { kind: 'net', site: 'lake', title: 'Net fishing spot', catches: ['shrimp'], x: 60.4, z: 103.4 },
  { kind: 'rod', site: 'lake', title: 'Pole fishing spot', catches: ['trout'], x: 51.9, z: 101 },
  { kind: 'rod', site: 'lake', title: 'Pole fishing spot', catches: ['trout'], x: 57.6, z: 105.6 },
];

/** Southford (world map tile 65): the Silverrun runs north to south down x 34..43, fished from its east bank. */
const RIVER_BANK_X = 44.9;
export const RIVER_SPOTS = [
  { kind: 'net', z: 190 },
  { kind: 'rod', z: 207 },
  { kind: 'net', z: 224 },
  { kind: 'rod', z: 241 },
  { kind: 'net', z: 258, catch: 'baitfish' },
  { kind: 'rod', z: 272 },
].map((r) => ({
  kind: r.kind,
  site: 'river',
  title: r.kind === 'net' ? 'River net spot' : 'River pole spot',
  catches: [r.catch || (r.kind === 'net' ? 'pikeminnow' : 'salmon')],
  x: r.kind === 'net' ? 42.9 : 41.2,
  z: r.z + 0.5,
  standX: RIVER_BANK_X,
  standZ: r.z + 0.5,
  reach: 3,
}));

/** Glimmerfrost (world map tile 38): two holes cut into the frozen lake at the top of the tile. */
export const ICE_HOLES = [
  { lx: 87.5, lz: 55.5 },
  { lx: 97.5, lz: 57.5 },
];
const GLIMMER_TILE = 't7-3';

/** Which way each fish model faces along its local x. The shrimp head is at +x, every fish head at -x. */
const HEAD_DIR = { shrimp: 1 };

const spotFrag = `
uniform float uTime; uniform vec3 uColA; uniform vec3 uColB; varying vec2 vUv;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  p = floor(p * 14.0) / 14.0;
  float r = length(p);
  float a = 0.0;
  for (int i = 0; i < 3; i++) {
    float t = fract(uTime * 0.45 + float(i) / 3.0);
    float band = abs(r - mix(0.1, 0.95, t));
    a += smoothstep(0.13, 0.0, band) * (1.0 - t);
  }
  float bub = step(0.94, h21(floor(p * 7.0) + floor(uTime * 3.0))) * smoothstep(0.9, 0.4, r) * step(0.3, r);
  float edge = smoothstep(1.0, 0.7, r);
  vec3 col = mix(uColA, uColB, clamp(a, 0.0, 1.0));
  gl_FragColor = vec4(col * (0.7 + a) + vec3(bub), (a * 0.85 + bub * 0.9 + 0.1 * edge) * edge);
}`;

function partsToGroup(world, parts, castShadow = true) {
  const g = new THREE.Group();
  for (const p of parts) {
    const mesh = new THREE.Mesh(p.geo, p.kind === 'solid' ? world.mats.solid : p.kind === 'glow' ? world.mats.glow : world.mats.window);
    mesh.castShadow = castShadow && p.kind === 'solid';
    mesh.receiveShadow = p.kind === 'solid';
    g.add(mesh);
  }
  return g;
}

/**
 * Redraws an ore rock as another ore, keeping its place, turn and shape: World 1 says when a rock above copper has
 * grown back as a silver or gold deposit, and when it goes back to its own ore.
 */
export function retypeRock(world, node, type) {
  if (!node?.root || !type || node.type === type) return false;
  const seed = node.seed ?? 3;
  const shadow = node.shadow !== false;
  const full = partsToGroup(world, buildOreRock(type, seed, false), shadow);
  const dead = partsToGroup(world, buildOreRock(type, seed, true), shadow);
  full.visible = node.full ? node.full.visible : node.ready !== false;
  dead.visible = node.dead ? node.dead.visible : node.ready === false;
  if (node.full) node.root.remove(node.full);
  if (node.dead) node.root.remove(node.dead);
  node.root.add(full, dead);
  node.full = full;
  node.dead = dead;
  node.type = type;
  return true;
}

function ground(world, x, z) {
  return world.heightAt(x, z);
}

function addRock(world, type, x, z, i, cx, cz, serverId = `ore_${type}_${i}`) {
  const gy = ground(world, x, z);
  const full = partsToGroup(world, buildOreRock(type, 3 + i * 2, false));
  const dead = partsToGroup(world, buildOreRock(type, 3 + i * 2, true));
  const root = new THREE.Group();
  root.position.set(x, gy, z);
  root.rotation.y = hashAngle(i);
  dead.visible = false;
  root.add(full, dead);
  world.group.add(root);
  const inward = Math.atan2(cz - z, cx - x);
  const node = {
    id: `${type}${i}`,
    serverId,
    type,
    // The rock's own ore and shape: World 1 can turn it into a silver or gold deposit for a while (retypeRock).
    home: type,
    seed: 3 + i * 2,
    x,
    z,
    y: gy,
    standX: x + Math.cos(inward) * 1.45,
    standZ: z + Math.sin(inward) * 1.45,
    root,
    full,
    dead,
    ready: true,
    respawnT: 0,
    pop: 0,
  };
  world.circle(x, z, 0.78);
  world.occupy(x, z, 1.6);
  return node;
}

function buildMine(world) {
  const m = world.models;
  const y = MINE.floorH;
  const nodes = [];
  ROCK_SPOTS.forEach((spot, i) => {
    const x = MINE.x + spot.dx;
    const z = MINE.z + spot.dz;
    nodes.push(addRock(world, spot.type, x, z, i, MINE.x, MINE.z));
  });
  world.rockNodes = nodes;

  const frameY = 3;
  world.place(buildMineFrame(), 87.4, frameY, MINE.z, 0, 1.45);
  world.circle(87.4, MINE.z - 2.05, 0.4);
  world.circle(87.4, MINE.z + 2.05, 0.4);
  world.lightSpots.push({ x: 87.5, y: frameY + 2.55, z: MINE.z, color: 0xffb347 });

  const cartX = MINE.x + 0.8;
  const cartZ = MINE.z - 4.1;
  world.place(buildMineCart(), cartX, ground(world, cartX, cartZ), cartZ, 0.12, 1.1);
  world.box(cartX, cartZ, 1.2, 0.8);
  world.place(buildOrePile(), MINE.x - 3.4, ground(world, MINE.x - 3.4, MINE.z + 3.8), MINE.z + 3.8, 0.5, 1.2);

  const rim = [
    [90.4, 61.6, 'barrel', 0], [91.4, 61.3, 'crate', 0], [96.4, 72.6, 'crate', 1], [97.2, 74.2, 'barrel', 1],
    [106.6, 61.2, 'crate', 0], [107.3, 70.4, 'barrel', 0],
  ];
  for (const [x, z, kind, k] of rim) {
    world.putAt(m[kind][k], x, z, hashAngle(x + z), kind === 'barrel' ? 1.15 : 1.25);
    world.circle(x, z, 0.42);
  }
  for (const [x, z] of [[86.6, MINE.z - 3.1], [86.6, MINE.z + 3.1], [MINE.x, MINE.z - 8], [MINE.x + 8, MINE.z], [MINE.x, MINE.z + 8], [MINE.x - 5.8, MINE.z - 6.2], [MINE.x + 5.6, MINE.z + 5.9]]) {
    world.torch(x, z, 0xffa040);
  }
  const rng = world.rng;
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.3;
    if (Math.cos(a) < -0.86) continue;
    const r = MINE.rimR - 0.7 + rng.range(-0.4, 0.4);
    const x = MINE.x + Math.cos(a) * r;
    const z = MINE.z + Math.sin(a) * r;
    world.rock(x, z, rng, true);
  }
  world.occupy(MINE.x, MINE.z, 13);
  world.occupy(MINE.x - 7, MINE.z, 6);
  world.mine = { x: MINE.x, z: MINE.z, y, rampX: MINE.rampX0, nodes };
}

function hashAngle(n) {
  const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453;
  return (s - Math.floor(s)) * Math.PI * 2;
}

function buildLake(world) {
  const y = -1.5;
  // Laid in three of the coast's pier lengths, the landward arch at x1 and the lamp head out over the lake at x0. The
  // pieces run out along +x, so each is turned about.
  const len = (DOCK.x1 - DOCK.x0) / 3;
  const base = { len, wid: DOCK.hw * 2, drop: DOCK.y - y, waterline: WATER_Y - DOCK.y };
  const lengths = [{ shore: true, seed: 4 }, { berth: 1, tie: [true, true], seed: 6 }, { head: true, seed: 8 }];
  lengths.forEach((o, i) => {
    const opts = { ...base, ...o };
    const x = DOCK.x1 - len * (i + 0.5);
    world.place(buildPierPiece(opts), x, DOCK.y, DOCK.z, Math.PI, 1);
    for (const [lx, ly, lz] of pierLamps(opts)) world.lightSpots.push({ x: x - lx, y: DOCK.y + ly, z: DOCK.z - lz, color: 0xffc766 });
  });
  world.dock = { ...DOCK };
  // The rope rails and the head's cross rail stop a hunter; the arch's posts stand either side of the way on.
  for (const s of [-1, 1]) world.box((DOCK.x0 + DOCK.x1) / 2 - 0.4, DOCK.z + s * (DOCK.hw + 0.25), (DOCK.x1 - DOCK.x0) / 2 - 0.4, 0.12);
  world.box(DOCK.x0 + 0.1, DOCK.z, 0.12, DOCK.hw + 0.3);
  // A rowboat on the berth, clear of the fishing spots, made fast stem and stern.
  const berthX = DOCK.x1 - len * 1.5;
  const boatZ = DOCK.z - DOCK.hw - 1.1;
  world.place(buildRowboat({ scheme: 'green', seed: 12, scale: 0.85 }), berthX - 0.5, WATER_Y, boatZ, Math.PI, 1);
  for (const e of [-1, 1]) {
    const from = { x: berthX + e * 1.25, z: DOCK.z - DOCK.hw + 0.3 };
    const to = { x: berthX - 0.5 + e * 1.5, z: boatZ + 0.15 };
    world.place(buildMooringLine(Math.hypot(to.x - from.x, to.z - from.z), WATER_Y + 0.4 - DOCK.y - 0.2, 0.08), from.x, DOCK.y + 0.2, from.z, Math.atan2(-(to.z - from.z), to.x - from.x), 1);
  }
  world.torch(DOCK.x1 + 0.9, DOCK.z - 2.1, 0xffa040);
  world.torch(DOCK.x1 + 0.9, DOCK.z + 2.1, 0xffa040);
  const m = world.models;
  world.putAt(m.barrel[1], DOCK.x1 + 0.8, DOCK.z - 3.3, 0.7, 1.15);
  world.circle(DOCK.x1 + 0.8, DOCK.z - 3.3, 0.42);
  world.putAt(m.crate[0], DOCK.x1 + 1.2, DOCK.z + 3.4, 0.2, 1.25);
  world.circle(DOCK.x1 + 1.2, DOCK.z + 3.4, 0.55);
  world.occupy(LAKE.x, LAKE.z, 11);
  world.occupy(DOCK.x1 - 3, DOCK.z, 7);

  fishKit(world);
  world.fishSpots = FISH_SPOTS.map((s, i) => {
    const mesh = new THREE.Mesh(world.fishGeo, world.fishMats[s.kind]);
    mesh.position.set(s.x, WATER_Y + 0.05, s.z);
    mesh.renderOrder = 3;
    world.group.add(mesh);
    const sx = Math.min(DOCK.x1 - 0.6, Math.max(DOCK.x0 + 0.55, s.x));
    const sz = Math.min(DOCK.z + DOCK.hw - 0.45, Math.max(DOCK.z - DOCK.hw + 0.45, s.z));
    return { ...s, id: `${s.kind}${i}`, serverId: `fish_lake_${i}`, y: WATER_Y, standX: sx, standZ: sz, standY: DOCK.y, mesh, jump: null, run: 0.9, from: 0 };
  });
  world.addSeaFishSpot = (s) =>
    addFishSpot(world, { kind: 'rod', site: 'sea', title: 'Deep-sea pole spot', catches: ['tuna', 'stingray', 'tigershark'], reach: 3, run: 1.2, from: 0.8, ...s }, WATER_Y);
}

/** What every fishing spot of both continents is drawn with: the ripples' materials and the fish that leap. Made once. */
function fishKit(world) {
  if (world.fishGeo) return;
  const mkMat = (a, b) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uColA: { value: new THREE.Color(a) }, uColB: { value: new THREE.Color(b) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: spotFrag,
    });
  const mats = { net: mkMat(0xff8a5a, 0xffe2c8), rod: mkMat(0x3fb8ff, 0xd8f4ff), ice: mkMat(0x1a5a86, 0x9fe2ff) };
  const geo = new THREE.PlaneGeometry(2.3, 2.3);
  geo.rotateX(-Math.PI / 2);
  world.fishGeo = geo;
  world.fishMats = mats;

  const fishMats = {};
  const tm = withSkins(toonMaterial({ vertexColors: true }));
  for (const id of Object.keys(FISH)) {
    const [fm, size, ox, oy, oz] = goodsVoxels(id);
    const g = meshFrom(fm, ox, oy, oz, tm, size);
    g.visible = false;
    world.group.add(g);
    fishMats[id] = g;
  }
  world.jumpers = fishMats;
}

function ripple(world, mat, def, y, group = world.group) {
  const mesh = new THREE.Mesh(world.fishGeo, mat);
  mesh.position.set(def.x, y + 0.05, def.z);
  if (def.site === 'ice') mesh.scale.setScalar(0.78);
  mesh.renderOrder = 3;
  group.add(mesh);
  return mesh;
}

function addFishSpot(world, def, y) {
  const mat = world.fishMats[def.kind] || world.fishMats[def.look] || world.fishMats.rod;
  if (!mat) return null;
  // The charter's ripples are drawn when a hunter sails out (drawCharterSpots); World 1 knows the spots before that.
  const mesh = def.site === 'charter' ? null : ripple(world, mat, def, y);
  const n = world.fishSpots.length;
  const offset = def.site === 'river' ? FISH_SPOTS.length : def.site === 'ice' ? FISH_SPOTS.length + RIVER_SPOTS.length : FISH_SPOTS.length + RIVER_SPOTS.length + ICE_HOLES.length;
  const spot = { ...def, id: def.id || `${def.site}${n}`, serverId: def.serverId || `fish_${def.site}_${n - offset}`, y, standY: def.standY ?? world.heightAt(def.standX, def.standZ), mesh, jump: null };
  world.fishSpots.push(spot);
  return spot;
}

/** The ripples on the charter's water, made with the rest of it. */
export function drawCharterSpots(world, group) {
  for (const spot of world.fishSpots || []) {
    if (spot.site !== 'charter' || spot.mesh) continue;
    spot.mesh = ripple(world, world.fishMats[spot.kind] || world.fishMats.rod, spot, spot.y, group);
    spot.mesh.visible = !spot.hidden;
  }
}

/** The charter's spots, which World 1 shares out like any other. */
export function registerCharterSpots(world) {
  if (!world.fishingCharter || !world.fishSpots) return;
  for (const def of CHARTER_FISH_SPOTS) addFishSpot(world, { ...def, look: def.kind, run: 1.2, from: 0.8 }, FISHING_CHARTER.waterY);
}

/** Windward Haven's fishing holes, off its three piers. */
export function registerWindwardSpots(world) {
  if (!world.fishSpots) return;
  for (const { id, y, ...def } of WINDWARD_FISH_SPOTS) addFishSpot(world, { ...def, site: 'windward', serverId: id, reach: 3, run: 0.9, from: 0 }, y);
}

function buildRiver(world) {
  for (const def of RIVER_SPOTS) {
    const spot = addFishSpot(world, { ...def, run: 0.9, from: 0 }, WATER_Y);
    world.occupy(def.standX, def.standZ, 1.4);
    world.occupy(spot.x, spot.z, 0.8);
  }
}

function buildIceHoles(world) {
  const land = (world.lands || []).find((l) => l.tileId === GLIMMER_TILE);
  if (!land) return;
  const parts = world.models.arctic.iceHoles;
  ICE_HOLES.forEach((h, i) => {
    const x = land.x0 + h.lx + 0.5;
    const z = land.z0 + h.lz + 0.5;
    const top = world.heightAt(x, z);
    world.putAt(parts[i % parts.length], x, z, i * 1.9, 1, { y: top });
    world.circle(x, z, 0.9);
    world.occupy(x, z, 2.4);
    const standZ = z + 1.75;
    world.occupy(x, standZ, 1.2);
    addFishSpot(
      world,
      {
        kind: 'rod',
        site: 'ice',
        look: 'ice',
        title: 'Ice fishing hole',
        catches: ['pike', 'sturgeon'],
        x,
        z,
        standX: x,
        standZ,
        reach: 2.6,
        run: 0.45,
        from: -0.22,
      },
      top + 0.12
    );
  });
}

/**
 * Casindora's fishing (src/data/casindoraFishing.js): lake, river, estuary and sea spots off their banks, and holes
 * cut in frozen Frostmere. The banks' heights come with the data, since the continent's ground streams in later.
 */
export function buildCasindoraFishing(world) {
  fishKit(world);
  world.fishSpots ||= [];
  const holes = world.models.arctic?.iceHoles;
  CAS_FISH_SPOTS.forEach((f, i) => {
    const ice = f.water === 'ice';
    if (ice && holes) {
      world.putAt(holes[i % holes.length], f.x, f.z, i * 1.9, 1, { y: f.y });
      world.circle(f.x, f.z, 0.9);
    }
    addFishSpot(
      world,
      {
        id: f.id,
        kind: f.kind,
        site: ice ? 'ice' : f.water === 'sea' ? 'sea' : `cas-${f.water}`,
        look: ice ? 'ice' : f.kind,
        title: f.title,
        catches: [...f.catches],
        x: f.x,
        z: f.z,
        standX: f.standX,
        standZ: f.standZ,
        standY: f.standY,
        serverId: f.id,
        reach: ice ? 2.6 : 3,
        run: ice ? 0.45 : f.water === 'sea' ? 1.2 : 0.9,
        from: ice ? -0.22 : f.water === 'sea' ? 0.8 : 0,
      },
      ice ? f.y + 0.12 : f.y
    );
  });
}

/** Groves west of Oakhollow. Decorative trees stay out of these circles. */
export const WOOD_GROVES = [
  { type: 'birch', x: 50, z: 74, r: 9, count: 5 },
  { type: 'oak', x: 48, z: 63, r: 9, count: 4 },
  { type: 'maple', x: 43, z: 54, r: 9, count: 4 },
];

function nearPath(world, x, z, r) {
  return world.nearPath(x, z, r);
}

function buildWoods(world) {
  const nodes = [];
  const variants = {};
  const treeGroup = (type, seed) => {
    const key = type + (seed % 2);
    if (!variants[key]) {
      const kind = type === 'oak' ? 'green' : type;
      variants[key] = {
        full: partsToGroup(world, buildOak(seed + 3, kind)),
        stump: partsToGroup(world, buildWoodStump(type, seed + 3)),
      };
    }
    const full = variants[key].full.clone(true);
    const stump = variants[key].stump.clone(true);
    stump.visible = false;
    return { full, stump };
  };
  const taken = [];
  for (const grove of WOOD_GROVES) {
    let placed = 0;
    for (let rad = 0; rad <= grove.r && placed < grove.count; rad += 1.25) {
      const steps = rad < 0.2 ? 1 : Math.max(6, Math.round(rad * 2.6));
      for (let k = 0; k < steps && placed < grove.count; k++) {
        const a = (k / steps) * Math.PI * 2 + 0.4;
        const x = grove.x + Math.cos(a) * rad;
        const z = grove.z + Math.sin(a) * rad;
        if (x < 6 || z < 6 || x > 138 || z > 138) continue;
        const h = ground(world, x, z);
        if (h < 1 || h > 7.5) continue;
        if (world.data.slope[world.idx(x, z)] > 1.2) continue;
        if (nearPath(world, x, z, 1.8)) continue;
        const zn = world.zoneAt(x, z);
        if (zn === ZONE.TOWN || zn === ZONE.WATER || zn === ZONE.LAKE || zn === ZONE.FARM || zn === ZONE.GATE || zn === ZONE.MINE) continue;
        if (!world.free(x, z, 1.7)) continue;
        if (taken.some((s) => Math.hypot(s.x - x, s.z - z) < 3.2)) continue;
        let stand = null;
        for (let t = 0; t < 8; t++) {
          const ang = Math.atan2(TOWN.z - z, TOWN.x - x) + t * 0.75;
          const sx = x + Math.cos(ang) * 1.6;
          const sz = z + Math.sin(ang) * 1.6;
          const sh = ground(world, sx, sz);
          if (sh < 0.9 || sh > 8 || Math.abs(sh - h) > 1.05) continue;
          if (!world.playable(sx, sz)) continue;
          stand = { x: sx, z: sz };
          if (t === 0) break;
        }
        if (!stand) continue;
        const { full, stump } = treeGroup(grove.type, placed + grove.x);
        const root = new THREE.Group();
        root.position.set(x, h, z);
        root.rotation.y = hashAngle(placed * 3 + grove.x);
        root.scale.setScalar(0.68);
        root.add(full, stump);
        world.group.add(root);
        world.circle(x, z, 0.48);
        world.occupy(x, z, 1.55);
        const node = {
          id: `${grove.type}${placed}`,
          serverId: `tree_${grove.type}_${placed}`,
          type: grove.type,
          x,
          z,
          y: h,
          standX: stand.x,
          standZ: stand.z,
          root,
          full,
          dead: stump,
          baseScale: 0.68,
          ready: true,
          respawnT: 0,
          pop: 0,
        };
        nodes.push(node);
        taken.push(node);
        placed++;
      }
    }
  }
  world.treeNodes = nodes;
  world.woodGroves = WOOD_GROVES;
}

function buildDeepwellMine(world) {
  const nodes = world.rockNodes || [];
  const { x: cx, z: cz } = SAND_MINE;
  DEEPWELL_SPOTS.forEach((spot, i) => {
    nodes.push(addRock(world, spot.type, cx + spot.dx, cz + spot.dz, DEEPWELL_ORE_BASE + i, cx, cz));
  });
  world.rockNodes = nodes;
}

function dressRunePit(world, o, site) {
  if (!site.pit || !site.center) return;
  const cx = o.x + site.center[0];
  const cz = o.z + site.center[1];
  const entranceX = cx - 10;
  const entranceZ = cz;
  world.place(buildMineFrame(), entranceX, ground(world, entranceX, entranceZ), entranceZ, Math.PI / 2, 1.05);
  world.place(buildMineCart(), cx + 5.5, ground(world, cx + 5.5, cz + 5.5), cz + 5.5, -0.45, 0.9);
  world.place(buildOrePile(), cx - 4.8, ground(world, cx - 4.8, cz + 5.8), cz + 5.8, 0.25, 0.95);
  for (const [dx, dz] of [[-8, -6], [-8, 6], [7, -7], [8, 7]]) {
    world.torch(cx + dx, cz + dz, 0x9f7cff);
  }
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.2;
    const r = 9 + (k % 3) * 0.55;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    world.rock(x, z, world.rng, true);
  }
  world.occupy(cx, cz, 11);
  world.lightSpots.push({ x: cx, y: ground(world, cx, cz) + 2.2, z: cz, color: 0x7652d6 });
}

function buildZoneMines(world) {
  const nodes = world.rockNodes || [];
  let i = 80;
  for (const site of ZONE_MINES) {
    const tile = TILES.find((t) => t.kind === site.kind);
    if (!tile) continue;
    const o = originOf(tile);
    const cx = site.center ? o.x + site.center[0] : o.x + 72;
    const cz = site.center ? o.z + site.center[1] : o.z + 72;
    dressRunePit(world, o, site);
    for (const [lx, lz] of site.spots) {
      nodes.push(addRock(world, site.type, o.x + lx, o.z + lz, i, cx, cz));
      i += 1;
    }
  }
  world.rockNodes = nodes;
}

/** A sheep on its spot: a gathering node like a rock or a tree, its fleece `full` and its shorn self `dead`. */
function addSheep(world, { id, type, x, z }) {
  const parts = sheepParts(type);
  const seed = textSeed(id) % 9973;
  const y = ground(world, x, z);
  const full = partsToGroup(world, parts.full);
  const dead = partsToGroup(world, parts.shorn);
  dead.visible = false;
  const head = partsToGroup(world, parts.head);
  head.position.set(...parts.headAt);
  const tail = partsToGroup(world, parts.tail);
  tail.position.set(...parts.tailAt);
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = hashAngle(seed);
  // No two alike: each a little bigger or smaller than the next.
  const baseScale = 0.94 + (seed % 13) * 0.012;
  root.scale.setScalar(baseScale);
  root.add(full, dead, head, tail);
  world.group.add(root);
  world.circle(x, z, 0.55);
  world.occupy(x, z, 1.5);
  return {
    id, serverId: id, type, kind: 'shear', x, z, y, standX: x + SHEAR_REACH, standZ: z, root, full, dead, head, tail, seed, yaw: root.rotation.y, baseScale,
    ready: true, respawnT: 0, pop: 0, flinch: 0,
  };
}

/** How far from the middle of a sheep a hunter kneels to shear it. */
export const SHEAR_REACH = 1.12;

function buildFlocks(world) {
  world.sheepNodes = SHEEP_SPOTS.map((s) => addSheep(world, s));
}

/** Where to kneel to shear a sheep: the side the hunter walked up on, or the nearest open side of it. */
export function shearStand(world, n, px, pz) {
  const a0 = Math.atan2(pz - n.z, px - n.x);
  for (let k = 0; k < 9; k++) {
    const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.7;
    const x = n.x + Math.cos(a) * SHEAR_REACH;
    const z = n.z + Math.sin(a) * SHEAR_REACH;
    if (world.canStep?.(x, z, n.y) === false || Math.abs(ground(world, x, z) - n.y) > 0.6) continue;
    return { x, z };
  }
  return { x: n.x + Math.cos(a0) * SHEAR_REACH, z: n.z + Math.sin(a0) * SHEAR_REACH };
}

/** Sheep past this many metres are not drawn: a flock is small, and there are many of them. */
const SHEEP_VIEW = 95;

function updateFlocks(world, dt, game, T) {
  const P = game?.player?.pos;
  for (const n of world.sheepNodes || []) {
    const near = !P || Math.hypot(P.x - n.x, P.z - n.z) < SHEEP_VIEW;
    n.root.visible = near;
    if (!near) continue;
    const pose = sheepPose(n.seed, T);
    // Held for the shears it stands still, head up; a clip makes it start.
    n.held = Math.max(0, (n.held || 0) - dt);
    const k = n.held > 0 ? 0.25 : 1;
    n.head.rotation.set(pose.pitch * k, pose.turn * k, 0);
    n.tail.rotation.set(0.25, 0, pose.tail);
    n.flinch = Math.max(0, n.flinch - dt * 4);
    n.root.rotation.y = n.yaw + pose.sway * k + Math.sin(n.flinch * 18) * n.flinch * 0.07;
  }
}

export function buildGatherSites(world) {
  world.retypeRock = (node, type) => retypeRock(world, node, type);
  buildMine(world);
  buildDeepwellMine(world);
  buildZoneMines(world);
  buildLake(world);
  buildRiver(world);
  buildIceHoles(world);
  buildWoods(world);
  buildFlocks(world);
}

/** Seconds of World 1's clock in which each fishing spot leaps once, and how long a leap lasts. */
export const FISH_JUMP_SLOT = 7;
export const FISH_JUMP_DUR = 0.85;

/**
 * The leap of a fishing spot at world time T, if a fish is in the air: which fish, which way, and how far through.
 * It is read from World 1's clock and the spot's id alone, so every screen sees the same fish leap at the same
 * moment, the same way, and a hunter walking up mid-leap sees it mid-leap. Each slot of the clock has one leap,
 * at a time within it its dice choose.
 */
export function fishJumpAt(s, T) {
  if (!s?.catches?.length || !Number.isFinite(T)) return null;
  const k = Math.floor(T / FISH_JUMP_SLOT);
  const R = seededRng(textSeed(`leap:${s.serverId || s.id}`), k);
  const start = k * FISH_JUMP_SLOT + R() * (FISH_JUMP_SLOT - FISH_JUMP_DUR - 0.25);
  const id = s.catches[Math.floor(R() * s.catches.length)];
  const ang = R() * Math.PI * 2;
  const u = (T - start) / FISH_JUMP_DUR;
  if (u < 0 || u >= 1) return null;
  return { k, u, id, dx: Math.cos(ang), dz: Math.sin(ang) };
}

/** This spot's own leaping fish model (a light copy sharing the catch's mesh), so two spots never fight over one. */
function jumperOf(world, s, id) {
  s.jumpers = s.jumpers || {};
  let model = s.jumpers[id];
  if (!model) {
    const base = world.jumpers?.[id];
    if (!base) return null;
    model = base.clone();
    model.visible = false;
    s.jumpers[id] = model;
  }
  const parent = s.site === 'charter' ? world.fishingCharter.group : world.group;
  if (parent && model.parent !== parent) parent.add(model);
  return model;
}

/** Per-frame life for the sites: fish spot shaders, leaping fish, rock pop-in. `T` is World 1's clock. */
export function updateGatherSites(world, dt, t, game, T = worldSeconds()) {
  if (world.fishMats) {
    // The shimmer on World 1's clock, the same on every screen.
    for (const mat of Object.values(world.fishMats)) mat.uniforms.uTime.value = T % 3600;
  }
  if (world.fishSpots && game?.player) {
    const P = game.player.pos;
    for (const s of world.fishSpots) {
      const near = Math.hypot(P.x - s.x, P.z - s.z) < 26;
      if (!near) {
        if (s.jump) {
          s.jump.model.visible = false;
          s.jump = null;
        }
        continue;
      }
      const leap = fishJumpAt(s, T);
      let j = s.jump;
      if (j && leap?.k !== j.k) {
        // Back in the water (or the next leap already begun): the splash where it lands.
        const off = s.run + s.from;
        const ox = s.x + j.dx * off;
        const oz = s.z + j.dz * off;
        j.model.visible = false;
        game.fx.ring(ox, s.y + 0.06, oz, 0xbfeaff, 8, 1.6, 0.07, 0.5);
        game.fx.burst(ox, s.y + 0.1, oz, [0xbfeaff, 0xffffff], 5, 1.4, 0.06, 0.4, -4, 0.5);
        s.jump = j = null;
      }
      if (leap && !j) {
        const model = jumperOf(world, s, leap.id);
        if (!model) continue;
        const id = leap.id;
        s.jump = j = {
          k: leap.k,
          dx: leap.dx,
          dz: leap.dz,
          model,
          head: HEAD_DIR[id] ?? -1,
          spin: id === 'shrimp' ? 6 : 0,
          lift: s.site === 'ice' ? 1.15 : 0.95,
          scale: id === 'sturgeon' || id === 'tigershark' ? 0.7 : 0.85,
        };
        model.visible = true;
        // The splash it leaps out of, unless this screen only came near once it was well on its way.
        if (leap.u < 0.3) game.fx.burst(s.x + j.dx * s.from, s.y + 0.1, s.z + j.dz * s.from, [0xbfeaff, 0xffffff], 5, 1.6, 0.06, 0.4, -4, 0.5);
      }
      if (j && leap) {
        const u = leap.u;
        const off = s.run * u + s.from;
        const ox = s.x + j.dx * off;
        const oz = s.z + j.dz * off;
        const h = Math.sin(u * Math.PI) * j.lift;
        j.model.position.set(ox, s.y + h, oz);
        // The head leads: yaw it onto the travel direction, then nose up on the way out and down on the way in.
        const yaw = Math.atan2(j.dx, j.dz) - Math.PI / 2 + (j.head < 0 ? Math.PI : 0);
        j.model.rotation.set(0, yaw, j.head * Math.cos(u * Math.PI) * 0.9 + j.spin * u);
        j.model.scale.setScalar(j.scale);
      }
    }
  }
  world.worldTrees?.tick(dt, game);
  updateFlocks(world, dt, game, T);
  for (const list of [world.rockNodes, world.treeNodes, world.sheepNodes]) {
    if (!list) continue;
    for (const n of list) {
      if (!n.ready) {
        n.respawnT -= dt;
        if (n.respawnT <= 0) {
          n.ready = true;
          n.dead.visible = false;
          n.full.visible = true;
          n.pop = 0.0001;
          game.fx.burst(n.x, n.y + 0.7, n.z, [0xffe9a0, 0xffffff], 8, 1.4, 0.06, 0.7, -0.5, 0.8);
        }
      }
      if (n.pop > 0) {
        n.pop = Math.min(1, n.pop + dt * 3.2);
        const k = 1 - Math.pow(1 - n.pop, 3);
        const base = n.baseScale || 1;
        // A rock or a tree grows back up; a sheep was there all along and only fluffs out.
        const lo = n.kind === 'shear' ? 0.93 : 0.55;
        const s = lo + (1 - lo) * k + Math.sin(n.pop * Math.PI) * (n.kind === 'shear' ? 0.05 : 0.12);
        n.root.scale.setScalar(s * base);
        if (n.pop >= 1) {
          n.pop = 0;
          n.root.scale.setScalar(base);
        }
      }
    }
  }
}

/* ------------------------- guild-master gathering points ------------------------- */

/**
 * The balance document's `resources` on this screen: built-in rocks, trees and fishing spots the guild master took
 * away are hidden (and no longer block the way), and the ones added are built where World 1 put them. World 1 sends
 * the same edits to every hunter (server/world.js reconcileResources), so every screen draws the same points; their
 * ids are World 1's, so depletion and regrowth follow World 1 like any other node. Calling it again with new edits
 * puts back what is no longer removed and drops what is no longer added.
 */
export function applyResourcePoints(world, edits) {
  if (!world?.group) return;
  const st = (world.resourcePoints ||= { hidden: new Map(), custom: new Map() });
  const remove = new Set(edits?.remove || []);
  for (const [id, h] of st.hidden) {
    if (remove.has(id)) continue;
    setShown(h.node, true);
    for (const c of h.colliders) world.addCollider(c);
    (world[h.list] ||= []).push(h.node);
    st.hidden.delete(id);
  }
  for (const list of NODE_LISTS) {
    const arr = world[list] || [];
    for (let i = arr.length - 1; i >= 0; i--) {
      const n = arr[i];
      if (n.custom || !remove.has(n.serverId) || st.hidden.has(n.serverId)) continue;
      arr.splice(i, 1);
      setShown(n, false);
      st.hidden.set(n.serverId, { node: n, list, colliders: takeColliders(world, n) });
    }
  }
  const want = new Map((edits?.add || []).map((row) => [row.id, row]));
  for (const [id, c] of st.custom) {
    if (want.has(id) && JSON.stringify(want.get(id)) === c.key) continue;
    dropCustom(world, c);
    st.custom.delete(id);
  }
  for (const row of want.values()) {
    // A point on a continent this hunter has not been to is drawn when its ground is there (World.raise).
    if (st.custom.has(row.id) || (world.hasGround && !world.hasGround(row.x, row.z))) continue;
    const made = buildResourcePoint(world, row);
    if (made) st.custom.set(row.id, { ...made, key: JSON.stringify(row) });
  }
}

const NODE_LISTS = ['rockNodes', 'treeNodes', 'fishSpots', 'sheepNodes'];

function setShown(n, on) {
  if (n.root) n.root.visible = on;
  if (n.mesh) n.mesh.visible = on;
  n.hidden = !on;
}

/** The collision circles standing on a node's spot, taken out of the world (returned to put back). */
function takeColliders(world, n) {
  const out = [];
  for (const [k, list] of world.buckets) {
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      if (c.type !== 'c' || Math.abs(c.x - n.x) > 1e-6 || Math.abs(c.z - n.z) > 1e-6) continue;
      list.splice(i, 1);
      if (!out.includes(c)) out.push(c);
    }
    if (!list.length) world.buckets.delete(k);
  }
  return out;
}

const idSeed = (id) => {
  let h = 7;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
};

/** Where a hunter stands to work a point: open, walkable ground a step away, on the most level side. */
function standFor(world, x, z, dist) {
  const h = ground(world, x, z);
  let best = null;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const sx = x + Math.cos(a) * dist;
    const sz = z + Math.sin(a) * dist;
    if (world.playable && !world.playable(sx, sz)) continue;
    const dh = Math.abs(ground(world, sx, sz) - h);
    if (!best || dh < best.dh) best = { x: sx, z: sz, dh };
  }
  return best || { x: x + dist, z };
}

/** A tree of a woodcutting type, as the world draws it: [parts, scale]. */
function treeModel(world, type, seed) {
  const m = world.models || {};
  const pick = (list) => (Array.isArray(list) && list.length ? list[seed % list.length] : null);
  const named = { pine: m.pines, oak: m.oaks, birch: m.blossoms, maple: m.autumn, redwood: m.giants, palm: m.palms, mangrove: m.mangrove };
  const parts = pick(m.woodland?.[type]) || pick(named[type]) || (type === 'worldheart' ? m.worldheart : null);
  if (parts) return [parts, type === 'worldheart' ? 1 : 1.1];
  return [buildOak(seed + 3, type === 'oak' ? 'green' : type), 0.68];
}

/** Builds one added point on this screen, or null when it cannot be drawn (World 1 will not have it either). */
function buildResourcePoint(world, row) {
  const seed = idSeed(row.id);
  if (row.kind === 'ore') {
    const stand = standFor(world, row.x, row.z, 1.45);
    // addRock faces its stand point towards (cx, cz): put that a step past the chosen side.
    const node = addRock(world, row.type, row.x, row.z, seed % 9973, stand.x * 2 - row.x, stand.z * 2 - row.z, row.id);
    node.id = row.id;
    node.custom = true;
    (world.rockNodes ||= []).push(node);
    return { node, list: 'rockNodes' };
  }
  if (row.kind === 'tree') {
    const h = ground(world, row.x, row.z);
    const [parts, scale] = treeModel(world, row.type, seed);
    const full = partsToGroup(world, parts);
    const stump = partsToGroup(world, buildWoodStump(row.type, seed % 97 + 3));
    stump.visible = false;
    const root = new THREE.Group();
    root.position.set(row.x, h, row.z);
    root.rotation.y = hashAngle(seed % 997);
    root.scale.setScalar(scale);
    root.add(full, stump);
    world.group.add(root);
    world.circle(row.x, row.z, 0.48);
    const stand = standFor(world, row.x, row.z, 1.6);
    const node = {
      id: row.id, serverId: row.id, type: row.type, x: row.x, z: row.z, y: h,
      standX: stand.x, standZ: stand.z, root, full, dead: stump, baseScale: scale,
      ready: true, respawnT: 0, pop: 0, custom: true,
    };
    (world.treeNodes ||= []).push(node);
    return { node, list: 'treeNodes' };
  }
  if (row.kind === 'sheep') {
    if (!SHEEP[row.type]) return null;
    const node = addSheep(world, row);
    node.custom = true;
    (world.sheepNodes ||= []).push(node);
    return { node, list: 'sheepNodes' };
  }
  if (row.kind === 'fish') {
    if (!world.fishGeo) return null;
    const before = (world.fishSpots ||= []).length;
    const spot = addFishSpot(world, {
      kind: row.tool, site: 'res', look: row.tool, title: row.tool === 'net' ? 'Net fishing spot' : 'Pole fishing spot',
      catches: [...row.catches], x: row.x, z: row.z, standX: row.standX, standZ: row.standZ, standY: row.standY,
      serverId: row.id, reach: 3, run: 0.9, from: 0,
    }, row.y ?? WATER_Y);
    if (!spot || world.fishSpots.length === before) return null;
    spot.custom = true;
    return { node: spot, list: 'fishSpots' };
  }
  return null;
}

function dropCustom(world, c) {
  const n = c.node;
  (n.root || n.mesh)?.parent?.remove(n.root || n.mesh);
  takeColliders(world, n);
  const arr = world[c.list] || [];
  const i = arr.indexOf(n);
  if (i >= 0) arr.splice(i, 1);
}

