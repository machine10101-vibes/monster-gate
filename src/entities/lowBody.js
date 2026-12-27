import * as THREE from 'three';
import { clamp, ease, lerp } from './beastMoves.js';
import { poseFoot } from './footfall.js';

/**
 * How a thing goes that is long and low, with its legs out to the sides of it and a tail along the ground behind: a newt, a
 * crocodile. For the Bogling (src/entities/bogling.js) and for Quagmaw (src/entities/quagmaw.js).
 */
const { sin, cos, asin, atan2 } = Math;
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _e = new THREE.Euler();

/** The turning of all that `g` hangs from, up to the root. */
function turned(g, out) {
  out.identity();
  for (let j = g; j.parent; j = j.parent) out.premultiply(j.quaternion);
  return out;
}
/** Puts a foot (x, y, z) metres from where it rests, tipped down by `tip` and otherwise flat to the ground, its hip turned to face it, or to face where it still stands, `to` [x, z]. */
export function put(model, i, x = 0, y = 0, z = 0, tip = 0, to = null) {
  const L = model.walk.legs[i];
  const hip = L.swivel;
  _m.identity();
  for (let j = hip.parent; j && j !== model.root; j = j.parent) {
    j.updateMatrix();
    _m.premultiply(j.matrix);
  }
  const [fx, fz] = to || [L.rest.x + x, L.rest.z + z];
  _v.set(fx, L.rest.y + y, fz).applyMatrix4(_m.invert()).sub(hip.position);
  hip.rotation.y = atan2(_v.x, _v.z);
  poseFoot(model, i, x, y, z);
  L.foot.quaternion.copy(turned(L.knee, _q).invert()).multiply(_r.setFromEuler(_e.set(tip, 0, 0)));
}

/**
 * Lays its tail out behind it, from however high and at whatever slope the body holds the root of it: `up` lifts it clear, `free`
 * 0 to 1 lets it trail, `down` is how far its legs have it down (in metres), `wave(i)` how far each link swings. `S` is the table of
 * where its joints are, in units of `U` metres, with how high each joint of the tail has to be to be `clear` of the ground.
 */
export function layTail(model, S, U, { up = 0, free = 0, wave = null, k = 1, down = 0 } = {}) {
  const { body, rump, tail } = model.parts;
  const n = tail.length;
  const [P, R] = [body.rotation.x, body.rotation.x + rump.rotation.x];
  const high = (body.position.y - down) / U + (S.body[2] - S.rump[2]) * sin(P) + (S.rump[1] - S.body[1]) * cos(P) + (S.rump[2] - S.tail[2]) * sin(R) + (S.tail[1] - S.rump[1]) * cos(R);
  const spare = high - S.clear[0];
  const at = (i) => S.clear[i] + spare * (1 - i / n) ** 1.6 + up * (i / n) ** 1.4;
  let was = R;
  tail.forEach((g, i) => {
    const lie = asin(clamp((at(i + 1) - at(i)) / S.links[i], -0.9, 0.9));
    const slope = lerp(lie, was * 0.8 + up * 0.04, free);
    ease(g, slope - was, wave ? wave(i) : 0, 0, k);
    was = slope;
  });
}
