import * as THREE from 'three';
import { buildSmithyHall } from './smithyHall.js';

export { buildSmithyHall };

/** The hall's footprint in units at scale 1: its walls stand 3 tall and 0.3 thick round a doorway 2.1 wide. */
export const SMITHY_SIZE = { w: 8.4, d: 6.4, wall: 3, doorHalf: 1.05, wallThick: 0.3 };
/** Local spots (units at scale 1, +z is the door side). */
export const SMITHY_SPOTS = {
  forge: { x: -1.9, z: -1.95 },
  anvils: [{ x: 0.9, z: -0.5, rot: 0.25 }, { x: 2.5, z: 0.9, rot: -0.5 }],
  smith: { x: -2.3, z: 1.3 },
};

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
  roofG.position.y = S.wall * scale;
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
