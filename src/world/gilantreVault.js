import * as THREE from 'three';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { bundle } from './models.js';
import { CRATE_SCALE, buildStorageCrate } from './storageCrate.js';

const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

/** The strongroom's footprint in voxels (0.1 units at scale 1): 6.4 wide, 5.2 deep, walls 3 tall. */
const FW = 64;
const FD = 52;
const WH = 30;
const MG = 6;
const X0 = MG, X1 = MG + FW - 1, Z0 = MG, Z1 = MG + FD - 1;
const CX = MG + FW / 2, CZ = MG + FD / 2;
/** The doorway, in voxels across the front wall. */
const DOOR = { x0: CX - 11, x1: CX + 10, top: 24 };
/** The keeper's counter, in voxels: a stone bench across the left half, the keeper behind it. */
const COUNTER = { x0: X0 + 3, x1: CX - 6, z0: CZ - 6, z1: CZ - 3, top: 10 };

export const VAULT_SIZE = { w: FW / 10, d: FD / 10, wall: WH / 10, doorHalf: 1.05, wallThick: 0.3 };
/** Local spots (units at scale 1, +z is the door side). */
export const VAULT_SPOTS = {
  crate: { x: 1.6, z: -1.15 },
  keeper: { x: -1.7, z: -1.05 },
  counter: { x: ((COUNTER.x0 + COUNTER.x1 + 1) / 2 - CX) / 10, z: ((COUNTER.z0 + COUNTER.z1 + 1) / 2 - CZ) / 10, hw: (COUNTER.x1 - COUNTER.x0 + 1) / 20, hd: (COUNTER.z1 - COUNTER.z0 + 1) / 20 },
};
/** Gilantre's vault: north-west of the plaza, between the town hall and the fountain, its door facing east. */
export const GILANTRE_VAULT = { x: 418.6, z: 126.4, rot: Math.PI / 2 };

/** A voxel model whose box() and carve() take in their last coordinate, as this file names them (VoxelModel's stop short of it). */
function blocks(w, h, d) {
  const model = new VoxelModel(w, h, d);
  return {
    model,
    box: (x0, y0, z0, x1, y1, z1, color, glow) => model.box(x0, y0, z0, x1 + 1, y1 + 1, z1 + 1, color, glow),
    carve: (x0, y0, z0, x1, y1, z1) => model.carve(x0, y0, z0, x1 + 1, y1 + 1, z1 + 1),
  };
}

/**
 * A stone strongroom a hunter can walk into: ashlar walls with iron bands, barred windows, an iron-framed door under
 * a gold key, shelves of lock boxes and the keeper's counter inside. The walls and floor are one model and the slate
 * roof another, so the roof can be lifted off while someone is inside. Faces local +Z. Returns { body, roof }.
 */
export function buildVaultHall(seed = 31, scale = 1) {
  const stone = (x, y, z) => J(((x >> 2) + (y >> 1) + (z >> 2)) % 2 ? 0x9a958c : 0x86817a, x, y, z, seed, 0.06);
  const plinth = (x, y, z) => J(0x5e5a55, x, y, z, seed + 1, 0.06);
  const quoin = (x, y, z) => J((y >> 2) % 2 ? 0xc2bcae : 0xb0aa9c, x, y, z, seed + 2, 0.04);
  const iron = (x, y, z) => J(0x3c4048, x, y, z, seed + 5, 0.05);
  const gold = (x, y, z) => J(0xe6b73c, x, y, z, seed + 7, 0.05);
  const dark = (x, y, z) => J(0x3a2415, x, y, z, seed + 6, 0.05);
  const slate = (x, y, z) => J((x + (y % 2 ? 2 : 0)) % 4 === 0 ? 0x3e4552 : 0x4a5160, x, y, z, seed + 4, 0.05);
  const flag = (x, y, z) => J(((x >> 3) + (z >> 3)) % 2 ? 0x77736c : 0x8c877e, x, y, z, seed + 3, 0.05);

  const B = blocks(FW + MG * 2, WH + 4, FD + MG * 2 + 4);
  // A flagstone floor, and a worn step outside the door.
  B.box(X0, 0, Z0, X1, 1, Z1, flag);
  B.box(DOOR.x0 - 2, 0, Z1 + 1, DOOR.x1 + 2, 0, Z1 + 4, plinth);

  const wall = (x0, z0, x1, z1) => {
    B.box(x0, 1, z0, x1, 5, z1, plinth);
    B.box(x0, 6, z0, x1, WH, z1, stone);
    for (const y of [9, WH - 2]) B.box(x0, y, z0, x1, y, z1, iron);
  };
  wall(X0, Z0, X1, Z0 + 2);
  wall(X0, Z1 - 2, X1, Z1);
  wall(X0, Z0, X0 + 2, Z1);
  wall(X1 - 2, Z0, X1, Z1);
  // Pale quoins at the corners, standing a voxel proud.
  for (const [x, z] of [[X0 - 1, Z0 - 1], [X1 - 2, Z0 - 1], [X0 - 1, Z1 - 2], [X1 - 2, Z1 - 2]]) B.box(x, 1, z, x + 3, WH, z + 3, quoin);

  // The doorway: an iron frame, the two iron-studded leaves swung open against the inside of the front wall.
  B.carve(DOOR.x0, 1, Z1 - 2, DOOR.x1, DOOR.top, Z1);
  B.box(DOOR.x0 - 2, 1, Z1 - 3, DOOR.x0 - 1, DOOR.top + 2, Z1 + 1, iron);
  B.box(DOOR.x1 + 1, 1, Z1 - 3, DOOR.x1 + 2, DOOR.top + 2, Z1 + 1, iron);
  B.box(DOOR.x0 - 2, DOOR.top + 1, Z1 - 3, DOOR.x1 + 2, DOOR.top + 2, Z1 + 1, iron);
  const leaf = (x0, x1) => {
    B.box(x0, 1, Z1 - 4, x1, DOOR.top - 1, Z1 - 4, dark);
    for (let y = 4; y < DOOR.top - 1; y += 6) B.box(x0, y, Z1 - 5, x1, y, Z1 - 5, iron);
  };
  leaf(DOOR.x0 - 12, DOOR.x0 - 3);
  leaf(DOOR.x1 + 3, DOOR.x1 + 12);
  // The sign over the door: a gold key on a dark board.
  B.box(CX - 8, DOOR.top + 3, Z1 + 1, CX + 7, WH - 3, Z1 + 1, dark);
  B.box(CX - 6, DOOR.top + 4, Z1 + 2, CX - 3, DOOR.top + 4, Z1 + 2, gold);
  B.box(CX - 6, DOOR.top + 4, Z1 + 2, CX - 6, DOOR.top + 1 + 4, Z1 + 2, gold);
  B.box(CX - 3, DOOR.top + 4, Z1 + 2, CX - 3, DOOR.top + 1 + 4, Z1 + 2, gold);
  B.box(CX - 6, DOOR.top + 1 + 4, Z1 + 2, CX - 3, DOOR.top + 1 + 4, Z1 + 2, gold);
  B.box(CX - 2, DOOR.top + 4, Z1 + 2, CX + 5, DOOR.top + 4, Z1 + 2, gold);
  B.box(CX + 2, DOOR.top + 3, Z1 + 2, CX + 2, DOOR.top + 3, Z1 + 2, gold);
  B.box(CX + 4, DOOR.top + 3, Z1 + 2, CX + 5, DOOR.top + 3, Z1 + 2, gold);

  // Narrow barred windows high in the side walls and either side of the door.
  const win = (x0, z0, x1, z1) => {
    B.carve(x0, 13, z0, x1, 21, z1);
    const alongX = x1 - x0 > z1 - z0;
    if (alongX) {
      for (let x = x0 + 1; x < x1; x += 2) B.box(x, 13, z0 + 1, x, 21, z0 + 1, iron);
      B.box(x0 - 1, 12, z0, x1 + 1, 12, z1, quoin);
    } else {
      for (let z = z0 + 1; z < z1; z += 2) B.box(x0 + 1, 13, z, x0 + 1, 21, z, iron);
      B.box(x0, 12, z0 - 1, x1, 12, z1 + 1, quoin);
    }
  };
  win(X0 + 7, Z1 - 2, X0 + 13, Z1);
  win(X1 - 13, Z1 - 2, X1 - 7, Z1);
  win(X0, CZ - 4, X0 + 2, CZ + 4);
  win(X1 - 2, CZ - 4, X1, CZ + 4);

  // Shelves of lock boxes on the back wall and down the right side, each with a gold hasp.
  const boxes = (x0, z0, x1, z1, alongX) => {
    for (const y of [1, 9, 17]) {
      B.box(x0, y + 6, z0, x1, y + 6, z1, dark);
      const len = alongX ? x1 - x0 : z1 - z0;
      for (let i = 0; i + 4 <= len; i += 6) {
        const tint = [0x6a4328, 0x4a5160, 0x7a2a2a, 0x2f5a46][(i / 6 + y) % 4];
        const col = (x, yy, z) => J(tint, x, yy, z, seed + i + y, 0.05);
        if (alongX) {
          B.box(x0 + i, y, z0, x0 + i + 4, y + 4, z1, col);
          B.box(x0 + i + 2, y + 2, z1 + 1, x0 + i + 2, y + 2, z1 + 1, gold);
        } else {
          B.box(x0, y, z0 + i, x1, y + 4, z0 + i + 4, col);
          B.box(x0 - 1, y + 2, z0 + i + 2, x0 - 1, y + 2, z0 + i + 2, gold);
        }
      }
    }
  };
  boxes(X0 + 3, Z0 + 3, X1 - 3, Z0 + 5, true);
  boxes(X1 - 5, Z0 + 9, X1 - 3, CZ - 6, false);

  // The keeper's counter: stone, with a ledger, a pen and a pair of scales on top.
  B.box(COUNTER.x0, 1, COUNTER.z0, COUNTER.x1, COUNTER.top - 1, COUNTER.z1, quoin);
  B.box(COUNTER.x0 - 1, COUNTER.top, COUNTER.z0 - 1, COUNTER.x1 + 1, COUNTER.top, COUNTER.z1 + 1, dark);
  B.box(COUNTER.x0 + 3, COUNTER.top + 1, COUNTER.z0, COUNTER.x0 + 8, COUNTER.top + 1, COUNTER.z1, 0xefe2c8);
  B.box(COUNTER.x0 + 5, COUNTER.top + 1, COUNTER.z0 + 1, COUNTER.x0 + 5, COUNTER.top + 1, COUNTER.z1 - 1, 0x2a2420);
  B.box(COUNTER.x1 - 5, COUNTER.top + 1, CZ - 5, COUNTER.x1 - 5, COUNTER.top + 6, CZ - 5, gold);
  B.box(COUNTER.x1 - 8, COUNTER.top + 6, CZ - 5, COUNTER.x1 - 2, COUNTER.top + 6, CZ - 5, gold);
  for (const x of [COUNTER.x1 - 8, COUNTER.x1 - 2]) B.box(x - 1, COUNTER.top + 3, CZ - 6, x + 1, COUNTER.top + 3, CZ - 4, gold);
  // A wall lamp either side of the keeper.
  for (const x of [X0 + 3, CX - 2]) B.box(x, 18, Z0 + 3, x + 1, 20, Z0 + 3, 0xffd27a, true);

  // The roof: a steep hipped slate cap with a dark eave and a gold finial.
  const R = blocks(FW + MG * 2, 34, FD + MG * 2 + 4);
  const layers = 9;
  for (let i = 0; i < layers; i++) {
    const y = i * 2;
    R.box(X0 - 3 + i * 3, y, Z0 - 3 + i * 3, X1 + 3 - i * 3, y + 1, Z1 + 3 - i * 3, slate);
  }
  R.box(X0 - 3, 0, Z0 - 3, X1 + 3, 0, Z1 + 3, (x, y, z) => (x <= X0 - 2 || x >= X1 + 2 || z <= Z0 - 2 || z >= Z1 + 2 ? dark(x, y, z) : slate(x, y, z)));
  R.box(CX - 1, layers * 2, CZ - 1, CX, layers * 2 + 4, CZ, gold);
  R.box(CX - 2, layers * 2 + 5, CZ - 2, CX + 1, layers * 2 + 6, CZ + 1, gold);

  const size = 0.1 * scale;
  return {
    body: bundle([[B.model, size, CX, 0, CZ]]),
    roof: bundle([[R.model, size, CX, 0, CZ]]),
  };
}

/**
 * Stone courses under a vault whose floor stands above lower ground on one side: `drop` units deep, under the walls
 * and the doorstep. Its top is at y 0, where the hall's floor begins; where the ground is high it is simply buried.
 */
export function buildVaultFooting(drop, seed = 31, scale = 1) {
  const rows = Math.max(1, Math.round((drop / scale) * 10));
  const course = (x, y, z) => J((((x + (y >> 1) * 3) >> 3) + ((z + (y >> 1) * 3) >> 3)) % 2 ? 0x5e5a55 : 0x6d6862, x, y, z, seed + 1, 0.07);
  const F = blocks(FW + MG * 2, rows, FD + MG * 2 + 4);
  const top = rows - 1;
  F.box(X0 - 1, 0, Z0 - 1, X1 + 1, top, Z0 + 2, course);
  F.box(X0 - 1, 0, Z1 - 2, X1 + 1, top, Z1 + 1, course);
  F.box(X0 - 1, 0, Z0, X0 + 2, top, Z1, course);
  F.box(X1 - 2, 0, Z0, X1 + 1, top, Z1, course);
  F.box(DOOR.x0 - 2, 0, Z1 + 1, DOOR.x1 + 2, top, Z1 + 4, course);
  return bundle([[F.model, 0.1 * scale, CX, rows, CZ]]);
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

/** Turns a quarter-turn `rot` into the local-to-world helpers placeVault and vaultKeeperSpot share. */
function frame({ x, z, rot = 0, scale = 1 }) {
  const q = ((Math.round(rot / (Math.PI / 2)) % 4) + 4) % 4;
  const cos = [1, 0, -1, 0][q];
  const sin = [0, 1, 0, -1][q];
  const toWorld = (lx, lz) => ({ x: x + (lx * cos + lz * sin) * scale, z: z + (-lx * sin + lz * cos) * scale });
  return { q, cos, sin, toWorld };
}

/** Where the Vault Keeper stands behind the counter, facing the door (an NPC spot: x, z, yaw). */
export function vaultKeeperSpot(site = GILANTRE_VAULT) {
  const { q, toWorld } = frame(site);
  const p = toWorld(VAULT_SPOTS.keeper.x, VAULT_SPOTS.keeper.z);
  return { x: p.x, z: p.z, yaw: q * (Math.PI / 2) };
}

/**
 * Stands a walk-in vault in the world: hall, roof, the keeper's counter and a storage crate, with walls that stop
 * movement and a doorway that does not. `rot` is a quarter turn (0 faces +z). The hall goes in world.walkIns (the
 * roof lifts off inside); the returned `crate` is a storage crate like Oakhollow's (world.storageCrates()). On a
 * slope, `y` is the floor's ground and `footing` how far (units) the stone under the walls reaches below it.
 */
export function placeVault(world, { x, z, y = world.heightAt(x, z), rot = 0, scale = 1, seed = 31, name = 'Vault', footing = 0 }) {
  const { q, cos, sin, toWorld } = frame({ x, z, rot, scale });
  const half = (hw, hd) => (q % 2 ? [hd * scale, hw * scale] : [hw * scale, hd * scale]);
  const S = VAULT_SIZE;
  const hw = S.w / 2;
  const hd = S.d / 2;

  const g = new THREE.Group();
  g.name = 'vault';
  g.position.set(x, y - 0.05 * scale, z);
  g.rotation.y = q * (Math.PI / 2);
  const kit = buildVaultHall(seed, scale);
  meshes(world, kit.body, g);
  if (footing > 0) meshes(world, buildVaultFooting(footing, seed, scale), g);
  const roofG = meshes(world, kit.roof, new THREE.Group());
  roofG.name = 'vault-roof';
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
  const C = VAULT_SPOTS.counter;
  wallBox(C.x, C.z, C.hw, C.hd);
  // Many small marks over the floor and the doorstep, not one big one: the scatter only looks a few steps around
  // each spot it tries. They stop at the walls so the town's props (a fountain, a bell) can stand close by.
  for (let lz = -hd + 0.6; lz <= hd + 1.61; lz += 1) for (let lx = -hw + 0.6; lx <= hw - 0.59; lx += 1) {
    const p = toWorld(lx, lz);
    world.occupy(p.x, p.z, 0.9 * scale);
  }

  /** The flagstones stand this far above the ground; world.heightAt answers with it inside the walls. */
  const lift = 0.15 * scale;
  // The storage crate, its lid on a hinge and its pennant on the lid, as at Oakhollow and the Falenstine Vault.
  const cp = toWorld(VAULT_SPOTS.crate.x, VAULT_SPOTS.crate.z);
  const crateKit = buildStorageCrate(seed);
  const cg = new THREE.Group();
  cg.name = 'vault-storage-crate';
  cg.position.set(cp.x, y + lift, cp.z);
  cg.rotation.y = q * (Math.PI / 2);
  cg.scale.setScalar(CRATE_SCALE * Math.min(1.2, scale));
  meshes(world, crateKit.body, cg);
  const lid = new THREE.Group();
  lid.position.set(crateKit.hinge.x, crateKit.hinge.y, crateKit.hinge.z);
  meshes(world, crateKit.lid, lid);
  cg.add(lid);
  const flagG = new THREE.Group();
  flagG.position.set(crateKit.flagAt.x, crateKit.flagAt.y, crateKit.flagAt.z);
  meshes(world, crateKit.flag, flagG);
  lid.add(flagG);
  world.group.add(cg);
  wallBox(VAULT_SPOTS.crate.x, VAULT_SPOTS.crate.z, 1.45 * CRATE_SCALE, 1.1 * CRATE_SCALE);
  const crate = { x: cp.x, y: y + lift, z: cp.z, group: cg, lid, flag: flagG, open: false, name: `${name} Crate` };
  world.lightSpots.push({ x: cp.x, y: y + 2.2 * scale, z: cp.z, color: 0xffc866 });
  const kp = toWorld(-0.6, -2.0);
  world.lightSpots.push({ x: kp.x, y: y + 2.2 * scale, z: kp.z, color: 0xffd27a });

  const doorOut = toWorld(0, hd + 1.4);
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
  const hall = { x, y, z, group: g, roof: roofG, name, crate, inside, floorAt, door: doorOut, keeper: vaultKeeperSpot({ x, z, rot, scale }), scale, q };
  (world.walkIns ||= []).push(hall);
  return hall;
}
