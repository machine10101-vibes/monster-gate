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
  const B = (color) => new THREE.MeshBasicMaterial({ color });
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
    curtain: new THREE.MeshBasicMaterial({ color: FIRE, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    curtainHi: new THREE.MeshBasicMaterial({ color: MAGMA.fireHi, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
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
    mesh(hex, S.fire, x, y + 0.12, z, w * 1.9, 0.24, w * 1.9);
    mesh(hex, S.fireDeep, x, y + tall * 0.55, z, w * 1.02, 0.2, w * 1.02);
    return true;
  };
  /** A vent in the floor: a cone of crust with fire standing in its mouth. */
  const vent = (lx, lz, s = 1) => {
    if (!claim(lx, lz, 0.9 * s, 0.7 * s)) return false;
    const [x, y, z] = at(lx, lz);
    mesh(geo.cone, S.crust, x, y + 0.5 * s, z, 2.2 * s, 1.0 * s, 2.2 * s);
    mesh(geo.pipe, S.fire, x, y + 0.92 * s, z, 0.9 * s, 0.24 * s, 0.9 * s);
    mesh(geo.cone, S.fire, x, y + 1.7 * s, z, 0.7 * s, 1.5 * s, 0.7 * s);
    mesh(geo.cone, S.fireHi, x, y + 1.5 * s, z, 0.34 * s, 1.0 * s, 0.34 * s);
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
      light(room.x, room.z, 4, 0xff7a2a);
      break;
    case 'ashpits':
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
      light(room.x, room.z, 4, 0xff7a2a);
      break;
    }
    case 'brimstone': {
      ring(12, 1.8, (lx, lz, a, q) => (q % 3 === 0 ? column(lx, lz, 7 + (q % 4), 1.6) : brimstone(lx, lz, 1.2 + (q % 3) * 0.4, q)), 0.2);
      for (const side of [-1, 1]) vent(room.x + side * 9, room.z + 1, 1.3);
      scatter(6, (lx, lz, a, q) => brimstone(lx, lz, 0.9 + (q % 3) * 0.3, q + 7));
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
  mesh(geo.cone, S.fireHi, tx + 0.2, y + 4.2, tz + 0.2, 1.8, 6, 1.8);
  mesh(geo.cone, S.fire, tx - 1.9, y + 3.2, tz + 0.6, 1.6, 4, 1.6);
  mesh(geo.cone, S.fire, tx + 2, y + 3.4, tz - 0.4, 1.5, 4.4, 1.5);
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
    world.circle(px, pz, 1.2);
  }
  den.lights.push({ x: tx, y: y + 7, z: tz, color: 0xff7a1a }, { x: tx, y: y + 4, z: tz + 6, color: 0xff9a3a });
  light(CRUCIBLE.x, CRUCIBLE.z + 5, 5, 0xff6a1a);
  // Nobody walks through the crucible.
  for (let dx = -5; dx <= 5.01; dx += 1.25) for (let dz = -4; dz <= 4.01; dz += 1.25) if ((dx / 5.6) ** 2 + (dz / 4.6) ** 2 < 1) world.circle(tx + dx, tz + dz, 0.9);
  taken.push({ x: CRUCIBLE.x, z: CRUCIBLE.z, r: 9 });
}

/** One curtain of fire: a horn of basalt either side of the way, and the wall of flame that stands between them. */
function buildWard(group, w, y, S) {
  const frame = new THREE.Group();
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = Math.atan2(w.nx, w.nz);
  frame.name = `emberdeep-gate-${w.crew}`;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const hex = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
  const cone = new THREE.ConeGeometry(0.5, 1, 6);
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
  }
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
    const m = put(curtain, cone, k % 3 === 1 ? S.fireHi : S.fire, x, tall / 2, (k % 2 ? 0.2 : -0.2), 1.5, tall, 1.2);
    tongues.push({ m, tall, k });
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
        m.position.y = (tall * f) / 2;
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
