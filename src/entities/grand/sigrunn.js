import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { cornersOf, hangCloth, poseFighter } from '../fighterMoves.js';
import { layHand, placed } from '../handTo.js';
import { buildMan, poseMan, stance, swing } from '../man.js';
import { monsterEvents } from '../monsterDice.js';
import { mix } from '../tornBlock.js';
import { UPRIGHT, bothHands, pointed } from './bothHands.js';
import { along } from './fighterBody.js';
import { letFall } from './letFall.js';
import { CLOAK, PLAIT, SIGRUNN_AT, SIGRUNN_BONES, SIGRUNN_U, SPEAR, sigrunnForm } from './sigrunnForm.js';

/**
 * How Sigrunn Palefrost goes about it (her body is src/entities/grand/sigrunnForm.js; what her attacks do to the hall is
 * src/entities/grand/bosses/sigrunn.js).
 *
 * She fights as she was taught, from behind the raven: the spear goes out along the side of it to its last hand's breadth, the shield goes out after
 * it, and she turns once on her heel with the spear at the end of her arm and there is nobody left standing in that. She throws it straight up, gets under the shield, and
 * what comes down is not only hers. Left alone she beats it on the rim, three times, for whoever is coming; goes down on a knee for the one who is not; looks along the spear to see that it is still
 * straight; and draws her plait through her hand.
 *
 * Struck down, she stands the spear before her and goes on her knee to it. The shield slides off her arm. The ice comes up round her, and she lets it.
 *
 * (Where her spear is stands in what are her right arm's channels: src/entities/grand/bothHands.js. y is up from the middle of its grip.)
 */
const { cos, max, min, PI, sin } = Math;
const U = SIGRUNN_U;
const TAU = PI * 2;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how she stands ------------------------------------------------------------ */

/** The spear on its foot beside her, the shield hanging by the other. */
const CALM = stance({ lean: 0, twist: 0.04, turn: 0.02, crouch: 0.006, rx: 1.12, ry: 2.4, rz: 0.62, rb: UPRIGHT, ra: 0, rr: 0, lx: -0.12, ly: 0.1, lz: 0.42, le: -0.42, sy: -0.5, sp: 0, sr: 0, two: 0, x0: -0.02, z0: 0.03, x1: 0.03, z1: -0.04, hx: 0.02 });
/** Behind it, and the point of the spear past the side of it. */
const UP = stance({ lean: 0.14, twist: 0.42, turn: 0.26, crouch: 0.1, rx: 1.36, ry: 3.45, rz: 0.1, rb: -0.24, ra: -0.02, rr: 0, lx: -0.92, ly: 0.16, lz: 0.3, le: -0.8, sy: 0.04, sp: 0.02, z0: 0.26, x0: -0.05, z1: -0.24, x1: 0.08, hx: 0.04 }, CALM);
const STRUCK = stance({ lean: -0.2, twist: 0.34, turn: 0.16, roll: 0.05, crouch: 0.1, fwd: -0.06, rx: 1.4, ry: 3.2, rz: 0.2, rb: -0.9, ra: 0.5, lx: -0.5, ly: 0.2, lz: 0.9, le: -0.8, sy: -0.5, sp: -0.35, z0: 0.16, z1: -0.34, hx: -0.28, hy: 0.24, hz: 0.14 }, UP);

/** All the way back; and all the way out. */
const DRAWN = stance({ lean: 0.1, twist: 0.86, turn: 0.42, crouch: 0.2, fwd: -0.1, rx: 1.1, ry: 4.05, rz: -1.35, rb: 0.01, ra: -0.09, lx: -1.15, ly: 0.2, lz: 0.05, le: -0.6, sy: 0.1, z0: 0.36, z1: -0.36, hx: 0.02 }, UP);
const THRUST = stance({ lean: 0.44, tip: 0.12, twist: -0.62, turn: -0.26, crouch: 0.24, fwd: 0.16, rx: 0.36, ry: 3.95, rz: 3.55, rb: 0.03, ra: -0.02, lx: 0.2, ly: 0.2, lz: 0.75, le: -0.8, sy: -1.1, x0: 0.02, z0: -0.4, x1: 0.02, z1: 0.56, hx: -0.08 }, UP);
const RECALLS = stance({ lean: 0.26, twist: -0.1, turn: 0, crouch: 0.18, fwd: 0.08, rx: 0.8, ry: 3.7, rz: 1.6, rb: -0.06, ra: -0.06 }, THRUST);
/** The shield at her hip, and flat in the face of whoever it is. */
const CLOSES = stance({ lean: 0.2, twist: -0.86, turn: -0.42, crouch: 0.24, fwd: -0.1, rx: 1.1, ry: 3.3, rz: 1.1, rb: -0.5, ra: 0.4, lx: 0.25, ly: 0.5, lz: 0.5, le: -1.9, sy: -0.62, sp: 0.12, z0: -0.32, z1: 0.32, hx: 0.12 }, UP);
const BASHES = stance({ lean: 0.4, tip: 0.12, twist: 0.86, turn: 0.4, crouch: 0.2, fwd: 0.18, rx: 1.45, ry: 3.2, rz: -0.9, rb: -0.3, ra: 0.2, lx: -1.5, ly: 0.3, lz: 0.02, le: -0.06, sy: 0.06, sp: -0.16, z0: 0.56, z1: -0.42, hx: -0.06 }, UP);
/** Low, and wound up; and round. */
const WOUND = stance({ lean: 0.24, twist: 1.0, turn: 0.5, crouch: 0.32, fwd: -0.04, rx: 1.5, ry: 3.1, rz: -0.9, rb: -0.05, ra: 1.5, lx: -0.9, ly: 0.7, lz: 0.1, le: -1.1, sy: 0.3, x0: -0.08, z0: 0.3, x1: 0.1, z1: -0.28, hx: 0.06, hy: -0.4 }, UP);
const SPINS = stance({ lean: 0.2, twist: 0.1, turn: 0.06, crouch: 0.16, fwd: 0, rx: 1.5, ry: 3.35, rz: 1.9, rb: 0.05, ra: 0.62, lx: 0.3, ly: 0.3, lz: 1.1, le: -0.6, sy: -1.35, x0: -0.04, z0: 0.12, x1: 0.06, z1: -0.1, hx: 0.04, hy: 0.2 }, UP);
const LOWERS = stance({ lean: 0.26, twist: -0.5, turn: -0.2, crouch: 0.26, rx: 0.2, ry: 3.1, rz: 2, rb: 0.05, ra: -0.7, lx: 0.2, ly: 0.3, lz: 0.9, le: -0.8, sy: -1.2, z0: 0.24, z1: -0.24, hx: 0.05 }, UP);
/** Down with it, and up; and then she gets under the shield. */
const DIPS = stance({ lean: 0.24, twist: 0.4, turn: 0.2, crouch: 0.26, rx: 1.2, ry: 2.9, rz: 0.9, rb: UPRIGHT, ra: 0, lx: -0.3, ly: 0.3, lz: 0.6, le: -0.9, sy: -0.6, x0: -0.05, z0: 0.24, x1: 0.08, z1: -0.22, hx: -0.4 }, UP);
const THROWS = stance({ lean: -0.16, twist: -0.1, turn: 0, crouch: 0, fwd: 0, rx: 0.9, ry: 6.2, rz: 0.8, rb: UPRIGHT, ra: 0, lx: 0.2, ly: 0.3, lz: 0.7, le: -0.7, sy: -0.8, z0: 0.16, z1: -0.16, hx: -0.62 }, UP);
const SHELTERS = stance({ lean: 0.2, twist: 0.3, turn: 0.1, crouch: 0.4, fwd: -0.02, rx: 0.9, ry: 6.2, rz: 0.8, rb: UPRIGHT, ra: 0, lx: -2.15, ly: 0.3, lz: 0.2, le: -0.95, sy: 0, sp: -1.12, x0: -0.05, z0: 0.36, x1: 0.06, z1: -0.4, hx: 0.16 }, UP);
const CATCHES = stance({ lean: -0.06, twist: -0.1, turn: 0, crouch: 0.03, rx: 0.95, ry: 5.8, rz: 0.9, rb: UPRIGHT, ra: 0, lx: -0.3, ly: 0.3, lz: 0.6, le: -0.9, sy: -0.4, z0: 0.18, z1: -0.18, hx: -0.4 }, UP);
/** All of her behind it, and the spear over the top; and she goes; and heaves it up under whoever is there. */
const BRACED = stance({ lean: 0.42, tip: 0.06, twist: 0.4, turn: 0.2, crouch: 0.36, fwd: -0.1, rx: 1.02, ry: 4.55, rz: -0.3, rb: 0.1, ra: -0.1, lx: -1.05, ly: 0.62, lz: 0.06, le: -0.85, sy: 0.02, sp: 0.08, z0: 0.36, z1: -0.42, hx: -0.16 }, UP);
const RUSHES = stance({ lean: 0.56, tip: 0.2, twist: 0.3, turn: 0.1, crouch: 0.16, fwd: 0.04, rx: 1.02, ry: 4.6, rz: 0.2, rb: 0.08, ra: -0.12, lx: -1.7, ly: 0.5, lz: 0.02, le: -0.6, sy: 0.02, sp: 0, z0: 0, z1: 0, hx: -0.3 }, UP);
const HEAVES = stance({ lean: 0.1, twist: 0.6, turn: 0.26, crouch: 0.08, fwd: 0.12, rx: 1.4, ry: 3.6, rz: -0.6, rb: -0.3, ra: 0.1, lx: -2.0, ly: 0.3, lz: 0.05, le: -0.3, sy: 0.06, sp: -0.6, z0: 0.5, z1: -0.4, hx: -0.2 }, UP);

/**
 * And what is not hers alone. `hold`: how far up the spear her hand is. `free`: how far that has let go of it, for a place of its own at fx, fy, fz (tens of units). `toss`: how far over that it is, in metres; `lit`: how bright it is, and the
 * raven's eye. `spin`: how far round she has gone.
 */
const REST = { hold: 8, free: 0, fx: 0.7, fy: 4, fz: 1, toss: 0, lit: 0, spin: 0 };
/** Where her hand has it when she has it out before her. */
const READY = { ...REST, hold: -5 };
const LET = { hold: 0, free: 1, fx: 0.8, fy: 6.1, fz: 0.9 };
export const MOVES = {
  longthrust: {
    wind: 1.05,
    rows: [[-1.05, null], [-0.5, DRAWN], [-0.1, DRAWN], [0, THRUST, 'in'], [0.3, THRUST], [0.62, RECALLS], [1.05, null]],
    more: [[-1.05, null], [-0.5, { hold: -3, lit: 0.6 }], [-0.1, { hold: -3, lit: 1 }], [0, { hold: -20, lit: 1 }, 'in'], [0.3, { hold: -20, lit: 0.6 }], [0.62, { hold: -9 }], [1.05, null]],
  },
  shieldbash: {
    wind: 1,
    rows: [[-1, null], [-0.46, CLOSES], [-0.12, CLOSES], [0, BASHES, 'in'], [0.32, BASHES], [0.9, null]],
    more: [[-1, null], [-0.3, { lit: 0.4 }], [0, { lit: 1 }], [0.6, null]],
  },
  palesweep: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.6, WOUND], [-0.2, WOUND], [-0.06, SPINS, 'in'], [0.42, SPINS], [0.58, LOWERS, 'out'], [0.72, LOWERS], [1.15, null]],
    more: [[-1.15, null], [-0.6, { hold: -12, spin: 0.2, lit: 0.5 }], [-0.2, { hold: -16, spin: 0.35, lit: 1 }], [0, { hold: -19, spin: -1.1, lit: 1 }, 'in'], [0.15, { hold: -19, spin: -3.5, lit: 1 }, 'lin'], [0.3, { hold: -19, spin: -5.4, lit: 1 }, 'lin'], [0.46, { hold: -18, spin: -TAU, lit: 0.8 }, 'out'], [0.72, { hold: -12, spin: -TAU }], [1.15, { spin: -TAU }]],
  },
  spearfall: {
    wind: 1.4,
    rows: [[-1.4, null], [-1.02, DIPS], [-0.94, DIPS], [-0.8, THROWS, 'in'], [-0.62, THROWS], [-0.3, SHELTERS], [0.26, SHELTERS], [0.5, CATCHES], [0.72, CATCHES], [1.15, null]],
    more: [[-1.4, null], [-1.02, { hold: 0, lit: 0.6 }], [-0.82, { hold: 0, lit: 1 }, 'in'], [-0.8, { ...LET, toss: 0.4, lit: 1 }], [-0.4, { ...LET, toss: 12, fy: 5.6, lit: 1 }, 'lin'], [-0.3, { ...LET, toss: 12, fy: 3.6, fz: 1.6, lit: 1 }], [0.3, { ...LET, toss: 12, fy: 3.6, fz: 1.6 }], [0.46, { ...LET, toss: 6, fy: 5.8 }, 'lin'], [0.6, { ...LET, toss: 0, fy: 5.8 }, 'lin'], [0.62, { hold: 0 }], [0.72, { hold: 0 }], [1.15, null]],
  },
  shieldrush: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.6, BRACED], [-0.08, BRACED], [0.05, RUSHES, 'out'], [0.44, RUSHES], [0.58, HEAVES, 'in'], [0.76, HEAVES], [1.2, null]],
    more: [[-1.25, null], [-0.6, { hold: -2, lit: 0.6 }], [0, { hold: -2, lit: 1 }], [0.5, { hold: -2, lit: 1 }], [1, null]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to herself, by how far into it she is, 0 to 1 ------------------------------------------------------------ */

/** On the rim, three times. */
export const BEATS = [0.34, 0.47, 0.6];
const calls = within(0.1, 0.26, 0.72, 0.9);
const knock = (u) => BEATS.reduce((k, a) => max(k, ramp(a - 0.05, a, u) * (1 - ramp(a, a + 0.06, u))), 0);
const CALLS = stance({ lean: 0.03, twist: -0.1, turn: 0, crouch: 0.02, rx: 1.0, ry: 3.1, rz: 1.5, rb: UPRIGHT, ra: 0, lx: -0.85, ly: 0.55, lz: 0.1, le: -1.0, sy: -0.1, hx: -0.12 }, CALM);
/** Down on her knee, for the ship and who lies in it. */
const kneels = within(0.08, 0.26, 0.76, 0.95);
const KNEELS = stance({ lean: 0.18, tip: 0.04, twist: 0, turn: 0, crouch: 0.44, fwd: -0.02, rx: 0.85, ry: 2.4, rz: 1.35, rb: UPRIGHT, ra: 0, lx: -0.62, ly: 0.3, lz: 0.4, le: -0.8, sy: -0.3, sp: 0.04, x0: -0.05, z0: 0.36, x1: 0.06, z1: -0.44, hx: 0.5 }, CALM);
/** Along it, with one eye. */
const sights = within(0.12, 0.3, 0.7, 0.88);
const SIGHTS = stance({ lean: 0.02, twist: 0.3, turn: 0.1, crouch: 0.03, rx: 0.42, ry: 5.0, rz: 1.45, rb: 0.02, ra: -0.12, lx: -0.1, lz: 0.4, le: -0.6, sy: -0.55, x0: -0.03, z0: 0.12, x1: 0.05, z1: -0.12, hx: 0.06, hz: -0.16, hy: -0.12 }, CALM);
/** Her plait, through her hand. The spear stands by itself: it has frozen there. */
const draws = within(0.12, 0.26, 0.78, 0.92);
const mixed = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));

export const SIGRUNN_KIND = {
  calm: CALM, up: UP,
  poses: { STRUCK, DRAWN, THRUST, RECALLS, CLOSES, BASHES, WOUND, SPINS, LOWERS, DIPS, THROWS, SHELTERS, CATCHES, BRACED, RUSHES, HEAVES, CALLS, KNEELS, SIGHTS },
  run: { lean: 0.3, crouch: 0.05, rz: 0.3, rb: -0.3 },
  habits: [
    ({ into: u }) => { const [k, b] = [calls(u), knock(u)]; const o = mixed(CALLS, k); return { ...o, rx: o.rx - 0.36 * b * k + 0.12 * k * (1 - b), sy: o.sy + 0.12 * b * k, crouch: o.crouch + 0.012 * b * k }; },
    ({ into: u }) => mixed(KNEELS, kneels(u)),
    ({ into: u }) => { const k = sights(u); const o = mixed(SIGHTS, k); return { ...o, ry: o.ry + 0.4 * sin(k * PI), rz: o.rz + 1.2 * sin(k * PI), rr: k * 1.5 * sin(ramp(0.32, 0.68, u) * TAU) }; },
    ({ into: u }) => { const k = draws(u); return { hx: 0.02 + 0.3 * k, hy: 0.3 * k, hz: 0.1 * k, lean: 0.04 * k, twist: 0.04 - 0.06 * k }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 1.4, every: 7, slouch: 0.03 },
  each: (m, dt, C, s, wind, blow) => hers(m, dt, C, now(m, C, s, wind, blow)),
  fall: { gone: 0 },
};
const NONE = [0, 0, 0, 0];
const habitsOf = (m) => SIGRUNN_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
/** What her spear is at. */
function now(m, C, s, wind, blow) {
  const O = MOVES[blow];
  const up = smooth(clamp(m.man?.up || 0, 0, 1));
  const rest = { ...REST, hold: lerp(REST.hold, READY.hold, up) };
  const own = habitsOf(m);
  const u = C.into ?? 0;
  if (!O || s == null) return { ...rest, hold: lerp(rest.hold, -6, own[2] * sights(u)), own, u };
  return { ...along(O.more, rest, s, wind, O.wind), own: NONE, u, s };
}
const bodyOf = (m) => (m.palefrost ||= { lit: 0.8 });

const _a = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const _q = new Quaternion();
const Y = new Vector3(0, 1, 0);
const units = (o, x, y, z) => o.set(x * U, y * U, z * U);
const { grips, nearer, sways } = bothHands(U, SIGRUNN_BONES);
const groundOf = (m) => (m.model.walk?.drop || 0) / (m.baseScale || 1);

/* ------------------------------------------------------------ her spear ------------------------------------------------------------ */

function wields(m, dt, C, N) {
  const { parts: p, walk: W, fighter: F } = m.model;
  const { sp } = m.fighting;
  const { pole, shield } = p;
  const ground = groundOf(m);
  const up = m.man?.up || 0;
  units(pole.position, sp.rx * 10, sp.ry * 10, sp.rz * 10).add(sways(m, _a));
  // From beside her to under her arm it comes up and round.
  if (N.s == null) pole.position.add(units(_a, 3 * sin(up * PI), 3 * sin(up * PI), 0));
  pointed(sp, 0, pole.quaternion);
  if (N.free < 0.5) nearer(m, [['R', N.hold, 1]]);
  let low = Infinity;
  for (const v of m.model.pole) low = min(low, _a.copy(v).applyQuaternion(pole.quaternion).y);
  pole.position.y = max(pole.position.y, ground + 0.01 - low) + N.toss / (m.baseScale || 1);
  pole.visible = N.toss < 9;
  if (N.toss > 0) pole.quaternion.multiply(_q.setFromAxisAngle(Y, N.toss * 2));
  /* Round she goes, and it all goes with her. */
  if (N.spin) for (const o of [F.base, pole, shield]) { o.position.applyAxisAngle(Y, N.spin); if (o === F.base) o.rotation.y += N.spin; else o.quaternion.premultiply(_q.setFromAxisAngle(Y, N.spin)); }
  const round = N.spin < -0.35 && N.spin > -TAU + 0.05 ? 1 : 0;
  W.soft = round || W.legs[0].held ? 0 : 0.02;
  const tip = p.hip.rotation.x;
  W.legs.forEach((L, i) => {
    L.held = round;
    L.tilt = tip;
    if (round) { const k = max(0, sin(N.spin * 1.5 + i * PI)); p[i ? 'legR' : 'legL'].rotation.x -= 0.5 * k; p[i ? 'kneeR' : 'kneeL'].rotation.x += 0.85 * k; }
  });
  /* Her hand, on it or not. */
  const draw = N.own[3] * draws(N.u);
  grips(m, 'R', N.hold, 1 - draw);
  if (N.free > 0.002) layHand(m, 'R', units(_a, N.fx * 10, N.fy * 10, N.fz * 10), _d.set(0.1, 1, 0.15), _p.set(-0.4, 0, 1), smooth(N.free), 0, 0.5);
  if (draw > 0.002) {
    // Twice down it, from the ring to the end.
    const k = (ramp(0.28, 0.5, N.u) + ramp(0.54, 0.76, N.u)) % 1;
    layHand(m, 'R', placed(m, p.braid, _a, 0.6 * U, -(1.5 + 9.5 * k) * U, 0.8 * U), _d.set(-0.9, 0.1, 0.35), _p.set(-0.1, 0.1, -1), smooth(draw), 0, 0.9);
  }
}

/* ------------------------------------------------------------ what hangs on her ------------------------------------------------------------ */

const air = (m, C) => [min(4.5, Math.hypot(m.avx || 0, m.avz || 0)), -(m.yawRate || 0)];
function hangs(m, dt, C, N) {
  const { root, parts: p } = m.model;
  const t = clock(m);
  const [v, r] = air(m, C);
  const whirl = N.spin < -0.3 && N.spin > -TAU + 0.1 ? 1 : 0;
  const back = p.hip.rotation.x + p.body.rotation.x;
  const side = p.hip.rotation.z + p.body.rotation.z;
  swing(m, 'cloak', p.cloak, dt, { x: clamp(-back * 0.95 + 0.15 * v + 0.55 * whirl + 0.04 + 0.025 * sin(t * 0.9), -0.9, 0.95), z: clamp(0.1 * r - side * 0.9 + 0.05 * sin(C.a) * C.pace, -0.4, 0.4), stiff: 38, damp: 6.5 });
  // On her knee there is not the room for all of it.
  const ground = groundOf(m);
  const high = (placed(m, p.body, _v, 0, CLOAK.at[1] * U, CLOAK.at[2] * U).y - ground) / U;
  p.cloak.scale.y = clamp((high - 1.4) / (CLOAK.long * max(0.5, cos(p.cloak.rotation.x + back))), 0.3, 1);
  swing(m, 'braid', p.braid, dt, { x: clamp(-back * 0.95 - 0.05 * v - 0.4 * whirl, -1.1, 0.06), z: clamp(0.14 * r - side + 0.09 * sin(C.a) * C.pace, -0.5, 0.5), stiff: 55, damp: 4.5 });
  const base = m.model.fighter.base.position.y / U;
  p.skirts.scale.y = clamp((base - 1) / 17.4, 0.45, 1);
}

/* ------------------------------------------------------------ and the cold ------------------------------------------------------------ */

const CHIPS = [0xf4fbff, 0xc8fff6, 0x9fdcf4];
function shines(m, dt, C, N) {
  const B = bodyOf(m);
  const up = m.man?.up || 0;
  B.lit = lerp(B.lit, (0.62 + 0.28 * up + 0.6 * N.lit + (m.raging ? 0.28 : 0)) * (1 - 0.6 * clamp(C.hk || 0, 0, 1)), soon(dt, 10));
  m.model.fire.color.setScalar(B.lit * (1 + 0.07 * sin(clock(m) * 2.4)));
}
function sheds(m, C, N) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const at = (o, x, y, z) => o.localToWorld(units(_v, x, y, z));
  for (const _e of monsterEvents(m, 'breath', 1.2)) { at(p.head, 0, 1.8, 5); g.fx.emit(_v.x, _v.y, _v.z, sin(m.vyaw || 0) * 0.5, 0.1, cos(m.vyaw || 0) * 0.5, 0xc8dce6, 0.09, 1, -0.05); }
  for (const { R } of monsterEvents(m, 'snow', (m.raging ? 12 : 4) + 4 * C.pace)) { at(p.cloak, (R() - 0.5) * 16, -6 - 26 * R(), -2); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, -0.2, (R() - 0.5) * 0.4, CHIPS[(R() * 3) | 0], 0.04 + 0.04 * R(), 1.1, 0.7); }
  for (const { R } of monsterEvents(m, 'point', 26 * N.lit * (N.toss < 9 ? 1 : 0), true)) { at(p.pole, (R() - 0.5) * 3, 21 + 9 * R(), 0); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.5, 0.2, (R() - 0.5) * 0.5, CHIPS[(R() * 3) | 0], 0.05 + 0.05 * R(), 0.5, 0.6); }
}
/** The rim rings when she beats on it. */
function rings(m, N) {
  if (!(N.own[0] > 0.6)) { m.beaten = -1; return; }
  const n = BEATS.filter((b) => N.u > b).length;
  if (n > (m.beaten ?? -1) && m.beaten >= 0) m.game?.audio?.tone?.(210, 0.12, 'square', 0.05, -90);
  m.beaten = n;
}

function hers(m, dt, C, N) {
  wields(m, dt, C, N);
  hangs(m, dt, C, N);
  shines(m, dt, C, N);
  sheds(m, C, N);
  rings(m, N);
}

/* ------------------------------------------------------------ and lets go ------------------------------------------------------------ */

/** Stands it before her; the shield goes; down to it, on her knee; looks up once; the ice comes up; and she puts her head to the haft of it. */
export const DONE = { plants: [0.1, 0.5], slips: 0.62, kneels: [0.55, 1.1], looks: [1.25, 1.7], bows: [2.1, 2.8], ices: [1.5, 3.1], stops: [2.4, 3.3], gone: 4.4 };
const PLANTED = stance({ lean: 0.08, twist: 0, turn: 0, crouch: 0.08, rx: 0.5, ry: 2.4, rz: 1.5, rb: UPRIGHT, ra: 0, lx: -0.1, ly: 0.2, lz: 0.5, le: -0.5, sy: -0.5, x0: -0.03, z0: 0.18, x1: 0.05, z1: -0.2, hx: 0.12 }, UP);
const KNELT = stance({ lean: 0.2, tip: 0.04, twist: 0, turn: 0, crouch: 0.45, fwd: -0.03, rx: 0.3, rz: 1.5, lx: -0.9, ly: 0.5, lz: 0.05, le: -0.9, x0: -0.05, z0: 0.36, x1: 0.06, z1: -0.44, hx: 0.3 }, PLANTED);
const LOOKS = stance({ lean: 0.06, hx: -0.42 }, KNELT);
const BOWED = stance({ lean: 0.3, hx: 0.42 }, KNELT);
export function letsGo(m, dt, u) {
  const { parts: p, root } = m.model;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) m.model.walk.drop = 0;
  if (m.man) m.man.up = 1;
  let pose = mix(STRUCK, PLANTED, ramp(...DONE.plants, u));
  pose = mix(pose, KNELT, smooth(ramp(...DONE.kneels, u)));
  pose = mix(pose, LOOKS, smooth(ramp(...DONE.looks, u)));
  pose = mix(pose, BOWED, smooth(ramp(...DONE.bows, u)));
  const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 14, calm: 0, breaths: 0.7 * (1 - ramp(2.2, 2.8, u)) });
  C.hk = 0;
  C.pace = 0;
  hangCloth(m, dt);
  const N = { ...REST, hold: lerp(4, 13, ramp(...DONE.kneels, u)), own: NONE, u: 0, s: 0, lit: 0.5 * (1 - ramp(0.6, 2, u)) };
  if (!m.letGo?.shield) wields(m, dt, C, N); else { const [q, w] = [p.shield.position.clone(), p.shield.quaternion.clone()]; wields(m, dt, C, N); p.shield.position.copy(q); p.shield.quaternion.copy(w); }
  // Her other hand goes to the haft of it, under the first.
  grips(m, 'L', N.hold - 6, smooth(ramp(0.95, 1.4, u)));
  hangs(m, dt, C, N);
  letFall(m, 'shield', p.shield, u, { from: DONE.slips, long: 0.55, to: [-0.95, 0.05, 0.5], turn: [-PI / 2, 0.5, 0], over: 0.05, rock: 0.3 });
  /* It comes up round her, and there is no more light in her than in it. */
  const k = smooth(ramp(...DONE.ices, u));
  p.crust.visible = k > 0.01;
  p.crust.scale.set(0.7 + 0.6 * k, max(0.01, 1.3 * k), 0.7 + 0.6 * k);
  const stops = ramp(...DONE.stops, u);
  shines(m, dt, C, N);
  m.model.fire.color.multiplyScalar(1 - 0.94 * stops);
  m.model.mat.emissive.setRGB(0.05 * k, 0.09 * k, 0.12 * k);
  if (stops < 1) sheds(m, C, N);
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: SIGRUNN_BONES, burns: true, fists: true, kind: SIGRUNN_KIND, shield: 'shield', skirts: 'skirts', skirtTop: -1,
  hem: { stiff: 56, damp: 6.5, wide: 0.12, long: { shin: 2.6 * U, room: 0.05 } }, gait: { stride: 0.98, lift: 0.11, wide: 0.02 },
  extra(p, hang) {
    p.wingR = hang(p.head, SIGRUNN_AT.wing, 'wingR');
    p.wingL = hang(p.head, [-SIGRUNN_AT.wing[0], SIGRUNN_AT.wing[1], SIGRUNN_AT.wing[2]], 'wingL');
    p.braid = hang(p.body, PLAIT.at, 'braid');
    p.cloak = hang(p.body, CLOAK.at, 'cloak');
    p.pole = hang(p.hip.parent, [CALM.rx * 10, CALM.ry * 10, CALM.rz * 10], 'spear');
    p.crust = hang(p.hip.parent, [0, 0, 1], 'crust');
    p.crust.visible = false;
  },
};
export function buildSigrunn() {
  const model = buildMan(sigrunnForm(), LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|longthrust|shieldbash|palesweep|spearfall|recover|stagger/;
  p.strikers = [{ node: p.pole, kind: 'blade' }];
  p.bust = p.head;
  model.pole = cornersOf(p.pole);
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
