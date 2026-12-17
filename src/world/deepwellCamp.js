import * as THREE from 'three';
import { CRATE_SCALE, buildStorageCrate } from './storageCrate.js';
import { buildCampfire, buildOrePile } from './gatherModels.js';

/**
 * The Deepwell Mining Camp: a small camp on the sand north of the Great Dig's ramp (SAND_MINE in
 * src/world/desert.js), past the miners' yard. It keeps a storage vault (a storage crate like Oakhollow's: every
 * crate opens the one storage box, world.storageCrates()) and an open-air smelting forge (world.smelters: ore
 * into bars, the same as Bram's Forge). Scenery only, the same on every screen, so it needs nothing from World 1.
 */
export const DEEPWELL_CAMP = {
  x: -74,
  z: 465.5,
  /** Offsets from the camp's centre. +z looks south, toward the dig. */
  vault: { dx: -4.6, dz: 0.4 },
  forge: { dx: 4.6, dz: 0.2 },
  fire: { dx: 0, dz: -2.2 },
  tent: { dx: 0, dz: -6.4 },
  /** The clearing kept free of cactus, scrub and rocks. */
  clear: 7.5,
};

/** Keep the camp's clearing free; runs before the desert's scatter so nothing grows into it. */
export function reserveDeepwellCamp(world) {
  const { x, z, clear } = DEEPWELL_CAMP;
  // Many small marks, not one big one: the scatter only looks a few steps around each spot it tries.
  for (let dz = -clear; dz <= clear; dz += 1.5) {
    for (let dx = -clear; dx <= clear; dx += 1.5) {
      if (Math.hypot(dx, dz) <= clear) world.occupy(x + dx, z + dz, 1.6);
    }
  }
}

const addParts = (world, parts, parent) => {
  for (const p of parts) {
    const mat = p.kind === 'solid' ? world.mats.solid : p.kind === 'glow' ? world.mats.glow : world.mats.window;
    const mesh = new THREE.Mesh(p.geo, mat);
    mesh.castShadow = p.kind === 'solid';
    mesh.receiveShadow = p.kind === 'solid';
    parent.add(mesh);
  }
  return parent;
};

/** The vault: the storage crate model, lid and pennant on hinges, facing the camp fire. */
function placeVault(world, x, z, rot) {
  const kit = buildStorageCrate(19);
  const y = world.heightAt(x, z);
  const g = new THREE.Group();
  g.name = 'deepwell-storage-vault';
  g.position.set(x, y, z);
  g.rotation.y = rot;
  g.scale.setScalar(CRATE_SCALE);
  addParts(world, kit.body, g);
  const lid = new THREE.Group();
  lid.position.set(kit.hinge.x, kit.hinge.y, kit.hinge.z);
  addParts(world, kit.lid, lid);
  g.add(lid);
  const flag = new THREE.Group();
  flag.position.set(kit.flagAt.x, kit.flagAt.y, kit.flagAt.z);
  addParts(world, kit.flag, flag);
  lid.add(flag);
  world.group.add(g);
  world.box(x, z, 1.35 * CRATE_SCALE, 1.15 * CRATE_SCALE);
  world.lightSpots.push({ x, y: y + 1.2 * CRATE_SCALE, z, color: 0xffc866 });
  return { x, y, z, group: g, lid, flag, open: false, name: 'Deepwell Vault' };
}

/** The forge: the smithy's forge model standing in the open, registered as a smelter. */
function placeForge(world, x, z, rot) {
  const y = world.heightAt(x, z);
  const size = 1.2;
  const g = addParts(world, world.models.forge, new THREE.Group());
  g.name = 'deepwell-forge';
  g.position.set(x, y, z);
  g.rotation.y = rot;
  g.scale.setScalar(size);
  world.group.add(g);
  world.box(x, z, 0.8 * size, 1.15 * size);
  world.lightSpots.push({ x, y: y + 1.1, z, color: 0xff7a22 });
  const forge = { x, y, z, group: g, name: 'Deepwell Forge' };
  (world.smelters ||= []).push(forge);
  return forge;
}

/** Stands the camp: a tent, the vault, the forge and a fire between them, with stores stacked around. Returns world.deepwellCamp. */
export function placeDeepwellCamp(world) {
  const C = DEEPWELL_CAMP;
  const at = (o) => ({ x: C.x + o.dx, z: C.z + o.dz });
  const v = at(C.vault);
  const f = at(C.forge);
  const fireAt = at(C.fire);
  // The crate's front faces +x at a quarter turn; the forge's mouth faces -x: both look in at the fire.
  const vault = placeVault(world, v.x, v.z, 0);
  const forge = placeForge(world, f.x, f.z, -Math.PI / 2);
  const fire = buildCampfire('oak');
  world.putAt(fire.logs, fireAt.x, fireAt.z, 0.4, 1.15);
  world.putAt(fire.flame, fireAt.x, fireAt.z, 0.4, 1.15);
  world.circle(fireAt.x, fireAt.z, 0.55);
  world.lightSpots.push({ x: fireAt.x, y: world.heightAt(fireAt.x, fireAt.z) + 0.8, z: fireAt.z, color: 0xff9a3a });
  // A miners' tent behind the fire, supplies by the vault and a heap of ore waiting by the forge.
  const m = world.models;
  const put = (parts, dx, dz, rot, scale, r) => {
    if (!parts) return;
    const x = C.x + dx;
    const z = C.z + dz;
    world.putAt(parts, x, z, rot, scale);
    if (r) world.circle(x, z, r);
  };
  const tent = at(C.tent);
  put(m.desert?.tent, tent.x - C.x, tent.z - C.z, Math.PI, 1.1, 1.5);
  put(m.crate?.[0], C.vault.dx - 0.3, C.vault.dz - 2.0, 0.3, 1.1, 0.45);
  put(m.barrel?.[0], C.vault.dx + 0.9, C.vault.dz - 2.4, 0.2, 1.05, 0.4);
  put(m.crate?.[1], C.vault.dx - 0.2, C.vault.dz + 2.1, -0.4, 1.0, 0.4);
  put(buildOrePile(9), C.forge.dx + 0.2, C.forge.dz + 2.6, 0.5, 1.3, 0.8);
  put(m.barrel?.[1], C.forge.dx + 0.4, C.forge.dz - 2.2, 0.6, 1.0, 0.4);
  world.deepwellCamp = { x: C.x, z: C.z, vault, forge, crate: vault };
  return world.deepwellCamp;
}
