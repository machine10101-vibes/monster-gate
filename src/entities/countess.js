import { DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Object3D, Quaternion, Sphere, Vector3 } from 'three';
import { COURT } from '../data/greatMobs.js';
import { GREAT_BOSSES } from '../data/greatBosses.js';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { lights, turned } from './bossFire.js';
import { COLLAR_AT, COUNTESS_BONES, COUNTESS_U, countessForm, CROWN_AT, POOL, SICKLE } from './countessForm.js';
import { gatherRobe, stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { layHand } from './handTo.js';
import { buildMan, drift, poseMan, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { mix } from './tornBlock.js';

/**
 * How Countess Isaura, the Red Bath, goes about it (her body is src/entities/countessForm.js). She does not walk so much as arrive: the bath goes
 * along under her, a little behind. What she holds is out of it and is whatever shape she likes: a sickle; or it runs out into a lash. She calls it up to the
 * ceiling, and sends it over the floor with a curtsey, and drinks it out of the air from behind her fan; and goes down into it, and is on the other
 * side of the room. Left alone she looks at herself. When it goes against her the powder comes off, and there is somebody under it.
 */
const { sin, cos, max, min, abs, floor, PI } = Math;
const U = COUNTESS_U;
const { scale: BIG, skills: SKILLS } = GREAT_BOSSES.countess;

const CALM = stance({ lean: -0.03, twist: 0.06, turn: 0.04, crouch: 0.006, rx: -0.05, ry: 0.18, rz: 0.33, re: -0.77, rb: -1.36, ra: 0.57, rr: 0.24, lx: -0.5, ly: 0, lz: 0.2, le: -1.3, x0: 0.02, z0: 0.05, x1: -0.02, z1: -0.05, hx: 0.02 });
const UP = stance({ lean: 0.08, twist: -0.24, turn: -0.12, crouch: 0.03, rx: -0.26, ry: 0.23, rz: 0.47, re: -0.78, rb: -0.37, ra: 0.59, rr: 0.84, lx: 0.1, ly: 0, lz: 0.7, le: -0.7, x0: 0, z0: -0.12, x1: 0, z1: 0.14, hx: 0.04, hy: 0.1 }, CALM);

/** The point of it over her mouth, and her head back. */
export const TASTES = stance({ lean: -0.2, twist: 0.1, hx: -0.5, rx: 0.95, ry: -0.45, rz: 0.78, re: -0.55, rb: -1.29, ra: -0.61, rr: 0.06 }, CALM);
const LOOKS = { lean: 0.1, twist: 0.1, crouch: 0.012 };

/* What she gets up to by herself, by how far into it she is, 0 to 1. */
/** It comes up; it is up; to one side; to the other; it goes; it has gone. */
export const GLASSED = [0.16, 0.28, 0.42, 0.56, 0.7, 0.8];
/** Open; at it; up before her face; down; shut. */
export const FANS = [0.24, 0.3, 0.5, 0.62, 0.7];
/** She has hold of it; it is up; and shaken; and down. */
const SHAKES = [0.2, 0.3, 0.36, 0.6, 0.7];
const inOut = (a, b, c, d, u) => ramp(a, b, u) * (1 - ramp(c, d, u));

export const COUNTESS_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.2, crouch: 0.03, hx: -0.04 },
  habits: [
    ({ into: u }) => ({ ...LOOKS, hy: 0.42 * inOut(GLASSED[1], GLASSED[2] - 0.04, GLASSED[2] + 0.02, GLASSED[3] - 0.03, u) - 0.6 * inOut(GLASSED[2] + 0.02, GLASSED[3] - 0.03, GLASSED[3] + 0.04, GLASSED[4], u), hz: 0.1 * sin(u * 26), hx: 0.08 }),
    ({ into: u }) => ({ lean: -0.05, twist: 0.12, hx: 0.1 * inOut(FANS[2], FANS[2] + 0.04, FANS[3] - 0.04, FANS[3], u), hy: 0.2 * sin(u * 16) }),
    ({ into: u }) => ({ lean: 0.1, twist: 0.14, roll: 0.1, hx: 0.34, hy: -0.3, side: 0.04, u0: 0.05 * inOut(SHAKES[1], SHAKES[2], SHAKES[3], SHAKES[4], u), z0: 0.12 }),
    TASTES,
  ],
  blows: {
    // Out behind her, and the length of the room.
    bloodlash: [
      stance({ lean: -0.14, tip: -0.06, twist: 0.5, turn: 0.2, crouch: 0.06, z0: 0.2, z1: -0.22, hx: 0.06, hy: -0.3, rx: -2.17, rz: 0.21, re: -0.94, rb: -2.12, ra: 0.46, lx: -0.8, lz: 0.4, le: -0.6, ry: 0.12, rr: 0.64 }, UP),
      stance({ lean: 0.34, tip: 0.12, twist: -0.38, turn: -0.22, crouch: 0.12, fwd: 0.06, z0: -0.16, z1: 0.34, hx: -0.06, hy: 0.4, rx: -0.9, rz: 0.39, re: -1.99, rb: 0.06, ra: 0.35, lx: 0.6, lz: 0.6, le: -0.5, ry: 0.01, rr: 0.22 }, UP), { swing: 0.16, late: 0, past: 0.04, hold: 0.34, back: 0.7 },
    ],
    crimsonrain: [
      stance({ lean: -0.16, tip: -0.04, twist: 0, turn: 0, crouch: 0, z0: 0.04, z1: -0.04, hx: -0.34, hy: 0, rx: -2.29, rz: 0.18, re: -0.85, rb: -1.53, ra: 0.11, lx: -2.7, lz: 0.3, le: -0.3, ry: 0.2, rr: -0.05 }, UP),
      stance({ lean: 0.26, tip: 0.06, twist: -0.1, turn: 0, crouch: 0.12, z0: 0.14, z1: -0.14, hx: 0, hy: 0, rx: -0.38, rz: 0.79, re: -1.41, rb: -0.02, ra: 0.53, lx: -0.8, lz: 0.6, le: -0.4, ry: 0.22, rr: 2.02 }, UP), { swing: 0.22, late: 0.02, past: 0.05, hold: 0.4, back: 0.8 },
    ],
    // As she was taught: all the way down, and up out of it with both her hands.
    bathwave: [
      stance({ lean: 0.34, tip: 0.1, twist: 0, turn: 0, crouch: 0.3, z0: 0.24, z1: -0.24, hx: 0.3, hy: 0, rx: 0.38, rz: 1.26, re: -1.59, rb: -1.34, ra: 1.09, lx: -0.5, lz: 1.1, le: -0.4, ry: 0.56, rr: 0.67 }, UP),
      stance({ lean: 0.1, tip: 0.02, twist: 0, turn: 0, crouch: 0.02, fwd: 0.05, z0: 0.12, z1: -0.12, hx: -0.12, hy: 0, rx: -0.49, rz: 0.83, re: -1.34, rb: 0.23, ra: 1.11, lx: -1.5, lz: 0.3, le: -0.3, ry: -0.08, rr: 1.99 }, UP), { swing: 0.24, late: 0.03, past: 0.05, hold: 0.44, back: 0.8 },
    ],
    thirst: [
      stance({ lean: -0.12, tip: -0.04, twist: 0.1, turn: 0.04, crouch: 0.04, z0: 0.1, z1: -0.12, hx: 0, hy: 0, rx: 0.38, rz: 0.92, re: -1.67, rb: -1.76, ra: 0.65, ry: 0.31, rr: 0.01 }, UP),
      stance({ lean: 0.3, tip: 0.1, twist: 0, turn: 0, crouch: 0.14, z0: 0.3, z1: -0.2, hx: -0.4, hy: 0, rx: 1.19, rz: 0.81, re: -1.34, rb: -3.11, ra: 1.4, lx: 0.5, lz: 1, le: -0.4, ry: 0.65, rr: -1.32 }, UP), { swing: 0.14, late: 0, past: 0, hold: 0.5, back: 0.8 },
    ],
    mirrorstep: [
      stance({ lean: 0.24, tip: 0.06, twist: 0.6, turn: 0.2, crouch: 0.2, z0: 0.16, z1: -0.16, hx: 0, hy: -0.3, rx: 0.36, rz: 0.57, re: -1.78, rb: -1.03, ra: 1.4, lx: -0.7, lz: 0.4, le: -0.8, ry: 0.34, rr: -0.72 }, UP),
      stance({ lean: 0.15, tip: 0.02, twist: -0.14, turn: -0.16, crouch: 0.04, fwd: 0.04, z0: -0.1, z1: 0.24, hx: -0.06, hy: 0.3, rx: -1.97, rz: -0.22, re: -1.44, rb: -1.35, ra: -0.11, lx: 0.5, lz: 0.7, le: -0.5, ry: 0.66, rr: -0.42 }, UP), { swing: 0.1, late: 0, past: 0, hold: 0.6, back: 0.7 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.3, turn: 0.14, crouch: 0.06, z0: 0.2, z1: -0.3, hx: 0.3, hy: 0.4, rx: 0.61, rz: 1.43, re: -1.42, rb: -0.75, ra: 0.86, lx: -1.4, lz: 0.2, le: -1.4, ry: -0.14, rr: 0.67 }, UP),
  beat: { breaths: 0.7, every: 8.6, slouch: 0.05 },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    sinks(m, does);
    wets(m, dt, C, does);
    shows(m, dt, C, does);
    bears(m, dt, C, does);
    runs(m, does);
    hangs(m, dt, C, does);
    sheds(m, dt, C, does);
  },
};

/** Her step: she has begun to go; she is under; it goes round her; and by seconds from the landing, she comes up; and is there. */
export const STEP = { dips: 0.16, under: 0.56, fin: 0.5, up: 0.08, there: 0.32 };
export function countessTrack(stand, s, wind, blow) {
  if (blow !== 'mirrorstep' || s < 0 || s > 0.6) return null;
  const [coil, end] = COUNTESS_KIND.blows.mirrorstep;
  return mix(coil, end, smooth(clamp((s - STEP.up - 0.04) / 0.2, 0, 1)));
}

/* ------------------------------------------------------------ what she keeps in mind ------------------------------------------------------------ */

const habitOf = (m, n) => (m.fighting?.one === COUNTESS_KIND.habits[n] ? min(1, (m.fighting.habit || 0) * 8) : 0);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const bodyOf = (m) => (m.isaura ||= { trail: { x: { x: 0, v: 0 }, z: { x: 0, v: 0 } }, size: 1, open: 0, aged: 0, edge: 1, glow: 1, under: 0, quiver: { x: 0, v: 0 } });

const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _e = new Euler();
const _v = new Vector3();
const _w = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _t = new Vector3();
const UP_Y = new Vector3(0, 1, 0);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));

/* ------------------------------------------------------------ in and out of the bath ------------------------------------------------------------ */

/** How far down into it she is, 0 to 1. */
const under = ({ s, k, blow }) => (s == null || blow !== 'mirrorstep' ? 0 : s < 0 ? clamp((k - STEP.dips) / (STEP.under - STEP.dips), 0, 1) ** 1.6 : (1 - clamp((s - STEP.up) / (STEP.there - STEP.up), 0, 1)) ** 2);
/** Down into it she goes, crown and all; and there is the back of a blade going round in it. */
const DEEP = 66;
function sinks(m, does) {
  const { fighter: F, walk: W, parts: p } = m.model;
  const B = bodyOf(m);
  const h = (B.under = under(does));
  F.base.position.y -= DEEP * U * h;
  F.base.visible = h < 0.99;
  // (She has no feet to leave behind, down there.)
  for (const L of W.legs) L.held = h > 0.05 ? 1 : 0;
  const { s, k } = does;
  const fin = h > 0 ? (s < 0 ? ramp(STEP.fin, STEP.fin + 0.16, k) : 1 - ramp(STEP.up, STEP.up + 0.1, s)) : 0;
  p.fin.visible = fin > 0.01;
  if (!p.fin.visible) { p.fin.position.copy(p.fin.userData.kept); p.fin.scale.setScalar(1); return; }
  p.fin.scale.set(1, max(0.01, fin * 0.82), 0.9);
  // Once round, and it goes.
  const a = s < 0 ? PI * 2 * ramp(STEP.fin, 0.97, k) : 0;
  at(p.fin.position, 11 * sin(a), -5.5 * p.fin.scale.y, 4 + 9 * cos(a));
  p.fin.rotation.set(0, PI + a + (s < 0 ? PI / 2 * (1 - ramp(0.9, 1, k)) : 0), 0);
}

/** The bath: it goes along a little behind her, and there is more of it or less by what she has done with it. */
function wets(m, dt, C, { s, blow, k }) {
  const { pool } = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const fast = clamp((m.avx || 0) * sin(m.yaw) + (m.avz || 0) * cos(m.yaw), -5, 5);
  const across = clamp((m.avx || 0) * cos(m.yaw) - (m.avz || 0) * sin(m.yaw), -4, 4);
  let size = raging(m) ? 1.14 : 1;
  if (s != null) {
    const back = s < 0 ? 0 : ramp(0.3, 0.9, s);
    const goes = (most, least) => lerp(s < 0 ? lerp(1, least, smooth(k)) : lerp(least, most, ramp(0, 0.16, s)), 1, back);
    size *= blow === 'bathwave' ? goes(1.5, 0.66) : blow === 'crimsonrain' ? goes(0.66, 0.66) : blow === 'thirst' ? goes(1.34, 0.6) : blow === 'mirrorstep' ? goes(1.3, 1.24) : 1;
  }
  B.size += (size - B.size) * soon(dt, 14);
  const z = spring(B.trail.z, -0.085 * fast, 60, 9, dt);
  const x = spring(B.trail.x, -0.085 * across, 60, 9, dt);
  const long = 1 + 0.6 * abs(z);
  pool.position.set(x, 0, z);
  pool.scale.set(B.size * (1 + 0.018 * sin(T * 1.7)) / long ** 0.5, 1, B.size * (1 + 0.018 * sin(T * 1.3 + 2)) * long);
}

/* ------------------------------------------------------------ her face, and what is under it ------------------------------------------------------------ */

function shows(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  // (For as long as she has her mouth open, she has not the time to keep the other one on.)
  const drinks = s != null && blow === 'thirst' && s > -0.05 && s < 0.62;
  const now = raging(m);
  const aged = now || drinks;
  p.young.visible = !aged;
  p.old.visible = aged;
  p.locks.visible = now;
  if (now && !B.aged && m.model.root.visible) B.sheds = true;
  B.aged = now;
  const gapes = drinks ? ramp(-0.05, 0.02, s) * (1 - ramp(0.4, 0.6, s)) : 0;
  p.old.scale.set(1 - 0.05 * gapes, 1 + 0.12 * gapes, 1 + 0.05 * gapes);
  B.glow += ((s == null ? 0.86 : s < 0 ? 0.86 + 0.3 * k : 1.2 - 0.34 * ramp(0.1, 0.6, s)) + 0.2 * clamp(C.hk, 0, 1) - B.glow) * soon(dt, 10);
  lights(m.model.fire, B.glow + 0.04 * sin(clock(m) * 2.2), 0);
}

/* ------------------------------------------------------------ her fan, and the hand that has it ------------------------------------------------------------ */

/** Her left hand at `[x, y, z]` from her waist: the fan stands out of it by `up`, and the flat of it faces before her, turned by `turn`. */
function lays(m, w, [x, y, z], { turn = 0, tip = 0, out = 0.5 } = {}) {
  if (!(w > 0.002)) return;
  _e.set(tip, turn, 0, 'YXZ');
  _q.setFromEuler(_e);
  _e.order = 'XYZ';
  layHand(m, 'L', on(m, m.model.parts.body, _p, x, y, z), _w.set(1, 0, 0).applyQuaternion(_q), _d.set(0, 0, -1).applyQuaternion(_q), w, 0, out);
}
function bears(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const u = C.into;
  const up = m.man?.up || 0;
  const [looks, fans, hems, tastes] = [0, 1, 2, 3].map((n) => habitOf(m, n));
  let open = 0;
  // About her business she has it shut, before her.
  const calmly = (1 - up) * (s == null ? 1 : 0) * (1 - clamp(C.hk, 0, 1));
  lays(m, calmly, [-3.4, 1.6 + 0.4 * sin(T * 0.7), 9.4], { turn: 0.5, tip: 1.05, out: 0.6 });
  if (looks) {
    // At the one side of her hair; and the other.
    const pats = 0.5 * sin(u * 90);
    lays(m, looks * inOut(GLASSED[1] - 0.04, GLASSED[1] + 0.04, GLASSED[3] + 0.02, GLASSED[4], u), [-9.4, 22 + pats, 5.4], { turn: 0.9, tip: 0.2, out: 1 });
  }
  if (fans) {
    const face = inOut(FANS[2], FANS[2] + 0.04, FANS[3] - 0.04, FANS[3], u);
    const beats = (1 - face) * inOut(FANS[0] + 0.03, FANS[1], FANS[2], FANS[2] + 0.03, u);
    open = inOut(FANS[0], FANS[0] + 0.025, FANS[4] - 0.03, FANS[4], u);
    lays(m, fans * inOut(0.14, FANS[0], FANS[4], 0.8, u), [lerp(-6.6, -4.4, face), lerp(8.4, 11.2, face), 11], { turn: 0.3 - 0.3 * face, tip: lerp(0.55, 0.12, face) + 0.42 * beats * sin(u * 130), out: 0.7 });
  }
  if (hems) lays(m, hems * inOut(0.14, SHAKES[0], SHAKES[3], SHAKES[4], u), [-9.6, -5 + 5 * inOut(SHAKES[0], SHAKES[1], SHAKES[3], SHAKES[4], u) + 0.9 * sin(u * 220) * inOut(SHAKES[1], SHAKES[2], SHAKES[3] - 0.03, SHAKES[3], u), 7], { turn: 0.6, tip: 1.3, out: 0.8 });
  if (tastes) lays(m, tastes * 0.9, [-6, 5, 8.4], { turn: 0.5, tip: 0.9, out: 0.6 });
  if (s != null && blow === 'thirst') {
    // Snapped open before her mouth, for as long as it takes; and out of the way.
    open = s < 0 ? ramp(0.06, 0.14, k) : 1 - ramp(0.6, 0.9, s);
    lays(m, s < 0 ? ramp(0, 0.14, k) * (1 - ramp(-0.12, -0.01, s)) : 0, [-4.2, 10.4, 11], { tip: 0.1 + 0.03 * sin(T * 40), out: 0.8 });
  } else if (s != null && blow === 'bathwave') open = s < 0 ? ramp(0.1, 0.3, k) : 1 - ramp(0.5, 0.8, s);
  else if (s != null && blow === 'crimsonrain') open = s < 0 ? ramp(0.3, 0.5, k) : 1 - ramp(0.5, 0.8, s);
  else if (raging(m) && s == null && up > 0.6) open = 0.5 + 0.5 * inOut(0.2, 0.3, 0.6, 0.7, (T * 0.35) % 1);
  B.open += (open - B.open) * soon(dt, 26);
  fanTo(p, B.open);
}
function fanTo(p, open) {
  const shut = open < 0.08;
  p.fan.visible = shut;
  p.spread.visible = !shut;
  p.spread.scale.set(1, max(0.06, open), 1);
}

/* ------------------------------------------------------------ whatever else she makes of it ------------------------------------------------------------ */

/** How many drops there are to make it of. */
export const DROPS = 160;
const LASH = SKILLS.bloodlash;
/** How far it goes, in her own metres; when it has run out of the sickle; when it is thrown; and it is in again. */
export const WHIP = { far: LASH.l / BIG, melts: [0.06, 0.46], goes: -0.15, back: [0.34, 0.62], sets: 0.8 };
export const THIRST = { r: 8.4 / BIG, strands: 8, from: [0.08, 0.5], out: 0.24 };
export const RAIN = { strands: 4, high: 4.3, up: [0.08, 0.66], gone: 0.26 };
const TIDE = { waves: 5, apart: 0.32, near: 0.8, far: 13.5 / BIG, over: 0.5 };
/** What is thrown up as she comes out of it. */
const CROWN = { from: 0.06, over: 0.5 };
/** Where the lash is: `q` of the way along it; `f`: how far it has unrolled. */
function along(root, q, f, T, v) {
  const near = q < f;
  const l = near ? q : 2 * f - q;
  const bow = near ? 0 : smooth(min(1, (q - f) / lerp(0.6, 0.16, f))) * 0.85 * (1 - f * 0.9);
  const loose = (1 - f) * q;
  const z = l < 0 ? l * 0.42 : l;
  v.set(lerp(root.x, 0, clamp(l, 0, 1)) + 0.55 * loose * sin(q * 8 - T * 7), lerp(root.y, 0.12, smooth(clamp(l * 2.8, 0, 1))) + bow - 0.5 * loose * q + 0.16 * loose * cos(q * 11 - T * 9) + 0.05 * f * sin(q * 26 - T * 30) * (1 - q), root.z + z * (WHIP.far - max(0, root.z) * (z > 0 ? 1 : 0)));
  v.y = max(0.08, v.y);
  return v;
}
function runs(m, { s, blow, k }) {
  const { drops, parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const put = (i, v, size) => drops.setMatrixAt(i, _m.makeScale(size, size, size).setPosition(v));
  /** A drop drawn out from `v` to `_t`. */
  const pull = (i, v, size) => { if (size < 0.01) return put(i, v, size); _t.sub(v); const l = _t.length(); drops.setMatrixAt(i, _m.compose(v.addScaledVector(_t, 0.5), _q.setFromUnitVectors(UP_Y, _t.divideScalar(l || 1)), _d.set(size, max(size, l / (2.6 * U)), size))); };
  // (They are on the floor's own footing, and she may stand lower.)
  const lower = m.model.root.position.y;
  let any = false;
  let edge = 1;
  if (s != null && blow === 'bloodlash') {
    const grown = s < 0 ? ramp(...WHIP.melts, k) : 1 - ramp(...WHIP.back, s);
    edge = s < 0 ? 1 - ramp(WHIP.melts[0], 0.3, k) : ramp(WHIP.back[1] - 0.1, WHIP.sets, s);
    const f = clamp((s - WHIP.goes) / -WHIP.goes, 0, 1) ** 1.3;
    any = grown > 0.01;
    if (any) {
      on(m, p.hand, _w, 0, SICKLE.root, 0).y += lower;
      for (let i = 0; i < DROPS; i++) { const q = i / (DROPS - 1); put(i, along(_w, q * grown, f, T, _v), (1.45 - 0.85 * q) * min(1, grown * 3) * (1 + 0.16 * sin(q * 40 - T * 22))); }
    }
  } else if (s != null && blow === 'crimsonrain') {
    // In strands, up from round her to the ceiling. It comes down somewhere else.
    const high = s < 0 ? ramp(...RAIN.up, k) * RAIN.high : RAIN.high;
    const low = s < 0 ? 0.04 : ramp(0, RAIN.gone, s) * RAIN.high;
    any = high - low > 0.05;
    const n = DROPS / RAIN.strands;
    if (any) for (let i = 0; i < DROPS; i++) {
      const q = (floor(i / RAIN.strands) + ((T * 5) % 1)) / n;
      const y = q * RAIN.high;
      const strand = (h, v) => { const a = (i % RAIN.strands) * (PI * 2 / RAIN.strands) + h * 0.8 + T * 1.2; const r = 0.66 - 0.24 * smooth(clamp(h / 1.4, 0, 1)) + 0.3 * smooth(clamp((h - 2.2) / 2, 0, 1)); return v.set(sin(a) * r, max(0.06, h), cos(a) * r); };
      strand(y + 0.16, _t);
      pull(i, strand(y, _v), y < low || y > high ? 0.001 : 1.5 * (1 - 0.5 * q) * (1 + 0.24 * sin(i * 2.4)));
    }
  } else if (s != null && blow === 'bathwave') {
    if (s < 0) {
      // Up round the hem of her.
      any = k > 0.06;
      const high = 0.3 * ramp(0.1, 0.9, k);
      if (any) for (let i = 0; i < DROPS; i++) { const a = (i / DROPS) * PI * 2; const c = 0.5 + 0.5 * cos(a * 9 + T * 2); put(i, _v.set(sin(a) * TIDE.near, 0.05 + high * c, cos(a) * TIDE.near), (0.6 + 0.7 * k) * (0.8 + 0.4 * c)); }
    } else {
      // And away over the floor: five of them, each going over at the top.
      const goes = clamp(s / TIDE.over, 0, 1);
      any = goes < 1;
      const n = DROPS / TIDE.waves;
      const far = lerp(TIDE.near, TIDE.far, goes ** 0.8);
      const high = 0.62 * (1 - goes ** 2.4);
      if (any) for (let i = 0; i < DROPS; i++) {
        const [w, j] = [i % TIDE.waves, floor(i / TIDE.waves)];
        const row = floor(j / (n / 4));
        const x = (((j % (n / 4)) + 0.5) / (n / 4)) * 2 - 1;
        const y = (row / 3) * high * (1 - x * x * 0.8) * (0.86 + 0.14 * sin(T * 14 + w * 2 + x * 3));
        const a = (w - (TIDE.waves - 1) / 2) * TIDE.apart;
        const l = far + 0.42 * y * (row / 3) - 0.18 * x * x - 0.1 * (3 - row);
        const c = x * 0.42 * lerp(0.6, 1, goes);
        put(i, _v.set(sin(a) * l + cos(a) * c, 0.07 + y, cos(a) * l - sin(a) * c), (2.1 - 0.25 * row) * (1 - 0.7 * goes ** 3) * (1 - 0.3 * abs(x)));
      }
    }
  } else if (s != null && blow === 'thirst') {
    // Out of the floor, and off whoever is there, in to her mouth.
    const thrown = s < 0 ? 0 : ramp(0, THIRST.out, s);
    any = thrown < 1;
    on(m, p.head, _w, 0, 2, 7).y += lower;
    const n = DROPS / THIRST.strands;
    const from = s < 0 ? 1 - ramp(...THIRST.from, k) : 0;
    if (any) for (let i = 0; i < DROPS; i++) {
      const j = i % THIRST.strands;
      const q = s < 0 ? 1 - ((floor(i / THIRST.strands) + ((T * 6 + j * 0.37) % 1)) / n) : lerp((floor(i / THIRST.strands) + 0.5) / n * 0.3, 1, thrown);
      const strand = (l, v) => { const a = j * (PI * 2 / THIRST.strands) + 0.4 + (1 - l) * 1.5; const r = THIRST.r * l ** 1.25; return v.set(_w.x * (1 - l) + sin(a) * r, lerp(0.08, _w.y, (1 - l) ** 1.5), _w.z * (1 - l) + cos(a) * r); };
      strand(max(0, q - 0.062), _t);
      pull(i, strand(max(0, q), _v), q < from ? 0.001 : (0.5 + 0.75 * q) * (1 - 0.8 * thrown));
    }
  } else if (s != null && blow === 'mirrorstep' && s > CROWN.from && s < CROWN.from + CROWN.over) {
    any = true;
    const f = (s - CROWN.from) / CROWN.over;
    for (let i = 0; i < DROPS; i++) {
      const a = (i / DROPS) * PI * 2;
      const q = (i % 4) / 3;
      const l = 0.62 + 0.55 * f * (0.6 + 0.4 * q);
      put(i, _v.set(sin(a) * l, 0.05 + 4 * f * (1 - f) * (0.35 + 0.75 * q) * (0.7 + 0.3 * cos(a * 8)), cos(a) * l), (1.7 - 0.7 * q) * (1 - f * 0.8));
    }
  }
  drops.visible = any;
  if (any) drops.instanceMatrix.needsUpdate = true;
  B.edge = edge;
  p.blade.visible = edge > 0.02;
  p.blade.scale.set(0.4 + 0.6 * edge, max(0.02, edge), max(0.02, edge));
}

/* ------------------------------------------------------------ what hangs from her ------------------------------------------------------------ */

function hangs(m, dt, C, { s, blow }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const t = clock(m);
  const [x, z] = drift(m, C, t, 1);
  swing(m, 'locks', p.locks, dt, { x: x * 0.7 + 0.05 * sin(t * 1.4), z: z * 0.6, stiff: 40, damp: 4.4 });
  // The collar is on ribs, and shivers.
  const q = spring(B.quiver, clamp(-(m.fighting?.sag.x || 0) * 0.5 - 0.35 * clamp(C.hk, 0, 1) - (s != null && s >= 0 && s < 0.2 ? 0.14 : 0), -0.3, 0.2), 260, 9, dt);
  p.collar.rotation.set(q - 0.03 * C.pace, 0, 0);
  p.collar.scale.setScalar(s != null && blow === 'thirst' && s > -0.1 ? 1 + 0.08 * inOut(-0.1, 0, 0.4, 0.7, s) : 1);
  /* Her glass. */
  const u = C.into;
  const g = habitOf(m, 0) * inOut(GLASSED[0], GLASSED[1], GLASSED[4], GLASSED[5], u);
  p.glass.visible = g > 0.01;
  p.glass.scale.set(0.5 + 0.5 * g, max(0.01, g), 1);
  if (p.glass.visible) at(p.glass.position, -3, 0, 22);
  else p.glass.position.set(0, 0, 0);
  p.glass.rotation.set(0, PI + 0.06 * sin(t * 1.1), 0);
  B.glassed = g;
}

/* ------------------------------------------------------------ what comes off her ------------------------------------------------------------ */

const RED = [COURT.blood, COURT.bloodHi, 0x7c0412, COURT.blood];
const POWDERS = [0xf8f0ec, 0xe6d8d6, 0xc8b4b8];
function sheds(m, dt, C, { s, blow, k }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const B = bodyOf(m);
  const u = C.into;
  const drip = (o, x, y, z, R, { size = 0.09, by = 0.1, up = -0.2, fall = 9, life = 0.7 } = {}) => { o.localToWorld(at(_v, x, y, z)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * by, up, (R() - 0.5) * by, RED[(R() * 4) | 0], size * (0.7 + 0.6 * R()), life, fall); };
  // It never stops running off the point of it.
  for (const { R } of monsterEvents(m, 'point', raging(m) ? 9 : 5, B.edge > 0.8 && B.under < 0.1)) { const a = R(); drip(p.hand, 0, lerp(8, SICKLE.point[1], a), a > 0.5 ? SICKLE.point[2] * (a - 0.2) : -12 + 12 * abs(a - 0.25), R); }
  for (const { R } of monsterEvents(m, 'hem', 3 + 16 * C.pace)) { const a = R() * PI * 2; const r = POOL.r * 0.8 * B.size; p.pool.localToWorld(at(_v, sin(a) * r, 0.8, cos(a) * r)); g.fx.emit(_v.x, _v.y, _v.z, 0, 0.6 + R() * 0.8, 0, RED[(R() * 4) | 0], 0.07 + R() * 0.06, 0.5, 5); }
  const hems = habitOf(m, 2) * inOut(SHAKES[1], SHAKES[2], SHAKES[3] - 0.02, SHAKES[3], u);
  for (const { R } of monsterEvents(m, 'shaken', 60, hems > 0.3)) { const a = -0.6 + (R() - 0.5) * 1.6; p.hip.localToWorld(at(_v, sin(a) * 13, -24 + R() * 8, cos(a) * 11)); g.fx.emit(_v.x, _v.y, _v.z, sin(a + m.yaw) * 2, 1 + R() * 1.6, cos(a + m.yaw) * 2, RED[(R() * 4) | 0], 0.09 + R() * 0.07, 0.7, 9); }
  // One drop; and she waits for it.
  const tastes = habitOf(m, 3) * inOut(0.3, 0.36, 0.66, 0.7, u);
  for (const { R } of monsterEvents(m, 'drop', 2.2, tastes > 0.5)) drip(p.hand, ...SICKLE.point, R, { size: 0.16, by: 0, up: 0, life: 0.4, fall: 12 });
  // Up off the floor wherever she is, when it is all going in or out.
  if (s != null) for (const { R } of monsterEvents(m, 'called', blow === 'crimsonrain' && s < 0 ? 90 : B.under > 0.05 ? 110 : 0, true)) { const a = R() * PI * 2; const r = R() * 0.7; p.pool.localToWorld(_v.set(sin(a) * r, 0.05, cos(a) * r)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.4, 1.4 + R() * 2.4, (R() - 0.5) * 1.4, RED[(R() * 4) | 0], 0.1 + R() * 0.1, 0.6, 7); }
  const once = (key, when) => { const now = when && B[key] !== true; B[key] = when; return now; };
  const splash = (key, o, n, by, r, pal = RED) => { const R = monsterDice(m, key, m.stateN || 0); o.getWorldPosition(_v); for (let i = 0; i < n; i++) { const a = R() * PI * 2; g.fx.emit(_v.x + sin(a) * r, _v.y + 0.1 + R() * 0.3, _v.z + cos(a) * r, sin(a) * by, 1.4 + R() * by, cos(a) * by, pal[(R() * pal.length) | 0], 0.12 + R() * 0.14, 0.8, 9); } };
  if (once('gone', s != null && blow === 'mirrorstep' && s < 0 && k > STEP.under)) splash('gone', p.pool, 34, 3, 0.8);
  if (once('rose', s != null && blow === 'mirrorstep' && s > STEP.up)) splash('rose', p.pool, 46, 4.4, 0.6);
  if (once('sent', s != null && blow === 'bathwave' && s > -0.02)) splash('sent', p.pool, 40, 4, 1.4);
  if (once('cracks', s != null && blow === 'bloodlash' && s > -0.01)) { const R = monsterDice(m, 'cracks', m.stateN || 0); m.obj.localToWorld(_v.set(0, 0.1, WHIP.far)); for (let i = 0; i < 26; i++) g.fx.emit(_v.x + (R() - 0.5), _v.y, _v.z + (R() - 0.5), (R() - 0.5) * 6, 2 + R() * 4, (R() - 0.5) * 6, RED[(R() * 4) | 0], 0.12 + R() * 0.12, 0.7, 10); }
  if (once('glassy', B.glassed > 0.02)) splash('glassy', p.glass, 16, 1.4, 0.3);
  // It comes off her face in one piece, nearly.
  if (B.sheds) { B.sheds = false; p.head.localToWorld(at(_v, 0, 4, 5)); const R = monsterDice(m, 'powder', 0); for (let i = 0; i < 44; i++) g.fx.emit(_v.x + (R() - 0.5) * 0.6, _v.y + (R() - 0.5) * 0.8, _v.z + (R() - 0.5) * 0.6, (R() - 0.5) * 2.4, R() * 1.4, (R() - 0.5) * 2.4, POWDERS[(R() * 3) | 0], 0.08 + R() * 0.12, 1.1, 3.4); }
}

/* ------------------------------------------------------------ the end of her ------------------------------------------------------------ */

/**
 * By seconds since: what she holds goes back to being what it was; it runs out of her gown, all of it, and the bath gets bigger; she puts up her fan, so that nobody
 * shall see; there is nobody behind it; the gown comes down, and the crown on it. And the water goes clear, for about as long as it takes to breathe in.
 */
export const DONE = { bursts: 0.16, hides: 0.35, hidden: 0.8, drains: [0.3, 1.8], empties: 1.6, down: 2.5, lands: 2.62, clears: 2.8, clear: 3.3, clouds: 4.4, red: 4.8, gone: 5.4 };
const JOINTS = {
  base: [turned(-0.06), turned(0)], body: [turned(-0.2, 0.2), turned(0.16)], head: [turned(0.2, 0.2), turned(0.16)],
  legL: [turned(-0.2, 0, -0.04), turned(-0.5, 0, -0.04)], legR: [turned(0.2, 0, 0.04), turned(-0.3, 0, 0.04)],
  kneeL: [turned(0.2), turned(1)], kneeR: [turned(0.16), turned(0.9)], footL: [turned(0), turned(-0.4)], footR: [turned(-0.3), turned(-0.5)],
  armL: [turned(-1, 0, -0.3), turned(-1, 0, -0.3)], armR: [turned(-0.4, 0, 0.9), turned(-0.2, 0, 0.3)], elbowL: [turned(-1.2), turned(-1.2)], elbowR: [turned(-0.6), turned(-0.5)],
};
/** How high the heap of it is, where the crown comes to lie. */
const HEAP = 6.4;

export function undone(m, dt, u, side = 1) {
  const { root, parts: p, walk: W, fighter: F, mat, fire, drops } = m.model;
  const o = m.obj;
  const B = bodyOf(m);
  const T = clock(m);
  const { base } = F;
  m.lasts = DONE.gone + 0.9;
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.ending ||= { from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), R: monsterDice(m, 'undone', 0), open: B.open, size: B.size });
  const loose = (key, node) => { if (!D[key]) { node.updateWorldMatrix(true, false); o.attach(node); D[key] = [node.position.clone(), node.quaternion.clone(), node.scale.clone()]; } return D[key]; };
  const strain = smooth(clamp(u / 0.3, 0, 1));
  const sags = ramp(DONE.hidden, DONE.empties, u);
  const empty = ramp(DONE.empties, DONE.down, u);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  for (const [k, j] of Object.entries(joints)) j.quaternion.copy(D.from[k]).slerp(JOINTS[k][0], strain).slerp(JOINTS[k][1], sags);
  // (If she was in it.)
  p.fin.visible = false;
  p.fin.position.copy(p.fin.userData.kept);
  p.fin.scale.setScalar(1);
  base.visible = true;
  p.glass.visible = false;
  p.glass.scale.setScalar(0.01);
  drops.visible = false;
  const flat = lerp(1, 0.13, empty ** 1.5);
  base.scale.set(1 - 0.12 * empty, flat, 1 - 0.12 * empty);
  base.position.set(lerp(D.at.x, F.at.x, strain), lerp(D.at.y, F.at.y - 2.6 * U * sags, strain) * flat, lerp(D.at.z, F.at.z, strain));
  p.body.scale.setScalar(1);

  /* What she had in that hand. */
  const haft = loose('haft', p.hand);
  const bursts = ramp(0, DONE.bursts, u);
  p.blade.visible = bursts < 0.98;
  p.blade.scale.setScalar(max(0.02, 1 - bursts) * max(0.02, B.edge));
  const falls = clamp((u - DONE.bursts) / 0.5, 0, 1);
  const lies = 1.7 * U;
  p.hand.position.set(haft[0].x + 6 * U * falls, max(lies, haft[0].y - (haft[0].y - lies) * falls ** 2 + 3 * U * abs(sin(clamp((u - 0.66) / 0.24, 0, 1) * PI))), haft[0].z + 5 * U * falls);
  p.hand.quaternion.copy(haft[1]).slerp(_q.setFromEuler(_e.set(0, 0.7, -PI / 2, 'YXZ')), smooth(falls));
  _e.order = 'XYZ';
  p.hand.scale.copy(haft[2]);

  /* Behind her fan. */
  p.young.visible = false;
  p.old.visible = true;
  p.locks.visible = true;
  B.open = max(D.open, ramp(DONE.hides, DONE.hides + 0.12, u));
  p.handL.rotation.set(0, 0, 0);
  if (u < DONE.empties + 0.1) lays(m, ramp(DONE.hides - 0.1, DONE.hidden, u), [-4.2, 11.6 + 0.3 * sin(u * 30) * (1 - sags), 10.6], { tip: 0.08, out: 0.8 });
  fanTo(p, B.open);
  // There is less and less of her in it.
  const less = max(0.01, 1 - ramp(DONE.empties, DONE.empties + 0.5, u));
  for (const q of [p.head, p.armL, p.armR]) q.scale.setScalar(less);
  p.collar.scale.set(1, 1, 1);
  p.collar.rotation.x += (-0.9 * empty - p.collar.rotation.x) * soon(dt, 9);
  for (const q of ['head', 'armL', 'armR']) p[q].visible = less > 0.02;
  if (u >= DONE.empties) {
    const crown = loose('crown', p.crown);
    const f = clamp((u - DONE.empties) / (DONE.lands - DONE.empties), 0, 1);
    const rests = HEAP * U;
    const y = crown[0].y - (crown[0].y - rests) * f ** 2.2;
    const hops = u > DONE.lands ? 2.4 * U * abs(sin(clamp((u - DONE.lands) / 0.26, 0, 1) * PI)) : 0;
    p.crown.position.set(lerp(crown[0].x, 1.6 * U * side, f), y + hops, lerp(crown[0].z, 3 * U, f));
    const rocks = u > DONE.lands ? 0.16 * sin((u - DONE.lands) * 17) * Math.exp(-(u - DONE.lands) * 3.4) : 0;
    p.crown.quaternion.copy(crown[1]).slerp(_q.setFromEuler(_e.set(0.24 + rocks, 0.4 * side, 0.16 * side + rocks * 0.6)), smooth(f));
    // And the fan, that comes down like a leaf.
    const fan = loose('leaf', p.spread);
    const w = clamp((u - DONE.empties) / 1.25, 0, 1);
    p.spread.visible = true;
    p.spread.scale.copy(fan[2]);
    p.spread.position.set(lerp(fan[0].x, -19 * U, w) + 5 * U * sin(w * 11) * (1 - w), lerp(fan[0].y, 1.3 * U, w ** 1.3), lerp(fan[0].z, 13 * U, w));
    p.spread.quaternion.copy(fan[1]).slerp(_q.setFromEuler(_e.set(0, 0.5, PI / 2 + 0.02, 'YXZ')), smooth(w)).multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), 0.7 * sin(w * 11) * (1 - w)));
    _e.order = 'XYZ';
    p.fan.visible = false;
  }

  /* All of it, on the floor; and then you can see the floor. */
  const size = lerp(D.size, 1.66, smooth(clamp((u - DONE.drains[0]) / (DONE.drains[1] - DONE.drains[0]), 0, 1))) * (1 - 0.7 * ramp(DONE.red + 0.1, DONE.gone, u));
  p.pool.position.x *= 1 - soon(dt, 4);
  p.pool.position.z *= 1 - soon(dt, 4);
  p.pool.scale.set(size * (1 + 0.02 * sin(T * 2)), 1, size * (1 + 0.02 * sin(T * 1.7 + 1)));
  const clear = ramp(DONE.clears, DONE.clear, u) * (1 - ramp(DONE.clouds, DONE.red, u));
  p.tiles.visible = clear > 0.01;
  p.tiles.position.set(p.pool.position.x, clear > 0.01 ? 0.36 * U : 0, p.pool.position.z);
  p.tiles.scale.set(max(0.01, 1.52 * clear), 1, max(0.01, 1.52 * clear));
  lights(fire, 0.9 + 0.16 * clear, 0);

  for (const d of F.drapes) {
    stirDrape(d, dt, { limbs: W.legs, fwd: 0, open: 0.1 * sags + 0.12 * empty, wave: [0.05 * empty, u * 2] });
    if (!d.long) continue;
    if (empty > 0.01) { d.mesh.scale.y = D.robe ?? 1; continue; }
    d.stood = 1;
    d.mesh.scale.y = 1;
    gatherRobe(d, placeOf(d.mesh, o, _n));
    D.robe = d.mesh.scale.y;
  }
  mat.emissive?.setRGB(0, 0, 0);
  leavesOff(m, u, D);
}

/** What the floor makes of it. */
function leavesOff(m, u, D) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  const { R } = D;
  if (once('burst', 0.04)) { p.hand.localToWorld(at(_v, 0, 20, -6)); for (let i = 0; i < 60; i++) g.fx.emit(_v.x + (R() - 0.5) * 1.6, _v.y + (R() - 0.5) * 2.4, _v.z + (R() - 0.5) * 1.6, (R() - 0.5) * 3, R() * 2, (R() - 0.5) * 3, RED[(R() * 4) | 0], 0.12 + R() * 0.16, 1, 9); }
  for (const { R: r } of monsterEvents(m, 'drains', 120, u > DONE.drains[0] && u < DONE.drains[1])) { const a = r() * PI * 2; p.hip.localToWorld(at(_v, sin(a) * 12, -10 - r() * 14, cos(a) * 11)); g.fx.emit(_v.x, max(m.y + 0.1, _v.y), _v.z, sin(a) * 0.4, -0.6, cos(a) * 0.4, RED[(r() * 4) | 0], 0.1 + r() * 0.1, 0.6, 8); }
  if (once('falls', DONE.down - 0.1)) { m.obj.localToWorld(_v.set(0, 0.1, 0)); for (let i = 0; i < 40; i++) { const a = R() * PI * 2; g.fx.emit(_v.x + sin(a), _v.y, _v.z + cos(a), sin(a) * 3, 1 + R() * 2.4, cos(a) * 3, RED[(R() * 4) | 0], 0.1 + R() * 0.12, 0.7, 9); } }
  for (const { R: r } of monsterEvents(m, 'shines', 26, u > DONE.clear - 0.2 && u < DONE.clouds)) { const a = r() * PI * 2; const d = (0.3 + r() * 0.6) * 0.95; m.obj.localToWorld(_v.set(sin(a) * d, 0.1, cos(a) * d)); g.fx.emit(_v.x, _v.y, _v.z, 0, 0.5 + r() * 0.5, 0, r() < 0.6 ? 0xffe08a : 0x8fdce0, 0.05 + r() * 0.06, 0.9, -0.3); }
}

/* ------------------------------------------------------------ all of her ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: COUNTESS_BONES, burns: true, fists: true, kind: COUNTESS_KIND, held: 'sickle', skirts: 'skirts', skirtTop: -1,
  weapon: { grip: 0, palm: 0.02 }, hem: { stiff: 44, damp: 5.5, wide: 0.22, long: true }, gait: { stride: 0.8, lift: 0.05, swing: 0.3, round: 0.5 },
  extra(p, hang) {
    // The bath, and what stands on the floor, stay on it however low her hips bring the rest of her.
    const root = p.hip.parent;
    const ground = (p.ground = hang(root, [0, 0, 0], null));
    ground.updateMatrix = () => { ground.position.y = -root.position.y; Object3D.prototype.updateMatrix.call(ground); };
    p.blade = hang(p.hand, [0, 0, 0], 'blade');
    p.collar = hang(p.body, COLLAR_AT, 'collar');
    p.young = hang(p.head, [0, 0, 0], 'young');
    p.old = hang(p.head, [0, 0, 0], 'old');
    p.hair = hang(p.head, [0, 0, 0], 'hair');
    p.locks = hang(p.head, [0, 0, 0], 'locks');
    p.crown = hang(p.head, CROWN_AT, 'crown');
    p.fan = hang(p.handL, [0, 0, 0], 'fan');
    p.spread = hang(p.handL, [0, 0, 0], 'spread');
    p.pool = hang(ground, [0, 0, 0], 'pool');
    p.tiles = hang(ground, [0, 0, 0], 'tiles');
    p.glass = hang(ground, [0, 0, 0], 'glass');
    p.fin = hang(ground, [0, -5.5, 0], 'blade');
    p.old.visible = p.locks.visible = p.spread.visible = p.tiles.visible = p.glass.visible = p.fin.visible = false;
    p.fin.userData.kept = p.fin.position.clone();
  },
};
export function buildCountess() {
  const form = countessForm();
  const model = buildMan(form, LOOK);
  const { root, fire, parts } = model;
  fire.toneMapped = false;
  model.walk.busy = /wind|bloodlash|crimsonrain|bathwave|thirst|mirrorstep|recover|stagger/;
  parts.strikers = [{ node: parts.hand, kind: 'blade' }];
  const drops = new InstancedMesh(form.geos.drop.glow, fire, DROPS);
  drops.instanceMatrix.setUsage(DynamicDrawUsage);
  drops.userData.sharedGeo = true;
  drops.boundingSphere = new Sphere(new Vector3(0, 1.6, 0), 8);
  drops.visible = false;
  for (let i = 0; i < DROPS; i++) drops.setMatrixAt(i, _m.makeScale(0.001, 0.001, 0.001).setPosition(0, 1, 0));
  parts.ground.add(drops);
  model.drops = drops;
  // A picture of her is taken as she is built.
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 12; i++) poseMan(still, 0.1, { t: 0 });
  return model;
}
