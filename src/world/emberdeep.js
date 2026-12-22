import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { CRUCIBLE, DEEP, EMBERDEEP, MAGMA } from '../data/magmaLord.js';
import { buildWardedDen } from './wardedDen.js';

/**
 * The Emberdeep, the fire halls under the caldera where the Magma Lord woke (src/data/magmaLord.js and
 * CAS_DENS.emberdeep in src/data/casindoraDens.js):
 *
 *   the halls     columns of cooled basalt, vents that burn, heaps of ash with charred bones in them, falls of
 *                 slag down the walls, a vault grown with brimstone, a garden of obsidian shards
 *   the curtains  a wall of fire across the way out of each hall, which dies only when every cinderkin of that
 *                 hall is down
 *   the crucible  a ring of standing basalt at the head of the last hall with the mountain's fire welling in it,
 *                 and a sea of fire behind
 */
const V = EMBERDEEP;
const FIRE = MAGMA.fire;

/** Black basalt throughout, cinder where it is hot, and channels of fire cut across the last hall's floor. */
function tile({ kind, open, n, fine, x, z }) {
  if (kind === 'magma') return null;
  if (!open) return { tile: n > 0.5 ? TILE.BASALT : TILE.OBSIDIAN ?? TILE.DARK_STONE, rgb: [0.62 + n * 0.1, 0.5 + n * 0.06, 0.5 + n * 0.06] };
  if (kind === 'ashpits') return { tile: TILE.ASH, rgb: [0.86 + n * 0.08, 0.84 + n * 0.08, 0.86 + n * 0.08] };
  if (kind === 'brimstone') return { tile: fine > 0.6 ? TILE.CINDER ?? TILE.ASH : TILE.BASALT, rgb: fine > 0.78 ? [1.0, 0.9, 0.42] : [0.86, 0.74, 0.62] };
  if (kind === 'obsidian') return { tile: TILE.OBSIDIAN ?? TILE.BASALT, rgb: [0.86, 0.8, 1.0] };
  if (kind === 'heart') {
    // Rings of cracked floor round the crucible glow; the rest is plates of basalt.
    const d = Math.hypot(x + 0.5 - CRUCIBLE.x, z + 0.5 - CRUCIBLE.z);
    if (d > 9 && d < 30 && Math.abs((d % 7) - 3.5) < 0.6 && (x * 7 + z * 13) % 5 !== 0) return { tile: TILE.LAVA, rgb: [1, 0.86, 0.7] };
    return { tile: ((x >> 1) + (z >> 1)) % 3 === 0 ? TILE.CINDER ?? TILE.ASH : TILE.BASALT, rgb: [0.9 + n * 0.06, 0.74 + n * 0.05, 0.7 + n * 0.05] };
  }
  return { tile: fine > 0.66 ? TILE.CINDER ?? TILE.ASH : TILE.BASALT, rgb: [0.86 + n * 0.08, 0.72 + n * 0.06, 0.68 + n * 0.06] };
}

function stuff() {
  const L = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const B = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
  return {
    basalt: L(0x3a3236, { emissive: 0x0c0808 }),
    basaltHi: L(0x574b4e, { emissive: 0x100a0a }),
    crust: L(0x221c1e, { emissive: 0x080404 }),
    ash: L(0x7c7478),
    bone: L(0x4a4440),
    glass: new THREE.MeshStandardMaterial({ color: 0x241a30, emissive: 0x1a0c2a, roughness: 0.15, metalness: 0.4 }),
    brim: L(0xe8c83a, { emissive: 0x4a3c08 }),
    // Fire is drawn in its own colour, whatever light falls on it: it is what the halls are seen by.
    fire: B(FIRE),
    fireHi: B(MAGMA.fireHi),
    fireDeep: B(MAGMA.fireDeep),
    white: B(MAGMA.white),
    iron: L(0x2e2c30, { emissive: 0x060404 }),
    curtain: new THREE.MeshBasicMaterial({ color: FIRE, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
    curtainHi: new THREE.MeshBasicMaterial({ color: MAGMA.fireHi, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
  };
}

function dressHall(room, h) {
  const { S, at, claim, facing, mesh, ring, scatter, light, geo, nearWall } = h;
  const box = geo.box;
  /** A column of cooled basalt: six-sided, in a cluster of three heights, fire in the cracks at its foot. */
  const column = (lx, lz, tall, w = 1.5) => {
    if (!claim(lx, lz, w * 0.9, w * 0.75)) return false;
    const [x, y, z] = at(lx, lz);
    const hex = h.hexGeo || (h.hexGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6));
    mesh(hex, S.basalt, x, y + tall / 2, z, w, tall, w);
    mesh(hex, S.basaltHi, x + w * 0.62, y + tall * 0.36, z + w * 0.3, w * 0.8, tall * 0.72, w * 0.8, 0.5);
    mesh(hex, S.crust, x - w * 0.5, y + tall * 0.25, z + w * 0.5, w * 0.7, tall * 0.5, w * 0.7, 1);
    mesh(hex, S.fireDeep, x, y + 0.1, z, w * 2.3, 0.2, w * 2.3);
    mesh(hex, S.fire, x, y + 0.13, z, w * 1.7, 0.22, w * 1.7);
    // Bands where the stone has split and the fire shows, a broken cap, a fourth short column and rubble at the foot.
    for (const k of [0.3, 0.55, 0.78]) mesh(hex, k === 0.55 ? S.fire : S.fireDeep, x, y + tall * k, z, w * 1.03, 0.16, w * 1.03);
    mesh(hex, S.basaltHi, x, y + tall + 0.2, z, w * 1.2, 0.4, w * 1.2, 0.3);
    mesh(hex, S.basalt, x - w * 0.3, y + tall * 0.14, z - w * 0.7, w * 0.6, tall * 0.28, w * 0.6, 0.8);
    for (let k = 0; k < 4; k++) mesh(geo.rock, k % 2 ? S.crust : S.basalt, x + Math.cos(k * 1.7 + tall) * w * 1.15, y + 0.25, z + Math.sin(k * 1.7 + tall) * w * 1.15, 0.7, 0.55, 0.7, k);
    return true;
  };
  /** A vent in the floor: a cone of crust with fire standing in its mouth. */
  const vent = (lx, lz, s = 1) => {
    if (!claim(lx, lz, 0.9 * s, 0.7 * s)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(geo.cone, S.crust, x, y + 0.5 * s, z, 2.2 * s, 1.0 * s, 2.2 * s);
    mesh(geo.pipe, S.fireDeep, x, y + 0.05, z, 3.6 * s, 0.06, 3.6 * s);
    mesh(geo.pipe, S.fire, x, y + 0.92 * s, z, 0.9 * s, 0.24 * s, 0.9 * s);
    for (let k = 0; k < 6; k++) mesh(geo.spike, k % 2 ? S.crust : S.basalt, x + Math.cos(k * 1.05) * 0.95 * s, y + 0.7 * s, z + Math.sin(k * 1.05) * 0.95 * s, 0.5 * s, (0.9 + (k % 3) * 0.3) * s, 0.5 * s, k, Math.sin(k * 1.05) * 0.3, -Math.cos(k * 1.05) * 0.3);
    mesh(geo.cone, S.fire, x, y + 1.7 * s, z, 0.7 * s, 1.5 * s, 0.7 * s);
    light(lx, lz, 2.6 * s, 0xff7a2a);
    return true;
  };
  /** A heap of ash, charred bones standing out of it. */
  const ashHeap = (lx, lz, s, q) => {
    if (!claim(lx, lz, 1.2 * s, 0.9 * s)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(geo.cone, S.ash, x, y + 0.45 * s, z, 2.6 * s, 1.0 * s, 2.4 * s, q);
    if (q % 2) for (let k = 0; k < 4; k++) mesh(box, S.bone, x + (k - 1.5) * 0.34 * s, y + 0.95 * s, z, 0.1 * s, 1.3 * s, 0.8 * s, q, 0, (k - 1.5) * 0.14);
    else mesh(geo.cone, S.fireDeep, x + 0.3 * s, y + 0.3 * s, z + 0.3 * s, 0.9 * s, 0.6 * s, 0.9 * s, q);
    return true;
  };
  /** A pool of the mountain's fire in the floor, a rim of cooled crust round it and a skin of it afloat. */
  const lavaPool = (lx, lz, s, q) => {
    if (!claim(lx, lz, 1.6 * s, 1.3 * s)) return false;
    const [x, y, z] = at(lx, lz);
    const hex = h.hexGeo || (h.hexGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6));
    mesh(hex, S.fireDeep, x, y + 0.06, z, 3.6 * s, 0.1, 3.0 * s, q);
    mesh(hex, S.fire, x, y + 0.09, z, 2.9 * s, 0.1, 2.3 * s, q + 0.3);
    mesh(hex, S.fireHi, x + 0.2 * s, y + 0.12, z, 1.4 * s, 0.1, 1.1 * s, q + 0.7);
    mesh(hex, S.crust, x - 0.6 * s, y + 0.15, z + 0.4 * s, 0.9 * s, 0.1, 0.6 * s, q);
    mesh(hex, S.crust, x + 0.8 * s, y + 0.15, z - 0.5 * s, 0.5 * s, 0.1, 0.4 * s, q + 1);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + q;
      mesh(geo.rock, k % 3 ? S.crust : S.basalt, x + Math.cos(a) * 1.85 * s, y + 0.22, z + Math.sin(a) * 1.55 * s, (0.8 + (k % 3) * 0.2) * s, 0.5 * s, 0.7 * s, k);
    }
    light(lx, lz, 1.6, 0xff6a1a);
    return true;
  };
  /** A crack in the floor with the fire showing in it: a hunter walks over it. */
  const crack = (lx, lz, q) => {
    if (!h.inHall(lx, lz) || !h.free(lx, lz, 0.3)) return false;
    let [x, y, z] = at(lx, lz);
    let a = q * 1.7;
    for (let k = 0; k < 5; k++) {
      const len = 1.1 + hash3(k, q, 3, 6) * 1.2;
      mesh(box, k % 2 ? S.fire : S.fireDeep, x + Math.sin(a) * len * 0.5, y + 0.035, z + Math.cos(a) * len * 0.5, 0.16, 0.05, len, a);
      x += Math.sin(a) * len;
      z += Math.cos(a) * len;
      a += (hash3(k, q, 4, 6) - 0.5) * 1.5;
    }
    return true;
  };
  /** Chains as thick as a hunter's arm hung from a hook of iron driven into a horn of basalt, a cage on the end. */
  const gibbet = (lx, lz, yaw) => {
    if (!claim(lx, lz, 1.0, 0.8)) return false;
    const [x, y, z] = at(lx, lz);
    const hex = h.hexGeo || (h.hexGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6));
    mesh(hex, S.basalt, x, y + 3.6, z, 1.3, 7.2, 1.3, 0, 0, 0.06);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    mesh(box, S.iron, x + fx * 1.1, y + 6.8, z + fz * 1.1, 0.24, 0.24, 2.4, yaw);
    for (let k = 0; k < 5; k++) mesh(box, S.iron, x + fx * 2.1, y + 6.4 - k * 0.5, z + fz * 2.1, k % 2 ? 0.34 : 0.12, 0.44, k % 2 ? 0.12 : 0.34, yaw);
    for (let k = 0; k < 6; k++) mesh(box, S.iron, x + fx * 2.1 + Math.cos(k * 1.05) * 0.6, y + 3.2, z + fz * 2.1 + Math.sin(k * 1.05) * 0.6, 0.1, 2.0, 0.1);
    for (const yy of [2.2, 4.2]) mesh(geo.pipe, S.iron, x + fx * 2.1, y + yy, z + fz * 2.1, 1.4, 0.14, 1.4);
    mesh(geo.rock, S.bone, x + fx * 2.1, y + 2.6, z + fz * 2.1, 0.5, 0.5, 0.5, yaw);
    return true;
  };
  /** A fall of slag down the wall: a tongue of fire from high up to a pool at its foot. */
  const slagFall = (lx, lz, yaw) => {
    if (!claim(lx, lz, 1.5, 1.2)) return false;
    const [x, y, z] = at(lx, lz);
    const bx = -Math.sin(yaw) * 1.3;
    const bz = -Math.cos(yaw) * 1.3;
    mesh(box, S.crust, x + bx, y + 5, z + bz, 3.2, 10, 1.6, yaw);
    mesh(box, S.fire, x + bx * 0.5, y + 5, z + bz * 0.5, 1.5, 10, 0.3, yaw);
    mesh(box, S.fireHi, x + bx * 0.42, y + 5, z + bz * 0.42, 0.6, 10, 0.3, yaw);
    mesh(geo.pipe, S.fire, x, y + 0.14, z, 3.0, 0.2, 2.6);
    mesh(geo.pipe, S.fireHi, x, y + 0.18, z, 1.5, 0.2, 1.3);
    mesh(box, S.white, x + bx * 0.36, y + 6.5, z + bz * 0.36, 0.22, 7, 0.3, yaw);
    // Lips of cooled crust either side of the fall, the spout it runs from, and the pool's rim.
    for (const side of [-1, 1]) mesh(box, S.basalt, x + bx * 0.6 + Math.cos(yaw) * side * 1.1, y + 5, z + bz * 0.6 - Math.sin(yaw) * side * 1.1, 0.7, 10, 0.9, yaw, 0, side * 0.03);
    mesh(box, S.basaltHi, x + bx * 0.5, y + 10.2, z + bz * 0.5, 3.0, 0.8, 1.8, yaw);
    for (let k = 0; k < 7; k++) mesh(geo.rock, k % 2 ? S.crust : S.basalt, x + Math.cos(k * 0.9) * 1.6, y + 0.25, z + Math.sin(k * 0.9) * 1.4, 0.8, 0.5, 0.7, k);
    mesh(geo.cone, S.fire, x, y + 0.7, z, 0.9, 1.1, 0.9);
    light(lx, lz, 3.4, 0xff6a1a);
    return true;
  };
  /** A growth of brimstone: yellow crystals round a smoking vent. */
  const brimstone = (lx, lz, s, q) => {
    if (!claim(lx, lz, 0.9 * s, 0.7 * s)) return false;
    const [x, y, z] = at(lx, lz);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + q;
      mesh(geo.cone, S.brim, x + Math.cos(a) * 0.5 * s, y + (0.5 + (k % 3) * 0.3) * s, z + Math.sin(a) * 0.5 * s, 0.6 * s, (1.0 + (k % 3) * 0.6) * s, 0.6 * s, a, (hash3(k, q, 1, 3) - 0.5) * 0.6, (hash3(k, q, 2, 3) - 0.5) * 0.6);
    }
    return true;
  };
  /** A shard of obsidian taller than a hunter, with fire caught in it. */
  const shard = (lx, lz, tall, q) => {
    if (!claim(lx, lz, 0.9, 0.7)) return false;
    const [x, y, z] = at(lx, lz);
    const oct = h.octGeo || (h.octGeo = new THREE.OctahedronGeometry(0.5, 0));
    mesh(oct, S.glass, x, y + tall * 0.45, z, 1.5, tall, 1.2, q, 0, (hash3(q, 1, 1, 4) - 0.5) * 0.5);
    mesh(oct, S.glass, x + 0.7, y + tall * 0.25, z + 0.4, 0.9, tall * 0.55, 0.8, q * 2, 0.2, 0.4);
    mesh(oct, S.fireDeep, x, y + tall * 0.42, z, 0.5, tall * 0.6, 0.4, q, 0, (hash3(q, 1, 1, 4) - 0.5) * 0.5);
    if (q % 3 === 0) light(lx, lz, 2, 0xff6a3a);
    return true;
  };

  switch (room.dressed) {
    case 'emberway':
      ring(4, 1.4, (lx, lz, a, q) => (q % 2 ? column(lx, lz, 4, 1.1) : vent(lx, lz, 0.7)), 0.4);
      break;
    case 'gallery':
      ring(8, 2.4, (lx, lz, a, q) => (q % 2 ? column(lx, lz, 6 + (q % 3)) : vent(lx, lz)), 0.3);
      scatter(5, (lx, lz, a, q) => ashHeap(lx, lz, 0.8 + (q % 3) * 0.2, q * 2));
      for (const side of [-1, 1]) vent(room.x + side * 8, room.z - 1, 1.2);
      ring(2, 1.0, (lx, lz, a, q) => lavaPool(lx, lz, 1.1, q), 2.0);
      scatter(10, (lx, lz, a, q) => crack(lx, lz, q));
      light(room.x, room.z, 4, 0xff7a2a);
      break;
    case 'ashpits':
      scatter(6, (lx, lz, a, q) => crack(lx, lz, q + 20));
      ring(2, 1.0, (lx, lz) => gibbet(lx, lz, facing(lx, lz)), 0.6);
      ring(8, 1.6, (lx, lz, a, q) => ashHeap(lx, lz, 1 + (q % 3) * 0.35, q), 0.2);
      ashHeap(room.x + 1, room.z - 1, 1.6, 3);
      ring(3, 1.0, (lx, lz) => vent(lx, lz, 0.8), 1.2);
      light(room.x, room.z, 3, 0xff7a2a);
      break;
    case 'falls': {
      // Falls of slag down the east and west walls, columns between them.
      for (const a of [0.35, Math.PI - 0.35, -0.5, Math.PI + 0.5, 1.0, Math.PI - 1.0]) {
        const p = nearWall(room, a, 1.6);
        if (p) slagFall(p.lx, p.lz, facing(p.lx, p.lz));
      }
      ring(6, 3.2, (lx, lz, a, q) => (q % 2 ? column(lx, lz, 7 + (q % 3), 1.7) : vent(lx, lz, 1.1)), 1.3);
      scatter(4, (lx, lz, a, q) => ashHeap(lx, lz, 0.9, q * 2));
      ring(2, 1.0, (lx, lz, a, q) => lavaPool(lx, lz, 1.3, q + 3), 0.9);
      ring(2, 1.6, (lx, lz) => gibbet(lx, lz, facing(lx, lz)), 2.4);
      scatter(10, (lx, lz, a, q) => crack(lx, lz, q + 40));
      light(room.x, room.z, 4, 0xff7a2a);
      break;
    }
    case 'brimstone': {
      ring(12, 1.8, (lx, lz, a, q) => (q % 3 === 0 ? column(lx, lz, 7 + (q % 4), 1.6) : brimstone(lx, lz, 1.2 + (q % 3) * 0.4, q)), 0.2);
      for (const side of [-1, 1]) vent(room.x + side * 9, room.z + 1, 1.3);
      scatter(6, (lx, lz, a, q) => brimstone(lx, lz, 0.9 + (q % 3) * 0.3, q + 7));
      ring(2, 1.0, (lx, lz, a, q) => lavaPool(lx, lz, 1.2, q + 5), 2.1);
      scatter(10, (lx, lz, a, q) => crack(lx, lz, q + 60));
      light(room.x, room.z, 4, 0xffb040);
      break;
    }
    case 'obsidian':
      ring(8, 1.8, (lx, lz, a, q) => shard(lx, lz, 3.4 + (q % 3) * 1.4, q), 0.2);
      shard(room.x - 1, room.z + 1, 5.6, 3);
      ring(3, 1.0, (lx, lz) => vent(lx, lz, 0.7), 1.4);
      light(room.x, room.z, 3, 0xff7a4a);
      break;
    case 'heart': {
      // Great columns and vents round the east, west and north walls (never across the way in).
      for (let q = 0; q < 12; q++) {
        const a = -Math.PI / 2 + ((q + 0.5) / 12 - 0.5) * Math.PI * 1.25;
        const p = nearWall(room, a, q % 2 ? 2.6 : 3.6);
        if (!p) continue;
        if (q % 2) column(p.lx, p.lz, 11 + (q % 3), 2.1);
        else vent(p.lx, p.lz, 1.5);
      }
      for (const side of [-1, 1]) {
        shard(CRUCIBLE.x + side * 10.5, CRUCIBLE.z + 2, 6, side + 2);
        shard(CRUCIBLE.x + side * 13.5, CRUCIBLE.z + 5.5, 4.4, side + 4);
        gibbet(CRUCIBLE.x + side * 17, CRUCIBLE.z + 1, side * -1.2);
        lavaPool(CRUCIBLE.x + side * 20, CRUCIBLE.z + 9, 1.4, side + 2);
      }
      light(room.x, room.z + 4, 5, 0xff7a2a);
      light(room.x - 9, room.z + 4, 4, 0xff8a3a);
      light(room.x + 9, room.z + 4, 4, 0xff8a3a);
      break;
    }
    default:
      break;
  }
}

/** The crucible: a ring of standing basalt, each stone split with fire, round a well of the mountain's own. */
function buildSeat(den, t, S) {
  const { OX, OZ, mesh, light, sample, world, geo, taken } = t;
  const tx = OX + CRUCIBLE.x;
  const tz = OZ + CRUCIBLE.z;
  const y = sample(tx, tz + 4);
  const hex = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
  // The rim, the well and the fire that stands in it.
  mesh(hex, S.crust, tx, y + 0.5, tz, 11, 1.0, 9);
  mesh(hex, S.basaltHi, tx, y + 1.1, tz, 9.4, 0.5, 7.6);
  mesh(hex, S.fire, tx, y + 1.38, tz, 8, 0.1, 6.4);
  mesh(hex, S.fireHi, tx, y + 1.42, tz, 4.6, 0.1, 3.6);
  mesh(hex, S.white, tx, y + 1.46, tz, 2, 0.1, 1.6);
  mesh(geo.cone, S.fire, tx, y + 5.2, tz, 3.4, 8, 3.4);
  mesh(geo.cone, S.white, tx + 0.2, y + 3.6, tz + 0.2, 1.3, 4.6, 1.3);
  mesh(geo.cone, S.fire, tx - 1.9, y + 3.2, tz + 0.6, 1.6, 4, 1.6);
  mesh(geo.cone, S.fire, tx + 2, y + 3.4, tz - 0.4, 1.5, 4.4, 1.5);
  // Teeth of crust round the rim, channels carrying the fire out across the floor, and chained braziers before it.
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    mesh(geo.spike, k % 2 ? S.crust : S.basalt, tx + Math.cos(a) * 5.4, y + 1.6 + (k % 3) * 0.3, tz + Math.sin(a) * 4.4, 1.0, 2.0 + (k % 3) * 0.7, 1.0, a, Math.sin(a) * 0.3, -Math.cos(a) * 0.3);
  }
  for (const a of [0.5, 1.1, Math.PI / 2, Math.PI - 1.1, Math.PI - 0.5]) {
    const len = 9;
    mesh(geo.box, S.fireDeep, tx + Math.cos(a) * (5.5 + len / 2), y + 0.04, tz + Math.sin(a) * (4.5 + len / 2), 0.9, 0.06, len, Math.PI / 2 - a);
    mesh(geo.box, S.fire, tx + Math.cos(a) * (5.5 + len / 2), y + 0.06, tz + Math.sin(a) * (4.5 + len / 2), 0.4, 0.06, len, Math.PI / 2 - a);
  }
  for (const side of [-1, 1]) {
    const bx = tx + side * 8.6;
    const bz = tz + 6.2;
    mesh(hex, S.iron, bx, y + 1.1, bz, 0.5, 2.2, 0.5);
    mesh(hex, S.iron, bx, y + 2.4, bz, 2.2, 0.5, 2.2);
    mesh(hex, S.fire, bx, y + 2.68, bz, 1.8, 0.1, 1.8);
    mesh(geo.cone, S.fire, bx, y + 3.7, bz, 1.2, 2.2, 1.2);
    for (let k = 0; k < 3; k++) mesh(geo.spike, S.iron, bx + Math.cos(k * 2.1) * 1.05, y + 2.9, bz + Math.sin(k * 2.1) * 1.05, 0.3, 1.0, 0.3);
    world.circle(bx, bz, 1.0);
  }
  // Seven standing stones round the back of it, the tallest in the middle, each split down its face with fire.
  for (let k = -3; k <= 3; k++) {
    const a = Math.PI / 2 + k * 0.36;
    const px = tx + Math.cos(a) * 7.6;
    const pz = tz - Math.sin(a) * 5.4 - 0.4;
    const tall = 13 - Math.abs(k) * 2.2;
    const yaw = Math.atan2(tx - px, tz + 6 - pz);
    mesh(hex, k % 2 ? S.basalt : S.basaltHi, px, y + tall / 2, pz, 2.4, tall, 1.9, yaw, 0, k * -0.04);
    mesh(geo.box, S.fire, px + Math.sin(yaw) * 0.86, y + tall * 0.5, pz + Math.cos(yaw) * 0.86, 0.3, tall * 0.7, 0.1, yaw, 0, k * -0.04);
    mesh(geo.cone, S.fire, px, y + tall + 0.8, pz, 0.9, 1.8, 0.9);
    // Each stone is ringed with the fire where it has split, capped with a horn of crust and footed in rubble.
    for (const f of [0.28, 0.62]) mesh(hex, S.fireDeep, px, y + tall * f, pz, 2.46, 0.14, 1.96, yaw, 0, k * -0.04);
    for (const side of [-1, 1]) mesh(geo.spike, S.crust, px + Math.cos(yaw) * side * 0.9, y + tall + 0.5, pz - Math.sin(yaw) * side * 0.9, 0.7, 1.9, 0.7, 0, 0, side * -0.35);
    for (let j = 0; j < 3; j++) mesh(geo.rock, j % 2 ? S.crust : S.basalt, px + Math.cos(j * 2 + k) * 1.5, y + 0.3, pz + Math.sin(j * 2 + k) * 1.3 + 0.6, 0.9, 0.6, 0.8, j);
    world.circle(px, pz, 1.2);
  }
  den.lights.push({ x: tx, y: y + 7, z: tz, color: 0xff7a1a }, { x: tx, y: y + 4, z: tz + 6, color: 0xff9a3a });
  light(CRUCIBLE.x, CRUCIBLE.z + 5, 5, 0xff6a1a);
  // Nobody walks through the crucible.
  for (let dx = -5; dx <= 5.01; dx += 1.25) for (let dz = -4; dz <= 4.01; dz += 1.25) if ((dx / 5.6) ** 2 + (dz / 4.6) ** 2 < 1) world.circle(tx + dx, tz + dz, 0.9);
  taken.push({ x: CRUCIBLE.x, z: CRUCIBLE.z, r: 9 });
}

/** One curtain of fire: a horn of basalt either side of the way, and the wall of flame that stands between them. */
function buildWard(group, w, y, S, G) {
  const frame = new THREE.Group();
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = Math.atan2(w.nx, w.nz);
  frame.name = `emberdeep-gate-${w.crew}`;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const hex = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
  const cone = G.SPIKE_GEO;
  const put = (parent, geo, mat, x, yy, z, sx, sy, sz, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, yy, z);
    m.scale.set(sx, sy, sz);
    m.rotation.z = rz;
    parent.add(m);
    return m;
  };
  const span = w.half * 2 - 2.2;
  const H = 6.4;
  for (const side of [-1, 1]) {
    put(frame, hex, S.basalt, side * (span / 2 + 0.9), H / 2, 0, 2.2, H, 2.2);
    put(frame, hex, S.basaltHi, side * (span / 2 + 1.7), H * 0.32, 0.5, 1.6, H * 0.64, 1.6);
    put(frame, cone, S.crust, side * (span / 2 + 0.6), H + 1.3, 0, 1.9, 3.2, 1.9, side * 0.35);
    put(frame, box, S.fire, side * (span / 2 + 0.9), H * 0.5, -1.12, 0.3, H * 0.7, 0.08);
    // Rings of fire round each horn where it has split, thorns of black glass up it, and rubble at its foot.
    for (const f of [0.25, 0.5, 0.75]) put(frame, hex, f === 0.5 ? S.fire : S.fireDeep, side * (span / 2 + 0.9), H * f, 0, 2.26, 0.14, 2.26);
    for (let k = 0; k < 4; k++) put(frame, cone, S.glass, side * (span / 2 + 0.9 + side * 0.9), 1.6 + k * 1.3, (k % 2 ? 0.7 : -0.7), 0.5, 1.6, 0.5, side * -1.1);
    for (let k = 0; k < 4; k++) put(frame, G.ROCK_GEO, k % 2 ? S.crust : S.basalt, side * (span / 2 + 0.4 + (k % 2) * 1.2), 0.3, (k < 2 ? 1.5 : -1.5), 1.0, 0.7, 0.9, k);
  }
  // An arch of crust over the way, a skull of basalt at its crown with fire in its eyes.
  for (let k = -3; k <= 3; k++) put(frame, G.ROCK_GEO, k % 2 ? S.crust : S.basalt, (k / 3) * (span / 2 + 0.4), H + 2.2 - (k / 3) ** 2 * 1.6, 0, 2.2, 1.5, 2.0, k * 0.2);
  put(frame, G.ROCK_GEO, S.basaltHi, 0, H + 3.4, -0.4, 1.9, 1.9, 1.7);
  for (const side of [-1, 1]) put(frame, box, S.white, side * 0.55, H + 3.5, -1.5, 0.44, 0.3, 0.2, side * 0.3);
  put(frame, box, S.fire, 0, H + 2.7, -1.45, 1.0, 0.24, 0.2);
  // A trench of fire across the floor; it stays, cooling, when the curtain is gone.
  put(frame, box, S.fireDeep, 0, 0.06, 0, span, 0.1, 1.2);
  // The curtain: a sheet of flame, tongues of it along the trench, and a bright heart low down.
  const curtain = new THREE.Group();
  put(curtain, box, S.curtain, 0, H * 0.5, 0, span, H, 0.5);
  put(curtain, box, S.curtainHi, 0, H * 0.3, 0, span, H * 0.6, 0.7);
  const tongues = [];
  const n = Math.round(span / 1.1);
  for (let k = 0; k <= n; k++) {
    const x = (k / n - 0.5) * span;
    const tall = H * (0.75 + hash3(k, w.crew, 1, 8) * 0.55);
    const m = put(curtain, G.FLAME_GEO, k % 3 === 1 ? S.fireHi : S.fire, x, 0, (k % 2 ? 0.2 : -0.2), 1.05, tall, 0.9);
    tongues.push({ m, tall, k });
    const d = put(curtain, G.FLAME_GEO, S.fireDeep, x + 0.5, 0, (k % 2 ? -0.5 : 0.5), 1.2, tall * 0.6, 1.0);
    tongues.push({ m: d, tall: tall * 0.6, k: k + 40 });
    if (k % 2) tongues.push({ m: put(curtain, G.FLAME_GEO, S.white, x, 0, 0, 0.4, tall * 0.5, 0.4), tall: tall * 0.5, k: k + 80 });
  }
  frame.add(curtain);
  // The ward-stone on the left horn: burning while the curtain stands, dark once it is down.
  const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshBasicMaterial({ color: FIRE, fog: false }));
  eye.position.set(-(span / 2 + 0.9), H + 0.6, -1.3);
  frame.add(eye);
  group.add(frame);
  let clock = 0;
  return {
    frame,
    eye,
    /** `shut` 1 burning across the way, 0 died down to the trench. */
    set(shut, dt = 0) {
      clock += dt;
      curtain.visible = shut > 0.03;
      curtain.scale.y = Math.max(0.03, shut);
      for (const { m, tall, k } of tongues) {
        const f = 1 + Math.sin(clock * 7 + k * 1.7) * 0.16 + Math.sin(clock * 13 + k) * 0.07;
        m.scale.y = tall * f;
        m.rotation.y = clock * 1.4 + k;
      }
    },
  };
}

/** The Emberdeep as one of Casindora's dens. `buildCasDen` is passed in (it imports this file). */
export function buildEmberdeep(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: DEEP,
    hewn: false,
    tile,
    stuff,
    dressHall,
    tunnel({ cx, cz, ux, uz, hw, s }, t, S) {
      // Cracks of fire in the foot of both walls, turn about, lighting the way.
      const side = Math.floor(s / 12) % 2 ? 1 : -1;
      if (Math.floor(s) % 12) return;
      const lx = cx - uz * side * (hw - 0.3);
      const lz = cz + ux * side * (hw - 0.3);
      if (!t.free(lx, lz, 0.4)) return;
      const x = t.OX + lx;
      const z = t.OZ + lz;
      const y = t.sample(x, z);
      t.mesh(t.geo.cone, S.crust, x, y + 0.4, z, 1.6, 0.8, 1.6);
      t.mesh(t.geo.cone, S.fire, x, y + 1.1, z, 0.5, 1.0, 0.5);
      t.taken.push({ x: lx, z: lz, r: 0.4 });
      t.light(lx, lz, 2.4, 0xff7a2a);
    },
    buildSeat,
    buildWard,
    seat: { x: CRUCIBLE.x, z: CRUCIBLE.z, hw: 10, hd: 8 },
    words: {
      opens: 'The curtain of fire dies',
      again: (name) => `${name}: its cinderkin stand again, and the fire is up.`,
      held: (name, left) => `The fire will not let you through. ${left} of the cinderkin of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: FIRE,
    dust: MAGMA.ash,
    light: 0xff7a2a,
  });
}
