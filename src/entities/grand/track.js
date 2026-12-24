import { READY } from '../pirateAI.js';
import { keysAt } from '../blow.js';

/**
 * How the bosses of the Starfall Orrery and Castle Sangrave move through an attack. Each attack is a run of whole-body
 * keys, [when, pose, ease], in seconds from the moment the blow lands: what comes before it stretches and shrinks with
 * the windup, so a weapon is on the floor as its mark goes off on every screen. A pose left null is the way the boss
 * stands. The hips lead, then the arm, then the hand, then the blade, so nothing moves all of a piece.
 *
 * A pose is the swordsman's rig's (src/entities/pirateAI.js: radians; arms hang at 0 and reach forward below it, `rb` is
 * the blade's own pitch with 0 level ahead and `rr` its roll) with these besides:
 *   up side fwd   metres the body is moved, at its own size
 *   spin tip      the whole body turned about its middle, and pitched about its feet
 *   grip          how far the left hand is on the haft (1: on it)
 *   draw          how far a bow is drawn (its string hand goes with it)
 *   open          for the body's own extras: wings, a cloak thrown wide, a lantern's shutters
 *   wl            the pitch of what the left hand holds, for one that holds something there
 *   aim ay        how far the weapon is held to its own line whatever the arm does (rb and rr are then its pitch and
 *                 roll seen from where the boss faces, and ay how far round toward his weapon side it points): a thrust,
 *                 a drawn bow
 */
const TAU = Math.PI * 2;
const MORE = { up: 0, side: 0, fwd: 0, spin: 0, tip: 0, grip: 0, draw: 0, open: 0, wl: 0, aim: 0, ay: 0 };
export const P = (o) => ({ ...READY, ...MORE, ...o });

/** What moves first. The root lands with the blow itself. */
const PARTS = [
  [['lean', 'twist', 'roll', 'crouch', 'll', 'lr', 'kl', 'kr', 'open'], 0.05],
  [['hx', 'hy'], 0.03],
  [['rx', 'rz', 'lx', 'lz', 'grip', 'draw'], 0.022],
  [['re', 'le'], 0.01],
  [['rb', 'rr', 'wl', 'aim', 'ay', 'up', 'side', 'fwd', 'spin', 'tip'], 0],
];

/** The pose `s` seconds from the blow, for a windup of `wind` seconds in an attack written for one of `wrote`. */
export function sample(rows, stand, s, wind, wrote) {
  const out = {};
  for (const [keys, lead] of PARTS) {
    const [a, b, k] = keysAt(rows, s + lead, wind, wrote);
    const from = a || stand;
    const to = b || stand;
    for (const n of keys) {
      const v = from[n] || 0;
      // A body that has spun right round is as it was: it does not unwind.
      const w = n === 'spin' && !b ? Math.round(v / TAU) * TAU : to[n] || 0;
      out[n] = v + (w - v) * k;
    }
  }
  return out;
}

/** The keys poseRig knows nothing of, eased on the monster itself (all but the root's, which the track carries whole). */
export const EASED = ['grip', 'draw', 'open', 'wl', 'aim', 'ay'];

/** One number along such keys. */
export function along(keys, s, wind = 1, wrote = 1) {
  const [a, b, k] = keysAt(keys, s, wind, wrote);
  return a + (b - a) * k;
}

/** A pose with some of it changed. */
export const but = (pose, o) => ({ ...pose, ...o });
/** The same pose with its left and right changed over (the weapon hand and the free hand trade places too). */
export const flip = (p) => ({ ...p, twist: -p.twist, roll: -p.roll, rx: p.lx, lx: p.rx, rz: p.lz, lz: p.rz, re: p.le, le: p.re, ll: p.lr, lr: p.ll, kl: p.kr, kr: p.kl, hy: -p.hy, side: -p.side, spin: -p.spin });
