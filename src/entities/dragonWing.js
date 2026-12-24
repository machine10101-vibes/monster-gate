/**
 * How a dragon's wing bends. The shoulder is the model's own joint and beats as each dragon's animation says; this
 * moves the joints further out: the elbow and the wrist, or on the great wings the wrist and a knuckle in the fingers.
 *
 * On the way down the wing is stretched flat, its tip pushed up a little by the air. On the way up it gives at every
 * joint, each a moment after the one before it, and the tip hangs. Standing, it is folded: the arm up, the forearm
 * out, the hand hanging down and swept back.
 */

// By how many joints a wing has beyond the shoulder: how much of the bend each one takes, and how much of the sweep back.
const SHARE = { 1: [[1.15, 0.12]], 2: [[0.72, 0.1], [1, 0.5]] };

/**
 * Bends one wing. `joints` are its groups from the elbow out, `side` 1 or -1 (the side of the body on x).
 *   ph    where it is in its beat, in radians: the shoulder is highest at a quarter turn and lowest at three quarters
 *   beat  how hard it beats, 0 (held still) to 1
 *   fold  how far it is closed, 0 (spread) to 1 (folded)
 * `k` is how much of the way to go this frame, 1 for all of it.
 */
export function bendWing(joints, side, { ph = 0, beat = 0, fold = 0 }, k = 1) {
  const share = SHARE[joints.length];
  joints.forEach((g, i) => {
    const [bend, back] = share[i];
    const up = 0.5 + 0.5 * Math.cos(ph - 0.15 - i * 0.45);
    const give = up * up * (3 - 2 * up);
    const z = -bend * (fold * 1.2 + beat * (give * 0.95 - (1 - give) * 0.24));
    const y = back * (fold * 1.1 + beat * give * 0.6);
    g.rotation.z += (side * z - g.rotation.z) * k;
    g.rotation.y += (side * y - g.rotation.y) * k;
  });
}
