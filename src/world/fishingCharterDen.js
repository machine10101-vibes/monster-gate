import * as THREE from 'three';
import { FISHING_CHARTER as C, inFishingCharter } from '../data/fishingCharter.js';
import { CHARTER_LAMPS, CHARTER_VESSEL as V, buildCharterVessel } from './windwardModels.js';

/** The vessel's own space (bow on +x) laid on the charter's deck: her bow points north, towards -z. */
const MID_X = (C.deck.x0 + C.deck.x1) / 2;
const ORIGIN_Z = (C.deck.z0 + C.deck.z1) / 2 + (V.work.x0 + V.work.x1) / 2;
/** What stands on the working deck (hatch, winch, crates, mainmast), as rectangles in the world. */
export const CHARTER_SOLID = V.solid.map((r) => ({ x0: MID_X + r.z0, x1: MID_X + r.z1, z0: ORIGIN_Z - r.x1, z1: ORIGIN_Z - r.x0 }));

function mapCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = C.w;
  canvas.height = C.d;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#195474';
  ctx.fillRect(0, 0, C.w, C.d);
  // The hull from above: pointed bow to the north, square stern.
  const cx = MID_X - C.ox, bow = ORIGIN_Z - V.L / 2 - C.oz, stern = ORIGIN_Z + V.L / 2 - C.oz, hb = V.B / 2;
  ctx.fillStyle = '#1f5468';
  ctx.beginPath();
  ctx.moveTo(cx, bow);
  ctx.quadraticCurveTo(cx + hb, bow + 3, cx + hb, C.deck.z0 - C.oz);
  ctx.lineTo(cx + hb, stern - 4);
  ctx.lineTo(cx + hb * 0.82, stern);
  ctx.lineTo(cx - hb * 0.82, stern);
  ctx.lineTo(cx - hb, stern - 4);
  ctx.lineTo(cx - hb, C.deck.z0 - C.oz);
  ctx.quadraticCurveTo(cx - hb, bow + 3, cx, bow);
  ctx.fill();
  ctx.fillStyle = '#b49462';
  ctx.fillRect(C.deck.x0 - C.ox, C.deck.z0 - C.oz, C.deck.x1 - C.deck.x0, C.deck.z1 - C.deck.z0);
  ctx.fillStyle = '#6a4526';
  for (const r of CHARTER_SOLID) ctx.fillRect(r.x0 - C.ox, r.z0 - C.oz, r.x1 - r.x0, r.z1 - r.z0);
  return canvas;
}

/** Isolated, walkable charter deck surrounded by ocean. No land or cave walls. */
export function buildFishingCharterDen(world) {
  const group = new THREE.Group();
  group.name = 'windward-fishing-charter';
  group.visible = false;
  // Open ocean with no shoreline. Share the world's clock, sky and cloud cover.
  const surface = new THREE.PlaneGeometry(C.w, C.d);
  const count = surface.attributes.position.count;
  surface.setAttribute('aDepth', new THREE.BufferAttribute(new Float32Array(count).fill(8), 1));
  surface.setAttribute('aShore', new THREE.BufferAttribute(new Float32Array(count).fill(12), 1));
  const sea = new THREE.Mesh(surface, world.waterMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(C.ox + C.w / 2, C.waterY, C.oz + C.d / 2);
  sea.name = 'charter-sea';
  group.add(sea);
  // The charter vessel: her working deck is the walkable rectangle, level with C.deckY.
  const boat = new THREE.Group();
  boat.name = 'charter-vessel';
  const hull = new THREE.Group();
  for (const p of buildCharterVessel()) {
    const mesh = new THREE.Mesh(p.geo, p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid);
    mesh.castShadow = p.kind === 'solid';
    mesh.receiveShadow = p.kind === 'solid';
    hull.add(mesh);
  }
  hull.rotation.y = Math.PI / 2;
  boat.add(hull);
  boat.position.set(MID_X, C.deckY - V.deck, ORIGIN_Z);
  group.add(boat);
  const lights = CHARTER_LAMPS.map(([x, y, z]) => ({ x: MID_X + z, y: C.deckY + y, z: ORIGIN_Z - x, color: 0xffc766 }));

  world.npcSpots = world.npcSpots || {};
  world.npcSpots.windwardReturn = { ...C.returnCaptain };
  world.extraFolk = world.extraFolk || [];
  world.extraFolk.push({
    id: 'windwardReturn', spot: 'windwardReturn', name: 'Captain Mera',
    title: 'Charter Skipper', service: 'voyage', voyage: 'fishing_return', prompt: 'sail home',
    yaw: Math.PI,
    look: { skin: 0xc68a66, hair: 0x363437, tunic: 0x315e73, sleeve: 0x5a808b, pants: 0x273d42, boots: 0x252d31, belt: true, seed: 89 },
    lines: ['Ready for the return crossing? There is no charge to sail home.'],
  });

  let elapsed = 0;
  return {
    name: C.name, origin: { x: C.ox, z: C.oz }, w: C.w, d: C.d, interior: true, banner: ['Windward Sea', C.name], area: C.village,
    areaBanner: ['Windward Haven', C.village], enterNote: 'Cast from the charter vessel. Ask Captain Mera to return to Windward Haven.',
    outdoor: true, group, minimap: mapCanvas(), lights,
    spawn: C.spawn, outside: C.return, posts: [], state: [], cool: 0,
    contains: inFishingCharter,
    heightAt(x, z) {
      return x > C.deck.x0 + 0.4 && x < C.deck.x1 - 0.4 && z > C.deck.z0 + 0.5 && z < C.deck.z1 - 0.5 ? C.deckY : C.bedY;
    },
    walkable(x, z) {
      if (!(x > C.deck.x0 + 0.4 && x < C.deck.x1 - 0.4 && z > C.deck.z0 + 0.5 && z < C.deck.z1 - 0.5)) return false;
      // Deck gear is solid: the hatch, the net winch, the crate stack and the mainmast.
      for (const r of CHARTER_SOLID) if (x > r.x0 - 0.25 && x < r.x1 + 0.25 && z > r.z0 - 0.25 && z < r.z1 + 0.25) return false;
      return true;
    },
    update(dt) {
      if (!group.visible) return;
      elapsed += dt;
      // She rolls a little at anchor; too little to lift the deck from under a hunter's feet.
      boat.rotation.z = Math.sin(elapsed * 0.9) * 0.004;
    },
  };
}
