import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { coveWardStep } from '../data/pirateCove.js';
import { BLACK_DELVE, BLACK_ROCK_RING, BLACK_THRONE, DELVE_GATES, EMBER, delveCrew, delveGuardId } from '../data/blackRock.js';

/**
 * The Blackrock Delve, the dark dwarfs' halls under the south face of Mount Durnhal (src/data/blackRock.js and
 * CAS_DENS.blackrock in src/data/casindoraDens.js). It is one of Casindora's rooms-and-tunnels dens, so the ground,
 * the lava and the way in and out are built by src/world/casindoraDens.js; this file dresses it as a hold cut out
 * of black stone and adds what is the delve's own:
 *
 *   the halls       cut pillars and forge-fire braziers, war banners, the thrall pens' cages, slag heaps and
 *                   crucibles, the Underforge's hearths and anvils, the armoury's racks
 *   the iron gates  a portcullis across the way out of each hall, down while any of that hall's garrison stands
 *   the throne      the Black Throne on its dais at the head of the last hall, a lake of fire behind it
 */
const V = BLACK_DELVE;
const FIRE = EMBER.fire;

const HALLS = new Set(['blackhall', 'pens', 'slag', 'forge', 'armoury', 'throne']);

/** The delve's own stone: dark slabs underfoot in the cut halls, cinder in the slag halls, black walls throughout. */
function tile({ kind, open, n, fine, x, z }) {
  if (kind === 'magma') return null;
  if (!open) return { tile: n > 0.45 ? TILE.DARK_STONE : TILE.BASALT, rgb: kind === 'slag' || kind === 'forge' ? [0.62, 0.5, 0.46] : [0.5 + n * 0.08, 0.48 + n * 0.08, 0.56 + n * 0.08] };
  if (kind === 'slag') return { tile: fine > 0.55 ? TILE.BASALT : TILE.CINDER ?? TILE.ASH, rgb: [0.78 + n * 0.1, 0.66 + n * 0.08, 0.6] };
  // Slabs of the mountain's own dark stone laid square, every fourth one darker still. (Flagstone was tried and
  // reads as a tan chessboard under torchlight, whatever its tint.)
  const dark = ((x >> 1) + (z >> 1)) % 4 === 0;
  if (kind === 'throne') {
    // A runner of blood-dark stone up the middle of the hall to the dais.
    if (Math.abs(x + 0.5 - BLACK_THRONE.x) < 2.6) return { tile: TILE.COBBLE, rgb: [0.72, 0.3, 0.26] };
    return { tile: TILE.DARK_STONE, rgb: dark ? [0.5, 0.48, 0.56] : [0.8 + n * 0.06, 0.78 + n * 0.06, 0.88 + n * 0.06] };
  }
  if (HALLS.has(kind)) {
    const warm = kind === 'forge' ? 0.1 : 0;
    return { tile: TILE.DARK_STONE, rgb: dark ? [0.48 + warm, 0.46, 0.54 - warm] : [0.76 + warm + n * 0.06, 0.74 + n * 0.06, 0.84 - warm + n * 0.06] };
  }
  // The tunnels between the halls.
  return { tile: TILE.DARK_STONE, rgb: fine > 0.75 ? [0.5, 0.48, 0.56] : [0.7 + n * 0.06, 0.68 + n * 0.06, 0.78 + n * 0.06] };
}

/** The delve's stuff: black stone, iron, scorched bronze, and things that glow like the forge. */
function stuff() {
  return {
    black: new THREE.MeshLambertMaterial({ color: 0x3c3844, emissive: 0x0c0a10 }),
    blackHi: new THREE.MeshLambertMaterial({ color: 0x565160, emissive: 0x100e14 }),
    iron: new THREE.MeshLambertMaterial({ color: 0x5a5c66, emissive: 0x0c0c0e }),
    ironDark: new THREE.MeshLambertMaterial({ color: 0x33343a, emissive: 0x0a0a0c }),
    bronze: new THREE.MeshLambertMaterial({ color: 0xa87838, emissive: 0x2a1c08 }),
    gold: new THREE.MeshLambertMaterial({ color: 0xe0b444, emissive: 0x5a400c }),
    cloth: new THREE.MeshLambertMaterial({ color: 0x2a2024, emissive: 0x0c0808, side: THREE.DoubleSide }),
    blood: new THREE.MeshLambertMaterial({ color: 0x7a1814, side: THREE.DoubleSide }),
    wood: new THREE.MeshLambertMaterial({ color: 0x3e2c1c }),
    bone: new THREE.MeshLambertMaterial({ color: 0xcfc6ae }),
    // Fire is drawn in its own colour, whatever light falls on it: it is what the halls are seen by.
    coal: new THREE.MeshBasicMaterial({ color: FIRE }),
    coalHi: new THREE.MeshBasicMaterial({ color: EMBER.fireHi }),
    coalDeep: new THREE.MeshBasicMaterial({ color: EMBER.fireDeep }),
  };
}

/**
 * Dresses one hall. `t` is what src/world/casindoraDens.js hands a den that dresses itself: `mesh` places a box,
 * cone or pipe in world coordinates, `prop` a voxel model on free floor, `ring` walks the foot of the hall's wall.
 */
function dressHall(room, t, S, inHall) {
  const { OX, OZ, C, ring, scatter, prop, light, mesh, sample, free, taken, world, geo } = t;
  const box = geo.box;
  const at = (lx, lz) => [OX + lx, sample(OX + lx, OZ + lz), OZ + lz];
  // The halls on the delve's long axis are walked through from south to north: nothing stands in a doorway.
  const onAxis = Math.abs(room.x - V.spawn.x) < 1;
  const claim = (lx, lz, r, collide = r * 0.8) => {
    if (!inHall(lx, lz) || !free(lx, lz, r)) return false;
    if (onAxis && Math.abs(lx - room.x) < 3.4 + r && Math.abs(lz - room.z) > room.r * 0.55) return false;
    taken.push({ x: lx, z: lz, r });
    if (collide > 0) world.circle(OX + lx, OZ + lz, collide);
    return true;
  };
  /** A square pillar of black stone with a bronze band and a foot, `h` tall. */
  const pillar = (lx, lz, h, w = 1.5) => {
    if (!claim(lx, lz, w * 0.75, w * 0.62)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(box, S.blackHi, x, y + 0.3, z, w * 1.3, 0.6, w * 1.3);
    mesh(box, S.black, x, y + h / 2, z, w, h, w);
    mesh(box, S.bronze, x, y + h * 0.72, z, w * 1.08, 0.28, w * 1.08);
    // A band of runes cut right round it and filled with fire.
    mesh(box, S.coalDeep, x, y + h * 0.46, z, w * 1.02, 0.34, w * 1.02);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) mesh(box, S.coal, x + dx * w * 0.51, y + h * 0.46, z + dz * w * 0.51, dx ? 0.04 : w * 0.5, 0.9, dz ? 0.04 : w * 0.5);
    for (const f of [0.18, 0.84]) mesh(box, S.ironDark, x, y + h * f, z, w * 1.15, 0.58, w * 1.15);
    mesh(box, S.blackHi, x, y + h - 0.25, z, w * 1.3, 0.5, w * 1.3);
    return true;
  };
  /** An iron brazier on three legs, its coals alight. */
  const brazier = (lx, lz, big = 1) => {
    if (!claim(lx, lz, 0.6 * big, 0.45 * big)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(geo.pipe, S.ironDark, x, y + 0.55 * big, z, 0.22 * big, 1.1 * big, 0.22 * big);
    mesh(geo.pipe, S.iron, x, y + 1.2 * big, z, 1.1 * big, 0.32 * big, 1.1 * big);
    mesh(geo.pipe, S.coal, x, y + 1.38 * big, z, 0.9 * big, 0.1, 0.9 * big);
    mesh(geo.cone, S.coal, x, y + 1.7 * big, z, 0.5 * big, 0.6 * big, 0.5 * big);
    mesh(geo.cone, S.coalHi, x, y + 1.95 * big, z, 0.22 * big, 0.5 * big, 0.22 * big);
    light(lx, lz, 2.4 * big, 0xff8a3a);
    return true;
  };
  /** A war banner on an iron pole: black, with a hammer of fire. Turned to face `yaw`. */
  const banner = (lx, lz, yaw, h = 5.2) => {
    if (!claim(lx, lz, 0.4, 0.2)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(geo.pipe, S.ironDark, x, y + h / 2, z, 0.14, h, 0.14);
    mesh(box, S.ironDark, x, y + h - 0.2, z, 1.7, 0.12, 0.12, yaw);
    const fx = Math.sin(yaw) * 0.08;
    const fz = Math.cos(yaw) * 0.08;
    mesh(box, S.bronze, x, y + h - 3.19, z, 1.58, 0.15, 0.24, yaw);
    mesh(box, S.blood, x + fx * 1.5, y + h - 1.72, z + fz * 1.5, 1.14, 2.64, 0.04, yaw);
    mesh(box, S.cloth, x + fx, y + h - 1.75, z + fz, 1.5, 3, 0.05, yaw);
    mesh(box, S.coal, x + fx * 2, y + h - 1.2, z + fz * 2, 0.7, 0.4, 0.05, yaw);
    mesh(box, S.coal, x + fx * 2, y + h - 2, z + fz * 2, 0.16, 1.3, 0.05, yaw);
    return true;
  };
  /** A cage of iron bars, a bone or two on its floor. */
  const cage = (lx, lz, yaw, q) => {
    if (!claim(lx, lz, 1.5, 1.25)) return false;
    const [x, y, z] = at(lx, lz);
    const w = 2.2;
    const h = 2.4;
    mesh(box, S.ironDark, x, y + 0.08, z, w, 0.16, w, yaw);
    mesh(box, S.ironDark, x, y + h, z, w, 0.16, w, yaw);
    for (let k = 0; k < 16; k++) {
      const side = k >> 2;
      const u = ((k & 3) / 3 - 0.5) * (w - 0.14);
      const lxk = side === 0 ? u : side === 1 ? w / 2 - 0.07 : side === 2 ? u : -w / 2 + 0.07;
      const lzk = side === 0 ? -w / 2 + 0.07 : side === 1 ? u : side === 2 ? w / 2 - 0.07 : u;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      mesh(box, S.iron, x + lxk * c + lzk * s, y + h / 2, z - lxk * s + lzk * c, 0.09, h, 0.09, yaw);
    }
    if (q % 2 === 0) mesh(box, S.bone, x + 0.3, y + 0.24, z - 0.2, 0.7, 0.12, 0.14, yaw + 0.7);
    if (q % 3 === 0) mesh(geo.cone, S.bone, x - 0.4, y + 0.3, z + 0.3, 0.3, 0.26, 0.3);
    return true;
  };
  /** An anvil on its block. */
  const anvil = (lx, lz, yaw) => {
    if (!claim(lx, lz, 0.9, 0.7)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(box, S.wood, x, y + 0.35, z, 0.9, 0.7, 0.9, yaw);
    mesh(box, S.ironDark, x, y + 0.85, z, 0.5, 0.3, 0.6, yaw);
    mesh(box, S.iron, x, y + 1.12, z, 1.4, 0.26, 0.62, yaw);
    mesh(geo.cone, S.iron, x + Math.cos(yaw) * 0.95, y + 1.12, z - Math.sin(yaw) * 0.95, 0.3, 0.6, 0.3, yaw, 0, -Math.PI / 2);
    return true;
  };
  /** A forge hearth against the wall: a block of stone with a bed of coals, under a hood and chimney. */
  const hearth = (lx, lz, yaw) => {
    if (!claim(lx, lz, 2.2, 1.9)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(box, S.black, x, y + 0.7, z, 3.6, 1.4, 2.6, yaw);
    mesh(box, S.coal, x, y + 1.42, z, 2.8, 0.1, 1.8, yaw);
    mesh(box, S.coalHi, x, y + 1.5, z, 1.4, 0.12, 0.9, yaw);
    mesh(box, S.blackHi, x, y + 3.5, z, 3.8, 0.7, 2.8, yaw);
    mesh(box, S.black, x, y + 6.2, z, 1.6, 5, 1.6, yaw);
    light(lx, lz, 2.6, 0xff6a1a);
    return true;
  };
  /** A crucible on a stand, molten to the brim. */
  const crucible = (lx, lz, s = 1) => {
    if (!claim(lx, lz, 1.0 * s, 0.85 * s)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(geo.pipe, S.ironDark, x, y + 0.5 * s, z, 1.9 * s, 1.0 * s, 1.9 * s);
    mesh(geo.pipe, S.iron, x, y + 1.1 * s, z, 2.1 * s, 0.3 * s, 2.1 * s);
    mesh(geo.pipe, S.coal, x, y + 1.27 * s, z, 1.75 * s, 0.06, 1.75 * s);
    light(lx, lz, 2, 0xff7a2a);
    return true;
  };
  /** A heap of slag, still hot in its cracks. */
  const slagHeap = (lx, lz, s, q) => {
    if (!claim(lx, lz, 0.9 * s, 0.7 * s)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(geo.cone, t.mat.dark, x, y + 0.6 * s, z, 1.5 * s, 1.2 * s, 1.5 * s, q);
    mesh(geo.cone, S.coalDeep, x + 0.25 * s, y + 0.34 * s, z + 0.2 * s, 0.7 * s, 0.7 * s, 0.7 * s, q * 2);
    return true;
  };
  /** A weapon rack: two posts and two rails, axes and hammers hung along it. */
  const rack = (lx, lz, yaw) => {
    if (!claim(lx, lz, 1.4, 1.0)) return false;
    const [x, y, z] = at(lx, lz);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (const side of [-1, 1]) mesh(box, S.wood, x + c * side * 1.3, y + 1.1, z - s * side * 1.3, 0.2, 2.2, 0.2, yaw);
    mesh(box, S.wood, x, y + 1.9, z, 2.8, 0.14, 0.14, yaw);
    mesh(box, S.wood, x, y + 0.7, z, 2.8, 0.14, 0.14, yaw);
    for (let k = -2; k <= 2; k++) {
      const px = x + c * k * 0.52;
      const pz = z - s * k * 0.52;
      mesh(box, S.wood, px, y + 1.25, pz, 0.08, 1.9, 0.08, yaw);
      if (k % 2) mesh(box, S.iron, px, y + 2.05, pz, 0.5, 0.36, 0.1, yaw);
      else mesh(box, S.ironDark, px, y + 2.05, pz, 0.34, 0.3, 0.3, yaw);
    }
    return true;
  };

  const facing = (lx, lz) => Math.atan2(room.x - lx, room.z - lz);
  switch (room.dressed) {
    case 'blackhall':
      ring(room.r > 8 ? 8 : 4, 2.4, (lx, lz, a, q) => (q % 2 ? pillar(lx, lz, 6.5) : brazier(lx, lz)), 0.3);
      if (room.r > 8) {
        ring(4, 1.2, (lx, lz) => banner(lx, lz, facing(lx, lz)), 1.1);
        // A barricade of iron-shod timbers across the hall, with a gap to walk through.
        for (const side of [-1, 1]) {
          for (let k = 0; k < 3; k++) {
            const lx = room.x + side * (3.4 + k * 1.7);
            const lz = room.z + 3 + (k % 2) * 0.5;
            if (!claim(lx, lz, 0.8, 0.7)) continue;
            const [x, y, z] = at(lx, lz);
            mesh(box, S.wood, x, y + 0.6, z, 1.6, 0.3, 0.3, 0, 0, 0.5 * side);
            mesh(box, S.wood, x, y + 0.6, z, 0.3, 0.3, 1.8, 0, 0.5, 0);
            mesh(geo.cone, S.iron, x, y + 1.25, z + 0.7, 0.2, 0.6, 0.2, 0, 0.5, 0);
          }
        }
        scatter(3, (lx, lz, a, q) => prop([C.blocks, C.timber, C.orePiles[0]][q], lx, lz, a, 0.9, 1.2));
      }
      break;
    case 'pens':
      ring(7, 2.6, (lx, lz, a, q) => cage(lx, lz, a, q), 0.2);
      ring(3, 1.0, (lx, lz) => brazier(lx, lz, 0.8), 1.3);
      cage(room.x - 1.5, room.z + 1, 0.5, 4);
      light(room.x, room.z, 3, 0xff6a2a);
      break;
    case 'slag':
      ring(10, 1.6, (lx, lz, a, q) => slagHeap(lx, lz, 1 + (q % 3) * 0.4, q), 0.2);
      scatter(5, (lx, lz, a, q) => (q % 2 ? crucible(lx, lz, 1 + (q % 3) * 0.2) : prop(C.carts[q % C.carts.length], lx, lz, a, 1, 1.3)));
      ring(4, 3.4, (lx, lz, a, q) => (q % 2 ? pillar(lx, lz, 7) : brazier(lx, lz, 1.2)), 0.9);
      for (let q = 0; q < 4; q++) {
        const a = (q / 4) * Math.PI * 2 + 0.6;
        light(room.x + Math.cos(a) * room.r * 0.5, room.z + Math.sin(a) * room.r * 0.5, 2.2, 0xff6a1a);
      }
      break;
    case 'forge': {
      // Hearths on the east and west walls, anvils round the middle, and the great forge of the dwarfs' kin
      // standing cold and blackened at the north wall.
      for (const a of [0.4, Math.PI - 0.45, 1.0, Math.PI - 1.0]) {
        const p = t.nearWall(room, a, 3.2);
        if (p) hearth(p.lx, p.lz, Math.atan2(room.x - p.lx, room.z - p.lz));
      }
      for (let q = 0; q < 4; q++) {
        const a = (q / 4) * Math.PI * 2 + 0.8;
        anvil(room.x + Math.cos(a) * 6.5, room.z + Math.sin(a) * 6.5, a);
      }
      ring(6, 2.0, (lx, lz, a, q) => (q % 2 ? pillar(lx, lz, 8) : rack(lx, lz, facing(lx, lz))), 1.25);
      scatter(4, (lx, lz, a, q) => (q % 2 ? crucible(lx, lz, 0.9) : prop(C.orePiles[q % C.orePiles.length], lx, lz, a, 1, 1.2)));
      light(room.x, room.z, 4, 0xff7a2a);
      break;
    }
    case 'armoury':
      ring(8, 2.0, (lx, lz) => rack(lx, lz, facing(lx, lz)), 0.2);
      ring(3, 1.0, (lx, lz) => brazier(lx, lz, 0.8), 1.5);
      scatter(3, (lx, lz, a, q) => prop([C.blocks, C.timber, C.orePiles[1 % C.orePiles.length]][q], lx, lz, a, 0.9, 1.2));
      light(room.x, room.z, 3, 0xffa050);
      break;
    case 'throne': {
      // Pillars and great braziers round the east, west and north walls (never across the way in), banners
      // between them.
      for (let q = 0; q < 12; q++) {
        // Angles run from the west wall, over the north (the far end), to the east wall.
        const a = -Math.PI / 2 + ((q + 0.5) / 12 - 0.5) * Math.PI * 1.25;
        const p = t.nearWall(room, a, q % 2 ? 2.4 : 3.6);
        if (!p) continue;
        if (q % 2) pillar(p.lx, p.lz, 10, 1.9);
        else brazier(p.lx, p.lz, 1.5);
      }
      for (const side of [-1, 1]) {
        banner(BLACK_THRONE.x + side * 7.5, BLACK_THRONE.z + 0.5, 0, 7);
        banner(BLACK_THRONE.x + side * 11.5, BLACK_THRONE.z + 3.5, 0, 6);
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

/** The Black Throne on its dais: three steps of black stone, a high-backed seat cut with fire, gold heaped beside it. */
function buildThrone(den, t, S) {
  const { OX, OZ, group, light, sample, world, geo, taken } = t;
  // Batch the static throne by primitive and finish. Its collision and
  // light sources stay in the world, independent of the render batches.
  const batches = new Map();
  const pose = new THREE.Object3D();
  function mesh(shape, material, x, y, z, sx, sy, sz, yaw = 0, pitch = 0, roll = 0) {
    const key = shape.id + '/' + material.id;
    if (!batches.has(key)) batches.set(key, { shape, material, transforms: [] });
    pose.position.set(x, y, z);
    pose.scale.set(sx, sy, sz);
    pose.rotation.set(pitch, yaw, roll);
    pose.updateMatrix();
    batches.get(key).transforms.push(pose.matrix.clone());
  }
  const box = geo.box;
  const tx = OX + BLACK_THRONE.x;
  const tz = OZ + BLACK_THRONE.z;
  const y = sample(tx, tz + 4);
  // The dais.
  for (let k = 0; k < 3; k++) mesh(box, k === 2 ? S.blackHi : S.black, tx, y + 0.2 + k * 0.4, tz - k * 0.5, 13 - k * 2.4, 0.4, 8 - k * 1.6);
  const top = y + 1.2;
  // The seat, its arms and its back, which rises to three points.
  mesh(box, S.black, tx, top + 0.7, tz - 1.4, 3.4, 1.4, 2.8);
  for (const side of [-1, 1]) {
    mesh(box, S.blackHi, tx + side * 1.95, top + 1.5, tz - 1.4, 0.7, 3, 3);
    mesh(box, S.gold, tx + side * 1.95, top + 3.05, tz - 0.2, 0.8, 0.16, 0.8);
    mesh(box, S.black, tx + side * 1.6, top + 6.6, tz - 2.9, 0.9, 3.4, 0.7);
    mesh(geo.cone, S.gold, tx + side * 1.6, top + 8.8, tz - 2.9, 0.5, 1.1, 0.5);
  }
  mesh(box, S.black, tx, top + 4, tz - 2.9, 4.4, 8, 0.8);
  mesh(box, S.black, tx, top + 8.9, tz - 2.9, 1.5, 2.2, 0.75);
  mesh(geo.cone, S.gold, tx, top + 10.6, tz - 2.9, 0.7, 1.4, 0.7);
  // The stepped basalt wings repeat the King's horned crown. Bronze
  // seams and the hammer seal are shallow reliefs inside the existing dais.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const px = tx + side * (2.55 + i * 0.85);
      const h = 5.8 + i * 1.17;
      mesh(box, i === 1 ? S.blackHi : S.black, px, top + h / 2, tz - 2.87, 0.88, h, 1.12);
      mesh(box, S.bronze, px, top + h, tz - 2.87, 1, 0.32, 1.24);
      mesh(box, S.coalDeep, px, top + h * 0.57, tz - 2.28, 0.13, h * 0.64, 0.08);
      mesh(geo.cone, S.gold, px, top + h + 0.86, tz - 2.87, 0.65, 1.45, 0.65);
    }
    mesh(box, S.blood, tx + side * 3.35, top + 3.8, tz - 2.14, 1.28, 4.9, 0.12);
    mesh(box, S.gold, tx + side * 3.35, top + 1.6, tz - 2.06, 1.3, 0.16, 0.08);
    mesh(box, S.gold, tx + side * 3.35, top + 4.6, tz - 2.04, 0.82, 0.82, 0.1, 0, 0, Math.PI / 4);
    mesh(box, S.black, tx + side * 3.35, top + 4.6, tz - 1.97, 0.5, 0.5, 0.09, 0, 0, Math.PI / 4);
    mesh(box, S.bronze, tx + side * 1.96, top + 4.25, tz - 2.39, 0.21, 7.4, 0.25);
    mesh(box, S.gold, tx + side * 1.95, top + 1.45, tz + 0.14, 0.22, 2.9, 0.12);
    mesh(box, S.coal, tx + side * 1.95, top + 2.52, tz + 0.23, 0.48, 0.48, 0.16, 0, 0, Math.PI / 4);
  }
  for (let k = 0; k < 3; k++) {
    const z = tz + 4 - k * 1.3;
    mesh(box, S.bronze, tx, y + 0.31 + k * 0.4, z, 13 - k * 2.4, 0.095, 0.06);
    mesh(box, S.blood, tx, y + 0.22 + k * 0.4, z, 2.7, 0.43, 0.16);
    mesh(box, S.blood, tx, y + 0.42 + k * 0.4, z - 0.65, 2.7, 0.065, 1.32);
  }
  mesh(box, S.gold, tx, top + 5.3, tz - 2.43, 3.46, 3.46, 0.16, 0, 0, Math.PI / 4);
  mesh(box, S.ironDark, tx, top + 5.3, tz - 2.29, 3.13, 3.13, 0.18, 0, 0, Math.PI / 4);
  mesh(box, S.bronze, tx, top + 8.75, tz - 2.47, 1.62, 1.62, 0.24, 0, 0, Math.PI / 4);
  mesh(box, S.coal, tx, top + 8.75, tz - 2.31, 1.08, 1.08, 0.15, 0, 0, Math.PI / 4);
  // A hammer of fire cut into the back, and a band of gold over it.
  mesh(box, S.coal, tx, top + 6.05, tz - 2.13, 1.7, 0.72, 0.1);
  mesh(box, S.coal, tx, top + 4.77, tz - 2.13, 0.36, 1.95, 0.1);
  mesh(box, S.gold, tx, top + 7.6, tz - 2.46, 3.6, 0.2, 0.1);
  mesh(box, S.blood, tx, top + 1.42, tz - 1.2, 2.6, 0.06, 2.2);
  // Gold heaped either side of the seat, and two braziers on the top step.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const px = tx + side * (3.6 + hash3(k, side + 2, 1, 7) * 1.6);
      const pz = tz - 0.6 + hash3(k, side + 2, 2, 7) * 1.6;
      mesh(geo.cone, S.gold, px, top + 0.35, pz, 0.8 + (k % 3) * 0.25, 0.7 + (k % 2) * 0.3, 0.8 + (k % 3) * 0.25, k);
    }
    mesh(geo.pipe, S.ironDark, tx + side * 5.4, y + 1.0, tz + 2.4, 0.3, 1.9, 0.3);
    mesh(geo.pipe, S.iron, tx + side * 5.4, y + 2.1, tz + 2.4, 1.5, 0.4, 1.5);
    mesh(geo.pipe, S.coal, tx + side * 5.4, y + 2.32, tz + 2.4, 1.25, 0.1, 1.25);
    mesh(geo.cone, S.coal, tx + side * 5.4, y + 2.8, tz + 2.4, 0.7, 0.9, 0.7);
    mesh(geo.cone, S.coalHi, tx + side * 5.4, y + 3.15, tz + 2.4, 0.3, 0.7, 0.3);
    den.lights.push({ x: tx + side * 5.4, y: y + 4, z: tz + 2.4, color: 0xff8a3a });
    world.circle(tx + side * 5.4, tz + 2.4, 0.8);
  }
  for (const { shape, material, transforms } of batches.values()) {
    const batch = new THREE.InstancedMesh(shape, material, transforms.length);
    transforms.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
    group.add(batch);
  }
  light(BLACK_THRONE.x, BLACK_THRONE.z + 1, 5, 0xff6a1a);
  // Nobody walks through the dais or the seat.
  for (let dx = -5.5; dx <= 5.51; dx += 1.1) for (let dz = -3; dz <= 2.01; dz += 1.25) world.circle(tx + dx, tz + dz, 0.85);
  taken.push({ x: BLACK_THRONE.x, z: BLACK_THRONE.z, r: 8 });
}

/** One portcullis: two piers and a lintel of black stone, and the grille that hangs between them. */
function buildGate(group, w, y, S) {
  const frame = new THREE.Group();
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = Math.atan2(w.nx, w.nz);
  frame.name = `blackdelve-gate-${w.crew}`;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const put = (parent, mat, x, yy, z, sx, sy, sz) => {
    const m = new THREE.Mesh(box, mat);
    m.position.set(x, yy, z);
    m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  };
  const span = w.half * 2 - 2.2;
  const H = 6.2;
  for (const side of [-1, 1]) {
    put(frame, S.black, side * (span / 2 + 0.9), H / 2 + 0.4, 0, 1.8, H + 0.8, 1.8);
    put(frame, S.bronze, side * (span / 2 + 0.9), H * 0.7, 0, 1.95, 0.3, 1.95);
    put(frame, S.blackHi, side * (span / 2 + 0.9), 0.3, 0, 2.2, 0.6, 2.2);
  }
  put(frame, S.blackHi, 0, H + 1.2, 0, span + 4, 1.4, 2);
  put(frame, S.bronze, 0, H + 0.42, 0, span + 3.6, 0.22, 2.1);
  // Frame the existing moving ward light, leaving its state untouched.
  for (const side of [-1, 1]) {
    put(frame, S.bronze, 0, H + 1.2, side * 1.04, 1.14, 1.14, 0.12).rotation.z = Math.PI / 4;
    put(frame, S.ironDark, 0, H + 1.2, side * 1.12, 0.9, 0.9, 0.1).rotation.z = Math.PI / 4;
  }
  // The grille: upright bars shod with spikes, and three cross bars.
  const grille = new THREE.Group();
  const bars = Math.round(span / 0.7);
  for (let k = 0; k <= bars; k++) {
    const x = (k / bars - 0.5) * span;
    put(grille, S.iron, x, H / 2, 0, 0.16, H, 0.16);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 4), S.iron);
    tip.position.set(x, -0.15, 0);
    tip.rotation.x = Math.PI;
    grille.add(tip);
  }
  for (const yy of [0.9, 3, 5.1]) put(grille, S.ironDark, 0, yy, 0, span, 0.22, 0.24);
  frame.add(grille);
  // The ward-stone in the lintel: burning while the gate is down, dark once it is up.
  const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial({ color: FIRE, fog: false }));
  eye.position.set(0, H + 1.2, -1.15);
  frame.add(eye);
  group.add(frame);
  return { frame, grille, eye, lift: H + 0.3 };
}

/** The delve as the world's fourth Casindora den. `buildCasDen` is passed in (it imports this file). */
export function buildBlackrockDelve(world, buildCasDen) {
  let S = null;
  let tools = null;
  const den = buildCasDen(world, V, {
    hewn: true,
    tile,
    room(room, t) {
      S ||= stuff();
      tools ||= t;
      dressHall(room, t, S, (lx, lz) => den.roomAt(V.ox + lx, V.oz + lz) === room.name);
    },
    tunnel({ cx, cz, ux, uz, hw, s }, t) {
      S ||= stuff();
      // Iron sconces down both walls, turn about.
      const side = Math.floor(s / 14) % 2 ? 1 : -1;
      const px = cx - uz * side * (hw - 0.5);
      const pz = cz + ux * side * (hw - 0.5);
      if (t.prop(t.torch, px, pz, 0, 1.1, 0.4, 0.2)) t.light(px, pz, 2.2, 0xff8a3a);
    },
  });

  const sample = den.heightAt;
  let wards = [];
  let wardCheck = 0;
  let wardSaid = 0;
  const wardFrom = { x: den.spawn.x, z: den.spawn.z };
  const basePrepare = den.prepare;
  let dressed = false;

  /** How many of a gate's garrison still stand, by World 1's word where it runs the delve, else by the den's own posts. */
  const crewStanding = (game, ward) => {
    const online = game.mmo?.ws?.readyState === 1 && game.mmo.you?.guest === false;
    if (online) {
      const seen = new Map((game.mmo.entities?.monsters || []).map((e) => [e.id, e]));
      // A guard this screen has not been told about yet is taken to be standing.
      return ward.ids.filter((id) => !seen.has(id) || (seen.get(id).alive !== false && seen.get(id).hp > 0)).length;
    }
    return ward.posts.filter((i) => !den.state[i]?.spawned || (game.monsters || []).some((mm) => mm.denPost === `${V.kind}:${i}` && !mm.dead && !mm.remove)).length;
  };

  /** Keep the gates: who stands, which are down, and the hunter held at one that is. */
  const tendWards = (game, dt, at) => {
    wardCheck -= dt;
    if (wardCheck <= 0) {
      wardCheck = 0.25;
      for (const w of wards) {
        const left = crewStanding(game, w);
        const shut = left > 0;
        const near = at && Math.hypot(at.x - w.x, at.z - w.z) < 45;
        if (w.left !== null && shut !== w.shut && near) {
          if (!shut) {
            game.hud?.banner?.(w.name, 'The iron gate lifts', 2600);
            game.audio?.tone?.(70, 1.1, 'sawtooth', 0.12, 40);
            game.audio?.tone?.(520, 0.2, 'square', 0.05, -200);
            game.fx?.dust?.(w.x, w.y, w.z, 8, 2, EMBER.rockHi);
          } else game.hud?.toast?.(`${w.name}: its garrison stands again, and the gate is down.`, 3200);
        }
        w.shut = shut;
        w.left = left;
        w.eye.material.color.setHex(shut ? FIRE : 0x3a3038);
      }
    }
    for (const w of wards) {
      w.t += ((w.shut ? 1 : 0) - w.t) * Math.min(1, dt * 1.8);
      w.grille.position.y = (1 - w.t) * w.lift;
      w.eye.rotation.y += dt * 1.2;
    }
    if (!at) return;
    for (const w of wards) {
      if (!w.shut) continue;
      const held = coveWardStep(w, wardFrom.x, wardFrom.z, at.x, at.z);
      if (!held) continue;
      at.x = held.x;
      at.z = held.z;
      at.y = sample(held.x, held.z);
      wardSaid -= dt;
      if (wardSaid <= 0) {
        wardSaid = 3.5;
        game.hud?.toast?.(`The iron gate is down. ${w.left} of the garrison of ${w.name} still stand${w.left === 1 ? 's' : ''}.`, 3000);
        game.fx?.ring?.(held.x, at.y + 0.2, held.z, FIRE, 10, 2.2, 0.1, 0.4);
      }
    }
    wardFrom.x = at.x;
    wardFrom.z = at.z;
  };

  /** The gates and the throne are raised with the rest, the first time a hunter goes in. */
  den.prepare = () => {
    basePrepare();
    if (dressed || !tools) return;
    dressed = true;
    buildThrone(den, tools, S);
    wards = DELVE_GATES.map((w) => {
      const y = sample(w.x, w.z);
      const built = buildGate(den.group, w, y, S);
      // The piers stand in the tunnel's walls; nobody squeezes past them.
      for (const side of [-1, 1]) {
        const reach = w.half - 0.2;
        world.circle(w.x - w.nz * side * reach, w.z + w.nx * side * reach, 1.1);
      }
      den.lights.push({ x: w.x - w.nx * 2.2, y: y + 4.4, z: w.z - w.nz * 2.2, color: 0xff8a3a });
      return { ...w, y, ...built, ids: delveCrew(w.crew).map(delveGuardId), posts: delveCrew(w.crew), shut: true, left: null, t: 1 };
    });
  };

  den.nest = { x: BLACK_ROCK_RING.x, z: BLACK_ROCK_RING.z };
  Object.defineProperty(den, 'wards', { get: () => wards });
  /** Nothing the instance's own dressing puts down may stand on the dais, in the King's ground or in a gateway. */
  den.noDecor = (x, z) => Math.hypot(x - BLACK_ROCK_RING.x, z - BLACK_ROCK_RING.z) < BLACK_ROCK_RING.r + 1
    || (Math.abs(x - (V.ox + BLACK_THRONE.x)) < 9 && Math.abs(z - (V.oz + BLACK_THRONE.z)) < 7)
    || DELVE_GATES.some((w) => Math.hypot(x - w.x, z - w.z) < w.half + 1.5);
  den.update = (dt, at, game) => {
    if (!wards.length) return;
    tendWards(game, dt, at);
  };
  return den;
}
