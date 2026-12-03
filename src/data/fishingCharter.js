/**
 * Norledin's northeast charter. Shared by browser world building and World 1.
 * The charter is an isolated realm northeast of the playable overworld: x 1450..1514,
 * z -748..-684. All points are world coordinates, not tile-local coordinates.
 */
export const FISHING_CHARTER = {
  name: 'Windward Fishing Grounds',
  zone: 'Windward Fishing Grounds',
  village: 'Windward Haven',
  tile: { tx: 8, tz: 1, id: 19 },
  ox: 1450, oz: -748, w: 64, d: 64,
  fare: 75,
  crossingSeconds: 10,
  shoreY: 1.4,
  deckY: 1.4, waterY: 0.28, bedY: -2.4,
  captain: { x: 660, z: -481 },
  departure: { x: 679, z: -478 },
  return: { x: 680, z: -478 },
  spawn: { x: 1477, z: -715 },
  returnCaptain: { x: 1476, z: -708 },
  // A long charter vessel lies north/south at the centre of the fishing grounds.
  deck: { x0: 1472, x1: 1482, z0: -730, z1: -701 },
};

export function inFishingCharter(x, z) {
  const v = FISHING_CHARTER;
  return x >= v.ox && x < v.ox + v.w && z >= v.oz && z < v.oz + v.d;
}

/**
 * Ordered spots: node ID is fish_charter_<index>. The server must check an active
 * paid charter session before granting a catch from this isolated realm.
 * Net/rod are the gathering action families; tool names are progression gates.
 */
export const CHARTER_FISH_SPOTS = [
  { kind: 'net', tool: 'large_net', title: 'Offshore drift', catches: ['jellyfish'], x: 1468, z: -722, standX: 1473, standZ: -722 },
  { kind: 'net', tool: 'lobster_pot', title: 'Reef seabed', catches: ['lobster'], x: 1468, z: -713, standX: 1473, standZ: -713 },
  { kind: 'net', tool: 'crab_pot', title: 'Cold seabed', catches: ['king_crab'], x: 1468, z: -705, standX: 1473, standZ: -705 },
  { kind: 'rod', tool: 'large_reel', title: 'Reef shelf', catches: ['grouper', 'giant_eel'], x: 1486, z: -725, standX: 1481, standZ: -725 },
  { kind: 'net', tool: 'large_net', title: 'Warm current', catches: ['sea_turtle'], x: 1468, z: -708, standX: 1473, standZ: -708 },
  { kind: 'rod', tool: 'ocean_reel', title: 'Deep trench', catches: ['giant_squid'], x: 1486, z: -716, standX: 1481, standZ: -716 },
  { kind: 'rod', tool: 'ocean_reel', catches: ['tuna', 'tigershark'], x: 1486, z: -706, standX: 1481, standZ: -706 },
].map((spot, i) => ({
  ...spot, site: 'charter', zone: FISHING_CHARTER.zone,
  id: `fish_charter_${i}`, serverId: `fish_charter_${i}`,
  reach: 5.5, title: spot.title || 'Open ocean',
}));
