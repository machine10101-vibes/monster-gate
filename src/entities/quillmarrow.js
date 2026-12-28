import { DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3 } from 'three';
import { GREAT_BOSSES } from '../data/greatBosses.js';
import { BROOD } from '../data/greatMobs.js';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { lights, turned } from './bossFire.js';
import { gatherRobe, stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { dropHeld, placeOf } from './fighterMoves.js';
import { poseFoot } from './footfall.js';
import { grounded } from './grounded.js';
import { handTo } from './handTo.js';
import { buildMan, drift, poseMan, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { DIPPER, HAT_AT, LINK, QUILL_BONES, QUILL_U, quillForm, SKEP, SKEP_AT, SMOKER } from './quillForm.js';
import { mix } from './tornBlock.js';

/**
 * How Quill Marrow goes about it (his body is src/entities/quillForm.js): gently, as you should with bees. There are ninety of them, and what they do is what he feels.
 * Left alone, half of them are asleep on him; and he asks one on his knuckle how she is, and lifts his hat to you, and has a puff of his own smoker, and
 * holds his breath until they have all sat down. They go where the honey is: he lifts the dipper, and they are a ball about the end of it; he
 * points it, and they go. The smoker he swings about him on its chain; the honey he dips out of the skep over his shoulder. In the end he breathes out. They all go;
 * and then there is nobody in the coat.
 */
const { sin, cos, max, min, abs, exp, floor, hypot, PI } = Math;
const TAU = PI * 2;
const U = QUILL_U;
const { scale: BIG, skills: SK } = GREAT_BOSSES.quillmarrow;
/** So many metres of the floor, in his own units. */
const units = (n) => n / (BIG * U);

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

const CALM = stance({ lean: 0.3, twist: 0.06, crouch: 0.02, rx: -0.28, ry: -0.18, rz: 0.67, re: -1.25, rb: -1.58, ra: 0.03, lx: 0.09, ly: -0.29, lz: 0.44, le: -1.48, z0: 0.06, z1: -0.05, hx: -0.16, hy: -0.08, hz: 0.05 });
const UP = stance({ lean: 0.36, twist: 0.24, turn: 0.06, crouch: 0.06, rx: -0.24, ry: -0.24, rz: 0.72, re: -1.38, rb: -0.93, ra: 0.39, rr: -0.28, lx: 0.51, ly: -0.28, lz: 1.54, le: -1.73, x0: -0.06, z0: 0.22, x1: 0.06, z1: -0.2, hx: -0.24, hy: -0.1 }, CALM);

/* What he does when nobody has asked him to, by how far into it he is, 0 to 1. */
/** She comes down on his knuckle; he has heard her out; she is off. */
export const TELLS = [0.2, 0.34, 0.74, 0.82];
const LISTENS = stance({ lean: 0.24, twist: 0.02, hx: 0.12, hy: -0.4, hz: 0.12, lx: -1.69, ly: -0.35, lz: 0.06, le: -0.98 }, CALM);
/** His hand is at the brim; it is up, and he is down; and it is on again. */
export const HATS = [0.12, 0.26, 0.42, 0.66, 0.82];
const BOWS = stance({ lean: 0.66, twist: 0, tip: 0.06, hx: 0.06, hy: 0, hz: 0, crouch: 0.04 }, CALM);
/** The smoker is at his veil; three puffs; and it is let down again. */
export const PUFFS = [0.14, 0.28, 0.74, 0.88];
const SMOKES = stance({ lean: 0.2, hx: -0.1, hy: -0.16, hz: 0, twist: -0.06 }, CALM);
/** He has breathed in; they have all sat down; he cannot any more. */
export const BREATH = [0.1, 0.24, 0.72, 0.76, 0.92];
const HOLDS = stance({ lean: 0.08, hx: -0.3, hy: 0, hz: 0, crouch: 0, lz: 0.34 }, CALM);
const LETS = stance({ lean: 0.5, hx: 0.3, crouch: 0.05 }, CALM);

/** The dipper is over his shoulder and in at the top of the skep. */
export const DIPS = stance({ lean: 0.2, twist: 0.5, turn: 0.2, crouch: 0.06, z0: 0.2, z1: -0.24, hx: -0.04, hy: -0.5, rx: -0.17, ry: 0.55, rz: 1.08, re: -2.02, rb: -2.72, lx: -0.5, lz: 0.5, le: -0.6, ra: -0.33, rr: -0.59 }, UP);
const LADEN = stance({ lean: -0.12, tip: -0.05, twist: 0.6, turn: 0.26, crouch: 0.06, z0: 0.3, z1: -0.26, hx: 0, hy: -0.4, rx: -1.95, ry: 0.2, rz: 0.19, re: -1.19, rb: -2.23, lx: 0.07, lz: 1.2, le: -1.33, ra: 0.29, rr: -0.57, ly: -0.27 }, UP);

export const QUILL_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.46, crouch: 0.05, hx: -0.4 },
  habits: [
    ({ into: u }) => { const k = ramp(TELLS[0] - 0.08, TELLS[0] + 0.04, u) * (1 - ramp(TELLS[2], TELLS[3], u)); const nods = 0.12 * max(0, sin(u * 44)) * ramp(TELLS[1], TELLS[1] + 0.06, u); return { ...mix(CALM, LISTENS, k), hx: lerp(CALM.hx, LISTENS.hx + nods, k) }; },
    ({ into: u }) => mix(CALM, BOWS, ramp(HATS[1], HATS[2], u) * (1 - ramp(HATS[3], HATS[4], u))),
    ({ into: u }) => mix(CALM, SMOKES, ramp(PUFFS[0], PUFFS[1], u) * (1 - ramp(PUFFS[2], PUFFS[3], u))),
    ({ into: u }) => (u < BREATH[2] ? mix(CALM, HOLDS, ramp(BREATH[0], BREATH[1], u)) : u < BREATH[3] ? mix(HOLDS, LETS, ramp(BREATH[2], BREATH[3], u)) : mix(LETS, CALM, ramp(BREATH[3], BREATH[4], u))),
  ],
  blows: {
    // Round, and round; and he lets it out.
    smokecenser: [
      stance({ lean: 0.1, twist: 0.3, crouch: 0.08, x0: -0.16, x1: 0.14, z0: 0.12, z1: -0.12, hx: -0.02, hy: 0, hz: -0.22, roll: -0.12, rx: 0.31, ry: -0.09, rz: 0.79, re: -1.62, rb: 0.25, lx: -3.02, ly: -0.27, lz: 0.64, le: -0.8, ra: 0.45, rr: -0.61 }, UP),
      stance({ lean: 0.24, twist: -0.3, crouch: 0.16, x0: -0.2, x1: 0.18, z0: 0.16, z1: -0.16, hx: 0, hy: 0, hz: -0.24, roll: -0.14, rx: 0.47, ry: 0.51, rz: 0.48, re: -1.57, rb: 0.35, lx: -2.46, ly: 0.21, lz: 0.77, le: -0.5, ra: 0.65, rr: -0.57 }, UP), { swing: 0.22, late: 0, past: 0.04, hold: 0.5, back: 0.6 },
    ],
    // They come to the honey; and he points it.
    swarmsend: [
      stance({ lean: -0.04, twist: 0.36, turn: 0.12, crouch: 0.02, z0: 0.24, z1: -0.24, hx: -0.34, hy: -0.2, rx: -1.83, ry: -0.21, rz: 0.25, re: -0.8, rb: -1.48, lx: 0.65, lz: 1.08, le: -1.36, ra: 0.08, rr: -0.27, ly: -0.09 }, UP),
      stance({ lean: 0.5, tip: 0.1, twist: -0.3, turn: -0.1, crouch: 0.16, fwd: 0.06, z0: 0.46, z1: -0.34, hx: -0.4, hy: 0.1, rx: -1.77, ry: -0.13, rz: 0.15, re: -0.46, rb: -0.05, lx: 0.68, lz: 1.15, le: -1.9, ra: 0.26, rr: -0.5, ly: -0.29 }, UP), { swing: 0.18, late: 0, past: 0.03, hold: 0.42, back: 0.6 },
    ],
    honeymire: [LADEN, stance({ lean: 0.56, tip: 0.14, twist: -0.36, turn: -0.16, crouch: 0.16, fwd: 0.06, z0: 0.44, z1: -0.32, hx: -0.3, hy: 0.2, rx: -1.68, ry: 0.22, rz: 0.24, re: -1.29, rb: 0.08, lx: 0.94, lz: 1.34, le: -1.94, ra: 0.21, rr: 0, ly: -0.36 }, UP), { swing: 0.18, late: 0, past: 0.04, hold: 0.3, back: 0.7 }],
    // Up, all of them; and down.
    stingrain: [
      stance({ lean: -0.2, tip: -0.06, twist: 0, crouch: 0, x0: -0.08, x1: 0.08, z0: 0.1, z1: -0.1, hx: -0.46, hy: 0, rx: -2.3, ry: -0.01, rz: 0.43, re: -0.49, rb: -1.49, lx: -2.13, ly: 0.05, lz: 0.6, le: -0.63, ra: 0.11, rr: -0.41 }, UP),
      stance({ lean: 0.5, tip: 0.08, twist: 0, crouch: 0.2, x0: -0.14, x1: 0.14, z0: 0.16, z1: -0.16, hx: 0.1, hy: 0, rx: -0.28, ry: -0.11, rz: 0.94, re: -1.31, rb: -0.4, lx: -0.51, ly: 0.1, lz: 0.78, le: -0.67, ra: 0.24, rr: -0.47 }, UP), { swing: 0.16, late: 0, past: 0.05, hold: 0.4, back: 0.7 },
    ],
    // He knocks.
    hivequake: [
      stance({ lean: 0.04, twist: 0.1, crouch: 0, z0: 0.1, z1: -0.12, x0: -0.1, x1: 0.1, hx: 0.06, hy: 0, rx: -1.3, ry: -0.55, rz: -0.1, re: -0.61, rb: -1.6, lx: -1.7, ly: 0, lz: 0, le: -1.2 }, UP),
      stance({ lean: 0.5, twist: 0.04, crouch: 0.24, z0: 0.16, z1: -0.18, x0: -0.16, x1: 0.16, hx: -0.3, hy: 0, rx: -1.02, ry: -0.61, rz: 0.12, re: -1.21, rb: -1.6, lx: -0.8, ly: 0, lz: 0, le: -1.2 }, UP), { swing: 0.13, late: 0, past: 0.04, hold: 0.44, back: 0.7 },
    ],
  },
  stagger: stance({ lean: 0.02, twist: 0.3, roll: 0.1, crouch: 0.1, z0: 0.18, z1: -0.34, hx: -0.4, hy: 0.3, hz: -0.2, lx: 0.2, lz: 1.56, le: -1.84, rx: 0.44, rz: 1.31, re: -1.22, rb: 0.16, ry: -0.38, ra: 0.79, rr: -0.42, ly: -0.8 }, UP),
  beat: { breaths: 1.2, every: 8.2, slouch: 0.04 },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    minds(m, dt, C, does);
    holds(m, dt, C, does);
    wears(m, dt, C);
    dips(m, does);
    chained(m, dt, C, does);
    swarm(m, dt, C, does);
    knocks(m, does);
    lit(m, dt, C, does);
    hangs(m, dt, C);
    sheds(m, C, does);
  },
};

/** Through the windup of his throw: the dipper is in the skep; it is out again; it is up behind him; the honey is off it. */
export const DIP = { reach: 0.24, out: 0.42, up: 0.64, thrown: 0.82 };
export function quillTrack(stand, s, wind, blow) {
  if (blow !== 'honeymire' || s >= 0) return null;
  const k = clamp(1 + s / wind, 0, 1);
  if (k < DIP.out) return mix(stand, DIPS, ramp(0, DIP.reach, k));
  if (k < DIP.thrown - 0.08) return mix(DIPS, LADEN, ramp(DIP.out, DIP.up, k));
  return mix(LADEN, QUILL_KIND.blows.honeymire[1], clamp((k - DIP.thrown + 0.08) / 0.2, 0, 1) ** 1.5);
}

/* ------------------------------------------------------------ what is kept in mind ------------------------------------------------------------ */

const habitOf = (m, n) => (m.fighting?.one === QUILL_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
/** The same for what begins and ends by itself. */
const doing = (m, n) => min(1, habitOf(m, n) * 8);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
export const BEES = 96;
export const LINKS = 40;
export const CELLS = 30;
/** wake: how many of them are up, 0 to 1; wild: how far and how fast they go; post: how far his dipper is a stick to lean on; hat: how far off it is; fling: how far his smoker is; pot: where that is. */
const bodyOf = (m) => (m.quill ||= { wake: 0.5, wild: 0, post: 1, hat: 0, fling: 0, glow: 0.9, short: 0, pot: new Vector3(), hand: new Vector3(), sway: { x: { x: 0, v: 0 }, z: { x: 0, v: 0 } }, bees: BEE.map(() => ({ p: null, q: new Quaternion() })), laid: 0 });

const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _f = new Quaternion();
const _e = new Euler();
const [_v, _w, _t, _s, _d, _a, _b, _c, _x, _y, _z] = Array.from({ length: 11 }, () => new Vector3());
const ONE = new Vector3(1, 1, 1);
const UPRIGHT = new Vector3(0, 1, 0);
const nothing = new Matrix4().makeScale(1e-4, 1e-4, 1e-4);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));
const shares = (o) => { for (const n of o) n.instanceMatrix.needsUpdate = true; };

/** How they are, from what he is about. */
function minds(m, dt, C, { s, blow, k }) {
  const B = bodyOf(m);
  const up = m.man?.up || 0;
  const rage = raging(m) ? 1 : 0;
  const u = B.into = C.into;
  const to = (key, v, rate) => { B[key] += (v - B[key]) * soon(dt, rate); };
  // They sit down when he holds his breath; and all get up at once.
  const hush = doing(m, 3) * ramp(BREATH[0], BREATH[1], u) * (1 - ramp(BREATH[2], BREATH[2] + 0.01, u));
  const bursts = doing(m, 3) * ramp(BREATH[2], BREATH[2] + 0.02, u) * (1 - ramp(BREATH[3], BREATH[4], u));
  const smoked = doing(m, 2) * ramp(PUFFS[1], PUFFS[1] + 0.14, u);
  const wake = clamp(lerp(0.4, 0.72, up) + 0.28 * rage + 0.1 * C.pace, 0, 1);
  to('wake', max(bursts, wake * (1 - hush) * (1 - 0.6 * smoked)), bursts > 0.5 ? 20 : hush > 0.3 ? 5 : 3);
  to('wild', max(0.4 * up + 0.6 * rage, bursts, clamp(C.hk || 0, 0, 1)) * (1 - hush), 5);
  B.hush = hush;
  to('post', s == null && /^(idle|wander)$/.test(m.state || 'idle') ? 1 : 0, 7);
  to('hat', doing(m, 1) * ramp(HATS[0] + 0.05, HATS[2], u) * (1 - ramp(HATS[3], HATS[4], u)), 16);
  to('short', doing(m, 2) * ramp(PUFFS[0], PUFFS[1], u) * (1 - ramp(PUFFS[2], PUFFS[3], u)), 12);
  B.knock = s != null && blow === 'hivequake' ? (s < 0 ? ramp(0, 0.4, k) : 1 - ramp(0.6, 1.1, s)) : 0;
}

/* ------------------------------------------------------------ his dipper, and his other hand ------------------------------------------------------------ */

/** How high he lifts it to knock with, in units. */
const LIFTS = 13;
function holds(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const post = max(smooth(B.post), smooth(B.knock));
  if (post > 0.002) {
    const high = s != null && blow === 'hivequake' ? (s < 0 ? LIFTS * U * ramp(0.1, 0.7, k) * (1 - clamp((k - 0.88) / 0.12, 0, 1) ** 2) : 0) : 0;
    grounded(m, post, 0.1 * B.post * smooth(clamp(C.pace * 1.6, 0, 1)) + high, lerp(0.3, 0, B.knock));
  }
  // The other one on it above that.
  if (B.knock > 0.002) handTo(m, 'L', on(m, p.hand, _t, 0, 8.4, 0), smooth(B.knock), 0.7, 0.4 * U);
  const u = C.into;
  // To his hat, and up with it.
  const lifts = doing(m, 1) * ramp(0, HATS[0], u) * (1 - ramp(HATS[4], HATS[4] + 0.1, u));
  if (lifts > 0.002) { hatAt(m, _m); handTo(m, 'L', at(_t, -8.4, 0.2, 4.4).applyMatrix4(_m), lifts, 0.9, 0.4 * U); }
  // His smoker to his face.
  if (B.short > 0.002) handTo(m, 'L', on(m, p.head, _t, -3.4, 2.2, 13), smooth(B.short), 0.5, 0.4 * U);
}

/* ------------------------------------------------------------ his hat, and the skep ------------------------------------------------------------ */

/** Where his hat is: on his head, or held off it and before him. */
function hatAt(m, out) {
  const { parts: p, root } = m.model;
  const k = smooth(clamp(bodyOf(m).hat, 0, 1));
  placeOf(p.head, root, out);
  _q.setFromEuler(_e.set(-0.5 * k, 0, 0.34 * k));
  return out.multiply(_o.compose(at(_v, HAT_AT[0] - 9 * k, HAT_AT[1] + 9 * sin(k * PI * 0.62), HAT_AT[2] + 5 * k), _q, ONE));
}
function wears(m, dt, C) {
  const { parts: p, root } = m.model;
  const t = clock(m);
  hatAt(m, _m).decompose(p.hat.position, p.hat.quaternion, _s);
  // It is a big hat, and he is never quite still.
  p.hat.rotateX(0.02 * sin(t * 1.7) + 0.05 * C.pace * sin(C.a * 2 + 0.6));
  p.hat.rotateZ(0.02 * sin(t * 1.1) + 0.04 * C.pace * sin(C.a + 0.4));
  p.veil.scale.set(1, 1, 1);
  const [fb, lr] = drift(m, C, t, 0.6);
  swing(m, 'veil', p.veil, dt, { x: clamp(fb * 0.5, -0.14, 0.16) + 0.02 * sin(t * 1.9), z: clamp(lr * 0.5, -0.12, 0.12), stiff: 60, damp: 5 });
  placeOf(p.body, root, _m).multiply(_o.makeTranslation(SKEP_AT[0] * U, SKEP_AT[1] * U, SKEP_AT[2] * U)).decompose(p.skep.position, p.skep.quaternion, _s);
  // It is heavy, and comes along after him.
  const S = (B0(m).x ||= { x: 0, v: 0 });
  const Z = (B0(m).z ||= { x: 0, v: 0 });
  p.skep.rotateX(spring(S, clamp(-0.05 * fb + 0.04 * C.pace * sin(C.a * 2), -0.1, 0.1), 60, 5, dt));
  p.skep.rotateZ(spring(Z, clamp(0.3 * lr + 0.04 * C.pace * sin(C.a), -0.1, 0.1), 50, 5, dt));
}
const B0 = (m) => (bodyOf(m).load ||= {});

/* ------------------------------------------------------------ the honey ------------------------------------------------------------ */

/** Where along the dipper its head is. */
const HEADED = (DIPPER.neck + DIPPER.top) / 2;
function dips(m, { s, blow, k }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const throws = s != null && blow === 'honeymire' && s < 0 && k > DIP.reach;
  p.glob.visible = throws;
  if (!throws) { p.glob.scale.setScalar(0.001); return; }
  const T = clock(m);
  on(m, p.hand, _a, 0, HEADED, 0);
  if (k < DIP.thrown) {
    p.glob.position.copy(_a);
    B.off = [_a.x, _a.y, _a.z];
    placeOf(p.hand, root, _m).decompose(_v, p.glob.quaternion, _s);
    p.glob.rotateX(PI / 2);
    const n = 0.4 + 1.3 * ramp(DIP.reach, DIP.out, k);
    p.glob.scale.set(n, n, n * (1 + 0.24 * ramp(DIP.up, DIP.thrown, k)));
    return;
  }
  const u = min(1, (k - DIP.thrown) / (0.98 - DIP.thrown));
  const [x, y, z] = B.off || [0, 40 * U, 10 * U];
  const far = m.throwTo ?? 3.9;
  const [vy, vz] = [4.6 * U - y + 16 * U * PI * cos(u * PI), far - z];
  p.glob.position.set(lerp(x, 0, u), lerp(y, 4.6 * U, u) + 16 * U * sin(u * PI) - root.position.y, lerp(z, far, u));
  p.glob.quaternion.setFromEuler(_e.set(-Math.atan2(vy, vz), Math.atan2(-x, vz), 0, 'YXZ'));
  p.glob.scale.set(1.6 + 0.14 * sin(T * 40), 1.6 - 0.14 * sin(T * 40), 2.1);
}

/* ------------------------------------------------------------ his smoker ------------------------------------------------------------ */

/** How long its chain is when it is let hang; and how far out it goes round. */
const HUNG = 9.6;
export const WHIRL = units(6.9);
/** How far round it is, `s` seconds from the blow: before him as it lands. */
export const roundAt = (s) => (s < 0 ? 13 * s + 4 * s * s : 13 * (s - (s * s) / 1.8));
/** How far out. */
export const outAt = (s, wind) => { const k = clamp(1 + s / wind, 0, 1); return s < 0 ? lerp(6, 26, ramp(0.16, 0.8, k)) + (WHIRL - 26) * clamp((k - 0.8) / 0.2, 0, 1) ** 1.5 : lerp(WHIRL, 7, ramp(0.36, 0.86, s)); };
function chained(m, dt, C, { s, wind, blow, k }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  on(m, p.handL, B.hand, 0, -1.6, 0);
  // Down from his hand, whichever way that is turned; and it swings.
  const [fb, lr] = drift(m, C, t);
  const x = spring(B.sway.x, clamp(fb * 1.1 + 0.05 * sin(t * 1.4) + 0.5 * clamp(C.hk || 0, 0, 1), -0.9, 0.9), 34, 2.6, dt);
  const z = spring(B.sway.z, clamp(lr * 1.3 + 0.05 * sin(t * 1.05 + 1), -0.8, 0.8), 30, 2.4, dt);
  const near = smooth(clamp(B.short, 0, 1));
  const long = lerp(HUNG, 1.2, near) * U;
  _d.set(sin(z), -1, -sin(x)).normalize();
  _a.copy(B.hand).addScaledVector(_d, long);
  const whirls = s != null && blow === 'smokecenser' ? (s < 0 ? ramp(0.05, 0.3, k) : 1 - ramp(0.6, 1, s)) : 0;
  if (whirls > 0) {
    const a = roundAt(s);
    const r = outAt(s, wind) * U;
    const low = s < 0 ? lerp(-3, -14, ramp(0.1, 0.8, k)) * U : 0;
    _b.set(B.hand.x * (1 - whirls * 0.8) + sin(a) * r, B.hand.y + low, cos(a) * r);
    // Out, it comes down to where the hunters are.
    const floors = 13 * U - root.position.y;
    _b.y = lerp(_b.y, floors, s < 0 ? clamp((k - 0.76) / 0.24, 0, 1) ** 1.4 : 1 - ramp(0.4, 0.8, s));
    _a.lerp(_b, whirls);
  }
  // It never lies on the floor.
  _a.y = max(_a.y, (-SMOKER.low + 0.4) * U * (1 - near) - root.position.y);
  B.pot.copy(_a);
  /* The tin hangs from the end of it, its spout before it. */
  _d.subVectors(B.hand, _a);
  const far = _d.length();
  _y.copy(far > 1e-4 ? _d.divideScalar(far) : UPRIGHT);
  if (near > 0) _y.lerp(UPRIGHT, near).normalize();
  _z.set(whirls > 0.5 ? cos(roundAt(s)) : 0, 0, whirls > 0.5 ? -sin(roundAt(s)) : 1);
  // (To his face, it is his face that it looks at.)
  if (near > 0.02) { on(m, p.head, _t, 0, 3, 4); _z.lerp(_t.sub(_a).setY(0).normalize(), near); }
  _z.addScaledVector(_y, -_z.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  p.smoker.position.copy(_a);
  p.smoker.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  const squeezes = doing(m, 2) * max(0, sin((C.into - PUFFS[1]) * 40)) * (C.into > PUFFS[1] && C.into < PUFFS[2] ? 1 : 0);
  B.squeeze = squeezes;
  p.smoker.scale.set(1, 1, 1 - 0.12 * squeezes);
  laysChain(m, B.hand, _a, min(1.4 * U, far * 0.04));
}
/** The chain, link by link, from `a` to `b`, sagging by `sag`. */
function laysChain(m, a, b, sag) {
  const { links } = m.model;
  const far = a.distanceTo(b);
  const n = clamp(Math.round(far / (LINK * U)), 1, LINKS);
  _d.subVectors(b, a).normalize();
  _q.setFromUnitVectors(_w.set(0, -1, 0), _d);
  for (let i = 0; i < LINKS; i++) {
    if (i >= n) { for (const o of links) o.setMatrixAt(i, nothing); continue; }
    const u = (i + 0.5) / n;
    _v.lerpVectors(a, b, u);
    _v.y -= sag * 4 * u * (1 - u);
    _r.copy(_q).multiply(_f.setFromAxisAngle(UPRIGHT, (i % 2) * PI / 2));
    _o.compose(_v, _r, _s.set(1, far / n / (LINK * U), 1));
    for (const o of links) o.setMatrixAt(i, _o);
  }
  shares(links);
}

/* ------------------------------------------------------------ the bees ------------------------------------------------------------ */

/** Dice of their own, alike for everyone. */
const roll = (i, n) => { const v = sin(i * 127.1 + n * 311.7) * 43758.5453; return v - floor(v); };
/** Where each of them sits when she sits: on what, where on that, and which way is up there. */
const seatOf = (i) => {
  const [a, b, c] = [roll(i, 1) * TAU, roll(i, 2), roll(i, 3)];
  const n = i % 8;
  if (n < 3) { const y = 1.6 + 13 * b; const r = (y > 9 ? 7.7 - 0.13 * (y - 9) ** 1.5 : 7.9) + 0.8; const w = PI + (a - PI) * 0.72; return { on: 'skep', at: [sin(w) * r, y, cos(w) * r], up: [sin(w), 0.2, cos(w)] }; }
  if (n < 5) { const r = 5.6 + 4.4 * b; return { on: 'hat', at: [sin(a) * r, 1.1 - 0.035 * max(0, r - 4) ** 1.9 + 0.5 * sin(a * 2 + 0.8) * clamp((r - 5) / 5, 0, 1), cos(a) * r], up: [0.12 * sin(a), 1, 0.12 * cos(a)] }; }
  if (n < 6) return { on: 'body', at: [(b - 0.5) * 6.4, 1.6 + 9 * c, 5.9 - 0.1 * ((b - 0.5) * 6.4) ** 2], up: [(b - 0.5) * 1.2, 0, 1] };
  if (n < 7) { const y = DIPPER.neck + 1 + 9.6 * b; return { on: 'hand', at: [sin(a) * 4.4, y, cos(a) * 4.4], up: [sin(a), 0, cos(a)] }; }
  const s = i % 16 > 7 ? 1 : -1;
  return { on: s > 0 ? 'armR' : 'armL', at: [s * (2.5 + 0.3 * c), 0.6 - 6 * b, (c - 0.5) * 3], up: [s, 0.1, (c - 0.5) * 0.8] };
};
/** Each of them: where she sits; how far out and how fast she goes round, and how high; how she is to be woken. */
const BEE = Array.from({ length: BEES }, (_, i) => ({ seat: seatOf(i), r: 11 + 12 * roll(i, 4), w: (1 + 1.3 * roll(i, 5)) * (roll(i, 6) < 0.3 ? -1 : 1), a: roll(i, 7) * TAU, y: 40 + 22 * roll(i, 8), lean: roll(i, 9) - 0.5, slow: 0.16 + 0.2 * roll(i, 10), size: 0.72 + 0.4 * roll(i, 11), late: roll(i, 12), wide: roll(i, 13) * 2 - 1, spin: roll(i, 14) * TAU }));
const SEATED = ['skep', 'hat', 'body', 'hand', 'armR', 'armL'];
const PLACES = Object.fromEntries(SEATED.map((k) => [k, new Matrix4()]));

/** On her way round him. */
function abroad(b, T, wild, out) {
  const w = b.a + b.w * T * (1 + 0.7 * wild);
  const r = b.r * (1 + 0.28 * wild) * (1 + 0.2 * sin(T * 1.9 + b.a * 3));
  // (Not before his face: he is talking.)
  const front = max(0, cos(w)) * (1 - min(1, abs(sin(w)) * 1.2));
  return at(out, sin(w) * r, b.y + r * b.lean * 0.7 * sin(w + b.a) + 1.8 * sin(T * 3.4 + b.spin) + 12 * front, cos(w) * r - 9);
}
/** Where they come down for the Rain of Stings, and how wide. */
const RAIN = { n: SK.stingrain.n, out: SK.stingrain.out / BIG, r: SK.stingrain.r / BIG };
const FAR = SK.swarmsend.l / BIG;
const WIDE = (SK.swarmsend.w / BIG / 2) * 0.86;
/** How far down the hall the first of them are, `s` seconds from the blow, 0 to 1. */
export const goneBy = (s) => clamp((s + 0.16) / 0.32, 0, 1) ** 1.2;
function swarm(m, dt, C, { s, wind, blow, k }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const floors = -root.position.y;
  for (const q of SEATED) placeOf(p[q], root, PLACES[q]);
  const ball = on(m, p.hand, new Vector3(), 0, HEADED, 0);
  const u = C.into;
  const tells = doing(m, 0) * ramp(TELLS[0], TELLS[1], u) * (1 - ramp(TELLS[2], TELLS[3], u));
  const off = s == null ? 0 : s < 0 ? 0 : ramp(0.42, 0.8, s);
  for (let i = 0; i < BEES; i++) {
    const b = BEE[i];
    const L = B.bees[i];
    const awake = ramp(-0.16, 0.16, 2 * B.wake - 1 + sin(T * b.slow + b.a) * 0.9 * (1 - abs(2 * B.wake - 1)) + (b.late - 0.5) * 0.3);
    abroad(b, T, B.wild, _a);
    let quick = 5 + 4 * B.wild;
    let sits = awake < 0.02;
    // Sitting, they walk about a little.
    const { seat } = b;
    const walk = 0.5 * sin(T * 0.5 * b.slow * 6 + b.spin) * (1 - (B.hush || 0));
    at(_b, seat.at[0] + walk * seat.up[2], seat.at[1] + walk * 0.4, seat.at[2] - walk * seat.up[0]).applyMatrix4(PLACES[seat.on]);
    _b.lerp(_a, awake);
    if (sits) quick = 14;
    if (i === 3 && tells > 0) { on(m, p.handL, _c, -1.2, 2.2, 0); _b.lerp(_c, tells); sits = tells > 0.98; quick = sits ? 40 : 9; }
    if (s != null && blow === 'swarmsend') {
      const comes = s < 0 ? ramp(0.04 + 0.4 * b.late, 0.34 + 0.44 * b.late, k) : 1;
      const a = b.a + T * (7 + 5 * b.late);
      const r = (3.4 + 3.4 * abs(b.wide)) * U;
      _c.set(sin(a) * r, r * b.wide * 0.9 * cos(a * 0.7), cos(a) * r).add(ball);
      quick = lerp(quick, 16, comes);
      if (s > -0.17) {
        // The first of them are there as it lands; and the rest are not long after.
        const f = goneBy(s - 0.14 * b.late);
        const end = FAR * (1 - 0.3 * b.late * b.late);
        const across = b.wide * WIDE * (0.35 + 0.65 * f) + 0.1 * sin(T * 17 + b.a);
        _t.set(across, lerp(ball.y, floors + (0.18 + 0.4 * abs(sin(b.spin))) + 0.1 * sin(T * 21 + b.spin), min(1, f * 2)), lerp(ball.z, end, f));
        _c.lerp(_t, min(1, f * 6));
        quick = 60;
      }
      _b.lerp(_c, comes * (1 - off));
      sits = false;
    }
    if (s != null && blow === 'stingrain') {
      const goes = s < 0 ? ramp(0.02 + 0.2 * b.late, 0.3 + 0.3 * b.late, k) : 1;
      // Up in a pillar over him; and over, and down.
      const a = b.a + T * 6;
      at(_c, sin(a) * 5, lerp(46, 92, s < 0 ? ramp(0.2, 0.9, k) : 1) + 9 * b.wide, cos(a) * 5);
      quick = lerp(quick, 14, goes);
      const falls = clamp((s + 0.2 - 0.07 * b.late) / 0.22, 0, 1);
      if (falls > 0) {
        const w = ((i % RAIN.n) * TAU) / RAIN.n;
        const r = RAIN.r * 0.86 * Math.sqrt(roll(i, 15));
        const q = b.spin + (s > 0 ? s * 5 : 0);
        _t.set(sin(w) * RAIN.out + sin(q) * r, 0, cos(w) * RAIN.out + cos(q) * r);
        const over = min(1, falls * 1.8);
        _c.x = lerp(_c.x, _t.x, smooth(over));
        _c.z = lerp(_c.z, _t.z, smooth(over));
        _c.y = lerp(_c.y, floors + 0.12 + (s > 0.1 ? 0.24 * abs(sin(T * 5 + b.spin)) : 0), falls ** 2);
        quick = 70;
      }
      _b.lerp(_c, goes * (1 - off));
      sits = false;
    }
    if (s != null && blow === 'hivequake' && s >= 0 && s < 0.5) quick = 9;
    flies(m, i, _b, quick, L, dt, T, sits, seat);
  }
  shares(m.model.bees);
}
/** One of them on her way to `to`; or sitting there. */
function flies(m, i, to, quick, L, dt, T, sits, seat) {
  const b = BEE[i];
  if (!L.p) L.p = to.clone();
  _c.copy(L.p);
  L.p.lerp(to, soon(dt, quick));
  const lands = sits && L.p.distanceToSquared(to) < (1.6 * U) ** 2;
  if (lands) {
    if (i === 3 && doing(m, 0)) _y.set(0, 1, 0); else _y.set(...seat.up).transformDirection(PLACES[seat.on]);
    _z.set(sin(b.spin + 0.3 * sin(T * b.slow)), cos(b.spin * 1.7), cos(b.spin));
    _z.addScaledVector(_y, -_z.dot(_y)).normalize();
    _x.crossVectors(_y, _z);
    _r.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  } else {
    _c.subVectors(L.p, _c);
    if (dt > 0 && _c.length() / dt > 0.06) _r.setFromEuler(_e.set(clamp(-Math.atan2(_c.y, hypot(_c.x, _c.z)), -1.2, 1.2) * 0.8, Math.atan2(_c.x, _c.z), 0, 'YXZ')); else _r.copy(L.q);
  }
  L.q.slerp(_r, soon(dt, 14));
  // (Her wings go so fast that all there is to be seen is that they do.)
  const beat = lands ? 0.5 : 0.8 + 0.4 * sin(T * 60 + i * 2.1);
  _o.compose(L.p, L.q, _s.set(b.size * (lands ? 0.8 : 1), b.size * beat, b.size));
  for (const o of m.model.bees) o.setMatrixAt(i, _o);
}

/* ------------------------------------------------------------ what comes up out of the floor ------------------------------------------------------------ */

const [NEAR, OVER] = [units(SK.hivequake.r0), units(SK.hivequake.r)];
/** Three rings of cells: how far out each is and which way, how high, and how soon it is up after he has knocked. */
const COMB = Array.from({ length: CELLS }, (_, i) => {
  const [n, first, ring] = i < 7 ? [7, 0, 0] : i < 17 ? [10, 7, 1] : [13, 17, 2];
  const r = lerp(NEAR + 8.6, OVER - 9, ring / 2) + 3 * (roll(i, 21) - 0.5);
  return { a: ((i - first) / n) * TAU + ring * 0.4 + 0.16 * (roll(i, 22) - 0.5), r, high: 0.7 + 0.6 * roll(i, 23), turn: roll(i, 24) * TAU, size: 0.9 + 0.34 * roll(i, 25), at: 0.3 * ((r - NEAR) / (OVER - NEAR)) };
});
/** How far out of the floor one of them is that comes `late` after the knock. */
export const risen = (s, late) => { const u = s - late; return u < 0 ? 0 : clamp(u / 0.09, 0, 1) * (1 + 0.24 * exp(-u * 9) * sin(u * 34)) * (1 - ramp(0.46, 0.8, u)); };
function knocks(m, { s, blow }) {
  const { cells, root } = m.model;
  const up = s != null && blow === 'hivequake' && s >= -0.02;
  for (const o of cells) o.visible = up;
  if (!up) return;
  COMB.forEach((c, i) => {
    const k = risen(s, c.at);
    if (k < 0.02) { for (const o of cells) o.setMatrixAt(i, nothing); return; }
    _q.setFromEuler(_e.set(0.06 * sin(c.turn), c.turn, 0.06 * cos(c.turn), 'YXZ'));
    at(_v, sin(c.a) * c.r, 0, cos(c.a) * c.r).setY(-root.position.y);
    _o.compose(_v, _q, _s.set(c.size, max(0.02, c.high * k), c.size));
    for (const o of cells) o.setMatrixAt(i, _o);
  });
  shares(cells);
}

/* ------------------------------------------------------------ what is alight, and what hangs ------------------------------------------------------------ */

function lit(m, dt, C, { s, k }) {
  const B = bodyOf(m);
  const T = clock(m);
  const coil = s != null && s < 0 ? k : 0;
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s);
  B.glow += (0.76 + 0.14 * (m.man?.up || 0) + 0.14 * (raging(m) ? 1 : 0) + 0.2 * coil + 0.3 * lands - 0.2 * (B.hush || 0) - B.glow) * soon(dt, 8);
  // It breathes, whether he does or not.
  lights(m.model.fire, B.glow + 0.06 * sin(T * 1.5), clamp(0.3 * lands, 0, 1));
  lights(m.model.beeFire, 0.94);
}
function hangs(m, dt, C) {
  for (const d of m.model.fighter.drapes) stirDrape(d, dt, { limbs: m.model.walk.legs, fwd: -0.1 * C.pace * C.run, open: 0.04 * C.run + 0.6 * gatherRobe(d, placeOf(d.mesh.parent, m.obj, _n)) });
}

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const DRIPS = [BROOD.honey, BROOD.amber, BROOD.amberHi];
const SMOKE = [0x8a8274, 0xa69e90, 0x6a645a];
function sheds(m, C, { s, wind, blow }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const once = (key, when) => { const now = when && B[key] !== true; B[key] = when; return now; };
  p.body.localToWorld(at(_v, 0, 6, 7));
  g.vfx?.glowNow?.(_v.x, _v.y, _v.z, 0xffb040, 3, 0.3 * B.glow);
  for (const { R } of monsterEvents(m, 'drips', 3)) { const o = R() < 0.5 ? p.hand : p.skep; o.localToWorld(o === p.hand ? at(_v, (R() - 0.5) * 5, 9, 2) : at(_v, 0.7, -4.6, -8.8)); g.fx.emit(_v.x, _v.y, _v.z, 0, -0.4, 0, DRIPS[floor(R() * 3)], 0.08, 0.9, 6); }
  // His smoker smokes; and the faster it goes round, the more.
  const whirls = s != null && blow === 'smokecenser' && s > -wind * 0.6 && s < 0.7;
  p.smoker.localToWorld(at(_w, ...SMOKER.spout));
  for (const { R } of monsterEvents(m, 'smokes', whirls ? 46 : 5 + 14 * (B.squeeze || 0))) g.vfx?.puff?.(_w.x, _w.y, _w.z, (R() - 0.5) * 0.7, 0.4 + R() * 0.4, (R() - 0.5) * 0.7, SMOKE[floor(R() * 3)], (whirls ? 0.5 : 0.2) + R() * 0.24, 1 + R() * 0.7);
  if (once('lands', s != null && blow === 'honeymire' && s >= 0 && s < 0.3)) { m.obj.localToWorld(_v.set(0, 0.2, m.throwTo ?? 3.9)); g.fx.burst?.(_v.x, _v.y, _v.z, DRIPS, 40, 6, 0.16, 0.9); }
  if (once('scoops', s != null && blow === 'honeymire' && s < 0 && 1 + s / wind > DIP.out)) { p.skep.localToWorld(at(_v, 0, SKEP.top + 1, 0)); g.fx.burst?.(_v.x, _v.y, _v.z, DRIPS, 14, 3, 0.12, 0.7); }
  if (once('knocked', s != null && blow === 'hivequake' && s >= 0 && s < 0.3)) { p.hand.localToWorld(at(_v, 0, DIPPER.low, 0)); g.fx.dust?.(_v.x, m.y, _v.z, 14, 3, 0x9a7a40); }
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/**
 * By seconds since: he straightens; he breathes out, and they come; the last of them is out. The coat goes down; it is down. His hat has not
 * noticed; it comes down on top. The skep is over; the light in it is out. One has come back, and sits on his hat. And it is gone.
 */
export const DONE = { stands: 0.4, breathes: 0.5, empty: 2, sinks: 0.95, down: 1.75, drops: 1.7, hatted: 2.5, tips: 0.6, thuds: 1.15, dims: 2.9, back: 3.1, sits: 3.9, gone: 5.2 };
const JOINTS = {
  base: [turned(-0.08), turned(0.04)], body: [turned(-0.12), turned(0.16, 0.2, 0.05)], head: [turned(-0.5), turned(0.5, 0.2)],
  armL: [turned(-0.5, 0, -0.9), turned(-0.3, 0.3, -1.45)], armR: [turned(-0.4, 0, 0.9), turned(-0.5, -0.3, 1.4)], elbowL: [turned(-0.6), turned(-0.5)], elbowR: [turned(-0.6), turned(-0.9)],
};
/** How flat what is left of him is: his coat, and his sleeves and trousers. */
const FLAT = { coat: [1.14, 0.3, 1.1], sleeve: 0.4 };
/** Where his hips end; and his hat, on top of that. */
const HEAP = [0, 6.2, -1];
const HATTED = [1.4, 13.6, 2];
/** The skep: over on its back behind him. */
const TIPPED = { at: [3, 10.2, -21], turn: turned(-1.5, 0.3, 0.12) };

const meshesOf = (o) => o.children.filter((n) => n.isMesh);
export function empties(m, dt, u, side = 1) {
  const { root, parts: p, walk: W, fighter: F, fire, mat, beeFire } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const { base } = F;
  m.lasts = DONE.gone + 0.8;
  const joints = { base, body: p.body, head: p.head, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  if (!m.ending) root.updateMatrixWorld(true);
  const D = (m.ending ||= {
    from: Object.fromEntries(Object.entries(joints).map(([q, j]) => [q, j.quaternion.clone()])), at: base.position.clone(), legs: W.legs.flatMap((L) => [L.hip, L.knee, L.foot].map((g) => g.quaternion.clone())),
    hat: p.hat.position.clone(), hatQ: p.hat.quaternion.clone(), skep: p.skep.position.clone(), skepQ: p.skep.quaternion.clone(), pot: B.pot.clone(), potQ: p.smoker.quaternion.clone(), neck: p.head.position.clone(), coat: meshesOf(p.body), arms: ['armL', 'armR'].map((q) => [q, p[q].position.clone()]), R: monsterDice(m, 'empties', 0),
    limbs: ['armL', 'armR', 'elbowL', 'elbowR'].flatMap((q) => meshesOf(p[q])), legsM: W.legs.flatMap((L) => [...meshesOf(L.hip), ...meshesOf(L.knee)]), side,
  });
  const rises = ramp(0, DONE.stands, u) * (1 - 0.6 * ramp(DONE.breathes, DONE.sinks, u));
  // Slowly, and then all at once, like anything that is let out of a hand.
  const falls = clamp((u - DONE.sinks) / (DONE.down - DONE.sinks), 0, 1) ** 1.9;
  for (const [q, j] of Object.entries(joints)) j.quaternion.copy(D.from[q]).slerp(JOINTS[q][0], q === 'head' ? rises : ramp(0, DONE.stands, u)).slerp(JOINTS[q][1], falls);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  // (The coat by itself: whatever hangs on a joint that is squashed is bent out of shape.)
  for (const n of D.coat) n.scale.set(lerp(1, FLAT.coat[0], falls), lerp(1, FLAT.coat[1], falls), lerp(1, FLAT.coat[2], falls));
  for (const [q, v] of D.arms) p[q].position.copy(v).setY(v.y * lerp(1, FLAT.coat[1], falls));
  // There is nobody in his face either.
  p.head.scale.setScalar(lerp(1, 0.2, ramp(DONE.sinks, DONE.down - 0.1, u)));
  p.head.position.copy(D.neck).multiplyScalar(lerp(1, 0.2, falls));
  base.position.copy(D.at).lerp(F.at, ramp(0, DONE.stands, u)).lerp(at(_v, ...HEAP), falls);
  for (const n of D.limbs) n.scale.set(lerp(1, FLAT.sleeve, falls), 1, lerp(1, FLAT.sleeve, falls));
  for (const n of D.legsM) n.scale.set(lerp(1, FLAT.sleeve, falls), 1, lerp(1, FLAT.sleeve, falls));
  // His boots stay where they were.
  W.legs.forEach((L, i) => {
    const w = ramp(0.05, 0.4, u);
    poseFoot(m.model, i, 0, 0, 0, 0);
    [L.hip, L.knee, L.foot].forEach((g, n) => { const q = g.quaternion.clone(); g.quaternion.copy(D.legs[i * 3 + n]).slerp(q, w); });
  });
  /* His sleeves lie down beside him. */
  if (falls > 0.02) for (const [q, s] of [['L', -1], ['R', 1]]) handTo(m, q, at(_t, s * 21, 1.6, q === 'L' ? 5 : 9), falls, 0.2, 0);
  for (const d of F.drapes) stirDrape(d, dt, { limbs: null, fwd: 0, open: 0.5 * falls });
  p.skirts.scale.set(lerp(1, 1.24, falls), lerp(1, 0.24, falls), lerp(1, 1.24, falls));

  /* What he had in his hands. */
  dropHeld(m, p.hand, dt, u, { from: 0.86, to: [0.9, 0.2], turn: 0.5, over: PI / 2, long: 0.5 });
  const drop = clamp((u - 0.7) / 0.42, 0, 1);
  _a.copy(D.pot).lerp(at(_b, -17, 3.2, 15), drop);
  _a.y = lerp(D.pot.y, 3.2 * U, drop * drop) + (u > 1.12 && u < 1.36 ? 1.4 * U * sin(((u - 1.12) / 0.24) * PI) : 0);
  if (drop <= 0) { on(m, p.handL, _a, 0, -1.6, 0); _a.y -= HUNG * U; D.pot.copy(_a); }
  p.smoker.scale.set(1, 1, 1);
  p.smoker.quaternion.copy(D.potQ).slerp(turned(0.1, 0.9, PI / 2 - 0.1), smooth(drop));
  // (By its ring; and that is out at the side of it when it lies.)
  p.smoker.position.copy(_a);
  chainDrops(m, _a, drop);

  /* The skep, that nobody has on his back. */
  const tips = clamp((u - DONE.tips) / (DONE.thuds - DONE.tips), 0, 1);
  const rocks = u > DONE.thuds ? 0.16 * exp(-(u - DONE.thuds) * 3.4) * sin((u - DONE.thuds) * 9) : 0;
  if (tips > 0) {
    p.skep.position.copy(D.skep).lerp(at(_v, ...TIPPED.at), smooth(tips));
    p.skep.position.y = lerp(D.skep.y, TIPPED.at[1] * U, tips * tips);
    p.skep.quaternion.copy(D.skepQ).slerp(TIPPED.turn, smooth(tips));
    p.skep.rotateY(rocks);
  } else { placeOf(p.body, root, _m).multiply(_o.makeTranslation(SKEP_AT[0] * U, SKEP_AT[1] * U, SKEP_AT[2] * U)).decompose(p.skep.position, p.skep.quaternion, _s); D.skep.copy(p.skep.position); D.skepQ.copy(p.skep.quaternion); }

  /* His hat stays up a moment, for manners; and comes down like a leaf. */
  const comes = clamp((u - DONE.drops) / (DONE.hatted - DONE.drops), 0, 1);
  if (u < DONE.sinks) { B.hat = 0; hatAt(m, _m).decompose(p.hat.position, p.hat.quaternion, _s); D.hat.copy(p.hat.position); D.hatQ.copy(p.hat.quaternion); } else {
    const sways = sin(comes * PI * 3) * (1 - comes);
    p.hat.position.copy(D.hat).lerp(at(_v, ...HATTED), comes ** 1.3);
    p.hat.position.x += sways * 5 * U;
    p.hat.quaternion.copy(D.hatQ).slerp(turned(0, 0, 0), ramp(DONE.sinks, DONE.drops, u)).slerp(turned(0.14, 0.4, -0.12), ramp(0.6, 1, comes)).multiply(_q.setFromEuler(_e.set(0.1 * sways, 0, -0.34 * sways)));
  }
  p.veil.rotation.set(0, 0, 0);
  p.veil.scale.set(lerp(1, 1.3, ramp(0.62, 1, comes)), lerp(1, 0.24, ramp(0.62, 1, comes)), lerp(1, 1.3, ramp(0.62, 1, comes)));

  leaves(m, dt, u, T);
  p.glob.visible = false;
  for (const n of m.model.cells) n.visible = false;

  /* The light of it. */
  const breath = ramp(DONE.breathes, DONE.breathes + 0.3, u) * (1 - ramp(DONE.breathes + 0.5, DONE.empty, u));
  lights(fire, max(0.05, (0.9 + 0.3 * breath) * (1 - 0.94 * ramp(DONE.sinks + 0.2, DONE.dims, u))), 0.3 * breath);
  lights(beeFire, 0.94);
  mat.emissive?.setRGB(0, 0, 0);
  spills(m, u, D);
}
/** The chain comes down after it, from his hand, and lies along the floor. */
function chainDrops(m, pot, drop) {
  const { links, root } = m.model;
  const n = 6;
  placeOf(m.model.parts.handL, root, _m);
  at(_b, 0, -1.6, 0).applyMatrix4(_m);
  for (let i = 0; i < LINKS; i++) {
    if (i >= n) { for (const o of links) o.setMatrixAt(i, nothing); continue; }
    const u = (i + 0.5) / n;
    // Held, from his hand to the tin; let go of, in a curl beside it.
    _v.lerpVectors(_b, pot, u);
    at(_t, 0.8 + 3 * sin(i * 0.9), 0.5, (n - i) * 1.5).add(_c.copy(pot).setY(0));
    _v.lerp(_t, smooth(clamp(drop * 1.3, 0, 1)));
    _v.y = max(_v.y, 0.5 * U);
    _q.setFromEuler(_e.set(lerp(0, PI / 2, drop), 0, i * 0.7 * drop, 'YXZ')).multiply(_f.setFromAxisAngle(UPRIGHT, (i % 2) * PI / 2 * (1 - drop)));
    _o.compose(_v, _q, ONE);
    for (const o of links) o.setMatrixAt(i, _o);
  }
  shares(links);
}
/** Out they come, round and up, and away; but one. */
const LAST = 7;
function leaves(m, dt, u, T) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  for (const q of SEATED) placeOf(p[q], root, PLACES[q]);
  placeOf(p.head, root, _m);
  const mouth = at(new Vector3(), 0, 1, 5).applyMatrix4(_m);
  for (let i = 0; i < BEES; i++) {
    const b = BEE[i];
    const L = B.bees[i];
    const goes = DONE.breathes + (DONE.empty - DONE.breathes) * 0.8 * b.late;
    if (i === LAST) {
      abroad(b, T, 0, _b);
      _b.multiplyScalar(0.8);
      _b.y = lerp(_b.y, 22 * U, ramp(DONE.down, DONE.back, u));
      const sits = ramp(DONE.back, DONE.sits, u);
      at(_c, 0.6, 5.9, 0.8).applyMatrix4(placeOf(p.hat, root, _m));
      _b.lerp(_c, sits);
      flies(m, i, _b, sits > 0.98 ? 30 : 7, L, dt, T, sits > 0.98, HATSEAT);
      continue;
    }
    const w = u - goes;
    if (w < 0) {
      // Those that were sitting are up; it is not like him.
      abroad(b, T, 0.6 * ramp(0, 0.3, u), _b);
      if (b.late > 0.3) { _t.copy(mouth); _b.lerp(_t, 0.6 * ramp(-0.4, 0, w)); }
      flies(m, i, _b, 6, L, dt, T, false, b.seat);
      continue;
    }
    // Up in a wide screw, each on her own way round, and out of the light.
    const a = b.a + w * (3.4 + 2 * b.late);
    const r = lerp(4, 34 + 14 * b.wide, ramp(0, 1.6, w));
    at(_b, sin(a) * r, lerp(34, 118, clamp(w / 2, 0, 1) ** 1.2) + 5 * b.wide, cos(a) * r);
    const gone = ramp(1.3, 1.9, w);
    flies(m, i, _b, 7, L, dt, T, false, b.seat);
    if (gone > 0) { _o.compose(L.p, L.q, _s.setScalar(max(1e-4, b.size * (1 - gone)))); for (const o of m.model.bees) o.setMatrixAt(i, _o); }
  }
  shares(m.model.bees);
}
const HATSEAT = { on: 'hat', up: [0.05, 1, 0.1] };

/** What the floor makes of it. */
function spills(m, u, D) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  const { R } = D;
  const heap = (x, y, z, n, v, pal) => { m.obj.localToWorld(at(_v, x, y, z)); g.fx.dust?.(_v.x, _v.y, _v.z, 5, 2, 0x9a8a66); for (let i = 0; i < n; i++) g.fx.emit(_v.x + (R() - 0.5) * 1.2, _v.y + 0.1, _v.z + (R() - 0.5) * 1.2, (R() - 0.5) * v, v * (0.3 + R() * 0.7), (R() - 0.5) * v, pal[floor(R() * pal.length)], 0.1 + R() * 0.08, 0.8 + R() * 0.5, 7); };
  if (once('thud', DONE.thuds)) heap(3, 2, -21, 22, 3, DRIPS);
  if (once('folds', DONE.down)) heap(0, 1, 0, 12, 2, [0xab946a, 0x8d7853]);
  if (once('sighs', DONE.breathes)) { p.head.localToWorld(at(_v, 0, 1, 7)); for (let i = 0; i < 4; i++) g.vfx?.puff?.(_v.x, _v.y, _v.z, sin(m.yaw || 0) * 1.4, 0.2, cos(m.yaw || 0) * 1.4, SMOKE[i % 3], 0.3 + 0.12 * i, 1.4); }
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
  unit: U, bones: QUILL_BONES, burns: true, fists: true, kind: QUILL_KIND, held: 'dipper', skirts: 'skirts', skirtTop: -1,
  weapon: { grip: 0.42 }, hem: { stiff: 50, damp: 6, wide: 0.24, long: true }, gait: { stride: 0.8, lift: 0.07, swing: 0.5, wide: 0.02 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.hat = hang(root, [0, 50, 0], 'hat');
    p.veil = hang(p.hat, [0, 0, 0], 'veil');
    p.skep = hang(root, [0, 28, -11], 'skep');
    p.smoker = hang(root, [-9, 16, 8], 'smoker');
    p.glob = hang(root, [0, 30, 0], 'glob');
    p.glob.scale.setScalar(0.001);
    p.glob.visible = false;
  },
};
export function buildQuillmarrow() {
  const form = quillForm();
  const model = buildMan(form, LOOK);
  const { root, parts: p, fire, mat, walk } = model;
  fire.toneMapped = false;
  model.beeFire = fire.clone();
  model.beeFire.toneMapped = false;
  walk.busy = /wind|smokecenser|swarmsend|honeymire|stingrain|hivequake|recover|stagger/;
  model.links = many(root, form, 'link', mat, fire, LINKS);
  model.bees = many(root, form, 'bee', mat, model.beeFire, BEES);
  model.cells = many(root, form, 'cell', mat, fire, CELLS);
  for (const o of model.cells) o.visible = false;
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  // A picture of him is taken as he is built.
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 12; i++) poseMan(still, 0.1, { t: 0 });
  for (const o of [...model.links, ...model.bees]) o.computeBoundingBox();
  return model;
}
