import * as THREE from 'three';
import { FISHING_CHARTER as C, inFishingCharter } from '../data/fishingCharter.js';
import { makeFishingVessel } from './fishingVillage.js';

function mapCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = C.w;
  canvas.height = C.d;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#195474';
  ctx.fillRect(0, 0, C.w, C.d);
  ctx.fillStyle = '#b49462';
  ctx.fillRect(C.deck.x0 - C.ox, C.deck.z0 - C.oz, C.deck.x1 - C.deck.x0, C.deck.z1 - C.deck.z0);
  return canvas;
}

/** Isolated, walkable charter deck surrounded by ocean. No land or cave walls. */
export function buildFishingCharterDen(world) {
  const group = new THREE.Group();
  group.name = 'windward-fishing-charter';
  group.visible = false;
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(C.w, C.d),
    new THREE.MeshPhongMaterial({ color: 0x236586, transparent: true, opacity: 0.94, shininess: 90, side: THREE.DoubleSide }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(C.ox + C.w / 2, C.waterY, C.oz + C.d / 2);
  sea.name = 'charter-sea';
  group.add(sea);
  const boat = makeFishingVessel(31);
  boat.name = 'charter-vessel';
  boat.scale.set(2.2, 1, 1);
  boat.position.set((C.deck.x0 + C.deck.x1) / 2, C.deckY - 0.8, (C.deck.z0 + C.deck.z1) / 2);
  group.add(boat);

  // The actual walkable rectangle is explicit, independent of the decorative hull.
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(C.deck.x1 - C.deck.x0, 0.3, C.deck.z1 - C.deck.z0),
    new THREE.MeshLambertMaterial({ color: 0x9c7650 }),
  );
  deck.position.set((C.deck.x0 + C.deck.x1) / 2, C.deckY - 0.15, (C.deck.z0 + C.deck.z1) / 2);
  deck.receiveShadow = true;
  group.add(deck);
  const edge = new THREE.MeshLambertMaterial({ color: 0x59412f });
  for (const z of [C.deck.z0 + 0.4, C.deck.z1 - 0.4]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.45, 0.22), edge);
    rail.position.set((C.deck.x0 + C.deck.x1) / 2, C.deckY + 0.7, z);
    group.add(rail);
  }
  for (const x of [C.deck.x0 + 0.3, C.deck.x1 - 0.3]) {
    for (const z of [C.deck.z0 + 1.2, C.deck.z1 - 1.2]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.7, 1.8), edge);
      rail.position.set(x, C.deckY + 0.5, z);
      group.add(rail);
    }
  }

  world.npcSpots = world.npcSpots || {};
  world.npcSpots.windwardReturn = { ...C.returnCaptain };
  world.extraFolk = world.extraFolk || [];
  world.extraFolk.push({
    id: 'windwardReturn', spot: 'windwardReturn', name: 'Captain Mera',
    title: 'Charter Skipper', service: 'voyage', voyage: 'fishing_return',
    yaw: Math.PI,
    look: { skin: 0xc68a66, hair: 0x363437, tunic: 0x315e73, sleeve: 0x5a808b, pants: 0x273d42, boots: 0x252d31, belt: true, seed: 89 },
    lines: ['Ready for the return crossing? There is no charge to sail home.'],
  });

  let elapsed = 0;
  return {
    name: C.name, origin: { x: C.ox, z: C.oz }, w: C.w, d: C.d, interior: true, banner: ['Windward Sea', C.name], area: C.village,
    areaBanner: ['Windward Haven', C.village], enterNote: 'Cast from the charter vessel. Ask Captain Mera to return to Windward Haven.',
    outdoor: true, group, minimap: mapCanvas(), lights: [],
    spawn: C.spawn, outside: C.return, posts: [], state: [], cool: 0,
    contains: inFishingCharter,
    heightAt(x, z) {
      return this.walkable(x, z) ? C.deckY : C.bedY;
    },
    walkable(x, z) {
      return x > C.deck.x0 + 0.4 && x < C.deck.x1 - 0.4 && z > C.deck.z0 + 0.5 && z < C.deck.z1 - 0.5;
    },
    update(dt) {
      if (!group.visible) return;
      elapsed += dt;
      sea.material.opacity = 0.9 + Math.sin(elapsed * 1.8) * 0.035;
      boat.rotation.z = Math.sin(elapsed * 0.9) * 0.012;
    },
  };
}
