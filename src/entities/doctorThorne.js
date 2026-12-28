import { DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Object3D, Quaternion, Sphere, Vector3 } from 'three';
import { GREAT_KITS } from '../data/greatKits.js';
import { COURT } from '../data/greatMobs.js';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { lights, turned } from './bossFire.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { CUFF, doctorThorneForm, EYE, FLASK, FLUE, HAT_AT, HINGE, LENGTH, LENS, RACK, RING, SAW, SCRAP, SPLAY, STILL_AT, THORNE_BONES, THORNE_U } from './doctorThorneForm.js';
import { layHand, placed, wayOf } from './handTo.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { mix } from './tornBlock.js';

/**
 * How Doctor Malachai Thorne, the Plague Physician, goes about it (his body is src/entities/doctorThorneForm.js). He goes from bed to bed
 * like a heron, with his beak before him, and looks at you with one glass and then the other. He throws you the black one first. He breathes
 * his own medicine in, and out again over everybody; he bows, and it goes up out of the still on his back; he lets the leech have you, that
 * lives up his sleeve; and then there is the saw. Left alone he reads a letter. When it is going badly one of his glasses breaks, and there
 * is somebody behind it. In the end he takes the mask off, and lies down, and what he had left of it runs out over the floor; and it turns
 * out that something does grow of it.
 */
const { sin, cos, max, min, abs, exp, sqrt, PI } = Math;
const U = THORNE_U;

const CALM = stance({ lean: 0.24, twist: -0.04, turn: -0.02, crouch: 0.04, x0: -0.02, z0: 0.06, x1: 0.02, z1: -0.06, hx: -0.04, hz: 0, rx: 0.41, ry: 0.41, rz: 0.17, re: -1.91, rb: -1.87, ra: 0.63, rr: -0.24, lx: -0.5, ly: 0.2, lz: 0.16, le: -1.5 });
const UP = stance({ lean: 0.4, twist: -0.24, turn: -0.12, crouch: 0.09, z0: 0.2, z1: -0.2, x0: -0.05, x1: 0.08, hx: -0.2, hy: 0.14, rx: 0.37, ry: 0.33, rz: 0.97, re: -2.05, rb: -1.35, ra: 0.67, rr: -0.27, lx: -0.9, ly: 0.2, lz: 0.3, le: -1.3 }, CALM);

/* What is more than a coil and a stroke. */
/** His hand is at the strap; he shakes it by his ear; he has it behind him; and it is gone. */
const PLUCKS = stance({ lean: 0.34, tip: 0.04, twist: 0.1, turn: 0.04, crouch: 0.08, hx: 0.3, hy: 0.2, lx: -0.6, lz: -0.1, le: -2 }, UP);
const SHAKES = stance({ lean: 0.1, twist: 0.2, turn: 0.1, crouch: 0.04, hx: 0.06, hy: 0.5, hz: 0.3, lx: -1.5, lz: 0.5, le: -2.1 }, UP);
const COCKS = stance({ lean: -0.18, tip: -0.06, twist: -0.6, turn: -0.3, crouch: 0.14, z0: 0.24, z1: -0.3, hx: -0.1, hy: 0.4, lx: -2.5, lz: 0.5, le: -1.3, rx: 0.94, ry: 0.75, rz: 0.55, re: -1.95, rb: -1.66, ra: 1.36, rr: -0.57 }, UP);
const LOBS = stance({ lean: 0.62, tip: 0.2, twist: 0.6, turn: 0.3, crouch: 0.16, fwd: 0.08, z0: 0.42, z1: -0.34, hx: -0.4, hy: -0.2, lx: -1.5, lz: -0.1, le: -0.2, rx: 0.53, ry: 0.32, rz: 0.44, re: -1.54, rb: -0.32, ra: 1.4, rr: 1.31 }, UP);
/** He fills himself with it, and gives it out from one side to the other. */
const DRAWS = stance({ lean: -0.3, tip: -0.1, twist: 0, turn: 0, crouch: 0.02, z0: 0.16, z1: -0.2, hx: -0.6, hy: 0, lx: -1.9, lz: 0.1, le: -1.2, rx: 1.07, ry: 0.58, rz: 0.61, re: -1.92, rb: -0.72, ra: 1.34, rr: 0.85 }, UP);
const BREATHES = stance({ lean: 0.66, tip: 0.2, twist: -0.5, turn: -0.2, crouch: 0.2, fwd: 0.04, z0: 0.34, z1: -0.24, hx: -0.12, hy: -0.4, jaw: 0.62, lx: -0.4, lz: 0.9, le: -0.8, rx: 1.2, ry: 0.92, rz: 0.13, re: -1.45, rb: -3.2, ra: 1.14, rr: -2.12 }, UP);
const ROUND = stance({ twist: 0.5, turn: 0.2, hy: 0.4, rx: 0.18, ry: 0.38, rz: 1.08, re: -2.11, rb: -1.73, ra: 1.3, rr: 0.15 }, BREATHES);
/** Both ways, because that is how a saw works: straight before him, half way; and back again. */
const MID = stance({ lean: 0.6, tip: 0.16, twist: 0.04, turn: 0, crouch: 0.22, fwd: 0.06, z0: 0.3, z1: -0.06, hy: 0, hx: -0.1, rx: -1.19, ry: -0.37, rz: 0.25, re: -1.52, rb: 0.01, ra: 0.17, rr: 1.85, lx: -0.2, lz: 0.86, le: -0.8 }, UP);
const BACK = stance({ lean: 0.5, tip: 0.14, twist: -0.6, turn: -0.4, crouch: 0.2, z0: 0.3, z1: -0.22, hy: 0.5, hx: -0.1, rx: -0.29, ry: 1.21, rz: 1.15, re: -1.7, rb: 0.56, ra: 1.07, rr: 2.75 }, UP);

/* What he gets up to by himself, by how far into it he is, 0 to 1. */
/** He has it out; it is before his glasses; he puts it back. */
const READS = [0.2, 0.32, 0.7, 0.8];
/** Up to the light with it; round; and no. */
const LOOKS = [0.22, 0.34, 0.44, 0.62, 0.74];
/** His arm is up; it is out; it has had a look at him; it is in again. */
const LEECHES = [0.2, 0.42, 0.68, 0.8];

export const THORNE_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.54, crouch: 0.08, hx: -0.3 },
  habits: [
    (C) => { const k = ramp(READS[0], READS[1], C.into) * (1 - ramp(READS[2], READS[3], C.into)); return { lean: 0.24 + 0.08 * k, twist: 0.1 * k, hx: 0.16 + 0.12 * k, hy: 0.3 * k * sin(C.into * 26) * 0.4 + 0.12, hz: 0.1 * k, lx: -0.7, lz: 0, le: -1.9 }; },
    (C) => { const k = ramp(LOOKS[0], LOOKS[1], C.into) * (1 - ramp(LOOKS[3], LOOKS[4], C.into)); const no = ramp(LOOKS[3] - 0.04, LOOKS[3], C.into) * (1 - ramp(0.8, 0.86, C.into)); return { lean: 0.24 - 0.28 * k + 0.1 * no, twist: 0.12, hx: -0.5 * k + 0.3 * no, hy: 0.2 * k + 0.34 * no * sin(C.into * 90), hz: 0.24 * k, lx: -1.6, lz: 0.2, le: -1.2 }; },
    (C) => { const k = ramp(LEECHES[0], LEECHES[1], C.into) * (1 - ramp(LEECHES[2], LEECHES[3], C.into)); return { lean: 0.2, twist: 0.14, hx: 0.06, hy: 0.44 * k, hz: 0.34 * k * sin(C.into * 17), lx: -1.1, lz: 0.2, le: -1.5 }; },
  ],
  blows: {
    blackflask: [COCKS, LOBS, { swing: 0.2, late: 0, past: 0.04, hold: 0.3, back: 0.8 }],
    miasma: [DRAWS, BREATHES, { swing: 0.14, late: 0, past: 0, hold: 0.8, back: 0.8 }],
    bonesaw: [
      stance({ lean: 0.24, tip: 0.04, twist: -0.5, turn: -0.5, crouch: 0.16, fwd: -0.04, z0: 0.36, z1: -0.3, hy: 0.8, hx: 0, rx: -1.17, rz: 1.15, re: -2.01, rb: -0.89, lx: -0.8, lz: 0.6, le: -1.1, ry: 1.12, ra: 1.07, rr: 1.37 }, UP),
      stance({ lean: 0.6, tip: 0.16, twist: 0.42, turn: 0.44, crouch: 0.22, fwd: 0.08, z0: 0.26, z1: 0.1, hy: -0.5, hx: -0.1, rx: -1.82, rz: -0.65, re: -1.47, rb: -0.8, lx: 0.2, lz: 0.9, le: -0.7, ry: -0.97, ra: -0.68, rr: 1.96 }, UP), { swing: 0.18, late: 0.02, past: 0.1, hold: 0.3, back: 0.7 },
    ],
    leechlance: [
      stance({ lean: 0.16, tip: 0.02, twist: -0.7, turn: -0.34, crouch: 0.2, fwd: -0.1, z0: 0.2, z1: -0.4, hx: -0.06, hy: 0.6, lx: -0.7, lz: 0.5, le: -2, rx: 0.76, ry: 0.49, rz: 1.41, re: -1.84, rb: -0.67, ra: 1.24, rr: 0.32 }, UP),
      stance({ lean: 0.66, tip: 0.2, twist: 0.8, turn: 0.4, crouch: 0.26, fwd: 0.14, z0: 0.56, z1: -0.46, hx: -0.3, hy: -0.6, lx: -1.66, lz: -0.1, le: -0.05, rx: 0.86, ry: 0.4, rz: 0.71, re: -1.57, rb: -0.19, ra: 1.4, rr: 1.75 }, UP), { swing: 0.12, late: 0, past: 0.04, hold: 0.4, back: 0.7 },
    ],
    cruelmedicine: [
      stance({ lean: 0.96, tip: 0.34, twist: 0, turn: 0, crouch: 0.3, fwd: -0.04, z0: 0.24, z1: -0.24, x0: -0.08, x1: 0.08, hx: -0.4, lx: -0.6, lz: 0.5, le: -1, rx: -0.71, ry: 0.56, rz: 0.71, re: -2.2, rb: -0.12, ra: 0.53, rr: 1.24 }, UP),
      stance({ lean: -0.16, tip: -0.06, twist: 0, turn: 0, crouch: 0.04, z0: 0.2, z1: -0.2, x0: -0.06, x1: 0.06, hx: -0.4, lx: -1.5, lz: 1, le: -0.7, rx: 0.58, ry: 0.67, rz: 1.45, re: -2.02, rb: -1.44, ra: 1.01, rr: 0.45 }, UP), { swing: 0.3, late: 0, past: 0.02, hold: 0.5, back: 0.8 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.3, turn: 0.14, crouch: 0.12, z0: 0.2, z1: -0.36, hx: 0.34, hy: 0.24, hz: 0.2, jaw: 0.4, lx: -1.1, lz: 0.8, le: -0.9, rx: 0.56, rz: 1.25, re: -2.02, rb: -1.18, ry: 0.12, ra: 0.63, rr: 0.54 }, UP),
  beat: { breaths: 0.86, every: 8.2, slouch: 0.03 },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    pecks(m, dt, C, does);
    hands(m, dt, C, does);
    crawls(m, dt, C, does);
    boils(m, dt, C, does);
    reads(m, C);
    looks(m, dt, C, does);
    hangs(m, dt, C);
    sheds(m, dt, C, does);
  },
};

/** (For whoever measures them.) */
export const POSES = { PLUCKS, SHAKES, COCKS, LOBS, DRAWS, BREATHES, ROUND, MID, BACK };

/** The parts of a throw, by how far through the windup it is. */
const THROW = { has: 0.18, up: 0.3, shaken: 0.5, back: 0.62, gone: 0.72, over: 0.8 };
/** The strokes of the saw: the second goes the other way. Seconds from the landing. */
const SAWS = [0.16, 0.4];
/** From `a` by way of `m` to `b`, all in one movement. */
const through = (a, m, b, q) => { const out = { ...m }; for (const k in out) if (typeof out[k] === 'number') out[k] = a[k] * (1 - q) * (1 - 2 * q) + m[k] * 4 * q * (1 - q) + b[k] * q * (2 * q - 1); return out; };
export function thorneTrack(stand, s, wind, blow) {
  const k = clamp(1 + s / wind, 0, 1);
  const { blows } = THORNE_KIND;
  if (blow === 'blackflask' && s < 0) {
    if (k < THROW.up) return mix(mix(stand, PLUCKS, ramp(0, 0.14, k)), SHAKES, ramp(THROW.has, THROW.up, k));
    if (k < THROW.back) return mix(SHAKES, COCKS, ramp(THROW.shaken, THROW.back, k));
    return mix(COCKS, LOBS, clamp((k - THROW.back) / (THROW.over - THROW.back), 0, 1) ** 2);
  }
  if (blow === 'miasma' && s > -0.02 && s < 0.86) return mix(mix(BREATHES, ROUND, ramp(0.02, 0.62, s)), stand, ramp(0.66, 1.1, s) * 0.4);
  if (blow === 'bonesaw' && s > -SAWS[0] && s < 0.9) {
    const [coil, end] = blows.bonesaw;
    if (s < SAWS[0]) return through(coil, MID, end, ((s + SAWS[0]) / (2 * SAWS[0])) ** 1.2);
    return mix(through(BACK, MID, end, 1 - ramp(SAWS[0], SAWS[1], s)), stand, ramp(0.5, 0.9, s));
  }
  return null;
}

/* ------------------------------------------------------------ what he keeps in mind ------------------------------------------------------------ */

/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === THORNE_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
/** The same for what begins and ends by itself: all of the way, for as long as he is at it at all. */
const doing = (m, n) => min(1, habitOf(m, n) * 8);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const bodyOf = (m) => (m.thorne ||= { cock: 0, shed: 9, leech: 3, bulge: -1, glow: RACK.at.map(() => 1), soul: 1, fed: 0 });

const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const [_v, _w, _t, _s, _a, _b, _c, _d, _x, _y, _z] = Array.from({ length: 11 }, () => new Vector3());
const ONE = new Vector3(1, 1, 1);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => placed(m, o, v, x * U, y * U, z * U);
/** Puts `o` at a place in the model that it is not hung by. */
function leaves(m, o, p, q, w) {
  _m.copy(placeOf(o.parent, m.model.root, _n)).invert().multiply(_o.compose(p, q, ONE)).decompose(_v, _q, _s);
  o.position.lerp(_v, w);
  o.quaternion.slerp(_q, w);
}
const goesHome = (o) => { o.position.copy(o.userData.kept.p); o.quaternion.copy(o.userData.kept.q); };

/* ------------------------------------------------------------ how he looks at you ------------------------------------------------------------ */

/** Not both glasses at once: he turns his head a little, and holds it, and then he turns it the other way; and it goes before him when he walks. */
function pecks(m, dt, C, { s }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const n = Math.floor(T / 1.9 + (m.phase || 0));
  const R = monsterDice(m, 'cock', n);
  const want = s != null || C.run > 0.5 ? 0 : [(R() - 0.5) * 0.7, 0.3 - R() * 0.4][0];
  B.cock += (want - B.cock) * soon(dt, 16);
  const calm = 1 - max(habitOf(m, 0), habitOf(m, 1), habitOf(m, 2));
  p.head.rotation.y += B.cock * 0.6 * calm;
  p.head.rotation.z += B.cock * 0.5 * calm;
  // A heron's step: it stays where it was, and then it is where he is going.
  const walks = C.pace * (1 - C.run) * (s == null ? 1 : 0);
  p.head.position.z += 0.9 * U * sin(C.a * 2) * walks;
  p.head.rotation.x += 0.05 * cos(C.a * 2) * walks;
}

/* ------------------------------------------------------------ his left hand ------------------------------------------------------------ */

/** From the middle of his open left hand to the middle of what he has in it. */
const HOLD = [3.4, -2.8, 0.2];
/** Where the letter is held: before his glasses. */
const PAGE = [-3.4, 41, 21];
function hands(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const u = C.into;
  let shut = false;
  const flying = s != null && blow === 'blackflask';
  p.black.visible = flying && s < 0 && k > 0.1;
  if (flying && s < 0) {
    // Out of the strap; by his ear; behind him.
    const has = ramp(0.02, 0.12, k) * (1 - ramp(THROW.has, THROW.up, k));
    layHand(m, 'L', on(m, p.body, _t, -2, 6.4, 8), wayOf(m, p.body, _w, 0.9, -0.3, 0.1), wayOf(m, p.body, _z, 0, 0, -1), has, 2 * U, 0.5);
    const shakes = ramp(THROW.has, THROW.up, k) * (1 - ramp(THROW.shaken, THROW.back, k));
    if (shakes > 0) layHand(m, 'L', on(m, p.head, _t, -12, 3.4 + 1.5 * sin(s * 74), 2 + 0.6 * sin(s * 51)), wayOf(m, p.head, _w, 0.2, 1, 0.1), wayOf(m, p.head, _z, 1, 0, 0), shakes, 2 * U, 0.6);
    const grown = ramp(0.1, 0.2, k);
    on(m, p.handL, _a, ...HOLD);
    p.black.quaternion.setFromRotationMatrix(_m.extractRotation(placeOf(p.handL, m.model.root, _n))).multiply(NECK);
    if (k > THROW.gone) {
      const f = (k - THROW.gone) / (1 - THROW.gone);
      const B = bodyOf(m);
      B.from ||= _a.clone();
      _a.copy(B.from).lerp(_b.set(0, 1.2 * U, m.throwTo ?? 4), f);
      _a.y += 26 * U * sin(f * PI);
      p.black.quaternion.premultiply(_q.setFromAxisAngle(_x.set(1, 0, 0), f * 11));
    } else bodyOf(m).from = null;
    p.black.scale.setScalar(max(0.05, 0.4 + 0.6 * grown) * (1 + 0.24 * ramp(THROW.up, THROW.shaken, k)));
    p.black.position.copy(_a).sub(_b.set(0, FLASK.mid * U * p.black.scale.y, 0).applyQuaternion(p.black.quaternion));
  }
  if (s != null && blow === 'miasma') {
    // By the end of the beak, and up with it; as one turns somebody's face to the light.
    const w = ramp(0.1, 0.34, s < 0 ? k : 1) * (1 - ramp(0.04, 0.16, s));
    layHand(m, 'L', on(m, p.head, _t, -1.6, -1.4, 12.4), wayOf(m, p.head, _w, 0.9, 0.3, 0.2), wayOf(m, p.head, _z, 0, 1, 0), w, 2.6 * U, 0.6);
  }
  const letter = doing(m, 0);
  if (letter > 0) {
    const w = ramp(0.06, 0.16, u) * (1 - ramp(0.86, 0.96, u));
    const up = ramp(READS[0], READS[1], u) * (1 - ramp(READS[2], READS[3], u));
    on(m, p.body, _t, -3.8, 6, 7.4);
    // (His hand is not steady.)
    _t.lerp(at(_a, PAGE[0] + 0.16 * sin(clock(m) * 23) * up, PAGE[1] + 0.2 * sin(clock(m) * 19) * up, PAGE[2]), up);
    layHand(m, 'L', _t, _w.set(0.7, lerp(-0.6, 0.75, up), lerp(0, 0.2, up)), _z.set(0.1, 0, -1), letter * w, 3.2 * U, 0.5);
  }
  const doses = doing(m, 1);
  p.vial.visible = doses > 0 && u > 0.14 && u < 0.9;
  if (doses > 0) {
    const w = ramp(0.04, 0.14, u) * (1 - ramp(0.88, 0.97, u));
    const up = ramp(LOOKS[0], LOOKS[1], u) * (1 - ramp(LOOKS[3], LOOKS[4], u));
    on(m, p.body, _t, -0.6, 5.8, 8);
    _t.lerp(at(_a, -8 + 1.3 * sin(u * 60) * ramp(LOOKS[1], LOOKS[2], u), 60, 17 + 1.3 * cos(u * 60)), up);
    layHand(m, 'L', _t, _w.set(lerp(0.9, 0.3, up), lerp(-0.2, 1, up), 0.2), _z.set(lerp(0, 0.9, up), 0, lerp(-1, -0.4, up)), doses * w, 2.4 * U, 0.6);
  }
  const lets = doing(m, 2);
  if (lets > 0) {
    const w = ramp(0.04, LEECHES[0], u) * (1 - ramp(0.84, 0.97, u));
    layHand(m, 'L', at(_t, -11, 38, 15), _w.set(0.5, 0.86, 0.3), _z.set(0.6, -0.2, -0.5), lets * w, 1.4 * U, 0.7);
    shut = w > 0.4;
  }
  if (s != null && blow === 'leechlance') shut = s < 0.5;
  if (C.run > 0.5 && s == null) shut = true;
  p.fistL.visible = shut;
  for (const o of p.openL) o.visible = !shut;
}
/** The neck of it, along his thumb. */
const NECK = new Quaternion().setFromEuler(new Euler(0.2, 0, -PI));

/* ------------------------------------------------------------ the leech ------------------------------------------------------------ */

export const BEADS = 9;
/** How far out of his sleeve it can come, in units; and how far that is from the middle of him, straight before him. */
const FAR = 104;
/** When it is let go, when it has hold, when it lets go, and when it is home: seconds from the landing. */
const BITES = [-0.13, 0, 0.3, 0.62];
/** The way it goes: from `_a` along `_x`, to `_b` along `_y`; `q` of the way. */
function curve(q, len, out) {
  const [i, j] = [1 - q, q];
  _c.copy(_a).addScaledVector(_x, len * 0.42);
  _d.copy(_b).addScaledVector(_y, -len * 0.36);
  return out.set(0, 0, 0).addScaledVector(_a, i * i * i).addScaledVector(_c, 3 * i * i * j).addScaledVector(_d, 3 * i * j * j).addScaledVector(_b, j * j * j);
}
function crawls(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const u = C.into;
  // Out of the mouth of his sleeve; and unless it has something to do it only has a look.
  on(m, p.elbowL, _a, CUFF[0], CUFF[1] + 2.6, CUFF[2]);
  wayOf(m, p.elbowL, _x, 0, -1, 0.24).normalize();
  let len = 4.6 + 1.1 * sin(T * 1.7) + 1.4 * max(0, sin(T * 0.61)) ** 8;
  // When he has something else in that hand it keeps out of the way.
  B.shy = (B.shy || 0) + ((s != null && blow !== 'leechlance' ? 1 : max(doing(m, 0), doing(m, 1))) - (B.shy || 0)) * soon(dt, 9);
  len *= 1 - 0.94 * B.shy;
  _y.copy(_x);
  _w.set(0.16 * sin(T * 1.3), 0.12 * sin(T * 1.9), 0.1 * sin(T * 1.1));
  _y.add(_w).normalize();
  let lash = 0;
  B.bulge = -1;
  if (s != null && blow === 'leechlance') {
    if (s < BITES[0]) {
      // It rears.
      const r = ramp(0.16, 0.7, k);
      len = lerp(len, 30, r);
      _x.lerp(_z.set(-0.1, 0.9, -0.3), 0.7 * r).normalize();
      _y.lerp(_z.set(0.1, -0.24 + 0.2 * sin(T * 9), 1), r).normalize();
    } else {
      const out = s < BITES[1] ? ((s - BITES[0]) / (BITES[1] - BITES[0])) ** 2 : 1 - ramp(BITES[2], BITES[3], s);
      lash = out;
      len = lerp(s < 0 ? 30 : 5, FAR, out);
      _x.lerp(_z.set(0, 0, 1), min(1, out * 1.4)).normalize();
      _y.lerp(_z.set(0, -0.12, 1), min(1, out * 2)).normalize();
      if (s > 0.02 && s < BITES[2] + 0.2) B.bulge = 1 - (s - 0.02) / (BITES[2] + 0.12);
      if (s > 0.04) B.fed = 1;
    }
  }
  const lets = doing(m, 2);
  if (lets > 0) {
    const r = lets * ramp(LEECHES[0], LEECHES[1], u) * (1 - ramp(LEECHES[2], LEECHES[3], u));
    len = lerp(len, 21 + 2 * sin(T * 1.6), r);
    // It has a look at him, and round about.
    on(m, p.head, _t, 0, 5, 9).sub(_b.copy(_a).addScaledVector(_x, len * U)).normalize();
    _x.lerp(_z.set(-0.3, 1, 0.3), 0.6 * r).normalize();
    _y.lerp(_t.add(_w.set(0.5 * sin(T * 2.1), 0.3 * sin(T * 1.4), 0.4 * cos(T * 1.7))), r).normalize();
  }
  B.fed = max(0, B.fed - dt * 0.16);
  len *= U;
  _b.copy(_a).addScaledVector(_x, len * 0.5).addScaledVector(_y, len * 0.5);
  if (lash > 0) _b.lerp(_z.set(0, lerp(26, 20, lash) * U, 0).add(_t.set(0, 0, FAR * U)).setX(0), lash * lash);
  // It is as long as it is; past that it stretches, and gets thin.
  const whole = LENGTH * BEADS * U;
  const long = max(1, len / whole);
  const each = LENGTH * U * long;
  const thin = 1 / sqrt(long);
  for (let i = 0; i <= BEADS; i++) {
    // (The first is its head, and the others come after.)
    const o = p.leech[i];
    const [to, from] = i ? [len - (i - 1) * each, len - i * each] : [len, len - each];
    o.visible = i ? to > 0.02 : len > 0.02;
    if (!o.visible) continue;
    curve(clamp(to / len, 0, 1), len, _t);
    if (i) curve(clamp(from / len, 0, 1), len, _w); else curve(clamp((len - 0.6 * each) / len, 0, 1), len, _w);
    _t.sub(_w);
    const l = _t.length() || 1e-4;
    _t.divideScalar(l);
    const fat = (1 - 0.34 * (i / BEADS) ** 2) * thin * (1 + 0.24 * B.fed) * (1 + (B.bulge >= 0 ? 0.85 * exp(-(((1 - i / BEADS - B.bulge) / 0.13) ** 2)) : 0));
    o.quaternion.copy(facing(_t));
    if (i) { o.position.copy(_w); o.scale.set(fat, l / (LENGTH * U), fat); } else {
      const gape = 1 + 0.16 * sin(T * 5) + 0.5 * lash + (s != null && blow === 'leechlance' && s < 0 ? 0.4 * ramp(0.3, 0.9, k) : 0);
      curve(1, len, o.position);
      // (At home it is not half as big: it is when it is let out that you see what it is.)
      const size = lerp(0.56, 1.2, ramp(7, 26, len / U));
      o.scale.set(gape * size, size, gape * size);
    }
  }
}
/** Its back is up, whichever way it is going. */
function facing(dir) {
  _c.set(0, 1, 0);
  if (abs(dir.y) > 0.96) _c.set(0, 0, -1);
  _d.crossVectors(dir, _c).normalize();
  _s.crossVectors(_d, dir).normalize();
  return _r.setFromRotationMatrix(_m.makeBasis(_d, dir, _s));
}

/* ------------------------------------------------------------ his still ------------------------------------------------------------ */

/** When, through the windup, each of the flasks goes; and from when, seconds after the landing, he has another in its place. */
const POPS = [0.44, 0.6, 0.76, 0.52, 0.68];
const FILLS = 0.7;
const KIT = GREAT_KITS.doctorthorne;
function boils(m, dt, C, { s, wind, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const up = m.man?.up || 0;
  const doses = s != null && blow === 'cruelmedicine';
  if (doses && s < 0) {
    if (!B.aims) B.aims = KIT.spots('cruelmedicine', m.x || 0, m.z || 0, m.yaw || 0).map((c) => { const [dx, dz] = [c.x - (m.x || 0), c.z - (m.z || 0)]; const w = m.baseScale || 1; return [(dx * cos(m.yaw || 0) - dz * sin(m.yaw || 0)) / w, (dx * sin(m.yaw || 0) + dz * cos(m.yaw || 0)) / w]; });
    B.shed = 9;
  } else B.aims = null;
  if (doses && s >= 0 && !B.gone) B.shed = s;
  B.gone = doses && s >= 0;
  B.shed += dt;
  const breath = s != null && blow === 'miasma' ? (s < 0 ? ramp(0.1, 0.9, k) : 1 - ramp(0, 0.7, s)) : 0;
  const drains = s != null && blow === 'miasma' ? (s < 0 ? 0 : ramp(0, 0.5, s) * (1 - ramp(0.8, 1.4, s))) : 0;
  p.flasks.forEach((o, i) => {
    goesHome(o);
    let size = 1;
    if (doses && s < 0 && k > POPS[i]) {
      const f = (k - POPS[i]) / (1 - POPS[i]);
      on(m, p.still, _a, ...rackAt(i));
      const [x, z] = B.aims[i % B.aims.length];
      _b.set(x, 1.4 * U, z);
      _a.lerp(_b, f);
      _a.y += (3.1 - 0.2 * i) * sin(min(1, f * 1.02) * PI) ** 0.8;
      _r.setFromAxisAngle(_x.set(z, 0, -x).normalize(), f * (7 + i));
      size = 1 + 0.3 * f;
      leaves(m, o, _a.sub(_t.set(0, FLASK.mid * U, 0).applyQuaternion(_r)), _r, 1);
    } else if (B.shed < 3) size = ramp(FILLS + i * 0.13, FILLS + 0.3 + i * 0.13, B.shed);
    else {
      // They are on the boil. When he is about to send them they shake; when he breathes in they go down.
      const shake = doses ? ramp(POPS[i] - 0.3, POPS[i], k) : 0;
      const hot = 0.03 + 0.05 * raging(m) + 0.3 * shake;
      o.rotateX(hot * sin(T * (19 + i * 2) + i * 2));
      o.rotateZ(hot * 0.7 * sin(T * (23 - i) + i));
      size = 1 + 0.12 * shake - 0.3 * drains;
    }
    o.visible = size > 0.03;
    o.scale.setScalar(max(0.05, size));
  });
  // It rides on his back, and comes down on it after him.
  goesHome(p.still);
  p.still.position.y += 0.4 * sin(C.a * 2 - 0.9) * C.pace * U;
  p.still.rotation.z += 0.03 * sin(C.a - 0.4) * C.pace + (doses && s < 0 ? 0.03 * sin(T * 47) * ramp(0.2, 0.5, k) : 0);
  const coil = s != null && s < 0 ? k : 0;
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s);
  B.soul += (0.88 + 0.1 * up + 0.12 * raging(m) + 0.24 * coil + 0.3 * lands + 0.4 * breath + 0.3 * clamp(C.hk, 0, 1) - B.soul) * soon(dt, 10);
  lights(m.model.fire, B.soul + 0.04 * sin(T * 2.3) + 0.03 * sin(T * 9.7), clamp(0.2 * lands, 0, 1));
  // He fills himself.
  B.full = (B.full || 0) + (breath - (B.full || 0)) * soon(dt, 9);
  p.mask.rotation.x += (0 - p.mask.rotation.x) * soon(dt, 10);
}
const rackAt = (i) => { const a = RACK.at[i]; return [RING[0] + RACK.r * sin(a), RING[1] + RACK.r * cos(a), RING[2]]; };

/* ------------------------------------------------------------ what he has to read ------------------------------------------------------------ */

const NINE = 9;
/** Nine pieces, and he has kept all nine: where each is, in the hand that holds them together. */
const cell = (i) => [((i % 3) - 1) * SCRAP[0], (1 - Math.floor(i / 3)) * SCRAP[1]];
const nothing = (o, i) => o.setMatrixAt(i, _m.makeScale(0.001, 0.001, 0.001).setPosition(0, 1, 0));
function page(m, o, place, q, open, n = NINE) {
  for (let i = 0; i < n; i++) {
    const [x, y] = cell(i);
    // Along the folds it does not lie flat.
    _r.setFromEuler(_e.set(0.14 * (Math.floor(i / 3) - 1) * (2 - open), -0.2 * ((i % 3) - 1) * (2 - open), 0));
    _t.set(x * U * open, y * U * lerp(0.3, 1, open), 0.12 * abs(x) * U).applyQuaternion(q).add(place);
    o.setMatrixAt(i, _m.compose(_t, _r.premultiply(q), _s.set(max(0.05, open), max(0.05, lerp(0.3, 1, open)), 1)));
  }
}
function reads(m, C) {
  const p = m.model.parts;
  const u = C.into;
  const w = doing(m, 0);
  p.scraps.visible = w > 0 && u > 0.13 && u < 0.9;
  if (!p.scraps.visible) return;
  const open = ramp(READS[0] - 0.02, READS[1], u) * (1 - ramp(READS[2] - 0.02, READS[3] - 0.02, u));
  on(m, p.handL, _a, 1.4, -4.6, 0.6);
  // It is towards him; nobody else can read it.
  on(m, p.head, _b, 0, 5, 3).sub(_a).normalize();
  _c.set(0, 1, 0).addScaledVector(_b, -_b.y).normalize();
  _d.crossVectors(_c, _b);
  _q.setFromRotationMatrix(_n.makeBasis(_d, _c, _b));
  _a.addScaledVector(_c, 2.2 * U * open).addScaledVector(_d, -1.4 * U * open);
  page(m, p.scraps, _a.clone(), _q.clone(), open);
  p.scraps.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ his glasses ------------------------------------------------------------ */

function looks(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const g = m.game;
  const B = bodyOf(m);
  const broken = raging(m);
  if (broken && !B.broken && g?.fx?.burst) { p.lensR.getWorldPosition(_v); g.fx.burst(_v.x, _v.y, _v.z, [COURT.gas, COURT.gasHi, 0xffffff], 18, 4, 0.1, 0.8); }
  B.broken = broken;
  for (const o of p.whole) o.visible = !broken;
  p.shards.visible = broken;
  // He blinks, like anybody.
  const T = clock(m);
  p.lids.visible = ((T + (m.phase || 0)) % 3.7) < 0.12;
  const jaw = s != null && blow === 'miasma' && s < 0 ? 0.24 * ramp(0.3, 0.7, k) + 0.06 * sin(T * 31) * ramp(0.6, 0.9, k) : 0;
  p.jaw.rotation.x += jaw;
}

/* ------------------------------------------------------------ what hangs from him ------------------------------------------------------------ */

function hangs(m, dt, C) {
  const p = m.model.parts;
  const t = clock(m);
  const [x, z] = drift(m, C, t, 1);
  const { sp } = m.fighting;
  swing(m, 'jar', p.jar, dt, { x: x * 1.2 - sp.tip, z: z * 1.1 - 0.1, stiff: 40, damp: 2.6 });
  swing(m, 'hose', p.hose, dt, { x: x * 0.6 - 0.4 * (sp.hx || 0), z: z * 0.6, stiff: 60, damp: 5 });
}

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const GAS = [0x6a9a20, 0x9ad83a, 0x4a7a14];
const SICK = [COURT.gas, COURT.gasHi, 0xf4ffd8];
const TEARS = [0xcdeefc, 0xa4d8f0, 0xffffff];
function sheds(m, dt, C, { s, wind, blow, k }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const B = bodyOf(m);
  const wild = raging(m);
  // The still smokes. It does not only smoke out of the chimney.
  for (const { R } of monsterEvents(m, 'fume', wild ? 4.4 : 2)) { p.still.localToWorld(at(_v, FLUE[0], FLUE[1] + 1.6, FLUE[2])); g.vfx?.puff?.(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, 0.8 + R() * 0.4, (R() - 0.5) * 0.4, GAS[(R() * 3) | 0], 0.5 + 0.2 * R(), 1.5, { alpha: 0.36 }); }
  // They run down inside, and out at the end of the beak.
  for (const { R } of monsterEvents(m, 'tear', wild ? 3.4 : 0.9)) { p.mask.localToWorld(at(_v, (R() - 0.5) * 0.4, -2, 18.2)); g.fx.emit(_v.x, _v.y, _v.z, 0, -0.2, 0, TEARS[(R() * 3) | 0], 0.12, 1, 9); }
  if (wild) for (const { R } of monsterEvents(m, 'eye', 2.4)) { p.head.localToWorld(at(_v, EYE[0] + 0.3, EYE[1] - 1, 3.8)); g.fx.emit(_v.x, _v.y, _v.z, 0, 0, 0, TEARS[(R() * 3) | 0], 0.1, 0.8, 7); }
  const once = (key, when) => { const now = when && B[key] !== true; B[key] = when; return now; };
  if (s == null) { for (const key of ['shook', 'let', 'bit', 'pop0', 'pop1', 'pop2', 'pop3', 'pop4']) B[key] = false; return; }
  if (blow === 'blackflask' && s < 0) {
    p.black.getWorldPosition(_v);
    for (const { R } of monsterEvents(m, 'shaken', 26, k > THROW.up)) g.fx.emit(_v.x + (R() - 0.5) * 0.7, _v.y + (R() - 0.5) * 0.7, _v.z + (R() - 0.5) * 0.7, (R() - 0.5) * 0.8, 0.6 + R(), (R() - 0.5) * 0.8, R() < 0.5 ? 0x18200c : SICK[(R() * 3) | 0], 0.12 + R() * 0.1, 0.6, 1);
  }
  if (blow === 'miasma') {
    p.mask.localToWorld(at(_v, 0, -0.6, 17));
    wayOf(m, p.head, _w, 0, 0, 1).transformDirection(m.obj.matrixWorld);
    if (s < 0) for (const { R } of monsterEvents(m, 'draws', 40, k > 0.2)) { const [a, r] = [R() * 2 * PI, 1.4 + R() * 1.8]; g.fx.emit(_v.x + sin(a) * r, _v.y + (R() - 0.3) * r, _v.z + cos(a) * r, -sin(a) * r * 2.6, -(R() - 0.3) * r * 2.6, -cos(a) * r * 2.6, SICK[(R() * 3) | 0], 0.12, 0.38, 0); }
    else for (const { R } of monsterEvents(m, 'gives', 34, s < 0.66)) { const v = 9 + R() * 6; g.vfx?.puff?.(_v.x, _v.y, _v.z, _w.x * v + (R() - 0.5) * 2, -0.6 - R() * 1.6, _w.z * v + (R() - 0.5) * 2, GAS[(R() * 3) | 0], 0.5 + 0.3 * R(), 1, { alpha: 0.6 }); }
  }
  if (blow === 'bonesaw') for (const { R } of monsterEvents(m, 'bits', 60, s > -0.1 && s < 0.4)) { p.hand.localToWorld(at(_v, 0, SAW.root + R() * (SAW.tip - SAW.root), SAW.teeth)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 3, R() * 2, (R() - 0.5) * 3, [COURT.blood, COURT.bloodHi, 0xf4ecd8][(R() * 3) | 0], 0.08 + 0.08 * R(), 0.5, 7); }
  if (blow === 'leechlance') {
    const o = p.leech[0];
    if (once('let', s > BITES[0] && s < 0.2)) { o.getWorldPosition(_v); g.fx.burst?.(_v.x, _v.y, _v.z, SICK, 12, 3, 0.1, 0.5); }
    if (once('bit', s >= 0 && s < 0.2)) { o.getWorldPosition(_v); g.fx.burst?.(_v.x, _v.y, _v.z, [COURT.blood, COURT.bloodHi, 0xffffff], 26, 6, 0.14, 0.6); }
    for (const { R } of monsterEvents(m, 'slime', 30, s > BITES[0] && s < BITES[3])) { p.leech[1 + ((R() * 6) | 0)].getWorldPosition(_v); g.fx.emit(_v.x, _v.y - 0.2, _v.z, (R() - 0.5) * 0.6, 0, (R() - 0.5) * 0.6, s > 0 && R() < 0.5 ? COURT.blood : SICK[(R() * 3) | 0], 0.09, 0.6, 7); }
  }
  if (blow === 'cruelmedicine') p.flasks.forEach((o, i) => {
    if (!once(`pop${i}`, s < 0 && k > POPS[i])) return;
    p.still.localToWorld(at(_v, ...rackAt(i)));
    g.fx.burst?.(_v.x, _v.y, _v.z, SICK, 14, 4, 0.12, 0.5);
    g.vfx?.puff?.(_v.x, _v.y, _v.z, 0, 1.2, 0, 0xd8e8c0, 0.8, 0.7, { alpha: 0.6 });
  });
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/**
 * By seconds since: he lets go of the saw; he is on his knees; the still is off his back; the hat; the mask is off, and down; he has the letter
 * out; it comes apart; he lies down; his eyes are shut; what was in the still runs out, and what comes up; it is over him; and he is not there.
 */
export const DONE = { strain: 0.26, kneels: 0.8, off: 0.6, stands: 1.1, hat: [0.86, 1.26], mask: [1.24, 1.5, 1.84], letter: [1.84, 2.1], parts: 2.46, lies: [2.6, 3.3], shuts: 3.4, runs: 1.3, grows: [2.2, 4.3], sinks: [4.3, 5.3], gone: 5.6 };
const JOINTS = {
  base: [turned(-0.06), turned(0.05), turned(0, 0, PI / 2)], body: [turned(-0.24, 0.1), turned(0.2), turned(0.44)], head: [turned(-0.4, 0, 0.2), turned(0.2), turned(0.4, 0, -0.1)],
  legL: [turned(-0.24, 0, -0.06), turned(-0.86, 0, -0.1), turned(-1.15, 0, 0.02)], legR: [turned(0.2, 0, 0.06), turned(-0.86, 0, 0.1), turned(-0.8, 0, 0.02)],
  kneeL: [turned(0.3), turned(2.36), turned(1.7)], kneeR: [turned(0.3), turned(2.36), turned(1.5)], footL: [turned(0), turned(0.9), turned(0.5)], footR: [turned(0), turned(0.9), turned(0.6)],
  armL: [turned(-0.4, 0, -0.9), turned(-0.5, 0, -0.1), turned(-1.3, 0, 0.1)], armR: [turned(-0.6, 0, 0.6), turned(-0.3, 0, 0.14), turned(-1.1, 0, -0.1)], elbowL: [turned(-0.6), turned(-1), turned(-1.9)], elbowR: [turned(-0.8), turned(-0.7), turned(-1.7)],
};
/** Where he puts things down, in units: his hat, his mask, and his saw; and where the still comes to stand. */
const PUTS = { hat: [17, 1.6, 26], mask: [6, 4.6, 27], saw: [27, 0.9, 17], still: [2, 12.8, -21] };
/** How far to his right he lies: he is as long as that. */
const LIES = 9;
/** The flowers: how many, and how far from the still the last of them is. */
export const WORTS = 104;
const FIELD = (() => { const out = []; let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; for (let i = 0; i < WORTS; i++) { const over = i < 70; const a = R() * 2 * PI; const r = sqrt(R()); const [x, z] = over ? [5 + 35 * r * cos(a), 1 + 11 * r * sin(a)] : [40 * r * cos(a), 4 + 30 * r * sin(a)]; out.push([x, z, (over ? 1.35 : 0.9) * (0.75 + 0.5 * R()), R() * 6, (0.5 * abs(z + 20) + 0.5 * Math.hypot(x, z + 20)) / 56, (R() - 0.5) * 0.4]); } return out; })();

/** Put to bed: `u` seconds from his death. */
export function sleeps(m, dt, u) {
  const { root, parts: p, walk: W, fighter: F, mat, fire } = m.model;
  const o = m.obj;
  const T = clock(m);
  const { base } = F;
  m.lasts = DONE.gone + 0.5;
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.sleeping ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), R: monsterDice(m, 'sleeps', 0),
    balls: [...W.legs.flatMap((L) => [[L.foot, 0, -1, 4.6, 1.2], [L.foot, 0, -1, -1.4, 1.2], [L.knee, 0, 0, 1, 2.4]]), [p.hip, 3, -1, 0, 3.8], [p.hip, -3, -1, 0, 3.8], [p.body, -5, 10, 0, 4], [p.body, 5, 10, 0, 4], [p.head, 0, 5.4, 0, 3.6]].map(([j, ...v]) => [j, ...v.map((n) => n * U)]),
  });
  const loose = (key, node) => { if (!D[key]) { o.attach(node); D[key] = [node.position.clone(), node.quaternion.clone()]; } return D[key]; };
  const strain = smooth(clamp(u / DONE.strain, 0, 1));
  const kneels = ramp(DONE.strain, DONE.kneels, u);
  const lies = ramp(...DONE.lies, u);
  for (const [k, j] of Object.entries(joints)) j.quaternion.copy(D.from[k]).slerp(JOINTS[k][0], strain).slerp(JOINTS[k][1], kneels).slerp(JOINTS[k][2], lies);
  p.body.scale.setScalar(1);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  // He reads it, and it is no better than it was.
  p.head.rotateX(0.24 * ramp(...DONE.letter, u) * (1 - lies) - 0.3 * ramp(DONE.parts, DONE.parts + 0.2, u) * (1 - lies));
  const sinks = clamp((u - DONE.sinks[0]) / (DONE.sinks[1] - DONE.sinks[0]), 0, 1);
  // On his knees he is no higher than they are; and lying down, no higher than he is broad.
  base.position.set(lerp(D.at.x, F.at.x, strain) + LIES * lies * U, lerp(lerp(D.at.y, F.at.y, strain), 4 * U, kneels), lerp(lerp(D.at.z, F.at.z, strain), 0, kneels));
  base.position.y += under(o, D.balls, 0.01) - 30 * sinks ** 2 * U;
  p.jaw.rotation.x = 0;

  /* The saw goes out of his hand. */
  const saw = loose('saw', p.hand);
  const f = clamp((u - 0.08) / 0.5, 0, 1);
  p.hand.position.copy(saw[0]).lerp(at(_v, ...PUTS.saw), f);
  p.hand.position.y += 9 * U * sin(f * PI) * (1 - f) + (u > 0.58 ? 1.6 * U * abs(sin((u - 0.58) * 13)) * exp(-(u - 0.58) * 9) : 0);
  p.hand.quaternion.copy(saw[1]).slerp(FLATSAW, smooth(f));

  /* The still: down behind him, on its own feet. */
  const still = loose('still', p.still);
  const off = clamp((u - DONE.off) / (DONE.stands - DONE.off), 0, 1);
  p.still.position.copy(still[0]).lerp(at(_v, ...PUTS.still), smooth(off));
  p.still.position.y += 3 * U * sin(off * PI) - 44 * sinks ** 2 * U;
  p.still.quaternion.copy(still[1]).slerp(STILLWAY, smooth(off));
  if (off >= 1) p.still.rotateZ(0.05 * exp(-(u - DONE.stands) * 5) * sin((u - DONE.stands) * 21));
  const left = 1 - ramp(DONE.runs, DONE.grows[1] - 0.5, u);
  p.flasks.forEach((q, i) => { goesHome(q); q.visible = true; q.scale.setScalar(max(0.4, lerp(0.6, 1, clamp(left * 1.6 - i * 0.12, 0, 1)))); });

  /* His hat, and then his mask. */
  const hat = loose('hat', p.hat);
  const h = clamp((u - DONE.hat[0]) / (DONE.hat[1] - DONE.hat[0]), 0, 1);
  if (u < DONE.hat[0]) { p.hat.position.copy(on(m, p.head, _v, ...HAT_AT)).applyMatrix4(root.matrix); placeOf(p.head, o, _m); p.hat.position.setFromMatrixPosition(_o.copy(_m).multiply(_n.makeTranslation(HAT_AT[0] * U, HAT_AT[1] * U, HAT_AT[2] * U))); p.hat.quaternion.setFromRotationMatrix(_o.extractRotation(_m)); D.hat = [p.hat.position.clone(), p.hat.quaternion.clone()]; } else {
    p.hat.position.copy(hat[0]).lerp(at(_v, ...PUTS.hat), smooth(h));
    p.hat.position.y += 14 * U * sin(min(1, h) * PI) - 20 * sinks ** 2 * U;
    p.hat.quaternion.copy(hat[1]).slerp(HATWAY, smooth(h));
  }
  const mask = loose('mask', p.mask);
  const [m0, m1, m2] = DONE.mask;
  const comes = ramp(m0, m1, u);
  const down = ramp(m1 + 0.02, m2, u);
  if (u < m0) { placeOf(p.head, o, _m); p.mask.position.setFromMatrixPosition(_m); p.mask.quaternion.setFromRotationMatrix(_o.extractRotation(_m)); D.mask = [p.mask.position.clone(), p.mask.quaternion.clone()]; } else {
    p.mask.position.copy(mask[0]).add(at(_v, 0, 3.4 * comes, 9 * comes)).lerp(at(_w, ...PUTS.mask), down);
    p.mask.position.y -= 20 * sinks ** 2 * U;
    p.mask.quaternion.copy(mask[1]).slerp(MASKWAY, down);
  }
  const whole = !D.broken;
  if (D.broken === undefined) D.broken = p.shards.visible;
  for (const q of p.whole) q.visible = whole;
  p.shards.visible = !whole;
  p.lids.visible = u > DONE.shuts || (u > 2.5 && u < 2.62);

  /* His hands: one at the hat, both at the mask, and then the letter. */
  p.handR.rotation.set(0, 0, 0);
  p.handL.rotation.set(0, 0, 0);
  const takes = ramp(DONE.hat[0] - 0.26, DONE.hat[0], u) * (1 - ramp(DONE.hat[1] - 0.1, DONE.hat[1] + 0.06, u));
  const inModel = (v) => v.applyMatrix4(_o.copy(root.matrix).invert());
  if (takes > 0) layHand(m, 'L', inModel(_t.copy(p.hat.position).add(at(_a, -9, 1, 2))), _w.set(0.9, 0.2, 0), _z.set(0.1, 1, 0), takes, 2.6 * U, 0.6);
  const both = ramp(m0 - 0.16, m0, u) * (1 - ramp(m2 - 0.06, m2 + 0.12, u));
  if (both > 0) for (const [k, s] of [['L', -1], ['R', 1]]) {
    p.mask.updateMatrix();
    layHand(m, k, inModel(at(_t, s * 5.2, 1.6, 4).applyMatrix4(p.mask.matrix)), _w.set(-s * 0.2, 0.3, 1), _z.set(-s, 0, 0), both, 2.4 * U, 0.6);
  }
  const holds = ramp(DONE.letter[0] - 0.1, DONE.letter[1], u) * (1 - ramp(DONE.lies[0], DONE.lies[0] + 0.3, u));
  const kept = ramp(DONE.letter[0], DONE.letter[1], u);
  if (holds > 0) for (const [k, s] of [['L', -1], ['R', 1]]) layHand(m, k, _t.set(...place(m, s * 4.4 * kept - 2 * (1 - kept), lerp(4, 8.4, kept), lerp(7, 13.4, kept))), _w.set(-s * 0.5, 0.7, 0.4), _z.set(0, 0.2, -1), holds, 3 * U, 0.6);
  // As anybody sleeps: with his hands under his face.
  const under0 = ramp(DONE.lies[0] + 0.3, DONE.lies[1], u);
  if (under0 > 0) for (const [k, s] of [['L', -1], ['R', 1]]) layHand(m, k, on(m, p.head, _t, s < 0 ? -4.6 : -5.8, 2.6, 2.6 + (s > 0 ? 1.4 : 0)), wayOf(m, p.head, _w, 0, 0.9, 0.2), wayOf(m, p.head, _z, 1, 0, 0), under0, 3 * U, 0.5);
  p.fistL.visible = false;
  for (const q of p.openL) q.visible = true;
  p.black.visible = p.vial.visible = false;
  p.leech.forEach((q) => { q.visible = false; });

  /* The letter. */
  p.scraps.visible = u > DONE.letter[0];
  if (p.scraps.visible) {
    if (u < DONE.parts) { p.scraps.quaternion.identity(); _a.set(...place(m, 0, lerp(5, 9.4, kept), lerp(6, 13, kept))); page(m, p.scraps, _a.clone(), PAGEWAY, max(0.2, kept)); D.page = _a.clone(); } else for (let i = 0; i < NINE; i++) {
      // It has been folded too many times. Each of them goes its own way down.
      const [x, y] = cell(i);
      const q = u - DONE.parts - 0.03 * i;
      const fall = clamp(q / (1.1 + 0.09 * ((i * 5) % 9)), 0, 1);
      const r = sin(q * 5 + i) * (1 - fall) * 0.12;
      _t.set(D.page.x + x * U * (1 + 3.4 * fall) + r, 0, D.page.z + (2 + 1.7 * ((i * 4) % 9)) * fall * U + r * 0.5);
      _t.y = lerp(D.page.y + y * U, (0.6 + 0.12 * i) * U, fall ** 1.3) + 0.14 * sin(fall * PI) - 14 * sinks ** 2 * U;
      p.scraps.setMatrixAt(i, _m.compose(_t, _q.copy(PAGEWAY).slerp(_r.setFromEuler(_e.set(-PI / 2, 0, i * 1.7)), ramp(0, 1, fall)).multiply(_n0.setFromEuler(_e.set(0.7 * sin(q * 6 + i) * (1 - fall), 0.7 * cos(q * 5 + i) * (1 - fall), 0))), ONE));
    }
    p.scraps.instanceMatrix.needsUpdate = true;
  }

  /* What comes of it. */
  const [g0, g1] = DONE.grows;
  p.worts.visible = u > g0;
  if (p.worts.visible) {
    const ends = ramp(DONE.sinks[1] - 0.1, DONE.gone + 0.3, u);
    FIELD.forEach(([x, z, size, turn, far, lean], i) => {
      const t = clamp((u - g0 - far * (g1 - g0 - 0.7)) / 0.62, 0, 1);
      // Up, and a little further than it meant to go.
      const up = t <= 0 ? 0 : 1 + 2.3 * (t - 1) ** 3 + 1.3 * (t - 1) ** 2;
      const h0 = max(0.001, up * size * (1 - ends));
      p.worts.setMatrixAt(i, _m.compose(at(_t, x, 0, z), _q.setFromEuler(_e.set(lean + 0.06 * sin(T * 1.7 + x * 0.2), turn, 0.07 * sin(T * 1.4 + z * 0.2))), _s.set(max(0.001, h0 * 0.94), h0, max(0.001, h0 * 0.94))));
    });
    p.worts.instanceMatrix.needsUpdate = true;
  }
  base.visible = sinks < 1;
  for (const q of [p.still, p.hat, p.mask]) q.visible = sinks < 1;
  p.hand.position.y -= 8 * sinks ** 2 * U;

  lights(fire, max(0.24, 1.1 * (0.3 + 0.7 * left)), 0);
  p.jar.rotation.x += (0 - p.jar.rotation.x) * soon(dt, 5);
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0.4 * lies, open: 0 });
  mat.emissive?.setRGB(0, 0, 0);
  runs(m, u, D, left);
}
/** Round, so that you see the door of it. */
const STILLWAY = new Quaternion().setFromEuler(new Euler(0, 2.5, 0));
const _n0 = new Quaternion();
const FLATSAW = new Quaternion().setFromEuler(new Euler(PI / 2, 0.5, PI / 2, 'YXZ'));
const HATWAY = new Quaternion().setFromEuler(new Euler(0.06, 0.6, 0.05));
const MASKWAY = new Quaternion().setFromEuler(new Euler(0.05, -0.5, 0, 'YXZ'));
const PAGEWAY = new Quaternion().setFromEuler(new Euler(-0.5, PI, 0, 'YXZ'));
/** Somewhere before his breast, in the model. */
function place(m, x, y, z) { on(m, m.model.parts.body, _a, x, y, z); return [_a.x, _a.y, _a.z]; }

/** What can be heard of it, and what runs out. */
function runs(m, u, D, left) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  const { R } = D;
  const here = (x, y, z) => m.obj.localToWorld(at(_v, x, y, z));
  if (once('rang', 0.58)) { here(...PUTS.saw); g.fx.dust?.(_v.x, m.y, _v.z, 5, 1.6, 0x8a8478); for (let i = 0; i < 12; i++) g.fx.emit(_v.x, m.y + 0.1, _v.z, (R() - 0.5) * 4, 1 + R() * 3, (R() - 0.5) * 4, 0xffe0a0, 0.08, 0.4, 9); }
  if (once('knelt', DONE.kneels)) for (const x of [-4, 4]) { here(x, 0, 8); g.fx.dust?.(_v.x, m.y, _v.z, 6, 2, 0x8a8478); }
  if (once('stood', DONE.stands)) for (const x of [-6, 6]) { here(PUTS.still[0] + x, 0, PUTS.still[2]); g.fx.dust?.(_v.x, m.y, _v.z, 7, 2.2, 0x8a8478); }
  if (once('hatted', DONE.hat[1])) { here(...PUTS.hat); g.fx.dust?.(_v.x, m.y, _v.z, 4, 1.4, 0x8a8478); }
  // It runs out over the floor, and it is green for as long as there is any.
  if (u > DONE.runs && left > 0.05) for (const { R: r } of monsterEvents(m, 'runs', 34)) { here(PUTS.still[0] + (r() - 0.5) * 30, 2 + r() * 26, PUTS.still[2] + 3); g.fx.emit(_v.x, _v.y, _v.z, (r() - 0.5) * 1.2, 0.2, r() * 2, SICK[(r() * 3) | 0], 0.1 + 0.1 * r(), 1, 8); }
  if (once('pool', DONE.runs + 0.3)) { here(PUTS.still[0], 0, PUTS.still[2] + 6); g.vfx?.ring?.(_v.x, m.y + 0.06, _v.z, { r0: 0.3, r1: 5.4, life: 2.4, color: COURT.gas, thick: 0.2 }); }
  // It smells of rain.
  for (const { R: r } of monsterEvents(m, 'pollen', 16, u > DONE.grows[0] + 0.4 && u < DONE.gone)) { here((r() - 0.5) * 60, 4 + r() * 12, (r() - 0.3) * 36); g.fx.emit(_v.x, _v.y, _v.z, (r() - 0.5) * 0.4, 0.3 + r() * 0.5, (r() - 0.5) * 0.4, [0xffffff, 0xf8e8a0, 0xcdeefc][(r() * 3) | 0], 0.07 + 0.05 * r(), 1.6, -0.1); }
}

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

/** His head is as much bigger than it is carved. */
const BIG = 1.12;
/** Many of one piece, drawn at once. */
function many(root, form, piece, mat, n) {
  const geo = form.geos[piece].glow || form.geos[piece].solid;
  const o = new InstancedMesh(geo, mat, n);
  o.instanceMatrix.setUsage(DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new Sphere(new Vector3(0, 1, 0), 3);
  o.userData.sharedGeo = true;
  o.castShadow = false;
  for (let i = 0; i < n; i++) nothing(o, i);
  o.visible = false;
  root.add(o);
  return o;
}
const LOOK = {
  unit: U, bones: THORNE_BONES, burns: true, kind: THORNE_KIND, held: 'saw', skirts: 'skirts', skirtTop: -1,
  weapon: { grip: -0.1, palm: 0.02, out: 0.5, span: [-0.16, 0.06] }, hem: { stiff: 56, damp: 6.4, wide: 0.16, long: true }, gait: { stride: 0.9, lift: 0.15, swing: 0.4, wide: 0.02 },
  extra(p, hang) {
    p.head.scale.setScalar(BIG);
    p.openL = p.handL.children.filter((o) => o.isMesh);
    p.fistL = hang(p.handL, [0, 0, 0], 'fistL');
    p.lids = hang(p.head, [0, 0, 0], 'lids');
    p.mask = hang(p.head, [0, 0, 0], 'mask');
    p.jaw = hang(p.mask, HINGE, 'bill');
    p.hose = hang(p.mask, [-4.7, 1.4, 3.4], 'hose');
    p.lensL = hang(p.mask, [-LENS[0], LENS[1], LENS[2]], 'lens');
    p.lensR = hang(p.mask, LENS, 'lens');
    p.shards = hang(p.lensR, [0, 0, 0], 'shards');
    p.lensL.rotation.y = -SPLAY;
    p.lensR.rotation.y = SPLAY;
    p.whole = p.lensR.children.filter((o) => o.isMesh);
    p.hat = hang(p.head, HAT_AT, 'hat');
    p.hat.rotation.set(-0.1, 0, 0.05);
    p.still = hang(p.body, STILL_AT, 'still');
    p.flasks = RACK.at.map((a, i) => { const o = hang(p.still, rackAt(i), 'flask'); o.rotation.z = -a; return o; });
    p.jar = hang(p.hip, [-5.6, -0.6, 3], 'jar');
    p.vial = hang(p.handL, HOLD, 'flask');
    p.vial.scale.setScalar(0.6);
    p.vial.quaternion.copy(NECK);
    for (const o of [p.still, ...p.flasks]) o.userData.kept = { p: o.position.clone(), q: o.quaternion.clone() };
    p.fistL.visible = p.vial.visible = p.shards.visible = p.lids.visible = false;
  },
};
export function buildDoctorThorne() {
  const form = doctorThorneForm();
  const model = buildMan(form, LOOK);
  const { root, parts: p, fire, mat } = model;
  fire.toneMapped = false;
  // What goes about by itself is hung from nothing.
  const free = (piece) => { const g = new Object3D(); g.name = piece; for (const [k, a] of [['solid', mat], ['glow', fire]]) if (form.geos[piece][k]) { const o = new p.lensL.children[0].constructor(form.geos[piece][k], a); o.userData.sharedGeo = true; o.castShadow = k === 'solid'; g.add(o); } g.position.set(0, 1, 0); root.add(g); return g; };
  p.leech = Array.from({ length: BEADS + 1 }, (_, i) => free(i ? 'leech' : 'maw'));
  p.black = free('black');
  p.black.visible = false;
  p.scraps = many(root, form, 'scrap', fire, NINE);
  p.worts = many(root, form, 'wort', mat, WORTS);
  p.strikers = [{ node: p.hand, kind: 'venom' }, { node: p.leech[0], kind: 'venom' }];
  model.walk.busy = /wind|blackflask|miasma|bonesaw|leechlance|cruelmedicine|recover|stagger/;
  return model;
}
