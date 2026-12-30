import { buildHumanoid, buildHeld } from './humanoid.js';
import { packTownRig } from './townRig.js';

self.onmessage = ({ data }) => {
  try {
    const { townWeapon, ...options } = data;
    const model = buildHumanoid(options);
    if (townWeapon) model.heldSlot.add(buildHeld(townWeapon));
    const { packet, buffers } = packTownRig(model);
    self.postMessage(packet, buffers);
  } catch {
    // Unusual equipment may require a material only available in the game's renderer.
    self.postMessage(null);
  }
};
