import * as THREE from 'three';
import { buildHunterFire } from './gatherModels.js';
import { campfireFlame } from './campfireFx.js';
import { sceneClock } from './worldClock.js';

// Permanent scenery shares one oak bed and one shader. Hunter fires own their
// resources separately so putting one out can never dispose a village fire.
let oak, flame;
function tickFlame() {
  const p = this.matrixWorld.elements;
  this.material.uniforms.time.value = sceneClock() + (p[12] * 1.3 + p[14] * 0.7) % 60;
  this.material.uniformsNeedUpdate = true;
}

export function addWoodFire(parent, mats, x, y, z, yaw, scale) {
  oak ||= buildHunterFire('oak').logs;
  flame ||= campfireFlame();
  const group = new THREE.Group();
  group.name = 'wood-fire';
  group.position.set(x, y, z);
  group.rotation.y = yaw;
  group.scale.setScalar(scale);
  for (const p of oak) {
    const log = new THREE.Mesh(p.geo, mats[p.kind]);
    log.receiveShadow = p.kind === 'solid';
    group.add(log);
  }
  const fire = flame.clone();
  // Only visible fires need an update. Read the world clock on the draw so
  // returning to a streamed tile never restarts its animation.
  fire.onBeforeRender = tickFlame;
  group.add(fire);
  for (const mesh of group.children) mesh.userData.sharedGeo = true;
  parent.add(group);
  return group;
}

/** One of the shared flames on its own: a brazier's, or a torch's. Costs one draw, like the fire above. */
export function addFlame(parent, y, scale) {
  flame ||= campfireFlame();
  const fire = flame.clone();
  fire.onBeforeRender = tickFlame;
  fire.position.y = y;
  fire.scale.setScalar(scale);
  fire.userData.sharedGeo = true;
  parent.add(fire);
  return fire;
}

// Walk-up camps share the same footprint and use the world's nearby light pool.
export function placeCampFire(world, x, z, yaw) {
  const y = world.heightAt(x, z);
  addWoodFire(world.group, world.mats, x, y, z, yaw, 1.15);
  world.circle(x, z, 0.55);
  world.lightSpots.push({ x, y: y + 0.8, z, color: 0xff9a3a });
}
