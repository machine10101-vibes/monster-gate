import { Euler, Quaternion, Vector3 } from 'three';
import { clamp, smooth } from '../beastMoves.js';

/** Something one who is struck down lets go of: it leaves the joint it hung on, comes down where it is to lie, and rocks there until it is still. */
const { abs, cos, exp, PI, sin } = Math;
const _p = new Vector3();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();

/**
 * `o` of `m`, `u` seconds after the end of it: let go of at `from`, on the floor `long` seconds later. `to` is where it lies, from where it
 * stood in metres of its own, `turn` how ([x, y, z], turned y first); `over`: how high it goes on the way, `spins`: how often round it turns before that; `rock`: how far it tips as it settles.
 */
export function letFall(m, key, o, u, { from = 0, long = 0.6, to, turn, over = 0, spins = 0, rock = 0.16 }) {
  if (!o || u < from) return false;
  const D = ((m.letGo ||= {})[key] ||= hold(m, o));
  const T = u - from;
  const k = clamp(T / long, 0, 1);
  const [x, y, z] = to;
  o.position.set(D.at.x + (x - D.at.x) * k, D.at.y + (y - D.at.y) * k * k + over * sin(PI * k) * (1 - 0.3 * k), D.at.z + (z - D.at.z) * k);
  const after = k < 1 ? 0 : exp(-(T - long) * 5) * rock;
  _q.setFromEuler(_e.set(turn[0], turn[1], turn[2], 'YXZ'));
  o.quaternion.copy(D.q).slerp(_q, smooth(k));
  if (spins && k < 1) o.quaternion.premultiply(_r.setFromAxisAngle(_p.set(1, 0, 0), spins * 2 * PI * k));
  // It rocks on what it came down on, and is a little higher for it.
  if (after > 0.002) { const a = (T - long) * 13; o.quaternion.premultiply(_r.setFromEuler(_e.set(after * cos(a), 0, after * sin(a)))); o.position.y += abs(after) * 0.3; }
  return k >= 1;
}
function hold(m, o) {
  m.obj.updateMatrixWorld(true);
  m.obj.attach(o);
  return { at: o.position.clone(), q: o.quaternion.clone() };
}
