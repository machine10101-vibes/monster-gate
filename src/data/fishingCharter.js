/**
 * Norledin's northeast charter. Shared by browser world building and World 1.
 * The charter is an isolated den south of no existing realm: x 2200..2264,
 * z -1600..-1536. All points are world coordinates, not tile-local coordinates.
 */
export const FISHING_CHARTER = {
  name: 'Windward Fishing Grounds',
  zone: 'Windward Fishing Grounds',
  village: 'Windward Haven',
  tile: { tx: 8, tz: 1, id: 19 },
  ox: 2200, oz: -1600, w: 64, d: 64,
  fare: 75,
  deckY: 1.4, waterY: 0.28, bedY: -2.4,
  captain: { x: 660, z: -481 },
  departure: { x: 679, z: -478 },
  return: { x: 680, z: -478 },
  spawn: { x: 2227, z: -1567 },
  returnCaptain: { x: 2226, z: -1560 },
  // A long charter vessel lies north/south at the centre of the fishing grounds.
  deck: { x0: 2222, x1: 2232, z0: -1582, z1: -1553 },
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
  { kind: 'net', tool: 'large_net', catches: ['baitfish', 'jellyfish'], x: 2218, z: -1574, standX: 2223, standZ: -1574 },
  { kind: 'net', tool: 'lobster_pot', catches: ['lobster'], x: 2218, z: -1565, standX: 2223, standZ: -1565 },
  { kind: 'net', tool: 'crab_pot', catches: ['king_crab'], x: 2218, z: -1557, standX: 2223, standZ: -1557 },
  { kind: 'rod', tool: 'large_reel', catches: ['grouper', 'sturgeon', 'giant_eel'], x: 2236, z: -1577, standX: 2231, standZ: -1577 },
  { kind: 'net', tool: 'large_net', catches: ['sea_turtle'], x: 2218, z: -1560, standX: 2223, standZ: -1560 },
  { kind: 'rod', tool: 'ocean_reel', catches: ['giant_squid'], x: 2236, z: -1568, standX: 2231, standZ: -1568 },
  { kind: 'rod', tool: 'ocean_reel', catches: ['tuna', 'tigershark'], x: 2236, z: -1558, standX: 2231, standZ: -1558 },
].map((spot, i) => ({
  ...spot, site: 'charter', zone: FISHING_CHARTER.zone,
  id: `fish_charter_${i}`, serverId: `fish_charter_${i}`,
  z: spot.z, reach: 5.5, title: 'Charter fishing spot',
}));
