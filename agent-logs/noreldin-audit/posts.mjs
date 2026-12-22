// Server monster posts against the terrain as built now: a post whose ground moved, went under water or became road.
import { buildLands } from './atlas.mjs';
import { W, WATER_Y } from '../../src/world/terrain.js';
import { OVERWORLD_POSTS } from '../../server/overworld-posts.js';
const lands = buildLands();
let n = 0, bad = 0;
for (const [region, posts] of Object.entries(OVERWORLD_POSTS)) for (const [type, x, z, h] of posts) {
  const land = lands.find((l) => x >= l.x0 && x < l.x0 + W && z >= l.z0 && z < l.z0 + W);
  if (!land) continue;
  n++;
  const i = Math.floor(z - land.z0) * W + Math.floor(x - land.x0);
  const now = land.data.H[i];
  const why = now < WATER_Y ? 'under water' : Math.abs(now - h) > 0.01 ? `ground ${h} -> ${now}` : land.data.pathMask?.[i] ? 'on a road' : '';
  if (why) { bad++; console.log(region, type, x, z, why); }
}
console.log(`${n} posts on Noreldin checked, ${bad} off`);
