import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, smooth } from '../beastMoves.js';
import { placed } from '../handTo.js';
import { armTo, closeOn, faced, turnedAs, wayTo } from './bladeArms.js';

/**
 * A bow taller than whoever has it, held in the hand on +x by one on the man's rig. The bow comes first: where it is, which way it looks and how far it is
 * drawn is worked out before anything else, and the arm goes to it; its limbs bend, its string stays as long as it is, and once it is let go it hums.
 *
 * `bow`: { tip: [y, z] where the string is tied, rest: how high an arrow goes by the grip, long: how long a limb is, back, down: how far its end comes in at a
 * whole draw }, in units, string to -z; `ends`: the points of a limb that must stay off the floor; `cheek`: where by the ear the string comes to, on the head.
 * `stood`: how it is held at ease: { at: where the fist is, or that by what is left of the floor under it (`foot`), yaw, cant }; `heard`: { at, yaw } the same,
 * for one with something to do with it there; `level`: how it is carried on the way: { at: the fist, from the shoulder; up, front: how it is turned }.
 *
 * What it is asked for, `now`: the way the arrow looks (`yaw` to the left, `pitch` up), `cant` how far over the top of it leans, to the right; where the arm holds it
 * (`ay`, `ap` the same for the arm, `reach` how far out); or as far before the ear as a whole draw is, `anchor` of the way; `near`: how much of `heard` there is in
 * how it stands. `B` is where the one that has it keeps `up` (0 at ease, 1 meant), `hums` (seconds since it was let go) and `nock` (how far behind the grip the string is).
 */
const { abs, exp, max, min, PI, sin, sqrt } = Math;
const TOP = new Vector3(0, 1, 0);
const _c = new Vector3();
const _s = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _d = new Vector3();
const _q = new Quaternion();
const _r = new Quaternion();
const _t = new Quaternion();
const _P = new Vector3();
const _Q = new Quaternion();

export function longbow({ unit: U, bones, bow, ends, cheek, stood, heard = stood, level }) {
  const limb = [bones.arm * U, bones.grip * U];
  const arm = (bones.arm + bones.grip) * U * 0.985;
  const units = (v, x, y, z) => v.set(x * U, y * U, z * U);
  /** As it is drawn `k` of the way: where the end of a limb is, and how far behind the grip the string is where the nock is. The string itself is never longer or shorter. */
  const tipAt = (k) => [bow.tip[0] - bow.down * k, bow.tip[1] - bow.back * k];
  const nockAt = (k) => { const [y, z] = tipAt(max(0, k)); return z - sqrt(max(0, bow.tip[0] ** 2 - y * y)); };
  const footed = (y, floor) => (y ?? bow.long + 0.35 + floor);

  /** Puts it where it belongs, and the arm to it. `way` is the way the arrow looks; and `up` the way of the bow, from its foot to its top. */
  const way = _d;
  const up = new Vector3();
  function holds(m, C, now, B) {
    const { parts: p, walk: W } = m.model;
    const floor = (W?.drop || 0) / (m.baseScale || 1) / U;
    /* As it is aimed. */
    wayTo(way, now.yaw, now.pitch);
    faced(_Q, way, TOP);
    _Q.premultiply(_r.setFromAxisAngle(way, -now.cant));
    const S = placed(m, p.body, _c, p.armR.position.x, p.armR.position.y, p.armR.position.z);
    _P.copy(S).addScaledVector(wayTo(_v, now.ay, now.ap), arm * now.reach);
    if (now.anchor > 0.002) {
      placed(m, p.head, _w, cheek[0] * U, cheek[1] * U, cheek[2] * U);
      _w.addScaledVector(way, -nockAt(0.96) * U).addScaledVector(up.set(0, 1, 0).applyQuaternion(_Q), -bow.rest * U);
      _w.sub(S);
      const far = _w.length();
      _w.multiplyScalar(min(1, arm / far)).add(S);
      _P.lerp(_w, now.anchor);
    }
    /* As it is carried, or held at ease. */
    const low = 1 - smooth(B.up);
    if (low > 0.002) {
      const goes = smooth(clamp(C.pace * 1.7 + abs(m.yawRate || 0) * 0.2, 0, 1));
      const near = now.near || 0;
      faced(_t, wayTo(_v, lerp(stood.yaw, heard.yaw, near), 0), TOP);
      _t.premultiply(_r.setFromAxisAngle(_v, stood.cant));
      units(_w, lerp(stood.at[0], heard.at[0], near), lerp(footed(stood.at[1], floor), footed(heard.at[1], floor), near) + 1.6 * sin(near * PI), lerp(stood.at[2], heard.at[2], near));
      if (goes > 0.002) {
        _s.copy(S).add(units(_v, ...level.at));
        _s.z += 0.09 * sin(C.a) * C.pace;
        _w.lerp(_s, goes);
        _w.y += 0.05 * sin(goes * PI);
        faced(_q, _v.set(...level.front), _s.set(...level.up));
        _t.slerp(_q, goes);
      }
      _P.lerp(_w, low);
      _Q.slerp(_t, low);
    }
    /* And never into the floor: it is laid over until it clears it. */
    for (let i = 0; i < 40; i++) {
      let least = 99;
      for (const s of [-1, 1]) for (const [y, z] of ends) least = min(least, _v.set(0, y * s, z).applyQuaternion(_Q).y);
      const over = _P.y / U + least - floor - 0.25;
      if (over > 0) break;
      if (i > 34) { _P.y -= (over - 0.01) * U; break; }
      _x.set(1, 0, 0).applyQuaternion(_Q);
      _y.set(0, 1, 0).applyQuaternion(_Q);
      // Round the way it looks, whichever way is the shorter to lying level.
      _Q.premultiply(_r.setFromAxisAngle(_z.set(0, 0, 1).applyQuaternion(_Q), (_x.y * _y.y > 0 ? -1 : 1) * 0.05));
    }
    /* The arm. */
    up.set(0, 1, 0).applyQuaternion(_Q);
    armTo(m, 'R', limb, _P, _v.set(0.85, -0.7, -0.35), 1);
    closeOn(m, 'R', up, 1);
    turnedAs(m, p.elbowR, _q);
    p.hand.position.copy(m.model.fighter.weapon.at);
    p.hand.quaternion.copy(_q.invert().multiply(_Q));
  }

  /** Bends it, and strings it: `k` of the way drawn. What it hums with goes on after that. */
  function strung(m, k, B) {
    const { parts: p } = m.model;
    const f = B.hums;
    const hum = f != null && f >= 0 && f < 1.2 ? exp(-f * 5.5) * sin(f * 74) : 0;
    const bent = k - 0.06 * hum;
    for (const o of p.limbs) o.morphTargetInfluences[0] = bent;
    const [ty, tz] = tipAt(bent);
    B.nock = nockAt(k) + 1.5 * hum;
    p.strings.forEach((o, i) => {
      const s = i ? -1 : 1;
      units(o.position, 0, ty * s, tz);
      units(_v, 0, bow.rest, B.nock).sub(o.position);
      const long = _v.length();
      o.quaternion.setFromUnitVectors(_w.set(0, -1, 0), _v.divideScalar(long));
      o.scale.set(1, long / U, 1);
    });
    return bent;
  }
  return { holds, strung, nockAt, way, up, limb };
}

/** For a bend of its limbs (`bendy`, src/entities/adrift.js): how far a point of one, `y` from the grip, goes as it is drawn right back. */
export const limbBend = (bow) => (x, y, z, out) => { out[0] = 0; const t = min(1.1, abs(y) / bow.tip[0]); out[1] = -Math.sign(y) * bow.down * t ** 2.6; out[2] = -bow.back * max(0, (t - 0.14) / 0.86) ** 2; };
/** How many there are on the string `s` seconds from the landing, and how many in the hand: `[from when, on it, in it]`. */
export const shaftsAt = (list, s) => { let at = list[0]; for (const row of list) if (s >= row[0]) at = row; return at; };
export const place = (meshes, i, at) => { for (const o of meshes) { o.setMatrixAt(i, at); o.instanceMatrix.needsUpdate = true; } };
