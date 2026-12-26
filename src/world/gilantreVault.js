import * as THREE from 'three';
import { CRATE_SCALE, buildStorageCrate } from './storageCrate.js';
import { buildVaultFooting, buildVaultHall } from './vaultKit.js';

export { buildVaultFooting, buildVaultHall };

/** The strongroom's footprint in voxels (0.1 units at scale 1): 6.4 wide, 5.2 deep, walls 3 tall. */
const FW = 64;
const FD = 52;
const WH = 30;
const MG = 6;
const X0 = MG;
const CX = MG + FW / 2, CZ = MG + FD / 2;
/** The keeper's counter, in voxels: a stone bench across the left half, the keeper behind it. */
const COUNTER = { x0: X0 + 3, x1: CX - 6, z0: CZ - 6, z1: CZ - 3 };

export const VAULT_SIZE = { w: FW / 10, d: FD / 10, wall: WH / 10, doorHalf: 1.05, wallThick: 0.3 };
/** Local spots (units at scale 1, +z is the door side). */
export const VAULT_SPOTS = {
  crate: { x: 1.6, z: -1.15 },
  keeper: { x: -1.7, z: -1.05 },
  counter: { x: ((COUNTER.x0 + COUNTER.x1 + 1) / 2 - CX) / 10, z: ((COUNTER.z0 + COUNTER.z1 + 1) / 2 - CZ) / 10, hw: (COUNTER.x1 - COUNTER.x0 + 1) / 20, hd: (COUNTER.z1 - COUNTER.z0 + 1) / 20 },
};
/** Gilantre's vault: north-west of the plaza, between the town hall and the fountain, its door facing east. */
export const GILANTRE_VAULT = { x: 418.6, z: 126.4, rot: Math.PI / 2 };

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
