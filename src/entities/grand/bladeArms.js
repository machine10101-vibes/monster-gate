import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp } from '../beastMoves.js';
import { placeOf } from '../fighterMoves.js';

/**
 * Arms that go to what is held, and not the other way about: where a sword or a bow is and which way it lies is worked out first, in the space of the
 * model, and the arm is bent so that the hand is there.
 */
const { abs, acos, cos, sin } = Math;
const _d = new Vector3();
const _e = new Vector3();
const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();

/** The way that is `yaw` to its left (+x) and `pitch` up. */
export const wayTo = (v, yaw, pitch) => v.set(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
/** How a thing is turned whose front is `z` and whose top is as nearly `up` as it can be. */
export const faced = (q, z, up) => {
  _z.copy(z).normalize();
  _y.copy(up).addScaledVector(_z, -up.dot(_z)).normalize();
  _x.crossVectors(_y, _z);
  return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
};
/** How joint `o` is turned, in the model. */
export const turnedAs = (m, o, q) => q.setFromRotationMatrix(_n.extractRotation(placeOf(o, m.model.root, _n)));

/** Bends arm `k` ('L' or 'R', `a` metres to the elbow and `b` from there to the fist) so that its hand is at `place` and its elbow on the side of `pole`, both in the model; `w` of the way there. */
export function armTo(m, k, [a, b], place, pole, w = 1) {
  const { parts: p, root } = m.model;
  const [arm, elbow] = [p[`arm${k}`], p[`elbow${k}`]];
  _m.copy(placeOf(p.body, root, _n)).invert();
  const d = _d.copy(place).applyMatrix4(_m).sub(arm.position);
  const e = _e.copy(pole).transformDirection(_m);
  const far = clamp(d.length(), abs(a - b) + 0.03, (a + b) * 0.996);
  d.normalize();
  e.addScaledVector(d, -e.dot(d)).normalize();
  const bent = acos(clamp((far * far - a * a - b * b) / (2 * a * b), -1, 1));
  _q.setFromRotationMatrix(_m.makeBasis(d, e, _x.crossVectors(d, e)));
  // As it hangs: along its hand, and to its elbow, which is behind.
  const [hy, hz] = [(-a - b * cos(bent)) / far, (b * sin(bent)) / far];
  _r.setFromRotationMatrix(_m.makeBasis(_y.set(0, hy, hz).normalize(), _z.set(0, -hz, hy).normalize(), _x.set(1, 0, 0)));
  arm.quaternion.slerp(_q.multiply(_r.invert()), w);
  elbow.rotation.set(lerp(elbow.rotation.x, -bent, w), 0, 0);
}
/** Turns its hand to close round something that lies along `bar`, its thumb to the end of that. */
export function closeOn(m, k, bar, w = 1) {
  const { parts: p } = m.model;
  turnedAs(m, p[`elbow${k}`], _q);
  _y.set(0, 1, 0).applyQuaternion(_q);
  _z.copy(bar);
  _y.addScaledVector(_z, -_y.dot(_z));
  if (_y.lengthSq() < 1e-3) return;
  _y.normalize();
  _r.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(_y, _z), _y, _z));
  p[`hand${k}`].quaternion.slerp(_q.invert().multiply(_r), w);
}
/** How a blade lies whose point goes along `d` and whose edge is under it; `over`: how far it is rolled about itself from there. */
export function bladeTo(q, d, over) {
  // (For one that goes straight up its edge is before it, and over his head it is on top.)
  const level = Math.hypot(d.x, d.z);
  if (level > 1e-4) _z.set((d.x / level) * d.y, -level, (d.z / level) * d.y); else _z.set(0, 0, Math.sign(d.y));
  _y.copy(d).normalize();
  _z.addScaledVector(_y, -_z.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  return over ? q.multiply(_r.setFromAxisAngle(_x.set(0, 1, 0), over)) : q;
}
