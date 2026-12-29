import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp } from './beastMoves.js';
import { placeOf } from './fighterMoves.js';
import { swing } from './man.js';

/** What hangs down, however the thing it hangs from is turned; and how it lies once it is on the floor. */
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _a = new Vector3();
const _v = new Vector3();
const _w = new Vector3();

/** Hangs `o` straight down on a spring, with `x` back and `z` aside added to that; it bends back and forth no further than from `low` to `high`. */
export function plumb(m, key, o, dt, { x = 0, z = 0, low = -1.4, high = 1.4, stiff, damp }) {
  _v.set(0, -1, 0).applyQuaternion(_q.setFromRotationMatrix(_m.extractRotation(placeOf(o.parent, m.model.root, _m))).invert());
  swing(m, key, o, dt, { x: clamp(Math.atan2(-_v.z, -_v.y) + x, low, high), z: clamp(Math.asin(clamp(_v.x, -1, 1)) + z, -1.4, 1.4), stiff, damp });
}
/** Turns `o` so that its length goes along `dir`, in the model, and its front along `front`; `k` of the way. */
export function lay(m, o, dir, front, k) {
  _q.setFromRotationMatrix(_m.extractRotation(placeOf(o.parent, m.model.root, _m))).invert();
  _v.copy(dir).normalize().negate();
  _w.copy(front).addScaledVector(_v, -front.dot(_v)).normalize();
  _r.setFromRotationMatrix(_n.makeBasis(_a.copy(_v).cross(_w), _v, _w));
  o.quaternion.slerp(_q.multiply(_r), k);
}
