import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon, spring } from '../../beastMoves.js';
import { stirDrape } from '../../drape.js';
import { clock } from '../../elfRig.js';
import { cornersOf, keyedPose, placeOf, poseFighter } from '../../fighterMoves.js';
import { layHand, placed, wayOf } from '../../handTo.js';
import { plates } from '../../knightRig.js';
import { buildMan, stance, swing } from '../../man.js';
import { groundAt } from '../../manyLegs.js';
import { monsterEvents } from '../../monsterDice.js';
import { plumb } from '../../plumb.js';
import { BAT, HALBERD, HALB_AT, HALB_BONES, HALB_U, halberdForm } from '../halberdForm.js';

/**
 * How a Castle Halberdier goes about it (his body is src/entities/grand/halberdForm.js). He is on the door. He has been on the door for three
 * hundred years, and nobody has come to relieve him.
 *
 * He sets his feet and has it up over his head, and holds it there; and it comes down like the door itself, and he has to pull it out of the floor. Or he
 * sweeps the whole landing with it; or has it under his arm like a lance, and comes. While there is nobody there he nods off on his feet, and was
 * not asleep; puts up his visor to yawn, and it falls shut; knocks the hour on the floor, and listens whether anybody answers; and counts his keys.
 * There is a bat asleep on the beak of his halberd, which comes off it when he fights, and goes back. Struck down, he sits, with his halberd before him to hold
 * on to; he nods, and catches himself; he nods; his visor falls shut, and he is asleep.
 *
 * (Where his right fist has hold of the halberd stands in what are his right arm's channels, rx, ry and rz: tens of units from between his feet. rb is how it points, 0
 * level before him and up below that; ra how far round to his right; rr how it is turned about its own length. re is how far up it from its middle he has hold of it, in
 * tens again. Both his arms go to it.)
 */
const { abs, cos, hypot, max, min, PI, sin } = Math;
const U = HALB_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const pulse = (u, a, long) => (u > a && u < a + long ? sin(((u - a) / long) * PI) : 0);
/** How far below his right fist his left one has hold of the haft, in units. */
const GRIP = -11;
/** (Straight up.) */
const UPRIGHT = -PI / 2;

const CALM = stance({ lean: -0.03, twist: 0, turn: 0, crouch: 0.004, rx: 1.86, ry: -HALBERD.butt / 10, rz: 0.9, re: 0, rb: UPRIGHT, ra: 0, rr: 1.2, lx: 0.02, ly: 0, lz: 0.2, le: -0.34, two: 0, x0: 0.02, z0: 0, x1: -0.02, z1: 0.02, hx: 0 });
/** Across him, as one carries it who means to use it. */
const UP = stance({ lean: 0.12, twist: 0.1, turn: 0.08, crouch: 0.09, rx: 0.31, ry: 3.3, rz: 1.7, re: 0, rb: -0.63, ra: 1.19, rr: -1.45, two: 1, x0: -0.05, z0: 0.22, x1: 0.05, z1: -0.22, hx: 0.04 }, CALM);
/** Both hands on it, and his weight on them. */
const LEANS = stance({ lean: 0.22, tip: 0.05, crouch: 0.03, rx: 0.05, rz: 2.56, two: 1, hx: 0.1, fwd: 0.02 }, CALM);
const at = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

/** He goes down by nods, and is up again all at once; and looks who saw. */
export const NAP = { leans: [0.1, 0.24], nods: [[0.26, 0.36], [0.4, 0.5]], wakes: 0.56, looks: [0.6, 0.7] };
const wakes = (u) => ramp(NAP.wakes, NAP.wakes + 0.018, u);
const dozing = (u) => (0.5 * ramp(...NAP.nods[0], u) - 0.14 * pulse(u, NAP.nods[0][1], 0.05) + 0.5 * ramp(...NAP.nods[1], u)) * (1 - wakes(u));
/** His hand is at his visor, and it is up; and he has let go of it; and that is how it stays up. */
export const YAWN = { hand: [0.1, 0.22], lifts: [0.24, 0.34], yawns: [0.36, 0.44, 0.56, 0.62], lets: [0.36, 0.44], falls: 0.67 };
const yawns = within(...YAWN.yawns);
const lifted = (u) => ramp(...YAWN.lifts, u) * (u < YAWN.falls ? 1 : 0);
/** Three knocks; he calls it; and has a hand to where his ear is. */
export const HOUR = { knocks: [0.31, 0.38, 0.45], calls: [0.49, 0.52, 0.58, 0.61], hears: [0.63, 0.69, 0.79, 0.88] };
const calls = within(...HOUR.calls);
const hears = within(...HOUR.hears);
/** How high the foot of it is: up slowly, and down at once. */
const knocks = (u) => { for (const k of HOUR.knocks) if (u > k - 0.07 && u <= k) { const v = (u - k + 0.07) / 0.07; return v < 0.76 ? smooth(v / 0.76) : 1 - ((v - 0.76) / 0.24) ** 2; } return 0; };
/** The ring is in his hand; before his visor; and on his belt again. */
export const KEYS = { takes: [0.1, 0.2], up: [0.22, 0.34], shakes: [0.4, 0.48, 0.56], down: [0.68, 0.8], lets: [0.82, 0.9] };
const shown = within(...KEYS.up, ...KEYS.down);

/**
 * It is not to go through him on its way: how far off the straight line it goes as it is taken up, as it comes down, and as he has it back before him (tens of units to
 * his right, up and out before him; and how it is pointed).
 */
export const ROUNDS = {
  overhead: [[-0.2, -0.25, 0.14, -0.12], [0.35, 0.31, 1.06, 0.27], [0.3, 0.67, 1.45, -1.41]],
  side: [[-0.1, -0.21, 0.39, -0.03], [0.25, 0.37, 0.26, -0.02], [0.22, 0.98, 0.69, -1.71]],
  lunge: [[0.38, 0.17, 0.88, -0.87], [0.47, -0.15, 0.06, 0.07], [0.09, 0.08, 0.88, -1.28]],
};
const HOW = { swing: 0.19, late: -0.03, past: 0.03, hold: 0.42, back: 0.48 };
export const HALB_KIND = {
  calm: CALM, up: UP, leans: LEANS, plain: ['overhead', 'side', 'lunge'],
  run: { lean: 0.24, crouch: 0.06, rz: 1.75, rb: -0.9 },
  habits: [
    ({ into: u }) => { const k = ramp(...NAP.leans, u) * (1 - 0.6 * wakes(u)); const d = dozing(u); const w = wakes(u) * (1 - ramp(0.72, 0.8, u)); const looks = 0.62 * pulse(u, NAP.looks[0], 0.09) - 0.62 * pulse(u, NAP.looks[1], 0.09); return { ...at(LEANS, k), lean: lerp(CALM.lean, 0.2 + 0.12 * d, k) - 0.06 * w, hx: 0.1 * k + 0.6 * d - 0.16 * w, hz: 0.16 * d, crouch: 0.004 + 0.03 * k + 0.09 * d, hy: looks, roll: 0.05 * d }; },
    ({ into: u }) => { const y = yawns(u); const hand = within(...YAWN.hand, ...YAWN.lets)(u); return { lean: CALM.lean - 0.16 * y, hx: -0.34 * y + 0.12 * hand + 0.2 * pulse(u, YAWN.falls, 0.06), jaw: 0.5 * y, crouch: 0.004 - 0.012 * y, lz: 0.2 + 0.7 * y, lx: 0.02 + 0.5 * y, le: -0.34 - 1.3 * y, hz: 0.12 * pulse(u, YAWN.yawns[1], 0.2) }; },
    ({ into: u }) => { const c = calls(u); const h = hears(u); return { hx: -0.16 * c + 0.1 * h, jaw: 0.46 * c * (0.7 + 0.3 * sin(u * 150)), lean: CALM.lean - 0.07 * c + 0.14 * h, hy: -0.55 * h, hz: 0.24 * h, twist: -0.12 * h, side: -0.02 * h }; },
    ({ into: u }) => { const k = shown(u); let nod = 0; for (const a of KEYS.shakes) nod += pulse(u, a, 0.06); return { hx: 0.3 * k + 0.14 * nod * k, hy: 0.2 * k, lean: lerp(CALM.lean, 0.06, k), hz: 0.12 * k }; },
  ],
  blows: {
    // Up; and there it is, for anybody to see; and down it comes.
    overhead: [
      stance({ lean: -0.17, tip: -0.05, twist: -0.07, turn: 0.02, crouch: 0.02, fwd: -0.05, rx: 0.37, ry: 5.74, rz: 1.06, re: 0.04, rb: -2.24, ra: 0.02, rr: 0, two: 1, x0: -0.08, z0: 0.3, x1: 0.08, z1: -0.24, hx: -0.1 }, UP),
      stance({ lean: 0.75, tip: 0.24, twist: -0.2, turn: 0.06, crouch: 0.24, fwd: 0.08, rx: 0.92, ry: 2.05, rz: 3.19, re: -0.82, rb: 0.54, ra: -0.28, rr: 0, two: 1, x0: -0.1, z0: 0.46, x1: 0.1, z1: -0.34, hx: 0.05 }, UP), HOW,
    ],
    // From one wall to the other.
    side: [
      stance({ lean: 0.19, twist: 0.79, turn: 0.37, crouch: 0.14, fwd: -0.05, rx: 1.06, ry: 2.75, rz: 1.46, re: 0.23, rb: 0.17, ra: 2.09, rr: -1.57, two: 1, x0: -0.12, z0: 0.28, x1: 0.12, z1: -0.24, hx: 0.04 }, UP),
      stance({ lean: 0.41, tip: 0.1, twist: -0.79, turn: -0.4, crouch: 0.2, fwd: 0.04, rx: -1.25, ry: 2.83, rz: 3.06, re: -0.47, rb: 0.45, ra: -1.47, rr: -1.57, two: 1, x0: -0.14, z0: 0.2, x1: 0.14, z1: 0.06, hx: 0.04 }, UP), { swing: 0.21, late: 0.04, past: 0.12, hold: 0.3, back: 0.6 },
    ],
    // Under his arm, and all of him behind it.
    lunge: [
      stance({ lean: 0.07, twist: 0.64, turn: 0.36, crouch: 0.17, fwd: -0.14, rx: 1.53, ry: 2.63, rz: -0.94, re: 0.2, rb: -0.19, ra: -0.4, rr: 0.9, two: 0, lx: -1.25, ly: 0, lz: 0.24, le: -0.5, x0: -0.06, z0: 0.3, x1: 0.1, z1: -0.34, hx: 0.06 }, UP),
      stance({ lean: 0.46, tip: 0.2, twist: -0.54, turn: -0.25, crouch: 0.25, fwd: 0.19, rx: 0.88, ry: 2.51, rz: 3.2, re: -0.14, rb: -0.01, ra: 0, rr: 0.9, two: 0, lx: 0.7, ly: 0, lz: 0.4, le: -0.6, x0: -0.08, z0: -0.44, x1: 0.08, z1: 0.62, hx: 0.02 }, UP), { swing: 0.15, late: 0.01, past: 0.05, hold: 0.36, back: 0.55 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.3, turn: 0.12, crouch: 0.12, fwd: -0.06, rx: 1.5, ry: 2.9, rz: 0.7, rb: -1.2, ra: 0.9, rr: -0.4, two: 0, lx: -0.7, lz: 0.9, le: -0.8, z0: 0.16, z1: -0.34, hx: -0.2, hy: 0.3, hz: 0.2, jaw: 0.3 }, CALM),
  beat: { breaths: 2.4, every: 8, slouch: 0.04 },
  each(m, dt, C, s, wind, blow) {
    const B = postOf(m);
    const own = habitsOf(m);
    const u = C.into ?? 0;
    const does = { s, wind, blow, own, u };
    B.up = m.man?.up || 0;
    wields(m, dt, C, does);
    hands(m, does);
    visors(m, dt, C, does);
    hangs(m, dt, C, does);
    flits(m, C, smooth(clamp(B.up * 1.3, 0, 1)));
    lights(m, dt, C, does);
    sheds(m, C, does);
  },
  fall: { way: 1, first: Infinity, down: 1.5, gone: 5.2, drop: null },
  sees: (m, dt, u) => dozes(m, dt, u),
};
const habitsOf = (m) => HALB_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
/** What he keeps from one frame to the next. */
const postOf = (m) => (m.post ||= { up: 0, visor: { x: 0, v: 0 }, sway: { x: { x: 0, v: 0 }, z: { x: 0, v: 0 } }, lit: 0.9, was: 0, shook: 0, stands: 1, knocked: -1 });

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const to = (o, x, y, z) => o.set(x * U, y * U, z * U);

/* ------------------------------ his halberd, and his hands ------------------------------ */

const REACH = (HALB_BONES.arm + HALB_BONES.grip) * 0.98 * U;
const shoulder = (m, k, out) => out.setFromMatrixPosition(placeOf(m.model.parts[`arm${k}`], m.model.root, _m));
/** A place on the haft, `y` units up from its middle. */
const upHaft = (m, y, out) => { const { pole } = m.model.parts; return to(out, 0, y, 0).applyQuaternion(pole.quaternion).add(pole.position); };
/** Turned as his channels have it. */
const pointed = (sp, more, out) => out.setFromAxisAngle(Y, sp.ra).multiply(_r.setFromAxisAngle(X, sp.rb + more - UPRIGHT)).multiply(_r.setFromAxisAngle(Y, sp.rr));

const STRAIGHT = [0, 0, 0, 0];
function roundAbout(blow, s, wind) {
  const { hold, back } = HALB_KIND.blows[blow][2];
  const [up, down, home] = ROUNDS[blow];
  if (s < -0.22) { const k = max(0, sin(ramp(-wind, -0.22, s) * PI)); return up.map((v) => v * k); }
  if (s < 0) { const k = within(-0.22, -0.12, -0.1, 0)(s); return down.map((v) => v * k); }
  const k = within(hold, hold + back * 0.42, hold + back * 0.68, hold + back)(s);
  return home.map((v) => v * k);
}
function wields(m, dt, C, { s, own, u, blow, wind }) {
  const B = postOf(m);
  const { fighter: F, parts: p } = m.model;
  const { sp } = m.fighting;
  const { pole } = p;
  const hurt = clamp(C.hk || 0, 0, 1);
  // It stands on the floor beside him while nobody is there; and as he goes his round he takes it with him as one does a staff.
  B.stands = lerp(B.stands, s == null && !(hurt > 0) && m.state !== 'stagger' ? 1 - B.up : 0, soon(dt, 9));
  const goes = smooth(clamp(C.pace * 1.6, 0, 1));
  const floor = (m.model.walk.drop || 0) / (m.baseScale || 1);
  const lift = 2.6 * goes * (1 - max(0, cos(C.a)) ** 6) + 4.4 * own[2] * knocks(u) + 2.2 * own[0] * (pulse(u, NAP.leans[0], NAP.leans[1] - NAP.leans[0]) + pulse(u, 0.72, 0.1));
  const [ox, oy, oz, op] = s == null ? STRAIGHT : roundAbout(blow, s, wind);
  to(pole.position, (sp.rx + ox) * 10, (sp.ry + oy) * 10, (sp.rz + oz) * 10);
  // His chest is not quite where his stance alone would have it, for he breathes and goes; and what he holds goes with that.
  placed(m, p.body, _a, 0, 12 * U, 0).sub(_b.set(F.at.x + sp.side * F.H, F.at.y - sp.crouch * F.H + (HALB_BONES.waist + 12 * cos(sp.lean)) * U, F.at.z + sp.fwd * F.H + 12 * U * sin(sp.lean)));
  const free = 1 - smooth(clamp(B.stands, 0, 1));
  pole.position.addScaledVector(_a, free);
  // (Between the one and the other it goes before his knees.)
  const over = max(sin(free * PI), sin(smooth(clamp(B.up, 0, 1)) * PI)) * (s == null ? 1 : 0);
  pole.position.y += 11 * U * over;
  pole.position.z += 8 * U * over;
  pole.position.y += (floor + 0.012 + lift * U) * (1 - free);
  pole.position.z += goes * (1 - free) * 1.6 * U * sin(C.a);
  if (hurt > B.shook + 0.2) { B.sway.x.v -= 3.6 * free; B.sway.z.v += 3 * free; }
  B.shook = hurt;
  pointed(sp, op - 0.6 * over, pole.quaternion).premultiply(_q.setFromAxisAngle(X, clamp(spring(B.sway.x, 0, 120, 11, dt), -0.4, 0.4))).premultiply(_q.setFromAxisAngle(Z, clamp(spring(B.sway.z, 0, 120, 11, dt), -0.4, 0.4)));
  // No further off than he can reach with either hand.
  const slip = 10 * sp.re + 11 * own[0];
  const two = smooth(clamp(sp.two, 0, 1));
  const left = lerp(10 * sp.re + GRIP, 7.2, own[0]);
  for (let i = 0; i < 2; i++) for (const [k, y, w] of [['L', left, two], ['R', slip, 1]]) {
    const over = upHaft(m, y, _a).sub(shoulder(m, k, _b)).length() - REACH;
    if (over > 0 && w > 0.5) pole.position.addScaledVector(_a.normalize(), -over);
  }
  // Nor in the floor, but for once.
  const sunk = blow === 'overhead' && s != null ? 1.7 * U * ramp(-0.04, 0, s) * (1 - ramp(HOW.hold, HOW.hold + 0.12, s)) : 0;
  let low = Infinity;
  for (const v of m.model.pole) low = min(low, _a.copy(v).applyQuaternion(pole.quaternion).y);
  pole.position.y = max(pole.position.y, floor + 0.01 - sunk - low);
  grips(m, 'R', slip, 1);
  grips(m, 'L', left, two);
}
/** His fist round the haft `y` units up from the middle of it, `w` of the way. */
function grips(m, k, y, w, out = 0.5) {
  if (w < 0.002) return;
  _p.set(0, 1, 0).applyQuaternion(m.model.parts.pole.quaternion);
  upHaft(m, y, _a);
  _d.copy(_a).sub(shoulder(m, k, _b));
  _d.addScaledVector(_p, -_d.dot(_p)).normalize();
  _c.crossVectors(_d, _p).multiplyScalar(k === 'R' ? 1 : -1);
  layHand(m, k, _a, _d, _c, w, 0, out);
}
/** By habits: at his visor; behind where his ear is; and with the keys in it. */
function hands(m, { own, u }) {
  const { root, parts: p } = m.model;
  const visor = own[1] * within(...YAWN.hand, ...YAWN.lets)(u);
  if (visor > 0.002) layHand(m, 'L', placed(m, p.visor, _a, -2.4 * U, -5.6 * U, 6.6 * U), wayOf(m, p.head, _d, 0.5, 0.75, -0.2), wayOf(m, p.head, _p, 0.2, 0.2, -1), smooth(visor), 0, 0.7);
  const ear = own[2] * hears(u);
  if (ear > 0.002) layHand(m, 'L', placed(m, p.head, _a, -7.8 * U, 6.4 * U, 3.4 * U), wayOf(m, p.head, _d, 0.3, 1, 0), wayOf(m, p.head, _p, 0.3, 0, 1), smooth(ear), 0, 0.9);
  /* The keys. */
  const has = own[3] * within(KEYS.takes[1] - 0.01, KEYS.takes[1], KEYS.lets[0], KEYS.lets[0] + 0.01)(u);
  const reach = own[3] * within(...KEYS.takes, ...KEYS.lets)(u);
  p.keys.position.set(...HALB_AT.keys).multiplyScalar(U);
  if (reach < 0.002) return;
  placeOf(p.hip, root, _m);
  _b.copy(p.keys.position).applyMatrix4(_m);
  const k = shown(u);
  _c.copy(_b).lerp(to(_v, -3.4, 47, 15.5), k).z += sin(k * PI) * 4 * U;
  layHand(m, 'L', _a.copy(_c), _d.set(0.3, lerp(-1, 0.6, k), lerp(0.3, 0.5, k)), _p.set(1, 0, -0.4), smooth(reach), 0, 0.6);
  if (has > 0.002) p.keys.position.lerp(_v.setFromMatrixPosition(placeOf(p.handL, root, _n)).applyMatrix4(_m.invert()), has);
}

/* ------------------------------ what hangs on him, or shuts ------------------------------ */

/** How far his visor goes up. */
const OPEN = -1.24;
function visors(m, dt, C, { s, blow, own, u }) {
  const B = postOf(m);
  const { visor } = m.model.parts;
  const hurt = clamp(C.hk || 0, 0, 1);
  if (hurt > B.was + 0.2) B.visor.v -= 7;
  B.was = hurt;
  if (blow === 'overhead' && s >= 0 && s < 0.2 && B.landed !== m.stateN) { B.landed = m.stateN; B.visor.v -= 6; }
  const up = own[1] * lifted(u);
  // He puts it up with his hand; it comes down by itself, and jumps.
  if (up > 0.01) { B.visor.x = OPEN * up; B.visor.v = 0; } else shuts(B.visor, dt);
  visor.rotation.x = B.visor.x;
}
/** It falls on its pins, and claps to. */
function shuts(V, dt) {
  for (let left = dt; left > 0; left -= 1 / 120) {
    const h = min(left, 1 / 120);
    V.v += (30 * max(0.35, cos(V.x)) - V.v * 0.6) * h;
    V.x = clamp(V.x + V.v * h, OPEN, 0.001);
    if (V.x >= 0) { V.x = 0; V.v = V.v > 1.2 ? -V.v * 0.32 : 0; } else if (V.x <= OPEN) V.v = max(V.v, 0);
  }
}
const CAPS = 0.42;
function hangs(m, dt, C, { own, u, down = 0 }) {
  const p = m.model.parts;
  const [fb, lr] = plates(m, dt, C);
  // (The caps of his shoulders are as big as his head: they go no further up than to his ears.)
  for (const cap of [p.capL, p.capR]) { const a = 2 * Math.acos(clamp(abs(cap.quaternion.w), 0, 1)); if (a > CAPS) cap.quaternion.slerp(_q.identity(), 1 - CAPS / a); }
  const t = clock(m);
  const head = p.head.rotation.x + p.body.rotation.x + p.hip.rotation.x;
  swing(m, 'plume', p.plume, dt, { x: clamp(fb * 1.4 - head * 0.7 + 0.03 * sin(t * 1.3), -0.7, 0.9), z: lr * 1.4 - p.head.rotation.z * 0.7, stiff: 60, damp: 5 });
  let shake = 0;
  for (const a of KEYS.shakes) shake += pulse(u, a, 0.06);
  plumb(m, 'keys', p.keys, dt, { x: fb * 0.8 + 1.4 * down + own[3] * shake * 0.7 * sin(u * 260), z: lr * 1.6 + own[3] * shake * 0.4 * sin(u * 210), low: -1.6, high: 1.6, stiff: 90, damp: 4.5 });
  // Held up, they are turned to be looked at.
  p.keys.quaternion.multiply(_q.setFromAxisAngle(Y, 1.2 * own[3] * shown(u)));
  hems(m, down);
}
/** The tabard is as long as there is room for over the floor. */
const hems = (m, down) => { const { fighter: F, parts: p } = m.model; const k = lerp(clamp((F.base.position.y / U - 0.6) / 23.6, 0.4, 1), 1, down); p.skirts.scale.y = k; p.tail.scale.y = k; };

/* ------------------------------ the bat ------------------------------ */

/** Head down on the beak of his halberd; or `k` of the way to going round him. */
const ROUND = { r: 19, y: 69, speed: 2.1 };
function flits(m, C, k, perch = null) {
  const { parts: p } = m.model;
  const { bat } = p;
  const t = clock(m) + (m.dead ? m.deadT || 0 : 0);
  if (perch) _c.copy(perch); else placed(m, p.pole, _c, ...HALBERD.perch.map((v) => v * U));
  // Asleep, it stirs a little; and holds on.
  const [ax, az] = [0.05 * sin(t * 1.1) + 0.12 * (C?.pace || 0) * sin((C?.a || 0) * 2), 0.04 * sin(t * 0.83 + 1)];
  _q.setFromAxisAngle(Y, 0.9).multiply(_r.setFromAxisAngle(Z, PI + az)).multiply(_r.setFromAxisAngle(X, ax));
  _a.set(0, BAT.feet * U, 0).applyQuaternion(_q).add(_c);
  const a = t * ROUND.speed + (m.phase || 0);
  const flap = sin(t * 15);
  if (k > 0.001) {
    to(_b, ROUND.r * cos(a), ROUND.y + 3 * sin(t * 1.7) + 0.8 * flap, ROUND.r * sin(a) * 0.9);
    _a.lerp(_b, k).y += 6 * U * sin(k * PI);
    _q.slerp(_r.setFromAxisAngle(Y, -a).multiply(_n2.setFromAxisAngle(Z, 0.34)), smooth(clamp(k * 2.4, 0, 1)));
  }
  bat.position.copy(_a);
  bat.quaternion.copy(_q);
  const open = smooth(clamp(k * 3, 0, 1));
  for (const [w, s] of [[p.batwingL, -1], [p.batwingR, 1]]) {
    w.rotation.set(0, lerp(-s * 1.3, 0, open), s * open * (0.12 + 0.75 * flap));
    w.scale.x = lerp(0.5, 1, open);
  }
}
const _n2 = new Quaternion();

/* ------------------------------ his eyes, and the floor ------------------------------ */

function lights(m, dt, C, { s, wind, own, u }) {
  const B = postOf(m);
  const coil = s == null ? 0 : s < 0 ? ramp(-wind, -0.08, s) : 1 - ramp(0, 0.35, s);
  const shut = max(own[0] * ramp(0.24, 0.3, u) * (1 - wakes(u)), own[1] * yawns(u) * 0.8);
  B.lit = lerp(B.lit, (0.86 + 0.14 * B.up + 0.4 * coil + 0.06 * sin(clock(m) * 1.3)) * (1 - 0.9 * shut), soon(dt, 16));
  m.model.fire.color.setScalar(max(0.05, B.lit));
}
const SPARKS = [0xf8faff, 0xccd4e4, 0xffb870];
function sheds(m, C, { s, blow, own, u }) {
  const g = m.game;
  if (!g?.fx) return;
  const B = postOf(m);
  const { pole } = m.model.parts;
  // The foot of it on the floor: three times.
  const n = own[2] > 0.5 ? HOUR.knocks.filter((k) => u >= k).length : 0;
  if (n > B.knocked && B.knocked >= 0) { pole.localToWorld(to(_v, 0, HALBERD.butt, 0)); g.fx.dust?.(_v.x, m.y, _v.z, 5, 0.9, 0x8a8490); }
  B.knocked = n;
  if (s == null || s < 0 || s > 0.3 || m.struckAt === m.stateN) return;
  m.struckAt = m.stateN;
  pole.localToWorld(blow === 'lunge' ? to(_v, 0, HALBERD.point - 1, 0) : to(_v, 0, HALBERD.mid, HALBERD.edge - 1));
  _v.y = max(_v.y, m.y + 0.12);
  g.fx.burst?.(_v.x, _v.y, _v.z, SPARKS, blow === 'overhead' ? 18 : 9, blow === 'overhead' ? 4 : 2.6, 0.07, 0.4);
  if (blow !== 'overhead') return;
  g.fx.dust?.(_v.x, m.y, _v.z, 14, 2, 0x8a8490);
  g.vfx?.crack?.(_v.x, _v.z, 1.5, 0x1a1420, 1.6);
}

/* ------------------------------ off duty ------------------------------ */

/** By seconds since: his halberd stands before him; he is on the floor; he nods, and is awake; and nods; his visor is shut; his eyes are; and the bat is back. */
export const END = { plants: 0.4, sits: [0.6, 1.45], nods: [1.75, 2.3], wakes: 2.42, again: [2.8, 3.5], shuts: 3.56, out: [3.5, 3.72], bat: [3.4, 4.4] };
/** Where the foot of it is on the floor before him, and how deep in that. */
const POLE = { x: 0.6, z: 14.4, deep: 1.6, turn: 0.7 };
const HIT = stance({ lean: -0.22, twist: 0.26, turn: 0.1, crouch: 0.08, fwd: -0.05, z0: 0.14, z1: -0.26, hx: -0.24, hy: 0.2, jaw: 0.4 }, CALM);
const HOLDS = stance({ lean: 0.34, tip: 0.1, crouch: 0.14, fwd: -0.06, x0: -0.05, z0: 0.12, x1: 0.05, z1: 0, hx: 0.2 }, CALM);
const SITS = stance({ lean: 0.34, tip: -0.12, crouch: 0.752, fwd: -0.21, x0: -0.2, z0: 0.34, x1: 0.2, z1: 0.36, hx: 0.06 }, CALM);
const NODS = stance({ lean: 0.5, hx: 0.62, hz: 0.1 }, SITS);
const WAKES = stance({ lean: 0.3, hx: -0.12, hy: 0.24 }, SITS);
const SLEEPS = stance({ lean: 0.56, hx: 0.7, hz: 0.2, roll: 0.05 }, SITS);
const LAST = [[0, null, 'io'], [0.12, HIT, 'out'], [0.26, HIT, 'io'], [END.sits[0], HOLDS, 'io'], [END.sits[1], SITS, 'in'], [END.nods[0], SITS, 'io'], [END.nods[1], NODS, 'in'], [END.wakes, WAKES, 'out'], [END.again[0], WAKES, 'io'], [END.again[1], SLEEPS, 'in']];
const floorAt = (m, x, z) => { to(_v, x, 0, z); m.obj.localToWorld(_v); return (groundAt(m, _v.x, _v.z) - m.obj.position.y) / (m.obj.scale.y || 1); };
function dozes(m, dt, u) {
  const B = postOf(m);
  const { root, parts: p, fighter: F, walk: W } = m.model;
  const g = m.game;
  const once = (key, when) => u >= when && !B[key] && (B[key] = true);
  if (!B.stood) {
    B.stood = { ...m.fighting?.sp || CALM };
    // It is let go of where it is, and is upright before him in no time.
    m.obj.attach(p.pole);
    B.from = { at: p.pole.position.clone(), q: p.pole.quaternion.clone() };
    B.visor.v = -13;
  }
  // What the last blow did to him is over as he goes down.
  for (const [o, k] of [[root.rotation, 'x'], [root.rotation, 'z'], [root.position, 'x']]) o[k] *= max(0, 1 - dt * 12);
  const T = keyedPose(LAST, B.stood, u, 0.55, 0.55);
  T.two = 0;
  const C = poseFighter(m, dt, T, { t: m.t, rate: 60, calm: 0, breaths: 0 });
  C.hk = 0;
  C.pace = 0;
  /* The halberd. */
  const k = smooth(clamp(u / END.plants, 0, 1));
  const floor = floorAt(m, POLE.x, POLE.z);
  to(p.pole.position, POLE.x, -HALBERD.butt - POLE.deep, POLE.z).y += floor;
  p.pole.position.lerp(B.from.at, 1 - k).y += 5 * U * sin(k * PI);
  p.pole.quaternion.copy(B.from.q).slerp(_q.setFromAxisAngle(Y, POLE.turn), k);
  /* Both his hands on it, and down it. */
  const down = ramp(...END.sits, u);
  const held = smooth(clamp((u - 0.1) / 0.3, 0, 1));
  const high = lerp(33, 20.4, smooth(down)) - 1.2 * ramp(...END.again, u);
  // (In the model as his body is in it, which has gone down a little under him.)
  p.pole.position.sub(root.position);
  grips(m, 'R', high + HALBERD.butt + POLE.deep, held, 0.55);
  grips(m, 'L', high - 4.2 + HALBERD.butt + POLE.deep, held, 0.55);
  p.pole.position.add(root.position);
  /* What is on him. */
  if (u < END.shuts) { if (B.visor.v < 0 || B.visor.x < 0) { if (u < 0.2) shuts(B.visor, dt); } B.visor.x = lerp(B.visor.x, OPEN * 0.62, u < 0.12 ? 0 : soon(dt, 14)); } else { if (once('falls', END.shuts)) B.visor.v = 0; shuts(B.visor, dt); }
  p.visor.rotation.x = B.visor.x;
  hangs(m, dt, C, { own: [0, 0, 0, 0], u: 0, down: smooth(down) });
  lies(m, dt, smooth(down));
  flits(m, C, max(1 - ramp(...END.bat, u), 0) * smooth(clamp(B.up * 1.3 + u * 3, 0, 1)), to(_w, ...HALBERD.perch).applyQuaternion(p.pole.quaternion).add(p.pole.position).sub(root.position));
  m.model.fire.color.setScalar(max(0.02, B.lit * (1 - 0.75 * ramp(END.nods[0], END.nods[1], u) * (1 - ramp(END.wakes - 0.08, END.wakes, u))) * (1 - ramp(...END.out, u))));
  if (once('planted', END.plants)) { p.pole.localToWorld(to(_v, 0, HALBERD.butt, 0)); g?.fx?.dust?.(_v.x, m.y, _v.z, 7, 1.2, 0x8a8490); }
  if (once('sat', END.sits[1] - 0.05)) { p.hip.getWorldPosition(_v); g?.fx?.dust?.(_v.x, m.y, _v.z, 16, 2, 0x8a8490); g?.shake?.(0.06); }
  for (const { R } of monsterEvents(m, 'dust', 6, u > END.sits[1] && u < END.sits[1] + 0.5)) { p.hip.getWorldPosition(_v); g?.fx?.dust?.(_v.x + R() - 0.5, m.y, _v.z + R() - 0.5, 1, 0.6, 0x8a8490); }
  for (const d of F.drapes) { stirDrape(d, dt, { limbs: W.legs, fwd: 0, open: 0 }); for (let i = 5; i < d.mesh.morphTargetInfluences.length; i++) d.mesh.morphTargetInfluences[i] *= 1 - down; }
  return { over: 0, give: down, limp: 0 };
}
/** The front of his tabard lies on the floor before him, and the back of it behind. */
function lies(m, dt, k) {
  const { parts: p, root } = m.model;
  if (k < 0.001) return;
  _q.setFromRotationMatrix(_m.extractRotation(placeOf(p.hip, root, _n))).invert();
  _v.setFromMatrixPosition(_n);
  for (const [o, s] of [[p.skirts, 1], [p.tail, -1]]) {
    // The inside of it is 6 out from where it is hung: it goes down by that, and by how high he sits. And as he goes down it goes out before him, with the end of it on the floor.
    const drop = (_v.y / U + 4.8) * k;
    const long = 26 * o.scale.y;
    const out = Math.acos(clamp((_v.y / U - drop - 0.5) / hypot(long, 6), -1, 1)) - Math.atan2(6, long);
    o.quaternion.copy(_q).multiply(_r.setFromAxisAngle(X, -s * clamp(max((PI / 2) * k, out), 0, PI / 2)));
    _a.set(0, -drop * U, 0);
    o.position.copy(_a.applyQuaternion(_q));
  }
}

/* ------------------------------ put together ------------------------------ */

const FLAP = { stiff: 52, damp: 6 };
const LOOK = {
  unit: U, bones: HALB_BONES, burns: true, fists: true, kind: HALB_KIND, skirts: 'skirts', skirtTop: -1.5, hem: FLAP, jaw: HALB_AT.jaw,
  cloths: { tail: { ...FLAP, top: -1.5, behind: true } }, gait: { stride: 0.94, lift: 0.1, wide: 0.02 },
  extra(p, hang) {
    for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
      const mine = ([x, y, z]) => [x * s, y, z];
      p[`cap${k}`] = hang(p.body, mine(HALB_AT.pauldron), `pauldron${k}`);
      p[`tas${k}`] = hang(p.hip, mine(HALB_AT.tasset), `tasset${k}`);
    }
    p.tail = hang(p.hip, [0, 0, 0], 'tail');
    p.visor = hang(p.head, HALB_AT.visor, 'visor');
    p.plume = hang(p.head, HALB_AT.plume, 'plume');
    p.keys = hang(p.hip, HALB_AT.keys, 'keys');
    p.pole = hang(p.hip.parent, [CALM.rx * 10, CALM.ry * 10, CALM.rz * 10], 'halberd');
    p.bat = hang(p.hip.parent, [0, 60, 0], 'bat');
    for (const [s, k] of [[-1, 'L'], [1, 'R']]) p[`batwing${k}`] = hang(p.bat, [BAT.wing[0] * s, BAT.wing[1], BAT.wing[2]], `batwing${k}`);
  },
};
export function buildCastleHalberd() {
  const model = buildMan(halberdForm(), LOOK);
  model.fire.toneMapped = false;
  model.parts.strikers = [{ node: model.parts.pole, kind: 'blade' }];
  model.pole = cornersOf(model.parts.pole);
  // For a picture of him as he is built: at his post, with it on the floor beside him.
  const still = { model, obj: model.root, yaw: 0, avx: 0, avz: 0, phase: 0, t: 0, fighting: { sp: CALM, sag: { x: 0, v: 0 } } };
  const calm = { hk: 0, pace: 0, a: 0, into: 0 };
  wields(still, 0, calm, { s: null, blow: null, own: [0, 0, 0, 0], u: 0 });
  for (let i = 0; i < 40; i++) hangs(still, 0.05, calm, { own: [0, 0, 0, 0], u: 0 });
  flits(still, calm, 0);
  return model;
}
