import * as THREE from 'three';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { KING_AT, blackRockForm } from './blackRockForm.js';
import { DWARF_U } from './dwarfForm.js';
import { buildDwarf, hangings } from './dwarfRig.js';
import { clock, lit } from './elfRig.js';
import { holdOn, placeOf, strokePose } from './fighterMoves.js';
import { stance, swing } from './man.js';
import { monsterEvents } from './monsterDice.js';

/**
 * How Black Rock goes about it (his body is src/entities/blackRockForm.js, what each attack does src/entities/blackRockAI.js).
 * He is as heavy as he looks and never in a hurry: the hammer rides on his shoulder, his fist lies on his belt, and he comes
 * on like something that has begun to slide and will not stop. What he strikes he strikes with his back, not his arms. The
 * fire in the seams of him burns low while he stands, draws together before a blow, and from half his strength on does not
 * go down again.
 */
const { sin, cos, max, min, PI } = Math;
const U = DWARF_U;

const CALM = stance({ lean: 0, twist: 0.1, turn: 0.06, crouch: 0.02, rx: -0.4, ry: 0, rz: 0.3, re: -1.5, rb: -2.2, ra: 0.2, lx: 0.4, ly: 0.51, lz: 0.65, le: -1.32, x0: -0.1, z0: 0.08, x1: 0.1, z1: -0.08, hx: 0.02 });
const UP = stance({ lean: 0.14, twist: 0.3, turn: 0.2, crouch: 0.1, lx: 0.11, ly: -0.18, lz: 0.57, le: -1.93, x0: -0.1, z0: 0.24, x1: 0.12, z1: -0.22, hx: -0.04, hy: -0.22 }, CALM);

/** The hammer thrown out along the floor, and caught as it comes home (the Homing Hammer, for src/entities/bossSpecialPoses.js). */
const coil = stance({ lean: 0.34, tip: 0.1, twist: 1.1, turn: 0.5, crouch: 0.16, z0: 0.36, z1: -0.34, hy: -0.8, hx: 0.04, rx: 0.86, ry: -0.38, rz: 1.06, re: -1.53, rb: -3.08, ra: 1.1, rr: 2.82, lx: -0.63, ly: -0.48, lz: 0.59, le: -2.2 }, UP);
const thrown = stance({ lean: 0.56, tip: 0.18, twist: -0.7, turn: -0.34, crouch: 0.18, fwd: 0.08, z0: 0.46, z1: -0.4, hy: 0.4, hx: -0.18, jaw: 0.4, rx: -1.48, ry: 0.27, rz: -0.22, re: -1.41, rb: -0.48, ra: 0.32, rr: -0.8, lx: 0.58, ly: 0.15, lz: 0.85, le: -1.05 }, UP);
const wait = stance({ lean: 0.1, twist: -0.36, turn: -0.16, crouch: 0.12, z0: 0.3, z1: -0.24, hy: 0.2, hx: -0.06, rx: -1.08, ry: -0.31, rz: 0.12, re: -1.11, rb: -1.33, ra: 0.42, rr: -0.37, lx: 0.57, ly: 0.28, lz: 0.81, le: -1.65 }, UP);
const caught = stance({ lean: -0.2, tip: -0.06, twist: 0.7, turn: 0.3, crouch: 0.2, fwd: -0.08, z0: 0.3, z1: -0.4, hy: -0.4, hx: -0.04, rx: -0.62, ry: -0.24, rz: 0.09, re: -1.65, rb: -1.73, ra: 0.36, rr: 0.54, lx: 0.62, ly: -0.15, lz: 1.25, le: -1.63 }, UP);
export const HOMING = () => [[-1.1, null], [-0.5, coil], [-0.12, coil], [0.05, thrown, 'in'], [0.34, thrown], [0.6, wait], [1.28, wait], [1.42, caught, 'out'], [1.6, caught], [2.2, null]];

/** Down on his haunches with his hand in the floor; the block over his head; and gone from his hand. */
const tear = stance({ lean: 0.86, tip: 0.22, twist: 0.34, turn: 0.16, crouch: 0.16, z0: 0.36, z1: -0.3, hx: 0.1, hy: -0.2, rx: -0.63, ry: -0.16, rz: 0.04, re: -2.2, rb: -2.13, ra: 0.32, rr: 0.1, lx: -0.79, ly: 0.74, lz: 0.72, le: -0.33 }, UP);
const high = stance({ lean: -0.22, tip: -0.08, twist: -0.35, turn: -0.16, crouch: 0.03, z0: 0.2, z1: -0.2, hx: -0.3, jaw: 0.35, rx: 0.9, ry: 0.27, rz: 0.04, re: -1.9, rb: -2.24, ra: 0.16, rr: -0.3, lx: -1.85, ly: 1.24, lz: 0.72, le: -0.49 }, UP);
const cast = stance({ lean: 0.46, tip: 0.16, twist: 0.72, turn: 0.36, crouch: 0.2, fwd: 0.08, z0: 0.46, z1: -0.34, hx: -0.16, hy: -0.4, jaw: 0.5, rx: 0.55, ry: 0.13, rz: 0.35, re: -2.1, rb: -2.25, ra: 0.81, rr: 0.11, lx: -1.2, ly: -0.14, lz: 0.6, le: -1.56 }, UP);

/** His fist to his beard, down the length of it; and to the plate over his heart. */
const stroke = (u) => sin(clamp((u - 0.2) / 0.6, 0, 1) * PI * 4);
const knock = (u) => max(0, sin(clamp((u - 0.28) / 0.44, 0, 1) * PI * 6)) ** 2;
const heave = (u) => ramp(0.2, 0.36, u) * (1 - ramp(0.4, 0.5, u));

export const KING_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.3, twist: 0.16, turn: 0.04, crouch: 0.06 },
  habits: [
    // He draws his beard through his fist; strikes his breast twice, so that it rings; heaves the hammer higher and the rock in it wakes; and looks slowly from one end of his hall to the other.
    (C) => ({ ...BEARD, lx: BEARD.lx + 0.16 * stroke(C.into), le: BEARD.le + 0.2 * stroke(C.into), hx: 0.12, hy: -0.12, hz: -0.06 }),
    (C) => ({ ...HEART, le: HEART.le + 0.34 * (1 - knock(C.into)), lean: -0.06, hx: -0.14, twist: 0 }),
    (C) => ({ crouch: 0.02 + 0.07 * heave(C.into), lean: 0.12 * heave(C.into), hz: 0.12, hy: -0.3, hx: -0.04, ry: CALM.ry - 0.05 * heave(C.into), re: CALM.re - 0.1 * heave(C.into) }),
    (C) => ({ hy: 0.7 * sin((C.into - 0.5) * 5), hx: -0.12, twist: 0.1 - 0.16 * sin((C.into - 0.5) * 5) }),
  ],
  blows: {
    // Both fists, from as far behind his crown as they will go to the floor a stride ahead.
    hammerfall: [
      stance({ lean: -0.21, tip: 0.03, twist: 0.35, turn: 0.16, crouch: 0.04, two: 1, z0: 0.26, z1: -0.22, hx: -0.14, hy: -0.3, jaw: 0.3, rx: -2.5, ry: 0.39, rz: -0.38, re: -0.11, rb: -1.67, ra: -0.29, rr: -0.23, ly: -0.33 }, UP),
      stance({ lean: 0.39, tip: 0.15, twist: -0.13, turn: -0.06, crouch: 0.2, fwd: 0.06, two: 1, z0: 0.44, z1: -0.3, hx: -0.2, jaw: 0.6, rx: -1.5, ry: 0.56, rz: -0.28, re: -0.09, rb: 0.61, ra: -0.07, rr: -0.7, ly: 0.44 }, UP), { swing: 0.2, late: 0.02, past: 0.03, hold: 0.4, back: 0.7 },
    ],
    // Out flat behind his right shoulder, and all the way across at the height of a hunter's chest.
    sweep: [
      stance({ lean: -0.16, twist: 0.89, turn: 0.5, crouch: 0.1, two: 1, fwd: -0.04, z0: 0.34, z1: -0.26, hy: -0.85, hx: 0.04, jaw: 0.2, rx: -0.72, ry: 0.09, rz: -0.2, re: -0.79, rb: -1.32, ra: 1.42, rr: 0.51, ly: 0.99, tip: 0.03 }, UP),
      stance({ lean: 0.72, twist: -0.5, turn: -0.4, crouch: 0.2, two: 1, fwd: 0.08, z0: 0.12, z1: 0.3, hy: 0.4, hx: -0.06, jaw: 0.5, rx: -1.14, ry: -0.29, rz: -0.54, re: -0.64, rb: -0.75, ra: -0.05, rr: 0.97, ly: 1.04, tip: -0.06 }, UP), { swing: 0.22, late: 0.04, past: 0.18, hold: 0.32, back: 0.7 },
    ],
    // His head goes down behind the crag on his left shoulder, and the hall is shorter than it was.
    rush: [
      stance({ lean: 0.44, tip: 0.18, twist: 0.6, turn: 0.4, crouch: 0.16, fwd: -0.14, z0: 0.36, z1: -0.46, hy: -0.7, hx: 0, rx: 0.57, ry: 0.53, rz: 0.07, re: -1.92, rb: -3.77, ra: 1.02, rr: 2.24, lx: -0.51, ly: 0.54, lz: 0.99, le: -1.97 }, UP),
      stance({ lean: 0.48, tip: 0.08, twist: 0.7, turn: 0.4, crouch: 0.08, fwd: 0.16, z0: 0.4, z1: -0.4, hy: -0.8, hx: -0.26, jaw: 0.4, rx: 0.6, ry: 0.43, rz: 0.12, re: -1.86, rb: -3.66, ra: 1.01, rr: 2.36, lx: -0.33, ly: 0.32, lz: 0.89, le: -2.2 }, UP), { swing: 0.12, late: 0, past: 0.04, hold: 0.56, back: 0.6 },
    ],
    boulder: [high, cast, { swing: 0.16, late: 0, past: 0.05, hold: 0.34, back: 0.7 }],
    // His knee comes up to his belt and all of him comes down after it.
    quake: [
      stance({ lean: -0.16, tip: -0.06, twist: 0.2, turn: 0.1, side: -0.12, crouch: 0, x0: -0.02, z0: 0, z1: 0.34, x1: 0.1, u1: 0.42, hx: -0.16, hy: -0.1, jaw: 0.3, rx: -0.75, ry: 0.77, rz: 0, re: -1.68, rb: -1.68, ra: -0.37, rr: 0.67, lx: -0.26, ly: -0.9, lz: 0.42, le: -2.11 }, UP),
      stance({ lean: 0.42, tip: 0.16, twist: -0.1, turn: -0.06, crouch: 0.3, fwd: 0.04, x0: -0.14, z0: -0.2, z1: 0.36, x1: 0.14, u1: 0, hx: -0.06, jaw: 0.6, rx: 0.16, ry: 0.93, rz: 0.78, re: -2.02, rb: -1.75, ra: 1.25, rr: 0.32, lx: -0.14, ly: -0.07, lz: 0.52, le: -1.22 }, UP), { swing: 0.16, late: 0.02, past: 0.04, hold: 0.42, back: 0.7 },
    ],
    // The hammer turned over, spike down, and driven into the floor to the block.
    fissures: [
      stance({ lean: -0.04, tip: -0.08, twist: 0.04, turn: 0, crouch: 0, two: 1, x0: -0.1, z0: 0.12, x1: 0.1, z1: -0.12, hx: -0.3, hy: 0, jaw: 0.4, rx: -2, ry: 0.28, rz: -0.72, re: -0.29, rb: 1.38, ra: 0.48, rr: -0.25, ly: 0.54 }, UP),
      stance({ lean: 0.35, tip: 0.16, twist: 0.17, turn: 0, crouch: 0.16, two: 1, x0: -0.14, z0: 0.3, x1: 0.14, z1: -0.2, hx: -0.14, hy: 0, jaw: 0.7, rx: -1.91, ry: 0.11, rz: -0.76, re: -0.12, rb: 1.6, ra: 0.12, rr: -1.04, ly: -0.83 }, UP), { swing: 0.2, late: 0, past: 0.02, hold: 0.76, back: 0.7 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.36, turn: 0.14, crouch: 0.12, z0: 0.2, z1: -0.36, hx: 0.22, hy: 0.2, jaw: 0.4, rx: 0.35, ry: 0.04, rz: 0.35, re: -1.59, rb: -0.96, ra: 0.24, rr: 0.46, lx: -0.33, ly: -0.71, lz: 0.27, le: -1.44 }, UP),
  beat: { breaths: 1.1, every: 4.6, slouch: 0.04 },
  fall: { way: 1, knees: 1, down: 1.9, settle: kneel, pose: (over) => ({ armR: [lerp(-1.0, -2.5, over), 0.1 * (1 - over), lerp(-0.42, 0.55, over)], er: lerp(-0.5, -0.3, over) }), drop: { from: 0.74, to: [1.5, 0.78], turn: -1.9, over: PI / 2, long: 0.72 } },
  each, fallen,
};
const BEARD = { lx: -0.8, ly: 0.92, lz: -0.05, le: -0.95 };
const HEART = { lx: -0.21, ly: 0.81, lz: 0.76, le: -1.53 };

/** The hammer out before him at arm's length, and hung from his fist beside him: its way from his shoulder to over the floor, clear of his crown. */
const turned = stance({ lean: 0.04, twist: 0.3, turn: 0.1, crouch: 0.06, x0: -0.1, z0: 0.12, x1: 0.1, z1: -0.12, hx: -0.12, rx: -1.3, ry: 0.31, rz: -0.26, re: -0.86, rb: -0.16, ra: -0.21, rr: -0.75, lx: -0.39, ly: 0.57, lz: 0.47, le: -1.64 }, UP);
const dipped = stance({ lean: 0, twist: 0.26, turn: 0.06, crouch: 0.04, x0: -0.1, z0: 0.12, x1: 0.1, z1: -0.12, hx: -0.2, rx: -1.06, ry: -1.4, rz: 0.86, re: -0.58, rb: 1.08, ra: -0.69, rr: -0.84, lx: -0.88, ly: 0.87, lz: 0.56, le: -1.43 }, UP);
/** When, after the blow, he pulls the spike out of the floor. */
const PULLS = 0.62;

/** When, through the boulder's windup, the block is out of the floor, over his head, and gone from his hand. */
export const TORN = 0.34;
const UPHELD = 0.6;
const THROWN = 0.72;
const keys = [[0, null], [0.2, tear], [TORN, tear], [UPHELD, high], [0.68, high], [0.84, cast, true], [1, cast]];
/** What a stroke with only a top and an end to it cannot say: the three parts of the throw, and how he runs. For `track` of poseMan. */
export function kingTrack(stand, s, wind, blow) {
  if (blow === 'boulder' && s < 0) {
    const k = clamp(1 + s / wind, 0, 1);
    const i = max(1, keys.findIndex(([at]) => at >= k));
    const [a, from] = keys[i - 1], [b, to, fast] = keys[i];
    const u = clamp((k - a) / (b - a), 0, 1);
    return mix(from || stand, to || stand, fast ? u * u : smooth(u));
  }
  if (blow === 'fissures') {
    const [over, end] = KING_KIND.blows.fissures;
    if (s < -0.4 * wind) return along([stand, turned, dipped, over], (s + wind) / (0.6 * wind));
    if (s > PULLS && s < PULLS + 0.9) return along([end, dipped, turned, stand], (s - PULLS) / 0.9);
  }
  if (blow === 'rush' && s > -0.06 && s < 0.56) {
    const T = strokePose(stand, KING_KIND.blows.rush, s, wind);
    const on = ramp(-0.06, 0.02, s) * (1 - ramp(0.46, 0.56, s));
    // At that speed no foot of his is on the floor long enough to be left there: his legs go as they go.
    const a = STRIDES * s;
    for (const [q, way] of [[0, 1], [1, -1]]) {
      T[`z${q}`] = lerp(T[`z${q}`], 0.02 + 0.42 * way * cos(a), on);
      T[`u${q}`] = 0.26 * max(0, -way * sin(a)) * on;
    }
    return T;
  }
  return null;
}
/** How fast his legs go round as he charges, in radians a second. */
const STRIDES = 21;
/** From stance to stance, evenly, at rest only at the ends of it. */
const along = (list, u) => {
  const at = smooth(clamp(u, 0, 1)) * (list.length - 1);
  const i = min(list.length - 2, Math.floor(at));
  return mix(list[i], list[i + 1], at - i);
};
const mix = (a, b, k) => { const o = {}; for (const q in a) o[q] = lerp(a[q], b[q], k); return o; };

const bodyOf = (m) => (m.king ||= { hot: 0.75, rage: 0, at: new THREE.Vector3() });
const raging = (m) => m.enraged || m.hp < m.maxHp / 2;
const habitOf = (m, n) => (m.fighting?.one === KING_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
const FIRE = [0xffc46a, 0xff7a22, 0xc8420e];
const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();

function each(m, dt, C, s, wind, blow) {
  const { parts: p, fighter: F } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const calm = /^(idle|wander|stand)$/.test(m.state || 'idle');
  const gathered = s == null ? 0 : s < 0 ? ramp(-wind, -0.05, s) : 1 - ramp(0.1, 0.7, s);
  B.rage += ((raging(m) ? 1 : 0) - B.rage) * soon(dt, 1.4);
  const to = (calm ? 0.72 : 0.86) + 0.34 * B.rage + 0.8 * gathered + 0.5 * habitOf(m, 2) * heave(C.into - 0.06);
  B.hot += (to - B.hot) * soon(dt, gathered ? 12 : 4);
  // It draws like a forge: in, and out, and faster when he is hurt.
  lit(m.model, B.hot * (1 + (0.06 + 0.1 * B.rage) * sin(t * lerp(1.7, 5.2, B.rage))));

  F.weapon.sunk = s != null && blow === 'fissures' ? 0.3 * ramp(-0.08, 0.02, s) * (1 - ramp(0.8, 1.1, s)) : 0;
  const [fb, lr] = hangings(m, dt, C);
  const lean = p.hip.rotation.x + p.body.rotation.x;
  const rush = s != null && blow === 'rush' ? ramp(-0.05, 0.1, s) * (1 - ramp(0.5, 0.8, s)) : 0;
  for (const L of m.model.walk.legs) L.held = rush;
  const round = s != null && blow === 'sweep' ? ramp(-0.12, 0.08, s) * (1 - ramp(0.2, 0.6, s)) : 0;
  swing(m, 'cape', p.cape, dt, { x: min(0.9 - lean, 0.03 - lean * 0.85 + max(0, fb) * 0.7 + 0.6 * rush + 0.3 * round), z: lr * 0.4 - 0.3 * round, stiff: 30, damp: 6 });
  block(m, s, wind, blow);
  work(m, C, s, wind, blow);
}

/** The block he throws: out of the floor under his left hand, over his head on the palm of it, and down the hall to where the mark lies. */
function block(m, s, wind, blow) {
  const { parts: p, root } = m.model;
  const b = p.boulder;
  const k = s != null && s < 0 && blow === 'boulder' ? clamp(1 + s / wind, 0, 1) : 1;
  b.visible = k > 0.16 && k < 1;
  if (!b.visible) return;
  const B = bodyOf(m);
  const size = 1.7 * lerp(0.5, 1, ramp(0.16, TORN, k));
  const r = KING_AT.block * U * size;
  if (k < THROWN) {
    // His hand is on top of it until it is off the floor, and under it when it is over him.
    _v.set(0, -2.4 * U, 0).applyMatrix4(placeOf(p.handL, root, _m));
    const over = ramp(TORN, UPHELD - 0.04, k);
    B.at.set(_v.x - 0.35 * r * sin(over * PI), max(lerp(-0.9 * r, 0.8 * r, ramp(0.16, TORN, k)) * (1 - over), _v.y + r * lerp(-0.8, 0.8, over)), _v.z + r * lerp(0.35, 0, over));
    b.position.copy(B.at);
  } else {
    const u = (k - THROWN) / (1 - THROWN);
    const out = m.throwTo ?? 6.5;
    b.position.set(lerp(B.at.x, 0, u), lerp(B.at.y, 0.3, u) + sin(u * PI) * 0.9, lerp(B.at.z, out, u));
  }
  b.scale.setScalar(size);
  const roll = k < TORN ? 0 : k < THROWN ? 0.7 * ramp(TORN, UPHELD, k) : 0.7 + (k - THROWN) * 22;
  b.rotation.set(roll, 0.6 * roll, 0.2);
}

/** Sparks off him: from his breast as he strikes it, and out of the hammer as it gathers. */
function work(m, C, s, wind, blow) {
  const { parts: p } = m.model;
  const g = m.game;
  if (!g?.fx?.emit) return;
  const big = m.baseScale || 1;
  if (s == null) {
    for (const { R } of monsterEvents(m, 'breast', 34, habitOf(m, 1) > 0.5 && knock(C.into) > 0.8)) {
      p.handL.getWorldPosition(_v);
      g.fx.emit(_v.x + (R() - 0.5) * 0.2, _v.y + (R() - 0.5) * 0.2, _v.z, (R() - 0.5) * 2, R() * 1.6, sin(m.vyaw || 0) + (R() - 0.5) * 2, FIRE[(R() * 3) | 0], 0.03 * big, 0.4, -5);
    }
    return;
  }
  if (blow === 'boulder' || blow === 'rush') return;
  for (const { R } of monsterEvents(m, 'rock', s < 0 ? 16 : 40, s < 0 ? s > -wind * 0.7 : s < 0.2)) {
    p.hand.localToWorld(_v.set((R() - 0.5) * 9 * U, (KING_AT.head[1] + (R() - 0.5) * 9) * U, (R() - 0.5) * 16 * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.8, 0.5 + R(), (R() - 0.5) * 0.8, FIRE[(R() * 3) | 0], (0.03 + R() * 0.03) * big, 0.5, 1.4);
  }
}

const KNEEL = [new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0, -0.12)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.14, 0, 0.12)), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.72, 0, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.05, 0, 0))];
/** What of him can touch the ground: [joint, x, y, z, radius]. */
const touching = (p, legs) => [
  ...legs.flatMap((L) => [[L.knee, 0, 0.4, 2.2, 4.4], [L.knee, 0, -5, 1.4, 3.6], [L.foot, 0, 0.6 - L.sole / U, L.toe / U, 0.6]]),
  [p.hip, 0, -1, 7.5, 2.8], ...[-5, 5].flatMap((x) => [[p.skirts, x, -6, 7, 3], [p.body, x, 8, 5.5, 3.5]]), [p.beard, 0, -12, 5.5, 2.8], [p.beard, 0, -3, 5.5, 3], [p.head, 0, 1, 7, 3], [p.head, 0, 12, 5, 3],
].map(([o, ...at]) => [o, ...at.map((v) => v * U)]);
const HIGH = 9;
/** Both his knees on the floor and his boots behind him, his weight on whatever is lowest of him; then, over on his belly, his legs lie down from it to the ground. */
function kneel(m, dt, u, over) {
  const { root, walk: W, parts: p } = m.model;
  const k = ramp(0.06, 0.62, u);
  const down = k * (1 - ramp(0.3, 0.85, over));
  W.legs.forEach((L, i) => {
    L.hip.quaternion.slerp(KNEEL[i], down);
    L.knee.quaternion.slerp(KNEEL[2], down);
    L.foot.quaternion.slerp(KNEEL[3], down);
    if (over > 0.3) L.hip.rotation.x += (LIES[i] - L.hip.rotation.x) * soon(dt, 24 * over);
  });
  const B = bodyOf(m);
  B.balls ||= touching(p, W.legs);
  root.position.y -= (HIGH - under(m.obj, B.balls, HIGH)) * k;
}
const LIES = [-0.42, -0.34];

/** He stands the hammer on its head and goes down on his knees behind it; the seams of him go dark one breath at a time; then the haft slides out of his hands and he falls like a wall. */
function fallen(m, dt, u, { over, side = 1 }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const k = soon(dt, 8);
  B.hot = max(0.06, 1.1 * (1 - ramp(0.2, 1.8, u)) * (1 + 0.3 * sin(u * 14)));
  lit(m.model, B.hot);
  p.boulder.visible = false;
  // The haft stands higher than his shoulders now: he has hold of it lower down than he ever swings it.
  m.model.fighter.weapon.span = [0.12, 0.6];
  m.model.fighter.weapon.grip = 0.2;
  if (u < KING_KIND.fall.drop.from) holdOn(m, { down: ramp(0.04, 0.5, u), two: ramp(0.16, 0.46, u) * (1 - ramp(0.62, 0.74, u)) });
  for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, lerp(0.4, 0.2, over));
  p.beard.rotation.x += (0.1 * over - 0.3 * ramp(0.1, 0.6, u) * (1 - over) - p.beard.rotation.x) * k;
  p.beard.rotation.z += (0.12 * over * side - p.beard.rotation.z) * k;
  p.cape.rotation.x += (0.1 * (1 - over) - 0.06 * over - p.cape.rotation.x) * k;
  p.cape.rotation.z += (0 - p.cape.rotation.z) * k;
}

const LOOK = {
  kind: KING_KIND, at: KING_AT, held: 'hammer', skirts: 'skirts', skirtTop: -1, edge: [KING_AT.head[1] - 5, KING_AT.head[1] + 5], weapon: { grip: -0.34, palm: 0.02, out: 0.8, span: [-0.56, -0.16] }, hem: { stiff: 80, damp: 8, wide: 0.2 },
  cloths: { cape: { top: -2, wide: 0.5, stiff: 28, damp: 6, behind: true } },
  gait: { stride: 0.92, lift: 0.12, swing: 0.5 },
  extra(p, hang) {
    p.bust = p.head.children.find((o) => o.isMesh);
    p.cape = hang(p.body, KING_AT.cape, 'cape');
    p.boulder = hang(p.hip.parent, [0, 22, 0], 'boulder');
    p.boulder.visible = false;
  },
};

export function buildBlackRock() {
  const model = buildDwarf(blackRockForm(), LOOK);
  // The fire in the rock is its own colour, not what the light makes of it.
  model.fire.toneMapped = false;
  // Every one of his attacks is a stand he takes: his feet go where it has them.
  model.walk.busy = /wind|hammerfall|sweep|rush|boulder|quake|fissures|hominghammer|recover|stagger/;
  return model;
}
