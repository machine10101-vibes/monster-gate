import { Vector3 } from 'three';
import { ramp, soon } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { monsterDice } from './monsterDice.js';

/**
 * How a man who is nothing but bones (src/entities/boneForm.js on the rig of src/entities/man.js) dies: what held him up
 * lets go of him, he sinks at the knees while his arms drop, and comes down a piece at a time (src/entities/boneFall.js).
 */
const { sin, cos, abs, max } = Math;

/** `pieces(piece, r)`: the list for the fall, each `piece(joint, at, v, spin, lie, more)`, its hips last and his chest before them; `r`: dice. */
export function comeApart(m, dt, u, pieces, onHit) {
  const p = m.model.parts;
  const D = (m.comes ||= (() => {
    const R = monsterDice(m, 'apart');
    return {
      y: p.hip.position.y, x: p.body.rotation.x, long: -p.kneeL.position.y - p.footL.position.y, legs: [[p.legL, p.kneeL, p.footL], [p.legR, p.kneeR, p.footR]].map((o) => ({ o, x: o.map((j) => j.rotation.x) })),
      list: pieces((o, at, v, spin, lie, more) => ({ o, at, v, spin, lie, ...more }), () => R() - 0.5),
    };
  })());
  // Up to then he sinks, arms dropping, and looks at what is happening to him.
  const k = ramp(0, 0.55, u);
  if (u < 0.56) {
    const f = soon(dt, 12);
    const sink = 0.34 * k * k;
    if (!m.boneFall?.all.at(-1).free) p.hip.position.y = D.y - sink;
    // What still holds of his legs folds under him, so that he sinks onto his feet and not into the ground.
    D.legs.forEach(({ o: [leg, knee, foot], x }) => {
      const bend = Math.acos(max(-1, cos(x[1] / 2) - sink / D.long));
      const more = bend - abs(x[1] / 2);
      if (leg.parent === p.hip) leg.rotation.x = x[0] - more;
      if (knee.parent === leg) knee.rotation.x = x[1] + 2 * more;
      if (foot.parent === knee) foot.rotation.x = x[2] - more;
    });
    if (!m.boneFall?.all.at(-2).free) p.body.rotation.x += (D.x + 0.1 + 0.35 * k - p.body.rotation.x) * f;
    p.head.rotation.x += (0.5 - p.head.rotation.x) * f;
    p.jaw.rotation.x += (0.5 - p.jaw.rotation.x) * f;
    p.head.rotation.z = sin(u * 60) * 0.06;
    if (u < 0.3) p.armL.rotation.x += (-0.9 - p.armL.rotation.x) * f;
  }
  return fallApart(m, u, D.list, onHit);
}

const _v = new Vector3();
/** Cloth with nothing left in it: `o`, lying on its front or its back, sinks to `s` of its height, and `more` metres. */
export function settleFlat(o, s, k, more = 0) {
  if (!(k > 0)) return;
  o.updateWorldMatrix(true, false);
  const up = _v.set(0, 0, 1).transformDirection(o.matrixWorld).y > 0 ? 1 : -1;
  for (const c of o.children) {
    if (!c.isMesh) continue;
    if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
    const { min: a, max: b } = c.geometry.boundingBox;
    c.scale.z = 1 - (1 - s) * k;
    c.position.z = (up > 0 ? a.z : b.z) * (1 - c.scale.z) - up * more * k;
  }
}
