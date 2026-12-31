import * as THREE from 'three';
import { YETI, snowYetiForm } from './snowYetiForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { scatter, shock } from './impactFx.js';
import { yetiDur, yetiRage } from './yetiAI.js';

/**
 * The Ravenous Snow Yeti: how its pieces (src/entities/snowYetiForm.js) hang together, and how it goes. About its own
 * business it walks bent over on its hind legs, arms swinging at its knees; after a hunter it drops onto its knuckles and
 * comes on with its shoulders rolling, and stands up again to strike. It rakes with one hand from out wide, brings both
 * fists down from over its head, or takes hold with both hands and bites. What the landing tour has it do besides (the
 * breath, the leap, the boulders) is in src/entities/yetiAI.js; how that looks is here.
 */
const U = 0.1;
const { sin, cos, max, min, abs, PI, floor } = Math;
const ICE = [0xbfeaff, 0x7fd0ff, 0xffffff, 0xe6f9ff];
const BUSY = /wind|rake|land|hurl|recover|attack|strike|breath|roar/;

export function buildSnowYetiRig() {
  const form = snowYetiForm();
  const { mat, joint } = hangForm(form, U);
  const root = new THREE.Group();
  const hips = joint(root, YETI.hip, 'hips');
  const body = joint(hips, YETI.chest, 'chest');
  const head = joint(body, YETI.head, 'head');
  const jaw = joint(head, YETI.jaw, 'jaw');
  const flaps = [joint(hips, YETI.flapF, 'flapF'), joint(hips, YETI.flapB, 'flapB')];
  const at = ([x, y, z], side) => [x * side, y, z];
  const fore = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(body, at(YETI.arm, side), `arm${s}`);
    const knee = joint(hip, [0, -YETI.fore, 0], `fore${s}`);
    const foot = joint(knee, [0, -YETI.wrist, 0], `hand${s}`);
    const finger = joint(foot, YETI.finger, `finger${s}`);
    return { hip, knee, foot, finger, bend: -1, sole: (YETI.knuckle + 0.6) * U, toe: 0.12, heel: 0.12, wide: 1.4 };
  });
  const hind = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(hips, at(YETI.thigh, side), `thigh${s}`);
    const knee = joint(hip, [0, -YETI.shin, 0], `shin${s}`);
    const foot = joint(knee, [0, -YETI.ankle, 0], `foot${s}`);
    return { hip, knee, foot, bend: 1, sole: YETI.sole * U, toe: YETI.toe * U, heel: YETI.heel * U };
  });
  const model = {
    root, body, mat, tris: form.tris,
    parts: {
      hips, body, head, jaw, flaps, cloth: flaps[0], fingers: fore.map((l) => l.finger),
      armL: fore[0].hip, armR: fore[1].hip, elbowL: fore[0].knee, elbowR: fore[1].knee, handL: fore[0].foot, handR: fore[1].foot,
      legL: hind[0].hip, legR: hind[1].hip, kneeL: hind[0].knee, kneeR: hind[1].knee,
      strikers: fore.map((l) => ({ node: l.finger, kind: 'claw' })),
    },
  };
  // On its feet or on its feet and its knuckles: its arms are legs as far as `held` lets them be (poseSnowYeti).
  giveFeet(model, { legs: [...fore, ...hind], lift: 0.13, soft: 0.02, stride: 0.82, roll: 0.75, busy: BUSY, air: /leap/, tread, tuck: [2, 3] });
  const W = model.walk;
  W.hipHigh = 1.62;
  W.legs.forEach((L, i) => {
    if (i < 2) L.rest.set(L.rest.x * 0.94, (YETI.knuckle + 0.6) * U, 0.72);
    else L.rest.set(L.rest.x * 1.12, YETI.sole * U, -0.02);
    L.stand = L.rest.z;
    if (i < 2) L.held = 1;
  });
  poseSnowYeti({ model, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0 }, 1, { t: 0 });
  return model;
}

/** A foot or a fist of that weight comes down. */
function tread(m) {
  const g = m.game;
  if (!g?.fx?.dust || m.model.walk.speed < 1.4) return;
  g.fx.dust(m.x + sin(m.yaw) * 0.8, m.y, m.z + cos(m.yaw) * 0.8, 2, 1.1, 0xe8f2fa);
  const P = g.player?.pos;
  if (P && Math.hypot(P.x - m.x, P.z - m.z) < 11) g.shake?.(0.035);
}

/* ------------------------------------------------------------ its poses ------------------------------------------------------------ */

/* tip, lean: how far its hips and its back bend forward; twist: its chest turned to its left; roll; crouch, side: in units;
   fwd: in metres. hx, hy, hz: its head, from level. For either arm (L, R): x forward from hanging straight down, o out to
   the side, y turned about itself, e the elbow, w the wrist, f the fingers closing. x0 z0 u0 the left foot, x1 z1 u1 the
   right, in units. */
const REST = {
  tip: 0, lean: 0, twist: 0, turn: 0, roll: 0, crouch: 0, side: 0, fwd: 0, hx: 0, hy: 0, hz: 0, jaw: 0,
  Lx: 0, Lo: 0, Ly: 0, Le: 0, Lw: 0, Lf: 0, Rx: 0, Ro: 0, Ry: 0, Re: 0, Rw: 0, Rf: 0, x0: 0, z0: 0, u0: 0, x1: 0, z1: 0, u1: 0, worry: 0,
};
const KEYS = Object.keys(REST);
/** The same for both arms: { x, o, y, e, w, f }. */
const arms = (a) => Object.fromEntries(Object.entries(a).flatMap(([k, v]) => [[`L${k}`, v], [`R${k}`, v]]));
const set = (o, from) => ({ ...from, ...o });

const CALM = set({ tip: 0.12, lean: 0.36, crouch: 0.9, hx: 0.08, jaw: 0.12, ...arms({ x: 0.1, o: 0.15, y: 0.2, e: 0.34, w: 0.1, f: 0.5 }), z0: 0.9, z1: -0.9 }, REST);
const UP = set({ tip: 0.16, lean: 0.38, crouch: 2.1, hx: 0.02, jaw: 0.34, ...arms({ x: 0.3, o: 0.62, y: 0.2, e: 0.5, w: 0, f: 0.3 }), x0: 0.7, x1: -0.7, z0: 1.4, z1: -1.2 }, REST);
/** On its knuckles. */
const DOWN = set({ tip: 0.6, lean: 0.38, crouch: 1.9, fwd: -0.3, hx: 0.06, jaw: 0.3, ...arms({ x: 0.3, o: 0.05, e: 0.3, f: 1.9 }) }, REST);

/* A blow is written for [seconds from its landing, pose, ease]; `on` 0 is however it stood. */
const HOLD = { on: 0 };
const key = (o, from = UP) => ({ ...from, on: 1, ...o });
/** From out wide and down across, with all its back behind it. Written for the left hand. */
const RAKE = [
  [-0.55, HOLD],
  [-0.32, key({ tip: 0.06, lean: 0.2, twist: 0.5, turn: 0.2, crouch: 2.2, fwd: -0.06, jaw: 0.5, Lx: 0.2, Lo: 1.3, Ly: 0, Le: 1, Lw: -0.3, Lf: 0.1, Rx: 0.5, Ro: 0.5, Re: 0.7, z0: -1.4, z1: 1.6 }), 'out'],
  [-0.14, key({ tip: -0.04, lean: 0.08, twist: 0.92, turn: 0.34, roll: 0.12, crouch: 1.4, fwd: -0.2, hx: -0.12, jaw: 0.95, Lx: 0.16, Lo: 2.2, Ly: 0, Le: 1.1, Lw: -0.5, Lf: 0, Rx: 0.66, Ro: 0.5, Re: 0.6, z0: -1.6, z1: 2 })],
  [0, key({ tip: 0.3, lean: 0.52, twist: -0.12, turn: -0.06, roll: -0.05, crouch: 3.4, fwd: 0.12, hx: -0.04, jaw: 1, Lx: 0.36, Lo: 0.44, Ly: 0, Le: 0.24, Lw: 0.1, Lf: 0.35, Rx: -0.3, Ro: 0.7, Re: 0.8, z0: 3, z1: -2.2 }), 'in'],
  [0.09, key({ tip: 0.34, lean: 0.58, twist: -0.86, turn: -0.3, roll: -0.12, crouch: 3.6, fwd: 0.16, jaw: 0.9, Lx: 0.4, Lo: -0.6, Ly: 0, Le: 0.4, Lw: 0.35, Lf: 0.6, Rx: -0.6, Ro: 0.8, Re: 0.7, z0: 3, z1: -2.2 }), 'lin'],
  [0.3, key({ tip: 0.32, lean: 0.54, twist: -0.8, turn: -0.26, crouch: 3.4, fwd: 0.12, jaw: 0.55, Lx: 0.3, Lo: -0.5, Ly: 0, Le: 0.62, Lw: 0.2, Lf: 0.6, Rx: -0.3, Ro: 0.7, Re: 0.7, z0: 2.8, z1: -2 })],
  [0.55, key({ twist: -0.2, crouch: 2.6, fwd: 0.04, jaw: 0.4, z0: 2 })],
  [0.95, HOLD],
];
/** Up to its whole height, and both fists down into the ground. */
const SMASH = [
  [-0.55, HOLD],
  [-0.34, key({ tip: 0.02, lean: 0.12, crouch: 1.6, jaw: 0.6, hx: -0.2, ...arms({ x: 1.6, o: 0.4, e: 1.1, w: 0, f: 1.4 }) }), 'out'],
  [-0.13, key({ tip: -0.2, lean: -0.3, crouch: 0.2, fwd: -0.1, hx: -0.34, jaw: 1.05, ...arms({ x: 2.86, o: 0.14, e: 0.7, w: 0.1, f: 1.9 }) })],
  [0, key({ tip: 0.5, lean: 0.6, crouch: 3.4, fwd: 0.06, hx: 0, jaw: 0.95, ...arms({ x: 0.1, o: 0.06, e: 0.62, w: -0.3, f: 1.9 }), x0: 1.2, x1: -1.2, z0: 1.6, z1: -1.6 }), 'in'],
  [0.08, key({ tip: 0.56, lean: 0.68, crouch: 4.4, fwd: 0.04, hx: 0.06, jaw: 0.7, ...arms({ x: -0.1, o: 0.14, e: 0.94, w: -0.3, f: 1.9 }), x0: 1.2, x1: -1.2, z0: 1.6, z1: -1.6 }), 'out'],
  [0.36, key({ tip: 0.52, lean: 0.58, crouch: 3.8, fwd: 0.04, hx: -0.02, jaw: 0.6, ...arms({ x: -0.06, o: 0.14, e: 0.9, w: -0.3, f: 1.9 }), x0: 1.2, x1: -1.2, z0: 1.6, z1: -1.6 })],
  [0.62, key({ tip: 0.24, lean: 0.44, crouch: 3, fwd: 0.02, jaw: 0.4, ...arms({ x: 0.2, o: 0.4, e: 0.8, f: 1 }) })],
  [0.95, HOLD],
];
/** Arms thrown wide, and shut round what it wants; then its teeth, and it shakes what it has. */
const SEIZE = [
  [-0.55, HOLD],
  [-0.3, key({ tip: 0.1, lean: 0.22, crouch: 3, fwd: -0.24, hx: -0.16, jaw: 0.6, ...arms({ x: 0.5, o: 1.1, y: 0, e: 0.5, w: -0.3, f: 0 }) }), 'out'],
  [-0.15, key({ tip: 0.02, lean: 0.06, crouch: 3.4, fwd: -0.34, hx: -0.3, jaw: 1.1, ...arms({ x: 0.36, o: 1.5, y: 0, e: 0.5, w: -0.4, f: 0 }) })],
  [-0.01, key({ tip: 0.48, lean: 0.74, crouch: 4.2, fwd: -0.26, hx: -0.1, jaw: 1.1, ...arms({ x: 0.56, o: 0.2, y: 0.3, e: 0.3, w: 0.3, f: 0.8 }), z0: 2.4, z1: -2.2 }), 'in'],
  [0.06, key({ tip: 0.54, lean: 0.86, crouch: 4.8, fwd: -0.3, hx: 0.16, jaw: 0.04, ...arms({ x: 0.4, o: 0.04, y: 0.4, e: 0.7, w: 0.4, f: 1.1 }), z0: 2.4, z1: -2.2 }), 'lin'],
  [0.14, key({ tip: 0.5, lean: 0.8, crouch: 4.8, fwd: -0.34, hx: 0.2, jaw: 0.06, worry: 1, ...arms({ x: 0.36, o: 0.04, y: 0.4, e: 0.86, w: 0.4, f: 1.1 }), z0: 2.4, z1: -2.2 })],
  [0.42, key({ tip: 0.36, lean: 0.58, crouch: 4, fwd: -0.24, hx: 0.12, jaw: 0.08, worry: 1, ...arms({ x: 0.36, o: 0.06, y: 0.4, e: 1.2, w: 0.4, f: 1 }), z0: 2, z1: -2 })],
  [0.56, key({ tip: 0.12, lean: 0.2, crouch: 2.6, fwd: -0.06, hx: -0.24, jaw: 0.7, ...arms({ x: 0.4, o: 0.7, e: 0.8, f: 0.3 }) }), 'out'],
  [0.98, HOLD],
];
const WAYS = [RAKE, SMASH, SEIZE];

/* What only the landing tour has it do. */
/** It folds right down, goes up with its arms over its head, and comes down on both fists. */
const LEAP = [
  [-1.6, HOLD],
  [-1.1, key({ tip: 0.44, lean: 0.6, crouch: 6.2, hx: -0.2, jaw: 0.5, ...arms({ x: -0.5, o: 0.5, e: 0.4, f: 0.8 }) }), 'out'],
  [-0.86, key({ tip: 0.5, lean: 0.62, crouch: 7, hx: -0.24, jaw: 0.6, ...arms({ x: -0.8, o: 0.5, e: 0.3, f: 1 }) })],
  [-0.68, key({ tip: 0.1, lean: 0.1, crouch: -0.4, hx: -0.2, jaw: 1, ...arms({ x: 2.3, o: 0.5, e: 0.4, f: 1.4 }), u0: 1.6, z0: 1.6, z1: -1.4, u1: 0.8 }), 'in'],
  [-0.16, key({ tip: 0.16, lean: -0.1, crouch: 1.4, hx: -0.1, jaw: 1.05, ...arms({ x: 2.95, o: 0.2, e: 0.7, f: 1.9 }), u0: 4.6, z0: 3, z1: -2, u1: 3.6 })],
  ...SMASH.slice(3),
];
/** It takes a boulder of ice up over its head in both hands, and throws it with its whole back. */
const HURL = [
  [-0.95, HOLD],
  [-0.62, key({ tip: 0.42, lean: 0.62, crouch: 5, jaw: 0.4, ...arms({ x: 0.9, o: 0.14, e: 0.3, w: 0.1, f: 0.4 }) }), 'out'],
  [-0.24, key({ tip: -0.06, lean: -0.12, crouch: 1.4, hx: -0.16, jaw: 0.8, ...arms({ x: 2.8, o: 0.1, e: 0.5, w: -0.4, f: 0.3 }), z0: -1.6, z1: 1.8 })],
  [-0.1, key({ tip: -0.16, lean: -0.3, crouch: 1.6, fwd: -0.2, hx: -0.1, jaw: 1, ...arms({ x: 3, o: 0.06, e: 0.8, w: -0.6, f: 0.3 }), z0: -1.8, z1: 2 })],
  [0.04, key({ tip: 0.24, lean: 0.36, crouch: 2.4, fwd: 0.3, jaw: 1, ...arms({ x: 1.9, o: 0.16, e: 0.1, w: 0.3, f: 0 }), z0: 3.2, z1: -2 }), 'in'],
  [0.2, key({ tip: 0.36, lean: 0.56, crouch: 3.2, fwd: 0.36, jaw: 0.6, ...arms({ x: 0.9, o: 0.2, e: 0.2, w: 0.4, f: 0.3 }), z0: 3.2, z1: -2 }), 'out'],
  [0.7, HOLD],
];
/** It fills its chest, and lets it go with its arms held back out of the way. */
const BREATH = [
  [-0.85, HOLD],
  [-0.2, key({ tip: -0.08, lean: -0.16, crouch: 1.6, hx: -0.5, jaw: 0.5, ...arms({ x: 0.1, o: 0.9, e: 0.9, f: 0.7 }), x0: 1, x1: -1 }), 'out'],
  [-0.08, key({ tip: -0.1, lean: -0.2, crouch: 1.6, hx: -0.56, jaw: 0.7, ...arms({ x: 0, o: 1, e: 0.9, f: 0.7 }), x0: 1, x1: -1 })],
  [0.06, key({ tip: 0.3, lean: 0.52, crouch: 3.4, fwd: 0.16, hx: -0.04, jaw: 1.1, ...arms({ x: -0.5, o: 0.7, e: 0.5, f: 0.9 }), x0: 1, x1: -1 }), 'in'],
  [1.2, key({ tip: 0.34, lean: 0.54, crouch: 3.8, fwd: 0.16, hx: 0, jaw: 1.05, ...arms({ x: -0.45, o: 0.7, e: 0.6, f: 0.9 }), x0: 1, x1: -1 })],
  [1.7, HOLD],
];

/** What turns over when it does it with the other hand. */
const other = (T) => {
  const o = { ...T };
  for (const k of ['x', 'o', 'y', 'e', 'w', 'f']) [o[`L${k}`], o[`R${k}`]] = [T[`R${k}`], T[`L${k}`]];
  for (const k of ['twist', 'turn', 'roll', 'side', 'hy', 'hz']) o[k] = -T[k];
  [o.x0, o.x1, o.z0, o.z1, o.u0, o.u1] = [-T.x1, -T.x0, T.z1, T.z0, T.u1, T.u0];
  return o;
};

/** Which hand it rakes with: 1 the left, -1 the right. The same for the windup and the blow, on every screen. */
export const rakeHand = (m) => (monsterDice(m, 'hand', m.blow?.n || 0)() < 0.5 ? 1 : -1);

/** The blow it is in: { way, s: seconds from its landing, wind, side }, or null. */
export function blowOf(m) {
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 3)], s: blowTime(m), wind: m.blow.wind, side: rakeHand(m) };
  // On the landing tour each attack is a run of states of its own (yetiAI.js).
  const [st, t] = [m.state, m.t];
  const wind = yetiDur(m, st);
  if (st === 'rakewind') return { way: RAKE, s: min(-1e-3, t - wind - 0.07), wind, side: 1 };
  if (st === 'rake1') return { way: RAKE, s: t - 0.07, wind: 0.55, side: 1 };
  if (st === 'rake2') return { way: RAKE, s: t - 0.15, wind: 0.36, side: -1 };
  if (st === 'rake3') return { way: SMASH, s: t - 0.42, wind: 0.5, side: 1 };
  if (st === 'slamwind') return { way: LEAP, s: t - wind - 0.74, wind: 0.55, side: 1 };
  if (st === 'leap') return { way: LEAP, s: min(-1e-3, t - (m.leapT || 0.74)), wind: 0.55, side: 1 };
  if (st === 'land') return { way: LEAP, s: t, wind: 0.55, side: 1 };
  if (st === 'hurlwind') return { way: HURL, s: min(-1e-3, t - wind), wind: 0.55 * (wind / 0.95), side: 1 };
  if (st === 'hurl') return { way: HURL, s: t, wind: 0.55, side: 1 };
  if (st === 'breathwind') return { way: BREATH, s: min(-1e-3, t - wind), wind: 0.55 * (wind / 0.85), side: 1 };
  if (st === 'breath') return { way: BREATH, s: t, wind: 0.55, side: 1 };
  return null;
}

/* What it gets up to when there is nobody about: `T` is how it stands, `t` the time. */
const HABITS = [
  // It stands up as tall as it goes and tries the wind for something to eat.
  (T, t) => set({ tip: -0.06, lean: 0.02, crouch: 0.1, hx: -0.34 + 0.05 * sin(t * 9) * ramp(-0.2, 0.6, sin(t * 1.6)), hy: 0.7 * sin(t * 0.8), jaw: 0.05, ...arms({ x: 0.14, o: 0.2, e: 0.5, f: 0.6 }) }, T),
  // It has a scratch at its ribs.
  (T, t) => set({ lean: 0.28, twist: -0.24, roll: -0.12, hx: 0.16, hy: 0.5, hz: 0.16, jaw: 0.3, Lx: 0.5, Lo: 0.8, Le: 0.4, Lf: 0.4, Rx: 0.95 + 0.05 * sin(t * 15), Ro: -0.62, Re: 1.55 + 0.2 * sin(t * 15), Rw: 0.2, Rf: 0.8 + 0.2 * sin(t * 15) }, T),
];
/** Down on one fist, it digs in the snow and puts what it finds in its mouth. */
const forage = (T, t) => {
  const u = (t / 3.4) % 1;
  const up = ramp(0.46, 0.62, u) * (1 - ramp(0.86, 1, u));
  const dig = (1 - up) * max(0, sin(t * 6.5));
  return set({
    tip: lerp(0.62, 0.4, up), lean: lerp(0.66, 0.5, up), crouch: 5.4, hx: lerp(0.3, 0.12, up), hy: lerp(-0.1, 0.1, up), jaw: up * (0.3 + 0.26 * sin(t * 13)),
    Lx: 0.62, Lo: 0.12, Le: 0.3, Lf: 1.9, Rx: lerp(0.94 - 0.3 * dig, 0.25, up), Ro: lerp(0.05, 0, up), Ry: lerp(0, 0.8, up), Re: lerp(0.34 + 0.4 * dig, 2.05, up), Rw: lerp(0.4, 0.5, up), Rf: lerp(0.5 + 0.7 * dig, 1.3, up), z0: 1.6, z1: -1.8, x0: 0.8, x1: -0.8,
  }, T);
};
HABITS.push(forage);

/* ------------------------------------------------------------ the pose ------------------------------------------------------------ */

const _q = [0, 1, 2, 3].map(() => new THREE.Quaternion());
const _e = new THREE.Euler();
const ACROSS = new THREE.Vector3(1, 0, 0);
const _m = new THREE.Matrix4();

/** How far under the ground the end of an arm is, in the model's metres. */
function sunk(model, i, floor0) {
  const L = model.walk.legs[i];
  _m.identity();
  for (const g of [...L.chain, L.hip, L.knee, L.foot]) {
    g.updateMatrix();
    _m.multiply(g.matrix);
  }
  const e = _m.elements;
  const low = (x, y, z) => e[1] * x + e[5] * y + e[9] * z + e[13];
  const f = model.parts.fingers[i].rotation.x;
  const [ky, kz] = [YETI.finger[1] * U, YETI.finger[2] * U];
  // Its knuckles, the ends of its claws, and its wrist.
  const tip = (x) => low(x, ky - 0.56 * cos(f), kz - 0.56 * sin(f));
  return floor0 - min(low(0, ky, kz) - 0.12, tip(-0.24), tip(0.24), low(-0.3, -0.45, 0) - 0.05, low(0.3, -0.45, 0) - 0.05, low(i ? 0.29 : -0.29, -0.5, -0.24) - 0.05, low(i ? -0.2 : 0.2, -0.2, -0.3) - 0.05, low(0, 0, 0) - 0.24);
}

/** Hangs an arm `x` forward and `o` out from straight down, turned by `y`, however far over (`bent`) its back is. */
const hang = (L, x, o, y, bent) => L.hip.quaternion.setFromEuler(_e.set(-x, y, o, 'ZXY')).premultiply(_q[3].setFromAxisAngle(ACROSS, -bent));

/** Its pose this frame. Returns how far its whole body is off the ground. */
export function poseSnowYeti(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.yeti ||= { up: 0, down: 0, does: 0, bell: 0, beat: 0, sing: m.hp < m.maxHp * 0.5 ? 9 : -1, was: m.state, sp: { ...CALM }, P: {}, sag: { x: 0, v: 0 }, arm: [{ x: 0, v: 0 }, { x: 0, v: 0 }], flap: [{ x: 0, v: 0 }, { x: 0, v: 0 }], mane: { x: 0, v: 0 } });
  const st = m.state || 'idle';
  const calm = /^(idle|wander|stand)$/.test(st);
  const C = carriage(m, dt, { t, look, breaths: 1.5, every: 4.6, two: true });
  const { pace, a } = C;
  const hit = blowOf(m);

  /* What it says: it bellows and beats its chest as it catches sight of someone, and again when it is half dead. */
  if (B.was !== st && m.serverAuthoritative) {
    if (st === 'chase' && /^(idle|wander)$/.test(B.was)) {
      B.bell = 1.3;
      m.game?.audio?.tone?.(70, 0.9, 'sawtooth', 0.16, -25);
    } else if (/wind$/.test(st)) m.game?.audio?.tone?.(80, 0.3, 'sawtooth', 0.09, -30);
  }
  B.was = st;
  if (B.sing < 0 && m.hp < m.maxHp * 0.5) {
    B.sing = 0;
    if (!hit && m.serverAuthoritative) m.game?.audio?.tone?.(62, 1, 'sawtooth', 0.18, -20);
  }
  if (B.sing >= 0 && B.sing < 1.6) B.sing += dt;
  B.bell = max(0, B.bell - dt);
  const cry = max(ramp(0, 0.2, 1.3 - B.bell) * ramp(0, 0.35, B.bell) * (B.bell ? 1 : 0), ramp(0.02, 0.2, B.sing) * (1 - ramp(1.1, 1.5, B.sing)), st === 'roar' ? ramp(0, 0.2, m.t) * (1 - ramp(0.8, 1, m.t)) : 0);
  B.beat += ((hit ? 0 : cry) - B.beat) * soon(dt, 14);
  if (B.beat < 0.003) B.beat = 0;

  /* How it stands: about its business, squaring up, or down on its knuckles and coming on. */
  B.up += ((calm ? 0 : 1) - B.up) * soon(dt, 5);
  // It goes down on its hands to run, not to follow a step or two.
  B.runs = !calm && !/roar|recover/.test(st) && W.speed / sqrtScale(m) > (B.runs ? 0.8 : 1.4);
  const chasing = B.runs && !hit ? 1 : 0;
  B.down += (chasing * (1 - B.beat * (1 - pace)) - B.down) * soon(dt, hit ? 14 : 5.5);
  if (B.down < 0.003) B.down = 0;
  const down = B.down;
  let T = {};
  for (const k of KEYS) T[k] = lerp(lerp(CALM[k], UP[k], B.up), DOWN[k], down);

  /* Its habits. */
  const G = glance(m, t + 40, 12);
  let habit = 0;
  if (calm && st !== 'stand') {
    const one = G.what < 0.3 ? 0 : G.what < 0.52 ? 1 : G.what < 0.82 ? 2 : -1;
    if (one >= 0) B.one = one;
    const till = [0.4, 0.36, 0.58][one] ?? 0;
    habit = one < 0 ? 0 : ramp(0.02, 0.09, G.into) * (1 - ramp(till, till + 0.07, G.into)) * ramp(0.7, 1, C.still);
  }
  B.does += (habit - B.does) * soon(dt, 5);
  if (B.does > 0.004 && !hit) {
    const h = HABITS[B.one](T, t);
    for (const k of KEYS) T[k] = lerp(T[k], h[k], B.does);
  }

  /* Its walk, on two legs: over the foot that stands, the arms swinging against the legs like ropes. */
  const go = pace * (1 - down) * (hit ? 0 : 1);
  const step = cos(a - 2.5);
  const over = -cos(a - 1.15);
  T.side += over * 0.9 * go;
  T.roll -= over * 0.07 * go;
  T.turn += step * 0.12 * go;
  T.twist -= step * 0.2 * go;
  T.lean += 0.08 * go;
  T.crouch += 0.6 * go;
  // On its knuckles: its shoulders roll over the arm that bears it, and its hips go the other way.
  const quad = pace * down;
  const arm = cos(a - 0.5);
  T.roll += arm * 0.09 * quad;
  T.twist += sin(a - 0.5) * 0.14 * quad;
  T.turn -= sin(a - 0.5) * 0.1 * quad;
  T.crouch -= 0.35 * cos(2 * a - 1) * quad;
  T.lean += 0.05 * cos(2 * a + 0.4) * quad;

  /* A blow. */
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < -0.3, seen: 0 });
  if (hit && B.s < 0 && hit.s >= 0 && B.whole && worldBlow(m)) landed(m, hit.way);
  B.s = hit ? hit.s : null;
  let mine = 0;
  if (hit) {
    let P = poseAt(hit.way, hit.s, hit.wind, B.P);
    mine = P.on;
    if (hit.side < 0 && hit.way === RAKE) P = other(P);
    // One first seen in the middle of a blow comes into it by degrees.
    if (!B.whole) mine *= ramp(0, 0.4, (B.seen += dt));
    const part = mine / (P.on || 1);
    for (const k of KEYS) T[k] = T[k] * (1 - mine) + (P[k] || 0) * part;
  } else {
    if (B.beat > 0) {
      // Fists on its chest, one and then the other, and its head flung back.
      const w = B.beat;
      const beat = sin(m.t * 26);
      const drum = (s) => ({ x: 1.0 - 0.1 * s * beat, o: 0.3 + 0.36 * (0.5 + 0.5 * s * beat), e: 2.05 - 0.3 * s * beat, w: 0.3, f: 1.9, y: -0.3 });
      const chest = set({ tip: -0.04, lean: 0.02, crouch: 0.6, twist: 0.08 * beat, hx: -0.46, jaw: 1.1, z0: 1, z1: -1, x0: 1, x1: -1 }, T);
      for (const [n, s] of [['L', 1], ['R', -1]]) for (const [k, v] of Object.entries(drum(s))) chest[n + k] = v;
      // On its way it only bellows.
      for (const k of KEYS) T[k] = lerp(T[k], chest[k], w * (k === 'hx' || k === 'jaw' ? 1 : 1 - pace));
    }
    if (st === 'recover' && !worldBlow(m)) Object.assign(T, { lean: T.lean + 0.14, hx: 0.2, jaw: 0.5 + 0.16 * sin(m.t * 10) });
  }

  /* The pose it is in follows the one it means to be in: at once in a blow, by degrees otherwise. */
  const sp = B.sp;
  const k = soon(dt, hit ? 16 + 50 * mine : B.beat > 0.1 ? 24 : 9);
  for (const q of KEYS) sp[q] += (T[q] - sp[q]) * k;

  const breath = C.breath * (0.7 + 1.1 * C.tired);
  const hurt = clamp(hk, 0, 1);
  const [hf, hs] = m.flashDir ? [m.flashDir.x * sin(m.yaw) + m.flashDir.z * cos(m.yaw), m.flashDir.x * cos(m.yaw) - m.flashDir.z * sin(m.yaw)] : [-1, 0];
  const jolt = hurt * 0.6 * (m.hitWeight ? clamp(m.hitWeight, 0.7, 1.5) : 1);
  const sag = spring(B.sag, clamp((m.accAlong || 0) * 0.02, -0.25, 0.25) + jolt * hf * 0.5, 90, 10, dt);

  /* Hips and back. */
  const tip = sp.tip;
  const lean = sp.lean + 0.03 * breath * (1 - mine) + sag * 0.6;
  const shake = sp.worry * sin(t * 25);
  p.hips.position.set((YETI.hip[0] + sp.side) * U, (YETI.hip[1] - sp.crouch) * U + 0.012 * breath * (1 - mine) - 0.06 * hurt, YETI.hip[2] * U + sp.fwd + 0.08 * jolt * hf);
  p.hips.rotation.set(tip, sp.turn, sp.roll * 0.4);
  p.body.rotation.set(lean, sp.twist - sp.turn + jolt * hs * 0.4 + shake * 0.08, sp.roll * 0.6 - jolt * hs * 0.14);
  p.body.scale.set(1 + 0.012 * breath + 0.05 * B.beat, 1 + 0.004 * breath, 1 + 0.022 * breath + 0.05 * B.beat);
  const bent = tip + lean;

  /* Its head, kept up and on what it is after. */
  const yaw = clamp((C.yaw * (1 - mine) * (1 - B.does)) + sp.hy, -1, 1);
  p.head.rotation.set(
    clamp(sp.hx - bent * 0.86 - C.high * 0.14 * (1 - mine) + spring(B.mane, -sag * 0.4 - jolt * 0.3, 120, 12, dt) + 0.03 * cos(2 * a) * pace, -1.25, 0.8),
    clamp(yaw - sp.twist * 0.8 + shake * 0.34 - jolt * hs * 0.3, -1.1, 1.1),
    sp.hz - sp.roll * 0.8 + C.tilt * (1 - mine) + shake * 0.2 + jolt * hs * 0.24,
  );
  const gape = max(sp.jaw * 0.62, 0.34 * hurt, C.tired * (0.2 + 0.08 * C.breath));
  p.jaw.rotation.x += (gape - 0.04 + 0.03 * B.beat * sin(t * 40) - p.jaw.rotation.x) * soon(dt, 40);

  /* Its arms: hung from its shoulders and coming after them, or bearing it. */
  const swing = go * (0.5 + 0.2 * C.run);
  const low = (W.drop || 0) / (m.baseScale || 1) + 0.02;
  W.legs.forEach((L, i) => {
    if (i > 1) {
      // Its hind feet go back under it as it comes down on its hands.
      L.rest.z = L.stand - 0.34 * down;
      const n = i - 2;
      poseFoot(m.model, i, sp[`x${n}`] * U, sp[`u${n}`] * U, sp[`z${n}`] * U, sp[`u${n}`] > 0.4 ? 0.5 : 0);
      return;
    }
    const n = i ? 'R' : 'L';
    const s = i ? -1 : 1;
    const loose = spring(B.arm[i], -s * step * swing * (1 - B.does) - sag * 0.7 - jolt * 0.5, 60, 9, dt);
    const x = sp[`${n}x`] + loose;
    hang(L, x, s * (sp[`${n}o`] + 0.02 * breath + 0.24 * jolt) - sp.roll * 0.5, s * -sp[`${n}y`], bent);
    L.knee.rotation.set(-max(0, sp[`${n}e`] + max(0, loose) * 0.5), 0, 0);
    L.foot.rotation.set(sp[`${n}w`] + (x - L.knee.rotation.x) * 0.12 * (1 - mine), 0, 0);
    p.fingers[i].rotation.x += (lerp(sp[`${n}f`], 1.95, ramp(0.05, 0.4, down)) - p.fingers[i].rotation.x) * soon(dt, 60);
    L.held = 1 - ramp(0.3, 0.92, down);
    if (L.held < 1) {
      [L.hip, L.knee, L.foot].forEach((g, j) => _q[j].copy(g.quaternion));
      poseFoot(m.model, i, 0, 0, 0, 0);
      [L.hip, L.knee, L.foot].forEach((g, j) => g.quaternion.slerp(_q[j], L.held));
    }
    // Its elbow gives before its hand goes into the ground.
    if (L.held > 0) for (let j = 0; j < 40 && sunk(m.model, i, low) > 0; j++) {
      L.knee.rotation.x -= 0.05;
      L.hip.quaternion.premultiply(_q[3].setFromAxisAngle(ACROSS, 0.02));
    }
  });

  /* The hide it wears, before and behind. */
  const v = clamp((m.avx || 0) * sin(m.yaw) + (m.avz || 0) * cos(m.yaw), -5, 5) / (m.baseScale || 1);
  const thighs = [2, 3].map((i) => W.legs[i].hip.rotation.x);
  p.flaps.forEach((f, i) => {
    const out = i ? max(0, max(...thighs)) * 0.5 : min(0, min(...thighs)) * 0.55;
    // It hangs straight down whatever its hips do, but never into its legs.
    const straight = -tip + 0.1 * v + 0.05 * sin(2 * a + i) * pace + 0.02 * sin(t * 1.7 + i);
    // As it squats, the end of the one before drags along the ground.
    const high = p.hips.position.y + (YETI.flapF[1] * cos(tip) - YETI.flapF[2] * sin(tip)) * U - low;
    const drag = i ? 0 : Math.acos(clamp(high / 0.8, 0.2, 1));
    f.rotation.set(spring(B.flap[i], i ? max(straight, out) : min(straight, out - 0.05, -tip - drag), 60, 8, dt), 0, 0.06 * sin(a) * pace - sp.roll * 0.4);
  });

  /* The cloud it breathes out. */
  const [hx, hz] = [sin(m.yaw + yaw * 0.5), cos(m.yaw + yaw * 0.5)];
  for (const { R } of monsterEvents(m, 'breath', C.tired > 0.3 ? 2.4 : 1.1, !!m.game && !m.dead && st !== 'stand')) {
    const k2 = m.baseScale || 1;
    m.game.fx?.emit?.(m.x + hx * 1.9 * k2 * (0.8 + 0.5 * down), m.y + (3.3 - 0.9 * down) * k2, m.z + hz * 1.9 * k2 * (0.8 + 0.5 * down), hx * 1.3, 0.4, hz * 1.3, 0xe6f4ff, 0.15 + 0.05 * R(), 0.9, -0.3);
  }
  return 0;
}
const sqrtScale = (m) => Math.sqrt(m.baseScale || 1);

/** World 1 lands its blow: what flies, for the weight that was behind it. */
function landed(m, way) {
  const g = m.game;
  if (!g || way === SEIZE) return;
  const reach = (way === SMASH ? 2.1 : 1.8) * m.baseScale;
  const [x, z] = [m.x + sin(m.yaw) * reach, m.z + cos(m.yaw) * reach];
  try {
    if (way === SMASH) {
      shock(g, x, m.y, z, 0xcdeeff, 2.6);
      scatter(g, x, m.y + 0.4, z, ICE, 16, 4.4, 0.12, 0.7, 8, 4);
      g.audio?.tone?.(55, 0.35, 'square', 0.14, -25);
    } else g.audio?.tone?.(70, 0.18, 'square', 0.1, -20);
    if (Math.hypot(g.player.pos.x - m.x, g.player.pos.z - m.z) < 12) g.shake?.(way === SMASH ? 0.3 : 0.12);
  } catch { /* node tests stub fx */ }
}

/* ------------------------------------------------------------ what src/entities/monsters.js calls ------------------------------------------------------------ */
export function animateSnowYeti(m, dt, { t, hk, lookSm, spawnS }) {
  const rootY = poseSnowYeti(m, dt, { t, hk, look: lookSm });
  m.obj.scale.setScalar(spawnS * m.baseScale);
  if (/^(hurlwind|breathwind)$/.test(m.state)) {
    const w = clamp(m.t / yetiDur(m, m.state), 0, 1);
    const gl = 0.12 + w * 0.24 + sin(t * 30) * 0.05;
    m.model.mat.emissive.setRGB(gl * 0.1, gl * 0.28, gl * 0.55);
  } else if (/wind$/.test(m.state)) m.model.mat.emissive.setRGB(0.02, 0.06 + sin(t * 28) * 0.02, 0.12 + sin(t * 28) * 0.03);
  return { rootY, level: true };
}

/** Struck down: its knees go, it puts a hand out, and all of it comes down on its face. */
export function fallSnowYeti(m, dt, u, side) {
  const { parts: p, walk: W, root } = m.model;
  const D = (m.felled ||= { arm: [] });
  const kneel = ramp(0, 0.42, u);
  const w = clamp((u - 0.4) / 0.42, 0, 1);
  const over = w * w * (2.1 - 1.1 * w) + (u > 0.82 ? Math.exp(-(u - 0.82) * 8) * sin((u - 0.82) * 24) * 0.03 : 0);
  const limp = ramp(0.7, 1.4, u);
  const k = soon(dt, 15);
  const go = (o, x, y, z, q = k) => {
    o.rotation.x += (x - o.rotation.x) * q;
    o.rotation.y += (y - o.rotation.y) * q;
    o.rotation.z += (z - o.rotation.z) * q;
  };
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const h = p.hips.position;
  h.x += (0 - h.x) * k;
  h.y += (lerp(lerp(YETI.hip[1] - 1, 8.6, kneel), 4, over) * U - h.y) * soon(dt, 20);
  h.z += (lerp(0.1 * kneel, -0.3, over) - h.z) * k;
  const tip = lerp(lerp(0.14, 0.02, kneel), 1.5, over);
  const lean = lerp(lerp(0.3, 0.5, kneel) - 0.7 * ramp(0.05, 0.3, u) * (1 - ramp(0.3, 0.5, u)), -0.2, over);
  go(p.hips, tip, side * 0.1 * over, 0);
  go(p.body, lean, side * 0.12 * over, side * 0.05 * over);
  p.body.scale.set(1 + 0.03 * limp, 1, 1 - 0.03 * limp);
  go(p.head, lerp(lerp(-0.7, 0.2, kneel), -1.3, over), side * -0.5 * over, side * 0.3 * over);
  p.jaw.rotation.x += (lerp(0.6, 0.24, limp) - p.jaw.rotation.x) * k;
  const bent = p.hips.rotation.x + p.body.rotation.x;
  W.legs.forEach((L, i) => {
    if (i < 2) {
      const s = i ? -1 : 1;
      const near = s === side;
      // One goes out to catch it; the other is caught beside it.
      const A = (D.arm[i] ||= { x: 0.3, o: 0.4, y: 0, e: 0.6 });
      const [x, o, y, e] = near ? [lerp(lerp(0.4, 1, kneel), 0.96, over), lerp(0.4, 1.16, over), 0, lerp(lerp(0.9, 0.3, kneel), 0.34, over)] : [lerp(lerp(0.2, 0.5, kneel), -0.3, over), lerp(0.6, 1.26, over), 0.5 * over, lerp(0.8, 0.95, over)];
      const q = soon(dt, 13);
      A.x += (x - A.x) * q;
      A.o += (o - A.o) * q;
      A.y += (y - A.y) * q;
      A.e += (e - A.e) * q;
      let lift = 0;
      do {
        hang(L, A.x, s * (A.o + lift), s * -A.y, bent);
        L.knee.rotation.set(-A.e, 0, 0);
        L.foot.rotation.set(0.24 * limp, 0, 0);
        lift += 0.04;
      } while (lift < 1.2 && sunk(m.model, i, 0.03) > 0);
      p.fingers[i].rotation.x += (lerp(0.3, 0.8, limp) - p.fingers[i].rotation.x) * k;
      return;
    }
    const s = i === 3 ? -1 : 1;
    if (over < 0.3) poseFoot(m.model, i, s * 0.1 * kneel, 0.44 * kneel, -0.62 * kneel, 0.95 * kneel);
    else {
      const q = soon(dt, 14);
      go(L.hip, lerp(0.14, s === side ? -0.1 : 0.06, limp), 0, s * 0.16, q);
      go(L.knee, s === side ? 0.42 : 0.2, 0, 0, q);
      go(L.foot, 1.3, 0, 0, q);
    }
  });
  // It lies on what is lowest of it.
  const G = (D.balls ||= [
    [p.hips, 0, -0.1, 0.12, 0.42], [p.body, 0, 0.3, 0.3, 0.5], [p.body, 0, 1.2, 0.2, 0.66], [p.head, 0, 0.35, 0.3, 0.6], [p.head, 0, -0.3, -0.4, 0.5], [p.jaw, 0, -0.1, 0.36, 0.44], [p.jaw, 0, -0.5, 0.2, 0.2],
    ...[2, 3].flatMap((i) => [[W.legs[i].hip, 0, -0.4, 0.05, 0.36], [W.legs[i].knee, 0, 0, 0.02, 0.3], [W.legs[i].foot, 0, 0, 0, 0.24], [W.legs[i].foot, 0, -0.1, 0.55, 0.08]]),
  ]);
  if (over > 0) h.y += under(root, G);
  p.flaps.forEach((f, i) => go(f, i ? 0.1 : lerp(-tip, 0.16, ramp(0.2, 0.7, over)), 0, 0, soon(dt, 26)));
  return over;
}

export function deadSnowYeti(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  fallSnowYeti(m, dt, u, side);
  const g = m.game;
  if (u > 0.8 && !m.yeti?.fell) {
    (m.yeti ||= {}).fell = true;
    const [x, z] = [m.x + sin(m.yaw) * 2.4, m.z + cos(m.yaw) * 2.4];
    g?.fx?.shockwave?.(x, m.y, z, 0xcdeeff, 3.4);
    g?.fx?.dust?.(x, m.y, z, 14, 2.6, 0xe8f2fa);
    g?.shake?.(0.5);
    g?.punch?.(0.3);
  }
  const k = dissolve(1.5, 0.85, [0xb4d0e6, 0xe6f9ff, 0x7fd0ff, 0xffffff], 5);
  o.scale.setScalar(bs * (1 - k * k));
}
