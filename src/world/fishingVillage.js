import * as THREE from 'three';
import { FISHING_CHARTER as C } from '../data/fishingCharter.js';
import { buildHouse } from './models.js';
import { makeFishingVessel } from './fishingVessel.js';

/** Windward Haven is tucked just behind Coldridge's eastern shore, on tile 19. */
const mat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const dark = mat(0x48362e), plank = mat(0xa0784a);

function box(group, x, y, z, w, h, d, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// Weathered slate for the cottage roofs, with the odd rust-brown tile.
const SLATE = [0x52727a, 0x5f8188, 0x48666e, 0x6c9096, 0x7a5a44];
const COTTAGE_WALLS = [0xa0784a, 0x8f6a40, 0xa88458, 0x96703f];

// The vessel itself lives in fishingVessel.js; the charter and the sea crossing import it from here.
export { makeFishingVessel };

/** Three usable piers and a pair of moored fishing cutters; the road ends at the quay. */
export function buildFishingVillage(world) {
  const group = new THREE.Group();
  group.name = 'windward-haven';
  const docks = [
    { x0: 673, x1: 715, z0: -495.5, z1: -491.5, y: 1.4 },
    { x0: 673, x1: 715, z0: -479.5, z1: -475.5, y: 1.4 },
    { x0: 673, x1: 715, z0: -463.5, z1: -459.5, y: 1.4 },
  ];
  world.docks = [...(world.docks || []), ...docks];
  for (const dock of docks) {
    box(group, (dock.x0 + dock.x1) / 2, dock.y - 0.2, (dock.z0 + dock.z1) / 2, dock.x1 - dock.x0, 0.45, dock.z1 - dock.z0, plank);
    for (let x = dock.x0 + 2; x < dock.x1; x += 7) {
      box(group, x, 0.5, dock.z0 + 0.2, 0.6, 2.2, 0.6, dark);
      box(group, x, 0.5, dock.z1 - 0.2, 0.6, 2.2, 0.6, dark);
    }
  }
  const yard = [{ x: 648, z: -476 }, { x: 653, z: -502 }, { x: 664, z: -499 }, { x: 646, z: -488 }];
  for (const p of yard) {
    // Voxel cottages like every other village's. They were plain boxes under a flat four-sided cone.
    const i = yard.indexOf(p);
    world.putAt(buildHouse({ w: 5, d: 5, wh: 20, seed: 31 + i, roof: SLATE, wall: COTTAGE_WALLS[i % COTTAGE_WALLS.length], shutters: 0x2f5f6e, pitch: 1 }), p.x, p.z, 0, 1);
    world.box(p.x, p.z, 2.6, 2.3);
  }
  for (const p of [{ x: 698, z: -486 }, { x: 701, z: -469 }]) {
    // Moored alongside the piers, bow to the sea, not jammed across the gap between two of them.
    const boat = makeFishingVessel(12);
    boat.position.set(p.x, 0.45, p.z);
    boat.rotation.y = Math.PI / 2;
    group.add(boat);
  }
  world.npcSpots = world.npcSpots || {};
  world.npcSpots.windwardCaptain = { ...C.captain };
  world.extraFolk = world.extraFolk || [];
  world.extraFolk.push({
    id: 'windwardCaptain', spot: 'windwardCaptain', name: 'Captain Mera',
    title: 'Fishing Charter Captain', service: 'voyage', voyage: 'fishing_charter',
    yaw: Math.PI / 2,
    look: { skin: 0xc68a66, hair: 0x363437, tunic: 0x315e73, sleeve: 0x5a808b, pants: 0x273d42, boots: 0x252d31, belt: true, seed: 88 },
    lines: ['The Windward grounds have deep water and rare catches. Book a charter when you are ready.'],
  });
  world.group.add(group);
  world.fishingVillage = { name: C.village, docks, group, captain: C.captain };
  return world.fishingVillage;
}
