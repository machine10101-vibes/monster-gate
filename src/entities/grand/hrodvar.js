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
import { AXE, BEARD, HRODVAR_AT, HRODVAR_BONES, HRODVAR_U, SAILS, hrodvarForm } from './hrodvarForm.js';
import { letFall } from './letFall.js';

/**
 * How Jarl Hrodvar goes about it (his body is src/entities/grand/hrodvarForm.js; what his attacks do to the hall is
 * src/entities/grand/bosses/rimejarl.js).
 *
 * He comes on slowly, with the axe across him. He has it over his head and down; he drags it up through the floor, and the floor goes on breaking after it; he rows with it, once, and
 * the crew row with him. He puts his left fist in the ice, gets hold of the anchor, and hauls, and everything that is on that ice comes with it. He knocks on the floor
 * with the foot of the axe for his bergs. Left alone he takes three strokes with nobody; breaks an icicle off his beard; goes down with his hand flat on the ice, to
 * hear if they are still down there; and tries what has his arm. It does not let go. When he is hurt enough it cracks, and there is a light in it.
 *
 * Struck down, it lets go of him. He goes down on his knee, takes one stroke more, and stops rowing.
 *
 * (Where his axe is stands in what are his right arm's channels: src/entities/grand/bothHands.js. Its edge is before it as it stands.)
 */
const { cos, floor, max, min, PI, sin } = Math;
const U = HRODVAR_U;
const TAU = PI * 2;
const ACROSS = -PI / 2;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

/** The axe on its foot beside him, as high as his helm. */
const CALM = stance({ lean: 0.03, twist: 0.05, turn: 0.02, crouch: 0.01, rx: 1.62, ry: 2.3, rz: 0.6, rb: UPRIGHT, ra: 0, rr: 0.3, lx: 0.02, ly: 0.1, lz: 0.4, le: -0.5, two: 0, x0: -0.05, z0: 0.05, x1: 0.06, z1: -0.06, hx: 0.06 });
/** Across him, in both hands, the blade by his right shoulder. */
const UP = stance({ lean: 0.16, twist: 0.2, turn: 0.16, crouch: 0.09, rx: 0.62, ry: 3.0, rz: 1.62, rb: -0.92, ra: 0.5, rr: 0, two: 1, x0: -0.07, z0: 0.22, x1: 0.09, z1: -0.24, hx: 0.05 }, CALM);
const STRUCK = stance({ lean: -0.2, twist: 0.34, turn: 0.16, roll: 0.05, crouch: 0.12, fwd: -0.06, rx: 1.5, ry: 2.9, rz: 0.9, rb: -1.1, ra: 0.7, two: 0, lx: -0.6, lz: 0.9, le: -0.8, z0: 0.18, z1: -0.36, hx: -0.24, hy: 0.28, hz: 0.14 }, UP);

/** By the side of the dragon, as far back as it goes; and down. */
const HIGH = stance({ lean: -0.2, twist: 0.24, turn: 0.1, crouch: 0.02, fwd: -0.04, rx: 0.66, ry: 5.6, rz: 1.2, rb: -2.3, ra: -0.85, rr: 0, two: 1, x0: -0.07, z0: 0.3, x1: 0.09, z1: -0.26, hx: -0.16 }, UP);
const CLEAVES = stance({ lean: 0.54, tip: 0.12, twist: -0.16, turn: -0.06, crouch: 0.26, fwd: 0.14, rx: 0.2, ry: 1.9, rz: 3.1, rb: 0.16, ra: 0, rr: 0, two: 1, x0: -0.08, z0: 0.56, x1: 0.1, z1: -0.36, hx: -0.3 }, UP);
const WRENCHES = stance({ lean: 0.3, crouch: 0.22, rx: 0.4, ry: 2.5, rz: 2.4, rb: -0.1, ra: 0.1, hx: -0.1 }, CLEAVES);
/** Behind him, and its corner on the floor; through that; and all the way up. */
const TRAILS = stance({ lean: 0.34, twist: 0.86, turn: 0.46, crouch: 0.26, fwd: -0.08, rx: 1.75, ry: 2.3, rz: -0.35, rb: 2.75, ra: -0.55, rr: PI, two: 1, x0: -0.08, z0: 0.4, x1: 0.12, z1: -0.34, hx: 0 }, UP);
const SCRAPES = stance({ lean: 0.44, twist: -0.06, turn: 0.04, crouch: 0.26, fwd: 0.08, rx: 0.75, ry: 1.95, rz: 2.0, rb: 0.72, ra: 0.06, rr: PI, two: 1, x0: -0.08, z0: 0.5, x1: 0.12, z1: -0.36, hx: -0.12 }, UP);
const FLINGS = stance({ lean: -0.06, twist: -0.6, turn: -0.26, crouch: 0.06, fwd: 0.12, rx: -0.3, ry: 4.9, rz: 1.9, rb: -1.06, ra: -0.5, rr: PI, two: 1, x0: -0.08, z0: 0.46, x1: 0.1, z1: -0.34, hx: -0.2 }, UP);
/** The end of the stroke; the middle of it; and the other end. */
const CATCH = stance({ lean: 0.3, twist: 0.92, turn: 0.46, crouch: 0.24, fwd: -0.04, rx: 1.75, ry: 3.2, rz: 0.4, rb: -0.12, ra: 2.1, rr: ACROSS, two: 1, x0: -0.1, z0: 0.34, x1: 0.13, z1: -0.32, hx: 0.04, hy: -0.5 }, UP);
const PULLS = stance({ lean: 0.4, twist: -0.1, turn: -0.04, crouch: 0.27, fwd: 0.08, rx: 0.1, ry: 2.35, rz: 2.5, rb: 0.06, ra: 0.16, rr: ACROSS, two: 1, x0: -0.1, z0: 0.46, x1: 0.13, z1: -0.36, hx: -0.06 }, UP);
const ENDS = stance({ lean: 0.24, twist: -0.96, turn: -0.44, crouch: 0.22, fwd: 0.06, rx: -1.35, ry: 2.8, rz: 1.75, rb: -0.16, ra: -1.7, rr: ACROSS, two: 1, x0: -0.1, z0: 0.46, x1: 0.13, z1: -0.36, hx: 0 }, UP);
/** His fist; into the floor; it is heavy; and up with it. */
const FIST = stance({ lean: -0.08, twist: -0.3, turn: -0.1, crouch: 0.04, rx: 1.75, ry: 2.35, rz: 0.9, rb: UPRIGHT, ra: 0, rr: 0.5, two: 0, lx: -2.7, ly: 0.2, lz: 0.5, le: -0.9, x0: -0.1, z0: 0.2, x1: 0.12, z1: -0.24, hx: 0.12 }, UP);
const PLUNGES = stance({ lean: 0.86, tip: 0.12, twist: 0.42, turn: 0.14, crouch: 0.42, fwd: 0, rx: 1.75, ry: 2.35, rz: 1.5, rb: UPRIGHT, ra: 0, rr: 0.5, two: 0, lx: -0.8, ly: 0, lz: 0.2, le: -0.1, x0: -0.12, z0: 0.34, x1: 0.12, z1: -0.44, hx: -0.34 }, UP);
const HAULS = stance({ lean: -0.3, twist: -0.62, turn: -0.3, crouch: 0.2, fwd: -0.14, rx: 1.75, ry: 2.35, rz: 1.2, rb: UPRIGHT, ra: 0, rr: 0.5, two: 0, lx: -0.9, ly: 0, lz: 0.4, le: -1.5, x0: -0.12, z0: 0.42, x1: 0.14, z1: -0.34, hx: -0.12 }, UP);
/** Up with it, foot down; and he knocks. */
const LIFTS = stance({ lean: -0.14, twist: 0.06, turn: 0, crouch: 0, fwd: 0, rx: 0.86, ry: 5.0, rz: 1.7, rb: UPRIGHT, ra: 0, rr: 0, two: 1, x0: -0.1, z0: 0.12, x1: 0.12, z1: -0.14, hx: -0.4 }, UP);
const KNOCKS = stance({ lean: 0.24, twist: 0.06, turn: 0, crouch: 0.2, fwd: 0, rx: 0.7, ry: 2.2, rz: 2.0, rb: UPRIGHT, ra: 0, rr: 0, two: 1, x0: -0.12, z0: 0.24, x1: 0.14, z1: -0.22, hx: 0.1 }, UP);

/**
 * And what is not in those. `hold` and `left`: how far up the haft his right hand is and his left. `low`: how far his left fist has gone to a place of its own, fx, fy, fz (tens of units);
 * `chain`: what it has hold of there, 0 to 1. `lit`: how bright he is. `strain`: how hard he shakes.
 */
const REST = { hold: 7, left: -12, low: 0, fx: -0.7, fy: 0.3, fz: 1.9, chain: 0, lit: 0, strain: 0 };
const READY = { ...REST, hold: 5 };
const DEEP = { hold: 9, low: 1 };
const HELD = { hold: 9, low: 1, fx: -1.25, fy: 3.1, fz: 2, chain: 1 };
export const MOVES = {
  wakecleave: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.5, HIGH], [-0.13, HIGH], [0, CLEAVES, 'in'], [0.36, CLEAVES], [0.6, WRENCHES, 'out'], [1.1, null]],
    more: [[-1.2, null], [-0.5, { hold: 2, left: -14, lit: 0.5 }], [-0.13, { hold: 0, left: -14, lit: 1 }], [0, { hold: -4, left: -16, lit: 1 }, 'in'], [0.36, { hold: -4, left: -16, lit: 0.6 }], [1.1, null]],
  },
  frostwake: {
    wind: 1.3,
    rows: [[-1.3, null], [-0.6, TRAILS], [-0.14, TRAILS], [0, SCRAPES, 'in'], [0.16, FLINGS, 'out'], [0.5, FLINGS], [1.15, null]],
    more: [[-1.3, null], [-0.6, { hold: 0, left: -14, lit: 0.5 }], [-0.14, { hold: 0, left: -14, lit: 1 }], [0, { hold: 0, left: -15, lit: 1 }], [0.5, { hold: 0, left: -15, lit: 0.6 }], [1.15, null]],
  },
  oarsweep: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.6, CATCH], [-0.14, CATCH], [0, PULLS, 'in'], [0.15, ENDS, 'out'], [0.48, ENDS], [1.1, null]],
    more: [[-1.2, null], [-0.6, { hold: -1, left: -14, lit: 0.5 }], [0, { hold: -4, left: -16, lit: 1 }], [0.48, { hold: -3, left: -15, lit: 0.4 }], [1.1, null]],
  },
  downdrag: {
    wind: 1.45,
    rows: [[-1.45, null], [-1.06, FIST, 'out'], [-0.96, FIST], [-0.82, PLUNGES, 'in'], [-0.13, PLUNGES], [0.02, HAULS, 'out'], [0.5, HAULS], [1.2, null]],
    more: [[-1.45, null], [-0.96, { hold: 9, lit: 0.3 }], [-0.82, { ...DEEP, lit: 0.8 }, 'in'], [-0.6, { ...DEEP, chain: 1, lit: 0.8, strain: 0.3 }], [-0.13, { ...DEEP, chain: 1, lit: 1, strain: 1 }], [0.02, { ...HELD, lit: 1 }, 'out'], [0.5, { ...HELD, lit: 0.6, strain: 0.4 }], [0.66, { ...HELD, chain: 0 }], [0.95, { hold: 9 }], [1.2, null]],
  },
  bergfall: {
    wind: 1.55,
    rows: [[-1.55, null], [-0.86, LIFTS], [-0.16, LIFTS], [0, KNOCKS, 'in'], [0.5, KNOCKS], [1.15, null]],
    more: [[-1.55, null], [-0.86, { hold: 3, left: -11, lit: 0.6 }], [-0.16, { hold: 3, left: -11, lit: 1, strain: 0.3 }], [0, { hold: 10, left: -1, lit: 1 }], [0.5, { hold: 10, left: -1, lit: 0.5 }], [1.15, null]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

/** Three strokes. There used to be thirty of them at it. */
export const STROKES = { up: [0.08, 0.2], from: 0.22, each: 0.18, down: [0.78, 0.92] };
const rows = within(...STROKES.up, ...STROKES.down);
/** How far the oar has gone: 1 forward, before he pulls, and -1 at the end of it. */
const stroke = (u) => cos(clamp((u - STROKES.from) / STROKES.each, 0, 3) * TAU);
const OARS = stance({ lean: 0.1, twist: 0.1, turn: 0, crouch: 0.16, rx: 0.9, ry: 3.2, rz: 1.75, rb: 0.16, ra: 1.5, rr: 0, two: 1, x0: -0.12, z0: 0.22, x1: 0.12, z1: -0.2, hx: 0.1 }, CALM);
/** He has hold of the longest of them. */
const picks = within(0.12, 0.26, 0.62, 0.78);
/** With his hand flat on it, and his head on one side. */
const hears = within(0.08, 0.24, 0.78, 0.95);
const HEARS = stance({ lean: 0.72, tip: 0.1, twist: 0.36, turn: 0.1, crouch: 0.44, fwd: -0.02, rx: 1.75, ry: 2.3, rz: 1.5, rb: UPRIGHT, ra: 0, rr: 0.4, lx: -0.7, lz: 0.2, le: -0.2, x0: -0.1, z0: 0.36, x1: 0.12, z1: -0.44, hx: 0.1, hz: 0.4, hy: 0.3 }, CALM);
/** He tries it: once, twice; and looks at it. */
const tries = within(0.1, 0.24, 0.76, 0.92);
const heaves = (u) => max(ramp(0.28, 0.36, u) * (1 - ramp(0.4, 0.46, u)), ramp(0.5, 0.58, u) * (1 - ramp(0.64, 0.72, u)));
const TRIES = stance({ lean: 0.06, twist: -0.2, turn: 0, crouch: 0.04, lx: -0.6, ly: 0, lz: 0.9, le: -1.2, hx: 0.1, hy: 0.6 }, CALM);
const mixed = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));

export const HRODVAR_KIND = {
  calm: CALM, up: UP,
  poses: { STRUCK, HIGH, CLEAVES, WRENCHES, TRAILS, SCRAPES, FLINGS, CATCH, PULLS, ENDS, FIST, PLUNGES, HAULS, LIFTS, KNOCKS, OARS, HEARS, TRIES },
  run: { lean: 0.28, crouch: 0.05 },
  habits: [
    ({ into: u }) => { const k = rows(u); const s = stroke(u); const o = mixed(OARS, k); return { ...o, lean: o.lean + 0.24 * s * k, rz: o.rz + 0.55 * s * k, ra: o.ra + 0.34 * s * k, ry: o.ry + 0.2 * sin(clamp((u - STROKES.from) / STROKES.each, 0, 3) * TAU) * k + 0.6 * sin(k * PI), hx: o.hx - 0.1 * s * k }; },
    ({ into: u }) => { const k = picks(u); const pulls = ramp(0.4, 0.46, u) * (1 - ramp(0.48, 0.56, u)); return { hx: 0.06 + 0.14 * k - 0.2 * pulls, hy: 0.16 * k, lean: 0.03 + 0.05 * k, twist: 0.05 + 0.1 * k }; },
    ({ into: u }) => mixed(HEARS, hears(u)),
    ({ into: u }) => { const k = tries(u); const h = heaves(u) * k; const o = mixed(TRIES, k); return { ...o, lz: o.lz + 0.3 * h, lx: o.lx - 0.5 * h, le: o.le + 0.5 * h, twist: o.twist - 0.16 * h, roll: 0.05 * h, hx: o.hx - 0.2 * h }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 1.1, every: 8, slouch: 0.05 },
  each: (m, dt, C, s, wind, blow) => his(m, dt, C, now(m, C, s, wind, blow)),
  fall: { gone: 0 },
};
const NONE = [0, 0, 0, 0];
const habitsOf = (m) => HRODVAR_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
/** What his hands are at. */
function now(m, C, s, wind, blow) {
  const O = MOVES[blow];
  const up = smooth(clamp(m.man?.up || 0, 0, 1));
  const rest = { ...REST, hold: lerp(REST.hold, READY.hold, up) };
  const own = habitsOf(m);
  const u = C.into ?? 0;
  if (!O || s == null) return { ...rest, hold: lerp(rest.hold, -1, own[0] * rows(u)), own, u };
  return { ...along(O.more, rest, s, wind, O.wind), own: NONE, u, s, blow };
}
const bodyOf = (m) => (m.icebound ||= { lit: 0.8, crack: 0 });

const _a = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const _q = new Quaternion();
const _i = new Quaternion();
const units = (o, x, y, z) => o.set(x * U, y * U, z * U);
const { grips, nearer, sways } = bothHands(U, HRODVAR_BONES);
const groundOf = (m) => (m.model.walk?.drop || 0) / (m.baseScale || 1);

/* ------------------------------------------------------------ his axe, and his other hand ------------------------------------------------------------ */

function wields(m, dt, C, N) {
  const { parts: p } = m.model;
  const { sp } = m.fighting;
  const { pole } = p;
  const t = clock(m);
  const ground = groundOf(m);
  const up = m.man?.up || 0;
  units(pole.position, sp.rx * 10, sp.ry * 10, sp.rz * 10).add(sways(m, _a));
  // From beside him to across him it comes up and out.
  if (N.s == null) pole.position.add(units(_a, 2 * sin(up * PI), 5 * sin(up * PI), 4 * sin(up * PI)));
  if (N.strain) pole.position.add(units(_a, 0.25 * N.strain * sin(t * 43), 0, 0.2 * N.strain * sin(t * 37)));
  pointed(sp, 0, pole.quaternion);
  const two = smooth(clamp(sp.two, 0, 1)) * (1 - smooth(clamp(N.low * 2, 0, 1)));
  nearer(m, [['L', N.left, two], ['R', N.hold, 1]], true);
  let low = Infinity;
  for (const v of m.model.pole) low = min(low, _a.copy(v).applyQuaternion(pole.quaternion).y);
  pole.position.y = max(pole.position.y, ground + 0.01 - low);
  grips(m, 'R', N.hold, 1);
  grips(m, 'L', N.left, two, 0.6);
  /* In the floor, and whatever it has hold of there. */
  if (N.low > 0.002) layHand(m, 'L', units(_a, N.fx * 10, N.fy * 10 + 0.3 * N.strain * sin(t * 41), N.fz * 10).setY(max(_a.y, 0.03) + ground), _d.set(0.1, -1, 0.1), _p.set(1, 0, 0.1), smooth(N.low), 0, 0.5);
  /* His beard; and the ice. */
  const [beard, hear] = [N.own[1] * picks(N.u), N.own[2] * hears(N.u)];
  if (beard > 0.002) layHand(m, 'L', placed(m, p.beard, _a, -0.6 * U, -(6.4 - 3 * ramp(0.4, 0.46, N.u)) * U, (2.6 + 5 * ramp(0.4, 0.48, N.u)) * U), _d.set(0.7, 0.5, 0.2), _p.set(0.1, 0.3, -1), smooth(beard), 0, 0.9);
  if (hear > 0.002) layHand(m, 'L', units(_a, -7, 2.6, 19).setY(2.6 * U + ground), _d.set(0.1, -0.7, 0.7), _p.set(0, -1, -0.2), smooth(hear), 0, 0.5);
  p.chain.visible = N.chain > 0.03;
  if (p.chain.visible) {
    placed(m, p.handL, p.chain.position, 0, 0, 0);
    p.chain.rotation.set(0.05 * sin(t * 23) * N.strain, 0.6, 0.05 * sin(t * 31) * N.strain);
    p.chain.scale.setScalar(1.5 * min(1, N.chain * 2));
  }
}

/* ------------------------------------------------------------ what hangs on him ------------------------------------------------------------ */

function hangs(m, dt, C) {
  const { parts: p } = m.model;
  const t = clock(m);
  const v = min(4.5, Math.hypot(m.avx || 0, m.avz || 0));
  const r = -(m.yawRate || 0);
  const back = p.hip.rotation.x + p.body.rotation.x;
  const side = p.hip.rotation.z + p.body.rotation.z;
  swing(m, 'sail', p.sail, dt, { x: clamp(-back * 0.95 + 0.13 * v + 0.05 + 0.025 * sin(t * 0.8), -1.1, 0.95), z: clamp(0.1 * r - side * 0.9 + 0.05 * sin(C.a) * C.pace, -0.4, 0.4), stiff: 30, damp: 6 });
  const ground = groundOf(m);
  const high = (placed(m, p.body, _v, 0, SAILS.at[1] * U, SAILS.at[2] * U).y - ground) / U;
  p.sail.scale.y = clamp((high - 1.6) / ((SAILS.long + 1.6) * max(0.5, cos(p.sail.rotation.x + back))), 0.3, 1);
  // It is as stiff as a fence, and clear of his breast.
  const nods = p.head.rotation.x;
  swing(m, 'beard', p.beard, dt, { x: clamp(-0.8 * nods - 0.4 * back, -0.8, 0.12), z: clamp(0.08 * r + 0.05 * sin(C.a) * C.pace, -0.2, 0.2), stiff: 70, damp: 7 });
  p.skirts.scale.y = clamp((m.model.fighter.base.position.y / U - 1) / 19.4, 0.42, 1);
  // The ice on his shoulder goes with his arm as far as it can.
  p.ice.quaternion.copy(_i.identity()).slerp(_q.copy(p.armL.quaternion), 0.3);
}

/* ------------------------------------------------------------ and the cold, and what is in it ------------------------------------------------------------ */

const CHIPS = [0xf4fbff, 0xc8fff6, 0x9fdcf4];
function shines(m, dt, C, N) {
  const B = bodyOf(m);
  const p = m.model.parts;
  const up = m.man?.up || 0;
  const was = B.crack;
  B.crack = clamp(B.crack + ((m.raging && !m.dead ? 1 : m.dead ? 0 : -1) * dt) / 0.4, 0, 1);
  for (const k of ['cracksA', 'cracksB', 'cracksC']) p[k].visible = B.crack > 0.02;
  if (was <= 0.02 && B.crack > 0.02 && m.game?.vfx) {
    placed(m, p.ice, _v, 0, 4 * U, 0);
    m.obj.localToWorld(_v);
    m.game.vfx.debris?.(_v.x, _v.y, _v.z, { color: [0xdcf6ff, 0x9fdcf4, 0x62aece], count: 20, speed: 4, up: 4, size: [0.08, 0.24], life: 1.5 });
    m.game.audio?.tone?.(1100, 0.5, 'square', 0.07, -900);
  }
  const beats = B.crack * (0.2 + 0.14 * sin(clock(m) * 5));
  B.lit = lerp(B.lit, (0.62 + 0.28 * up + 0.5 * N.lit) * (1 - 0.6 * clamp(C.hk || 0, 0, 1)), soon(dt, 10));
  m.model.fire.color.setScalar((B.lit + beats) * (1 + 0.06 * sin(clock(m) * 2)));
}
function sheds(m, C, N) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const at = (o, x, y, z) => o.localToWorld(units(_v, x, y, z));
  for (const _e of monsterEvents(m, 'breath', 0.9)) { at(p.head, 0, 1.8, 6); for (let i = 0; i < 2; i++) g.fx.emit(_v.x, _v.y, _v.z, sin(m.vyaw || 0) * (0.5 + 0.3 * i), 0.1, cos(m.vyaw || 0) * (0.5 + 0.3 * i), 0xc8dce6, 0.14, 1.1, -0.05); }
  for (const { R } of monsterEvents(m, 'cold', 5 + 8 * bodyOf(m).crack)) { at(p.ice, -10 + 12 * R(), -4 + 16 * R(), -4 + 10 * R()); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, -0.35, (R() - 0.5) * 0.4, CHIPS[(R() * 3) | 0], 0.05 + 0.05 * R(), 1.3, 0.5); }
  for (const { R } of monsterEvents(m, 'runs', 3)) { at(p.sail, (R() - 0.5) * 24, -34, 0); g.fx.emit(_v.x, _v.y, _v.z, 0, -0.3, 0, 0x9fdcf4, 0.05, 0.6, 8); }
  for (const { R } of monsterEvents(m, 'edge', 24 * N.lit, true)) { at(p.pole, 0, AXE.blade + (R() - 0.5) * 13, AXE.edge - 1); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.5, 0.2, (R() - 0.5) * 0.5, CHIPS[(R() * 3) | 0], 0.06 + 0.06 * R(), 0.5, 0.6); }
}
/** The icicle, as it comes off; and the thwarts creak. */
function sounds(m, N) {
  const n = N.own[1] > 0.6 && N.u > 0.43 ? 1 : N.own[0] > 0.6 ? 2 + floor(clamp((N.u - STROKES.from) / STROKES.each + 0.6, 0, 3.4)) : 0;
  if (n && n !== m.creaks) m.game?.audio?.tone?.(n === 1 ? 1500 : 92, n === 1 ? 0.12 : 0.4, n === 1 ? 'triangle' : 'sawtooth', 0.03, n === 1 ? -700 : -26);
  m.creaks = n;
}

function his(m, dt, C, N) {
  wields(m, dt, C, N);
  hangs(m, dt, C);
  shines(m, dt, C, N);
  sheds(m, C, N);
  sounds(m, N);
}

/* ------------------------------------------------------------ and stops ------------------------------------------------------------ */

/** The ice lets go of him; he goes down; he takes the oar; one stroke; and his head goes down on it, and the light. */
export const DONE = { lets: 0.55, kneels: [0.6, 1.15], takes: [1.2, 1.75], reach: [1.75, 2.15], pull: [2.15, 2.75], bows: [2.75, 3.5], stops: [2.7, 3.6], gone: 4.8 };
const REELS = stance({ lean: -0.12, twist: -0.4, turn: -0.1, roll: -0.05, crouch: 0.1, rx: 1.6, ry: 2.3, rz: 1.2, rb: UPRIGHT, ra: 0, lx: -0.4, lz: 1.2, le: -0.5, two: 0, hx: -0.36, hy: 0.3 }, UP);
const DOWN = stance({ lean: 0.24, tip: 0.04, twist: 0, turn: 0, crouch: 0.45, fwd: -0.03, rx: 1.5, ry: 2.3, rz: 1.5, rb: UPRIGHT, ra: 0, two: 0, lx: -0.5, lz: 0.3, le: -0.7, x0: -0.1, z0: 0.36, x1: 0.12, z1: -0.44, hx: 0.24 }, UP);
const TAKES = stance({ lean: 0.2, rx: 0.9, ry: 2.3, rz: 1.8, rb: 0.24, ra: 1.5, rr: 0, two: 1, hx: 0.1 }, DOWN);
const REACHES = stance({ lean: 0.5, rz: 2.3, ra: 1.1, ry: 2.2, hx: -0.16 }, TAKES);
const PULLED = stance({ lean: 0.02, rz: 1.45, ra: 1.8, ry: 2.4, hx: -0.06 }, TAKES);
const STOPS = stance({ lean: 0.46, tip: 0.06, rz: 1.75, ra: 1.6, ry: 1.7, rb: 0.2, hx: 0.5, hz: 0.12 }, TAKES);
export function letsGo(m, dt, u) {
  const { parts: p, root } = m.model;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) m.model.walk.drop = 0;
  if (m.man) m.man.up = 1;
  let pose = mix(STRUCK, REELS, ramp(0.05, 0.45, u));
  for (const [to, when] of [[DOWN, DONE.kneels], [TAKES, DONE.takes], [REACHES, DONE.reach], [PULLED, DONE.pull], [STOPS, DONE.bows]]) pose = mix(pose, to, smooth(ramp(...when, u)));
  const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 14, calm: 0, breaths: 0.8 * (1 - ramp(2.8, 3.3, u)) });
  C.hk = 0;
  C.pace = 0;
  hangCloth(m, dt);
  const N = { ...REST, hold: lerp(9, -1, ramp(...DONE.takes, u)), left: -13, own: NONE, u: 0, s: 0, lit: 1 - ramp(0.5, 1.4, u) };
  const at = m.letGo?.ice && [p.ice.position.clone(), p.ice.quaternion.clone()];
  wields(m, dt, C, N);
  hangs(m, dt, C);
  if (at) { p.ice.position.copy(at[0]); p.ice.quaternion.copy(at[1]); }
  letFall(m, 'ice', p.ice, u, { from: DONE.lets, long: 0.6, to: [-1.9, 0.52, -0.2], turn: [0.3, -0.5, 1.5], over: 0.1, rock: 0.2 });
  const stops = ramp(...DONE.stops, u);
  shines(m, dt, C, N);
  // What was in it goes out of it as it falls.
  for (const k of ['cracksA', 'cracksB', 'cracksC']) p[k].visible = u < DONE.lets + 0.5;
  m.model.fire.color.multiplyScalar((1 - 0.95 * stops) * (1 + 1.2 * ramp(0, 0.4, u) * (1 - ramp(0.6, 1, u))));
  if (stops < 1) sheds(m, C, N);
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: HRODVAR_BONES, burns: true, fists: true, kind: HRODVAR_KIND, skirts: 'skirts', skirtTop: -1,
  hem: { stiff: 50, damp: 6.5, wide: 0.12, long: { shin: 3.4 * U, room: 0.05 } }, gait: { stride: 0.92, lift: 0.11, wide: 0.03 },
  extra(p, hang) {
    p.beard = hang(p.head, BEARD.at, 'beard');
    p.sail = hang(p.body, SAILS.at, 'sail');
    p.ice = hang(p.body, HRODVAR_AT.ice, 'ice');
    p.cracksA = hang(p.ice, [0, 0, 0], 'cracksA');
    p.cracksB = hang(p.elbowL, [0, 0, 0], 'cracksB');
    p.cracksC = hang(p.body, [0, 0, 0], 'cracksC');
    p.pole = hang(p.hip.parent, [CALM.rx * 10, CALM.ry * 10, CALM.rz * 10], 'axe');
    p.chain = hang(p.hip.parent, [0, 0, 0], 'chain');
    p.chain.userData.rises = true;
    for (const k of ['cracksA', 'cracksB', 'cracksC', 'chain']) p[k].visible = false;
  },
};
export function buildHrodvar() {
  const model = buildMan(hrodvarForm(), LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|wakecleave|frostwake|oarsweep|downdrag|bergfall|recover|stagger/;
  p.strikers = [{ node: p.pole, kind: 'blade' }];
  p.bust = p.head;
  model.pole = cornersOf(p.pole);
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
