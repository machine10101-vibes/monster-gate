/**
 * Fishing on Casindora: where a hunter can fish across the continent, and what bites there.
 *
 * Every spot pairs a point on the water (x, z, at the water's surface y) with a bank a hunter stands on (standX,
 * standZ, standY). They were found from the continent's own ground (src/world/casindoraTerrain.js): the water point
 * is open, deep water of the right kind, and the bank is dry, flat, walkable ground just above it, clear of towns and
 * bridges. Falenstine's ponds and harbour come from src/world/falenstineLand.js and src/data/falenstine.js.
 *
 * The fish follow the water:
 *   - lake: still fresh water (Glasmere, Hollowmere, the Emerald Pool, Sunwell Oasis, the downs ponds): shrimp, trout.
 *   - ice: holes cut in frozen Frostmere: pike and sturgeon.
 *   - river: running fresh water: pikeminnow and salmon.
 *   - estuary: a river's mouth, where it meets the sea: bait fish.
 *   - sea: salt water off Saltmere's shore and Falenstine's harbour quay: tuna, stingray and tiger shark.
 * No sea fish in a lake or river, and no lake or river fish in the sea.
 *
 * Pure data: the client builds the spots from it (src/world/gatherSite.js) and the server makes its nodes from it
 * (server/content.js), so both agree on every spot's id and place. World coordinates.
 */

/** Which fish each kind of water holds, by tool. */
export const CAS_WATER_FISH = {
  lake: { net: ['shrimp'], rod: ['trout'] },
  ice: { rod: ['pike', 'sturgeon'] },
  river: { net: ['pikeminnow'], rod: ['salmon'] },
  estuary: { net: ['baitfish'] },
  sea: { rod: ['tuna', 'stingray', 'tigershark'] },
};

const SPOTS = [
  { water: 'lake', body: "Glasmere", kind: 'net', catches: ['shrimp'], x: 2667.5, z: -190.2, y: 3, standX: 2669.5, standZ: -185.5, standY: 3.3 },
  { water: 'lake', body: "Glasmere", kind: 'rod', catches: ['trout'], x: 2612.4, z: -262.3, y: 3, standX: 2609.5, standZ: -263.5, standY: 3.3 },
  { water: 'lake', body: "Glasmere", kind: 'net', catches: ['shrimp'], x: 2601.5, z: -213.5, y: 3, standX: 2597.5, standZ: -209.5, standY: 3.32 },
  { water: 'lake', body: "Glasmere", kind: 'rod', catches: ['trout'], x: 2729.5, z: -275.5, y: 3, standX: 2733.5, standZ: -279.5, standY: 3.32 },
  { water: 'lake', body: "Hollowmere", kind: 'net', catches: ['shrimp'], x: 3091.5, z: -234.8, y: 4.2, standX: 3093.5, standZ: -239.5, standY: 4.51 },
  { water: 'lake', body: "Hollowmere", kind: 'rod', catches: ['trout'], x: 3075.1, z: -207.3, y: 4.2, standX: 3073.5, standZ: -203.5, standY: 4.52 },
  { water: 'lake', body: "The Emerald Pool", kind: 'net', catches: ['shrimp'], x: 1613.6, z: 46.5, y: 1.9, standX: 1609.5, standZ: 46.5, standY: 2.34 },
  { water: 'lake', body: "The Emerald Pool", kind: 'rod', catches: ['trout'], x: 1632.6, z: 59.6, y: 1.9, standX: 1635.5, standZ: 62.5, standY: 2.38 },
  { water: 'lake', body: "Sunwell Oasis", kind: 'net', catches: ['shrimp'], x: 3206.3, z: 304.1, y: 1.35, standX: 3202.5, standZ: 302.5, standY: 1.63 },
  { water: 'lake', body: "Sunwell Oasis", kind: 'rod', catches: ['trout'], x: 3202.5, z: 317.8, y: 1.35, standX: 3200.5, standZ: 322.5, standY: 1.64 },
  { water: 'ice', body: "Frostmere", kind: 'rod', catches: ['pike', 'sturgeon'], x: 3318.5, z: -448.5, y: 3.4, standX: 3318.5, standZ: -446.7, standY: 3.4 },
  { water: 'ice', body: "Frostmere", kind: 'rod', catches: ['pike', 'sturgeon'], x: 3346.5, z: -442.5, y: 3.4, standX: 3346.5, standZ: -440.7, standY: 3.4 },
  { water: 'ice', body: "Frostmere", kind: 'rod', catches: ['pike', 'sturgeon'], x: 3338.5, z: -430.5, y: 3.4, standX: 3338.5, standZ: -428.7, standY: 3.4 },
  { water: 'river', body: "Aldwater Falls", kind: 'rod', catches: ['salmon'], x: 2525.5, z: -341.9, y: 16.23, standX: 2525.5, standZ: -345.5, standY: 16.76 },
  { water: 'river', body: "The Aldwater", kind: 'net', catches: ['pikeminnow'], x: 2666.6, z: -158.5, y: 2.93, standX: 2662.5, standZ: -158.5, standY: 3.26 },
  { water: 'river', body: "The Aldwater", kind: 'rod', catches: ['salmon'], x: 2642.7, z: -26.9, y: 2.65, standX: 2646.5, standZ: -28.5, standY: 2.97 },
  { water: 'river', body: "The Vinewater", kind: 'net', catches: ['pikeminnow'], x: 1887.2, z: -227.5, y: 5.41, standX: 1882.5, standZ: -229.5, standY: 5.75 },
  { water: 'river', body: "The Vinewater", kind: 'rod', catches: ['salmon'], x: 1740.5, z: -134.8, y: 4.85, standX: 1738.5, standZ: -139.5, standY: 5.39 },
  { water: 'river', body: "The Coldbrook", kind: 'net', catches: ['pikeminnow'], x: 3368.7, z: -343.9, y: 3.4, standX: 3372.5, standZ: -345.5, standY: 3.8 },
  { water: 'river', body: "The Coldbrook", kind: 'rod', catches: ['salmon'], x: 3450.5, z: -174.8, y: 3.4, standX: 3452.5, standZ: -179.5, standY: 3.76 },
  { water: 'river', body: "The Saltwash", kind: 'net', catches: ['pikeminnow'], x: 2935.8, z: -117.5, y: 3.32, standX: 2940.5, standZ: -119.5, standY: 3.97 },
  { water: 'river', body: "The Saltwash", kind: 'rod', catches: ['salmon'], x: 3148.5, z: 53.2, y: 0.9, standX: 3150.5, standZ: 48.5, standY: 1.14 },
  { water: 'river', body: "The Mirewater", kind: 'net', catches: ['pikeminnow'], x: 1955.3, z: 92.7, y: 4.2, standX: 1953.5, standZ: 88.5, standY: 4.6 },
  { water: 'river', body: "The Mirewater", kind: 'rod', catches: ['salmon'], x: 1936.2, z: 194.5, y: 4.2, standX: 1931.5, standZ: 192.5, standY: 5.3 },
  { water: 'estuary', body: "The Aldwater mouth", kind: 'net', catches: ['baitfish'], x: 2680.5, z: 253.5, y: 0.32, standX: 2676.5, standZ: 257.5, standY: 0.63 },
  { water: 'estuary', body: "The Coldbrook mouth", kind: 'net', catches: ['baitfish'], x: 3856.9, z: -55.3, y: 0.5, standX: 3858.5, standZ: -51.5, standY: 0.61 },
  { water: 'estuary', body: "The Mirewater mouth", kind: 'net', catches: ['baitfish'], x: 1895.3, z: 424.9, y: 0.52, standX: 1891.5, standZ: 426.5, standY: 0.65 },
  { water: 'sea', body: "Saltmere", kind: 'rod', catches: ['tuna', 'stingray', 'tigershark'], x: 3634.6, z: 244.5, y: 0.28, standX: 3630.5, standZ: 244.5, standY: 1.42 },
  { water: 'sea', body: "Saltmere", kind: 'rod', catches: ['tuna', 'stingray', 'tigershark'], x: 3635.2, z: 258.5, y: 0.28, standX: 3630.5, standZ: 260.5, standY: 1.45 },
  { water: 'sea', body: "Saltmere", kind: 'rod', catches: ['tuna', 'stingray', 'tigershark'], x: 3643.2, z: 228.5, y: 0.28, standX: 3638.5, standZ: 226.5, standY: 0.64 },
  { water: 'lake', body: "Westdown Pond", kind: 'net', catches: ['shrimp'], x: 2062.2, z: 355.8, y: 0.35, standX: 2059.3, standZ: 358.7, standY: 0.93 },
  { water: 'lake', body: "Westdown Pond", kind: 'rod', catches: ['trout'], x: 2073.8, z: 344.2, y: 0.35, standX: 2076.7, standZ: 341.3, standY: 0.93 },
  { water: 'lake', body: "Eastdown Pond", kind: 'net', catches: ['shrimp'], x: 2525.3, z: 462.7, y: 0.35, standX: 2522.5, standZ: 465.5, standY: 1.04 },
  { water: 'lake', body: "Eastdown Pond", kind: 'rod', catches: ['trout'], x: 2538.7, z: 449.3, y: 0.35, standX: 2541.5, standZ: 446.5, standY: 1.03 },
  { water: 'sea', body: "Falenstine Harbour", kind: 'rod', catches: ['tuna', 'stingray', 'tigershark'], x: 2255.5, z: 478.5, y: 0.35, standX: 2250.5, standZ: 478.5, standY: 1.4 },
  { water: 'sea', body: "Falenstine Harbour", kind: 'rod', catches: ['tuna', 'stingray', 'tigershark'], x: 2255.5, z: 502.5, y: 0.35, standX: 2250.5, standZ: 502.5, standY: 1.4 },
];

const TITLE = {
  lake: { net: 'Lake net spot', rod: 'Lake pole spot' },
  ice: { rod: 'Ice fishing hole' },
  river: { net: 'River net spot', rod: 'River pole spot' },
  estuary: { net: 'Estuary net spot' },
  sea: { rod: 'Sea pole spot' },
};

/** Every Casindora fishing spot, with its server id and the title the hunter sees. */
export const CAS_FISH_SPOTS = SPOTS.map((s, i) => ({ ...s, id: `fish_cas_${i}`, title: `${TITLE[s.water][s.kind]} · ${s.body}` }));
