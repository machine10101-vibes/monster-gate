/**
 * The flocks of the open world: where every sheep stands. One list for World 1 (server/content.js sheepNodes), which
 * decides which are in fleece and which are shorn, and for every screen (src/world/gatherSite.js), which draws them.
 *
 * Each spot was sampled from the built world: level, open ground a hunter can walk to, clear of props, and well away
 * from the monster posts (server/overworld-posts.js). A sheep keeps its spot and grazes on it, so every hunter sees
 * the same sheep in the same place.
 */
const flock = (breed, name, spots) => ({ breed, name, spots });

export const FLOCKS = [
  flock('meadow', 'Eastleas', [[157, 82, 3], [161.4, 83.6, 3], [153.2, 85.2, 2.5], [158.2, 77.4, 3.5], [152.4, 79.8, 2.5], [155.6, 89, 3], [150, 83.6, 2]]),
  flock('meadow', 'Longacre', [[-80, 160, 3.5], [-75.6, 161.6, 3.5], [-83.8, 163.2, 3.5], [-78.8, 155.4, 3.5], [-76.6, 165.8, 3.5], [-73.6, 157, 3.5], [-82.4, 153, 3.5]]),
  flock('highland', 'Silverrun Reach', [[337, 343, 3.5], [341.4, 344.6, 3.5], [332.4, 340.8, 3.5], [335.6, 350, 3.5], [343.4, 340, 3.5], [330, 344.6, 3], [334.6, 336, 3.5]]),
  flock('highland', 'Elderwood', [[457, 379, 3.5], [461.4, 380.6, 4], [458.2, 374.4, 3.5], [452.4, 376.8, 3.5], [455.6, 386, 3.5], [454.6, 372, 3.5], [450.4, 385.6, 4]]),
  flock('frostfleece', 'Snowfall', [[310, -83, 3.5], [314.4, -81.4, 3], [306.2, -79.8, 3.5], [311.2, -87.6, 3.5], [305.4, -85.2, 4], [313.4, -77.2, 3], [308.6, -76, 3.5]]),
  flock('frostfleece', 'Snowfall', [[358, -77, 3.5], [362.4, -75.4, 3.5], [359.2, -81.6, 3], [353.4, -79.2, 3.5], [361.4, -71.2, 3.5], [364.4, -80, 3.5], [351, -75.4, 3.5]]),
  flock('stormfleece', 'Seawind Leas', [[584, 72, 3.5], [588.4, 73.6, 3.5], [580.2, 75.2, 3.5], [585.2, 67.4, 3.5], [579.4, 69.8, 4], [582.6, 79, 3.5], [590.4, 69, 3.5]]),
  flock('stormfleece', 'Seawind Leas', [[682, 61, 1.5], [686.4, 62.6, 1], [678.2, 64.2, 1.5], [677.4, 58.8, 1.5], [685.4, 66.8, 1], [679.6, 54, 1.5], [686.6, 54, 0.5]]),
  flock('moonfleece', 'Silverleaf', [[-347, -212, 3.5], [-342.6, -210.4, 3.5], [-350.8, -208.8, 3.5], [-345.8, -216.6, 3.5], [-351.6, -214.2, 3.5], [-354, -210.4, 3.5], [-349.4, -219, 3.5]]),
  flock('moonfleece', 'Silverleaf', [[-371, -233, 3.5], [-366.6, -231.4, 3.5], [-374.8, -229.8, 3.5], [-369.8, -237.6, 3.5], [-375.6, -235.2, 3.5], [-367.6, -227.2, 3.5], [-378, -231.4, 3.5]]),
  flock('starfleece', 'Glimmerfrost', [[547, -155, 4.5], [543.2, -151.8, 4], [548.2, -159.6, 4.5], [542.4, -157.2, 4], [550.4, -149.2, 4.5], [553.4, -158, 4.5], [540, -153.4, 4]]),
  flock('starfleece', 'Greystone Summit', [[442, 508, 29], [446.4, 509.6, 29], [438.2, 511.2, 29], [443.2, 503.4, 29], [437.4, 505.8, 29], [445.4, 513.8, 29], [440.6, 515, 29]]),
];

/** Every sheep: { id, type (breed), x, z, y, place }. The id is its World 1 node id. */
export const SHEEP_SPOTS = (() => {
  const n = {};
  return FLOCKS.flatMap((f) => f.spots.map(([x, z, y]) => {
    n[f.breed] = (n[f.breed] ?? -1) + 1;
    return { id: `sheep_${f.breed}_${n[f.breed]}`, type: f.breed, x, z, y, place: f.name };
  }));
})();

/** The middle of each flock, for quest markers and the map: { breed, name, x, z }. */
export const FLOCK_CENTRES = FLOCKS.map((f) => ({
  breed: f.breed,
  name: f.name,
  x: Math.round((f.spots.reduce((a, s) => a + s[0], 0) / f.spots.length) * 10) / 10,
  z: Math.round((f.spots.reduce((a, s) => a + s[1], 0) / f.spots.length) * 10) / 10,
}));
