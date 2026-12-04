import * as THREE from 'three';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { bundle } from './models.js';

const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

/** The hall's footprint in voxels (0.1 units at scale 1): 8.4 wide, 6.4 deep, walls 3 tall. */
const FW = 84;
const FD = 64;
const WH = 30;
const MG = 6;
const X0 = MG, X1 = MG + FW - 1, Z0 = MG, Z1 = MG + FD - 1;
const CX = MG + FW / 2, CZ = MG + FD / 2;
/** The doorway, in voxels across the front wall. */
const DOOR = { x0: CX - 11, x1: CX + 10, top: 25 };
/** Where the forge's flue meets the roof (voxels), over the forge at FORGE_AT. */
const FLUE = { x0: 25, x1: 33, z0: 14, z1: 22 };

export const SMITHY_SIZE = { w: FW / 10, d: FD / 10, wall: WH / 10, doorHalf: 1.05, wallThick: 0.3 };
/** Local spots (units at scale 1, +z is the door side). */
export const SMITHY_SPOTS = {
  forge: { x: -1.9, z: -1.95 },
  anvils: [{ x: 0.9, z: -0.5, rot: 0.25 }, { x: 2.5, z: 0.9, rot: -0.5 }],
  smith: { x: -2.3, z: 1.3 },
};

const ROOFS = {
  teal: [0x174e48, 0x1f6f66],
  slate: [0x4a5160, 0x5c6370],
  rust: [0x93402c, 0xa8452f],
};

/**
 * A timber-and-stone smithy a hunter can walk into. The walls and floor are one model and the roof another, so the
 * roof can be lifted off while someone is inside. The forge and anvils are placed separately (placeSmithy).
 * Faces local +Z. Returns { body, roof } part lists.
 */
export function buildSmithyHall(seed = 11, roofKind = 'teal', scale = 1) {
  const stone = (x, y, z) => J(((x >> 1) + (z >> 1) + (y >> 1)) % 2 ? 0x8d8880 : 0x6e6a64, x, y, z, seed, 0.07);
  const timber = (x, y, z) => J(0x6a4328, x, y, z, seed + 2, 0.06);
  const dark = (x, y, z) => J(0x4a2e1c, x, y, z, seed + 6, 0.05);
  const plaster = (x, y, z) => J(y % 6 === 0 ? 0xd9c7a4 : 0xefe2c8, x, y, z, seed + 3, 0.04);
  const iron = (x, y, z) => J(0x59606a, x, y, z, seed + 5, 0.05);
  const [roofA, roofB] = ROOFS[roofKind] || ROOFS.teal;
  const tile = (x, y, z) => J((x + (y % 2 ? 2 : 0)) % 4 === 0 ? roofA : roofB, x, y, z, seed + 4, 0.05);

  const B = new VoxelModel(FW + MG * 2, WH + 4, FD + MG * 2 + 4);
  // A plank floor: boards run front to back, with darker seams and staggered butt joints.
  const plank = (x, y, z) => {
    const board = Math.floor(x / 6);
    const seam = x % 6 === 0 || (z + board * 11) % 26 === 0;
    return J(seam ? 0x5a3a20 : board % 3 === 0 ? 0x9a6a3c : board % 3 === 1 ? 0x8a5c32 : 0xa47444, x, y, z, seed + 1 + board, 0.05);
  };
  B.box(X0, 0, Z0, X1, 1, Z1, plank);
  // A worn step outside the door.
  B.box(DOOR.x0 - 2, 0, Z1 + 1, DOOR.x1 + 2, 0, Z1 + 4, stone);

  const wall = (x0, z0, x1, z1) => {
    B.box(x0, 1, z0, x1, 7, z1, stone);
    B.box(x0, 8, z0, x1, WH, z1, plaster);
    B.box(x0, WH - 2, z0, x1, WH, z1, timber);
    B.box(x0, 8, z0, x1, 8, z1, timber);
  };
  wall(X0, Z0, X1, Z0 + 2);
  wall(X0, Z1 - 2, X1, Z1);
  wall(X0, Z0, X0 + 2, Z1);
  wall(X1 - 2, Z0, X1, Z1);
  // Posts at the corners and along the long walls.
  for (const x of [X0, X0 + 28, X1 - 30, X1 - 2]) for (const z of [Z0, Z1 - 2]) B.box(x, 1, z, x + 2, WH, z + 2, timber);
  for (const z of [Z0 + 30]) for (const x of [X0, X1 - 2]) B.box(x, 1, z, x + 2, WH, z + 2, timber);

  // The doorway, with a heavy frame.
  B.carve(DOOR.x0, 1, Z1 - 2, DOOR.x1, DOOR.top, Z1);
  B.box(DOOR.x0 - 2, 1, Z1 - 2, DOOR.x0 - 1, DOOR.top + 2, Z1, dark);
  B.box(DOOR.x1 + 1, 1, Z1 - 2, DOOR.x1 + 2, DOOR.top + 2, Z1, dark);
  B.box(DOOR.x0 - 2, DOOR.top + 1, Z1 - 2, DOOR.x1 + 2, DOOR.top + 2, Z1, dark);
  // The sign over the door: an anvil on a board.
  B.box(CX - 7, DOOR.top + 3, Z1 + 1, CX + 6, WH - 1, Z1 + 1, dark);
  B.box(CX - 4, DOOR.top + 5, Z1 + 2, CX + 3, DOOR.top + 5, Z1 + 2, 0xd7dee6);
  B.box(CX - 2, DOOR.top + 4, Z1 + 2, CX + 1, DOOR.top + 4, Z1 + 2, 0xb7c0c8);

  // Open windows: front, sides and back. They are real openings, so the fire shows from the road.
  const win = (x0, z0, x1, z1) => {
    B.carve(x0, 12, z0, x1, 21, z1);
    const alongX = x1 - x0 > z1 - z0;
    if (alongX) {
      B.box(x0 - 1, 11, z0, x1 + 1, 11, z1, dark);
      B.box(x0 - 1, 22, z0, x1 + 1, 22, z1, dark);
      B.box((x0 + x1) >> 1, 12, z0 + 1, (x0 + x1) >> 1, 21, z0 + 1, iron);
    } else {
      B.box(x0, 11, z0 - 1, x1, 11, z1 + 1, dark);
      B.box(x0, 22, z0 - 1, x1, 22, z1 + 1, dark);
      B.box(x0 + 1, 12, (z0 + z1) >> 1, x0 + 1, 21, (z0 + z1) >> 1, iron);
    }
  };
  win(X0 + 10, Z1 - 2, X0 + 22, Z1);
  win(X1 - 22, Z1 - 2, X1 - 10, Z1);
  win(X0, Z0 + 12, X0 + 2, Z0 + 24);
  win(X0, Z0 + 38, X0 + 2, Z0 + 50);
  win(X1 - 2, Z0 + 12, X1, Z0 + 24);
  win(X1 - 2, Z0 + 38, X1, Z0 + 50);
  win(X1 - 34, Z0, X1 - 22, Z0 + 2);

  // Inside: a stack of bars and a workbench on the back wall, a quench trough, a coal bin and a tool rack.
  B.box(X1 - 16, 1, Z0 + 4, X1 - 5, 2, Z0 + 11, timber);
  for (let k = 0; k < 4; k++) B.box(X1 - 15 + (k % 2), 3 + k, Z0 + 5, X1 - 6 - (k % 2), 3 + k, Z0 + 10, k % 2 ? 0x8d969e : 0xd7dee6);
  B.box(X1 - 40, 8, Z0 + 3, X1 - 20, 9, Z0 + 9, timber);
  for (const x of [X1 - 40, X1 - 21]) B.box(x, 1, Z0 + 4, x + 1, 7, Z0 + 8, dark);
  B.box(X1 - 37, 10, Z0 + 4, X1 - 33, 10, Z0 + 6, iron);
  B.box(X1 - 29, 10, Z0 + 5, X1 - 23, 11, Z0 + 7, 0xb8743a);
  B.box(X1 - 11, 1, Z1 - 22, X1 - 4, 5, Z1 - 8, timber);
  B.box(X1 - 10, 5, Z1 - 21, X1 - 5, 5, Z1 - 9, 0x3a6f9a);
  B.box(X0 + 4, 1, Z1 - 16, X0 + 13, 6, Z1 - 5, dark);
  B.box(X0 + 5, 6, Z1 - 15, X0 + 12, 7, Z1 - 6, (x, y, z) => J((x + z) % 3 ? 0x1c1c20 : 0x2c2a2e, x, y, z, seed + 8, 0.08));
  B.box(X0 + 3, 16, Z0 + 28, X0 + 3, 17, Z0 + 36, dark);
  for (let k = 0; k < 4; k++) {
    const z = Z0 + 29 + k * 2;
    B.box(X0 + 3, 10 + (k % 2), z, X0 + 3, 15, z, k % 2 ? 0xb7c0c8 : 0x8d969e);
  }

  // The roof: a hipped cap, the ridge beam, and the forge's flue through it.
  const R = new VoxelModel(FW + MG * 2, 34, FD + MG * 2 + 4);
  const layers = 11;
  for (let i = 0; i < layers; i++) {
    const y = i * 2;
    R.box(X0 - 4 + i * 3, y, Z0 - 4 + i * 3, X1 + 4 - i * 3, y + 1, Z1 + 4 - i * 3, tile);
  }
  R.box(X0 - 4 + layers * 3, layers * 2, CZ - 1, X1 + 4 - layers * 3, layers * 2, CZ, dark);
  R.box(X0 - 4, 0, Z0 - 4, X1 + 4, 0, Z1 + 4, (x, y, z) => (x <= X0 - 3 || x >= X1 + 3 || z <= Z0 - 3 || z >= Z1 + 3 ? dark(x, y, z) : tile(x, y, z)));
  R.box(FLUE.x0, 0, FLUE.z0, FLUE.x1, 28, FLUE.z1, stone);
  R.box(FLUE.x0 - 1, 28, FLUE.z0 - 1, FLUE.x1 + 1, 30, FLUE.z1 + 1, stone);
  R.box(FLUE.x0 + 2, 30, FLUE.z0 + 2, FLUE.x1 - 2, 30, FLUE.z1 - 2, 0x2a2e32);

  const size = 0.1 * scale;
  return {
    body: bundle([[B, size, CX, 0, CZ]]),
    roof: bundle([[R, size, CX, 0, CZ]]),
  };
}

const meshes = (world, parts, parent) => {
  for (const p of parts) {
    const mat = p.kind === 'solid' ? world.mats.solid : p.kind === 'glow' ? world.mats.glow : world.mats.window;
    const mesh = new THREE.Mesh(p.geo, mat);
    mesh.castShadow = p.kind === 'solid';
    mesh.receiveShadow = p.kind === 'solid';
    parent.add(mesh);
  }
  return parent;
};

/**
 * Stands a walk-in smithy in the world: hall, roof, a forge and two anvils, with walls that stop movement and a
 * doorway that does not. `rot` is a quarter turn (0 faces +z). Registers the forge in world.smelters (ore into
 * bars), the anvils in world.anvils (bars into gear) and the hall in world.walkIns (the roof lifts off inside).
 */
export function placeSmithy(world, { x, z, y = world.heightAt(x, z), rot = 0, scale = 1, seed = 11, roof = 'teal', name = 'Smithy' }) {
  const q = ((Math.round(rot / (Math.PI / 2)) % 4) + 4) % 4;
  const cos = [1, 0, -1, 0][q];
  const sin = [0, 1, 0, -1][q];
  const toWorld = (lx, lz) => ({ x: x + (lx * cos + lz * sin) * scale, z: z + (-lx * sin + lz * cos) * scale });
  const half = (hw, hd) => (q % 2 ? [hd * scale, hw * scale] : [hw * scale, hd * scale]);
  const S = SMITHY_SIZE;
  const hw = S.w / 2;
  const hd = S.d / 2;

  const g = new THREE.Group();
  g.name = 'smithy';
  g.position.set(x, y - 0.05 * scale, z);
  g.rotation.y = q * (Math.PI / 2);
  const kit = buildSmithyHall(seed, roof, scale);
  meshes(world, kit.body, g);
  const roofG = meshes(world, kit.roof, new THREE.Group());
  roofG.name = 'smithy-roof';
  roofG.position.y = (WH / 10) * scale;
  g.add(roofG);
  world.group.add(g);

  // Walls stop movement; the doorway is left open.
  const t = S.wallThick / 2;
  const wallBox = (lx, lz, bw, bd) => {
    const p = toWorld(lx, lz);
    const [a, b] = half(bw, bd);
    world.box(p.x, p.z, a, b);
  };
  wallBox(0, -hd + t, hw, t);
  wallBox(-hw + t, 0, t, hd);
  wallBox(hw - t, 0, t, hd);
  const side = (hw - S.doorHalf) / 2;
  wallBox(-hw + side, hd - t, side, t);
  wallBox(hw - side, hd - t, side, t);
  // Many small marks, not one big one: the scatter only looks a few steps around each spot it tries.
  for (let lz = -hd - 1; lz <= hd + 2.01; lz += 1.5) for (let lx = -hw - 1; lx <= hw + 1.01; lx += 1.5) {
    const p = toWorld(lx, lz);
    world.occupy(p.x, p.z, 1.6 * scale);
  }

  /** The plank floor stands this far above the ground; world.heightAt answers with it inside the walls. */
  const lift = 0.15 * scale;
  const station = (parts, lx, lz, turn, size, label) => {
    const p = toWorld(lx, lz);
    const sg = meshes(world, parts, new THREE.Group());
    sg.position.set(p.x, y + lift, p.z);
    sg.rotation.y = q * (Math.PI / 2) + turn;
    sg.scale.setScalar(size);
    world.group.add(sg);
    return { x: p.x, y: y + lift, z: p.z, group: sg, name: label };
  };
  const fs = Math.min(1.5, 1.2 * Math.sqrt(scale));
  const forge = station(world.models.forge, SMITHY_SPOTS.forge.x, SMITHY_SPOTS.forge.z, 0, fs, `${name} Forge`);
  wallBox(SMITHY_SPOTS.forge.x, SMITHY_SPOTS.forge.z, 1.15 * fs / scale, 0.8 * fs / scale);
  world.lightSpots.push({ x: forge.x, y: y + 1.1, z: forge.z, color: 0xff7a22 });
  const as = Math.min(1.4, 1.1 * Math.sqrt(scale));
  const anvils = SMITHY_SPOTS.anvils.map((a) => {
    const st = station(world.models.anvil, a.x, a.z, a.rot, as, `${name} Anvil`);
    world.circle(st.x, st.z, 0.42 * as);
    return st;
  });

  const doorOut = toWorld(0, hd + 1.4);
  const smith = toWorld(SMITHY_SPOTS.smith.x, SMITHY_SPOTS.smith.z);
  /** True inside the walls, and on the doorstep so the roof is already off as a hunter steps in. */
  const inside = (px, pz) => {
    const dx = (px - x) / scale;
    const dz = (pz - z) / scale;
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    return Math.abs(lx) < hw + 0.1 && lz > -hd - 0.1 && lz < hd + 0.9;
  };
  const ex = (q % 2 ? hd : hw) * scale;
  const ez = (q % 2 ? hw : hd) * scale;
  /** The floor's height at (px, pz), or null outside the walls. */
  const floorAt = (px, pz) => (Math.abs(px - x) < ex && Math.abs(pz - z) < ez ? y + lift : null);
  const hall = { x, y, z, group: g, roof: roofG, name, forge, anvils, inside, floorAt, door: doorOut, smith, scale, q };
  (world.smelters ||= []).push(forge);
  (world.anvils ||= []).push(...anvils);
  (world.walkIns ||= []).push(hall);
  return hall;
}
