/**
 * The Budge Nest: the lair of the Giant Budge Dragon, a giant nest on the summit of a mountain on the
 * outskirts of Oakhollow, reached through Oakhollow's Monster Gate. Shared by the client's den builder and
 * the World 1 server, which needs the region, the landing spots, the monster posts and the ground height
 * at each post but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and climbs north): a narrow
 * mountain path with sheer drops into a sea of cloud on either side winds up past three ledges where Green
 * Budge Dragons stand guard, and opens onto the summit, where a nest of whole trees holds the Giant Budge
 * Dragon and its eggs. The first Monster Gate: meant for a hunter of about level 15.
 */
export const BUDGE_NEST = {
  name: 'The Budge Nest',
  banner: ['Oakhollow Heights', 'The Budge Nest'],
  ox: 1200,
  oz: 800,
  w: 64,
  d: 130,
  /** Ground height at the entry gate; the path climbs `climb` higher by the summit. */
  floor: 2,
  climb: 10,
  /** Where the climb starts and ends, in local z: flat at the gate, flat on the summit. */
  climbFrom: 118,
  climbTo: 46,
  /** The exit gate across the entry ledge, and where a hunter first stands. */
  gate: { x: 1232, z: 926.8 },
  spawn: { x: 1232, z: 920 },
  /** The Giant Budge Dragon's post, in the middle of its nest. */
  nest: { x: 1232, z: 822 },
  /** The nest itself: a ring of whole trees and branches, open toward the path (+z). */
  ring: { x: 1232, z: 822, r: 11.5, gap: 0.62 },
  /** The summit plateau. */
  summit: { x: 1232, z: 826, r: 20 },
  /** Centre line of the mountain path, entry first, in local cells. */
  path: [[32, 125], [32, 112], [44, 100], [46, 88], [34, 78], [20, 68], [18, 56], [28, 48], [32, 42]],
  halfWidth: 4,
  /** Wide ledges along the way where the guards stand: [x, z, radius] in local cells. */
  ledges: [[44, 100, 7], [34, 78, 6], [19, 62, 7]],
  /** Where the Green Budge Dragons stand guard, in world coordinates: three packs, a pair on the switchback, two at the summit. */
  guards: [
    [1244, 903], [1247, 898], [1241, 897],
    [1246, 889], [1243, 885],
    [1236, 880], [1232, 876], [1237, 874],
    [1219, 866], [1222, 861], [1217, 859],
    [1230, 844], [1234, 844],
  ],
  /**
   * Oakhollow's Monster Gate, in the north wood (GATE in src/world/terrain.js), facing the town. A hunter
   * lands in front of it, on the town side, when they leave the nest.
   */
  outer: {
    gate: { x: 72, z: 33, yaw: 0 },
    landing: { x: 72, z: 36.4 },
  },
  /** The hunter level the nest is meant for: the first Monster Gate. */
  level: 15,
};

/** True for a world position inside the nest's map. */
export function inBudgeNest(x, z) {
  const V = BUDGE_NEST;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}

/** Height of the path floor at a world position: flat at the gate, climbing steadily, flat on the summit. */
export function budgeNestFloor(x, z) {
  const V = BUDGE_NEST;
  const lz = Math.floor(z - V.oz) + 0.5;
  const t = Math.max(0, Math.min(1, (V.climbFrom - lz) / (V.climbFrom - V.climbTo)));
  return V.floor + V.climb * t * t * (3 - 2 * t);
}
