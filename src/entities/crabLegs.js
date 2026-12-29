import * as THREE from 'three';
import { poseFoot } from './footfall.js';
import { lerp, under } from './beastMoves.js';

/**
 * The legs of a crab, six of them on the points of their nails: a hip that turns to face the foot, a leg that bends in the one
 * plane beyond it, and a nail that stands upright whatever the leg over it does. For the Shellscuttler and for Bellwarden, and for the Thornling, which is no crab.
 */
const { sin, cos, atan2, min, sqrt } = Math;
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const ACROSS = new THREE.Vector3(1, 0, 0);

/**
 * Hangs them from `chest`, left before right and front before back. `S.legs`: { hip, out (which way it points, from straight
 * ahead), stand (how far out its nail is), upper, lower }, in units of `u` metres, and `S.chest` where the chest is. Where they
 * hang from more than one joint, `chest` holds those by name, and each leg names its own: `on`. `nail` is the piece it stands on.
 */
export const crabLegs = (joint, chest, S, nail = 'nail') => S.legs.flatMap((l, i) => [1, -1].map((side) => {
  const s = side > 0 ? 'L' : 'R';
  const on = l.on || 'chest';
  const coxa = joint(chest.isObject3D ? chest : chest[on], l.hip.map((v, k) => (v - S[on][k]) * (k ? 1 : side)));
  coxa.rotation.y = side * l.out;
  const hip = joint(coxa, [0, 0, 0], `thigh${s}${i}`);
  const knee = joint(hip, [0, -l.upper, 0], `shin${s}${i}`);
  const foot = joint(knee, [0, -l.lower, 0]);
  const toe = joint(foot, [0, 0, 0], nail);
  return { coxa, hip, knee, foot, toe, set: l, side, rest: [side * (l.hip[0] + sin(l.out) * l.stand), l.hip[2] + cos(l.out) * l.stand] };
}));

/** The turning of all that `g` hangs from, up to the root. */
function turned(g, out) {
  out.identity();
  for (let j = g; j.parent; j = j.parent) out.premultiply(j.quaternion);
  return out;
}
/** Puts a nail (x, y, z) metres from where it rests, or over `to` [x, z]: the hip turned to face it, and the nail upright. */
export function plant(model, i, x = 0, y = 0, z = 0, to = null) {
  const L = model.walk.legs[i];
  const hip = model.parts.hips[i];
  _m.identity();
  for (let j = hip.parent; j && j !== model.root; j = j.parent) {
    j.updateMatrix();
    _m.premultiply(j.matrix);
  }
  const [fx, fz] = to || [L.rest.x + x, L.rest.z + z];
  _v.set(fx, L.rest.y + y, fz).applyMatrix4(_m.invert()).sub(hip.position);
  hip.rotation.y = atan2(_v.x, _v.z);
  poseFoot(model, i, x, y, z);
  L.foot.quaternion.copy(turned(L.knee, _q).invert());
  model.parts.toes[i].rotation.set(0, hip.rotation.y, 0);
}
/** Where a foot that is standing is, in the model's own space, for `plant`; `face` is the way the model is turned. */
export function stoodAt(m, L, face) {
  const o = m.obj;
  if (!L.set || !o) return null;
  const k = o.scale.y || 1;
  const [dx, dz] = [(L.x - o.position.x) / k, (L.z - o.position.z) / k];
  return [dx * cos(face) - dz * sin(face), dx * sin(face) + dz * cos(face)];
}
/** A leg folded up against the shell, `k` 0 to 1 of the way there from how it is: `outs` which way each pair then points. */
export function fold(model, i, k, outs, [thigh, shin, nail]) {
  const L = model.walk.legs[i];
  const hip = model.parts.hips[i];
  hip.rotation.y = lerp(hip.rotation.y, (i & 1 ? -1 : 1) * outs[i >> 1], k);
  // (By the turn as a whole: a thigh raised past the level has its three angles the other way about.)
  const r = (g, x) => g.quaternion.slerp(_q.setFromAxisAngle(ACROSS, x), k);
  r(L.hip, thigh);
  r(L.knee, shin);
  r(L.foot, nail);
}

/** Raises a limb from its own root until none of `balls` on it, `far` metres out, is under the floor. */
export function holdUp(root, limb, balls, floor, far) {
  for (let i = 0; i < 3; i++) {
    const d = under(root, balls, floor);
    if (d < 0.002) return;
    limb.rotateX(-min(0.5, d / far));
  }
}

/** The furthest points of a piece, looked at from all round, in metres of the joint it hangs from: what it can lie on.
 * (`n` ways, or only from as low as `top` down, for what is always the same way up.) */
export function ends(geos, n = 42, top = 1) {
  const best = Array.from({ length: n }, (_, i) => {
    const y = top - ((i + 0.5) / n) * (top + 1);
    const r = sqrt(1 - y * y);
    return { d: [cos(i * 2.39996) * r, y, sin(i * 2.39996) * r], far: -1e9, at: null };
  });
  for (const g of geos) {
    const p = g?.getAttribute('position');
    for (let i = 0; i < (p?.count || 0); i++) for (const b of best) {
      const far = p.getX(i) * b.d[0] + p.getY(i) * b.d[1] + p.getZ(i) * b.d[2];
      if (far > b.far) Object.assign(b, { far, at: i, g: p });
    }
  }
  return [...new Set(best.map((b) => b.at))].map((i) => [best[0].g.getX(i), best[0].g.getY(i), best[0].g.getZ(i)]);
}
