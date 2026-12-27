import { Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { MAGMA } from '../data/magmaLord.js';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { clock } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { CIN_U, DOOR_Z, FLUE_AT, FLUE_TOP, HANDLE_AT, WARDEN_AT, WARDEN_BONES, furnaceWardenForm } from './furnaceWardenForm.js';
import { buildMan, stance } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';

/**
 * How Skorr, the Furnace Warden, goes about it (his body is src/entities/furnaceWardenForm.js). He is a stove that walks: every step
 * goes down through the plates of him and the door in his belly knocks on its latch. He tends his fire, knocks the columns of the maul tight with his fist,
 * and blows out his flues; when he brings the maul down the door flies open and lets the fire out over whoever is before him. The hoops
 * are all that hold him together, and when he is beaten they go one after another.
 */
const { sin, cos, max, min, abs, hypot, PI } = Math;
const U = CIN_U;
const [HEAD_AT, REACH, THICK] = WARDEN_AT.maul;

const CALM = stance({ lean: 0.1, twist: 0.08, turn: 0.04, crouch: 0.03, rx: -0.02, ry: 0.05, rz: 0.23, re: -0.85, rb: -0.43, ra: 0.42, rr: 0.24, lx: 0.17, ly: 0.38, lz: 0.35, le: -0.55, x0: -0.08, z0: 0.06, x1: 0.08, z1: -0.06, hx: 0.04, jaw: 0.04 });
const UP = stance({ lean: 0.26, twist: 0.26, turn: 0.14, crouch: 0.1, rx: -0.3, ry: -0.5, rz: 0.42, re: -1, rb: -0.35, ra: 0.73, rr: 0.01, lx: 0.41, ly: 0.16, lz: 0.8, le: -1.57, x0: -0.1, z0: 0.2, x1: 0.1, z1: -0.2, hx: -0.06, hy: -0.16, jaw: 0.14 }, CALM);

/* What he gets up to, by how far into it he is, 0 to 1. */
/** He takes the door by its handle, looks in, and shuts it hard. */
const SHUT = 0.76;
const minds = { hold: (u) => ramp(0.12, 0.26, u) * (1 - ramp(SHUT + 0.03, 0.9, u)), open: (u) => ramp(0.28, 0.44, u) * (1 - ramp(SHUT - 0.06, SHUT, u) ** 2) };
/** His fist on the end of the maul, three times. */
const KNOCKS = [0.36, 0.5, 0.66];
const knock = (u) => KNOCKS.reduce((k, at) => max(k, ramp(at - 0.1, at - 0.05, u) * (1 - ramp(at - 0.03, at, u))), 0);
const hits = (u) => KNOCKS.findIndex((at) => u >= at && u < at + 0.05);
/** The breath he takes, and how it goes up the flue. */
const draws = (u) => ramp(0.2, 0.42, u) * (1 - ramp(0.44, 0.5, u));
const roars = (u) => ramp(0.44, 0.5, u) * (1 - ramp(0.68, 0.84, u));
/** One foot, and the floor under it. */
const STAMP = [0.42, 0.64];
const lifts = (u) => STAMP.reduce((k, at) => max(k, ramp(at - 0.14, at - 0.05, u) * (1 - ramp(at - 0.035, at, u))), 0);
const stamped = (u) => STAMP.findIndex((at) => u >= at && u < at + 0.05);

/** The maul held across before him, where his other fist can come at it. */
const BEFORE_HIM = { lean: 0.1, rx: 0.23, ry: -0.15, rz: 0.27, re: -1.09, rb: -0.52, ra: -0.54, rr: 1.44 };

export const WARDEN_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.42, twist: 0.22, crouch: 0.08, hx: -0.1 },
  habits: [
    (C) => { const k = minds.open(C.into); return { lean: 0.08 - 0.05 * k, crouch: 0.03, twist: 0.12, hx: 0.42, hy: -0.12 + 0.2 * k, jaw: 0.1 + 0.2 * k }; },
    (C) => { const k = knock(C.into); return { ...BEFORE_HIM, twist: -0.24 + 0.14 * k, hx: 0.3, hy: 0.06, jaw: 0.06 + 0.1 * k }; },
    (C) => { const [d, r] = [draws(C.into), roars(C.into)]; return { lean: 0.1 + 0.12 * d - 0.22 * r, crouch: 0.03 + 0.06 * d, hx: 0.04 + 0.24 * d - 0.42 * r, jaw: 0.04 + 0.44 * r, lz: 0.34 - 0.1 * d + 0.3 * r, lx: 0.1 * r }; },
    (C) => { const k = lifts(C.into); return { side: 0.1 * ramp(0.2, 0.3, C.into) * (1 - ramp(0.68, 0.8, C.into)), u0: 0.36 * k, z0: 0.06 + 0.2 * k, crouch: 0.03 + (k < 0.05 ? 0.02 : 0), lean: 0.1 + 0.08 * k, hx: 0.3, hy: -0.2, jaw: 0.14 * k }; },
  ],
  blows: {
    overhead: [
      stance({ lean: -0.01, tip: 0.13, twist: 0.21, turn: 0.18, crouch: 0.07, rx: -2.39, ry: 0.27, rz: -0.55, re: -0.08, rb: -2.12, ra: -0.31, rr: 1.09, two: 0, z0: 0.22, z1: -0.22, hx: -0.14, hy: -0.3, jaw: 0.4, lx: -3.13, ly: -0.64, lz: -0.45, le: -0.21 }, UP),
      stance({ lean: 0.72, tip: 0.30, twist: 0.54, turn: -0.08, crouch: 0.20, fwd: 0.06, rx: -1.57, ry: 0.28, rz: -0.86, re: -0.08, rb: 1.25, ra: -0.78, rr: -0.21, two: 1, z0: 0.38, z1: -0.28, hx: -0.2, hy: 0.06, jaw: 0.5, ly: -0.10, lx: -0.98, lz: -0.49, le: -0.62 }, UP), { swing: 0.17, late: -0.02, past: 0.03, hold: 0.4, back: 0.7 },
    ],
    side: [
      stance({ lean: 0.10, twist: 0.74, turn: 0.45, crouch: 0.16, fwd: -0.04, rx: -0.20, ry: -0.26, rz: 0.70, re: -0.08, rb: 0.30, ra: 1.50, rr: 3.13, lx: -0.8, ly: 0.2, lz: 0.6, le: -1, z0: 0.3, z1: -0.24, hy: -0.8, hx: 0.04, jaw: 0.14 }, UP),
      stance({ lean: 0.51, twist: -0.26, turn: -0.35, crouch: 0.20, fwd: 0.08, rx: -1.69, ry: -0.35, rz: -0.35, re: -0.09, rb: -0.16, ra: -0.45, rr: 0.80, lx: 0.4, ly: 0, lz: 1, le: -0.8, z0: 0.1, z1: 0.28, hy: 0.4, hx: -0.06, jaw: 0.5 }, UP), { swing: 0.22, late: 0.04, past: 0.18, hold: 0.32, back: 0.7 },
    ],
  },
  // Struck, he lurches back with the door swinging, and claps his free hand to his side.
  stagger: stance({ lean: -0.16, twist: -0.3, turn: -0.12, crouch: 0.1, rx: 0.5, ry: 0.1, rz: 0.7, re: -1.3, rb: -0.7, ra: 0.3, rr: 0, lx: -0.6, ly: 0.7, lz: 0.4, le: -1.2, z0: 0.2, z1: -0.3, hx: 0.2, jaw: 0.5 }, CALM),
  beat: { breaths: 1.1, every: 6.4, slouch: 0.05 },
  each(m, dt, C, s, wind, blow) {
    // (Standing, his feet are kept on the ground but for the one he stamps with.)
    if (m.model.walk) m.model.walk.legs[0].held = ramp(0.02, 0.12, habitOf(m, 3) * lifts(C.into));
    tends(m, dt, C);
    burn(m, dt, C, s, wind, blow);
    hung(m, dt, C, s, blow);
    sheds(m, C, s, wind, blow);
  },
  souls: [MAGMA.fire, MAGMA.fireHi, MAGMA.fireDeep], glow: MAGMA.fire, bits: [MAGMA.crust, 0x54565e, MAGMA.fire], dust: MAGMA.ash, falls: [1.05, 1.5], gone: 3.4,
  apart,
};
/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === WARDEN_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

/* ------------------------------------------------------------ his free hand ------------------------------------------------------------ */

const _a = new Vector3();
const _d = new Vector3();
const _e = new Vector3();
const _q = new Quaternion();
const _r = new Quaternion();
const _m = new Matrix4();
/** Puts the middle of his left fist at `at` (in the space of his chest, metres), `w` of the way, his elbow turned out by `out`. */
function reachTo({ parts: p, fighter: F }, at, w, out) {
  if (!(w > 0.002)) return;
  const { upper } = F;
  const fore = F.fore + 3 * U;
  _d.copy(at).sub(p.armL.position);
  const far = clamp(_d.length(), abs(upper - fore) + 0.02, (upper + fore) * 0.985);
  const bend = -Math.acos(clamp((far * far - upper * upper - fore * fore) / (2 * upper * fore), -1, 1));
  _d.normalize();
  _e.set(0, -upper - fore * cos(bend), -fore * sin(bend)).normalize();
  _q.setFromUnitVectors(_e, _d).premultiply(_r.setFromAxisAngle(_d, out));
  p.armL.quaternion.slerp(_q, w);
  p.elbowL.rotation.x += (bend - p.elbowL.rotation.x) * w;
}
const Y = new Vector3(0, 1, 0);
/** The handle of the door as it stands open by `o`, in the space of his chest. */
const handle = (o, out) => out.fromArray(HANDLE_AT).applyAxisAngle(Y, -o).add(_e.fromArray(WARDEN_AT.door)).multiplyScalar(U);

/** The side of the maul his left fist comes from. */
const OVER_IT = new Vector3(-0.72, 0.62, -0.32).normalize();

/** What his left hand does by itself: the door, and the maul. */
function tends(m, dt, C) {
  const { model } = m;
  const p = model.parts;
  const u = C.into;
  const door = habitOf(m, 0) * minds.hold(u);
  if (door > 0) reachTo(model, handle(m.door?.x || 0, _a), smooth(door), 0.5);
  const beats = habitOf(m, 1);
  if (beats > 0) {
    // His fist comes down on the maul from his own side of it.
    placeOf(p.hand, p.body, _m);
    _a.set(0, HEAD_AT * U, 0).applyMatrix4(_m);
    _a.addScaledVector(OVER_IT, (THICK + 3.2 + 7 * knock(u)) * U);
    reachTo(model, _a, smooth(beats) * ramp(0.14, 0.28, u) * (1 - ramp(0.72, 0.86, u)), 0.7);
  }
}

/* ------------------------------------------------------------ the fire in him ------------------------------------------------------------ */

const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.1 * hot), k * (1 + 0.35 * hot));

/** Banked while he stands about, up as he hunts, and white when he strikes. */
function burn(m, dt, C, s, wind, blow) {
  const { parts: p, fire, ember, forge } = m.model;
  const T = clock(m);
  const up = m.man?.up || 0;
  const coil = s == null || s > 0 ? 0 : ramp(-wind, -0.05, s);
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s);
  const hurt = clamp(C.hk, 0, 1);
  const [low, high] = [habitOf(m, 2) * draws(C.into), habitOf(m, 2) * roars(C.into)];
  const looks = habitOf(m, 0) * minds.open(C.into);
  const B = (m.burns ||= { k: 0.7, w: 0.5 });
  // It breathes as a grate does, slowly in and slowly out.
  const to = lerp(0.62, 0.9, up) + 0.12 * C.breath + 0.5 * coil + 0.8 * lands + 0.6 * hurt - 0.34 * low + 0.7 * high + 0.2 * looks;
  B.k += (to - B.k) * soon(dt, 12);
  const flick = 1 + 0.05 * sin(T * 11) * sin(T * 4.7 + 1);
  lights(fire, B.k * flick, max(coil, lands, high));
  lights(ember, (0.36 + B.k * 0.7) * flick, max(coil, lands, high));
  // The maul drinks it as it goes up, and gives it back where it lands.
  const rung = habitOf(m, 1) * KNOCKS.reduce((k, at) => max(k, C.into >= at ? 1 - ramp(at, at + 0.12, C.into) : 0), 0);
  B.w += (0.3 + 0.24 * up + 1.1 * coil + 1.3 * lands + 0.8 * rung - B.w) * soon(dt, 16);
  lights(forge, B.w, max(coil, lands));
  const big = 0.9 + 0.12 * C.breath + 0.3 * lands + 0.2 * high + 0.2 * looks - 0.3 * low;
  p.heart.scale.set(1, big, 1);
}

/** The door on its hinges, the anvils on his shoulders, and the fire that stands on them. */
function hung(m, dt, C, s, blow) {
  const p = m.model.parts;
  const T = clock(m);
  const D = (m.door ||= { x: 0, v: 0, was: 0 });
  const flung = s != null && s > -0.03 && s < 0.62 ? (blow === 'overhead' ? 1.5 : 0.7) : 0;
  const reels = m.state === 'stagger' ? 1.1 : 0.5 * clamp(C.hk, 0, 1);
  // Each step knocks it against its latch.
  const knocks = 0.05 * C.pace * max(0, sin(C.a * 2)) ** 3 + 0.12 * habitOf(m, 3) * (stamped(C.into) >= 0 ? 1 : 0);
  const minded = habitOf(m, 0) * minds.hold(C.into);
  const to = lerp(max(flung, reels, knocks), 1.25 * minds.open(C.into), minded);
  spring(D, to, minded > 0.5 ? 420 : flung || reels ? 130 : 60, minded > 0.5 ? 34 : 9, dt);
  // It shuts against its frame, and bounces a little.
  D.bang = D.x < 0 && D.v < -1.4 ? -D.v : 0;
  if (D.x < 0) { D.x = 0; D.v *= -0.2; }
  D.x = min(D.x, 2.2);
  p.door.rotation.y = -D.x;
  const lick = (0.45 + 0.6 * (m.burns?.k || 0.7)) * (1 + 0.1 * sin(T * 12) * sin(T * 5.1) + 0.06 * sin(T * 19));
  const jumps = 0.3 * habitOf(m, 3) * (stamped(C.into) >= 0 ? 1 : 0);
  for (const [k, q] of [['L', -1], ['R', 1]]) {
    const [cap, arm, fl] = [p[`cap${k}`], p[`arm${k}`], p[`flames${k}`]];
    // The plate rides up on his shoulder as the arm lifts, but not as far as the arm goes.
    cap.quaternion.identity().slerp(_q.copy(arm.quaternion), 0.22);
    fl.scale.set(0.84 + 0.16 * lick, max(0.05, lick * (1 + jumps + 0.06 * sin(T * 7 + q * 2))), 0.84 + 0.16 * lick);
    // Fire stands upright on whatever it stands on, and trails behind him as he goes.
    placeOf(cap, m.model.root, _m);
    _q.setFromRotationMatrix(_m.extractRotation(_m)).invert();
    const v = min(4, hypot(m.avx || 0, m.avz || 0));
    fl.quaternion.copy(_q).multiply(_r.setFromAxisAngle(_e.set(1, 0, 0), -0.12 * v + 0.05 * sin(T * 3.3 + q)));
  }
}

const _v = new Vector3();
const SPARK = [MAGMA.white, MAGMA.fireHi, MAGMA.fire, MAGMA.fireDeep];
const SMOKE = [0x2a2624, 0x3b3633, 0x1b1817];

/** Smoke out of his flues, embers off his anvils, sparks where iron meets iron, and what the maul does to the floor. */
function sheds(m, C, s, wind, blow) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const u = C.into;
  const high = habitOf(m, 2) * roars(u);
  const strikes = s == null ? 0 : s < 0 ? ramp(-wind, 0, s) : 1 - ramp(0, 0.5, s);
  for (const { R } of monsterEvents(m, 'flues', 5 + 8 * strikes + 14 * high, true)) {
    const q = R() < 0.5 ? -1 : 1;
    p.body.localToWorld(_v.set(q * FLUE_TOP[0] * U, FLUE_TOP[1] * U, FLUE_TOP[2] * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, 1.1 + R() * 1.1, (R() - 0.5) * 0.4, R() < 0.16 + 0.3 * strikes ? SPARK[2] : SMOKE[(R() * 3) | 0], 0.16 + R() * 0.16, 1.3, 0.5);
  }
  for (const { R } of monsterEvents(m, 'crown', 4 + 10 * strikes + 60 * high, true)) {
    p.head.localToWorld(_v.set(FLUE_AT[0], (FLUE_AT[1] + 8) * U, FLUE_AT[2] * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * (0.5 + high), 1 + R() + 3.4 * high, (R() - 0.5) * (0.5 + high), R() < 0.2 + 0.6 * high ? SPARK[1 + ((R() * 3) | 0)] : SMOKE[(R() * 3) | 0], 0.12 + R() * 0.12, 1, 0.5);
  }
  for (const { R } of monsterEvents(m, 'anvils', 5, true)) {
    const fl = R() < 0.5 ? p.flamesL : p.flamesR;
    fl.localToWorld(_v.set((R() - 0.5) * 7 * U, 5 * U, 0));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.6, 1 + R(), (R() - 0.5) * 0.6, SPARK[1 + ((R() * 3) | 0)], 0.06 + R() * 0.05, 1.1, -0.4);
  }
  const front = () => p.body.localToWorld(_v.set(0, 4 * U, DOOR_Z * U));
  const [x, z] = [sin(m.vyaw), cos(m.vyaw)];
  // The door goes to: a clap of sparks round the frame.
  if ((m.door?.bang || 0) > 2) { front(); g.fx.burst?.(_v.x, _v.y, _v.z, SPARK, 8, 2, 0.06, 0.4); }
  for (const { R } of monsterEvents(m, 'hearth', 26, (m.door?.x || 0) > 0.35)) {
    front();
    g.fx.emit(_v.x + (R() - 0.5) * 0.7, _v.y + (R() - 0.5) * 0.7, _v.z, x * (1.4 + R() * 2.4) + (R() - 0.5), 0.6 + R() * 1.2, z * (1.4 + R() * 2.4) + (R() - 0.5), SPARK[(R() * 4) | 0], 0.08 + R() * 0.1, 0.5, 1);
  }
  const n = habitOf(m, 1) > 0.8 ? hits(u) : -1;
  if (n >= 0 && m.knocked !== n) {
    p.handL.getWorldPosition(_v);
    g.fx.burst?.(_v.x, _v.y, _v.z, SPARK, 12, 2.6, 0.07, 0.5);
  }
  m.knocked = n;
  const f = habitOf(m, 3) > 0.8 ? stamped(u) : -1;
  if (f >= 0 && m.stamps !== f) {
    p.footL.getWorldPosition(_v);
    g.fx.dust?.(_v.x, m.y, _v.z, 8, 1.8, MAGMA.ash);
  }
  m.stamps = f;
  for (const { R } of monsterEvents(m, 'trail', 50, s != null && s > -0.16 && s < 0.12)) {
    p.hand.localToWorld(_v.set((R() - 0.5) * 2 * THICK * U, HEAD_AT * U, (R() < 0.5 ? -1 : 1) * REACH * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.8, 0.4 + R() * 0.8, (R() - 0.5) * 0.8, SPARK[(R() * 4) | 0], 0.08 + R() * 0.07, 0.45, 1.4);
  }
  if (s == null || s < 0 || s > 0.3 || m.struck === m.stateN) return;
  m.struck = m.stateN;
  if (blow !== 'overhead') return;
  p.hand.localToWorld(_v.set(0, HEAD_AT * U, REACH * U));
  g.fx.dust?.(_v.x, m.y, _v.z, 16, 3, MAGMA.ash);
  g.fx.burst?.(_v.x, m.y + 0.3, _v.z, [MAGMA.crust, MAGMA.fire, MAGMA.fireHi, MAGMA.white], 26, 5, 0.13, 0.7);
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/** He draws himself up with his arms out to hold it in, and cannot. */
const LAST = { bx: -0.22, hx: -0.4, armL: [-0.3, 0, -1.1], armR: [-0.3, 0, 1.1], le: -0.7, re: -0.8 };
/** When the hoops go, the last thing that held him, and by when he is all down. */
const BURST = [0.46, 0.7, 0.92];

function apart(m, dt, u, side, onHit) {
  const { parts: p, mat, fire, ember, forge } = m.model;
  const D = (m.comes ||= (() => {
    const R = monsterDice(m, 'apart');
    const r = () => R() - 0.5;
    const piece = (o, at, v, spin, lie, more) => ({ o, at, v, spin, lie, big: true, ...more });
    return {
      list: [
        piece(p.hoopHiF, BURST[0], [r() * 0.5, 1.4, 1.7], [3, 0, r()], 'top', { bounce: 0.34 }), piece(p.hoopHiB, BURST[0] + 0.03, [r() * 0.5, 1.2, -1.7], [-3, 0, r()], 'top', { bounce: 0.34 }),
        piece(p.hand, BURST[0] + 0.06, [0.5, 0.2, 0.3], [0, 0.4, -0.8], 'side', { bounce: 0.2 }),
        piece(p.door, BURST[1], [r() * 0.4, 1.2, 1.9], [-4.4, 0.6, r()], 'flat', { bounce: 0.36 }),
        piece(p.hoopMidL, BURST[1] + 0.02, [-1.7, 1, 0.2], [0.4, 0, 3], 'top', { bounce: 0.34 }), piece(p.hoopMidR, BURST[1] + 0.02, [1.7, 1, 0.2], [0.4, 0, -3], 'top', { bounce: 0.34 }),
        piece(p.head, BURST[2] + 0.1, [side * 0.4, 0.8, 0.9], [3, 0.4, side * -1.4], 'roll', { bounce: 0.26, r: 0.26 }),
        piece(p.capL, BURST[2], [-0.8, 0.5, 0.1], [0.4, 0, 1.3], 'top', { bounce: 0.16 }), piece(p.capR, BURST[2] + 0.05, [0.8, 0.5, 0.1], [0.4, 0, -1.3], 'top', { bounce: 0.16 }),
        piece(p.elbowL, BURST[2] + 0.02, [-0.4, 0.1, 0.4], [1.2, 0, 1], 'long', { bounce: 0.14 }), piece(p.elbowR, BURST[2] + 0.06, [0.4, 0.1, 0.4], [1.2, 0, -1], 'long', { bounce: 0.14 }),
        piece(p.armL, BURST[2] + 0.06, [-0.6, 0.1, 0], [0.4, 0, 1.4], 'long', { bounce: 0.14 }), piece(p.armR, BURST[2] + 0.1, [0.6, 0.1, 0], [0.4, 0, -1.4], 'long', { bounce: 0.14 }),
        piece(p.kneeL, BURST[2] + 0.18, [-0.4, 0, 0.5], [1, 0, 0.8], 'long', { bounce: 0.12 }), piece(p.kneeR, BURST[2] + 0.2, [0.4, 0, 0.5], [1, 0, -0.8], 'long', { bounce: 0.12 }),
        piece(p.legL, BURST[2] + 0.2, [-0.4, 0, 0.2], [-1, 0, 1], 'long', { bounce: 0.1 }), piece(p.legR, BURST[2] + 0.22, [0.4, 0, 0.2], [-1, 0, -1], 'long', { bounce: 0.1 }),
        // What is left of him is the stove: it goes over on its back with its mouth open and the coals still in it.
        piece(p.body, BURST[2] + 0.16, [r() * 0.2, 0, -0.5], [-1.4, 0, side * -0.2], 'flat', { bounce: 0.06 }), piece(p.hip, BURST[2] + 0.2, [0, 0, 0.2], [0.5, 0, 0], 'top', { bounce: 0.06 }),
      ],
      k: m.burns?.k ?? 0.8,
    };
  })());
  if (u < BURST[2]) {
    const f = soon(dt, 7);
    const go = (o, x, y, z) => { o.rotation.x += (x - o.rotation.x) * f; o.rotation.y += (y - o.rotation.y) * f; o.rotation.z += (z - o.rotation.z) * f; };
    const shakes = 0.03 * sin(u * 70) * ramp(0.1, 0.5, u);
    go(p.body, LAST.bx + shakes, 0, shakes);
    go(p.head, LAST.hx, 0, shakes * 2);
    if (p.armL.parent === p.body) { go(p.armL, ...LAST.armL); go(p.armR, ...LAST.armR); }
    go(p.elbowL, LAST.le, 0, 0);
    go(p.elbowR, LAST.re, 0, 0);
    p.jaw.rotation.x += (0.5 - p.jaw.rotation.x) * f;
    if (u < BURST[1]) p.door.rotation.y += (-0.5 - p.door.rotation.y) * f;
  }
  // It comes up in every crack of him as he strains, and goes out of the rock long before it goes out of the coals.
  const strain = ramp(0, BURST[2], u) * (1 - ramp(BURST[2], BURST[2] + 0.5, u));
  lights(fire, max(0.05, lerp(D.k, 1.9, strain) * (1 - ramp(BURST[2] + 0.1, 2.2, u))), strain);
  lights(ember, max(0.1, (D.k + 0.6 * strain) * (1 - ramp(1.6, 5, u)) * (0.94 + 0.06 * sin(u * 23))), strain);
  lights(forge, max(0.06, 0.7 * (1 - ramp(0.4, 1.8, u))));
  p.heart.scale.set(1, lerp(1, 0.6, ramp(1.4, 3, u)), 1);
  const lit = 1 - ramp(BURST[2], BURST[2] + 0.4, u);
  for (const k of ['flamesL', 'flamesR']) p[k].scale.setScalar(max(0.001, lit));
  const grey = ramp(BURST[2], 2.4, u);
  mat.color.setRGB(lerp(1, 0.86, grey), lerp(1, 0.88, grey), lerp(1, 0.94, grey));
  return fallApart(m, u, D.list, onHit);
}

const LOOK = {
  unit: U, bones: WARDEN_BONES, burns: true, fists: true, kind: WARDEN_KIND, held: 'maul', jaw: WARDEN_AT.jaw, skirts: 'skirts', skirtTop: -1,
  weapon: { grip: 0.32, palm: 0.06, out: 0.7, span: [0.1, 0.5] }, hem: { stiff: 90, damp: 9, wide: 0.24 }, gait: { stride: 0.9, lift: 0.12, swing: 0.7, wide: 0.04 },
  extra(p, hang) {
    p.heart = hang(p.body, WARDEN_AT.heart, 'heart');
    p.door = hang(p.body, WARDEN_AT.door, 'door');
    for (const k of ['hoopHiF', 'hoopHiB', 'hoopMidL', 'hoopMidR', 'hoopLo']) p[k] = hang(p.body, [0, 0, 0], k);
    const [x, y, z] = WARDEN_AT.cap;
    for (const [k, s] of [['L', -1], ['R', 1]]) {
      p[`cap${k}`] = hang(p.body, [s * x, y, z], `cap${k}`);
      p[`flames${k}`] = hang(p[`cap${k}`], [s * WARDEN_AT.flame[0], WARDEN_AT.flame[1], 0], `flames${k}`);
    }
  },
};
export function buildFurnaceWarden() {
  const model = buildMan(furnaceWardenForm(), LOOK);
  model.fire.toneMapped = false;
  const glows = () => new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  // The coals and what shows through his face outlast the rest of him; the maul takes up its fire by itself.
  model.ember = glows();
  model.forge = glows();
  for (const k of ['heart', 'flamesL', 'flamesR', 'head']) model.parts[k].traverse((o) => { if (o.material === model.fire) o.material = model.ember; });
  model.parts.hand.traverse((o) => { if (o.material === model.fire) o.material = model.forge; });
  return model;
}
