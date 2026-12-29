import * as THREE from 'three';
import { HIRE_SPOTS, TAVERN } from '../data/hirelings.js';
import { BAR, DAIS, HEARTH, KEEPER, TABLES, TAVERN_SIZE, buildTavernHall } from './tavernHall.js';

export { buildTavernHall, TAVERN_SIZE };

const quarter = (rot) => ((Math.round(rot / (Math.PI / 2)) % 4) + 4) % 4;
/** A place in the room (x and z from its middle, +z to the door) in the world. */
function toWorld({ x, z, rot = 0 }, lx, lz) {
  const q = quarter(rot);
  const [cos, sin] = [[1, 0, -1, 0][q], [0, 1, 0, -1][q]];
  return { x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos };
}
/** Where the keeper stands behind the bar, and each hunter for hire on the step, facing the door. */
export const keeperSpot = (site = TAVERN) => ({ ...toWorld(site, KEEPER.x, KEEPER.z), yaw: quarter(site.rot) * (Math.PI / 2) });
export const hireSpot = (id, site = TAVERN) => ({ ...toWorld(site, HIRE_SPOTS[id].x, HIRE_SPOTS[id].z), yaw: quarter(site.rot) * (Math.PI / 2) + Math.atan2(-HIRE_SPOTS[id].x, 5) * 0.5 });

/**
 * Stands the walk-in tavern in the world, as placeSmithy does the smithy: walls that stop movement and a doorway that does
 * not, a floor of its own, lights, and a hall in world.walkIns whose roof lifts off while a hunter is inside.
 */
export function placeTavern(world, site = TAVERN) {
  const { x, z, rot = 0, name } = site;
  const y = world.heightAt(x, z);
  const q = quarter(rot);
  const S = TAVERN_SIZE;
  const [hw, hd, t] = [S.w / 2, S.d / 2, S.wallThick / 2];
  const kit = buildTavernHall();
  const meshes = (parts, parent) => {
    for (const p of parts) {
      const mesh = new THREE.Mesh(p.geo, p.kind === 'solid' ? world.mats.solid : p.kind === 'glow' ? world.mats.glow : world.mats.window);
      mesh.castShadow = mesh.receiveShadow = p.kind === 'solid';
      parent.add(mesh);
    }
    return parent;
  };
  const g = meshes(kit.body, new THREE.Group());
  g.name = 'tavern';
  g.position.set(x, y - 0.05, z);
  g.rotation.y = q * (Math.PI / 2);
  const roof = meshes(kit.roof, new THREE.Group());
  roof.name = 'tavern-roof';
  roof.position.y = S.wall;
  g.add(roof);
  world.group.add(g);

  const box = (lx, lz, bw, bd) => {
    const p = toWorld(site, lx, lz);
    world.box(p.x, p.z, q % 2 ? bd : bw, q % 2 ? bw : bd);
  };
  box(0, -hd + t, hw, t);
  box(-hw + t, 0, t, hd);
  box(hw - t, 0, t, hd);
  const side = (hw - S.doorHalf) / 2;
  box(-hw + side, hd - t, side, t);
  box(hw - side, hd - t, side, t);
  box(BAR.x, BAR.z, BAR.hw, BAR.hd);
  box(HEARTH.x, HEARTH.z, HEARTH.hw, HEARTH.hd);
  for (const b of TABLES) box(b.x, b.z, b.w / 2, 0.72);
  // The porch's posts, the barrel and the bench outside.
  for (const s of [-1, 1]) box(s * 1.5, hd + 1, 0.1, 0.1);
  box(-3.2, hd + 0.72, 0.33, 0.33);
  box(3.3, hd + 0.66, 1.15, 0.18);
  // Many small marks, not one big one: the scatter only looks a few steps around each spot it tries.
  for (let lz = -hd + 0.4; lz <= hd + 1.61; lz += 1) for (let lx = -hw + 0.4; lx <= hw - 0.39; lx += 1) {
    const p = toWorld(site, lx, lz);
    world.occupy(p.x, p.z, 0.9);
  }
  for (const [lx, ly, lz, color] of [[HEARTH.x - 0.5, 0.9, HEARTH.z, 0xff8a3a], [2, 2.4, -1.2, 0xffd08a], [-3.6, 2.4, -0.4, 0xffc878], [0, 2.2, hd + 1.2, 0xffc878]]) {
    const p = toWorld(site, lx, lz);
    world.lightSpots?.push({ x: p.x, y: y + ly, z: p.z, color });
  }

  const local = (px, pz) => {
    const [cos, sin] = [[1, 0, -1, 0][q], [0, 1, 0, -1][q]];
    const [dx, dz] = [px - x, pz - z];
    return [dx * cos - dz * sin, dx * sin + dz * cos];
  };
  /** True inside the walls, and on the doorstep so the roof is already off as a hunter steps in. */
  const inside = (px, pz) => { const [lx, lz] = local(px, pz); return Math.abs(lx) < hw + 0.1 && lz > -hd - 0.1 && lz < hd + 0.9; };
  /** The floor's height, and the step's along the back wall; null outside the walls. */
  const floorAt = (px, pz) => {
    const [lx, lz] = local(px, pz);
    if (Math.abs(lx) >= hw || Math.abs(lz) >= hd) return null;
    return y + 0.15 + (lx > DAIS.x0 && lx < DAIS.x1 && lz < DAIS.z1 ? DAIS.h : 0);
  };
  const hall = { x, y, z, group: g, roof, name, inside, floorAt, door: toWorld(site, 0, hd + 1.4), scale: 1, q };
  (world.walkIns ||= []).push(hall);
  const [mw, md] = q % 2 ? [hd + 0.42, hw + 0.42] : [hw + 0.42, hd + 0.42];
  world.mapRoofs?.push({ x0: x - mw, x1: x + mw, z0: z - md, z1: z + md, color: '#8f3f2c' });
  return hall;
}
