import * as THREE from 'three';

/**
 * A chain that hangs from a monster and swings as it goes: a lantern on its links, the end of a chain it has broken. Its
 * joints are hung one from the next, each `link` metres of the model straight below the last; where they are is worked
 * out in the world, so it lags behind a turn, streams at a run, swings past and settles, and lies on the ground when it
 * reaches it.
 */
const DOWN = new THREE.Vector3(0, -1, 0);
const FALL = 20;
const STEP = 1 / 90;
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _a = new THREE.Vector3();
const _c = new THREE.Vector3();

/** `turns`: how often a step is gone over until every link is as long as it is. One whose end is let down fast on to the floor wants more of them, or it is short there and its end goes in. */
export const looseChain = (joints, link, { drag = 2.4, thick = 0.03, turns = 6 } = {}) => ({ joints, link, drag, thick, turns, at: null, was: null, from: new THREE.Vector3() });

/**
 * This frame's swing. `size` is how much bigger than its model the monster is drawn, `floor` how high the ground is, and
 * `pull` [x, y, z] what drags at its far end, in metres a second a second (a chain thrown by the neck it hangs from), and
 * `body` [joint, x, y, z, radius] the ball of its breast, in that joint's own metres, which it lies against and not in.
 */
export function swingChain(rope, dt, { size = 1, floor = -1e9, pull = null, body = null } = {}) {
  const { joints, thick } = rope;
  const n = joints.length;
  const len = rope.link * size;
  joints[0].parent.updateWorldMatrix(true, false);
  const round = body ? body[4] * size + thick : 0;
  if (body) {
    body[0].updateWorldMatrix(true, false);
    _c.set(body[1], body[2], body[3]).applyMatrix4(body[0].matrixWorld);
  }
  _a.copy(joints[0].position).applyMatrix4(joints[0].parent.matrixWorld);
  // One just come into sight, or set down somewhere else, has it hanging straight.
  if (!rope.at || rope.from.distanceToSquared(_a) > 4) {
    rope.at = Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(_a.x, Math.max(floor + thick, _a.y - i * len), _a.z));
    rope.was = rope.at.map((p) => p.clone());
    rope.from.copy(_a);
  }
  const { at, was, from } = rope;
  const steps = Math.max(1, Math.min(9, Math.round(dt / STEP)));
  const h = Math.min(dt, 0.1) / steps;
  const keep = Math.exp(-rope.drag * h);
  for (let s = 1; s <= steps; s++) {
    at[0].lerpVectors(from, _a, s / steps);
    for (let i = 1; i <= n; i++) {
      const [p, w] = [at[i], was[i]];
      const u = i / n;
      _v.subVectors(p, w).multiplyScalar(keep);
      w.copy(p);
      p.add(_v);
      p.y -= FALL * h * h;
      if (pull) p.set(p.x + pull[0] * u * h * h, p.y + pull[1] * u * h * h, p.z + pull[2] * u * h * h);
    }
    for (let k = 0; k < rope.turns; k++) for (let i = 1; i <= n; i++) {
      const [p, q] = [at[i - 1], at[i]];
      _v.subVectors(q, p);
      const off = _v.length() || 1e-6;
      _v.multiplyScalar((off - len) / off);
      if (i === 1) q.sub(_v);
      else {
        p.addScaledVector(_v, 0.5);
        q.addScaledVector(_v, -0.5);
      }
      if (body) {
        const deep = _v.subVectors(q, _c).length();
        if (deep < round) q.copy(_c).addScaledVector(_v, round / (deep || 1e-6));
      }
      if (q.y < floor + thick) {
        q.y = floor + thick;
        // It drags on what it lies on.
        was[i].lerp(q, 0.2);
      }
    }
  }
  from.copy(_a);
  for (let i = 0; i < n; i++) {
    const j = joints[i];
    j.parent.getWorldQuaternion(_q).invert();
    _v.subVectors(at[i + 1], at[i]).applyQuaternion(_q).normalize();
    j.quaternion.setFromUnitVectors(DOWN, _v);
    j.updateWorldMatrix(false, false);
  }
}
