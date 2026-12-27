import { VALE_QUARTERMASTERS } from '../data/valeGoods.js';
import { keepPainted } from '../engine/graphicsLoss.js';
import * as THREE from 'three';
import { ARENA_CENTRE, ARENAS, arenaBlocked, arenaById, arenaInside, arenaResolve, obstacleDistance } from '../data/arenas.js';
import { FIELD, FIELD_CENTRE, FIELD_SPAN } from '../data/battlefield.js';
import { buildVale, valeHeight } from './battlefield.js';
import { buildArena, dropArena } from './arenas/arena.js';
import { makeCutaway } from './cutaway.js';
import { FACE as WALL_FACE, standsHeight } from './arenas/shell.js';
import { worldSeconds } from './worldClock.js';

/** The ground set aside for the coliseums, stands and all. */
const SIZE = 60;
const OX = 1690;
const OZ = 790;

function paintBoard() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1a1422';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.strokeStyle = '#f4d58a';
  ctx.lineWidth = 28;
  ctx.strokeRect(18, 18, 988, 476);
  ctx.fillStyle = '#f4d58a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 92px Georgia';
  ctx.fillText('PVP SIGN UP', 512, 150);
  ctx.font = 'bold 50px Georgia';
  ctx.fillText('GILANTRE COLOSSEUM', 512, 232);
  ctx.font = 'bold 38px Georgia';
  ctx.fillText('1v1   ·   2v2   ·   3v3', 512, 294);
  // The battlefield musters here too (src/data/battlefield.js).
  ctx.fillStyle = '#9af2de';
  ctx.font = 'bold 50px Georgia';
  ctx.fillText('GLASSFALL VALE', 512, 384);
  ctx.font = 'bold 38px Georgia';
  ctx.fillText('5v5   ·   10v10', 512, 444);
  const texture = keepPainted(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Centered on the south approach, between the door and the east-west road.
 * The face stands vertical and points south, toward the hunter and the camera.
 */
export const COLOSSEUM_BOARD = { x: 446, z: 143.35 };
/** Where the vale's two quartermasters stand, either side of the board and a step in front of it. */
const QUARTERMASTER_STEP = 3.3;
const QUARTERMASTER_FRONT = 0.9;
const BOARD_POST = 2.35;

function buildBoard(group, x, z, floor, yaw = 0, tilt = 0) {
  const root = new THREE.Group();
  root.position.set(x, floor, z);
  root.rotation.order = 'YXZ';
  root.rotation.y = yaw;
  root.rotation.x = tilt;
  const wood = new THREE.MeshStandardMaterial({ color: 0x53331d, roughness: 0.85 });
  const gold = new THREE.MeshBasicMaterial({ color: 0xf4d58a });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.6, 0.28), wood);
  const left = post.clone();
  const right = post.clone();
  left.position.set(-BOARD_POST, 2.3, 0);
  right.position.set(BOARD_POST, 2.3, 0);
  const face = new THREE.MeshBasicMaterial({ map: paintBoard(), side: THREE.DoubleSide });
  const board = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.15, 0.16), face);
  board.position.set(0, 2.85, 0);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.22, 0.46), gold);
  cap.position.set(0, 4.55, 0);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.16, 0.4), gold);
  sill.position.set(0, 1.2, 0);
  const lamp = new THREE.PointLight(0xffc870, 8, 22, 2);
  lamp.position.set(0, 3.4, 1.2);
  root.add(left, right, board, cap, sill, lamp);
  group.add(root);
  return root;
}

/**
 * The five coliseums of the PvP events, all laid over the same ground (src/data/arenas.js): only one is ever up. The
 * one a match is drawn in is raised when World 1 names it (`raise`), so a hunter who never fights pays for none.
 */
export function buildColosseum(world) {
  const group = new THREE.Group();
  group.name = 'gilantre-colosseum';
  group.visible = false;
  // Worlds without a canvas (tests) still know the ground, only not how it looks.
  const time = { value: 0 };
  const cheer = { value: 0 };
  // The near side of the stands steps aside for the camera, so a hunter at their own gate sees the whole ground.
  const cut = makeCutaway(ARENA_CENTRE.y);
  let plan = ARENAS[0];
  let built = null;
  // Glassfall Vale, the battlefield (src/data/battlefield.js), is raised on ground of its own by the same hands.
  let weather = 'clear';
  let works = null;
  const { x: cx, y: floor, z: cz } = ARENA_CENTRE;
  const planOf = (id) => (id === FIELD.id ? FIELD : arenaById(id));
  const raise = (id = plan.id) => {
    const want = planOf(id);
    if (built?.id === want.id && (!want.field || built.weather === weather)) return built;
    if (built) dropArena(world, built, cut);
    plan = want;
    built = plan.field ? buildVale(world, time, weather) : buildArena(world, plan, time, cheer, cut);
    if (plan.field) built.tell(works);
    group.add(built.group);
    return built;
  };
  const inside = (x, z) => x >= OX && z >= OZ && x < OX + SIZE && z < OZ + SIZE;
  const inVale = (x, z) => Math.abs(x - FIELD_CENTRE.x) <= FIELD_SPAN / 2 && Math.abs(z - FIELD_CENTRE.z) <= FIELD_SPAN / 2;
  /** The layout that rules a place: the vale's on the vale's ground, the coliseum's on the sand. */
  const planAt = (x, z) => (inVale(x, z) ? FIELD : plan.field ? ARENAS[0] : plan);
  return {
    group, origin: { x: OX, z: OZ }, w: SIZE, d: SIZE,
    spawn: { x: cx, z: cz + 15.6 },
    get arena() { return plan.field ? { x: FIELD_CENTRE.x, z: FIELD_CENTRE.z } : { x: cx, z: cz }; },
    get plan() { return plan; },
    /** What throws light here: a shrine that burns too, for as long as it does. */
    get lights() {
      if (!built) return [];
      if (plan.field) return built.lights;
      const { lamps } = built.shrines;
      if (built.lit !== lamps) {
        built.lit = lamps;
        built.all = lamps.length ? [...lamps, ...built.lights] : built.lights;
      }
      return built.all;
    },
    /** Which coliseum stands here now; `raise` also builds it. */
    choose(id, sky = 'clear') {
      plan = planOf(id);
      weather = plan.field && sky === 'snow' ? 'snow' : 'clear';
      works = null;
    },
    /** What World 1 says of the vale's five works: whose colours fly on each standard, and whose are going up. */
    tellWorks(list) {
      works = list;
      if (plan.field && built?.tell) built.tell(list);
    },
    raise,
    /** Takes the coliseum down again and gives its memory back. */
    lower() {
      if (built) dropArena(world, built, cut);
      built = null;
    },
    /** The flat of the floor, and round it the stands, so the camera stays out of them. */
    heightAt(x, z) {
      if (inVale(x, z)) return valeHeight(x, z);
      if (!inside(x, z)) return 30;
      const out = Math.hypot(x - cx, z - cz) - WALL_FACE;
      return floor + (out < 0 ? 0 : standsHeight(out));
    },
    contains: (x, z) => inside(x, z) || inVale(x, z),
    /** Only what a hunter could not be pushed back out of: `resolve` slides them along everything else. */
    walkable: (x, z) => !arenaBlocked(planAt(x, z), x, z, -0.15),
    /** Keeps a hunter's feet out of what stands on the sand. */
    resolve: (pos, r) => arenaResolve(planAt(pos.x, pos.z), pos, r),
    /** Whether a shot at (x, z) has met a wall, a column or the ring itself. */
    stopsShot(x, z) {
      if (!inVale(x, z)) return Math.hypot(x - cx, z - cz) > WALL_FACE || plan.obstacles.some((o) => o.kind === 'tall' && obstacleDistance(o, x - cx, z - cz) < 0);
      const lx = x - FIELD_CENTRE.x, lz = z - FIELD_CENTRE.z;
      return !arenaInside(FIELD, x, z) || FIELD.near(lx, lz).some((o) => o.kind === 'tall' && obstacleDistance(o, lx, lz) < 0);
    },
    /** The crowd gets to its feet: `k` 0 to 1, dying away by itself. */
    roar(k = 1) { cheer.value = Math.max(cheer.value, k); },
    /** What World 1 says of a power shrine: which, its power, what it does now and for how many seconds. Nothing puts both out. */
    shrine(at, power, state, secs) { built?.shrines.tell(at, power, state, secs); },
    /** Called every frame while a coliseum is on screen. */
    update(dt, game = null, at = game?.player?.pos) {
      if (!group.visible) return;
      time.value = worldSeconds() % 4096;
      cheer.value *= Math.exp(-dt * 0.45);
      if (game?.sky && built) game.sky.denMood = built.mood;
      built?.shrines.tick(dt);
      built?.tick?.(dt, at);
      if (at && game?.camera && inside(at.x, at.z)) cut.aim(at, game.camera.position, dt);
    },
  };
}

export function buildColosseumSignUpBoard(world) {
  const group = new THREE.Group();
  group.name = 'gilantre-colosseum-signup-board';
  const { x, z } = COLOSSEUM_BOARD;
  const y = world.heightAt(x, z);
  const mesh = buildBoard(group, x, z, y, 0, 0);
  world.group.add(group);
  world.circle(x - BOARD_POST, z, 0.28);
  world.circle(x + BOARD_POST, z, 0.28);
  // The two companies' quartermasters stand either side of the board, each in their company's colours
  // (src/data/valeGoods.js). Talking to one opens their stores.
  world.extraFolk ||= [];
  world.npcSpots ||= {};
  const LOOKS = [
    { skin: 0xc98f66, hair: 0x2a2220, hairStyle: 'short', beard: true, tunic: 0xb02a22, sleeve: 0x3a3438, pants: 0x2a2428, boots: 0x1c1618, belt: true, seed: 31 },
    { skin: 0xe2b896, hair: 0xd8d2c4, hairStyle: 'long', tunic: 0x2f6fd8, sleeve: 0xc4d3e0, pants: 0x34465a, boots: 0x1e2630, belt: true, seed: 47 },
  ];
  VALE_QUARTERMASTERS.forEach((q, i) => {
    const spot = `vale-quartermaster-${i}`;
    const sx = x + (i ? 1 : -1) * QUARTERMASTER_STEP;
    world.npcSpots[spot] = { x: sx, z: z + QUARTERMASTER_FRONT };
    world.extraFolk.push({ id: `vale_quartermaster_${i}`, name: q.name, title: q.role, spot, yaw: 0, look: LOOKS[i], lines: [q.line], service: 'vale', vale: q.company, roam: null });
  });
  return { group, mesh, x, y, z };
}
