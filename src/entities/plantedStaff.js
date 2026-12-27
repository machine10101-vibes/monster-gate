import { Quaternion, Matrix4, Vector3 } from 'three';
import { clamp, lerp, smooth, soon } from './beastMoves.js';
import { placeOf } from './fighterMoves.js';

/**
 * A staff that is walked with. It stands on the floor and he goes by it: the foot of it stays where it was set down while his
 * fist goes past over it, then it is lifted and set down again as far ahead, in step with the foot on the other side. It
 * slides through his fist as the fist comes nearer the floor or further from it. While he strikes it is his fist's.
 *
 * `giveStaff(model, spec)` once, `walkStaff(m, dt, how)` a frame, after his pose.
 */
const { abs, cos, max, min, sin, PI } = Math;
const _m = new Matrix4();
const _r = new Matrix4();
const _q = new Quaternion();
const _p = new Quaternion();
const _t = new Quaternion();
const _fist = new Vector3();
const _to = new Vector3();
const _up = new Vector3();

/**
 * `rig`: what the staff itself hangs in, within his hand; `butt`: how far below his fist the foot of it is, as it is carved;
 * `ahead`: how far before his fist it stands when he does; `stay`: for how much of a stride it is on the floor. In metres of the model.
 */
export function giveStaff(model, { rig, butt, ahead = 0, stay = 0.54, lift = 0.11, most = 0.42 }) {
  const { weapon } = model.fighter;
  model.staff = { rig, butt, ahead, stay, lift, most, slip: 0, tips: weapon.tips.map((v) => v.clone()), edge: model.edge?.slice() || null };
}
/** Lets it `by` metres further up through his fist than it is carved. */
export function slipStaff(model, by) {
  const { staff: S, fighter: { weapon } } = model;
  if (abs(by - S.slip) < 1e-5) return;
  S.slip = by;
  S.rig.position.y = by;
  S.tips.forEach((v, i) => { weapon.tips[i].y = v.y + by; });
  if (S.edge) S.edge.forEach((y, i) => { model.edge[i] = y + by; });
}

/** `free`: he has it off the floor for something else; `slip`: how far up through his fist it is then; `lift`: held clear of the floor, metres. */
export function walkStaff(m, dt, { free = false, slip = 0, lift = 0 } = {}) {
  const { staff: S, fighter: F, walk: W, root } = m.model;
  const { weapon } = F;
  const { node } = weapon;
  const B = (m.staffed ||= { k: 1, pace: 0 });
  B.k += ((free ? 0 : 1) - B.k) * soon(dt, free ? 22 : 7);
  B.pace += ((W.going ? 1 : 0) - B.pace) * soon(dt, 6);
  const k = smooth(clamp(B.k, 0, 1));
  placeOf(node.parent, root, _m);
  _fist.copy(weapon.at).applyMatrix4(_m);

  /* It stands under his fist, and stays there while the fist goes a little to and fro over it. */
  const [x, z] = [_fist.x, _fist.z + S.ahead];
  B.at ||= [x, z];
  const off = Math.hypot(x - B.at[0], z - B.at[1]);
  B.gone = W.going || free ? 1 : off > 0.09 ? 1 : off < 0.015 ? 0 : B.gone || 0;
  if (B.gone) [x, z].forEach((v, i) => { B.at[i] += (v - B.at[i]) * (free ? 1 : soon(dt, W.going ? 0.8 : 5)); });

  /* Where the foot of it is: on the floor going back under him as fast as he goes forward, or on its way to the next place. */
  const long = W.rate > 0.01 ? W.speed / W.rate / (m.baseScale || 1) : 0;
  const far = min(long * S.stay * 0.5, _fist.y * S.most);
  const up = 1 - S.stay;
  const at = W.phase % 1;
  const go = at < up ? -cos((at / up) * PI) : 1 - ((at - up) / S.stay) * 2;
  // (His whole body may yet be let down as far as `drop` when his feet are set.)
  _to.set(B.at[0], 0.004 + (W.drop || 0) / (m.baseScale || 1) + lift + B.pace * S.lift * (at < up ? sin((at / up) * PI) : 0) + (B.gone && !W.going ? min(0.05, off * 0.5) : 0), B.at[1] + go * far * B.pace);

  /* It leans from there to his fist. */
  _r.extractRotation(_m);
  _p.setFromRotationMatrix(_r);
  _q.copy(_p).multiply(node.quaternion);
  _up.set(0, 1, 0).applyQuaternion(_q);
  const reach = max(0.05, _fist.distanceTo(_to));
  _to.subVectors(_fist, _to).normalize();
  _t.identity().slerp(new Quaternion().setFromUnitVectors(_up, _to), k);
  node.quaternion.copy(_p.invert()).multiply(_t.multiply(_q));
  node.position.lerp(weapon.at, k);
  slipStaff(m.model, lerp(slip, S.butt - reach, k));
  if (weapon.wrist && F.handR) F.handR.rotation.set(clamp(node.rotation.x - weapon.off, -0.75, 0.75), node.rotation.y * 0.5, clamp(node.rotation.z, -0.5, 0.5), 'XZY');
  return k;
}
