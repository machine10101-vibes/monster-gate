import { Matrix4, Quaternion, Vector3 } from 'three';
import { ramp } from '../beastMoves.js';
import { placeOf } from '../fighterMoves.js';
import { layHand, placed } from '../handTo.js';

/**
 * For a long weapon that both hands go to. It is not in either of them: it hangs on the model itself (`parts.pole`, its length along y), a stance says where it is and how it
 * points, and the fists are laid on it wherever that is. So it is never off his hands, nor bent about by what his arms can do.
 *
 * What a stance has for the weapon's arm is where it is, then: rx, ry, rz, in tens of units from between his feet. rb is how it points, 0 level before him and up below that; ra how
 * far round to his right; rr how it is turned about its own length.
 */
const { cos, PI, sin } = Math;
export const UPRIGHT = -PI / 2;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _m = new Matrix4();
const _r = new Quaternion();

/** Turned as his channels have it, and `more` of the way it is pointed. */
export const pointed = (sp, more, out) => out.setFromAxisAngle(Y, sp.ra).multiply(_r.setFromAxisAngle(X, sp.rb + more - UPRIGHT)).multiply(_r.setFromAxisAngle(Y, sp.rr));

/** For one whose units are `U` metres and whose bones are `bones` (as buildMan's). */
export function bothHands(U, bones) {
  const REACH = (bones.arm + bones.grip) * 0.98 * U;
  const shoulder = (m, k, out) => out.setFromMatrixPosition(placeOf(m.model.parts[`arm${k}`], m.model.root, _m));
  /** A place on it, `y` units up from its middle. */
  const upHaft = (m, y, out, pole = m.model.parts.pole) => out.set(0, y * U, 0).applyQuaternion(pole.quaternion).add(pole.position);
  /** How far his chest is from where his stance alone would have it, for he breathes and goes; and what he holds goes with that. */
  const sways = (m, out) => {
    const { fighter: F, parts: p } = m.model;
    const { sp } = m.fighting;
    return placed(m, p.body, out, 0, 12 * U, 0).sub(_b.set(F.at.x + sp.side * F.H, F.at.y - sp.crouch * F.H + (bones.waist + 12 * cos(sp.lean)) * U, F.at.z + sp.fwd * F.H + 12 * U * sin(sp.lean)));
  };
  /** Brings it no further off than he can reach: `list` of [hand, how far up it he has hold, how much]. `soft`: a hand that is on its way there has it on its way too. */
  const nearer = (m, list, soft = false) => {
    const { pole } = m.model.parts;
    for (let i = 0; i < 2; i++) for (const [k, y, w] of list) {
      const over = upHaft(m, y, _a).sub(shoulder(m, k, _b)).length() - REACH;
      const by = soft ? ramp(0.1, 0.9, w) : +(w > 0.5);
      if (over > 0 && by > 0) pole.position.addScaledVector(_a.normalize(), -over * by);
    }
  };
  /** His fist round it, `y` units up from the middle of it, `w` of the way. */
  const grips = (m, k, y, w, out = 0.5, pole = m.model.parts.pole) => {
    if (w < 0.002) return;
    _p.set(0, 1, 0).applyQuaternion(pole.quaternion);
    upHaft(m, y, _a, pole);
    _d.copy(_a).sub(shoulder(m, k, _b));
    _d.addScaledVector(_p, -_d.dot(_p)).normalize();
    _c.crossVectors(_d, _p).multiplyScalar(k === 'R' ? 1 : -1);
    layHand(m, k, _a, _d, _c, w, 0, out);
  };
  return { shoulder, upHaft, sways, nearer, grips };
}
