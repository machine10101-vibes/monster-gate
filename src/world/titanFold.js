import { addWoodFire } from './woodFire.js';
import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { FOLD, KING_SEAT, OGRE, TITAN_FOLD } from '../data/cyclopsKing.js';
import { SHAPE_GLSL, lin } from './denCraft.js';
import { buildWardedDen } from './wardedDen.js';
import {
  buildBoneHeap, buildBoulder, buildBoulderHeap, buildButcherBlock, buildCauldron, buildCreepers, buildEyeStone, buildFirePit,
  buildFleeces, buildFoldOutcrop, buildFootprint, buildGatePost, buildGiantBed, buildGiantClub, buildGiantRam, buildGreatHearth,
  buildGreatSpit, buildGreatTorch, buildHideFrame, buildHurdle, buildKingSeat, buildLootHeap, buildMeatRack, buildPaintedWall,
  buildRolledStone, buildSkullTotem, buildStraw, buildTitanRibs, buildTrough,
} from './foldProps.js';

/**
 * The Titan's Fold, the caves under Oneye Mesa where the Cyclops King keeps his herd (src/data/cyclopsKing.js and
 * CAS_DENS.titanfold in src/data/casindoraDens.js). Everything in it is built to a giant's measure:
 *
 *   the caves    pens of whole tree trunks with giant rams asleep in the straw, a pit of picked bones, the larder's
 *                hanging racks and cook-pots, the smokehouse's fires, heaps of throwing boulders round standing
 *                stones cut with the eye, painted walls, and the hoard of everything the giants have carried off
 *   the stones   a great round stone across the way out of each cave, rolled aside only when every giant of that
 *                cave is down
 *   the hearth   the King's seat of stacked boulders at the head of the last cave, a fire pit the size of a house
 *                before it with an ox on the spit, a black tarn behind
 */
const V = TITAN_FOLD;
const EYE = OGRE.eye;
const FIRE = 0xff9444;
const HEARTH = { x: KING_SEAT.x, z: KING_SEAT.z + 8.5 };

/** The caves at dusk, seen by their fires, and the King's cave, lit by his hearth. */
const MOOD = { fog: 0x1f1c22, bg: 0x0d0b10, near: 20, far: 82, sky: 0xcfc8da, ground: 0x66503e, hemi: 1.2, sun: 0xe2d6da, sunI: 0.62 };
const MOOD_KING = { fog: 0x33241a, bg: 0x140d0a, near: 30, far: 108, sky: 0xeed4b8, ground: 0x7e5638, hemi: 1.32, sun: 0xffdeb4, sunI: 0.95 };

/* ------------------------------------------------------------ what stands where ------------------------------------------------------------ */

/** Every model of the Fold, made once, the first time a hunter goes in. */
const makeModels = () => ({
  stones: [buildEyeStone(1, 7), buildEyeStone(2, 8.6), buildEyeStone(3, 10.5)],
  walls: [buildPaintedWall(1), buildPaintedWall(2)],
  heaps: [buildBoulderHeap(1), buildBoulderHeap(2)],
  boulders: [buildBoulder(1), buildBoulder(2), buildBoulder(3)],
  hurdles: [buildHurdle(1), buildHurdle(2)],
  trough: [buildTrough(1)],
  rams: [buildGiantRam(1), buildGiantRam(2)],
  straw: [buildStraw(1), buildStraw(2)],
  fleeces: [buildFleeces(1), buildFleeces(2)],
  bones: [buildBoneHeap(1), buildBoneHeap(2)],
  ribs: [buildTitanRibs(3)],
  racks: [buildMeatRack(1), buildMeatRack(2)],
  pot: [buildCauldron(1)],
  hides: [buildHideFrame(1), buildHideFrame(2)],
  totems: [buildSkullTotem(1), buildSkullTotem(2, 7.6)],
  loot: [buildLootHeap(1), buildLootHeap(2)],
  pits: [buildFirePit(1), buildFirePit(2)],
  torch: [buildGreatTorch(1), buildGreatTorch(2)],
  clubs: [buildGiantClub(1), buildGiantClub(2)],
  bed: [buildGiantBed(1)],
  block: [buildButcherBlock(1)],
  prints: [buildFootprint(1), buildFootprint(2)],
  post: [buildGatePost(1), buildGatePost(2)],
  outcrops: [1, 2, 3, 4, 5, 6].map((s) => buildFoldOutcrop(s)),
  creepers: [1, 2, 3].map((s) => buildCreepers(s)),
});
let models = null;
const M = () => (models ||= makeModels());

function dress(h) {
  const R = h.room;
  const m = M();
  let q = 0;
  /** One of `list`, a different one each time. */
  const next = (list) => list[q++ % list.length];
  const plain = (list, scale = 1, sink = 0.08, turn = 0) => (lx, y, lz, yaw) => h.put(next(list), lx, y - sink, lz, yaw + turn, scale);
  const pit = (s, tall = 1.9) => (lx, y, lz, yaw) => {
    h.put(next(m.pits), lx, y - 0.02, lz, yaw, s);
    addWoodFire(h.group, h.world.mats, h.OX + lx, y + 0.1 * s - 0.02, h.OZ + lz, yaw, 1.8 * s);
    h.lamp(lx, (0.42 + tall * 0.6) * s, lz, FIRE, 7 + tall * s * 2.4, 1.25);
  };
  const torch = (s = 1) => (lx, y, lz, yaw) => {
    h.put(next(m.torch), lx, y - 0.05, lz, yaw, s);
    h.fire(lx, y + 3.4 * s, lz, 1.15 * s, 1.5 * s, { r: 8.5, color: FIRE });
  };
  const bones = (s) => (lx, y, lz, yaw) => h.put(next(m.bones), lx, y - 0.1, lz, yaw, s);
  const loot = (s) => (lx, y, lz, yaw) => {
    h.put(next(m.loot), lx, y - 0.04, lz, yaw, s);
    h.halo(lx, y + 0.8, lz, 2.6 * s, 0xffd470, 0.14);
    h.lamp(lx, 1.6, lz, 0xffd070, 5, 0.6);
  };
  const rack = (smoke) => (lx, y, lz, yaw) => {
    h.put(next(m.racks), lx, y - 0.05, lz, yaw);
    if (!smoke) return;
    h.put(next(m.pits), lx, y - 0.04, lz, yaw, 0.55);
    addWoodFire(h.group, h.world.mats, h.OX + lx, y + 0.015, h.OZ + lz, yaw, 1);
    h.lamp(lx, 0.73, lz, FIRE, 6, 1.3);
  };
  const ram = (s) => (lx, y, lz, yaw) => {
    h.put(next(m.straw), lx, y + 0.01, lz, yaw, 1.5);
    h.put(next(m.rams), lx, y - 0.04, lz, yaw + 1.1, s);
  };
  const flat = { solid: 0, gap: 0 };

  /* the way in */
  for (const s of [-1, 1]) torch(0.95)(V.gate.x + s * 5, h.sample(V.gate.x + s * 5, V.gate.z - 3), V.gate.z - 3, 0);
  h.stand(R.door, Math.PI - 0.5, 1.5, 1.2, plain(m.boulders, 0.8));

  /* the Fold: pens down both sides with the flock asleep, the shepherds' fires by the way on */
  for (const a of [0.12, 0.62, 2.5, -2.72]) h.stand(R.fold, a, 2.5, 2, ram(1 + ((q % 3) * 0.08)), { solid: 1.7 });
  for (const a of [-0.24, 0.36, 0.92, 2.2, 2.84, -2.4]) h.stand(R.fold, a, 4.2, 1.7, plain(m.hurdles, 0.9, 0.08, Math.PI / 2), { solid: 1.2 });
  for (const a of [-1.0, -2.14]) h.stand(R.fold, a, 2.6, 1.5, pit(0.85));
  for (const a of [-0.66, -2.5]) h.stand(R.fold, a, 2, 1.5, plain(m.fleeces));
  h.stand(R.fold, 1.05, 3, 1.5, plain(m.trough, 1, 0.05, 0.3), { solid: 1.2 });
  h.stand(R.fold, 2.02, 3, 1.5, plain(m.trough, 1, 0.05, -0.3), { solid: 1.2 });
  for (const a of [-1.24, -1.9]) h.stand(R.fold, a, 1.4, 0.95, plain(m.totems));

  /* the Bone Pit */
  h.stand(R.bonepit, Math.PI, 3.2, 2.6, plain(m.ribs, 0.72, 0.25, 0.4), { solid: 2, gap: 0.6 });
  for (const a of [-2.4, -1.7, -0.95, 1.1, 1.75, 2.4]) h.stand(R.bonepit, a, 1.9, 1.7, bones(0.8 + (q % 3) * 0.16), { gap: 1.2 });
  h.stand(R.bonepit, -0.5, 1.4, 0.9, plain(m.totems));
  h.stand(R.bonepit, 0.72, 1.6, 0.9, torch(), { gap: 1 });
  h.stand(R.bonepit, -2.05, 1.5, 0.9, torch(), { gap: 0.6 });

  /* the Larder: racks round the wall, a cook-pot either side, the butcher's block */
  for (const a of [-0.62, -2.52, 0.86, 2.28, 1.12, 2.02]) h.stand(R.larder, a, 2.1, 1.9, rack(false), { solid: 1.6 });
  for (const a of [-0.24, Math.PI + 0.1]) h.stand(R.larder, a, 3.4, 2.1, (lx, y, lz, yaw) => {
    h.put(m.pot[0], lx, y - 0.05, lz, yaw, 1.02);
    addWoodFire(h.group, h.world.mats, h.OX + lx, y, h.OZ + lz, yaw, 1.9);
    h.lamp(lx, 0.99, lz, FIRE, 9, 1.3);
    h.motes(lx, y + 3.5, lz, { r: 1.3, rise: 3, n: 18, color: 0x8a7a66, size: 0.22, speed: 0.16, sway: 0.5 });
  });
  h.stand(R.larder, 2.72, 2.4, 1.5, plain(m.block));
  h.stand(R.larder, 0.5, 2, 1.5, plain(m.fleeces));
  for (const a of [-0.95, -2.2]) h.stand(R.larder, a, 1.6, 2, plain(m.hides), { solid: 1.6 });
  for (const a of [-1.22, -1.92]) h.stand(R.larder, a, 1.5, 0.95, torch());

  /* the Smokehouse */
  for (const a of [-1.6, -0.9, -0.1, 0.65, 1.5]) h.stand(R.smokehouse, a, 2.4, 1.8, rack(true), { solid: 1.5, gap: 1 });
  h.stand(R.smokehouse, 2.2, 3.2, 2.2, plain(m.bed, 0.8, 0.05, Math.PI), { solid: 1.6, gap: 0.8 });
  h.stand(R.smokehouse, -2.3, 1.4, 0.9, torch(), { gap: 0.8 });

  /* the Rockery: standing stones and boulders ready to throw, and the giants' own pictures on the wall between them */
  for (const a of [-0.5, -1.02, -2.14, -2.66, 0.5, 2.74]) h.stand(R.rockery, a, 2, 1.3, plain(m.stones, 0.94));
  for (const a of [0.02, 0.92, 2.24, -0.78, -2.4]) h.stand(R.rockery, a, 2.4, 1.8, plain(m.heaps));
  for (const a of [-1.24, -1.9]) h.stand(R.rockery, a, 2, 1.5, pit(0.85));
  for (const a of [1.2, 1.95]) h.stand(R.rockery, a, 1.6, 0.95, plain(m.totems));
  h.stand(R.rockery, 0.28, 1.5, 0.95, torch());
  h.stand(R.rockery, 3.02, 1.5, 0.95, torch());

  /* the Hoard */
  for (const a of [-1.9, -2.7, 2.7, 1.9, 1.1, -1.1]) h.stand(R.hoard, a, 2, 1.7, loot(0.84 + (q % 3) * 0.16), { gap: 1 });
  h.stand(R.hoard, Math.PI + 0.05, 2.6, 1.7, loot(1.25), { gap: 0.6 });
  for (const a of [-0.55, 0.6]) h.stand(R.hoard, a, 1.5, 0.9, torch(), { gap: 0.8 });

  /* the King's Hearth: his seat, his fire, and what a king has about him */
  buildSeat(h);
  for (const [a, k] of [[-0.42, 2], [-0.05, 1], [-2.72, 2], [-3.09, 1], [0.72, 0], [2.42, 0]]) h.stand(R.hearth, a, 2.3, 1.4, (lx, y, lz, yaw) => h.put(m.stones[k], lx, y - 0.1, lz, yaw));
  for (const a of [-0.24, -2.9, 0.34, 2.8]) h.stand(R.hearth, a, 2.8, 1.8, pit(1.05, 2.2));
  for (const s of [-1, 1]) {
    const by = (dx, dz, r, fn, more) => {
      const lx = KING_SEAT.x + s * dx;
      const lz = KING_SEAT.z + dz;
      if (h.claim(lx, lz, r, more)) fn(lx, h.sample(lx, lz), lz, s * -0.4);
    };
    by(9.6, 1.6, 1.9, bones(1.05));
    by(13.6, 4.6, 1.9, loot(1.1));
    by(17.6, 1.4, 2, plain(m.hides), { solid: 1.7 });
    by(8.2, 5.4, 0.9, plain([m.totems[1]]));
  }
  for (const a of [0.95, 2.18]) h.stand(R.hearth, a, 1.6, 0.95, torch(1.1));
  for (const a of [0.52, 2.62]) h.stand(R.hearth, a, 2.6, 1.8, plain(m.heaps, 0.95));

  /* down the ways between: a torch on each wall in turn, and the tracks of the herd's keepers */
  V.tunnels.forEach(([a, b, hw], t) => {
    const A = R[a];
    const B = R[b];
    const L = Math.hypot(B.x - A.x, B.z - A.z);
    const ux = (B.x - A.x) / L;
    const uz = (B.z - A.z) / L;
    for (let s = A.r + 5, k = 0; s < L - B.r - 3; s += 8, k++) {
      const side = (k + t) % 2 ? 1 : -1;
      const lx = A.x + ux * s - uz * side * (hw - 0.4);
      const lz = A.z + uz * s + ux * side * (hw - 0.4);
      if (h.claim(lx, lz, 0.5, { solid: 0.4, gap: 1.6 })) torch(0.8)(lx, h.sample(lx, lz), lz, 0);
    }
    for (let s = A.r - 4, k = 0; s < L - B.r + 5; s += 2.9, k++) {
      const side = k % 2 ? 0.8 : -0.8;
      const lx = A.x + ux * s - uz * side;
      const lz = A.z + uz * s + ux * side;
      if (h.isOpen(Math.floor(lx), Math.floor(lz))) h.put(m.prints[k % 2], lx, h.sample(lx, lz) - 0.005, lz, Math.atan2(ux, uz) + Math.PI + (side > 0 ? 0.12 : -0.12), 0.9);
    }
  });
  for (const [room, k] of [[R.fold, 0.75], [R.larder, 0.8], [R.rockery, 0.7], [R.bonepit, 0.45], [R.smokehouse, 0.6], [R.hoard, 0.55]]) h.shed(room.x, room.z, FIRE, room.r * 1.15, k);
  // Straw and gnawed bones about the floors: nothing a hunter trips on.
  for (const [room, n] of [[R.fold, 5], [R.larder, 3], [R.smokehouse, 2]]) for (let k = 0; k < n; k++) {
    const a = hash3(k, room.x, room.z, 7) * 6.283;
    const d = room.r * (0.25 + hash3(k, room.z, 3, 7) * 0.5);
    h.stand({ ...room, r: d }, a, 0, 1, (lx, y, lz, yaw) => h.put(next(m.straw), lx, y + 0.01, lz, yaw, 0.8 + (k % 3) * 0.3), flat);
  }
}

/** The King's seat and the great hearth before it. Nobody walks through either. */
function buildSeat(h) {
  const { x, z } = KING_SEAT;
  const y = h.sample(x, z + 4);
  h.one('titanfold-seat', buildKingSeat(), x, y - 0.15, z);
  for (let dx = -5.2; dx <= 5.21; dx += 1.3) for (let dz = -3.6; dz <= 1.61; dz += 1.3) h.solid(x + dx, z + dz, 0.9);
  h.hold(x, z, 8);
  h.one('titanfold-hearth', buildGreatHearth(), HEARTH.x, y - 0.1, HEARTH.z);
  h.one('titanfold-spit', buildGreatSpit(), HEARTH.x, y - 0.1, HEARTH.z);
  for (let k = 0; k < 14; k++) h.solid(HEARTH.x + Math.cos((k / 14) * 6.283) * 4.6, HEARTH.z + Math.sin((k / 14) * 6.283) * 4.6, 0.9);
  for (const s of [-1, 1]) h.solid(HEARTH.x + s * 6, HEARTH.z, 0.6);
  h.hold(HEARTH.x, HEARTH.z, 6.5, 3.2);
  addWoodFire(h.group, h.world.mats, h.OX + HEARTH.x, y + 0.24, h.OZ + HEARTH.z, 0.3, 5.9);
  h.lamp(HEARTH.x, y - h.sample(HEARTH.x, HEARTH.z) + 3.66, HEARTH.z, FIRE, 22, 1.7);
  h.halo(HEARTH.x, y + 3, HEARTH.z, 12, FIRE, 0.22, 0.3);
  h.lamp(x, 9, z + 2, 0xffb468, 13, 0.9);
  // A bowl of fire at each foot of the seat.
  for (const s of [-1, 1]) {
    h.put(M().torch[0], x + s * 6.9, y, z + 3, 0, 1.2);
    h.fire(x + s * 6.9, y + 4.08, z + 3, 1.5, 1.9, { r: 10, color: FIRE });
    h.solid(x + s * 6.9, z + 3, 0.7);
  }
}

/** What stands out of the rock: shoulders of it, creepers trailing over its edge, a picture, a club leant there. */
function walls(h, s) {
  const m = M();
  if (s.v > 0.9 && s.nz === 1 && s.h - s.base > 3.6 && s.n > 0.3 && s.n < 0.7 && h.isOpen(Math.floor(s.x) - 2, Math.floor(s.z) + 2) && h.isOpen(Math.floor(s.x) + 2, Math.floor(s.z) + 2) && s.room(s.x, s.z, 5)) h.put(m.walls[Math.floor(s.n * 991) % 2], s.x, s.base + 0.5, s.z + 0.62, 0, 0.8, -0.05);
  else if (s.n < 0.2 && s.room(s.x, s.z, 3.6)) h.put(m.outcrops[Math.floor(s.v * 6)], s.x + s.nx * 0.1, s.base - 0.2, s.z + s.nz * 0.1, s.yaw + (s.v - 0.5) * 0.5, 0.8 + ((s.n * 53) % 1) * 0.6);
  else if (s.n > 0.74 && s.h - s.base > 4 && s.room(s.x, s.z, 2.6)) h.put(m.creepers[Math.floor(s.v * 3)], s.x + s.nx * 0.56, s.h + 0.06, s.z + s.nz * 0.56, s.yaw, 0.85 + s.v * 0.6);
  else if (s.n > 0.5 && s.n < 0.54 && s.nz === 1 && s.room(s.x, s.z, 4)) h.put(m.clubs[Math.floor(s.v * 2)], s.x, s.base, s.z + 1.55, s.v - 0.5, 0.95);
}

/* ------------------------------------------------------------ the stone ------------------------------------------------------------ */

const C = Object.fromEntries(Object.entries({
  earth: 0x7a6048, pale: 0x9a8062, trod: 0xa88c6a, straw: 0xb88a4a, dust: 0x94877a, slab: 0x8c7d6b, slabLo: 0x6c6054, burnt: 0x4a403c, damp: 0x4c4338,
  a: 0x665a50, b: 0x7c6e5e, c: 0x57504a, d: 0x8a7860, silt: 0x3a4440,
}).map(([k, v]) => [k, lin(v)]));
const BEDS = [C.a, C.b, C.c, C.d, C.a, C.c];
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Trodden earth in the caves, straw in the fold, bone dust in the pit, flat slabs round the hearth; the mesa's dun rock in beds. */
function paint({ x, z, open, foot, wet, kind, up, way, n, patch }) {
  if (wet) return { tile: TILE.GRAVEL, rgb: C.silt, gain: 0.5 };
  if (!open) {
    const bed = Math.floor(up / 1.25 + patch * 2);
    const k = (0.84 + n * 0.1) * (1 + clamp01((up - 4) / 12) * 0.25);
    return { tile: TILE.STONE, rgb: mix3(BEDS[((bed % 6) + 6) % 6], BEDS[(((bed + 1) % 6) + 6) % 6], n * 0.6).map((c) => c * k), gain: 1.1 };
  }
  let tile = patch > 0.8 ? TILE.DIRT : TILE.PATH;
  let rgb = mix3(C.earth, C.pale, clamp01(patch * 1.4 - 0.3));
  if (kind === 'fold') {
    tile = TILE.PATH;
    rgb = mix3(rgb, C.straw, clamp01((patch + n * 0.2 - 0.3) * 2.6) * 0.75);
  } else if (kind === 'bonepit') {
    tile = patch > 0.6 ? TILE.GRAVEL : TILE.PATH;
    rgb = mix3(rgb, C.dust, 0.7);
  } else if (kind === 'rockery') {
    tile = TILE.STONE;
    rgb = mix3(C.slabLo, C.dust, patch);
  } else if (kind === 'hearth') {
    // The floor round the fire pit is baked black; the rest is flat slabs the King has worn smooth.
    const d = Math.hypot(x + 0.5 - HEARTH.x, z + 0.5 - HEARTH.z);
    tile = TILE.STONE;
    rgb = mix3(C.slabLo, C.slab, clamp01(patch * 1.3 - 0.1));
    if (d < 10) rgb = mix3(rgb, C.burnt, clamp01((10 - d) / 3.6 + (n - 0.5) * 0.4));
  }
  rgb = mix3(rgb, C.trod, 0.6 * Math.max(0, 1 - way / 3.2));
  if (foot) {
    tile = n > 0.6 ? TILE.GRAVEL : tile;
    rgb = mix3(rgb, C.damp, 0.55);
  }
  return { tile, rgb: rgb.map((c) => c * (0.82 + n * 0.08)), gain: 1.25 };
}

const STRAW_GLSL = `
  ${SHAPE_GLSL}
  /** One stalk to a cell, lying as it fell, in so many cells of all: the stalk, its shadow, and how pale it is. */
  vec3 straw(vec2 q, float many){
    vec2 g = floor(q); vec2 f = fract(q) - 0.5;
    float a = h21(g) * 6.2832; float half_ = 0.16 + 0.24 * h21(g + 3.1);
    f -= (vec2(h21(g + 5.7), h21(g + 8.3)) - 0.5) * (0.92 - half_ * 2.0);
    vec2 s = turned(a) * f; s.x += (s.y * s.y - 0.03) * (h21(g + 1.9) - 0.5) * 1.6;
    float here = step(h21(g + 11.3), many) * smoothstep(1.2, 0.5, fwidth(q.x) + fwidth(q.y));
    return vec3(step(abs(s.x), 0.021) * step(abs(s.y), half_), step(abs(s.x + 0.045), 0.03) * step(abs(s.y), half_), h21(g + 2.2)) * vec3(here, here, 1.0);
  }
`;

/** Over the stone: firelight that moves, beds and lichen in the rock, cracked earth, the hearth's slabs, and the eye on the Rockery's floor. */
const SKIN = `
  float flick = 0.6 + 0.4 * vn(vec2(uTime * 3.1 + floor(vW.x / 7.0) * 3.7, floor(vW.z / 7.0) * 2.3));
  col = vec3(1.0, 0.42, 0.1) * heat * flick * 0.05;
  if (kind > 0.5 && kind < 1.5) {
    float y = p.y + vn(vec2(p.x * 0.18, 3.0)) * 2.0 + vn(vec2(p.x * 1.1, 8.0)) * 0.3;
    float bed = floor(y / 0.95);
    float up = fract(y / 0.95);
    dark = 0.34 * h21(vec2(bed, 5.0)) + 0.44 * step(up, 0.1 + 0.14 * h21(vec2(bed, 2.0))) * step(0.22, vn(vec2(p.x * 0.8, bed)));
    dark = max(dark, 0.42 * smoothstep(1.1, 0.0, p.y));
    // Upright cracks through a bed, water run down from the edge, lichen in the damp of it.
    dark = max(dark, 0.5 * step(abs(fract(p.x * 0.45 + h21(vec2(bed, 1.0))) - 0.5), 0.035) * step(0.55, h21(vec2(bed, floor(p.x * 0.45)))));
    float run = smoothstep(0.62, 0.8, vn(vec2(p.x * 0.9, p.y * 0.06 + 4.0)));
    dark = max(dark, 0.3 * run);
    float lichen = smoothstep(0.6, 0.72, vn(p * vec2(0.55, 0.8) + 17.0) * 0.7 + vn(p * 2.6) * 0.3 + run * 0.08);
    col += vec3(0.05, 0.075, 0.02) * lichen * (0.6 + heat);
    dark = max(dark, 0.3 * lichen);
    col += vec3(0.035, 0.028, 0.02) * step(0.86, up) * step(0.45, vn(vec2(p.x * 0.9, bed + 20.0)));
  } else if (kind < 0.5) {
    float hall = smoothstep(27.0, 25.0, length(vW.xz - uHall));
    if (hall > 0.5) {
      // Slabs, no two alike, laid by hands that could lift them.
      vec2 a = plates(p * 0.36 + vec2(vn(p * 0.5), vn(p * 0.5 + 7.0)) * 0.3);
      dark = max(0.62 * step(a.x, 0.055), 0.3 * a.y);
      col += vec3(0.05, 0.04, 0.03) * step(0.055, a.x) * step(a.x, 0.1) * step(0.4, a.y);
      float crack = abs(vn(p * 0.9 + a.y * 30.0) - 0.5);
      dark = max(dark, 0.45 * step(crack, 0.016) * step(0.4, a.y) * smoothstep(0.48, 0.62, vn(p * 0.7 + a.y * 21.0)));
    } else {
      // Earth trodden hard and dried in plates.
      vec2 a = plates(p * 0.75 + vec2(vn(p * 0.9), vn(p * 0.9 + 4.0)) * 0.5);
      float dry = smoothstep(0.44, 0.62, vn(p * 0.15 + 33.0));
      dark = max(0.42 * step(a.x, 0.06) * dry, 0.14 * a.y * dry);
      dark = max(dark, 0.2 * smoothstep(0.6, 0.84, vn(p * 1.7)));
      // Straw trodden into the Fold's floor, thick in one place and thin in the next.
      float deep = smoothstep(18.0, 12.0, length(vW.xz - uFold)) * smoothstep(0.3, 0.6, vn(p * 0.3 + 5.0));
      if (deep > 0.0) {
        vec3 s = straw(p * 1.5, deep);
        vec3 t = straw(p.yx * 2.1 + 40.0, deep * 0.85);
        if (t.x > s.x) s = t;
        dark = max(dark * (1.0 - s.x), 0.3 * max(s.y, t.y) * (1.0 - s.x));
        col += mix(vec3(0.2, 0.125, 0.045), vec3(0.36, 0.25, 0.095), s.z) * s.x * (0.5 + 0.5 * heat);
      }
    }
    // The eye the giants have painted across the Rockery's floor, scuffed by their feet.
    vec2 e = (vW.xz - uRock);
    if (abs(e.x) < 13.0 && abs(e.y) < 9.0) {
      aa = max(length(dFdx(e)), length(dFdy(e))) * 0.8;
      float worn = vn(e * 0.8 + 3.0) * 0.5 + vn(e * 2.4) * 0.3 + vn(e * 8.0) * 0.2;
      float on = smoothstep(0.32, 0.48, worn) * (0.72 + 0.28 * smoothstep(0.4, 0.7, worn));
      float brush = (vn(e * 1.7 + 9.0) - 0.5) * 0.16;
      float r = length(e) + brush;
      // Two arcs that meet at the corners, and a slit of the same make stood on end.
      float lid = max(length(e - vec2(0.0, 5.0)), length(e + vec2(0.0, 5.0))) - 9.6 + brush;
      float slit = within(max(length(e - vec2(5.6, 0.0)), length(e + vec2(5.6, 0.0))) - 6.35 + brush * 0.4);
      vec2 g = vec2(e.x, e.y * 1.7);
      float past = (lid - 0.7) / 2.1;
      float rays = within(max(abs(ray(atan(g.y, g.x), length(g), 20.0, 0.0)) - 0.4 * (1.0 - past * 0.75), abs(past - 0.5) * 2.1 - 1.05));
      float pale = max(within(abs(lid) - 0.24), max(line(r, 3.55, 0.24), rays));
      float iris = within(r - 3.31);
      vec3 paint = mix(iris * mix(vec3(0.62, 0.3, 0.035), vec3(0.42, 0.09, 0.018), smoothstep(1.7, 2.5, r)), vec3(0.56, 0.44, 0.31), pale);
      // Strokes of the brush, out from the middle.
      paint *= 0.84 + 0.3 * vn(vec2(atan(e.y, e.x) * 14.0, r * 0.7));
      dark = max(dark, 0.7 * max(iris, pale) * on);
      col += paint * on * (1.0 - slit) * (0.4 + heat * 0.5) * (1.0 + 0.5 * pale);
      dark = max(dark, 0.86 * slit * (0.8 + 0.2 * on));
    }
  } else dark = 0.24 * step(0.6, vn(p * 1.8)) * step(0.45, vn(p * 0.4 + 30.0));
`;

/* ------------------------------------------------------------ the rolled stones ------------------------------------------------------------ */

/** One rolled stone: a post of piled rock either side of the way, and the great wheel of stone that shuts it. */
function ward(h, w, y) {
  const yaw = Math.atan2(w.nx, w.nz);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const span = w.half * 2 - 2.2;
  const R = span / 2 + 0.5;
  const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
  for (const side of [-1, 1]) {
    const [px, pz] = at(side * 5.3, -w.mouth);
    h.put(M().post[side > 0 ? 1 : 0], px, y - 0.2, pz, yaw + side * 0.12, 0.95);
    h.hold(px, pz, 1.7, 1.4);
    // A torch as tall as a giant's shoulder beside each post.
    const [fx, fz] = at(side * 7.7, -w.mouth - 1.2);
    if (h.claim(fx, fz, 0.9, { gap: 0 })) {
      h.put(M().torch[0], fx, y - 0.05, fz, 0, 0.95);
      h.fire(fx, y + 3.2, fz, 1.1, 1.5, { r: 9, color: FIRE });
    }
  }
  const frame = new THREE.Group();
  frame.name = `titanfold-gate-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  const wheel = h.model(buildRolledStone(R));
  wheel.name = 'titanfold-rolled-stone';
  wheel.position.y = R - 0.1;
  // The light in the eye, round the slit of it: it goes out when the last giant falls.
  const iris = new THREE.Shape().absarc(0, 0, R * 0.27, 0, Math.PI * 2);
  iris.holes.push(new THREE.Path().absellipse(0, 0, R * 0.05, R * 0.245, 0, Math.PI * 2, true));
  const eye = new THREE.Mesh(new THREE.ShapeGeometry(iris, 20), new THREE.MeshBasicMaterial({ color: EYE, fog: false, toneMapped: false, transparent: true, opacity: 0.2, depthWrite: false }));
  eye.position.z = -1.06;
  eye.rotation.y = Math.PI;
  wheel.add(eye);
  frame.add(wheel);
  h.group.add(frame);
  const travel = span + 1.6;
  return {
    frame,
    eye,
    /** `shut` 1 across the way, 0 rolled clear of it into the wall. */
    set(shut) {
      const d = (1 - shut) * travel;
      wheel.position.x = d;
      wheel.rotation.z = -d / R;
      eye.material.opacity = 0.2 + (1 - shut) * 0.55;
    },
  };
}

/** The Fold as one of Casindora's dens. `buildCasDen` is passed in (it imports this file). */
export function buildTitanFold(world, buildCasDen) {
  const middle = (id) => {
    const r = V.rooms.find((room) => room.id === id);
    return { value: new THREE.Vector2(V.ox + r.x, V.oz + r.z) };
  };
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: FOLD,
    mood: MOOD,
    moodBoss: MOOD_KING,
    dress,
    walls,
    paint,
    skin: { head: STRAW_GLSL, body: SKIN, uniforms: { uFold: middle('fold'), uRock: middle('rockery'), uHall: middle('hearth') } },
    ward,
    seat: { x: KING_SEAT.x, z: KING_SEAT.z + 5, hw: 9, hd: 14 },
    words: {
      opens: 'The great stone rolls aside',
      again: (name) => `${name}: its giants stand again, and the stone is rolled back.`,
      held: (name, left) => `The stone will not move. ${left} of the giants of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: EYE,
    dust: OGRE.dust,
    light: 0xffa050,
  });
}
