/**
 * The landmarks painted on the World Map picture: the Monster Gate and the Hunter Guild, the waygate, every
 * teleportation portal, the smithy, the Deepwell Mining Camp, the mine and the lake. Shared by the hunter's map (src/ui/hud.js) and the guild
 * master's spawn map (src/admin/gameMap.js), so both show the same marks in the same places.
 */
import { GATE, GUILD, LAKE, MINE } from '../world/terrain.js';
import { withFarPlaces } from '../data/farPlaces.js';
import { stampMapSign } from './mapSigns.js';

/** Paint the landmarks onto `ctx`, a canvas the size of `world.minimapCanvas`. */
export function paintWorldMapMarks(ctx, made, ox, oz, mapScale = 1) {
  const world = withFarPlaces(made);
  const at = (x, z) => [(x - ox) * mapScale, (z - oz) * mapScale];
  const sign = (kind, place, size) => place && stampMapSign(ctx, kind, ...at(place.x, place.z), size);
  sign('mine', MINE, 11);
  sign('lake', LAKE, 11);
  for (const p of world.teleports || []) sign('portal', p, 8);
  // The Deepwell Mining Camp's forge and vault, beside the Great Dig.
  sign('smithy', world.deepwellCamp, 10);
  sign('smithy', world.smithy, 10);
  sign('waygate', world.waygate, 10);
  sign('guild', GUILD, 12);
  sign('gate', GATE, 12);
}
