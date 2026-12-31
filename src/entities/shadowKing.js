import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { stirDrape } from './drape.js';
import { buildKnight, plates, stance } from './knightRig.js';
import { swing } from './man.js';
import { KNIGHT_U as U } from './plateForm.js';
import { CLOAK_AT, EDGE, KING_AT, KING_BONES, POINT, RELIC_AT, shadowKingForm, SUN_AT } from './shadowKingForm.js';

/**
 * How the Shadow King goes about it (his body is src/entities/shadowKingForm.js, the way any man moves src/entities/man.js, and what
 * each attack does src/entities/throneLordAI.js). There is nobody in the armour, and it is never quite still: the dark goes round and round
 * where his waist should be, the wings on his shoulders open and shut, and he looks at you the way a crow does, in jerks, his head on one
 * side. He fights with Duskreaver at the length of his arm; his other hand is open, and what he does with it the dark does.
 */
const { sin, abs, floor, max, min, PI } = Math;

const CALM = stance({ lean: -0.04, twist: 0.12, turn: 0.05, crouch: 0, rx: -0.01, ry: 0.02, rz: 0.27, re: -0.8, rb: -0.5, ra: 0, rr: 0.25, lx: -0.12, ly: 0.3, lz: 0.42, le: -1.35, two: 0, x0: -0.05, z0: 0.08, x1: 0.06, z1: -0.08, hx: 0.05 });
/** The sword by his cheek, its point at them, and his open hand stretched out toward them over it. */
const UP = stance({ lean: 0.16, twist: 0.5, turn: 0.28, crouch: 0.1, rx: -0.39, ry: -0.56, rz: 1.12, re: -1.91, rb: -0.45, ra: -0.24, rr: 1.18, lx: -1.5, ly: 0.1, lz: 0.2, le: -0.4, two: 0, x0: -0.06, z0: 0.28, x1: 0.08, z1: -0.26, hx: 0.06 }, CALM);

/** His hand held up before his mask; and gone down to the old king's crown. */
const BEHOLD = stance({ lean: -0.02, twist: 0.02, lx: -1.0, ly: 0.75, lz: 0.05, le: -1.75, hx: 0.24, hy: -0.12 }, CALM);
const RELIC = stance({ lean: 0.06, twist: -0.1, lx: 0.12, ly: 0.2, lz: 0.34, le: -0.62, hx: 0.42, hy: -0.62, hz: 0.1 }, CALM);

/** His hand down to the floor, open; up, and all of the dark with it; and up again. */
const REACH = stance({ lean: 0.62, tip: 0.2, twist: 0.34, turn: 0.16, crouch: 0.36, fwd: 0.04, rx: 0.3, ry: 0.9, rz: 0.62, re: -1.32, rb: -0.77, ra: 1.4, rr: 1.33, lx: -0.6, ly: 0, lz: 0.16, le: -0.12, z0: 0.5, z1: -0.44, hx: -0.1 }, UP);
const RISEN = stance({ lean: -0.2, tip: -0.06, twist: -0.12, turn: -0.04, crouch: 0, rx: 0.7, ry: 0.58, rz: 0.63, re: -1.47, rb: -2.55, ra: 1.33, rr: 0.67, lx: -2.45, ly: 0, lz: 0.42, le: -0.4, z0: 0.14, z1: -0.18, hx: -0.34 }, UP);
/** The Blade Storm, for src/entities/bossSpecialPoses.js. */
export const BLADE_STORM = () => [[-1.1, null], [-0.5, REACH], [-0.12, REACH], [0.03, RISEN, 'out'], [0.24, RISEN], [0.44, REACH], [0.58, RISEN, 'out'], [1.05, RISEN], [1.6, null]];

const between = (a, b, k) => Object.fromEntries(Object.keys(b).map((n) => [n, lerp(a[n] ?? 0, b[n], k)]));
const there = (u) => smooth(clamp(1.9 * sin(u * PI), 0, 1));
/** From -1 to 1 by jerks, three stops to a side. */
const jerk = (u) => { const v = sin(u * PI * 2) * 2.6; const n = floor(v); return clamp((n + smooth(clamp((v - n - 0.55) / 0.3, 0, 1))) / 2, -1, 1); };

export const KING_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.28, crouch: 0.08, twist: 0.42, lx: -0.5, ly: 0, lz: 0.62, le: -0.7 },
  habits: [
    // He looks at them with his head on one side, and then on the other; he turns his hand over and looks into it; he lets it rest on
    // the crown at his belt; and he shakes out his wings.
    (C) => { const k = jerk(C.into); return { hz: 0.42 * k, hy: 0.3 * k, hx: 0.06 + 0.08 * abs(k), lean: 0.02, twist: 0.12 - 0.1 * k }; },
    (C) => between(CALM, BEHOLD, there(C.into)),
    (C) => between(CALM, RELIC, there(C.into)),
    (C) => { const k = there(C.into); return { lean: 0.03 + 0.05 * k, hx: 0.05 + 0.2 * k * sin(C.into * 22) * (1 - C.into), twist: 0.12 + 0.05 * k * sin(C.into * 38), crouch: 0.03 * k }; },
  ],
  blows: {
    // From behind him, level, right through and round to the other side.
    reaping: [
      stance({ lean: 0.12, twist: 1.05, turn: 0.5, crouch: 0.16, rx: -0.16, ry: -0.15, rz: 0.03, re: -1.66, rb: -0.85, ra: 1.4, rr: 0.8, two: 1, z0: 0.34, z1: -0.28, hx: 0, hy: -0.4 }, UP),
      stance({ lean: 0.26, twist: -0.85, turn: -0.42, crouch: 0.22, fwd: 0.06, rx: -0.13, ry: 0.38, rz: -0.75, re: -1.56, rb: 0.36, ra: -0.72, rr: 0.65, two: 1, z0: -0.08, z1: 0.4, hx: 0, hy: 0.35 }, UP), { swing: 0.2, late: 0.1, past: 0.13, hold: 0.24, back: 0.6 },
    ],
    // Up over his head in both hands, and down, all the length of him behind it.
    execution: [
      stance({ lean: -0.24, tip: -0.08, twist: 0.12, turn: 0.05, crouch: 0, rx: -1.99, ry: -0.55, rz: -0.57, re: -0.32, rb: -2, ra: 0.56, rr: -0.26, two: 1, z0: 0.2, z1: -0.2, hx: -0.12 }, UP),
      stance({ lean: 0.62, tip: 0.18, twist: 0.2, turn: 0.1, crouch: 0.3, fwd: 0.14, rx: -1.36, ry: -0.2, rz: -0.66, re: -0.12, rb: -0.08, ra: -0.07, rr: -0.37, two: 1, x0: -0.08, z0: 0.62, x1: 0.08, z1: -0.5, hx: -0.12 }, UP), { swing: 0.2, late: 0.03, past: 0.05, hold: 0.4, back: 0.7 },
    ],
    // Down on his fingertips with the sword drawn back; and he is where its point is.
    shadowstep: [
      stance({ lean: 0.56, tip: 0.16, twist: 0.66, turn: 0.3, crouch: 0.34, fwd: -0.42, rx: 0.8, ry: 0.12, rz: 0.39, re: -2.03, rb: -0.27, ra: -0.52, rr: 0.36, lx: -0.7, ly: 0, lz: 0.1, le: -0.12, z0: 0.44, z1: -0.5, hx: -0.24, hy: -0.4 }, UP),
      stance({ lean: 0.5, tip: 0.16, twist: -0.5, turn: -0.24, crouch: 0.26, fwd: -0.36, rx: -1.10, ry: 0.2, rz: -0.66, re: -2.1, rb: -0.37, ra: 0.30, rr: -0.98, lx: 0.85, ly: 0, lz: 0.7, le: -0.2, z0: -0.56, z1: 0.62, hx: -0.16, hy: 0.3 }, UP), { swing: 0.13, late: 0, past: 0.04, hold: 0.5, back: 0.55 },
    ],
    // His hand goes down to the floor, open; then up, closed, and what lies under the floor comes up with it.
    grasp: [
      stance({ lean: 0.4, tip: 0.1, twist: 0.4, turn: 0.2, crouch: 0.2, rx: 0.39, ry: 0.76, rz: 0.27, re: -1.84, rb: -1.38, ra: 1.38, rr: 0.75, lx: -0.72, ly: 0, lz: 0.2, le: -0.12, z0: 0.36, z1: -0.3, hx: 0 }, UP),
      stance({ lean: -0.18, tip: -0.05, twist: -0.2, turn: -0.08, crouch: 0, rx: 0.76, ry: 0.63, rz: 0.56, re: -1.4, rb: 0, ra: 1.4, rr: 0.06, lx: -2.3, ly: 0, lz: 0.3, le: -0.55, z0: 0.14, z1: -0.2, hx: -0.24 }, UP), { swing: 0.2, late: 0.02, past: 0.06, hold: 0.4, back: 0.7 },
    ],
    // Point down over the floor in both fists; and in, a third of its length.
    dread: [
      stance({ lean: -0.14, tip: -0.04, twist: 0.04, turn: 0, crouch: -0.005, rx: -1.5, ry: -0.36, rz: -0.5, re: -0.89, rb: 1.3, ra: -0.36, rr: -0.98, two: 1, z0: 0.12, z1: -0.12, hx: 0.1 }, UP),
      stance({ lean: 0.3, tip: 0.1, twist: 0.04, turn: 0, crouch: 0.26, fwd: -0.02, rx: -1.08, ry: -0.46, rz: -0.56, re: -1.19, rb: 1.46, ra: -0.27, rr: 2.12, two: 1, x0: -0.14, z0: 0.28, x1: 0.14, z1: -0.22, hx: 0.2 }, UP), { swing: 0.16, late: 0, past: 0.02, hold: 0.6, back: 0.7 },
    ],
    // Shut up in himself like a fist; and flung open.
    eclipse: [
      stance({ lean: 0.56, tip: 0.18, twist: 0.1, turn: 0.04, crouch: 0.26, rx: -0.62, ry: -0.71, rz: -0.16, re: -1.93, rb: -1.24, ra: -0.15, rr: -2.17, lx: -0.95, ly: 0.9, lz: -0.1, le: -1.7, z0: 0.22, z1: -0.2, hx: 0.5 }, UP),
      stance({ lean: -0.3, tip: -0.1, twist: 0, turn: 0, crouch: -0.01, rx: -0.91, ry: 0.61, rz: 1.2, re: -1.69, rb: -1.14, ra: 0.58, rr: -0.17, lx: -0.5, ly: 0, lz: 1.42, le: -0.3, x0: -0.12, z0: 0.1, x1: 0.12, z1: -0.12, hx: -0.5 }, UP), { swing: 0.18, late: 0, past: 0.05, hold: 0.5, back: 0.8 },
    ],
    // The sword up to the roof in both hands; and slantwise down into the floor before him.
    nightfall: [
      stance({ lean: -0.26, tip: -0.08, twist: 0.04, turn: 0, crouch: -0.01, rx: -2.65, ry: -1.04, rz: -0.81, re: -0.38, rb: -1.55, ra: 0.14, rr: -0.68, two: 1, z0: 0.16, z1: -0.16, hx: -0.46 }, UP),
      stance({ lean: 0.5, tip: 0.16, twist: 0.1, turn: 0.05, crouch: 0.36, fwd: 0.06, rx: -1.16, ry: -0.14, rz: -0.84, re: -0.94, rb: 0.91, ra: 0.01, rr: 0.02, two: 1, x0: -0.12, z0: 0.54, x1: 0.12, z1: -0.44, hx: 0.02 }, UP), { swing: 0.22, late: 0.02, past: 0.03, hold: 0.6, back: 0.8 },
    ],
  },
  stagger: stance({ lean: -0.24, twist: -0.3, turn: -0.1, crouch: 0.12, rx: 0.8, ry: 0.9, rz: 0.13, re: -1.72, rb: -0.26, ra: 0.26, rr: 0, lx: -0.7, ly: 0, lz: 0.9, le: -0.9, z0: 0.18, z1: -0.36, hx: 0.26, hz: -0.2 }, CALM),
  beat: { breaths: 0.7, every: 3.4 },
  each(m, dt, C, s, wind, blow) {
    const p = m.model.parts;
    const [fb, lr] = plates(m, dt, C);
    const up = s == null ? 0 : s < 0 ? ramp(-(wind || 0.55), -0.05, s) : 1 - ramp(0, 0.5, s);
    wings(m, dt, C, s, up);
    // The dark in him turns, and faster as he gathers it.
    p.waist.rotation.y = (p.waist.rotation.y + dt * (0.8 + 2.4 * C.pace + 7 * up)) % (PI * 2);
    p.waist.rotation.x = (p.hip.rotation.x * -0.5) + p.body.rotation.x * 0.45;
    // The sun behind his head stays as it is, however he tilts it, and swells before a blow.
    p.sun.rotation.z = -p.head.rotation.z * 0.9 - (p.body.rotation.z + p.hip.rotation.z) * 0.6;
    p.sun.scale.setScalar(1 + 0.13 * up + (blow === 'eclipse' ? 0.2 * up : 0));
    const lean = p.hip.rotation.x + p.body.rotation.x;
    swing(m, 'cloak', p.cloak, dt, { x: clamp(-lean * 0.9 + max(0, fb) * 0.9 + 0.02, -0.9, 0.9), z: clamp(lr * 0.9 - (p.hip.rotation.z + p.body.rotation.z) * 0.9, -0.4, 0.4), stiff: 30, damp: 5 });
    gather(m);
    swing(m, 'relic', p.relic, dt, { x: min(-0.02, p.legL.rotation.x * 0.8) - p.hip.rotation.x - max(0, fb) * 0.2, z: -0.05 + lr * 1.4, stiff: 70, damp: 3.6 });
    hand(m, dt, C, s, blow);
    shine(m, dt, up);
  },
  /**
   * The light in him flares, gutters and goes out, and there is nothing then to hold the armour up: it comes down where it stood, the
   * sword first and then the sun, the mask, the wings, the arms, and what is left of him between his own two boots; and the
   * last thing to stop moving is the crown of the king before him.
   */
  die(m, dt, u, side, onHit) {
    const p = m.model.parts;
    const F = m.model.fighter;
    const OUT = 0.62;
    const D = (m.stands ||= { from: JOINTS.map((k) => p[k].quaternion.clone()), sword: p.hand.quaternion.clone(), fire: m.fire ?? 0.9 });
    light(m, u < 0.34 ? lerp(D.fire, 1.9, ramp(0, 0.3, u)) : 1.9 * (1 - ramp(0.36, OUT, u)) * (sin(u * 61) * sin(u * 37) > -0.2 ? 1 : 0.25));
    const k = ramp(0, 0.34, u);
    const sag = ramp(0.4, OUT + 0.2, u);
    const T = {
      hip: [0, 0, 0], body: [-0.1 * k + 0.24 * sag, 0, side * 0.05 * sag], head: [-0.24 * k + 0.7 * sag, 0, side * 0.2 * sag],
      armL: [-0.1, 0, -0.42 * k], elbowL: [-0.5 + 0.42 * sag, 0, 0], armR: [-0.1, 0, 0.42 * k], elbowR: [-0.5 + 0.42 * sag, 0, 0], legL: [0.02, 0, -0.06], kneeL: [0.04, 0, 0], footL: [0, 0, 0], legR: [0.02, 0, 0.06], kneeR: [0.04, 0, 0], footR: [0, 0, 0],
    };
    JOINTS.forEach((name, i) => {
      const o = p[name];
      if (m.boneFall?.all.some((q) => q.free && q.o === o)) return;
      o.rotation.set(...T[name]);
      o.quaternion.slerpQuaternions(D.from[i], o.quaternion.clone(), k);
    });
    // The sword sinks till its point is by the floor.
    if (p.hand.parent !== m.obj) {
      p.hand.parent.updateWorldMatrix(true, false);
      p.hand.quaternion.slerpQuaternions(D.sword, p.hand.parent.getWorldQuaternion(new Quaternion()).invert().multiply(m.obj.getWorldQuaternion(new Quaternion())).multiply(LOWERED), k);
    }
    m.model.root.rotation.set(0, 0, 0);
    if (p.hip.parent !== m.obj) p.hip.position.lerp(F.at, soon(dt, 10));
    // The dark goes out of the middle of him.
    p.waist.scale.setScalar(max(0.001, 1 - ramp(0.3, OUT, u)));
    m.lets ||= [
      { o: p.hand, at: OUT, v: [0.6, 0, 0.5], spin: [1.1, 0.2, -1.4], lie: 'side', bounce: 0.2, tone: 70 },
      { o: p.sun, at: OUT + 0.06, v: [side * 0.4, 0.5, -1.3], spin: [-1.6, 0, side * 0.6], lie: 'flat', bounce: 0.26, tone: 150 },
      { o: p.head, at: OUT + 0.12, v: [side * 0.5, 0.5, 1], spin: [2, side * 0.6, side * 0.8], lie: 'side', bounce: 0.3, tone: 180 },
      { o: p.capL, at: OUT + 0.16, v: [-1, 0.3, 0.1], spin: [0.4, 0, 1.6], lie: 'top', bounce: 0.24 }, { o: p.capR, at: OUT + 0.2, v: [1, 0.3, -0.1], spin: [-0.4, 0, -1.6], lie: 'top', bounce: 0.24 },
      { o: p.armL, at: OUT + 0.2, v: [-0.5, 0, 0.3], spin: [0.8, 0, 0.9], lie: 'long', bounce: 0.2 }, { o: p.armR, at: OUT + 0.24, v: [0.5, 0, 0.2], spin: [0.6, 0, -0.9], lie: 'long', bounce: 0.2 },
      { o: p.cloak, at: OUT + 0.24, v: [0, 0.9, -0.7], spin: [0.5, 0, 0], lie: 'flat', bounce: 0.05, big: true, tone: 40 },
      { o: p.body, at: OUT + 0.22, v: [0, 0, 0.3], spin: [0.9, 0, side * 0.4], lie: 'flat', bounce: 0.16, soft: [p.cloak], tone: 60 },
      { o: p.legL, at: OUT + 0.44, v: [-0.5, 0, 0.2], spin: [0.9, 0, 0.8], lie: 'long', bounce: 0.14 }, { o: p.legR, at: OUT + 0.5, v: [0.5, 0, -0.2], spin: [-0.8, 0, -0.9], lie: 'long', bounce: 0.14 },
      { o: p.hip, at: OUT + 0.4, v: [0, 0, -0.2], spin: [-1.4, 0, side * -0.4], lie: 'flat', bounce: 0.12, soft: [p.skirts, p.relic] },
      { o: p.skirts, at: OUT + 0.46, v: [0, 0.2, -0.3], spin: [0.8, 0, 0], lie: 'flat', bounce: 0.04, big: true, tone: 40 },
      // And the old king's crown rolls out from under it all.
      { o: p.relic, at: OUT + 0.4, v: [side * -0.7, 0.9, 1.9], spin: [3, 0, side * 1.4], lie: 'roll', bounce: 0.36, r: 0.2, tone: 520 },
    ];
    fallApart(m, u, m.lets, onHit);
    // What cloth is still up stirs; what is down lies flat.
    const down = (o) => o.parent === m.obj;
    p.skirts.scale.z += ((down(p.skirts) ? 0.3 : 1) - p.skirts.scale.z) * soon(dt, 7);
    p.cloak.scale.z += ((down(p.cloak) ? 0.4 : 1) - p.cloak.scale.z) * soon(dt, 7);
    for (const d of F.drapes) if (!down(d.mesh.parent)) stirDrape(d, dt, { limbs: m.model.walk.legs, fwd: 0, open: 0 });
  },
};
/** The blade before him, sloping down. */
const LOWERED = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), PI / 2 + 0.4);
const JOINTS = ['hip', 'body', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR'];

/** His cloak heaps up on the floor when he goes down low, and does not go through it. */
const _p = new Vector3();
const _q = new Quaternion();
function gather(m) {
  const { cloak } = m.model.parts;
  const long = -cloak.children[0].geometry.boundingBox.min.y;
  cloak.updateWorldMatrix(true, false);
  const high = m.obj.worldToLocal(cloak.getWorldPosition(_p)).y;
  const falls = _p.set(0, 1, 0).applyQuaternion(cloak.getWorldQuaternion(_q)).y * long;
  cloak.scale.y = clamp((high - 0.05) / max(0.1, falls), 0.3, 1);
}

/** Which of his habits he is at, or would be. */
const doing = (C) => floor(C.what * 0.999 * (KING_KIND.habits.length + 1));

/** The wings on his shoulders: folded as he stands, half open as he comes on, up as a blow gathers and beaten down with it. */
function wings(m, dt, C, s, up) {
  const p = m.model.parts;
  const W = (m.wings ||= { x: 0, v: 0 });
  const calm = 1 - (m.man?.up ?? 0);
  const shaken = s == null && doing(C) === 3 ? (m.fighting?.habit ?? 0) * (0.3 + 0.2 * abs(sin(C.into * 30))) : 0;
  const to = -0.1 * calm + 0.06 * C.run + 0.02 * C.breath + shaken + (s == null ? 0 : s < 0 ? 0.34 * up : -0.22 * up);
  const k = spring(W, to, 170, 13, dt);
  for (const [cap, arm, i] of [[p.capL, p.armL, -1], [p.capR, p.armR, 1]]) {
    cap.quaternion.identity().slerp(arm.quaternion, 0.2);
    cap.rotateZ(i * k);
    cap.rotateY(i * -0.5 * k);
  }
}

/** How his empty hand is turned: [how far back at the wrist, over which way]. */
const HANDS = { calm: [-0.2, 0.4], up: [-0.7, 1.2], palm: [-0.35, -1.4], down: [-1.0, 1.35], shut: [0.5, -1.4], wide: [-0.4, -0.5] };
function hand(m, dt, C, s, blow) {
  const p = m.model.parts;
  const H = (m.palm ||= [...HANDS.calm]);
  const calm = (m.man?.up ?? 0) < 0.5;
  let to = calm ? (doing(C) === 1 && (m.fighting?.habit ?? 0) > 0.3 ? HANDS.palm : HANDS.calm) : HANDS.up;
  if (s != null && blow === 'grasp') to = s < -0.1 ? HANDS.down : HANDS.shut;
  if (s != null && blow === 'eclipse') to = s < -0.05 ? HANDS.shut : HANDS.wide;
  if (s != null && blow === 'shadowstep') to = s < -0.05 ? HANDS.down : HANDS.wide;
  if (m.special) to = p.armL.rotation.x > -1.6 ? HANDS.down : HANDS.palm;
  for (const i of [0, 1]) H[i] += (to[i] - H[i]) * soon(dt, s == null && !m.special ? 6 : 18);
  const free = 1 - smooth(clamp(m.fighting?.sp?.two ?? 0, 0, 1));
  p.handL.rotation.set(H[0] * free, H[1] * free, 0);
}

/** The light in him, `up` how far a blow has gathered: it breathes, and it blazes. */
function shine(m, dt, up) {
  const t = m.t + (m.phase || 0);
  const to = lerp(0.84, 0.96, m.man?.up ?? 0) + 0.6 * up + (m.special ? 0.4 : 0) + (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 0.2 : 0);
  m.fire = (m.fire ?? to) + (to - (m.fire ?? to)) * soon(dt, up ? 14 : 4);
  light(m, m.fire * (1 + 0.1 * sin(t * 2.2) + 0.03 * sin(t * 7.3)));
}
export function light(m, k) {
  const a = clamp(k, 0, 1.9);
  m.model.fire.color.setRGB(a, a ** 1.2, a ** 0.75);
}

/** A point on his blade, `k` of the way from its root to its point, in the world. */
export const onBlade = (m, k, out) => m.model.parts.hand.localToWorld(out.set(0, lerp(EDGE, POINT, k) * U, 0));

export function buildShadowKing() {
  const model = buildKnight(shadowKingForm(), {
    kind: KING_KIND, burns: true, bones: KING_BONES, held: 'sword', at: KING_AT, edge: [EDGE, POINT], weapon: { grip: -0.27, span: [-0.4, 0.1], out: 0.4 },
    hem: { stiff: 44, damp: 5.4, long: { room: -0.03 } }, cloths: { cloak: { top: -2, wide: 0.5, stiff: 26, damp: 4.6, behind: true } }, gait: { stride: 1.08, soft: 0.03 },
    extra(p, hang) {
      p.waist = hang(p.hip, [0, 1, 0], 'waist');
      p.sun = hang(p.head, SUN_AT, 'sun');
      p.cloak = hang(p.body, CLOAK_AT, 'cloak');
      p.relic = hang(p.hip, RELIC_AT, 'relic');
    },
  });
  light({ model }, 0.9);
  return model;
}
