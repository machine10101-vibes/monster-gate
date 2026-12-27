import { Matrix4, Quaternion, Vector3 } from 'three';
import { placeOf } from './fighterMoves.js';

/**
 * An open hand with something over it that nobody is holding: a seeing-stone (src/entities/stoneSeer.js), a ball of fire
 * (src/entities/emberCaster.js). The palm goes where it is told to however the arm behind it is bent.
 */
const { sin, cos } = Math;
const _n = new Vector3();
const _f = new Vector3();
const _z = new Vector3();
const _m = new Matrix4();
const _b = new Matrix4();
const _q = new Quaternion();
const _p = new Quaternion();

/**
 * Turns the hand `side` (-1 his left, 1 his right) so that the palm faces `turn` from straight up over to the front (a half turn is
 * straight down), `aside` round to his right; puts the middle of the palm, `palm` metres down the hand, in `out`, in the model; and
 * gives the way it faces. `much`: how far it is turned from where it was, 0 to 1.
 */
export function openPalm({ parts: p, root }, side, turn, aside, palm, out, much = 1) {
  const k = side < 0 ? 'L' : 'R';
  const hand = p[`hand${k}`];
  _n.set(sin(aside) * sin(turn), cos(turn), cos(aside) * sin(turn));
  placeOf(p[`elbow${k}`], root, _m);
  _q.setFromRotationMatrix(_b.extractRotation(_m));
  // The fingers go on from the forearm, and up where the palm is pushed out before it.
  _f.set(0, -1, 0).applyQuaternion(_q);
  _f.y += 1.7 * Math.max(0, _f.dot(_n));
  _f.addScaledVector(_n, -_f.dot(_n)).normalize().negate();
  // His left palm is on the side of x, and his right on the other.
  _z.copy(_n).multiplyScalar(-side);
  _p.setFromRotationMatrix(_b.makeBasis(_z, _f, _z.clone().cross(_f)));
  hand.quaternion.slerp(_q.invert().multiply(_p), much);
  out.copy(hand.position).applyMatrix4(_m).addScaledVector(_f, -palm);
  return _n;
}
