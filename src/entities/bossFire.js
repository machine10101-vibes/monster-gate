import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp } from './beastMoves.js';
import { placeOf } from './fighterMoves.js';

/** What the great burning men have in common (src/entities/magmaLord.js, src/entities/pitTyrant.js). */
const { cos, sin, max, min, hypot } = Math;
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const _m = new Matrix4();
const _x = new Vector3();
const D1 = new Vector3();
const D2 = new Vector3();

/** How bright what glows with `mat` is; `hot`: how white. */
export const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.1 * hot), k * (1 + 0.35 * hot));

/** Fire stands upright on whatever it stands on, and trails behind him as he goes. */
export function flares(m, o, high, wide, q, T) {
  placeOf(o.parent, m.model.root, _m);
  _q.setFromRotationMatrix(_m.extractRotation(_m)).invert();
  const v = min(4, hypot(m.avx || 0, m.avz || 0));
  o.quaternion.copy(_q).multiply(_r.setFromEuler(_e.set(-0.13 * v + 0.05 * sin(T * 3.3 + q), 0.4 * sin(T * 0.8 + q), 0.05 * sin(T * 2.6 + q * 2))));
  const lick = 1 + 0.1 * sin(T * 11 + q) * sin(T * 4.7 + q * 2) + 0.07 * sin(T * 17 + q);
  o.scale.set(wide, max(0.03, high * lick), wide);
}

export const turned = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));

/** Puts his wrist at `at` (in the space of his chest, metres), `w` of the way, his elbow turned out by `out`. */
export function plants({ fighter: { upper, fore } }, arm, elbow, at, w, out) {
  D1.copy(at).sub(arm.position);
  const far = clamp(D1.length(), Math.abs(upper - fore) + 0.02, (upper + fore) * 0.985);
  const bend = -Math.acos(clamp((far * far - upper * upper - fore * fore) / (2 * upper * fore), -1, 1));
  D1.normalize();
  D2.set(0, -upper - fore * cos(bend), -fore * sin(bend)).normalize();
  _q.setFromUnitVectors(D2, D1).premultiply(_r.setFromAxisAngle(D1, out));
  arm.quaternion.slerp(_q, w);
  elbow.quaternion.slerp(_r.setFromAxisAngle(_x.set(1, 0, 0), bend), w);
}
