import { DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3 } from 'three';
import { GREAT_BOSSES } from '../data/greatBosses.js';
import { BROOD } from '../data/greatMobs.js';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { lights, turned } from './bossFire.js';
import { BRANNOCH_BONES, BRANNOCH_U, brannochForm, CLOAK_AT, FEELER, HINGE, LIMB, LINK, PLUME_AT, STRAND, TAIL, torn, VISOR_AT } from './brannochForm.js';
import { drape, stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { placeOf, strokePose } from './fighterMoves.js';
import { poseFoot } from './footfall.js';
import { handTo, layHand } from './handTo.js';
import { buildMan, drift, poseMan, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { mix } from './tornBlock.js';

/**
 * How Ser Brannoch goes about it (his body is src/entities/brannochForm.js): or rather, how he is gone about in. His sword arm knows its drills, and
 * does them, by itself if need be; the rest of him hangs where it is held. What holds it has twelve legs that can be seen. Six of them keep his breast open.
 * When it is in a hurry the other six come out of his back and do the running, and his boots come along behind; and when he is hard pressed it does not trouble to pretend, and puts his
 * helm back like a hood. Left alone the arm salutes; the visor goes up, and it is not he who looks out; somebody sets his left arm straight for
 * him, and it falls again; and now and then he puts his helm down against the veil on his sleeve, and nothing in there moves at all until he has done.
 * In the end it leaves him, and does not get far. And he sits down to rest.
 */
const { sin, cos, max, min, abs, exp, floor, hypot, sqrt, PI } = Math;
const TAU = PI * 2;
const U = BRANNOCH_U;
const { scale: BIG, skills: SK } = GREAT_BOSSES.brannoch;
/** So many metres of the floor, in his own units. */
const units = (n) => n / (BIG * U);

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

const CALM = stance({ lean: 0.17, twist: 0.08, turn: 0.03, roll: 0.07, crouch: 0.03, rx: 0.36, ry: -0.31, rz: 0.9, re: -1.48, rb: -1.85, lx: 0.12, ly: 0, lz: 0.16, le: -0.14, x0: -0.05, z0: 0.08, x1: 0.05, z1: -0.06, hx: 0.12, hy: -0.1, hz: -0.22, ra: 0.47, rr: -0.75 });
const UP = stance({ lean: 0.22, twist: 0.3, turn: 0.1, roll: 0.05, crouch: 0.07, rx: -0.14, ry: 0.2, rz: 0.74, re: -1.98, rb: -1.94, lx: 0.2, lz: 0.2, le: -0.24, x0: -0.08, z0: 0.2, x1: 0.1, z1: -0.2, hx: 0.1, hy: 0, hz: -0.12, ra: 0.55, rr: 0.17 }, CALM);

/* What his arm does when nobody has asked it to, by how far into it he is, 0 to 1. */
/** It is before his visor; it is up; it is out in front; and it is back where it lives. */
export const DRILL = [0.16, 0.34, 0.42, 0.54, 0.6, 0.72, 0.82];
export const SALUTE = stance({ lean: 0.02, twist: 0.06, roll: 0.03, hx: 0.3, hy: -0.2, hz: -0.26, rx: -0.23, ry: -1.2, rz: 0.92, re: -1.11, rb: -1.58, ra: 0.23, rr: -0.99 }, CALM);
export const WARD = stance({ lean: 0.04, twist: 0.36, roll: 0.03, hx: 0.3, hy: -0.2, hz: -0.26, rx: -1.41, ry: -0.43, rz: 0.71, re: -1.62, rb: -0.72, ra: -0.23, rr: -0.72 }, CALM);
export const POINTS = stance({ lean: 0.16, twist: -0.24, roll: 0.03, z1: 0.14, hx: 0.3, hy: 0.1, hz: -0.26, rx: -1.22, ry: -1.03, rz: 0.5, re: -0.1, rb: 0.38, ra: 0.54, rr: -1.4 }, CALM);
/** The visor goes up; it is as far out as it cares to come; it has seen enough. */
export const LOOKS = [0.2, 0.3, 0.42, 0.66, 0.74, 0.79];
/** It has his wrist; his hand is where it thinks a hand should be; it lets go. */
export const SETS = [0.18, 0.28, 0.46, 0.64, 0.7];
/** His arm comes up; his helm is against it; and he remembers where he is. */
export const VEILED = [0.14, 0.32, 0.72, 0.84];
export const LEANS = stance({ lean: 0.29, twist: 0.03, roll: -0.04, hx: 0.51, hy: 0.96, hz: 0.14, rx: -1.82, ry: 0.08, rz: -0.36, re: -1.99, rb: -1.82, ra: 0.25, rr: -1.14 }, CALM);

/** Half way up out of the floor again. */
const WRENCH = stance({ lean: 0.4, tip: 0.08, twist: 0.1, turn: 0.04, crouch: 0.16, z0: 0.4, z1: -0.3, rx: -0.67, ry: -0.11, rz: 0.79, re: -2.2, rb: 0.22, lx: 0.3, le: -0.3, ra: 0.2, rr: 0.53 }, UP);
/** Its hand is in his breast; and that is behind his shoulder. */
export const DELVES = stance({ lean: 0.3, twist: 0.12, roll: 0, crouch: 0.08, hx: 0.5, hy: -0.2, z0: 0.14, z1: -0.14, lx: -0.9, ly: 0, lz: 0, le: -1.9, rx: 0.63, ry: 0.23, rz: 0.88, re: -1.66, rb: -2.05, ra: 0.88, rr: 0.98 }, UP);
const HEAVES = stance({ lean: -0.14, tip: -0.04, twist: -0.34, turn: -0.2, crouch: 0.1, z0: 0.3, z1: -0.24, hx: -0.06, hy: 0.3, lx: -2.8, ly: 0, lz: 0.4, le: -0.9, rx: 0.9, ry: 0.61, rz: 1.15, re: -1.72, rb: -0.9, ra: 0.8, rr: -0.14 }, UP);

export const BRANNOCH_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.36, roll: 0.1, crouch: 0.05, hx: -0.06, hz: -0.3 },
  habits: [
    ({ into: u }) => { const D = DRILL; return u < D[2] ? mix(CALM, SALUTE, ramp(D[0], D[1] - 0.06, u)) : u < D[4] ? mix(SALUTE, WARD, ramp(D[2], D[2] + 0.06, u)) : u < D[5] ? mix(WARD, POINTS, ramp(D[4], D[4] + 0.04, u)) : mix(POINTS, CALM, ramp(D[5], D[6], u)); },
    ({ into: u }) => { const k = ramp(LOOKS[0], LOOKS[1], u) * (1 - ramp(LOOKS[4], LOOKS[5], u)); return { hx: 0.3 - 0.34 * k, hy: -0.1 + 0.4 * sin((u - 0.3) * 13) * k, hz: -0.2 + 0.1 * k, lean: 0.17 + 0.05 * k }; },
    ({ into: u }) => ({ roll: 0.07 - 0.05 * ramp(SETS[1], SETS[2], u) * (1 - ramp(SETS[3], SETS[4], u)), hx: 0.3, hy: -0.44 * ramp(SETS[0], SETS[1], u), twist: 0.02 }),
    LEANS,
  ],
  blows: {
    broodcleave: [
      stance({ lean: -0.1, tip: -0.04, twist: 0.36, turn: 0.1, crouch: 0.02, z0: 0.22, z1: -0.24, hx: -0.1, rx: -2.41, ry: -0.36, rz: 0.02, re: -0.82, rb: -2.71, lx: 0.3, lz: 0.3, ra: 0.54, rr: 0.08 }, UP),
      stance({ lean: 0.84, tip: 0.26, twist: -0.16, turn: -0.02, crouch: 0.26, fwd: 0.08, z0: 0.48, z1: -0.34, hx: -0.1, rx: -0.81, ry: -0.3, rz: 0.02, re: -1.19, rb: 0.46, lx: 0.5, lz: 0.4, le: -0.3, ra: 0.36, rr: -0.02 }, UP), { swing: 0.17, late: 0, past: 0.02, hold: 0.3, back: 0.7 },
    ],
    hollowcharge: [
      stance({ lean: 0.3, tip: 0.1, twist: 0.6, turn: 0.24, crouch: 0, hx: -0.2, rx: 0.7, ry: 0.38, rz: 0.72, re: -1.84, rb: -0.53, lx: 0.5, lz: 0.3, le: -0.2, ra: -0.77, rr: -0.44 }, UP),
      stance({ lean: 0.56, tip: 0.2, twist: -0.26, turn: -0.1, crouch: 0, hx: -0.4, rx: -1.27, ry: 0.27, rz: 0.13, re: -1.24, rb: -0.08, lx: 0.9, lz: 0.4, le: -0.2, ra: -0.05, rr: 0.36 }, UP), { swing: 0.2, late: 0, past: 0.02, hold: 0.56, back: 0.6 },
    ],
    sporeburst: [
      stance({ lean: 0.5, tip: 0.12, twist: 0.1, crouch: 0.16, z0: 0.12, z1: -0.12, hx: 0.5, rx: -0.29, ry: -0.33, rz: 0.91, re: -1.99, rb: -1.26, lx: -0.5, lz: 0, le: -1, ra: -0.3, rr: 0.88 }, UP),
      stance({ lean: -0.4, tip: -0.12, twist: 0.04, crouch: 0.04, fwd: 0.04, z0: 0.24, z1: -0.24, x0: -0.14, x1: 0.14, hx: -0.4, rx: 0.22, ry: -0.28, rz: 1.6, re: -0.1, rb: -1.58, lx: 0.4, lz: 1.2, le: -0.4, ra: 0.99, rr: 0.31 }, UP), { swing: 0.16, late: 0.02, past: 0.05, hold: 0.5, back: 0.7 },
    ],
    tendrils: [
      stance({ lean: 0.1, tip: 0.02, twist: -0.4, turn: -0.2, crouch: 0.1, z0: 0.16, z1: -0.2, hx: 0.2, hy: 0.3, lx: 1, lz: 0.5, le: -0.3, rx: 0.9, ry: 0.81, rz: 0.31, re: -1.46, rb: -1.26, ra: 1.05, rr: 0.18 }, UP),
      stance({ lean: 0.44, tip: 0.14, twist: 0.34, turn: 0.14, crouch: 0.16, fwd: 0.05, z0: 0.4, z1: -0.28, hx: -0.16, hy: -0.2, lx: -1.5, ly: 0, lz: 0.1, le: -0.1, rx: 0.9, ry: 0.21, rz: 0.8, re: -1.46, rb: -2.57, ra: 1.15, rr: 0.54 }, UP), { swing: 0.2, late: 0, past: 0.03, hold: 0.44, back: 0.6 },
    ],
    larvaltoss: [HEAVES, stance({ lean: 0.5, tip: 0.16, twist: 0.4, turn: 0.22, crouch: 0.16, fwd: 0.06, z0: 0.42, z1: -0.3, hx: -0.16, hy: -0.16, lx: -1.2, ly: 0, lz: 0, le: -0.2, rx: 0.9, rz: 0.7, ry: 0.2, re: -1.35, rb: -2.51, ra: 1.13, rr: 0.24 }, UP), { swing: 0.18, late: 0, past: 0.04, hold: 0.3, back: 0.7 }],
  },
  stagger: stance({ lean: -0.2, twist: 0.3, turn: 0.12, roll: 0.14, crouch: 0.1, z0: 0.2, z1: -0.36, hx: 0.2, hy: 0.3, hz: -0.4, lx: -0.3, lz: 0.7, le: -0.5, rx: 0.64, rz: 1.46, re: -0.55, rb: -0.35, ry: -0.84, ra: 0.99, rr: 0.13 }, UP),
  beat: { breaths: 1.4, every: 8.6, slouch: 0.05 },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    minds(m, dt, C, does);
    carries(m, dt, C);
    helm(m, dt, C);
    opens(m, dt, C);
    hands(m, dt, C, does);
    winds(m, C);
    walks(m, dt, C, does);
    lashes(m, does);
    lit(m, dt, C, does);
    hangs(m, dt, C);
    sheds(m, dt, C, does);
  },
};

/** Through the windup of his throw: his hand is in there; it has it; it is up behind him; it goes. */
export const TOSS = { reach: 0.17, takes: 0.27, up: 0.62, thrown: 0.8 };
export function brannochTrack(stand, s, wind, blow) {
  const k = clamp(1 + s / wind, 0, 1);
  const { blows } = BRANNOCH_KIND;
  if (blow === 'broodcleave' && s > 0.18 && s < 1.1) return mix(strokePose(stand, blows.broodcleave, s, wind), WRENCH, ramp(0.24, 0.42, s) * (1 - ramp(0.62, 1.08, s)));
  if (blow === 'larvaltoss' && s < 0) {
    if (k < TOSS.takes + 0.04) return mix(stand, DELVES, ramp(0, TOSS.reach, k));
    if (k < TOSS.thrown - 0.06) return mix(DELVES, HEAVES, ramp(TOSS.takes + 0.04, TOSS.up, k));
    return mix(HEAVES, blows.larvaltoss[1], clamp((k - TOSS.thrown + 0.06) / 0.18, 0, 1) ** 1.6);
  }
  return null;
}

/* ------------------------------------------------------------ what is kept in mind ------------------------------------------------------------ */

const habitOf = (m, n) => (m.fighting?.one === BRANNOCH_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
/** The same for what begins and ends by itself. */
const doing = (m, n) => min(1, habitOf(m, n) * 8);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
/** out: how far the running legs are; rear: how far its head is out of his neck, and his helm off it; peek: out of his visor; open: his breast; swell: the caps; hush: how still it is. */
const bodyOf = (m) => (m.brannoch ||= { out: 0, rear: 0, peek: 0, open: 0.1, swell: 1, hush: 0, glow: 1, step: 0, walk: 0, helps: 0, holds: 0, slack: 0, visor: 0, rate: 0, at: Array.from({ length: LINKS }, () => new Matrix4()), legs: Array.from({ length: LEGS }, () => ({ a: new Vector3(), b: new Vector3(), pole: new Vector3(), size: 1 })), grub: { p: new Vector3(), on: 0 } });

const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const [_v, _w, _t, _s, _d, _a, _b, _c, _x, _y, _z] = Array.from({ length: 11 }, () => new Vector3());
const ONE = new Vector3(1, 1, 1);
const AHEAD = new Vector3(0, 0, 1);
const ACROSS = new Vector3(1, 0, 0);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));

/** What it means to do with him, from what he is about. */
function minds(m, dt, C, { s, blow, k }) {
  const B = bodyOf(m);
  const up = m.man?.up || 0;
  const rage = raging(m) ? up : 0;
  let [out, rear, open, swell] = [rage, rage, 0.1 + 0.05 * sin(clock(m) * 1.3) + 0.1 * up, 1];
  let quick = 5;
  if (s != null) {
    const past = s < 0 ? 0 : 1 - ramp(0.5, 1, s);
    if (blow === 'hollowcharge') { out = max(out, s < 0 ? ramp(0.05, 0.6, k) : 1 - ramp(0.62, 1.1, s)); open = s < 0 ? 0.1 + 0.3 * k : 0.5; quick = 12; }
    if (blow === 'sporeburst') {
      open = s < 0 ? lerp(0.1, -0.1, ramp(0.1, 0.8, k)) : 0.1 + 1.05 * past;
      swell = s < 0 ? 1 + 0.42 * smooth(k) + 0.03 * sin(k * k * 90) * k : lerp(1, 0.66, ramp(-0.01, 0.03, s) * (1 - ramp(0.4, 1.2, s)));
      rear = max(rear, s < 0 ? 0 : 0.9 * past);
      quick = 26;
    }
    if (blow === 'tendrils') { open = s < 0 ? 0.1 + 0.5 * ramp(0.4, 0.9, k) : 0.1 + 0.6 * (1 - ramp(0.4, 0.8, s)); quick = 14; }
    if (blow === 'larvaltoss') { open = 0.1 + (s < 0 ? 0.7 * ramp(0, TOSS.reach, k) * (1 - ramp(TOSS.takes + 0.06, TOSS.up, k)) : 0); quick = 14; }
  }
  const to = (key, v, rate) => { B[key] += (v - B[key]) * soon(dt, rate); };
  to('out', out, 9);
  to('rear', rear, s != null && s >= 0 ? 22 : 6);
  to('open', open + 0.3 * clamp(C.hk, 0, 1), quick);
  to('swell', swell, 30);
  to('hush', habitOf(m, 3) * ramp(VEILED[0], VEILED[1], C.into) * (1 - ramp(VEILED[2], VEILED[3], C.into)), 5);
  to('helps', s != null && blow === 'broodcleave' ? (s < 0 ? ramp(0.1, 0.4, k) : 1 - ramp(0.2, 0.5, s)) : 0, 16);
  const u = C.into;
  to('peek', doing(m, 1) * ramp(LOOKS[1], LOOKS[2], u) * (1 - ramp(LOOKS[3], LOOKS[4], u)), 12);
  to('holds', doing(m, 2) * ramp(SETS[0], SETS[1], u) * (1 - ramp(SETS[3], SETS[3] + 0.02, u)), 14);
  B.visor = doing(m, 1) * ramp(LOOKS[0], LOOKS[1], u) * (1 - clamp((u - LOOKS[4]) / (LOOKS[5] - LOOKS[4]), 0, 1) ** 2);
}

/* ------------------------------------------------------------ who is carrying whom ------------------------------------------------------------ */

/** How much higher he is when it has him; and where his boots go. */
export const LIFT = 5;
const DRAGS = [[-1.2, 5.2, -8], [1.4, 4.9, -12]];
function carries(m, dt, C) {
  const { fighter: F, walk: W } = m.model;
  const B = bodyOf(m);
  const w = smooth(clamp(B.out, 0, 1));
  // How far they have gone, in steps; and a few on the spot, to turn.
  const v = hypot(m.avx || 0, m.avz || 0) / (BIG * U);
  const turn = abs(m.yawRate || 0) * 20;
  B.rate = max(v / PACE, turn / PACE, B.out > 0.3 && (v > 2 || turn > 3) ? 1.6 : 0);
  B.step += B.rate * dt;
  B.walk += ((v > 2 || turn > 3 ? 1 : 0) - B.walk) * soon(dt, 9);
  W.legs.forEach((L) => { L.held = w > 0.02 ? w : 0; });
  if (w < 0.002) return;
  const T = clock(m);
  F.base.position.y += (LIFT + 0.7 * sin(B.step * TAU * 2) * B.walk + 0.4 * sin(T * 2.3)) * w * U;
  F.base.position.x += 0.6 * sin(T * 1.7) * w * U;
  const own = W.legs.map((L) => [L.hip.quaternion.clone(), L.knee.quaternion.clone(), L.foot.quaternion.clone()]);
  W.legs.forEach((L, i) => {
    const [x, y, z] = DRAGS[i];
    const back = B.walk * (0.6 + 0.4 * sin(B.step * TAU + i * 2.4));
    poseFoot(m.model, i, x * U, (y + 1.6 * B.walk * max(0, sin(B.step * TAU * 2 + i * 1.7))) * U, (lerp(z * 0.3, z, back) + 1.4 * sin(T * 1.9 + i)) * U, 0.55);
    [L.hip, L.knee, L.foot].forEach((g, n) => { const q = g.quaternion.clone(); g.quaternion.copy(own[i][n]).slerp(q, w); });
  });
}

/* ------------------------------------------------------------ his helm, and his breast ------------------------------------------------------------ */

function helm(m, dt, C) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  // It comes off its head like a hood.
  p.head.rotateX(-1.24 * smooth(clamp(B.rear, 0, 1)));
  p.head.position.set(0, (BRANNOCH_BONES.neck[1] - 1 * B.rear) * U, (BRANNOCH_BONES.neck[2] - 2.4 * B.rear) * U);
  // It nods and lolls as he is walked along.
  p.head.rotateZ(0.13 * C.pace * sin(C.a + 0.7) * (1 - B.rear));
  p.head.rotateX(0.07 * C.pace * sin(C.a * 2 + 0.4) * (1 - B.rear));
  // It is loose, and what is behind it is never still.
  const rattles = 0.03 * max(0, sin(T * 7.3) * sin(T * 1.1)) * (1 - B.hush) + 0.12 * C.pace * max(0, sin(C.a * 2)) + 0.4 * clamp(C.hk, 0, 1);
  p.visor.rotation.x = -(rattles + 1.2 * B.visor + 0.5 * B.rear);
}

function opens(m, dt, C) {
  const p = m.model.parts;
  const B = bodyOf(m);
  for (const [k, s] of SIDES) p[`leaf${k}`].rotation.y = s * (B.open + 0.03 * C.pace * sin(C.a * 2 + s));
  const T = clock(m);
  CAPS.forEach((k, i) => {
    const n = B.swell * (1 + 0.025 * sin(T * 1.4 + i * 1.9));
    p[k].scale.set(n, lerp(n, 1 + (n - 1) * 0.5, 0.6), n);
  });
}
const SIDES = [['L', -1], ['R', 1]];
const CAPS = ['capA', 'capB', 'capC', 'capD'];

/* ------------------------------------------------------------ his left hand ------------------------------------------------------------ */

const PALM = 3.8 * U;
/** In at the breach; and up behind his shoulder; and where he lets go. */
const [IN, BEHIND, GOES] = [[-1.4, 7, 8.6], [-17, 55, -7], [-8, 60, 18]];
function hands(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const G = B.grub;
  G.on = 0;
  if (s != null && blow === 'larvaltoss' && s < 0) {
    const w = ramp(0.02, TOSS.reach, k) * (1 - ramp(TOSS.thrown, TOSS.thrown + 0.1, k));
    on(m, p.body, _t, ...IN);
    if (k > TOSS.takes) { at(_d, ...BEHIND); _t.lerp(_d, ramp(TOSS.takes, TOSS.up, k)); at(_d, ...GOES); _t.lerp(_d, clamp((k - TOSS.up - 0.06) / (TOSS.thrown - TOSS.up - 0.06), 0, 1) ** 1.7); }
    handTo(m, 'L', _t, w, 0.5, PALM * 0.8);
    if (k > TOSS.takes - 0.06) {
      G.on = 1;
      if (k < TOSS.thrown) { on(m, p.handL, G.p, 0.6, -5, 1); G.from = [G.p.x, G.p.y, G.p.z]; } else {
        const u = min(1, (k - TOSS.thrown) / (0.98 - TOSS.thrown));
        const [x, y, z] = G.from || GOES.map((v) => v * U);
        G.p.set(lerp(x, 0, u), lerp(y, 3.4 * U, u) + 20 * U * sin(u * PI), lerp(z, m.throwTo ?? 3.4, u));
      }
    }
  }
  p.larva.visible = !!G.on;
  p.larva.position.copy(G.p);
  const T = clock(m);
  const flies = s != null && blow === 'larvaltoss' && s < 0 && k > TOSS.thrown ? (k - TOSS.thrown) / (1 - TOSS.thrown) : 0;
  p.larva.rotation.set(0.5 + flies * TAU * 1.5 + 0.2 * sin(T * 17), 0.4 * sin(T * 13), 0.3 * sin(T * 11), 'XYZ');
  p.larva.scale.setScalar(G.on ? 0.3 + 0.7 * ramp(TOSS.takes - 0.06, TOSS.takes + 0.12, k ?? 1) : 0.001);
  // It is only hung there, and it swings as the rest of him is walked.
  const slack = C.pace * (1 - B.holds) * (s == null ? 1 : 0);
  if (slack > 0.01) { p.armL.rotateX(0.16 * slack * sin(C.a + 2.2)); p.armL.rotateZ(-0.1 * slack * (1 + sin(C.a * 2 + 1))); p.elbowL.rotateX(-0.2 * slack * (1 + sin(C.a + 1.2))); }
  // Somebody sets it straight for him; and lets it go, and it swings.
  if (B.holds > 0.01) { on(m, p.body, _t, -7.4, 1, 10.6); layHand(m, 'L', _t, _w.set(0.5, -0.5, 0.7), _v.set(0.7, 0, -0.7), B.holds, PALM, 0.4); }
  if (doing(m, 2) && C.into > SETS[3]) B.slack += dt; else B.slack = 0;
  if (B.slack > 0 && B.slack < 2.5) { p.armL.rotateX(-0.62 * exp(-B.slack * 1.9) * sin(B.slack * 6.4)); p.elbowL.rotateX(-0.3 * exp(-B.slack * 2) * max(0, sin(B.slack * 6.4 - 0.7))); }
}

/* ------------------------------------------------------------ what is in there ------------------------------------------------------------ */

/** So many links of it can be seen; and the legs on them, two by two: the first three pair on his breast, the others on the floor when it is wanted. */
export const LINKS = 8;
export const LEGS = 12;
/** How it lies in him from its head down: the first two of these in his helm, and the rest in his breast; and when its head is out at his neck, all in his breast. */
const LIES = [[0, 5, 1], [0, 0.6, -0.6], [0, 11.4, 1.6], [0, 6.6, 2.6], [0, 1.6, 1.6], [0, -2, 0]];
const REARS = [[0, 23.4, 8.6], [0, 21.4, 3.6], [0, 16, 0.8], [0, 9.6, 2.2], [0, 4, 2.4], [0, -1.4, 0.4]];
const KEYS = LIES.map(() => new Vector3());
const LINE = Array.from({ length: 41 }, () => new Vector3());
const FAR = new Float32Array(41);
/** A smooth line through `keys`, and how far along it each point of it is. */
function threads(keys) {
  const n = LINE.length - 1;
  const last = keys.length - 1;
  for (let i = 0; i <= n; i++) {
    const f = (i / n) * last;
    const j = min(last - 1, floor(f));
    const u = f - j;
    const [a, b, c, d] = [keys[max(0, j - 1)], keys[j], keys[j + 1], keys[min(last, j + 2)]];
    for (const q of ['x', 'y', 'z']) LINE[i][q] = 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u ** 3);
    FAR[i] = i ? FAR[i - 1] + LINE[i].distanceTo(LINE[i - 1]) : 0;
  }
  return FAR[n];
}
/** So far along it: where that is, and which way it is going. */
function spot(d, place, way) {
  let i = 1;
  while (i < LINE.length - 1 && FAR[i] < d) i++;
  const f = (d - FAR[i - 1]) / max(1e-6, FAR[i] - FAR[i - 1]);
  way.subVectors(LINE[i], LINE[i - 1]).normalize();
  place.copy(LINE[i - 1]).addScaledVector(way, f * (FAR[i] - FAR[i - 1]));
}
/** A link's place in `out`: its head to `way`, and its back over that. */
function lying(out, place, way, size = 1, roll = 0) {
  _y.crossVectors(way, ACROSS).normalize();
  if (roll) _y.applyAxisAngle(way, roll);
  _x.crossVectors(_y, way);
  return out.makeBasis(_x, _y, way).scale(_s.setScalar(size)).setPosition(place);
}
const nothing = new Matrix4().makeScale(1e-4, 1e-4, 1e-4);

/** Its head, and the length of it. */
function winds(m, C) {
  const { parts: p, links } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const rear = smooth(clamp(B.rear, 0, 1));
  const still = 1 - B.hush;
  const head = placeOf(p.head, m.model.root, _o).clone();
  const body = placeOf(p.body, m.model.root, _m).clone();
  KEYS.forEach((v, i) => {
    at(v, ...LIES[i]).applyMatrix4(i < 2 ? head : body);
    if (rear > 0) { at(_v, ...REARS[i]); if (i < 2) { _v.x += (i ? 1 : 2.2) * sin(T * 2.1) * U; _v.y += 0.9 * sin(T * 3.3) * U; } _v.applyMatrix4(body); v.lerp(_v, rear); }
    v.x += 0.5 * sin(T * 2.4 + i * 1.3) * still * (i > 1 ? 1 : 0) * U;
  });
  const long = threads(KEYS);
  /* Its head looks where his does; or for itself. */
  _q.setFromRotationMatrix(_n.extractRotation(head));
  if (rear > 0) { _r.setFromEuler(_e.set(0.2 + 0.14 * sin(T * 2.7), 0.3 * sin(T * 2.1) + 0.6 * clamp(C.yaw || 0, -0.8, 0.8), 0.1 * sin(T * 1.7), 'YXZ')); _q.slerp(_r, rear); }
  p.maw.quaternion.copy(_q);
  p.maw.position.copy(KEYS[0]);
  if (rear < 1) p.maw.position.addScaledVector(_v.set(0, 1.1 * B.peek, 0.8 + 4.6 * B.peek + 0.3 * sin(T * 1.9) * still).applyQuaternion(_q), (1 - rear) * U);
  for (let i = 0; i < LINKS; i++) {
    const d = (2.4 + (i + 0.5) * LINK) * U;
    spot(min(d, long), _a, _d);
    lying(_o, _a, _d.negate(), d > long ? 0.001 : 1);
    B.at[i].copy(_o);
    for (const o of links) o.setMatrixAt(i, _o);
  }
  for (const o of links) o.instanceMatrix.needsUpdate = true;
  feels(m, T, still, rear);
}
/** What it feels with: out at the sight of his visor, and about. */
function feels(m, T, still, rear) {
  const p = m.model.parts;
  for (const [k, s] of SIDES) {
    const a = sin(T * 2.6 + s) * still;
    const b = sin(T * 3.7 + s * 2.2) * still;
    p[`feeler${k}`].rotation.set(lerp(1.3, 0.8, rear) + 0.14 * a, 0, -s * (0.8 - 0.3 * rear + 0.14 * b), 'ZXY');
    p[`tip${k}`].rotation.set(lerp(-0.8, 0.5, rear) + 0.4 * b, 0, -s * (0.1 + 0.3 * a));
  }
}

/** One of its legs from `a` to `b`, `size` as big as it was made, its knee toward `pole`. */
function limb(m, i, a, b, pole, size) {
  const L0 = bodyOf(m).legs[i];
  L0.a.copy(a);
  L0.b.copy(b);
  L0.pole.copy(pole);
  L0.size = size;
  const [up, low] = [LIMB.up * size * U, LIMB.low * size * U];
  _d.subVectors(b, a);
  const far = _d.length() || 1e-6;
  _d.divideScalar(far);
  const d = clamp(far, abs(up - low) + 1e-4, (up + low) * 0.999);
  const along = (up * up - low * low + d * d) / (2 * d);
  _z.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  _c.copy(a).addScaledVector(_d, along).addScaledVector(_z, sqrt(max(0, up * up - along * along)));
  _w.copy(a).addScaledVector(_d, d);
  const [A, L] = m.model.limbs;
  const lay = (o, from, to) => {
    _y.subVectors(to, from).normalize();
    _x.crossVectors(_y, _z).normalize();
    _s.crossVectors(_x, _y);
    _o.makeBasis(_x, _y, _s).scale(_s.setScalar(size)).setPosition(from);
    o.setMatrixAt(i, _o);
  };
  lay(A, a, _c);
  lay(L, _c, _w);
}
/** How far it goes at a step, in units; and where the six that run come out of him, how they are kept, and where they stand: [x, y, z]. */
export const PACE = 30;
const OUT_AT = [[6.4, 9.6, -3.6], [6.8, 6.6, -3.4], [5.8, 3.4, -3.6]];
const KEPT = [[11.6, 18.2, -2.4], [7.8, 0.6, -5.2], [6, -4, -5]];
const BENDS = [[0.3, 1, -0.7], [1, 0.1, -0.5], [1, 0, -0.5]];
export const STANDS = [[17, 16], [23, -2], [16, -18]];
export const GROWN = 2.55;
const GRIPS = [11.2, 8, 4.8];
function walks(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const still = 1 - B.hush;
  const body = placeOf(p.body, m.model.root, _m).clone();
  const [vx, vz] = [(m.avx || 0) / (BIG * U), (m.avz || 0) / (BIG * U)];
  const [cy, sy] = [cos(m.yaw || 0), sin(m.yaw || 0)];
  const [ax, az] = [vx * cy - vz * sy, vx * sy + vz * cy];
  const turn = m.yawRate || 0;
  const bursts = s != null && blow === 'sporeburst' && s >= 0 ? 1 - ramp(0.5, 0.9, s) : 0;
  for (let i = 0; i < LEGS; i++) {
    const side = i % 2 ? 1 : -1;
    const n = i >> 1;
    if (n < 3) {
      // These hold him open.
      const leaf = p[side > 0 ? 'leafR' : 'leafL'];
      const y = GRIPS[n];
      at(_a, side * 2.6, y - 0.6, 3).applyMatrix4(body);
      on(m, leaf, _b, side * (torn(y, side) + 0.5 - HINGE[0]), y - HINGE[1], 8.2 - 0.3 * abs(n - 1) - HINGE[2]);
      // (Now and then one of them takes a better hold.)
      const moves = max(0, sin(T * 1.7 + i * 2.1)) ** 12 * still;
      _b.y += (1.6 * moves + 5 * bursts) * U;
      _b.z += (1.4 * moves + 3 * bursts) * U;
      _b.x += side * 5 * bursts * U;
      let size = 0.62;
      if (n === 0 && B.visor > 0.01) { on(m, p.visor, _t, side * 2.6, -4.6, 6.4); _b.lerp(_t, ramp(0, 0.2, B.visor)); size = lerp(0.62, 0.95, min(1, B.visor * 3)); }
      if (n === 1 && side < 0 && B.holds > 0.01) { on(m, p.handL, _t, 0, 1.4, 1.6); _b.lerp(_t, min(1, B.holds * 1.6)); size = lerp(0.62, 0.95, B.holds); }
      limb(m, i, _a, _b, _v.set(side * 0.5, 0.5, 1).transformDirection(body), size);
      continue;
    }
    // And these run.
    const j = n - 3;
    const w = smooth(clamp(B.out * 1.5 - 0.16 * j - (side > 0 ? 0.1 : 0), 0, 1));
    const [x, y, z] = OUT_AT[j];
    at(_a, side * x, y, z).applyMatrix4(body);
    at(_b, side * KEPT[j][0], KEPT[j][1], KEPT[j][2]).applyMatrix4(body);
    _b.y += 1.4 * max(0, sin(T * 1.3 + i)) ** 6 * still * U;
    _v.set(side * BENDS[j][0], BENDS[j][1], BENDS[j][2]).transformDirection(body);
    let size = lerp(0.84 - 0.16 * j, GROWN, w);
    if (w > 0) {
      const [fx, fz] = [side * STANDS[j][0], STANDS[j][1]];
      // As fast back under him as he goes over it, and through the air to where it is wanted next: two sets of three.
      const beat = (B.step + ((j + (side > 0 ? 1 : 0)) % 2) * 0.5) % 1;
      const air = beat < 0.42 ? beat / 0.42 : 0;
      const [ox, oz] = [ax + turn * fz, az - turn * fx].map((v) => (B.rate > 0.01 ? v / B.rate : 0));
      const where = (air ? smooth(air) - 0.5 : 0.5 - (beat - 0.42) / 0.58) * 0.58;
      at(_t, fx + ox * where * B.walk, (9 * sin(air * PI) * B.walk) + 0.3, fz + oz * where * B.walk);
      // (It stands on the floor, whatever he does, and however far his own legs have let him down.)
      const step = _t.y - m.model.root.position.y;
      _b.lerp(_t, w);
      _b.y = lerp(_b.y, step, w) + 11 * sin(w * PI) * U;
      _v.lerp(_t.set(side * 0.8, 1, j === 0 ? 0.3 : j === 1 ? 0 : -0.4), w).normalize();
    }
    if (j === 0 && B.helps > 0.01) {
      // Two of them have hold of his sword with him.
      if (side > 0) on(m, p.elbowR, _t, 2.6, -6, 0); else on(m, p.hand, _t, 0, -5.4, 0);
      const h = B.helps * (1 - w);
      _b.lerp(_t, h);
      size = lerp(size, side > 0 ? 1.2 : 1.9, h);
      _v.lerp(_d.set(side * 0.5, 1, -0.7), h).normalize();
    }
    limb(m, i, _a, _b, _v, size);
  }
  for (const o of m.model.limbs) o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ what he sends along the floor ------------------------------------------------------------ */

const { arms: ARMS, spread: SPREAD } = SK.tendrils;
/** How many lengths there are to each; how far out from him they come down; and how far they go. */
export const LENGTHS = 19;
const DOWN = 22;
const FALLS = 44;
export const REACH = units(SK.tendrils.l);
/** How much of them is out: they come down about his feet; they go; and they are drawn in again. */
export const outBy = (s, wind) => { const k = clamp(1 + s / wind, 0, 1); return s < 0 ? lerp(0, FALLS * 0.9, ramp(0.46, 0.8, k)) + (REACH - DOWN + FALLS * 0.1) * clamp((s + 0.15) / 0.17, 0, 1) ** 1.3 : (REACH - DOWN + FALLS) * (1 - ramp(0.4, 0.86, s)); };
function lashes(m, { s, wind, blow }) {
  const { strands, parts: p } = m.model;
  const out = s != null && blow === 'tendrils' ? outBy(s, wind) : 0;
  for (const o of strands) o.visible = out > 0.5;
  if (!(out > 0.5)) return;
  const T = clock(m);
  const wild = s < 0 ? 1 : 1 - ramp(0, 0.3, s);
  const way = (n, d, v) => {
    const a = (n - (ARMS - 1) / 2) * SPREAD;
    const side = (2.6 * sin(d * 0.13 - T * 9 + n * 2) * wild + 1.2 * sin(d * 0.21 + n * 3)) * clamp(d / 40, 0, 1);
    if (d < FALLS) {
      // Out over the edge of his breast, and down.
      const u = d / FALLS;
      on(m, p.body, v, (n - 1) * 1.7, 5, 8);
      at(_t, sin(a) * 13, v.y / U + 5, cos(a) * 13);
      at(_c, sin(a) * DOWN, 1.8, cos(a) * DOWN);
      const [x, y, z] = ['x', 'y', 'z'].map((q) => v[q] * (1 - u) ** 2 + 2 * _t[q] * u * (1 - u) + _c[q] * u * u);
      v.set(x, y, z);
    } else { const f = DOWN + d - FALLS; at(v, sin(a) * f, 1.8 + 0.9 * sin(d * 0.3 + T * 8) * wild, cos(a) * f); }
    v.x += cos(a) * side * U;
    v.z -= sin(a) * side * U;
  };
  for (let n = 0; n < ARMS; n++) for (let i = 0; i < LENGTHS; i++) {
    const d = i * STRAND * 0.98;
    const left = clamp((out - d) / (STRAND * 0.98), 0, 1);
    if (left < 0.04) { for (const o of strands) o.setMatrixAt(n * LENGTHS + i, nothing); continue; }
    way(n, d, _a);
    way(n, d + STRAND * 0.98 * left, _b);
    _d.subVectors(_b, _a).normalize();
    const thin = lerp(0.45, 1.25, clamp((out - d) / 40, 0, 1));
    _o.compose(_a, _q.setFromUnitVectors(AHEAD, _d), _s.set(thin, thin, max(0.05, _a.distanceTo(_b) / (STRAND * U))));
    for (const o of strands) o.setMatrixAt(n * LENGTHS + i, _o);
  }
  for (const o of strands) o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ what is alight, and what hangs ------------------------------------------------------------ */

function lit(m, dt, C, { s, k }) {
  const B = bodyOf(m);
  const T = clock(m);
  const up = m.man?.up || 0;
  const coil = s != null && s < 0 ? k : 0;
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s);
  B.glow += (0.74 + 0.14 * up + 0.36 * coil + 0.5 * lands + 0.3 * clamp(C.hk, 0, 1) + 0.2 * B.rear - 0.34 * B.hush - B.glow) * soon(dt, 9);
  lights(m.model.fire, B.glow + 0.07 * sin(T * 1.9), clamp(0.3 * coil + 0.5 * lands, 0, 1));
}

function hangs(m, dt, C) {
  const p = m.model.parts;
  const t = clock(m);
  const [x, z] = drift(m, C, t, 1);
  const { sp } = m.fighting;
  const B = bodyOf(m);
  const flies = clamp(x, -0.3, 0.34);
  swing(m, 'plume', p.plume, dt, { x: max(-0.1, flies * 0.9 - p.head.rotation.x * 0.7), z: z * 1.3, stiff: 40, damp: 3.4 });
  // His own cloak lies down his back, however far over that is, and hangs from where it leaves it. However fast he goes it is never over his head.
  const over = sp.lean + sp.tip;
  swing(m, 'cloak', p.cloak, dt, { x: clamp(flies * 0.8 + 0.06 - (over < 0 ? 0.9 : 0.12) * over + 0.12 * B.out, -0.16, max(0.1, 0.84 - max(0, over))), z: z * 0.6 - sp.roll, stiff: 30, damp: 4 });
  stirDrape(m.model.cloak, dt, { fwd: 0.62 * over - 0.7 * flies - 0.2 * B.out * (1 - clamp(over, 0, 1)), side: -0.5 * z, open: 0.04 * C.run, wave: [0.03 + 0.05 * C.pace, t * 2.1 + C.a] });
  // Her veil is so light that everything moves it.
  _q.setFromRotationMatrix(_m.extractRotation(placeOf(p.armR, m.model.root, _m))).invert();
  p.veil.quaternion.copy(_q);
  p.veil.rotateY(1.2);
  swing(m, 'tail', p.tail, dt, { x: 0.12 * sin(t * 2.3), z: 0.3 + 0.8 * hypot(x, z) + 0.12 * sin(t * 1.7), stiff: 26, damp: 2.6 });
  swing(m, 'end', p.tailEnd, dt, { x: 0.2 * sin(t * 2.9 + 1), z: 0.1 + 0.4 * hypot(x, z) + 0.2 * sin(t * 2.2 + 0.7), stiff: 20, damp: 2.2 });
}

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const DUST = [BROOD.spore, 0xf0b8ff, 0xe89af6, 0x9a48ae];
const SLIME = [0xf4ead0, BROOD.spore, 0xd8c6a0, 0xf0b8ff];
const STONE = [0x6a6070, 0x4a4450, 0x8a8494, 0x3a3440];
function sheds(m, dt, C, { s, wind, blow }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const B = bodyOf(m);
  const once = (key, when) => { const now = when && B[key] !== true; B[key] = when; return now; };
  // They let a little go all the time.
  for (const { R } of monsterEvents(m, 'spores', 7 + 9 * C.pace)) { const k = CAPS[floor(R() * 3)]; p[k].localToWorld(at(_v, (R() - 0.5) * 8, 4.6, (R() - 0.5) * 8)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, -0.1 - R() * 0.2, (R() - 0.5) * 0.4, DUST[floor(R() * 4)], 0.07, 2.2, -0.05); }
  if (once('bursts', s != null && blow === 'sporeburst' && s >= 0 && s < 0.3)) for (const k of CAPS) {
    p[k].localToWorld(at(_v, 0, 5, 0));
    g.fx.burst?.(_v.x, _v.y, _v.z, DUST, 26, 5, 0.12, 1.3);
    g.vfx?.puff?.(_v.x, _v.y, _v.z, { color: 0x9a48ae, size: 1.6, life: 1.2 });
  }
  if (once('lands', s != null && blow === 'larvaltoss' && s >= 0 && s < 0.3)) { m.obj.localToWorld(_v.set(0, 0.2, m.throwTo ?? 3.4)); g.fx.burst?.(_v.x, _v.y, _v.z, SLIME, 40, 6, 0.15, 0.9); }
  if (once('stamps', B.out > 0.9)) for (const side of [-1, 1]) for (const [x, z] of STANDS) { m.obj.localToWorld(at(_v, side * x, 0, z)); g.fx.dust?.(_v.x, _v.y, _v.z, 3, 1.4, 0x7a7488); }
  if (once('wakes', s != null && blow === 'tendrils' && s > -0.16 && s < 0.2)) { m.obj.localToWorld(at(_v, 0, 0, DOWN)); g.fx.dust?.(_v.x, _v.y, _v.z, 9, 2.4, 0x7a7488); }
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/**
 * By seconds since: it goes through him from end to end; it is out at his breast, and all of it; his knees go, and he is sitting down. He has found the
 * veil; his visor comes down. It has got so far; it turns over; its light is out; the last of his. And he is gone.
 */
export const DONE = { jerks: 0.36, comes: 0.3, clear: 1.7, sinks: 1.1, sits: 1.9, finds: 2.7, bows: 3, stops: 2.7, turns: 3.3, out: 3.8, dims: 4.6, gone: 5.4 };
const JOINTS = {
  base: [turned(-0.1, 0, 0.05), turned(-0.12)], body: [turned(-0.4, -0.2, 0.1), turned(0.36, 0.1, -0.06)], head: [turned(-0.6, 0.3, 0.2), turned(0.5, 0.62, 0.12)],
  armL: [turned(-0.7, 0, -1), turned(-0.9, 0, -0.1)], armR: [turned(-0.7, 0, 0.8), turned(-0.5, 0, 0.3)], elbowL: [turned(-0.7), turned(-1.5)], elbowR: [turned(-0.9), turned(-1.1)],
};
/** Where he sits; where his boots are then; and his sword across his knees: where he has it, and which way it lies. */
const SITS = [0, 7.4, -7];
const BOOTS = [[-2.4, 13], [2.8, 9]];
const LAID = { at: [9.4, 15.4, 7], way: [-0.97, 0.03, 0.22] };
/** Its road: from the bottom of his breast, out over the edge, down him, and along the floor. The first three of them are in his breast. */
const ROAD = [[0, 1, 0.6], [0, 7, 2], [0.4, 7.6, 11], [0.6, 5, 21], [-1, 1.9, 31], [4, 1.9, 42], [-3, 1.9, 54], [2, 1.9, 66]];
const ROADS = ROAD.map(() => new Vector3());
/** How far along that its head is, `u` seconds after, in units. */
export const crawled = (u) => 5 + 62 * smooth(clamp((u - DONE.comes) / (DONE.stops - DONE.comes), 0, 1)) + 2 * sin(clamp((u - DONE.stops) / (DONE.turns - DONE.stops), 0, 1) * PI);

export function rests(m, dt, u, side = 1) {
  const { root, parts: p, walk: W, fighter: F, mat, fire, links, limbs, strands } = m.model;
  const o = m.obj;
  const B = bodyOf(m);
  const T = clock(m);
  const { base } = F;
  m.lasts = DONE.gone + 0.8;
  const joints = { base, body: p.body, head: p.head, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.ending ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), legs: W.legs.flatMap((L) => [L.hip, L.knee, L.foot].map((g) => g.quaternion.clone())),
    neck: p.head.position.clone(), sword: p.hand.quaternion.clone(), limbs: B.legs.map((n) => ({ a: n.a.clone(), b: n.b.clone(), pole: n.pole.clone(), size: n.size })), open: B.open, swell: B.swell, R: monsterDice(m, 'rests', 0),
    balls: [[p.hip, 0, -5.4, -1, 1.6], [p.footL, 0, -2, 6, 0.8], [p.footR, 0, -2, 6, 0.8]].map(([j, ...v]) => [j, ...v.map((n) => n * U)]),
  });
  const jerk = ramp(0, DONE.jerks, u);
  const sits = ramp(DONE.sinks, DONE.sits, u);
  const shakes = (1 - ramp(DONE.jerks, DONE.clear, u)) * jerk;
  for (const [k, j] of Object.entries(joints)) j.quaternion.copy(D.from[k]).slerp(JOINTS[k][0], jerk).slerp(JOINTS[k][1], sits);
  p.body.rotateX(0.07 * sin(u * 31) * shakes);
  p.head.rotateZ(0.1 * sin(u * 27 + 1) * shakes);
  p.body.scale.setScalar(1);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);
  // (What was carrying him has let go.)
  base.position.copy(D.at).lerp(F.at, clamp(u / 0.34, 0, 1) ** 2).lerp(at(_v, SITS[0], SITS[1], SITS[2]), sits);
  // His boots go out before him.
  W.legs.forEach((L, i) => {
    const w = ramp(0.1, DONE.sinks, u);
    poseFoot(m.model, i, BOOTS[i][0] * U * sits, 5 * sin(sits * PI) * U * (i ? 1 : 0.4), BOOTS[i][1] * U * sits, 0);
    [L.hip, L.knee, L.foot].forEach((g, n) => { const q = g.quaternion.clone(); g.quaternion.copy(D.legs[i * 3 + n]).slerp(q, w); });
  });
  base.position.y += under(o, D.balls, 0.01);

  /* His sword across his knees, and his other hand on the veil. */
  const lays = ramp(DONE.sinks + 0.2, DONE.sits + 0.1, u);
  handTo(m, 'R', at(_t, ...LAID.at), lays, 0.5, 0.6 * U);
  _q.setFromRotationMatrix(_m.extractRotation(placeOf(p.elbowR, root, _m))).invert();
  // (It goes up, and over, and down: never by way of the floor.)
  _d.set(0.3, 0.95, -0.1).lerp(_v.set(...LAID.way), ramp(DONE.sinks + 0.3, DONE.sits + 0.16, u)).normalize();
  _r.setFromUnitVectors(_v.set(0, 1, 0), _d);
  p.hand.quaternion.copy(D.sword).slerp(_q.multiply(_r), ramp(0.1, 0.9, u));
  p.handR.quaternion.copy(p.hand.quaternion);
  p.handR.rotateX(-PI / 2);
  p.handL.rotation.set(0, 0, 0);
  const finds = ramp(DONE.sits, DONE.finds, u);
  if (finds > 0) layHand(m, 'L', on(m, p.armR, _t, -3.4, -6.4, 3.4), _w.set(1, 0.3, -0.1), _v.set(0.1, 0, -1), finds, PALM, 0.5);

  /* His helm, that is only his now. */
  const shuts = clamp((u - DONE.bows) / 0.16, 0, 1) ** 2;
  p.head.position.copy(D.neck).lerp(at(_v, ...BRANNOCH_BONES.neck), ramp(0.2, 1, u));
  p.visor.rotation.x = -0.9 * ramp(0, 0.2, u) * (1 - shuts) + (u > DONE.bows + 0.16 ? -0.08 * exp(-(u - DONE.bows - 0.16) * 9) * abs(sin((u - DONE.bows) * 24)) : 0);
  const open = lerp(D.open, 1.1, ramp(0, DONE.jerks, u)) - 0.86 * ramp(DONE.clear, DONE.sits + 0.3, u);
  for (const [k, s] of SIDES) p[`leaf${k}`].rotation.y = s * open;
  const wilts = ramp(DONE.clear, DONE.out, u);
  CAPS.forEach((k) => { p[k].scale.set(lerp(D.swell, 0.8, wilts), lerp(D.swell, 0.56, wilts), lerp(D.swell, 0.8, wilts)); });
  p.larva.visible = false;
  for (const n of strands) n.visible = false;

  leaves(m, u, D);

  /* His lights: it had most of them. */
  const flick = u > DONE.stops && u < DONE.out ? 0.7 + 0.3 * sin(u * 37) : 1;
  lights(fire, max(0.04, (1 + 0.4 * shakes) * flick * (1 - 0.6 * ramp(DONE.stops, DONE.out, u)) * (1 - 0.94 * ramp(DONE.out, DONE.dims, u))), 0.4 * shakes);
  mat.emissive?.setRGB(0, 0, 0);
  const k = soon(dt, 5);
  p.plume.rotation.x += (-0.3 - p.plume.rotation.x) * k;
  // His cloak goes out on the floor behind him.
  p.cloak.rotation.x += (0.1 * sits - p.cloak.rotation.x) * soon(dt, 5 + 20 * sits);
  p.cloak.rotation.z += (0 - p.cloak.rotation.z) * k;
  p.cloak.scale.set(1 + 0.1 * sits, 1 - 0.15 * sits, 1);
  stirDrape(m.model.cloak, dt, { fwd: -0.16 * sits, open: 0.05 * sits });
  _q.setFromRotationMatrix(_m.extractRotation(placeOf(p.armR, root, _m))).invert();
  p.veil.quaternion.copy(_q);
  p.veil.rotateY(1.2);
  p.tail.rotation.set(0.05 * sin(T), 0, 0.2);
  p.tailEnd.rotation.set(0.06 * sin(T * 1.2), 0, 0.1);
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0, open: 0.2 * sits });
  // His coat is under him, and what is not lies over his knees.
  p.skirts.scale.set(1 + 0.12 * sits, 1 - 0.66 * sits, 1 + 0.12 * sits);
  for (const n of [...links, ...limbs]) n.instanceMatrix.needsUpdate = true;
  spills(m, u, D);
}

/** It goes: its head first, and leg after leg; and it is no good at being outside. */
function leaves(m, u, D) {
  const { root, parts: p, links } = m.model;
  const B = bodyOf(m);
  const body = placeOf(p.body, root, _m).clone();
  ROADS.forEach((v, i) => { at(v, ...ROAD[i]); if (i < 3) v.applyMatrix4(body); });
  threads(ROADS);
  const went = crawled(u);
  const free = ramp(0.06, 0.5, u);
  // Over on its back.
  const roll = PI * ramp(DONE.turns - 0.4, DONE.turns, u);
  const curls = ramp(DONE.turns - 0.2, DONE.out, u);
  const place = (i, back) => {
    spot(max(0.05, went - back) * U, _a, _d);
    // (It throws itself over.)
    _a.y += (3.4 * (roll / PI) + 5.4 * sin(roll)) * U;
    // It has no room to be straight in; and it is never quite straight out of it.
    lying(_o, _a, _d, 1, roll);
    if (free < 1 && i >= 0) { _o.decompose(_a, _q, _s); B.at[i].decompose(_b, _r, _t); _b.lerp(_a, free); _r.slerp(_q, free); _o.compose(_b, _r, ONE); }
    return _o;
  };
  place(-1, 0).decompose(_a, _q, _s);
  p.maw.position.lerp(_a, free);
  p.maw.quaternion.slerp(_q, free);
  for (const [k, s] of SIDES) { p[`feeler${k}`].rotation.set(0.7 + 0.24 * sin(u * 9 + s) * (1 - curls), 0, -s * (0.5 - 0.3 * curls)); p[`tip${k}`].rotation.set(0.5 + 1.2 * curls, 0, -s * 0.2); }
  const seen = [];
  for (let i = 0; i < LINKS; i++) {
    const M = place(i, 3.6 + i * LINK);
    seen.push(M.clone());
    for (const n of links) n.setMatrixAt(i, M);
  }
  for (let i = 0; i < LEGS; i++) {
    const s = i % 2 ? 1 : -1;
    const n = i >> 1;
    const M = seen[min(LINKS - 1, n + 1)];
    at(_a, s * 3, -0.2, 0).applyMatrix4(M);
    // On the floor where there is one, and against him where there is not; and at the last folded over itself.
    const a = went * 0.42 + n * 1.2 + (s > 0 ? PI : 0);
    const wide = s * lerp(3 + 7 * free, 2.4, curls);
    at(_b, wide, lerp(-3.6, -6, curls), 2.6 * cos(a) * (1 - curls)).applyMatrix4(M);
    if (curls < 0.5 && roll < 0.2) _b.y = _a.y < 6 * U ? (0.2 + 2.4 * max(0, sin(a))) * U : max(0.2 * U, _b.y);
    _b.y = max(_b.y, 0.2 * U);
    _v.set(s * 0.8, lerp(1, 0.4, curls), 0.1).transformDirection(M);
    _v.y = max(0.2, _v.y);
    let size = lerp(0.62, 0.8, free);
    if (u < 0.5) { const was = D.limbs[i]; const w = ramp(0, 0.45, u); _a.lerp(was.a, 1 - w); _b.lerp(was.b, 1 - w); _v.lerp(was.pole, 1 - w); size = lerp(was.size, size, w); }
    limb(m, i, _a, _b, _v, size);
  }
}

/** What the ground makes of it, and the air. */
function spills(m, u, D) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  const { R } = D;
  const heap = (x, y, z, n, v, pal) => { m.obj.localToWorld(at(_v, x, y, z)); g.fx.dust?.(_v.x, _v.y, _v.z, 5, 2, 0x6a6474); for (let i = 0; i < n; i++) g.fx.emit(_v.x + (R() - 0.5) * 1.2, _v.y + 0.1, _v.z + (R() - 0.5) * 1.2, (R() - 0.5) * v, v * (0.3 + R() * 0.7), (R() - 0.5) * v, pal[floor(R() * 4)], 0.11, 0.9); };
  if (once('split', 0.12)) { p.body.localToWorld(at(_v, 0, 7, 9)); g.fx.burst?.(_v.x, _v.y, _v.z, DUST, 40, 5, 0.13, 1.1); }
  if (once('sat', DONE.sits - 0.06)) heap(0, 0, -7, 16, 3, STONE);
  if (once('turned', DONE.turns)) heap(0, 0, 48, 8, 2, SLIME);
  if (once('ends', DONE.out)) heap(0, 1, 46, 16, 1.6, DUST);
  // And the caps give up what they have.
  for (const { R: r } of monsterEvents(m, 'wilts', 40, u > DONE.clear && u < DONE.dims)) { p[CAPS[floor(r() * 4)]].localToWorld(at(_v, (r() - 0.5) * 9, 4, (r() - 0.5) * 9)); g.fx.emit(_v.x, _v.y, _v.z, (r() - 0.5) * 0.6, 0.3 + r() * 0.5, (r() - 0.5) * 0.6, DUST[floor(r() * 4)], 0.08, 1.8, -0.2); }
}

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

/** Many of one piece, drawn at once: what of it is painted, and what of it is alight. */
function many(root, form, piece, mat, fire, n) {
  return ['solid', 'glow'].filter((k) => form.geos[piece][k]).map((k) => {
    const o = new InstancedMesh(form.geos[piece][k], k === 'glow' ? fire : mat, n);
    o.instanceMatrix.setUsage(DynamicDrawUsage);
    o.frustumCulled = false;
    o.boundingSphere = new Sphere(new Vector3(0, 1, 0), 4);
    o.userData.sharedGeo = true;
    o.castShadow = k === 'solid';
    for (let i = 0; i < n; i++) o.setMatrixAt(i, nothing);
    root.add(o);
    return o;
  });
}
const LOOK = {
  unit: U, bones: BRANNOCH_BONES, burns: true, kind: BRANNOCH_KIND, held: 'sword', skirts: 'skirts', skirtTop: -1,
  weapon: { grip: 0, palm: 0.02 }, hem: { stiff: 60, damp: 6, wide: 0.18 }, gait: { stride: 0.86, lift: 0.09, swing: 0.8, wide: 0.02, round: 0.5 },
  extra(p, hang) {
    p.visor = hang(p.head, VISOR_AT, 'visor');
    p.plume = hang(p.head, PLUME_AT, 'plume');
    for (const [k, s] of SIDES) p[`leaf${k}`] = hang(p.body, [s * HINGE[0], HINGE[1], HINGE[2]], `leaf${k}`);
    p.cloak = hang(p.body, CLOAK_AT, 'cloak');
    p.capA = hang(p.armL, [-2.2, 4.8, -1.4], 'capA');
    p.capB = hang(p.body, [5.4, 11.4, -4.6], 'capB');
    p.capC = hang(p.head, [-2.7, 9.6, 0.4], 'capC');
    p.capD = hang(p.hip, [-6, -3.4, 2.4], 'capD');
    p.veil = hang(p.armR, [3.8, -7.4, 1.4], null);
    p.tail = hang(p.veil, [0, 0, 0], 'tailA');
    p.tailEnd = hang(p.tail, [0, -TAIL + 0.3, 0], 'tailB');
    const root = p.hip.parent;
    p.maw = hang(root, [0, 48, 1], 'maw');
    for (const [k, s] of SIDES) { p[`feeler${k}`] = hang(p.maw, [s * 2.1, 1.3, 2.4], 'feelerA'); p[`tip${k}`] = hang(p[`feeler${k}`], [0, FEELER, 0], 'feelerB'); }
    p.larva = hang(root, [0, 30, 0], 'larva');
    p.larva.scale.setScalar(0.001);
    p.larva.visible = false;
  },
};
export function buildBrannoch() {
  const form = brannochForm();
  const model = buildMan(form, LOOK);
  const { root, parts: p, fire, mat, walk } = model;
  fire.toneMapped = false;
  // The one arm of him that is his own is steady, whatever the rest is made to do.
  model.fighter.carry = 0.1;
  walk.busy = /wind|broodcleave|hollowcharge|sporeburst|tendrils|larvaltoss|recover|stagger/;
  model.links = many(root, form, 'link', mat, fire, LINKS);
  model.limbs = ['limbA', 'limbB'].flatMap((k) => many(root, form, k, mat, fire, LEGS));
  model.strands = many(root, form, 'strand', mat, fire, ARMS * LENGTHS);
  for (const o of model.strands) o.visible = false;
  p.cloak.traverse((o) => { if (o.isMesh) model.cloak = drape(o, { top: -9 * U, wide: 0.4, stiff: 34, damp: 5, behind: true }); });
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  // A picture of him is taken as he is built.
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 12; i++) poseMan(still, 0.1, { t: 0 });
  for (const o of [...model.links, ...model.limbs]) o.computeBoundingBox();
  return model;
}
