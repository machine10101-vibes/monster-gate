import { clamp, lerp, smooth, under } from './beastMoves.js';
import { buildMan, drift, stance, swing } from './man.js';
import { KNIGHT_BONES, KNIGHT_U } from './plateForm.js';

/**
 * What the knights in plate have in common, over the kit's man (src/entities/man.js): the caps on their shoulders and the
 * plates over their thighs have joints of their own, they are heavy on their feet, and they die on one knee.
 */
const { sin, max, min } = Math;
const U = KNIGHT_U;
export { stance };

/**
 * `look`: as buildMan's, and `at`: where the pieces that are the knight's own hang; `edge`: from where to where along what
 * he holds it strikes, up from his fist, in the form's units.
 */
export function buildKnight(form, { at, edge, extra, ...look }) {
  const model = buildMan(form, {
    unit: U, bones: KNIGHT_BONES, fists: true, skirts: 'skirts', skirtTop: -2.5, weapon: { grip: 0 }, hem: { stiff: 52, damp: 6 }, ...look,
    extra(p, hang) {
      for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
        const mine = ([x, y, z]) => [x * s, y, z];
        p[`cap${k}`] = hang(p.body, mine(at.pauldron), `pauldron${k}`);
        if (at.tasset) p[`tas${k}`] = hang(p.hip, mine(at.tasset), `tasset${k}`);
      }
      extra?.(p, hang);
    },
  });
  model.walk.tread = tread;
  model.edge = edge.map((v) => v * U);
  model.parts.strikers = [{ node: model.parts.hand, kind: 'blade' }];
  return model;
}

/** Each foot as it comes down, like a dropped anvil. */
function tread(m, L) {
  const g = m.game;
  if (!g?.fx?.dust || m.model.walk.speed < 1) return;
  g.fx.dust(L.x, L.y, L.z, 2, 0.9, 0x7a706a);
  const P = g.player?.pos;
  if (P && Math.hypot(P.x - m.x, P.z - m.z) < 10) g.shake?.(0.03);
}

/** The plates that hang on him this frame, after his arms and legs are posed. Returns what the air and his steps do to what hangs. */
export function plates(m, dt, C) {
  const p = m.model.parts;
  const [fb, lr] = drift(m, C, m.t);
  // The caps of his shoulders go half way with his arms, and jump on their straps with each step.
  const jolt = C.pace * max(0, sin(C.a * 2)) ** 3 * 0.05 + clamp((m.fighting?.sag.v || 0) * 0.02, -0.08, 0.08);
  for (const [cap, arm, k] of [[p.capL, p.armL, 1], [p.capR, p.armR, -1]]) {
    cap.quaternion.identity().slerp(arm.quaternion, 0.42);
    cap.rotateZ(k * jolt);
  }
  // The plates over his thighs are pushed up by them, and fall back.
  for (const [key, plate, leg] of [['tasL', p.tasL, p.legL], ['tasR', p.tasR, p.legR]]) if (plate) swing(m, key, plate, dt, { x: min(0.1, leg.rotation.x * 0.9) - 0.03 + max(0, fb) * 0.2, z: leg.rotation.z * 0.6 + lr * 0.2, stiff: 260, damp: 17 });
  return [fb, lr];
}

const LEGS = { hip: [0.1, 0, 0], legL: [-1.52, 0, -0.1], kneeL: [1.45, 0, 0], footL: [0, 0, 0], legR: [0.04, 0, 0.1], kneeR: [1.62, 0, 0], footR: [1.05, 0, 0] };
const ARMS = ['hip', 'body', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'hand', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR'];
/** What of him can touch the ground: [joint, x, y, z, radius]. */
const balls = (p) => [
  ...[p.kneeL, p.kneeR].map((g) => [g, 0, 0.6 * U, 0.6 * U, 3.7 * U]),
  ...[p.footL, p.footR].flatMap((g) => [[g, 0, -2.3 * U, -1.6 * U, 0.5 * U], [g, 0, -2 * U, 5.4 * U, 0.6 * U]]),
];

/**
 * Struck down, he goes to one knee over half a second from however he stood: `to` is how each of his joints is turned by
 * then, but for his legs. What has already come off him is left alone.
 */
export function kneeling(m, u, to) {
  const p = m.model.parts;
  const T = m.model.fighter.H;
  const D = (m.kneels ||= { y: p.hip.position.y, z: p.hip.position.z, from: ARMS.map((k) => p[k].quaternion.clone()), balls: balls(p) });
  const k = smooth(clamp(u / 0.5, 0, 1));
  ARMS.forEach((name, i) => {
    const o = p[name];
    const r = to[name] || LEGS[name];
    if (o.parent === m.obj || !r) return;
    o.rotation.set(...r);
    o.quaternion.slerpQuaternions(D.from[i], o.quaternion.clone(), k);
  });
  // His weight goes down until something of him is on the ground.
  p.hip.position.z = lerp(D.z, D.z - T * 0.12, k);
  p.hip.position.y = D.y * lerp(1, 0.42, k);
  p.hip.position.y += under(m.obj, D.balls);
  // The cloth heaps up under him.
  p.skirts.scale.y = 1 - 0.4 * k;
  return k;
}
