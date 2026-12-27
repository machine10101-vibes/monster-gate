/**
 * The landmarks painted on the World Map picture: the Monster Gate and the Hunter Guild, the waygate, every
 * teleportation portal, the smithy, the Deepwell Mining Camp, the mine and the lake. Shared by the hunter's map (src/ui/hud.js) and the guild
 * master's spawn map (src/admin/gameMap.js), so both show the same marks in the same places.
 */
import { GATE, GUILD, LAKE, MINE } from '../world/terrain.js';
import { withFarPlaces } from '../data/farPlaces.js';

/** Paint the landmarks onto `ctx`, a canvas the size of `world.minimapCanvas`. */
export function paintWorldMapMarks(ctx, made, ox, oz, mapScale = 1) {
  const world = withFarPlaces(made);
  const at = (x, z) => [(x - ox) * mapScale, (z - oz) * mapScale];
  const square = (x, z, w, h, colour) => {
    const [px, pz] = at(x, z);
    ctx.fillStyle = colour;
    ctx.fillRect(px - w / 2, pz - h / 2, w, h);
  };
  square(GATE.x, GATE.z, 6, 6, '#c27bff');
  square(GUILD.x, GUILD.z, 6, 6, '#ffd23f');
  if (world.waygate) {
    const [px, pz] = at(world.waygate.x, world.waygate.z);
    ctx.fillStyle = '#7ef6ff';
    ctx.fillRect(px - 2, pz - 2, 5, 5);
  }
  for (const p of world.teleports || []) {
    const [px, pz] = at(p.x, p.z);
    ctx.fillStyle = '#5aa8d4';
    ctx.fillRect(px - 1.5, pz - 1.5, 3, 3);
    ctx.fillStyle = '#1d4a66';
    ctx.fillRect(px - 0.5, pz - 0.5, 1, 1);
  }
  if (world.smithy) {
    const [px, pz] = at(world.smithy.x, world.smithy.z);
    ctx.fillStyle = '#e07030';
    ctx.fillRect(px - 2, pz - 2, 5, 4);
  }
  // The Deepwell Mining Camp's forge and vault, beside the Great Dig.
  if (world.deepwellCamp) {
    const [px, pz] = at(world.deepwellCamp.x, world.deepwellCamp.z);
    ctx.fillStyle = '#e07030';
    ctx.fillRect(px - 2, pz - 2, 5, 4);
  }
  const [mx, mz] = at(MINE.x, MINE.z);
  ctx.fillStyle = '#ff9a3c';
  ctx.fillRect(mx - 2, mz - 2, 5, 5);
  const [lx, lz] = at(LAKE.x, LAKE.z);
  ctx.fillStyle = '#4ec8ff';
  ctx.fillRect(lx - 2, lz - 2, 5, 5);
}
