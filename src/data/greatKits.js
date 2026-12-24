/**
 * How the two great instances run (their maps: src/data/greatDens.js, their bosses: src/data/grandBosses.js): the ward
 * across each way and the host it waits for, and the ground each boss keeps to with the attacks they use on it. Shared
 * by the client and the World 1 server.
 */
import { CAS_DENS } from './casindoraDens.js';
import { bossKit, denKit } from './areaBoss.js';
import { GRAND_BOSSES, GRAND_COOLDOWN, GRAND_LORD_COOLDOWN, GRAND_RAGE } from './grandBosses.js';

export const HOLLOWMERE = CAS_DENS.hollowmere;
export const LOOMDEEP = CAS_DENS.loomdeep;

export const HOLLOWMERE_KIT = denKit(HOLLOWMERE, 'sunlessduke', [
  [1, 'lychyard', 'maze', 3.8],
  [2, 'maze', 'hall', 3.8, 'The Kennels and the Yard'],
  [3, 'hall', 'gallery', 3.6, 'The West Wing'],
  [3, 'hall', 'cloister', 3.6, 'The East Wing'],
  [4, 'baths', 'parapet', 3.4],
  [5, 'infirmary', 'stitchery', 3.4],
  [6, 'hall', 'chapel', 4.0, 'The Chapel Doors'],
  [7, 'chapel', 'throne', 4.0],
], { room: 'throne', dz: 3, r: 21 });

export const LOOMDEEP_KIT = denKit(LOOMDEEP, 'ysmera', [
  [1, 'warrens', 'span', 3.8, 'The Pit and the Reaping Hall'],
  [2, 'span', 'apiary', 3.4, 'The Way of Honey'],
  [2, 'span', 'grotto', 3.4, 'The Way of Moths'],
  [3, 'apiary', 'combs', 3.4],
  [4, 'grotto', 'larder', 3.4],
  [5, 'span', 'tangle', 3.8, 'The Way North'],
  [6, 'tangle', 'cloister', 3.6],
  [7, 'cloister', 'loom', 4.0],
], { room: 'loom', dz: 2, r: 23 });

const KITS = { hollowmere: HOLLOWMERE_KIT, loomdeep: LOOMDEEP_KIT };
/** How much of a hall a lieutenant keeps to: clear of its pools, its walls and the drops beside it. */
const REACH = { lychyard: 18, kennels: 15, gallows: 15, hall: 18, baths: 14, parapet: 15, infirmary: 17, stitchery: 17, chapel: 16, amberpit: 16, reapinghall: 16, span: 15, apiary: 15, combs: 17, grotto: 15, larder: 15, tangle: 15, cloister: 15 };

/** The ground one boss keeps to, in world coordinates. */
export function grandRing(type) {
  const b = GRAND_BOSSES[type];
  const kit = KITS[b.den];
  if (b.lord) return kit.ring;
  const post = kit.den.posts.findIndex((p) => p[0] === type);
  const at = kit.posts()[post];
  return { x: at.x, z: at.z, r: REACH[b.room] };
}

/** Everything the shared boss brain needs, by type: the attacks and who they hit, the ground, and the pace. */
export const GRAND_KITS = Object.fromEntries(Object.entries(GRAND_BOSSES).map(([type, b]) => {
  const kit = bossKit(b.skills);
  return [type, { ...kit, cooldown: b.lord ? GRAND_LORD_COOLDOWN : GRAND_COOLDOWN, rage: GRAND_RAGE, ring: grandRing(type), speed: b.speed }];
}));
export const inHollowmere = HOLLOWMERE_KIT.inside;
export const inLoomdeep = LOOMDEEP_KIT.inside;
export const greatDenKit = (den) => KITS[den];
