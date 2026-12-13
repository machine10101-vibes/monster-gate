/**
 * The Drowned Grotto: Grandiose's lair, a long sea cave under Mirrormere, reached through the rune gate beside the
 * waterfall lake on world tile 53 (the Lagoon). Shared by the client's den builder, Grandiose's AI and the World 1
 * server, which needs the region, the landing spots and the boss post but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north): a narrow stone
 * trail winds over dark water, with water on every side of it, past wider landings, to a round platform at the
 * far end. Beyond the platform is Grandiose's pool. He never leaves the water: he swims the pool and the channels
 * beside the trail's last stretch, surfaces at the platform's edge to bite, and attacks with the water itself.
 */
export const TIDE_DEN = {
  name: 'The Drowned Grotto',
  banner: ['Beneath Mirrormere', 'The Drowned Grotto'],
  ox: 1300,
  oz: 800,
  w: 80,
  d: 170,
  /** Height of the trail and the platform; the water's surface; the bed under the water. */
  floor: 1.6,
  water: 0.6,
  bed: -2.4,
  /** The exit gate across the entry landing, and where a hunter first stands. */
  gate: { x: 1340, z: 966.8 },
  spawn: { x: 1340, z: 958 },
  /** Centre line of the trail, entry first, in local cells. */
  path: [[40, 166], [40, 152], [31, 138], [27, 122], [37, 108], [51, 96], [50, 80], [38, 68], [35, 56], [40, 45]],
  halfWidth: 2.4,
  /** Wider landings along the trail: [x, z, radius] in local cells. */
  landings: [[40, 160, 6], [27, 122, 5], [51, 96, 5], [38, 68, 5]],
  /**
   * Shellscuttlers washed in from the sea, holding the trail: one on its first bend, a pair on each landing past
   * the entry (local cells). Grandiose's platform is left to him.
   */
  guards: [[31, 138], [25, 121], [29, 124], [49, 95], [53, 97], [36, 67], [40, 69]],
  /** The round platform at the end of the trail, where the fight happens. World coordinates. */
  platform: { x: 1340, z: 836, r: 9 },
  /** Grandiose's pool beyond the platform, in world coordinates. He keeps to water inside this box. */
  pool: { x0: 1306, z0: 803, x1: 1374, z1: 852 },
  /** His post: in the middle of the pool, facing the platform. */
  lair: { x: 1340, z: 818 },
  /** How close to the platform he comes to bite (past his jaws' reach from his body). */
  biteReach: 4.2,
  /** How much larger than his model Grandiose is drawn: some 26 cells nose to tail. */
  scale: 2.4,
  /**
   * The rune gate on the Lagoon (world tile 53), on the south shore of the waterfall lake, facing the road. A
   * hunter lands in front of it when they leave the grotto.
   */
  outer: {
    gate: { x: -170, z: 55, yaw: 0 },
    landing: { x: -170, z: 58.6 },
  },
  /** The hunter level the grotto is meant for. */
  level: 60,
};

const local = (x, z) => [x - TIDE_DEN.ox, z - TIDE_DEN.oz];

/** True for a world position inside the grotto's map. */
export function inTideDen(x, z) {
  const V = TIDE_DEN;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** Distance from a world position to the trail's centre line, in cells. */
export function trailDistance(x, z) {
  const [lx, lz] = local(x, z);
  const P = TIDE_DEN.path;
  let best = Infinity;
  for (let i = 0; i < P.length - 1; i++) best = Math.min(best, segDist(lx, lz, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]));
  return best;
}

/** True where a hunter can stand: the trail, its landings and the platform. Everything else is water. */
export function onTideGround(x, z) {
  const V = TIDE_DEN;
  if (!inTideDen(x, z)) return false;
  if (trailDistance(x, z) <= V.halfWidth) return true;
  const [lx, lz] = local(x, z);
  for (const [cx, cz, r] of V.landings) if (Math.hypot(lx - cx, lz - cz) <= r) return true;
  return Math.hypot(x - V.platform.x, z - V.platform.z) <= V.platform.r;
}

/** The trail guards' posts in world coordinates: [x, z]. */
export function tideGuardPosts() {
  return TIDE_DEN.guards.map(([lx, lz]) => [TIDE_DEN.ox + lx + 0.5, TIDE_DEN.oz + lz + 0.5]);
}

/** True for open water inside the grotto (not the trail, landings or platform). */
export function inTideWater(x, z) {
  return inTideDen(x, z) && !onTideGround(x, z);
}

/** True for water Grandiose may swim in: the pool box, never the trail. */
export function inGrandiosePool(x, z) {
  const P = TIDE_DEN.pool;
  return x >= P.x0 && x <= P.x1 && z >= P.z0 && z <= P.z1 && !onTideGround(x, z);
}

/** Ground height a hunter stands at: the trail's floor on land, the water's surface elsewhere. */
export function tideDenFloor(x, z) {
  return onTideGround(x, z) ? TIDE_DEN.floor : TIDE_DEN.water;
}
