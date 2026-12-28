import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { placeOf } from './fighterMoves.js';

/** A spear or a staff that stands on its own foot while somebody has a hand round it, whatever the arm is about. */
const _v = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();

/** Stands what it holds straight up under its fist, `k` of the way there, `high` metres off the floor and turned `turn` about itself. */
export function grounded(m, k, high = 0, turn = 0.4) {
  const { hand } = m.model.parts;
  const { weapon } = m.model.fighter;
  placeOf(hand.parent, m.model.root, _m);
  const e = _m.elements;
  const [a, b, c, d] = [e[1], e[5], e[9], e[13]];
  _q.setFromRotationMatrix(_m.extractRotation(_m)).invert().multiply(_r.setFromEuler(_e.set(0, turn, 0)));
  hand.quaternion.slerp(_q, k);
  // It slides through the fist until its foot is on the floor.
  hand.position.copy(weapon.at);
  hand.updateMatrix();
  // The steps set the whole body lower yet, after this.
  const floor = (m.model.walk?.drop || 0) / (m.baseScale || 1);
  let low = Infinity;
  for (const v of weapon.tips) { _v.copy(v).applyMatrix4(hand.matrix); low = Math.min(low, a * _v.x + b * _v.y + c * _v.z + d); }
  hand.position.addScaledVector(_v.set(a, b, c), Math.max((floor + 0.012 + high - low) * k, floor + 0.006 - low) / _v.lengthSq());
}
