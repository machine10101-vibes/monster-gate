import { Matrix4, Quaternion, Vector3 } from 'three';
import { placeOf, reachTo } from './fighterMoves.js';

/** Hands that go to a place, instead of an arm that is bent so far (everything here is in metres of the model). */
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const [_x, _y, _z] = [new Vector3(), new Vector3(), new Vector3()];

/** A place, or a way, on one of its parts, as it is in the model. */
export const placed = (m, o, v, x, y, z) => v.set(x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));
export const wayOf = (m, o, v, x, y, z) => v.set(x, y, z).transformDirection(placeOf(o, m.model.root, _n));

/** Puts hand `k` at `place` in the model (which it uses up), `len` past its wrist, `w` of the way; its elbow turned out by `out`. */
export function handTo(m, k, place, w, out = 0.5, len = 0) {
  if (!(w > 0.002)) return;
  place.applyMatrix4(placeOf(m.model.parts.body, m.model.root, _m).invert());
  reachTo(m.model, place, w, out, len, k);
}

/** The same, and turns it: `dir` is the way its fingers go, and `palm` what the palm of it faces. */
export function layHand(m, k, place, dir, palm, w, len = 0, out = 0.5) {
  if (!(w > 0.002)) return;
  const { root, parts: p } = m.model;
  dir.normalize();
  _y.copy(dir).negate();
  _x.copy(palm).addScaledVector(dir, -palm.dot(dir)).normalize().multiplyScalar(k === 'R' ? -1 : 1);
  _z.crossVectors(_x, _y);
  _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  _x.copy(place).addScaledVector(dir, -len).applyMatrix4(placeOf(p.body, root, _m).invert());
  reachTo(m.model, _x, w, out, 0, k);
  _r.setFromRotationMatrix(_m.extractRotation(placeOf(p[`elbow${k}`], root, _n))).invert();
  p[`hand${k}`].quaternion.slerp(_r.multiply(_q), w);
}
