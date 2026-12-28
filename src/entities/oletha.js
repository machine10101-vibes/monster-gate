import { BoxGeometry, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Sphere, Vector3 } from 'three';
import { GREAT_BOSSES } from '../data/greatBosses.js';
import { BROOD } from '../data/greatMobs.js';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { lights, turned } from './bossFire.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { dropHeld, placeOf } from './fighterMoves.js';
import { handTo } from './handTo.js';
import { buildMan, drift, poseMan, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { CROWN_AT, DISTAFF, JAW, OLE_BONES, OLE_U, olethaForm, RIDER, SPINDLE, WEB, WIND } from './olethaForm.js';
import { mix } from './tornBlock.js';

/**
 * How Mother Oletha goes about it (her body is src/entities/olethaForm.js): she does not. What is on her back walks, on six legs, and has her in its arms; a foot
 * of it that is put down stays where it is until it is lifted. She spins, and that is hers: the thread comes off the distaff and through her fingers and the
 * spindle hangs from it and turns. Left alone she draws it out as far as the floor; or tries her keys, and it is none of them; or is told something, and
 * says it; or is let go of for a moment, and there is nobody there. For the Binding Ring it holds her under it and turns her like the spindle. Under half
 * health it has climbed up behind her crown. In the end it sets her on her feet, and winds her up, as she did her sisters, so that she will not be cold.
 */
const { sin, cos, max, min, abs, exp, floor, hypot, acos, atan2, PI } = Math;
const TAU = PI * 2;
const U = OLE_U;
const { scale: BIG, skills: SK } = GREAT_BOSSES.oletha;
/** So many metres of the floor, in her own units. */
const units = (n) => n / (BIG * U);

/* ------------------------------------------------------------ how she is held ------------------------------------------------------------ */

const CALM = stance({ lean: 0.06, twist: 0.04, rx: 0.37, ry: 0.4, rz: 0.64, re: -1.37, rb: -1.66, ra: 0.17, lx: -0.7, ly: 0, lz: 0.1, le: -1.2, hx: 0.1, hy: 0.06, hz: 0.04 });
const UP = stance({ lean: 0.16, twist: 0.12, rx: 0.24, ry: 0.4, rz: 0.68, re: -1.49, rb: -1.53, ra: 0.18, lx: -0.5, ly: -0.1, lz: 0.5, le: -1.2, hx: 0.02, hy: -0.06 }, CALM);

/* What she does when nobody has asked her to, by how far into it she is, 0 to 1. */
/** The spindle is on its way down; it is at the floor; and is wound up again. */
export const SPINS = [0.06, 0.5, 0.7, 0.92];
const DRAWS = stance({ lean: 0.02, twist: -0.1, hx: 0.24, hy: -0.2, hz: -0.06 }, CALM);
/** Her hand is at the keys; three of them; it is none of them. */
export const KEYS = [0.12, 0.24, 0.64, 0.7, 0.92];
const LOOKS = stance({ lean: 0.2, twist: 0.16, hx: 0.5, hy: -0.5, hz: 0.1 }, CALM);
/** It is at her ear; it has told her; she has said it. */
export const TOLD = [0.1, 0.28, 0.52, 0.8, 0.94];
const HEARS = stance({ lean: 0.02, twist: -0.06, hx: -0.06, hy: 0.24, hz: -0.3 }, CALM);
/** She is let go of; and is had again. */
export const LET = [0.1, 0.24, 0.8, 0.86];
const LIMP = stance({ lean: 0.5, twist: 0, roll: 0.1, hx: 0.74, hy: 0.1, hz: 0.24, lx: -0.5, lz: 0.06, le: -0.1 }, CALM);

export const OLETHA_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.3, hx: -0.2 },
  habits: [
    ({ into: u }) => mix(CALM, DRAWS, ramp(SPINS[0], 0.2, u) * (1 - ramp(SPINS[2], SPINS[3], u))),
    ({ into: u }) => { const k = ramp(KEYS[0], KEYS[1], u) * (1 - ramp(KEYS[2], KEYS[3], u)); const no = ramp(KEYS[3] - 0.04, KEYS[3], u) * (1 - ramp(KEYS[4] - 0.06, KEYS[4], u)); return { ...mix(CALM, LOOKS, k), hy: lerp(CALM.hy, LOOKS.hy, k) + 0.3 * no * sin(u * 70) }; },
    ({ into: u }) => { const k = ramp(TOLD[0], TOLD[1], u) * (1 - ramp(TOLD[2], TOLD[2] + 0.08, u)); const says = ramp(TOLD[2] + 0.06, TOLD[2] + 0.1, u) * (1 - ramp(TOLD[3], TOLD[4], u)); return { ...mix(CALM, HEARS, k), hx: lerp(CALM.hx, HEARS.hx, k) - 0.2 * says, jaw: 0.34 * says * max(0, sin(u * 90) * 0.7 + 0.3) }; },
    ({ into: u }) => mix(CALM, LIMP, slackAt(u)),
  ],
  blows: {
    // Back behind her; and out, with all of it after her.
    silklance: [
      stance({ lean: -0.02, twist: 0.7, turn: 0.2, hx: 0.02, hy: -0.5, rx: 0.62, rz: 0.71, re: -2.1, rb: -0.79, lx: -1.2, lz: 0.3, le: -0.5, ry: 0.6, ra: -1.13 }, UP),
      stance({ lean: 0.4, tip: 0.1, twist: -0.5, turn: -0.16, hx: -0.34, hy: 0.4, rx: -0.96, rz: 0.42, re: -2.1, rb: 0.03, lx: 0.5, lz: 0.8, le: -0.5, ry: 0.11, ra: 0.41 }, UP), { swing: 0.14, late: 0, past: 0.04, hold: 0.34, back: 0.6 },
    ],
    // Up; and hauled down.
    webfall: [
      stance({ lean: -0.16, twist: 0.1, hx: -0.5, hy: 0.1, rx: -2.15, rz: -0.26, re: -0.75, rb: -1.44, lx: -2.6, lz: 0.4, le: -0.4, ry: 0.63, ra: -0.48 }, UP),
      stance({ lean: 0.34, tip: 0.06, twist: -0.1, hx: 0.16, hy: 0, rx: 0.03, rz: 0.53, re: -2.1, rb: -1.33, lx: -0.6, lz: 0.6, le: -0.8, ry: 0.65, ra: 0.11 }, UP), { swing: 0.16, late: 0, past: 0.04, hold: 0.4, back: 0.7 },
    ],
    // Turned, like the spindle; and stopped.
    bindingring: [
      stance({ lean: -0.06, twist: 0, hx: -0.1, hy: 0, rx: -1.72, rz: 1.2, re: -1.45, rb: -1.79, ra: -0.22, lx: -0.2, lz: 1.5, le: -0.2, ry: 0.29 }, UP),
      stance({ lean: -0.2, twist: 0, hx: -0.4, hy: 0, rx: 0.19, rz: 1.45, re: -1.49, rb: -2.33, ra: 0.83, lx: -0.2, lz: 1.6, le: -0.1, ry: 0.67 }, UP), { swing: 0.12, late: 0, past: 0.04, hold: 0.46, back: 0.7 },
    ],
    needlefan: [
      stance({ lean: -0.04, twist: -0.4, hx: 0.02, hy: 0.3, rx: 0.8, rz: 0.45, re: -1.24, rb: -1.94, lx: -1.2, lz: -0.3, le: -1.4, ry: 0.9, ra: 0.87 }, UP),
      stance({ lean: 0.3, twist: 0.4, hx: -0.2, hy: -0.3, rx: -0.33, rz: 0.25, re: -1.98, rb: -1.18, lx: -1.4, lz: 1, le: -0.1, ry: 0.69, ra: -0.04 }, UP), { swing: 0.14, late: 0, past: 0.04, hold: 0.36, back: 0.6 },
    ],
    // Over, at the end of a thread.
    loomstep: [
      stance({ lean: 0.3, twist: 0.3, hx: -0.3, hy: -0.2, rx: 0.8, rz: 0.14, re: -1.88, rb: -0.99, lx: -1.6, lz: 0.2, le: -0.3, ry: 0.83, ra: 0.46 }, UP),
      stance({ lean: 0.5, tip: 0.2, twist: -0.3, hx: -0.4, hy: 0.2, rx: -0.89, rz: 1.12, re: -2.1, rb: -0.1, lx: -0.8, lz: 0.9, le: -0.4, ry: -0.16, ra: 0.68 }, UP), { swing: 0.3, late: 0, past: 0.04, hold: 0.44, back: 0.6 },
    ],
  },
  stagger: stance({ lean: 0.1, twist: 0.4, roll: 0.24, hx: 0.3, hy: 0.4, hz: 0.4, rx: 0.19, rz: 1.2, re: -1.37, rb: -1.42, ra: 0.45, lx: 0.3, lz: 0.9, le: -0.4, ry: 0 }, UP),
  beat: { breaths: 1.1, every: 8.4, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    minds(m, dt, C, does);
    held(m, dt, C, does);
    hands(m, dt, C, does);
    rides(m, dt, C, does);
    spins(m, dt, C, does);
    webs(m, does);
    binds(m, does);
    needles(m, does);
    strings(m, C, does);
    lit(m, dt, C, does);
    sheds(m, C, does);
  },
};
/** How far let go of she is; and she is had again all at once, and too far. */
const slackAt = (u) => ramp(LET[0], LET[1], u) * (1 - ramp(LET[2], LET[2] + 0.02, u));

/* ------------------------------------------------------------ what is kept in mind ------------------------------------------------------------ */

const habitOf = (m, n) => (m.fighting?.one === OLETHA_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
/** The same for what begins and ends by itself. */
const doing = (m, n) => min(1, habitOf(m, n) * 8);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
export const LEGS = 6;
export const NEEDLES = 15;
export const RINGS = 14;
/** How high her hips are held over where they would be if she stood, in units: her feet are off the floor. */
export const HELD = 10;
/** Its feet, by pairs: where each one stands, from the middle of her, in units. */
const FEET = [[28, 20], [32, -13], [17, -34]];
const LEG = Array.from({ length: LEGS }, (_, i) => { const s = i % 2 ? -1 : 1; const n = i >> 1; return { s, n, x: FEET[n][0] * s, z: FEET[n][1], hip: [RIDER.hip[0] * s, 1.8 * (1 - n), 0.3 * (1 - n)], set: (n + (s > 0 ? 0 : 1)) % 2 }; });
/**
 * climb: how far up behind her crown it is; over: how far over the top of her; fly: how far off the floor all its feet are; near: how far round to her ear; spun: how much of the thread is out;
 * lift: how high she is held; turn: how far it has turned her.
 */
const bodyOf = (m) => (m.abbess ||= {
  climb: 0, over: 0, fly: 0, near: 0, spun: 0, lift: HELD, hop: { x: 0, v: 0 }, sx: { x: 0, v: 0 }, sz: { x: 0, v: 0 }, px: { x: 0, v: 0 }, pz: { x: 0, v: 0 }, own: 1, turn: 0, glow: 0.9, whirl: 0,
  at: new Vector3(), q: new Quaternion(), left: new Vector3(), low: new Vector3(), feet: LEG.map(() => ({ at: new Vector3(), from: new Vector3(), now: new Vector3(), u: 1, secs: 0.2, set: false, up: 0, to: new Vector3() })),
});

const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _inv = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const [_v, _w, _t, _s, _d, _a, _b, _c, _x, _y, _z] = Array.from({ length: 11 }, () => new Vector3());
const ONE = new Vector3(1, 1, 1);
const UPRIGHT = new Vector3(0, 1, 0);
const nothing = new Matrix4().makeScale(1e-4, 1e-4, 1e-4);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));
const shares = (o) => { for (const n of o) n.instanceMatrix.needsUpdate = true; };
const puts = (list, i, mat) => { for (const o of list) o.setMatrixAt(i, mat); };

/** How far along its spring it is, `s` seconds from the blow: 0 as it goes, 1 as it is down. */
const LANDS = { silklance: SK.silklance.strike * 0.8, loomstep: SK.loomstep.strike * 0.8 };
export const sprung = (s, blow) => clamp((s + 0.04) / (LANDS[blow] + 0.04), 0, 1);

/** How it is with the two of them, from what they are about. */
function minds(m, dt, C, { s, blow, k }) {
  const B = bodyOf(m);
  const rage = raging(m) ? 1 : 0;
  const u = B.into = C.into;
  const to = (key, v, rate) => { B[key] += (v - B[key]) * soon(dt, rate); };
  const turns = s != null && blow === 'bindingring' ? (s < 0 ? ramp(0.02, 0.3, k) : 1 - ramp(0.5, 0.9, s)) : 0;
  to('over', turns, 14);
  to('climb', rage * (1 - turns), 4);
  to('near', doing(m, 2) * ramp(TOLD[0] - 0.08, TOLD[1], u) * (1 - ramp(TOLD[2], TOLD[2] + 0.12, u)), 6);
  B.limp = doing(m, 3) * slackAt(u);
  B.fly = s != null && LANDS[blow] ? (s < 0 ? ramp(-0.06, 0, s) : 1 - clamp((sprung(s, blow) - 0.8) / 0.2, 0, 1)) : 0;
  // She spins, when there is time for it: left alone, or while it gets on with the walking.
  to('own', s == null && !doing(m, 1) && !B.limp && !(m.state === 'stagger') ? 1 : 0, 6);
  B.spun = B.own * (0.12 + doing(m, 0) * 0.88 * ramp(SPINS[0], SPINS[1], u) * (1 - ramp(SPINS[2], SPINS[3], u)));
  // Two turns and a half, and stopped dead.
  B.turn = s != null && blow === 'bindingring' ? (s < 0 ? -TAU * 3 * smooth(clamp((k - 0.2) / 0.8, 0, 1)) ** 1.2 : 0) : 0;
}

/** She hangs from it by the shoulders: what it does, she does after. */
const SLUNG = 15;
function held(m, dt, C, { s, blow, k }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const [fb, lr] = drift(m, C, T);
  const crouch = s == null ? 0 : s < 0 ? (LANDS[blow] ? 4 * ramp(0.1, 0.8, k) * (1 - B.fly) : 0) : 0;
  const leaps = s != null && s >= -0.04 && LANDS[blow] ? sin(sprung(s, blow) * PI) * (blow === 'loomstep' ? 26 : 5) : 0;
  const had = doing(m, 3) * ramp(LET[2], LET[2] + 0.02, B.into) * exp(-max(0, B.into - LET[2] - 0.02) * 30);
  const steps = B.feet.reduce((n, L) => n + (L.u < 1 ? sin(L.u * PI) : 0), 0) / 3;
  const want = HELD + 2 * B.over + 0.5 * sin(T * 1.15) + 1.3 * steps + 5 * had - 3 * B.limp - crouch - 3 * clamp(C.hk || 0, 0, 1);
  B.lift += (want - B.lift) * soon(dt, 18);
  // Struck, she swings away from it, all of her.
  const hurt = clamp(C.hk || 0, 0, 1);
  const [hf, hs] = m.flashDir ? [m.flashDir.x * sin(m.yaw || 0) + m.flashDir.z * cos(m.yaw || 0), m.flashDir.x * cos(m.yaw || 0) - m.flashDir.z * sin(m.yaw || 0)] : [-1, 0];
  const x = spring(B.sx, -0.6 * hurt * hf + clamp(0.26 * fb + 0.02 * sin(T * 0.9) + 0.07 * B.limp * sin(T * 1.7), -0.2, 0.26) * (1 - B.over), 34, 4, dt);
  const z = spring(B.sz, 0.6 * hurt * hs + clamp(0.6 * lr + 0.024 * sin(T * 0.73 + 1), -0.3, 0.3) * (1 - B.over), 30, 4, dt);
  const flung = B.fly * (blow === 'loomstep' ? lerp(0.7, -0.4, sprung(s ?? 0, blow)) : 0.26);
  const h = p.hip;
  _q.setFromEuler(_e.set(x + flung, B.turn, z, 'YXZ'));
  at(_v, 0, SLUNG, 0);
  _w.copy(_v).applyQuaternion(_q);
  h.position.add(_v.sub(_w));
  h.position.y += (B.lift + leaps) * U;
  h.quaternion.premultiply(_q);
  B.leaps = leaps;
  // What she says with it up there is not hers: her head hangs, and is moved.
  const c = smooth(B.climb);
  if (c > 0.002) {
    const jerks = floor(T * 2.6);
    const n = sin(jerks * 127.1) * 43758.5453;
    const r = n - floor(n) - 0.5;
    B.jerk = lerp(B.jerk ?? r, r, soon(dt, 30));
    p.head.rotation.z += c * (0.42 + 0.5 * B.jerk);
    p.head.rotation.x += c * 0.12;
    p.head.rotation.y += c * 0.7 * B.jerk;
    p.jaw.rotation.x += c * (0.16 + 0.3 * max(0, sin(T * 13)) * (s == null ? 0.5 : 1));
  }
  swing(m, 'bound', p.bound, dt, { x: clamp(0.6 * fb + 0.9 * flung + 0.04 * sin(T * 1.3), -0.6, 0.8) * (1 - B.over), z: clamp(1.2 * lr + 0.05 * sin(T * 0.97), -0.3, 0.3) * (1 - B.over), stiff: 40, damp: 4 });
  root.updateMatrix();
}

/* ------------------------------------------------------------ her hands ------------------------------------------------------------ */

/** Where the wool comes off it, from her fist. */
const DRAWN = [-3.4, DISTAFF.low + 5, 1.6];
function hands(m, dt, C, { s, blow, k }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const u = C.into;
  if (B.own > 0.002) {
    // Along the thread a little way, and back to the wool for more.
    const q = 0.5 + 0.5 * sin(T * 1.9);
    const out = doing(m, 0) * ramp(SPINS[0], 0.24, u) * (1 - ramp(SPINS[2], SPINS[3], u));
    on(m, p.hand, _t, DRAWN[0] - 3 - 5 * q, DRAWN[1] - 3 - 3 * q, DRAWN[2] + 3);
    // (Out at the side of her, when there is a long one to be drawn.)
    if (out > 0) _t.lerp(on(m, p.body, _a, -18, 11 + q, 9), out);
    handTo(m, 'L', _t, smooth(B.own), 0.7, 0.4 * U);
  }
  const keys = doing(m, 1) * ramp(0, KEYS[0], u) * (1 - ramp(KEYS[4], 1, u));
  if (keys > 0.002) {
    const n = clamp((u - KEYS[1]) / (KEYS[2] - KEYS[1]), 0, 0.999) * 3;
    const tries = sin((n % 1) * PI);
    handTo(m, 'L', on(m, p.hip, _t, -6 + 1.2 * floor(n) + 0.4 * tries, -5.4 + 2 * tries, 6.2 + 1.6 * tries), keys, 0.9, 0.4 * U);
    B.key = tries * keys;
  } else B.key = 0;
  // The other one on the haft as well: before the first of them, or behind it; and for the leap, on the thread.
  const two = s == null ? 0 : (s < 0 ? ramp(0.02, 0.34, k) : 1 - ramp(0.36, 0.7, s));
  if (two > 0.002 && blow === 'silklance') handTo(m, 'L', on(m, p.hand, _t, 0, 10, 0), two, 0.6, 0.4 * U);
  if (two > 0.002 && blow === 'webfall') handTo(m, 'L', on(m, p.hand, _t, 0, -9, 0), two, 0.6, 0.4 * U);
  if (two > 0.002 && blow === 'loomstep') handTo(m, 'L', on(m, p.body, _t, -3, 26, 9), two, 0.6, 0.4 * U);
  for (const q of ['L', 'R']) sags(m, p[`elbow${q}`], p[`sleeve${q}`]);
}

/** A sleeve hangs from whichever side of her arm is the under side. */
function sags(m, arm, sleeve) {
  _d.set(0, -1, 0).applyMatrix4(_m.extractRotation(placeOf(arm, m.model.root, _n)).transpose());
  const k = hypot(_d.x, _d.z);
  sleeve.rotation.y = k > 0.12 ? atan2(-_d.x, -_d.z) : 0;
  sleeve.scale.z = 0.7 + 0.3 * min(1, k * 1.4);
}

/* ------------------------------------------------------------ what is on her back ------------------------------------------------------------ */

const ON_HER = { calm: [0, 11, -8.6], rage: [0, 25, -7.6], over: [0, 42, -1], ear: [6.4, 15.6, -5] };
/** Where it is and how it is turned, in the model. */
function rides(m, dt, C, { s, blow, k }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  // (It is not turned with her.)
  placeOf(p.body, root, _m).decompose(_a, _q, _s);
  if (B.turn) _q.premultiply(_r.setFromAxisAngle(UPRIGHT, -B.turn));
  const [c, o, e] = [smooth(B.climb), smooth(clamp(B.over, 0, 1)), smooth(B.near)];
  const q = ON_HER;
  const w = (i) => lerp(lerp(lerp(q.calm[i], q.rage[i], c), q.ear[i], e * (1 - c)), q.over[i], o);
  const looks = B.limp * sin(T * 2.4);
  at(_v, w(0) + 0.8 * looks, w(1) + 0.4 * sin(T * 2.1) + 3 * B.limp, w(2)).applyQuaternion(_q);
  p.rider.position.copy(_a).add(_v);
  _r.setFromEuler(_e.set(0.1 + 1.2 * o - 0.24 * c * (1 - o) + 0.06 * sin(T * 2.1), 0.7 * looks - 0.7 * e + 0.24 * C.yaw * (1 - o), 0.2 * e, 'YXZ'));
  p.rider.quaternion.copy(_q).multiply(_r);
  const lunges = s != null && s >= 0 ? exp(-s * 6) : 0;
  p.rider.scale.setScalar(1 + 0.02 * sin(T * 3.1) + 0.05 * lunges);
  /* Its forelegs are its hands, as well. */
  const raise = (i, x, y, z, w2) => { const L = B.feet[i]; if (w2 > L.want) { L.want = w2; at(L.to, x, y, z); } };
  for (const L of B.feet) L.want = 0;
  if (e > 0.01) { on(m, p.head, _t, 4.6, 5 + 2 * sin(T * 5), 4.4); raise(0, _t.x / U, _t.y / U, _t.z / U, e); }
  if (B.limp > 0.01) for (const i of [0, 1]) raise(i, (i ? -1 : 1) * (4 + 1.5 * sin(T * 9)), 52 + 2.4 * sin(T * 9 + i * PI), 17, B.limp);
  if (s != null) {
    const coil = s < 0 ? ramp(0.05, 0.45, k) : 0;
    const back = s < 0 ? 0 : 1 - ramp(0.3, 0.6, s);
    if (blow === 'needlefan') for (const i of [0, 1]) { const f = i ? -1 : 1; if (s < 0) raise(i, f * 17, 62 + 3 * sin(T * 20 + i), 14, coil); else raise(i, f * 30, 34, 40, back); }
    if (blow === 'silklance' && s < 0) for (const i of [0, 1]) raise(i, (i ? -1 : 1) * 20, 58, 26, coil);
    if (blow === 'webfall') for (const i of [0, 1]) raise(i, (i ? -1 : 1) * (s < 0 ? 12 : 26), s < 0 ? 92 : 40, s < 0 ? 8 : 24, s < 0 ? coil : back);
  }
  for (const L of B.feet) L.up += (L.want - L.up) * soon(dt, 16);
}

/* ------------------------------------------------------------ its feet ------------------------------------------------------------ */

/** Seen from her, where a place in the world is; and the other way. */
const groundAt = (m, x, z) => { const y = m.game?.world?.heightAt?.(x, z); const k = 0.6 * (m.baseScale || 1); return Number.isFinite(y) ? clamp(y, (m.y || 0) - k, (m.y || 0) + k) : m.y || 0; };
/** How far a foot may be from where it belongs before it is lifted, in units: as she goes, and as she stands. */
const REACH = 11;
const REST = 1.4;
/** Walks: once everything else about her is known, and where she is. */
export function strides(m, dt) {
  const { root } = m.model;
  const B = bodyOf(m);
  root.updateWorldMatrix(true, false);
  _inv.copy(root.matrixWorld).invert();
  const big = (m.baseScale || 1) * U;
  const [vx, vz] = [m.avx || 0, m.avz || 0];
  const going = hypot(vx, vz) > 0.12 * (m.baseScale || 1) || abs(m.yawRate || 0) > 0.3;
  // (Turning where she is, it takes short steps: those behind her have not far to go before they are in each other's way.)
  const reach = REACH * (hypot(vx, vz) > 0.12 * (m.baseScale || 1) ? 0.8 : 0.3);
  const secs = clamp((0.62 * REACH * big) / max(0.01, hypot(vx, vz)), 0.09, 0.2);
  const turns = clamp((m.yawRate || 0) * secs, -0.4, 0.4) * 0.5;
  const home = (L, G, out, lead) => {
    const [c, s] = [cos(turns * lead), sin(turns * lead)];
    at(out, G.x * c + G.z * s, 0, -G.x * s + G.z * c).setY(-root.position.y).applyMatrix4(root.matrixWorld);
    out.x += vx * secs * lead;
    out.z += vz * secs * lead;
    out.y = groundAt(m, out.x, out.z);
    return out;
  };
  const up = [0, 0];
  let far = [0, 0];
  B.feet.forEach((L, i) => {
    const G = LEG[i];
    home(L, G, _t, 0);
    const off = L.set ? hypot(L.at.x - _t.x, L.at.z - _t.z) / big : 99;
    if (!L.set || off > 60 || B.fly > 0.5 || L.up > 0.6 || (m.spawnT || 0) > 0.02) { L.at.copy(_t); L.u = 1; L.set = true; L.off = 0; } else L.off = off;
    if (L.u < 1) up[G.set]++;
    far[G.set] = max(far[G.set], L.off);
  });
  // Three of them stand while the other three go.
  const first = far[0] >= far[1] ? 0 : 1;
  for (const set of [first, 1 - first]) {
    if (up[0] + up[1] || far[set] < (going ? reach : REST)) continue;
    B.feet.forEach((L, i) => { if (LEG[i].set === set && L.off > REST * 0.6) { L.u = 0; L.from.copy(L.at); L.secs = going ? min(secs, reach > 4 ? 0.2 : 0.14) : 0.22; up[set]++; } });
  }
  far = null;
  B.feet.forEach((L, i) => {
    const G = LEG[i];
    if (L.u < 1) {
      L.u = min(1, L.u + dt / L.secs);
      // Out as far before where it belongs as it will be left behind.
      home(L, G, _t, 1 - L.u + 2.2);
      L.at.lerpVectors(L.from, _t, smooth(L.u));
      L.at.y += sin(L.u * PI) * 7 * big;
      if (L.u >= 1) { L.at.y = groundAt(m, L.at.x, L.at.z); B.trod = (B.trod || 0) + 1; }
    }
    L.now.copy(L.at).applyMatrix4(_inv);
    // Off the floor altogether, they are drawn in, and trail.
    if (B.fly > 0.002) { at(_v, G.x * 0.62, 30 + (B.leaps || 0) * 0.7 - 8 * G.n, G.z * 0.7 - 12); L.now.lerp(_v, B.fly); }
    if (L.up > 0.002) L.now.lerp(L.to, smooth(clamp(L.up, 0, 1)));
    limb(m, i, L.now);
  });
  shares(m.model.legs);
}
const TOTAL = RIDER.femur + RIDER.tibia + RIDER.claw;
/** One of its legs from its hip to `foot`: up, over, and down to it. */
function limb(m, i, foot) {
  const { rider } = m.model.parts;
  const G = LEG[i];
  at(_a, ...G.hip).applyQuaternion(rider.quaternion).multiplyScalar(rider.scale.x).add(rider.position);
  _d.subVectors(foot, _a).divideScalar(U);
  let r = hypot(_d.x, _d.z);
  if (r > 0.5) _b.set(_d.x / r, 0, _d.z / r); else { _b.set(G.s, 0, 0); r = 0.5; }
  const d = min(hypot(r, _d.y), TOTAL * 0.995);
  const lean = atan2(_d.y, r) + clamp(3.4 * (1 - d / TOTAL), 0.06, 2.2);
  const [kr, ky] = [cos(lean) * RIDER.femur, sin(lean) * RIDER.femur];
  const [r2, y2] = [r - kr, _d.y - ky];
  const [A, L] = [RIDER.tibia, RIDER.claw];
  const d2 = clamp(hypot(r2, y2), abs(A - L) + 0.5, (A + L) * 0.9995);
  const w = atan2(y2, r2) + acos(clamp((A * A + d2 * d2 - L * L) / (2 * A * d2), -1, 1));
  const [jr, jy] = [kr + cos(w) * A, ky + sin(w) * A];
  const last = atan2(_d.y - jy, r - jr);
  bone(m, 0, i, 0, 0, lean);
  bone(m, 1, i, kr, ky, w);
  bone(m, 2, i, jr, jy, last);
}
/** A bone of it, from (r, y) out from its hip `_a` along `_b`, pointing up by `w`. */
function bone(m, n, i, r, y, w) {
  _x.copy(_b).multiplyScalar(cos(w)).setY(sin(w));
  _y.copy(_b).multiplyScalar(-sin(w)).setY(cos(w));
  _z.crossVectors(_x, _y);
  _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  _v.copy(_a).addScaledVector(_b, r * U);
  _v.y += y * U;
  puts(m.model.bones[n], i, _o.compose(_v, _q, ONE));
}

/* ------------------------------------------------------------ thread ------------------------------------------------------------ */

const STRANDS = 40;
/** Which of them is which. */
const TIED = { wool: 0, spindle: 1, slung: 2, lance: 6, falls: 12, needles: 18, up: 33 };
/** A thread from `a` to `b`, `wide` units thick. */
function strand(m, i, a, b, wide) {
  const { thread } = m.model;
  _d.subVectors(b, a);
  const long = _d.length();
  if (!(wide > 0.01) || long < 1e-4) { thread.setMatrixAt(i, nothing); return; }
  _q.setFromUnitVectors(UPRIGHT, _d.divideScalar(long));
  thread.setMatrixAt(i, _o.compose(a, _q, _s.set(wide * U, long, wide * U)));
}
const none = (m, i, n = 1) => { for (let j = i; j < i + n; j++) m.model.thread.setMatrixAt(j, nothing); };

/** The spindle, from her fingers; or put by, with its thread round the wool. */
function spins(m, dt, C, { s }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const [fb, lr] = drift(m, C, T);
  const x = spring(B.px, clamp(fb * 1.1 + 0.04 * sin(T * 1.4), -0.8, 0.8), 30, 2.4, dt);
  const z = spring(B.pz, clamp(lr * 1.2 + 0.04 * sin(T * 1.05 + 1), -0.7, 0.7), 28, 2.4, dt);
  const own = smooth(B.own);
  on(m, p.handL, B.left, 0.4, -2.6, 0.6);
  on(m, p.hand, _b, -3, DISTAFF.low + 4, 1.4);
  _a.copy(_b).lerp(B.left, own);
  // (All of it, and it is at the floor.)
  const floorAt = (-SPINDLE.low + 0.6) * U - root.position.y;
  const long = lerp(3 * U, lerp(6 * U, max(6 * U, _a.y - floorAt), B.spun), own);
  _y.set(-sin(z), 1, sin(x)).normalize();
  _c.copy(_a).addScaledVector(_y, -long);
  _c.y = max(_c.y, floorAt);
  B.low.copy(_c);
  B.whirl += dt * (3 + 22 * B.own * (0.4 + B.spun)) * (s == null ? 1 : 0.3);
  p.spindle.position.copy(_c);
  p.spindle.quaternion.setFromUnitVectors(UPRIGHT, _y).multiply(_q.setFromAxisAngle(UPRIGHT, B.whirl % TAU));
  // (From the wool to her hand, and from her hand to that.)
  on(m, p.hand, _b, ...DRAWN);
  _w.copy(_c);
  strand(m, TIED.wool, _b, B.left, 0.26 * own);
  strand(m, TIED.spindle, _a, _w, 0.26);
}

/** What it has her by; the lance; and what it goes over on. */
function strings(m, C, { s, blow, k }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const tight = max(0.5 * smooth(B.climb), smooth(clamp(B.over, 0, 1)), 0.6 * B.limp);
  const from = _t.copy(p.rider.position);
  [[p.elbowL, 0, -7, 0], [p.elbowR, 0, -7, 0], [p.crown, -4.6, 3.4, 0], [p.crown, 4.6, 3.4, 0]].forEach(([o, x, y, z], i) => strand(m, TIED.slung + i, from, on(m, o, _b, x, y, z), 0.24 * tight));
  if (s != null && blow === 'silklance' && s > -0.05 && s < 0.5) {
    on(m, p.hand, _a, 0, DISTAFF.top, 0);
    const goes = clamp((s + 0.05) / 0.1, 0, 1);
    const wide = 1 - ramp(0.24, 0.5, s);
    const end = ahead(m, SK.silklance.l);
    for (let i = 0; i < 6; i++) {
      // One goes straight; the rest wind about it, out as wide as the mark is.
      const w = i ? ((i - 3) / 2) * units(SK.silklance.w) * 0.42 : 0;
      at(_b, w, 5 + 2 * sin(T * 30 + i * 2), end).setY(_b.y - root.position.y);
      _b.sub(_a).multiplyScalar(goes).add(_a);
      strand(m, TIED.lance + i, _a, _b, (i ? 0.5 : 1.5) * wide);
    }
  } else none(m, TIED.lance, 6);
  const goes = s != null && blow === 'loomstep' && (s < 0 ? k > 0.3 : B.fly > 0.02);
  if (goes) {
    _a.copy(p.rider.position);
    at(_b, 0, 128, ahead(m, SK.loomstep.lunge) * 0.7);
    if (s < 0) _b.sub(_a).multiplyScalar(ramp(0.3, 0.6, k)).add(_a);
    strand(m, TIED.up, _a, _b, 0.5);
  } else none(m, TIED.up);
  m.model.thread.instanceMatrix.needsUpdate = true;
}
/** How far before her now a place is that was `n` metres before her as she began the blow, in units. */
function ahead(m, n) {
  const w = m.windAt;
  if (!w) return units(n);
  const gone = (m.x - w.x) * sin(w.yaw) + (m.z - w.z) * cos(w.yaw);
  return max(12, units(n - gone));
}

/* ------------------------------------------------------------ what comes down out of the vault ------------------------------------------------------------ */

const FALLS = { n: SK.webfall.n, out: units(SK.webfall.out), size: units(SK.webfall.r) / WEB };
/** How high over the floor the webs are, `s` seconds from the blow, in units. */
export const webHigh = (s, wind) => { const k = clamp(1 + s / wind, 0, 1); return s >= 0 ? 0 : 118 - 24 * ramp(0.3, 0.8, k) - 94 * clamp((k - 0.78) / 0.22, 0, 1) ** 2; };
function webs(m, { s, wind, blow, k }) {
  const { webs: list, root } = m.model;
  const goes = s != null && blow === 'webfall' && (s >= 0 || k > 0.24) && s < 0.9;
  for (const o of list) o.visible = goes;
  if (!goes) { none(m, TIED.falls, 6); return; }
  const T = clock(m);
  const high = webHigh(s, wind);
  const opens = lerp(0.12, 1, s < 0 ? ramp(0.34, 0.92, k) : 1);
  const melts = 1 - ramp(0.56, 0.9, s);
  on(m, m.model.parts.hand, _t, 0, DISTAFF.top, 0);
  for (let i = 0; i < FALLS.n; i++) {
    const w = (i * TAU) / FALLS.n;
    at(_v, sin(w) * FALLS.out, high, cos(w) * FALLS.out).setY(_v.y - root.position.y);
    const flutter = s < 0 ? 0.14 * sin(T * 6 + i * 2) * min(1, high / 60) : 0;
    _q.setFromEuler(_e.set(flutter, w + (s < 0 ? s * 1.4 : 0), flutter * 0.7, 'YXZ'));
    const r = FALLS.size * opens * (0.4 + 0.6 * melts);
    const thick = s < 0 ? 1.6 : lerp(0.2, 1, exp(-s * 9)) * max(0.1, melts);
    _v.y += thick * U;
    puts(list, i, _o.compose(_v, _q, _s.set(r, thick, r)));
    // Off the point of the distaff, up, and so to each of them.
    _c.copy(_v);
    if (s < 0) { const up = ramp(0.2, 0.36, k); _c.sub(_t).multiplyScalar(up).add(_t); }
    strand(m, TIED.falls + i, _t, _c, s < 0 ? 0.4 : 0.4 * (1 - ramp(0.1, 0.3, s)));
  }
  shares(list);
}

/* ------------------------------------------------------------ what she binds round her ------------------------------------------------------------ */

const TWELFTHS = 12;
const ROUND = units(SK.bindingring.r) / 115;
function binds(m, { s, blow, k }) {
  const { bonds, root } = m.model;
  const goes = s != null && blow === 'bindingring' && (s >= 0 || k > 0.24) && s < 0.94;
  for (const o of bonds) o.visible = goes;
  if (!goes) return;
  const laid = s < 0 ? ramp(0.24, 0.9, k) * (TWELFTHS + 2) : 99;
  // It is drawn in as she is let go.
  const melts = ramp(0.6, 0.94, s);
  for (let i = 0; i < TWELFTHS; i++) {
    const has = clamp(laid - i, 0, 1);
    if (has < 0.01) { puts(bonds, i, nothing); continue; }
    const high = s < 0 ? 0.24 + 0.1 * sin(k * 60 + i) : 0.6 + 1.1 * exp(-s * 5) * (1 + 0.3 * sin(s * 50 + i));
    const r = ROUND * lerp(0.86, 1, has) * (1 - 0.4 * melts);
    const thick = max(0.02, high * (1 - melts));
    // (It is a unit deep under where it lies.)
    at(_v, 0, thick, 0).setY(_v.y - root.position.y + 0.004);
    puts(bonds, i, _o.compose(_v, _q.setFromAxisAngle(UPRIGHT, -(i * TAU) / TWELFTHS), _s.set(r, thick, r)));
  }
  shares(bonds);
}

/* ------------------------------------------------------------ her needles ------------------------------------------------------------ */

const FAN = { arms: SK.needlefan.arms, spread: SK.needlefan.spread, l: units(SK.needlefan.l) };
/** How far along its line needle `j` of an arm is, `s` seconds from the blow, 0 to 1. */
export const flown = (s, j) => clamp((s + 0.03 - 0.05 * j) / 0.2, 0, 1);
function needles(m, { s, blow, k }) {
  const { needles: list, parts: p, root } = m.model;
  const goes = s != null && blow === 'needlefan' && s < 0.6;
  for (const o of list) o.visible = goes;
  if (!goes) { none(m, TIED.needles, NEEDLES); return; }
  const T = clock(m);
  on(m, p.hand, _t, -3, DISTAFF.high - 6, 2);
  for (let i = 0; i < NEEDLES; i++) {
    const n = i % FAN.arms;
    const j = floor(i / FAN.arms);
    const a = (n - (FAN.arms - 1) / 2) * FAN.spread;
    const out = s < 0 ? ramp(0.06 + 0.024 * i, 0.3 + 0.024 * i, k) : 1;
    // Out of the wool they hang before her in a fan, and shake, and are drawn back.
    const pull = s < 0 ? 7 * ramp(0.7, 0.96, k) : 0;
    const wide = a * 1.7;
    const r = 26 - pull;
    at(_a, sin(wide) * r, 40 + 7 * j + 0.4 * sin(T * 40 + i * 2), cos(wide) * r + 2);
    _b.lerpVectors(_t, _a, out);
    const f = flown(s, j);
    if (f > 0) { at(_c, sin(a) * FAN.l, 6, cos(a) * FAN.l).setY(_c.y - root.position.y); _b.lerp(_c, f); }
    const gone = f >= 1 ? 1 - ramp(0.24, 0.5, s) : 1;
    // Point first, whichever way that is.
    _z.set(sin(a), 0, cos(a));
    if (f > 0) _z.subVectors(_c, _a).normalize(); else _z.set(sin(lerp(wide + PI, a, ramp(0.3, 0.8, k))), 0.2 * (1 - out), cos(lerp(wide + PI, a, ramp(0.3, 0.8, k)))).normalize();
    _x.crossVectors(UPRIGHT, _z).normalize();
    _y.crossVectors(_z, _x);
    _r.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    puts(list, i, _o.compose(_b, _r, _s.setScalar(max(1e-4, (0.3 + 0.7 * out) * gone))));
    // Each has its thread, from the wool.
    _w.copy(_b);
    strand(m, TIED.needles + i, _t, _w, (s < 0 ? 0.2 * out : 0.34 * gone * (1 - ramp(0.16, 0.4, s))));
  }
  shares(list);
}

/* ------------------------------------------------------------ what is alight, and what hangs ------------------------------------------------------------ */

function lit(m, dt, C, { s, k }) {
  const B = bodyOf(m);
  const T = clock(m);
  const coil = s != null && s < 0 ? k : 0;
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s);
  // Let go of, there is no light in her.
  B.glow += (0.8 + 0.1 * (m.man?.up || 0) + 0.12 * smooth(B.climb) + 0.16 * coil + 0.26 * lands - 0.5 * B.limp - B.glow) * soon(dt, 8);
  const flicks = B.climb > 0.5 && sin(T * 31) * sin(T * 7.3) > 0.7 ? 0.4 : 0;
  lights(m.model.fire, max(0.1, B.glow + 0.05 * sin(T * 1.7) - flicks), clamp(0.3 * lands, 0, 1));
  m.model.thread.material.color.setRGB(0.8 + 0.2 * lands, 0.72 + 0.28 * lands, 1);
}
/** Her habit, her stole and her veil, after her. */
function hangs(m, dt) {
  const B = bodyOf(m);
  const C = m.fighting?.C;
  if (!C || !(dt > 0)) return;
  const T = clock(m);
  const v = clamp((m.avx || 0) * sin(m.yaw || 0) + (m.avz || 0) * cos(m.yaw || 0), -5, 5);
  const across = clamp((m.avx || 0) * cos(m.yaw || 0) - (m.avz || 0) * sin(m.yaw || 0), -4, 4);
  for (const [i, d] of m.model.fighter.drapes.entries()) stirDrape(d, dt, {
    fwd: -0.05 * v - 0.5 * B.fly - (B.sx.x || 0) * 0.6, side: -0.05 * across - (m.yawRate || 0) * 0.05, open: 0.03 * C.run + min(0.2, abs(m.yawRate || 0) * 0.04) + (i === 1 ? 0.1 : 0.42) * B.over + 0.1 * B.fly,
    wave: [0.014 + 0.03 * C.pace + 0.04 * B.over, T * 1.5 + C.a + i],
  });
}

/* ------------------------------------------------------------ what comes off her ------------------------------------------------------------ */

const LINT = [BROOD.silk, BROOD.silver, 0xffffff];
function sheds(m, C, { s, wind, blow }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const once = (key, when) => { const now = when && B[key] !== true; B[key] = when; return now; };
  p.head.localToWorld(at(_v, 0, 6, 8));
  g.vfx?.glowNow?.(_v.x, _v.y, _v.z, 0xb080ff, 3.4, 0.3 * B.glow);
  for (const { R } of monsterEvents(m, 'lint', 5 + 9 * B.spun)) { p.hand.localToWorld(at(_v, (R() - 0.5) * 9, DISTAFF.low + 12 * R(), (R() - 0.5) * 9)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, -0.2 - R() * 0.3, (R() - 0.5) * 0.4, LINT[floor(R() * 3)], 0.06, 1.6, 0.5); }
  const lands = s != null && s >= 0 && s < 0.3;
  if (once('fell', blow === 'webfall' && lands)) for (let i = 0; i < FALLS.n; i++) { const w = (i * TAU) / FALLS.n; m.obj.localToWorld(at(_v, sin(w) * FALLS.out, 1, cos(w) * FALLS.out)); g.fx.burst?.(_v.x, _v.y, _v.z, LINT, 14, 4, 0.12, 0.8); }
  if (once('bound', blow === 'bindingring' && lands)) for (let i = 0; i < 12; i++) { const w = (i * TAU) / 12; m.obj.localToWorld(at(_v, sin(w) * 78, 2, cos(w) * 78)); g.fx.burst?.(_v.x, _v.y, _v.z, LINT, 8, 4, 0.12, 0.7); }
  if (once('downed', !!LANDS[blow] && s != null && sprung(s, blow) >= 1 && s < LANDS[blow] + 0.2)) g.fx.dust?.(m.x, m.y, m.z, 16, 4, 0xb8b0c8);
  if (B.trod) { B.trod = 0; if (C.pace > 0.3) g.fx.dust?.(B.feet[0].at.x, B.feet[0].at.y, B.feet[0].at.z, 2, 1, 0xa8a0b8); }
  void wind;
}

/* ------------------------------------------------------------ the end of her ------------------------------------------------------------ */

/**
 * By seconds since: her head goes back, and the distaff is out of her hand; she is being let down; she stands, on her own feet; it is off her, and over her; it
 * begins at her feet; it is at her chin; the light is out; it goes up its thread; she goes over; and is down. And it is gone.
 */
export const DONE = { cries: 0.12, drops: 0.34, sets: 0.4, stands: 1.15, off: 0.8, winds: 1.3, wound: 2.8, dims: 2.95, leaves: 2.7, tips: 3.15, down: 3.95, gone: 5.3 };
const JOINTS = {
  body: [turned(-0.24, 0.2), turned(0.02)], head: [turned(-0.7, 0, 0.3), turned(0.34)],
  armL: [turned(-0.9, 0, -1.1), turned(-0.75, 0.2, 0.1)], armR: [turned(-0.7, 0, 1.2), turned(-0.75, -0.2, -0.1)], elbowL: [turned(-0.6), turned(-1.7)], elbowR: [turned(-0.5), turned(-1.7)],
};
/** How far out she is wound, from her feet to her chin; and how high she lies. */
const WOUND = [4.6, 5, 5.8, 6.6, 7.4, 8, 8.5, 8.9, 9.4, 9.9, 10.2, 9.8, 8, 5.4];
const SOLE = 30;
const LIES = 10.6;
export function wound(m, dt, u, side = 1) {
  const { root, parts: p, fighter: F, fire, mat, thread } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  m.lasts = DONE.gone + 0.8;
  const joints = { body: p.body, head: p.head, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.ending ||= {
    from: Object.fromEntries(Object.entries(joints).map(([q, j]) => [q, j.quaternion.clone()])), at: p.hip.position.clone(), q: p.hip.quaternion.clone(), bound: p.bound.quaternion.clone(), jaw: p.jaw.rotation.x,
    rider: p.rider.position.clone(), riderQ: p.rider.quaternion.clone(), low: B.low.clone(), feet: B.feet.map((L) => L.now.clone()), R: monsterDice(m, 'end'), side,
  });
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const cries = ramp(0, DONE.cries + 0.2, u);
  const folds = ramp(DONE.stands - 0.3, DONE.winds + 0.5, u);
  for (const [q, j] of Object.entries(joints)) j.quaternion.copy(D.from[q]).slerp(JOINTS[q][0], cries).slerp(JOINTS[q][1], folds);
  p.jaw.rotation.set(lerp(lerp(D.jaw, 0.4, cries), 0.02, folds), 0, 0);
  /* Set down, and then over: backward, all of a piece, about her heels. */
  const sets = ramp(DONE.sets, DONE.stands, u);
  const tips = clamp((u - DONE.tips) / (DONE.down - DONE.tips), 0, 1) ** 2.2;
  const rocks = u > DONE.down ? 0.05 * exp(-(u - DONE.down) * 4) * abs(sin((u - DONE.down) * 9)) : 0;
  const a = -(PI / 2) * (tips - rocks);
  const roll = 0.24 * side * tips;
  _q.setFromEuler(_e.set(a, roll, 0, 'YXZ'));
  const sway = 0.03 * sin(u * 5) * sets * (1 - ramp(DONE.winds, DONE.wound, u));
  p.hip.quaternion.copy(D.q).slerp(_r.setFromEuler(_e.set(0, 0, sway)), sets).premultiply(_q);
  at(_v, 0, SOLE, 0).applyQuaternion(_q);
  _v.y += LIES * U * sin(-a) + 0.012;
  p.hip.position.copy(D.at).lerp(_v, sets);
  p.bound.quaternion.copy(D.bound).slerp(turned(0), ramp(DONE.sets - 0.2, DONE.stands - 0.2, u));
  for (const d of F.drapes) stirDrape(d, dt, { fwd: 0, open: 0 });
  /* It is off her. */
  const close = ramp(DONE.winds, DONE.wound, u);
  p.habit.scale.set(lerp(1, 0.6, ramp(DONE.winds, DONE.winds + 0.7, u)), 1, lerp(1, 0.6, ramp(DONE.winds, DONE.winds + 0.7, u)));
  p.veil.scale.set(lerp(1, 0.6, close), 1, lerp(1, 0.62, close));
  p.stole.scale.set(1, 1, lerp(1, 0.94, close));
  for (const q of ['sleeveL', 'sleeveR']) p[q].scale.set(lerp(1, 0.6, close), 1, lerp(1, 0.4, folds) * lerp(1, 0.5, close));
  dropHeld(m, p.hand, dt, u, { from: DONE.drops, to: [1.1, -0.2], turn: 0.3, long: 0.5 });
  const drop = clamp((u - DONE.drops) / 0.34, 0, 1);
  at(_t, -21, 2.9, 12);
  p.spindle.position.copy(D.low).lerp(_t, drop).setY(max(lerp(D.low.y, 2.9 * U, drop * drop), 2.9 * U));
  p.spindle.quaternion.setFromEuler(_e.set(0, 0.6 + 5 * ramp(DONE.drops, DONE.drops + 0.9, u), (PI / 2) * smooth(drop), 'YXZ'));

  climbs(m, dt, u, T, D);
  winds(m, u);
  none(m, 0, STRANDS - 1);
  if (u > DONE.off && u < DONE.leaves + 1.4) { at(_a, 0, 176, -2); _b.copy(p.rider.position); strand(m, TIED.up, _b, _a, 0.5); } else none(m, TIED.up);
  // What it winds with, from it to where it has got to.
  if (u > DONE.winds && u < DONE.wound) { placeOf(p.hip, root, _m); const w = u * 15; at(_a, sin(w) * 9, lerp(-SOLE, 14, close), cos(w) * 9).applyMatrix4(_m); _b.copy(p.rider.position); strand(m, TIED.wool, _b, _a, 0.4); }
  thread.instanceMatrix.needsUpdate = true;
  for (const list of [m.model.webs, m.model.bonds, m.model.needles]) for (const n of list) n.visible = false;
  lights(fire, max(0.04, 0.95 * (1 - 0.96 * ramp(DONE.dims - 0.3, DONE.dims, u))), 0.3 * cries * (1 - folds));
  mat.emissive?.setRGB(0, 0, 0);
  falls(m, u, D);
}
/** Off her back, and up over her; and round, and when it has done, up its thread. */
function climbs(m, dt, u, T, D) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const lets = ramp(DONE.off, DONE.winds, u);
  const goes = clamp((u - DONE.leaves) / 1.3, 0, 1) ** 1.6;
  // (Until then she is let down from where it stands.)
  at(_v, 0, 86, -2);
  p.rider.position.copy(D.rider).lerp(_v, lets);
  p.rider.position.y += 84 * goes * U;
  const round = 11 * ramp(DONE.winds, DONE.wound, u);
  p.rider.quaternion.copy(D.riderQ).slerp(_q.setFromEuler(_e.set(1.5, 0, 0)), lets).premultiply(_r.setFromAxisAngle(UPRIGHT, round));
  const small = 1 - ramp(0.8, 1, goes);
  p.rider.scale.setScalar(max(0.001, small));
  for (let i = 0; i < LEGS; i++) {
    const G = LEG[i];
    // They stand; they are lifted, each when it is let; and then they are its hands.
    const lift = ramp(DONE.off + 0.06 * i, DONE.winds + 0.05 * i, u);
    const w = atan2(G.x, G.z) + round;
    const r = lerp(17 + 3 * sin(u * 17 + i * 2), 9, goes);
    at(_t, sin(w) * r, p.rider.position.y / U - lerp(40 + 7 * sin(u * 21 + i * 2.1), 30, goes), cos(w) * r);
    _w.copy(D.feet[i]).setY(lerp(D.feet[i].y, 0, ramp(0, 0.3, u))).lerp(_t, lift);
    _w.y = max(_w.y, 0);
    B.feet[i].now.copy(_w);
    if (small < 0.02) for (const o of m.model.bones.flat()) o.setMatrixAt(i, nothing); else limb(m, i, _w);
  }
  shares(m.model.legs);
  void root; void dt; void T;
}
/** Round and round her, from her feet up. */
function winds(m, u) {
  const { rings, parts: p, root } = m.model;
  const any = u > DONE.winds - 0.1;
  for (const o of rings) o.visible = any;
  if (!any) return;
  placeOf(p.hip, root, _m);
  for (let i = 0; i < RINGS; i++) {
    const w = clamp((u - lerp(DONE.winds, DONE.wound - 0.4, i / (RINGS - 1))) / 0.4, 0, 1);
    if (w <= 0) { puts(rings, i, nothing); continue; }
    const r = (WOUND[i] / 10) * (1 + 1.1 * (1 - w) ** 2);
    at(_v, 0, -SOLE + 1.4 + i * WIND * 0.97 + 9 * (1 - w) ** 2, 0);
    _q.setFromEuler(_e.set(0.1 * (i % 2 ? 1 : -1), i * 1.7 + 9 * w, 0, 'YXZ'));
    puts(rings, i, _o.compose(_v, _q, _s.set(r, lerp(0.3, 1.16, w), r)).premultiply(_m));
  }
  shares(rings);
}
/** What the floor makes of it. */
function falls(m, u, D) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  if (once('rings', DONE.drops + 0.46)) { m.obj.localToWorld(at(_v, 30, 1, 0)); g.fx.dust?.(_v.x, _v.y, _v.z, 8, 2, 0xa8a0b8); }
  if (once('stood', DONE.stands)) g.fx.dust?.(m.x, m.y, m.z, 6, 1.4, 0xb8b0c8);
  if (once('thud', DONE.down)) { m.obj.localToWorld(at(_v, 0, 1, -26)); g.fx.dust?.(_v.x, _v.y, _v.z, 18, 3.4, 0xb8b0c8); g.fx.burst?.(_v.x, _v.y + 0.4, _v.z, LINT, 24, 3, 0.12, 1.2); }
}

/* ------------------------------------------------------------ all of her ------------------------------------------------------------ */

/** Many of one piece, drawn at once: what of it is painted, and what of it is alight. */
function many(root, form, piece, mat, fire, n) {
  return ['solid', 'glow'].filter((k) => form.geos[piece][k]).map((k) => {
    const o = new InstancedMesh(form.geos[piece][k], k === 'glow' ? fire : mat, n);
    return sown(root, o, k === 'solid');
  });
}
function sown(root, o, shades) {
  o.instanceMatrix.setUsage(DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new Sphere(new Vector3(0, 1, 0), 4);
  o.userData.sharedGeo = true;
  o.castShadow = shades;
  for (let i = 0; i < o.count; i++) o.setMatrixAt(i, nothing);
  root.add(o);
  return o;
}
const threadShape = (() => { let g = null; return () => { if (!g) { g = new BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); } return g; }; })();
const LOOK = {
  unit: U, bones: OLE_BONES, burns: true, kind: OLETHA_KIND, held: 'distaff', jaw: JAW,
  weapon: { grip: 0.42 }, gait: { stride: 0.8, lift: 0, swing: 0.16, wide: 0 },
  cloths: { habit: { top: -2, stiff: 44, damp: 5, wide: 0.24 }, veil: { top: 6, stiff: 30, damp: 4, wide: 0.4, behind: true }, stole: { top: -1, stiff: 50, damp: 5, wide: 0.1 } },
  extra(p, hang) {
    const root = p.hip.parent;
    p.bound = hang(p.hip, [0, 0, 0], 'bound');
    p.habit = hang(p.hip, [0, 0, 0], 'habit');
    p.stole = hang(p.hip, [0, 0, 0], 'stole');
    p.veil = hang(p.body, [0, 0, 0], 'veil');
    p.crown = hang(p.head, CROWN_AT, 'crown');
    for (const q of ['L', 'R']) p[`sleeve${q}`] = hang(p[`elbow${q}`], [0, 0, 0], `sleeve${q}`);
    p.rider = hang(root, [0, 38, -8], 'rider');
    p.spindle = hang(root, [-6, 30, 9], 'spindle');
  },
};
export function buildOletha() {
  const form = olethaForm();
  const model = buildMan(form, LOOK);
  const { root, parts: p, fire, mat, walk } = model;
  fire.toneMapped = false;
  walk.busy = /wind|silklance|webfall|bindingring|needlefan|loomstep|recover|stagger/;
  model.bones = ['femur', 'tibia', 'claw'].map((q) => many(root, form, q, mat, fire, LEGS));
  model.legs = model.bones.flat();
  model.webs = many(root, form, 'web', mat, fire, FALLS.n);
  model.bonds = many(root, form, 'bond', mat, fire, TWELFTHS);
  model.needles = many(root, form, 'needle', mat, fire, NEEDLES);
  model.rings = many(root, form, 'wind', mat, fire, RINGS);
  model.thread = sown(root, new InstancedMesh(threadShape(), new MeshBasicMaterial({ color: 0xd8c8ff, toneMapped: false }), STRANDS), false);
  for (const o of [...model.webs, ...model.bonds, ...model.needles, ...model.rings]) o.visible = false;
  // Nobody is walking on her feet.
  model.settle = (m, dt) => { hangs(m, dt); strides(m, dt); };
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  p.head.scale.setScalar(1.22);
  p.crown.scale.setScalar(0.86);
  // A picture of her is taken as she is built.
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 12; i++) { poseMan(still, 0.1, { t: 0 }); model.settle(still, 0.1); }
  for (const o of [...model.legs, model.thread]) o.computeBoundingBox();
  return model;
}
