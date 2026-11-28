/**
 * Roaming populations for built regions that had no monsters of their own. Each region lists the
 * land kinds it covers and how many of each existing monster roam it at once. Monsters spawned
 * here carry `region`, so the older spawners (Oakhollow roamers, the southern jungle, the yeti
 * peak) keep counting only their own and are not starved by these.
 */
export const REGIONS = [
  {
    id: 'meadows',
    kinds: ['harefield', 'northleas', 'goldmead', 'brookside', 'eastleas', 'seawind', 'longacre', 'hayfield'],
    mobs: { boar: 4, slime: 4, budgedragon: 1 },
  },
  {
    id: 'northjungle',
    kinds: ['fernreach', 'mistvale', 'vinecrest', 'sunfeather'],
    mobs: { tiger: 2, raptor: 4 },
  },
  {
    id: 'arctic',
    kinds: ['snowfall', 'icewind', 'glimmerfrost', 'frostshore', 'glacierbay'],
    mobs: { snowyeti: 2 },
  },
];

/** Hunters within this many units of a land's square count as near it. */
export const REGION_NEAR = 60;
/** Regional monsters appear at least this far from the hunter, out of sight. */
export const REGION_MIN_FROM_PLAYER = 30;
/** And never this close to a villager. */
export const REGION_NPC_CLEAR = 24;

/** The region's lands that the hunter is in or next to. */
export function landsNear(lands, region, P, near = REGION_NEAR, size = 144) {
  return lands.filter((l) => region.kinds.includes(l.kind) && P.x >= l.x0 - near && P.x < l.x0 + size + near && P.z >= l.z0 - near && P.z < l.z0 + size + near);
}

/** Regional monsters left this far behind the hunter are cleared (no kill, no loot) so the next area can fill. */
export const REGION_CULL = 320;

/** True when (x, z) lies inside one of the lands. */
export function inLands(lands, x, z, size = 144) {
  return lands.some((l) => x >= l.x0 && x < l.x0 + size && z >= l.z0 && z < l.z0 + size);
}

/** The first monster type in a region still below its quota, or null. */
export function nextRegionType(region, monsters) {
  for (const [type, quota] of Object.entries(region.mobs)) {
    const n = monsters.filter((m) => !m.dead && m.region === region.id && m.type === type).length;
    if (n < quota) return type;
  }
  return null;
}
