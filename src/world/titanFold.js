import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { FOLD, KING_SEAT, OGRE, TITAN_FOLD } from '../data/cyclopsKing.js';
import { buildWardedDen } from './wardedDen.js';

/**
 * The Titan's Fold, the caves under Oneye Mesa where the Cyclops King keeps his herd (src/data/cyclopsKing.js and
 * CAS_DENS.titanfold in src/data/casindoraDens.js). Everything in it is built to a giant's measure:
 *
 *   the caves    hurdles of whole tree trunks and troughs for the herd, a pit of picked bones, the larder's
 *                hanging racks and cook-pot, the smokehouse's fires, heaps of throwing boulders round standing
 *                stones cut with the eye, and the hoard of everything the giants have carried off
 *   the stones   a great round stone across the way out of each cave, rolled aside only when every giant of that
 *                cave is down
 *   the hearth   the King's seat of stacked boulders at the head of the last cave, a fire pit the size of a house
 *                before it, a black tarn behind
 */
const V = TITAN_FOLD;
const EYE = OGRE.eye;

/** Sand-coloured cave stone, trodden earth in the caves, straw in the fold. */
function tile({ kind, open, n, fine, x, z }) {
  if (kind === 'lake') return null;
  if (!open) return { tile: n > 0.5 ? TILE.STONE : TILE.DARK_STONE, rgb: [0.86 + n * 0.1, 0.7 + n * 0.08, 0.52 + n * 0.06] };
  if (kind === 'fold' && fine > 0.5) return { tile: TILE.FARMLAND, rgb: [0.98, 0.86, 0.5] };
  if (kind === 'bonepit') return { tile: fine > 0.55 ? TILE.GRAVEL : TILE.DIRT, rgb: [0.92, 0.86, 0.74] };
  if (kind === 'hearth') {
    // The floor round the fire pit is baked black; the rest is flat slabs the King has worn smooth.
    const d = Math.hypot(x + 0.5 - KING_SEAT.x, z + 0.5 - (KING_SEAT.z + 8.5));
    if (d < 6.5) return { tile: TILE.CINDER ?? TILE.ASH, rgb: [0.7, 0.6, 0.56] };
    return { tile: ((x >> 1) + (z >> 1)) % 3 === 0 ? TILE.STONE : TILE.COBBLE, rgb: [0.92 + n * 0.06, 0.78 + n * 0.06, 0.6 + n * 0.05] };
  }
  return { tile: fine > 0.62 ? TILE.GRAVEL : TILE.DIRT, rgb: [0.94 + n * 0.06, 0.8 + n * 0.06, 0.6 + n * 0.05] };
}

function stuff() {
  const L = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  return {
    stone: L(0x8a7862),
    stoneHi: L(0xa8947a),
    stoneDark: L(0x5c4e40),
    wood: L(0x5a4028),
    woodDark: L(0x3e2c1c),
    hide: L(0x7a5a3a, { side: THREE.DoubleSide }),
    fleece: L(0xe2d6b8),
    bone: L(0xe6dcc2),
    meat: L(0x9a3a2e),
    copper: L(0xc47234, { emissive: 0x2a1206 }),
    gold: L(0xe0b444, { emissive: 0x5a400c }),
    iron: L(0x54565e),
    straw: L(0xd8b860),
    clay: L(0xf2ecdc),
    // Fire and the painted eye are drawn in their own colour, whatever light falls on them.
    fire: new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false }),
    fireHi: new THREE.MeshBasicMaterial({ color: 0xffc84a, toneMapped: false }),
    fireDeep: new THREE.MeshBasicMaterial({ color: 0xd8400c, toneMapped: false }),
    eye: new THREE.MeshBasicMaterial({ color: EYE, toneMapped: false }),
    hideDark: L(0x4a3420, { side: THREE.DoubleSide }),
    moss: L(0x5a6a3a),
    soot: L(0x2a2420),
  };
}

function dressHall(room, h) {
  const { S, at, claim, facing, mesh, ring, scatter, light, geo, nearWall } = h;
  const box = geo.box;
  /** A boulder, or a heap of them. */
  const boulder = (lx, lz, s, q = 0) => {
    if (!claim(lx, lz, 0.8 * s, 0.7 * s)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(geo.cone, q % 2 ? S.stone : S.stoneHi, x, y + 0.55 * s, z, 1.7 * s, 1.3 * s, 1.5 * s, q * 1.3);
    mesh(box, S.stoneDark, x + 0.2 * s, y + 0.3 * s, z - 0.15 * s, 0.9 * s, 0.6 * s, 0.8 * s, q * 0.7, 0.2, 0.3);
    return true;
  };
  const rockPile = (lx, lz, s) => {
    if (!claim(lx, lz, 1.5 * s, 1.2 * s)) return false;
    const [x, y, z] = at(lx, lz);
    for (let k = 0; k < 7; k++) {
      const a = k * 2.3;
      const r = k < 4 ? 0.9 * s : 0.35 * s;
      const yy = k < 4 ? 0.45 : 1.15;
      mesh(geo.cone, k % 2 ? S.stone : S.stoneHi, x + Math.cos(a) * r, y + yy * s, z + Math.sin(a) * r, 1.3 * s, 1.0 * s, 1.3 * s, a, 0.3 * (k % 3), 0.2);
    }
    return true;
  };
  /** A standing stone, taller than a giant, with the eye cut in it and painted. */
  const standing = (lx, lz, tall, yaw) => {
    if (!claim(lx, lz, 1.2, 1.0)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(box, S.stone, x, y + tall / 2, z, 1.9, tall, 1.2, yaw, 0, 0.04);
    mesh(box, S.stoneHi, x, y + tall + 0.25, z, 1.5, 0.6, 1.0, yaw, 0, 0.1);
    const fx = Math.sin(yaw) * 0.63;
    const fz = Math.cos(yaw) * 0.63;
    mesh(box, S.clay, x + fx, y + tall * 0.68, z + fz, 1.3, 1.3, 0.06, yaw, 0, Math.PI / 4);
    mesh(box, S.eye, x + fx * 1.06, y + tall * 0.68, z + fz * 1.06, 0.74, 0.74, 0.06, yaw, 0, Math.PI / 4);
    mesh(box, S.stoneDark, x + fx * 1.12, y + tall * 0.68, z + fz * 1.12, 0.26, 0.5, 0.06, yaw);
    // Rings of white clay painted round it, footing stones, and moss up its shaded side.
    for (const k of [0.3, 0.42]) mesh(box, S.clay, x, y + tall * k, z, 1.96, 0.16, 1.26, yaw, 0, 0.04);
    mesh(box, S.moss, x - fx * 1.0, y + tall * 0.22, z - fz * 1.0, 1.5, tall * 0.4, 0.08, yaw, 0, 0.04);
    for (let k = 0; k < 4; k++) mesh(geo.rock, k % 2 ? S.stoneDark : S.stone, x + Math.cos(k * 1.6 + yaw) * 1.25, y + 0.3, z + Math.sin(k * 1.6 + yaw) * 1.25, 0.9, 0.7, 0.8, k);
    // Offerings at its foot: a skull and a bowl.
    mesh(geo.rock, S.bone, x + fx * 2.2, y + 0.3, z + fz * 2.2, 0.5, 0.5, 0.55, yaw);
    mesh(box, S.stoneDark, x + fx * 2.52, y + 0.34, z + fz * 2.52, 0.2, 0.2, 0.06, yaw);
    return true;
  };
  /** A hide scraped and stretched to dry on a frame of trunks, taller than a hunter. */
  const hideFrame = (lx, lz, yaw) => {
    if (!claim(lx, lz, 1.9, 1.2)) return false;
    const [x, y, z] = at(lx, lz);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (const side of [-1, 1]) mesh(geo.pipe, S.woodDark, x + c * side * 2.1, y + 2.6, z - s * side * 2.1, 0.34, 5.4, 0.34, 0, 0, side * -0.07);
    for (const yy of [0.7, 4.9]) mesh(geo.pipe, S.wood, x, y + yy, z, 0.26, 4.6, 0.26, yaw, 0, Math.PI / 2);
    mesh(box, S.hide, x, y + 2.8, z, 3.2, 3.5, 0.08, yaw);
    mesh(box, S.hideDark, x, y + 2.8, z, 1.5, 2.0, 0.1, yaw, 0, 0.3);
    // Thongs from the hide's corners to the frame.
    for (const [dx, dy, r] of [[-1.8, 4.3, 0.8], [1.8, 4.3, -0.8], [-1.8, 1.2, -0.8], [1.8, 1.2, 0.8]]) mesh(box, S.hideDark, x + c * dx, y + dy, z - s * dx, 0.7, 0.07, 0.07, yaw, 0, r);
    return true;
  };
  /** A totem: skulls of what the giants have eaten threaded on a trunk, horns and all, under a painted eye. */
  const totem = (lx, lz, yaw, tall = 6) => {
    if (!claim(lx, lz, 0.9, 0.7)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(geo.pipe, S.woodDark, x, y + tall / 2, z, 0.5, tall, 0.5);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    for (let k = 0; k < 3; k++) {
      const yy = y + 1.6 + k * 1.35;
      mesh(geo.rock, S.bone, x + fx * 0.3, yy, z + fz * 0.3, 0.86, 0.8, 0.9, yaw + k);
      mesh(box, S.soot, x + fx * 0.86, yy + 0.05, z + fz * 0.86, 0.3, 0.3, 0.1, yaw);
      for (const side of [-1, 1]) mesh(geo.spike, S.bone, x + fz * side * 0.75, yy + 0.4, z - fx * side * 0.75, 0.26, 0.9, 0.26, 0, 0, side * -0.9);
    }
    mesh(box, S.clay, x + fx * 0.3, y + tall + 0.2, z + fz * 0.3, 1.2, 1.2, 0.12, yaw, 0, Math.PI / 4);
    mesh(box, S.eye, x + fx * 0.38, y + tall + 0.2, z + fz * 0.38, 0.66, 0.66, 0.12, yaw, 0, Math.PI / 4);
    for (const side of [-1, 1]) mesh(box, S.hideDark, x + fz * side * 0.5, y + tall - 0.9, z - fx * side * 0.5, 0.12, 1.5, 0.3, yaw, 0, side * 0.2);
    return true;
  };
  /** What lies about on a giant's floor: straw, a hide for a rug, gnawed bones. Nothing a hunter trips on. */
  const litter = (lx, lz, q) => {
    if (!h.inHall(lx, lz) || !h.free(lx, lz, 0.3)) return false;
    const [x, y, z] = at(lx, lz);
    if (q % 3 === 0) {
      mesh(box, S.hide, x, y + 0.05, z, 3.4, 0.06, 2.4, q);
      mesh(box, S.hideDark, x, y + 0.07, z, 2.2, 0.06, 1.3, q + 0.3);
    } else if (q % 3 === 1) {
      for (let k = 0; k < 5; k++) mesh(box, S.straw, x + Math.cos(k * 1.9) * 0.7, y + 0.05, z + Math.sin(k * 1.9) * 0.7, 1.5, 0.07, 0.16, q + k * 1.1);
    } else {
      for (let k = 0; k < 3; k++) mesh(geo.pipe, S.bone, x + k * 0.4 - 0.4, y + 0.1, z + (k % 2) * 0.4, 0.14, 1.0 + k * 0.2, 0.14, q + k, Math.PI / 2, 0);
      mesh(geo.rock, S.bone, x + 0.6, y + 0.22, z - 0.4, 0.4, 0.4, 0.44, q);
    }
    return true;
  };
  /** A fire of whole logs on the floor. */
  const fire = (lx, lz, s = 1) => {
    if (!claim(lx, lz, 1.0 * s, 0.8 * s)) return false;
    const [x, y, z] = at(lx, lz);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      mesh(geo.cone, S.stone, x + Math.cos(a) * 1.1 * s, y + 0.25 * s, z + Math.sin(a) * 1.1 * s, 0.7 * s, 0.5 * s, 0.7 * s, a);
    }
    mesh(geo.pipe, S.soot, x, y + 0.04, z, 3.2 * s, 0.05, 3.2 * s);
    for (let k = 0; k < 4; k++) mesh(geo.pipe, k % 2 ? S.woodDark : S.soot, x, y + 0.3 * s, z, 0.3 * s, 2 * s, 0.3 * s, k * 1.6, Math.PI / 2 - 0.2, 0);
    mesh(geo.cone, S.fire, x, y + 0.95 * s, z, 1.0 * s, 1.5 * s, 1.0 * s);
    light(lx, lz, 2.6 * s, 0xff9a4a);
    return true;
  };
  /** A hurdle: two posts of whole trunks and three rails, a giant's sheep-fence. */
  const hurdle = (lx, lz, yaw) => {
    if (!claim(lx, lz, 1.7, 1.2)) return false;
    const [x, y, z] = at(lx, lz);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (const side of [-1, 1]) mesh(geo.pipe, S.woodDark, x + c * side * 1.7, y + 1.2, z - s * side * 1.7, 0.5, 2.4, 0.5);
    for (const yy of [0.6, 1.3, 2.0]) mesh(geo.pipe, S.wood, x, y + yy, z, 0.3, 3.8, 0.3, yaw, 0, Math.PI / 2);
    return true;
  };
  /** A trough hollowed out of a trunk, and a heap of fleeces. */
  const trough = (lx, lz, yaw) => {
    if (!claim(lx, lz, 1.4, 1.0)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(box, S.woodDark, x, y + 0.45, z, 3.2, 0.9, 1.2, yaw);
    mesh(box, S.straw, x, y + 0.92, z, 2.8, 0.1, 0.8, yaw);
    return true;
  };
  const fleeces = (lx, lz, q) => {
    if (!claim(lx, lz, 1.0, 0.8)) return false;
    const [x, y, z] = at(lx, lz);
    for (let k = 0; k < 3; k++) mesh(box, S.fleece, x + (k - 1) * 0.2, y + 0.2 + k * 0.36, z, 1.8 - k * 0.2, 0.36, 1.4 - k * 0.15, q + k * 0.5);
    return true;
  };
  /** A heap of picked bones with a skull or two and a rib cage standing out of it. */
  const bones = (lx, lz, s, q) => {
    if (!claim(lx, lz, 1.2 * s, 0.9 * s)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(geo.cone, S.bone, x, y + 0.4 * s, z, 2.2 * s, 0.9 * s, 2.0 * s, q);
    for (let k = 0; k < 5; k++) mesh(box, S.bone, x + (k - 2) * 0.32 * s, y + 0.9 * s, z, 0.1 * s, 1.5 * s, 0.9 * s, q, 0, (k - 2) * 0.12);
    mesh(box, S.bone, x + 0.9 * s, y + 0.5 * s, z + 0.6 * s, 0.6 * s, 0.5 * s, 0.6 * s, q * 2);
    mesh(geo.pipe, S.bone, x - 0.8 * s, y + 0.2 * s, z + 0.7 * s, 0.2 * s, 1.6 * s, 0.2 * s, q, Math.PI / 2, 0);
    // A horned skull lying on the heap, and a spine across it.
    mesh(geo.rock, S.bone, x - 0.5 * s, y + 0.95 * s, z - 0.5 * s, 0.9 * s, 0.8 * s, 1.0 * s, q);
    mesh(box, S.soot, x - 0.5 * s + Math.sin(q) * 0.55 * s, y + 1.0 * s, z - 0.5 * s + Math.cos(q) * 0.55 * s, 0.26 * s, 0.26 * s, 0.1 * s, q);
    for (const side of [-1, 1]) mesh(geo.spike, S.bone, x - 0.5 * s + Math.cos(q) * side * 0.7 * s, y + 1.4 * s, z - 0.5 * s - Math.sin(q) * side * 0.7 * s, 0.24 * s, 1.1 * s, 0.24 * s, 0, 0, side * -0.8);
    for (let k = 0; k < 6; k++) mesh(box, S.bone, x + 0.3 * s + k * 0.26 * s, y + 0.2 * s, z + 1.1 * s, 0.2 * s, 0.24 * s, 0.34 * s, q * 0.2);
    return true;
  };
  /** A drying rack of whole trunks with sides of meat hung from it. */
  const meatRack = (lx, lz, yaw, smoke = false) => {
    if (!claim(lx, lz, 1.8, 1.3)) return false;
    const [x, y, z] = at(lx, lz);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (const side of [-1, 1]) {
      mesh(geo.pipe, S.woodDark, x + c * side * 1.9, y + 2.2, z - s * side * 1.9, 0.36, 4.4, 0.36, 0, 0, side * 0.08);
    }
    mesh(geo.pipe, S.wood, x, y + 4.2, z, 0.3, 4.4, 0.3, yaw, 0, Math.PI / 2);
    for (let k = -1; k <= 1; k++) {
      const px = x + c * k * 1.1;
      const pz = z - s * k * 1.1;
      mesh(box, S.meat, px, y + 3.0, pz, 0.7, 1.9, 0.5, yaw);
      mesh(box, S.bone, px, y + 2.0, pz, 0.16, 0.5, 0.16, yaw);
    }
    if (smoke) {
      mesh(geo.cone, S.fire, x, y + 0.4, z, 0.7, 0.8, 0.7);
      light(lx, lz, 2, 0xff8a3a);
    }
    return true;
  };
  /** A cook-pot a hunter could stand in, on three stones over a fire. */
  const pot = (lx, lz) => {
    if (!claim(lx, lz, 2.2, 1.9)) return false;
    const [x, y, z] = at(lx, lz);
    for (let k = 0; k < 3; k++) mesh(geo.cone, S.stone, x + Math.cos(k * 2.1) * 1.5, y + 0.5, z + Math.sin(k * 2.1) * 1.5, 1.1, 1.0, 1.1);
    mesh(geo.cone, S.fire, x, y + 0.6, z, 1.2, 1.2, 1.2);
    mesh(geo.pipe, S.iron, x, y + 1.9, z, 3.6, 1.9, 3.6);
    mesh(geo.pipe, S.copper, x, y + 2.9, z, 3.8, 0.24, 3.8);
    mesh(geo.pipe, S.meat, x, y + 2.86, z, 3.2, 0.2, 3.2);
    mesh(geo.pipe, S.bone, x + 0.6, y + 3.3, z - 0.3, 0.2, 1.6, 0.2, 0, 0.3, 0.5);
    light(lx, lz, 3.4, 0xff9a4a);
    return true;
  };
  /** A heap of what the giants have carried off: coin, shields, a chest broken open. */
  const loot = (lx, lz, s, q) => {
    if (!claim(lx, lz, 1.3 * s, 1.0 * s)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(geo.cone, S.gold, x, y + 0.5 * s, z, 2.4 * s, 1.1 * s, 2.2 * s, q);
    mesh(geo.pipe, q % 2 ? S.copper : S.iron, x + 0.8 * s, y + 0.6 * s, z + 0.4 * s, 1.4 * s, 0.14, 1.4 * s, q, 0.9, 0.3);
    mesh(box, S.wood, x - 0.7 * s, y + 0.45 * s, z + 0.5 * s, 1.2 * s, 0.8 * s, 0.8 * s, q * 0.6, 0, 0.2);
    mesh(box, S.gold, x - 0.7 * s, y + 0.9 * s, z + 0.5 * s, 0.9 * s, 0.14, 0.6 * s, q * 0.6, 0, 0.2);
    // A shield stood against it with its boss, a helm, a sword stuck in the heap, coin spilled on the floor.
    mesh(geo.pipe, S.iron, x + 0.2 * s, y + 0.9 * s, z + 1.1 * s, 1.5 * s, 0.12, 1.5 * s, q, 1.2, 0);
    mesh(geo.rock, S.copper, x + 0.2 * s, y + 0.94 * s, z + 1.2 * s, 0.4 * s, 0.4 * s, 0.3 * s, q);
    mesh(geo.rock, S.iron, x - 0.2 * s, y + 1.15 * s, z - 0.2 * s, 0.6 * s, 0.6 * s, 0.6 * s, q);
    mesh(box, S.iron, x + 0.5 * s, y + 1.5 * s, z - 0.3 * s, 0.14 * s, 1.9 * s, 0.05, q, 0.2, 0.25);
    mesh(box, S.gold, x + 0.5 * s, y + 2.3 * s, z - 0.3 * s, 0.6 * s, 0.1 * s, 0.1, q, 0.2, 0.25);
    for (let k = 0; k < 6; k++) mesh(geo.pipe, S.gold, x + Math.cos(k * 1.1 + q) * (1.5 + (k % 3) * 0.3) * s, y + 0.05, z + Math.sin(k * 1.1 + q) * (1.5 + (k % 3) * 0.3) * s, 0.24, 0.05, 0.24);
    return true;
  };

  switch (room.dressed) {
    case 'foldway':
      ring(4, 1.4, (lx, lz, a, q) => (q % 2 ? boulder(lx, lz, 1.2, q) : fire(lx, lz, 0.7)), 0.4);
      break;
    case 'fold':
      // Pens along the east and west walls, a fire in the middle of each side, troughs between.
      ring(8, 3.2, (lx, lz, a) => hurdle(lx, lz, a + Math.PI / 2), 0.25);
      ring(4, 1.3, (lx, lz, a, q) => (q % 2 ? fleeces(lx, lz, q) : trough(lx, lz, a)), 0.8);
      for (const side of [-1, 1]) fire(room.x + side * 8, room.z - 1);
      scatter(4, (lx, lz, a, q) => boulder(lx, lz, 0.8 + (q % 3) * 0.3, q));
      ring(2, 1.0, (lx, lz, a) => totem(lx, lz, facing(lx, lz)), 2.2);
      scatter(8, (lx, lz, a, q) => litter(lx, lz, q));
      light(room.x, room.z, 4, 0xffb070);
      break;
    case 'bonepit':
      scatter(6, (lx, lz, a, q) => litter(lx, lz, 2 + q * 3));
      ring(8, 1.6, (lx, lz, a, q) => bones(lx, lz, 1 + (q % 3) * 0.35, q), 0.2);
      bones(room.x + 1, room.z - 1, 1.7, 3);
      ring(3, 1.0, (lx, lz) => fire(lx, lz, 0.7), 1.2);
      light(room.x, room.z, 3, 0xffa060);
      break;
    case 'larder':
      ring(8, 2.6, (lx, lz) => meatRack(lx, lz, facing(lx, lz) + Math.PI / 2), 0.25);
      for (const side of [-1, 1]) pot(room.x + side * 9.5, room.z + 0.5);
      ring(4, 1.2, (lx, lz, a, q) => (q % 2 ? fleeces(lx, lz, q) : boulder(lx, lz, 1.1, q)), 1.0);
      ring(4, 1.6, (lx, lz) => hideFrame(lx, lz, facing(lx, lz) + Math.PI / 2), 0.6);
      scatter(8, (lx, lz, a, q) => litter(lx, lz, q));
      light(room.x, room.z, 4, 0xffb070);
      break;
    case 'smokehouse':
      ring(6, 2.4, (lx, lz) => meatRack(lx, lz, facing(lx, lz) + Math.PI / 2, true), 0.3);
      meatRack(room.x, room.z, 0.6, true);
      light(room.x, room.z, 3, 0xff8a3a);
      break;
    case 'rockery': {
      // Standing stones cut with the eye round the wall, and the Hurlers' boulders heaped between them.
      for (let q = 0; q < 10; q++) {
        const a = (q / 10) * Math.PI * 2 + 0.3;
        const p = nearWall(room, a, q % 2 ? 2.6 : 3.4);
        if (!p) continue;
        if (q % 2) standing(p.lx, p.lz, 6 + (q % 3), facing(p.lx, p.lz));
        else rockPile(p.lx, p.lz, 1.1);
      }
      for (const side of [-1, 1]) fire(room.x + side * 9, room.z + 1);
      scatter(5, (lx, lz, a, q) => boulder(lx, lz, 1 + (q % 3) * 0.4, q));
      ring(2, 1.0, (lx, lz) => totem(lx, lz, facing(lx, lz), 7), 1.1);
      scatter(6, (lx, lz, a, q) => litter(lx, lz, q));
      light(room.x, room.z, 4, 0xffc070);
      break;
    }
    case 'hoard':
      ring(7, 1.8, (lx, lz, a, q) => loot(lx, lz, 1 + (q % 3) * 0.3, q), 0.2);
      loot(room.x - 1, room.z + 1, 1.6, 2);
      ring(3, 1.0, (lx, lz) => fire(lx, lz, 0.7), 1.4);
      light(room.x, room.z, 3, 0xffd070);
      break;
    case 'hearth': {
      // Standing stones and fires round the east, west and north walls (never across the way in).
      for (let q = 0; q < 12; q++) {
        const a = -Math.PI / 2 + ((q + 0.5) / 12 - 0.5) * Math.PI * 1.25;
        const p = nearWall(room, a, q % 2 ? 2.6 : 3.6);
        if (!p) continue;
        if (q % 2) standing(p.lx, p.lz, 9 + (q % 3), facing(p.lx, p.lz));
        else fire(p.lx, p.lz, 1.3);
      }
      for (const side of [-1, 1]) {
        bones(KING_SEAT.x + side * 9.5, KING_SEAT.z + 1.5, 1.6, side + 2);
        loot(KING_SEAT.x + side * 13, KING_SEAT.z + 4.5, 1.3, side + 3);
        totem(KING_SEAT.x + side * 7.4, KING_SEAT.z + 4.6, side * -0.5, 8);
        hideFrame(KING_SEAT.x + side * 17, KING_SEAT.z + 1, side * 0.9);
      }
      light(room.x, room.z + 4, 5, 0xffa050);
      light(room.x - 9, room.z + 4, 4, 0xffb070);
      light(room.x + 9, room.z + 4, 4, 0xffb070);
      break;
    }
    default:
      break;
  }
}

/** The King's seat: boulders stacked into a chair three times a hunter's height, tusks for arms, and the great hearth. */
function buildSeat(den, t, S) {
  const { OX, OZ, mesh, light, sample, world, geo, taken } = t;
  const box = geo.box;
  const tx = OX + KING_SEAT.x;
  const tz = OZ + KING_SEAT.z;
  const y = sample(tx, tz + 4);
  // A platform of flat stones, the seat, and its back of three standing slabs.
  mesh(box, S.stoneDark, tx, y + 0.35, tz, 12, 0.7, 7.5);
  mesh(box, S.stone, tx, y + 1.6, tz - 1.2, 5.6, 1.8, 4.2);
  mesh(box, S.fleece, tx, y + 2.56, tz - 0.9, 5.0, 0.16, 3.4);
  for (const side of [-1, 1]) {
    mesh(box, S.stoneHi, tx + side * 3.5, y + 2.6, tz - 1.2, 1.6, 3.8, 4.4, 0, 0, side * 0.05);
    // A tusk curving up from each arm, banded in copper.
    for (let k = 0; k < 5; k++) mesh(geo.cone, S.bone, tx + side * (3.5 + k * 0.16), y + 4.8 + k * 0.8, tz + 0.6 - k * 0.1, 0.75 - k * 0.12, 1.2, 0.75 - k * 0.12, 0, 0, side * -0.12 * k);
    mesh(geo.pipe, S.copper, tx + side * 3.55, y + 5.0, tz + 0.6, 0.9, 0.3, 0.9);
    mesh(box, S.stone, tx + side * 2.3, y + 6.2, tz - 3.4, 2.2, 9, 1.2, 0, 0, side * 0.07);
  }
  mesh(box, S.stoneHi, tx, y + 7.2, tz - 3.5, 2.8, 12, 1.3);
  // The eye, cut in the middle slab and painted.
  mesh(box, S.clay, tx, y + 10.4, tz - 2.82, 2.3, 2.3, 0.08, 0, 0, Math.PI / 4);
  mesh(box, S.eye, tx, y + 10.4, tz - 2.76, 1.4, 1.4, 0.08, 0, 0, Math.PI / 4);
  mesh(box, S.stoneDark, tx, y + 10.4, tz - 2.7, 0.44, 0.9, 0.08);
  // The hearth: a ring of boulders round a fire of whole trees, a spit across it.
  const hz = tz + 8.5;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    mesh(geo.cone, k % 2 ? S.stone : S.stoneHi, tx + Math.cos(a) * 4.6, y + 0.6, hz + Math.sin(a) * 4.6, 1.9, 1.3, 1.9, a);
    world.circle(tx + Math.cos(a) * 4.6, hz + Math.sin(a) * 4.6, 0.9);
  }
  for (let k = 0; k < 5; k++) mesh(geo.pipe, S.woodDark, tx, y + 0.6, hz, 0.7, 6.4, 0.7, k * 1.26, Math.PI / 2 - 0.16, 0);
  mesh(geo.pipe, S.soot, tx, y + 0.05, hz, 10.4, 0.06, 10.4);
  mesh(geo.cone, S.fire, tx, y + 2.4, hz, 3.4, 4.6, 3.4);
  mesh(geo.cone, S.fire, tx - 1.4, y + 1.5, hz + 0.9, 1.6, 2.6, 1.6);
  mesh(geo.cone, S.fire, tx + 1.5, y + 1.4, hz - 0.8, 1.5, 2.4, 1.5);
  // Furs thrown over the seat's back and arms, shields hung on the slabs, and skulls set along the platform's edge.
  mesh(box, S.hideDark, tx, y + 4.6, tz - 2.6, 5.2, 4.2, 0.3, 0, -0.12, 0);
  for (const side of [-1, 1]) {
    mesh(box, S.fleece, tx + side * 3.5, y + 4.56, tz - 1.2, 1.9, 0.2, 3.0);
    mesh(geo.pipe, S.iron, tx + side * 2.3, y + 7.2, tz - 2.74, 1.9, 0.14, 1.9, 0, Math.PI / 2, 0);
    mesh(geo.rock, S.copper, tx + side * 2.3, y + 7.2, tz - 2.6, 0.5, 0.5, 0.3);
    for (let k = 0; k < 3; k++) {
      mesh(geo.rock, S.bone, tx + side * (2.2 + k * 1.5), y + 1.0, tz + 3.3, 0.6, 0.55, 0.62, k);
      mesh(box, S.soot, tx + side * (2.2 + k * 1.5), y + 1.04, tz + 3.7, 0.2, 0.2, 0.06);
    }
  }
  for (const side of [-1, 1]) {
    mesh(geo.pipe, S.woodDark, tx + side * 5.6, y + 2.4, hz, 0.5, 4.8, 0.5, 0, 0, side * 0.1);
    world.circle(tx + side * 5.6, hz, 0.6);
  }
  mesh(geo.pipe, S.wood, tx, y + 4.6, hz, 0.32, 11.6, 0.32, 0, 0, Math.PI / 2);
  mesh(box, S.meat, tx, y + 4.5, hz, 3.6, 1.4, 1.3);
  world.circle(tx, hz, 3.2);
  den.lights.push({ x: tx, y: y + 6, z: hz, color: 0xff9a4a }, { x: tx, y: y + 9, z: tz + 1, color: 0xffb060 });
  light(KING_SEAT.x, KING_SEAT.z + 8.5, 6, 0xff9a4a);
  // Nobody walks through the seat.
  for (let dx = -5.2; dx <= 5.21; dx += 1.3) for (let dz = -3.6; dz <= 1.61; dz += 1.3) world.circle(tx + dx, tz + dz, 0.9);
  taken.push({ x: KING_SEAT.x, z: KING_SEAT.z, r: 8 }, { x: KING_SEAT.x, z: KING_SEAT.z + 8.5, r: 6.5 });
}

/** One rolled stone: a post of piled rock either side of the way, and the great wheel of stone that shuts it. */
function buildWard(group, w, y, S, G) {
  const frame = new THREE.Group();
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = Math.atan2(w.nx, w.nz);
  frame.name = `titanfold-gate-${w.crew}`;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const put = (parent, geo, mat, x, yy, z, sx, sy, sz, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, yy, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, 0, rz);
    parent.add(m);
    return m;
  };
  const span = w.half * 2 - 2.2;
  const R = span / 2 + 0.5;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) put(frame, G.ROCK_GEO, k % 2 ? S.stone : S.stoneHi, side * (span / 2 + 1.1) + hash3(k, side + 2, 1, 5) * 0.3, 0.9 + k * 1.7, 0.9, 2.3 - k * 0.2, 1.5, 2.3 - k * 0.2, k * 0.9, (hash3(k, side + 2, 2, 5) - 0.5) * 0.3);
    // A horned skull on top of each post, looking down the way, and a fire burning in a bowl before it.
    put(frame, G.ROCK_GEO, S.bone, side * (span / 2 + 1.1), 7.9, 0.6, 0.9, 0.8, 0.95);
    put(frame, box, S.soot, side * (span / 2 + 1.1), 7.95, 0.0, 0.3, 0.3, 0.1);
    for (const hs of [-1, 1]) put(frame, G.SPIKE_GEO, S.bone, side * (span / 2 + 1.1) + hs * 0.8, 8.4, 0.6, 0.26, 1.2, 0.26, 0, hs * -0.8);
    put(frame, G.ROCK_GEO, S.stoneDark, side * (span / 2 - 0.2), 0.5, -1.8, 1.0, 0.7, 1.0);
    put(frame, G.FLAME_GEO, S.fireDeep, side * (span / 2 - 0.2), 0.9, -1.8, 0.62, 1.5, 0.62);
    put(frame, G.FLAME_GEO, S.fire, side * (span / 2 - 0.2), 0.9, -1.8, 0.45, 1.8, 0.45);
    put(frame, G.FLAME_GEO, S.fireHi, side * (span / 2 - 0.2), 0.95, -1.8, 0.25, 1.1, 0.25);
  }
  // The stone: a wheel on edge across the way, with the eye cut in its face. It rolls off to the hunter's right.
  const roller = new THREE.Group();
  const wheelGeo = new THREE.CylinderGeometry(1, 1, 1, 14).toNonIndexed();
  wheelGeo.computeVertexNormals();
  const wheel = new THREE.Group();
  put(wheel, wheelGeo, S.stone, 0, 0, 0, R, 1.7, R, Math.PI / 2);
  put(wheel, wheelGeo, S.stoneHi, 0, 0, 0, R * 0.8, 1.9, R * 0.8, Math.PI / 2);
  put(wheel, wheelGeo, S.clay, 0, 0, -0.98, R * 0.5, 0.06, R * 0.5, Math.PI / 2);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    put(wheel, box, S.stoneDark, Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9, 0, 0.5, 0.9, 1.9, 0, a);
  }
  // Sixteen rays of clay painted out from the eye, a ring of red ochre round them, and old cuts in the stone.
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    put(wheel, box, S.clay, Math.cos(a) * R * (k % 2 ? 0.63 : 0.6), Math.sin(a) * R * (k % 2 ? 0.63 : 0.6), -0.98, R * (k % 2 ? 0.2 : 0.1), k % 2 ? 0.3 : 0.2, 0.06, 0, a);
  }
  put(wheel, wheelGeo, S.copper, 0, 0, -0.93, R * 0.78, 0.04, R * 0.78, Math.PI / 2);
  put(wheel, wheelGeo, S.stoneHi, 0, 0, -0.95, R * 0.72, 0.05, R * 0.72, Math.PI / 2);
  const eye = put(wheel, wheelGeo, new THREE.MeshBasicMaterial({ color: EYE, fog: false, toneMapped: false }), 0, 0, -1.02, R * 0.32, 0.06, R * 0.32, Math.PI / 2);
  put(wheel, box, S.stoneDark, 0, 0, -1.06, R * 0.1, R * 0.34, 0.06);
  wheel.position.y = R;
  roller.add(wheel);
  frame.add(roller);
  group.add(frame);
  const travel = span + 1.6;
  return {
    frame,
    eye,
    /** `shut` 1 across the way, 0 rolled clear of it into the wall. */
    set(shut) {
      const d = (1 - shut) * travel;
      roller.position.x = d;
      wheel.rotation.z = -d / R;
    },
  };
}

/** The Fold as one of Casindora's dens. `buildCasDen` is passed in (it imports this file). */
export function buildTitanFold(world, buildCasDen) {
  const den = buildWardedDen(world, buildCasDen, {
    def: V,
    kit: FOLD,
    hewn: false,
    tile,
    stuff,
    dressHall,
    tunnel({ cx, cz, ux, uz, hw, s }, t) {
      // Torches down both walls, turn about.
      const side = Math.floor(s / 14) % 2 ? 1 : -1;
      const px = cx - uz * side * (hw - 0.5);
      const pz = cz + ux * side * (hw - 0.5);
      if (t.prop(t.torch, px, pz, 0, 1.3, 0.4, 0.2)) t.light(px, pz, 2.6, 0xffa050);
    },
    buildSeat,
    buildWard,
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
  // The eye in a rolled stone is a flat disc: it does not spin.
  const update = den.update;
  den.update = (dt, at, game) => {
    update(dt, at, game);
    for (const w of den.wards) if (w.eye) w.eye.rotation.y = 0;
  };
  return den;
}
