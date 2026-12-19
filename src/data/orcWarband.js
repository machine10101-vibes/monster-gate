/**
 * The Orc Warrior and the Orc Warlock stand with the Orc Scouts in the raider camps of both continents
 * (src/entities/orc.js draws all three). The warrior fights up close like the scouts, only harder. The warlock keeps
 * its distance and throws fel bolts.
 *
 * This file describes the fel bolt once. World 1's server decides whether it lands, and every screen draws it, so
 * they agree on its range, how long it winds up and rests, how fast it flies and how wide its path is.
 */
export const FEL_BOLT = {
  /** It casts from this far away, and closes to this range before it starts. */
  reach: 9,
  /** In solo play, a hunter closer than this makes it back off a step while it gathers the fire. */
  near: 4.5,
  /** How long it gathers the fire in its free hand (ms). */
  windMs: 800,
  /** How long it rests after the throw, in two parts like every World 1 strike: the release, then the breath (ms). */
  releaseMs: 350,
  restMs: 900,
  /** How fast the bolt flies (units a second). */
  speed: 20,
  /** A hunter this close to the bolt's line when it lands is struck. */
  width: 1.2,
  /** The line runs this far past the point it was aimed at. */
  carry: 1,
};

/** How long the bolt takes to fly `dist` units (ms). */
export function felBoltMs(dist) {
  return Math.round((Math.max(0.5, Number(dist) || 0) / FEL_BOLT.speed) * 1000);
}

/**
 * Whether a hunter at (px, pz) stands in the bolt's path when it lands: on the line from where it was thrown
 * (ox, oz) through where it was aimed (ax, az), and a little beyond. A hunter who stepped aside has dodged it.
 */
export function felBoltStrikes(ox, oz, ax, az, px, pz) {
  const dx = ax - ox;
  const dz = az - oz;
  const len = Math.hypot(dx, dz);
  if (!(len > 0.01)) return Math.hypot(px - ax, pz - az) <= FEL_BOLT.width;
  const ux = dx / len;
  const uz = dz / len;
  const along = (px - ox) * ux + (pz - oz) * uz;
  if (along < 0 || along > len + FEL_BOLT.carry) return false;
  return Math.abs((px - ox) * uz - (pz - oz) * ux) <= FEL_BOLT.width;
}
