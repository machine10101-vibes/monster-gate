import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { CISTERN } from '../data/grandBosses.js';
import { CISTERN_DEN } from '../data/lowDens.js';
import { VIPER } from '../data/lowBosses.js';
import { buildCisternLand } from './cisternLand.js';
import { lightShafts, poolSheet, pourSheet } from './denCraft.js';
import { buildWardedDen } from './wardedDen.js';
import {
  buildBrickStack, buildCisternLitter, buildClutch, buildFireBowl, buildJars, buildKerb, buildPier, buildRoots, buildRubbleHeap, buildSandSlope, buildSerpent,
  buildShedSkin, buildShoring, buildSluiceGate, buildSluiceLeaf, buildSpout, buildVenomLamp, buildViperSeat, buildWindlass,
} from './cisternProps.js';

/**
 * The Dry Cistern, under the broken wellhead by the Oasis, which Nazreth's Dustvipers have drained (src/data/lowDens.js):
 *
 *   the basin    brick vaults and a floor of dried mud, light down the shaft of the old well
 *   the dig      where the Wellbreaker is taking the walls apart to find where the water went
 *   the arches   piers either side of the way, copper serpents between them, clutches in the warm sand
 *   the court    the Queen's coil laid out in tile, her seat wound out of copper, the last of the water behind it
 *   the wards    the sluices the builders hung, let down across the way and wound up when that hall's keepers are down
 */
const V = CISTERN_DEN;
const GREEN = 0x9ad43a;
const FIRE = 0xffa24a;
const BLUE = 0x48b8c0;
const SEAT = { x: 80, z: 42.6 };

/** The halls: warm brick, dust in the air. The Queen's own is greener, and darker at its edges. */
const MOOD = { fog: 0x3a2618, bg: 0x140c08, near: 24, far: 92, sky: 0xffe6c4, ground: 0x8a6040, hemi: 1.56, sun: 0xffe2b8, sunI: 1.1 };
const MOOD_QUEEN = { fog: 0x26301a, bg: 0x0a0e08, near: 30, far: 112, sky: 0xf0ecc4, ground: 0x6a7040, hemi: 1.58, sun: 0xfff0c0, sunI: 1.15 };

/** Every model of the Dry Cistern, made once, the first time a hunter goes in. */
const makeModels = () => ({
  piers: [1, 2, 3].map((s) => buildPier(s, 4.6 + s * 0.6)),
  stubs: [buildPier(4, 2.6), buildPier(5, 3.4)],
  spouts: [buildSpout(1), buildSpout(2)],
  serpents: [buildSerpent(1), buildSerpent(2, 4.4)],
  venom: [buildVenomLamp(1)],
  bowl: [buildFireBowl(1)],
  jars: [1, 2, 3].map((s) => buildJars(s)),
  windlass: [buildWindlass(1)],
  shoring: [buildShoring(1), buildShoring(2)],
  heaps: [buildRubbleHeap(1), buildRubbleHeap(2, 1.9), buildRubbleHeap(3, 1.3)],
  stacks: [buildBrickStack(1), buildBrickStack(2)],
  clutch: [1, 2, 3].map((s) => buildClutch(s)),
  skins: [buildShedSkin(1), buildShedSkin(2)],
  roots: [1, 2, 3].map((s) => buildRoots(s)),
  slopes: [1, 2, 3].map((s) => buildSandSlope(s)),
  kerbs: [1, 2, 3].map((s) => buildKerb(s)),
  litter: [1, 2, 3].map((s) => buildCisternLitter(s)),
  gate: [buildSluiceGate()],
  leaf: [buildSluiceLeaf()],
});
let models = null;
const M = () => (models ||= makeModels());

function dress(h) {
  const R = h.room;
  const m = M();
  const pours = [];
  const pools = [];
  let q = 0;
  /** One of `list`, a different one each time. */
  const next = (list) => list[q++ % list.length];
  const plain = (list, scale = 1, turn = 0) => (lx, y, lz, yaw) => h.put(next(list), lx, y - 0.04, lz, yaw + turn, scale);
  const square = (list, scale = 1) => (lx, y, lz) => h.put(next(list), lx, y - 0.04, lz, (q % 4) * 1.571, scale);
  const venom = (s = 1) => (lx, y, lz, yaw) => {
    h.put(m.venom[0], lx, y - 0.02, lz, yaw, s);
    h.fire(lx, y + 1.72 * s, lz, 0.8 * s, 1.1 * s, { ramp: 'grave', color: GREEN, r: 10, k: 1.05, sparks: 6 });
  };
  const bowl = (s = 1) => (lx, y, lz, yaw) => {
    h.put(m.bowl[0], lx, y - 0.02, lz, yaw, s);
    h.fire(lx, y + 1.28 * s, lz, 0.95 * s, 1.3 * s, { r: 12, k: 1.4, sparks: 8 });
  };
  const serpent = (s = 1) => (lx, y, lz, yaw) => {
    h.put(next(m.serpents), lx, y - 0.04, lz, yaw, s);
    h.halo(lx + Math.sin(yaw) * 0.5, y + 4.1 * s, lz + Math.cos(yaw) * 0.5, 1.2, GREEN, 0.14);
  };
  const clutch = (lx, y, lz, yaw) => {
    h.put(next(m.clutch), lx, y - 0.03, lz, yaw);
    h.lamp(lx, 0.8, lz, GREEN, 4.5, 0.6);
    h.halo(lx, y + 0.5, lz, 1.6, GREEN, 0.14, 0.15);
  };
  const spout = (lx, y, lz, yaw) => {
    h.put(next(m.spouts), lx, y - 0.04, lz, yaw);
    h.lamp(lx + Math.sin(yaw), 1, lz + Math.cos(yaw), BLUE, 5, 0.6);
  };
  /** The vent a run of sand comes down by, and the heap under it. */
  const sandfall = (lx, y, lz, yaw) => {
    h.put(next(m.slopes), lx, y - 0.04, lz, yaw, 1.05);
    pours.push({ x: h.OX + lx - Math.sin(yaw) * 0.4, y: y + 1.5, z: h.OZ + lz - Math.cos(yaw) * 0.4, yaw, w: 0.8, h: 4.6, out: 0.3 });
  };
  const set = (room, dx, dz, yaw, r, fn, more) => {
    const [lx, lz] = [room.x + dx, room.z + dz];
    if (h.claim(lx, lz, r, { gap: 0.9, ...more })) fn(lx, h.sample(lx, lz), lz, yaw);
  };
  /** Something with its back to a wall of a square hall: `side` 'n', 'e', 'w' or 's', `along` it from the middle, `inset` metres out from it. */
  const wall = (room, side, along, inset, r, fn, more) => {
    const [ux, uz, yaw] = { n: [0, -1, 0], s: [0, 1, Math.PI], e: [1, 0, -Math.PI / 2], w: [-1, 0, Math.PI / 2] }[side];
    const [ax, az] = ux ? [0, along] : [along, 0];
    let far = 2;
    while (far < room.r + 4 && h.isOpen(Math.floor(room.x + ax + ux * far), Math.floor(room.z + az + uz * far))) far += 0.25;
    set(room, ax + ux * (far - inset), az + uz * (far - inset), yaw, r, fn, more);
  };
  /** A hand of water left in a corner, kerbed: `s` metres either way. It lies on the metre grid, so its place is rounded to it. */
  const pool = (cx, cz, s) => {
    const [lx, lz] = [Math.round(cx), Math.round(cz)];
    if (!h.claim(lx, lz, s + 0.6, { gap: 0.8 })) return;
    const y = h.sample(lx, lz);
    for (let dz = -s; dz < s; dz++) for (let dx = -s; dx < s; dx++) pools.push({ x: h.OX + lx + dx, y: y + 0.14, z: h.OZ + lz + dz });
    for (let k = 0; k < 4; k++) for (let n = 0; n < s; n++) {
      const u = (n - (s - 1) / 2) * 2;
      const [c, d] = [Math.cos(k * Math.PI / 2), Math.sin(k * Math.PI / 2)];
      h.put(next(m.kerbs), lx + c * u + d * (s + 0.1), y, lz - d * u + c * (s + 0.1), k * (Math.PI / 2) + Math.PI, 1.25);
    }
    h.lamp(lx, 0.8, lz, BLUE, 6.5, 0.9);
    h.halo(lx, y + 0.6, lz, 2.4, BLUE, 0.14);
  };

  /* the way in */
  for (const s of [-1, 1]) bowl(0.95)(V.gate.x + s * 4.2, h.sample(V.gate.x + s * 4.2, V.gate.z - 3), V.gate.z - 3, 0);
  h.stand(R.door, 2.6, 1.2, 1.1, plain(m.jars, 0.8), { solid: 0.8, gap: 1.2 });

  /* the Dry Basin: the old well's own light falls in the middle of it */
  for (const [dx, dz] of [[-8.4, -8.4], [8.4, -8.4], [-8.4, 8.4], [8.4, 8.4]]) set(R.basin, dx, dz, 0, 1.2, square(m.piers), { solid: 1 });
  for (const a of [-7.6, 7.6]) wall(R.basin, 'n', a * 0.98, 0.9, 1.7, spout, { solid: 1.4 });
  wall(R.basin, 'e', -2, 1.8, 1.7, plain(m.windlass), { solid: 1.5 });
  wall(R.basin, 'e', 5.4, 1.4, 1.3, plain(m.jars), { solid: 1 });
  wall(R.basin, 'e', -9.6, 0.6, 1.6, sandfall, { solid: 1 });
  wall(R.basin, 'w', 7.4, 0.8, 1.6, sandfall, { solid: 1 });
  for (const [side, a] of [['n', -5], ['n', 5], ['s', -5.4], ['s', 5.4], ['e', 1.8], ['w', 2.4]]) wall(R.basin, side, a, 1.2, 0.8, bowl(0.95), { gap: 1.2 });
  for (const a of [-8.6, 8.8]) wall(R.basin, 's', a, 1.5, 1.2, plain(m.jars, 0.9), { solid: 0.9 });
  wall(R.basin, 'w', -8.4, 1.4, 1.3, plain(m.stacks), { solid: 1 });
  {
    const y = h.sample(R.basin.x, R.basin.z);
    const at = [h.OX + R.basin.x - 4, y, h.OZ + R.basin.z + 1];
    h.group.add(lightShafts([at[0] + 3, y + 24, at[2] - 7], [at[0], y - 0.3, at[2] + 1], [[1.7, 5, 0], [0.8, 2.6, 2.6], [0.6, 1.9, -3]], 0xffe2b0, 0.2, h.time, 'drycistern-daylight'));
    h.shed(R.basin.x - 4, R.basin.z + 1, 0xffd8a0, 8, 0.9);
    h.motes(R.basin.x - 4, y + 0.4, R.basin.z + 1, { r: 3.4, rise: 8, n: 34, color: 0xffe0a8, size: 0.05, speed: 0.05, sway: 0.9 });
  }

  /* the Wellbreaker's Dig */
  for (const a of [Math.PI, 2.45, -2.45, 1.75, -1.75]) h.stand(R.dig, a, 1.2, 1.9, plain(m.shoring), { solid: 1.4, gap: 0.8 });
  for (const a of [2.78, -2.1, 1.35, -1.3, 0.9]) h.stand(R.dig, a, 2, 1.6, plain(m.heaps), { solid: 1.2, gap: 0.8 });
  for (const a of [2.1, -2.8]) h.stand(R.dig, a, 1.6, 1.3, plain(m.stacks), { solid: 1, gap: 0.8 });
  for (const a of [1.54, -1.52, -2.72, 2.95]) h.stand(R.dig, a, 2.4, 0.9, bowl(0.95), { gap: 0.8 });

  /* the Hall of Arches */
  for (const dx of [-9, 9]) for (const dz of [-10.6, -3.6, 3.6, 10.6]) set(R.arches, dx, dz, 0, 1.3, square(m.piers, 1.08), { solid: 1.05 });
  for (const a of [-9.6, 9.6]) wall(R.arches, 'n', a, 0.9, 1.7, spout, { solid: 1.4 });
  for (const a of [-7.2, 0, 7.2]) wall(R.arches, 'w', a, 1.4, 1.2, serpent(1), { solid: 1 });
  for (const a of [-8, 8]) wall(R.arches, 'e', a, 1.4, 1.2, serpent(1), { solid: 1 });
  for (const [side, a] of [['w', -3.6], ['w', 3.6], ['e', -5], ['e', 5]]) wall(R.arches, side, a, 1.6, 1.3, clutch, { solid: 1 });
  for (const [side, a] of [['n', -5.4], ['n', 5.4], ['s', -5.4], ['s', 5.4]]) wall(R.arches, side, a, 1.3, 0.8, venom(1), { gap: 1.2 });
  for (const [side, a] of [['w', 11.4], ['e', -12]]) wall(R.arches, side, a, 1.3, 0.8, bowl(1), { gap: 1 });
  for (const a of [-11, 11]) wall(R.arches, 's', a, 0.7, 1.6, sandfall, { solid: 1 });
  set(R.arches, -5.6, 0.4, 0.6, 1.4, plain(m.skins), { solid: 0 });
  set(R.arches, 5.6, 7.4, 2.2, 1.4, plain(m.skins), { solid: 0 });

  /* Urnback's Pool: what water the tortoise has left, and the jars he was the size of once */
  for (const a of [0, 1.35, -1.35]) {
    const r = R.shell;
    pool(r.x + Math.cos(a) * (r.r - 3.4), r.z + Math.sin(a) * (r.r - 3.4), 2);
  }
  for (const a of [0.55, -0.55, 0.95, -0.95, 1.9, -1.9, 2.3]) h.stand(R.shell, a, 1.7, 1.4, plain(m.jars, 1.1), { solid: 1.1, gap: 0.8 });
  for (const a of [0.76, -0.75, 1.68, -1.66, 2.55, -2.45]) h.stand(R.shell, a, 1.5, 0.9, bowl(0.95), { gap: 0.8 });
  h.stand(R.shell, -2.2, 1.6, 1.3, square(m.stubs), { solid: 1 });

  /* the Serpent Court */
  buildSeat(h);
  for (const dx of [-14.4, 14.4]) for (const dz of [-14.4, -4.8, 4.8, 14.4]) set(R.court, dx, dz, 0, 1.5, square(m.piers, 1.25), { solid: 1.2 });
  for (const a of [-12.6, -4.2, 4.2, 12.6]) for (const side of ['w', 'e']) wall(R.court, side, a, 1.7, 1.4, serpent(1.2), { solid: 1.2 });
  for (const a of [-8.4, 0, 8.4]) for (const side of ['w', 'e']) wall(R.court, side, a, 1.5, 0.9, venom(1.2), { gap: 1.2 });
  for (const a of [-17, 17]) wall(R.court, 'n', a, 0.9, 1.8, spout, { solid: 1.5 });
  for (const a of [-12.6, 12.6]) wall(R.court, 'n', a, 1.4, 0.9, venom(1.2), { gap: 1.2 });
  for (const a of [-7.4, 7.4]) wall(R.court, 's', a, 1.4, 0.9, bowl(1.2), { gap: 1.2 });
  for (const a of [-11.6, 11.6]) wall(R.court, 's', a, 1.8, 1.3, clutch, { solid: 1 });
  for (const a of [-17.4, 17.4]) wall(R.court, 's', a, 0.7, 1.7, sandfall, { solid: 1 });
  for (const a of [-17.6, 17.6]) for (const side of ['w', 'e']) if (a > 0) wall(R.court, side, a, 1.6, 1.3, plain(m.jars), { solid: 1 });
  h.lamp(R.spring.x, 0.8, R.spring.z, BLUE, 14, 1.2);
  h.halo(R.spring.x, h.sample(R.court.x, R.court.z) + 0.8, R.spring.z, 7, BLUE, 0.12);

  for (const [room, k, color] of [[R.basin, 0.4, FIRE], [R.dig, 0.5, FIRE], [R.arches, 0.4, FIRE], [R.shell, 0.4, BLUE], [R.court, 0.4, GREEN], [R.court, 0.3, FIRE]]) h.shed(room.x, room.z, color, room.r * 1.15, k);
  for (const [room, n] of [[R.basin, 8], [R.dig, 7], [R.arches, 9], [R.shell, 6], [R.court, 9]]) for (let k = 0; k < n; k++) {
    const a = hash3(k, room.x, room.z, 9) * 6.283;
    const d = room.r * (0.25 + hash3(k, room.z, 3, 9) * 0.6);
    h.stand({ ...room, r: d }, a, 0, 0.6, (lx, y, lz, yaw) => h.put(next(m.litter), lx, y + 0.01, lz, yaw + k, 1 + (k % 3) * 0.25), { solid: 0, gap: 0 });
  }
  h.group.add(pourSheet(pours, 'sand', h.time, 'drycistern-sand'), poolSheet(pools, 'water', h.time, 'drycistern-pools'));
}

/** The Queen's seat, the last of the water behind it. Nobody walks through it. */
function buildSeat(h) {
  const { x, z } = SEAT;
  const y = h.sample(x, z + 8);
  h.one('drycistern-seat', buildViperSeat(), x, y - 0.06, z);
  for (let dx = -4.4; dx <= 4.41; dx += 1.1) for (let dz = -2.6; dz <= 3.4; dz += 1.2) h.solid(x + dx, z + dz, 0.9);
  h.hold(x, z, 6.4);
  h.lamp(x, 4, z + 4.5, GREEN, 11, 1);
  h.halo(x, y + 8, z + 1, 4, GREEN, 0.08, 0.1);
  h.motes(x, y + 1, z + 1, { r: 4.5, rise: 6, n: 30, color: 0xc8f070, size: 0.06, speed: 0.1, sway: 0.9 });
  const m = M();
  for (const s of [-1, 1]) {
    const [bx, bz] = [x + s * 7, z + 3.6];
    h.put(m.venom[0], bx, y - 0.03, bz, 0, 1.4);
    h.fire(bx, y + 2.4, bz, 1.1, 1.6, { ramp: 'grave', color: GREEN, r: 12, k: 1.2, sparks: 8 });
    h.solid(bx, bz, 1);
  }
}

/** What stands out of the walls: roots come down over the coping, sand banked at the foot. */
function walls(h, s) {
  const m = M();
  if (s.n < 0.1 && s.room(s.x, s.z, 3.8)) h.put(m.slopes[Math.floor(s.v * 3)], s.x + s.nx * 0.2, s.base - 0.1, s.z + s.nz * 0.2, s.yaw, 0.42 + ((s.n * 53) % 1) * 0.26);
  else if (s.n > 0.76 && s.h - s.base > 2.4 && s.room(s.x, s.z, 3)) h.put(m.roots[Math.floor(s.v * 3)], s.x + s.nx * 0.6, s.h, s.z + s.nz * 0.6, s.yaw, 0.7 + s.v * 0.35);
}

/** One sluice: a brick gateway with the winding wheel on it, and the leaf let down across the way under it. */
function ward(h, w, y) {
  const yaw = Math.atan2(w.nx, w.nz);
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
  const m = M();
  const frame = new THREE.Group();
  frame.name = `drycistern-gate-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  // The gateway stands apart from the leaf, so that it can step out of the camera's way.
  const arch = new THREE.Group();
  arch.name = 'drycistern-gateway';
  const [ax, az] = at(0, -w.mouth);
  arch.position.set(h.OX + ax, y, h.OZ + az);
  arch.rotation.y = yaw;
  arch.add(h.model(m.gate[0]));
  for (const side of [-1, 1]) {
    h.hold(...at(side * 5.4, -w.mouth), 1.6, 1.25);
    const [bx, bz] = at(side * 7.7, -w.mouth - 1.2);
    if (h.claim(bx, bz, 0.9, { gap: 0 })) {
      h.put(m.venom[0], bx, y - 0.02, bz, 0, 1);
      h.fire(bx, y + 1.72, bz, 0.8, 1.1, { ramp: 'grave', color: GREEN, r: 9 });
    }
  }
  const leaf = h.model(m.leaf[0]);
  leaf.scale.x = (w.half * 2 + 0.5) / 8.4;
  frame.add(leaf);
  h.group.add(frame, arch);
  h.halo(w.x - h.OX, y + 2.1, w.z - h.OZ, 2, GREEN, 0.16);
  return {
    frame,
    arch,
    top: 8.6,
    /** `shut` 1 the leaf down on its sill, 0 wound up out of the way. */
    set(shut) {
      leaf.position.y = shut >= 0.999 ? -0.05 : (1 - shut) * 5.2;
      leaf.visible = shut > 0.02;
    },
  };
}

/** The Dry Cistern as one of the game's dens. `buildCasDen` is passed in (it imports this file). */
export function buildDryCistern(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: CISTERN,
    mood: MOOD,
    moodBoss: MOOD_QUEEN,
    dress,
    walls,
    land: buildCisternLand,
    ward,
    seat: { x: SEAT.x, z: SEAT.z, hw: 8, hd: 6.4 },
    words: {
      opens: 'The sluice lifts',
      again: (name) => `${name}: its keepers stand again, and the sluice is down.`,
      held: (name, left) => `The sluice is down. ${left} of the keepers of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: VIPER.venom,
    dust: VIPER.dust,
    light: FIRE,
  });
}
