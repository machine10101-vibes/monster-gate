/**
 * How much a hunter's elbows bend, shared by the local hunter, other players and the camp lineup.
 *
 * A real arm is never locked straight while it holds or swings something: it hangs with a soft bend,
 * carries a weapon bent, and only reaches full extension as a swing lands (its furthest reach).
 * Angles are the elbow's flex in radians (0 = straight).
 */

/** A free arm hanging at the side. */
export const RELAXED_ELBOW = 0.3;
/** An arm holding a weapon, or the free arm balancing a swing. */
export const READY_ELBOW = 0.55;
/** The least an elbow keeps even at full extension, so it never hyper-extends. */
export const STRAIGHT_ELBOW = 0.04;

/** 1 on a swing's contact frame (its furthest reach), falling away to 0 either side of it. */
export function swingExtension(u, hit) {
  return Math.exp(-Math.pow((u - hit) / 0.09, 2));
}

/** The least bend an elbow keeps through a swing: loaded before contact, straight only as the blow lands. */
export function swingElbowFloor(u, hit, ready = READY_ELBOW) {
  return STRAIGHT_ELBOW + (ready - STRAIGHT_ELBOW) * (1 - swingExtension(u, hit));
}

/**
 * How much of the support arm's full length the second hand may use on a two-handed grip.
 * Kept short of straight so the elbow stays bent, reaching full length only at full extension.
 */
export function supportReach(extension = 0) {
  return 0.93 + 0.06 * Math.min(1, Math.max(0, extension));
}

/**
 * A standing hunter's knees are soft, never locked: a little more with a weapon out (a ready stance).
 * Returned as crouch depth in the rig's units (see the crouch fold in player.js and remote.js).
 */
export function standingCrouch(armed, still) {
  return (armed ? 0.006 : 0.003) * Math.max(0, Math.min(1, still));
}
