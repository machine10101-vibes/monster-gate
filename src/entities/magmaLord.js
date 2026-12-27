import { Euler, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { MAGMA } from '../data/magmaLord.js';
import { clamp, lerp, ramp, smooth, soon, spring, under } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { dropHeld, placeOf, strokePose } from './fighterMoves.js';
import { CIN_U, LORD_AT, LORD_BONES, magmaLordForm } from './magmaLordForm.js';
import { buildMan, stance } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { carryBlock, heave, mix, strides } from './tornBlock.js';

/**
 * How Kharzul, the Magma Lord, goes about it (his body is src/entities/magmaLordForm.js, what each attack does
 * src/entities/magmaLordAI.js). He is the part of the mountain that woke, and it is one fire: it beats in his chest, and each beat goes
 * out through the cracks of him to his hands. He carries the maul on his shoulder and leaves his footprints alight. Left alone he
 * eats coals out of his own heart, presses his cracks shut, and lays his palm on the floor to hear whether the rest of him has stirred. From
 * half his strength on the face he wears cannot hold it: it splits, and what is behind it looks out. When he is beaten he goes down on
 * his hands and is a mountain again, a small one, and goes out.
 */
const { sin, cos, max, min, hypot, floor, PI } = Math;
const U = CIN_U;
const [HEAD_AT, REACH, THICK] = LORD_AT.maul;

const CALM = stance({ lean: 0.1, twist: 0.06, turn: 0.04, crouch: 0.03, rx: -0.46, ry: 0.2, rz: -0.03, re: -1.88, rb: -2.39, ra: 0.12, rr: 1.39, lx: 0.42, ly: 1.1, lz: 0.75, le: -0.21, x0: -0.1, z0: 0.08, x1: 0.1, z1: -0.08, hx: 0.02 });
const UP = stance({ lean: 0.24, twist: 0.16, turn: 0.1, crouch: 0.1, rx: -0.68, ry: -0.03, rz: 0.01, re: -1.71, rb: -2.31, ra: 0.14, rr: 0.41, lx: 0.58, ly: 0.9, lz: 1.26, le: -0.66, x0: -0.1, z0: 0.22, x1: 0.12, z1: -0.22, hx: -0.06, hy: -0.1 }, CALM);

/* A ball of the floor, thrown: his hand in it, over his head with it, and gone. */
const tear = stance({ lean: 0.86, tip: 0.22, twist: 0.34, turn: 0.16, crouch: 0.16, z0: 0.36, z1: -0.3, hx: 0.1, hy: -0.2, rx: -0.87, ry: -1.19, rz: 1.28, re: -1.41, rb: -2.49, ra: -0.29, rr: -0.69, lx: 0.06, ly: 0.82, lz: 1.7, le: -0.48 }, UP);
const high = stance({ lean: -0.2, tip: -0.08, twist: -0.35, turn: -0.16, crouch: 0.03, z0: 0.2, z1: -0.2, hx: -0.3, jaw: 0.35, rx: 0.83, ry: 1.08, rz: 1.1, re: -2.3, rb: -3.14, ra: 1.27, rr: -0.89, lx: -1.17, ly: 1.28, lz: 1.61, le: -0.75 }, UP);
const cast = stance({ lean: 0.46, tip: 0.16, twist: 0.72, turn: 0.36, crouch: 0.2, fwd: 0.08, z0: 0.46, z1: -0.34, hx: -0.16, hy: -0.4, jaw: 0.5, rx: -0.49, ry: -0.38, rz: 0.27, re: -1.62, rb: -2.32, ra: 0.49, rr: 1.56, lx: -2.25, ly: -0.61, lz: 0.48, le: -0.09 }, UP);

/* What his free hand gets up to, by how far into it he is, 0 to 1. */
const REACH_IN = { lean: 0.18, hx: 0.4, hy: -0.1, lx: -0.08, ly: 0.83, lz: 0.83, le: -1.93 };
const BITE = { lean: 0.04, hx: 0.04, hy: -0.06, lx: -0.63, ly: 0.77, lz: 0.46, le: -1.73 };
/** A coal out of his own heart: his fist is on it, it is at his mouth, and it is gone. */
const COAL = [0.4, 0.56, 0.66];
const lifted = (u) => ramp(COAL[0], COAL[1] - 0.02, u);
/** A crack he presses shut: it lets go, and his palm is on it. */
const CRACK = [0.32, 0.46, 0.7];
const spits = (u) => ramp(CRACK[0], CRACK[0] + 0.03, u) * (1 - ramp(CRACK[1], CRACK[1] + 0.04, u));
/** The mountain clears its throat. */
const COUGH = [0.44, 0.58];
const coughs = (u) => ramp(COUGH[0], COUGH[0] + 0.03, u) * (1 - ramp(COUGH[1] - 0.04, COUGH[1], u));
/** With his palm on the floor he listens; and something down there answers. */
const ANSWER = 0.52;
const hushed = (u) => ramp(0.34, 0.42, u) * (1 - ramp(ANSWER - 0.01, ANSWER, u));

export const LORD_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.38, twist: 0.16, turn: 0.04, crouch: 0.06, hx: -0.1 },
  habits: [
    (C) => { const k = lifted(C.into); const o = mix(REACH_IN, BITE, k); return { ...o, jaw: 0.5 * ramp(COAL[1] - 0.06, COAL[1], C.into) * (1 - ramp(COAL[2] - 0.02, COAL[2], C.into)) + 0.12 * max(0, sin(C.into * 120)) * ramp(COAL[2], COAL[2] + 0.02, C.into) }; },
    (C) => { const j = 0.05 * spits(C.into); return { lean: 0.14 - j, lx: lerp(-1.5, -1.68, ramp(CRACK[0], CRACK[1], C.into)), ly: 1.08, lz: lerp(0.1, -0.5, ramp(CRACK[0], CRACK[1], C.into)), le: -1.05 + 0.14 * sin(C.into * 60) * ramp(CRACK[1], CRACK[1] + 0.04, C.into), hx: 0.36, hy: 0.24, jaw: 0.06 }; },
    (C) => { const k = coughs(C.into); const after = ramp(COUGH[1], COUGH[1] + 0.03, C.into); return { lean: 0.34 + 0.12 * k, crouch: 0.12 + 0.02 * k, lx: -0.35, ly: 0.95, lz: 0.34, le: -0.98, hx: 0.3 - 0.14 * after, hy: 0.3 * after * sin(C.into * 75), jaw: 0.3 * k }; },
    (C) => ({ lean: 0.74, tip: 0.2, crouch: 0.24, twist: 0.36, turn: 0.1, z0: 0.3, z1: -0.24, rx: -0.89, ry: -0.32, rz: -0.07, re: -1.49, rb: -2.09, ra: 0.34, rr: -0.12, lx: -0.78, ly: 0.59, lz: 0.66, le: -0.62, hx: 0.1 - 0.2 * ramp(ANSWER, ANSWER + 0.04, C.into), hy: 0.5, hz: -0.2 }),
  ],
  blows: {
    // From behind his crater, with all of the mountain after it, to the floor two strides ahead of him.
    maulfall: [
      stance({ lean: -0.04, tip: 0.30, twist: 0.77, turn: 0.2, crouch: 0.00, two: 0, z0: 0.24, z1: -0.22, hx: -0.1, hy: -0.24, jaw: 0.4, rx: -2.91, ry: -0.66, rz: -0.53, re: -0.12, rb: -1.69, ra: 1.16, rr: -0.28, ly: 1.18, lx: -1.32, lz: 0.55, le: -0.3 }, UP),
      stance({ lean: 0.72, tip: -0.12, twist: 0.12, turn: -0.06, crouch: 0.20, fwd: 0.06, two: 1, z0: 0.44, z1: -0.3, hx: -0.2, jaw: 0.7, rx: -1.77, ry: -0.66, rz: -0.07, re: -1.38, rb: 1.15, ra: -0.97, rr: 2.86, ly: 1.16, lx: 0.38, lz: 1.42, le: -1.37 }, UP), { swing: 0.2, late: 0.02, past: 0.03, hold: 0.4, back: 0.7 },
    ],
    lavasweep: [
      stance({ lean: -0.08, twist: 0.66, turn: 0.5, crouch: 0.06, fwd: -0.04, z0: 0.36, z1: -0.28, hy: -0.85, hx: 0.04, jaw: 0.2, rx: 0.90, ry: -0.36, rz: 1.08, re: -0.08, rb: -1.96, ra: 1.50, rr: 3.05, lx: -1.25, ly: 0.07, lz: 0.28, le: -0.34 }, UP),
      stance({ lean: 0.67, twist: -0.27, turn: -0.4, crouch: 0.20, fwd: 0.08, z0: 0.12, z1: 0.3, hy: 0.4, hx: -0.1, jaw: 0.6, rx: -1.09, ry: -0.86, rz: -0.12, re: -0.41, rb: -0.38, ra: 0.19, rr: 2.32, lx: 0.45, ly: -0.27, lz: 1.42, le: -0.53 }, UP), { swing: 0.24, late: 0.04, past: 0.18, hold: 0.32, back: 0.7 },
    ],
    // Down behind the cliff of his left arm, the maul dragging after him over the floor.
    surge: [
      stance({ lean: 0.42, tip: 0.14, twist: 0.6, turn: 0.3, crouch: 0.18, fwd: -0.12, z0: 0.32, z1: -0.28, hx: 0.1, hy: -0.3, jaw: 0.2, rx: 0.88, ry: -0.19, rz: 1.5, re: -1.75, rb: -3.31, ra: 0.18, rr: 0.86, lx: -0.46, ly: 0.35, lz: 0.31, le: -1.87 }, UP),
      stance({ lean: 0.74, tip: 0.2, twist: 0.8, turn: 0.3, crouch: 0.12, fwd: 0.14, z0: 0.4, z1: -0.4, hx: 0.1, hy: -0.5, jaw: 0.6, rx: 0.29, ry: -1.09, rz: 0.92, re: -0.49, rb: -3.22, ra: 0.46, rr: -1.36, lx: -0.55, ly: 0.29, lz: 1.52, le: -2.08 }, UP), { swing: 0.12, late: 0, past: 0.04, hold: 0.56, back: 0.7 },
    ],
    meteor: [high, cast, { swing: 0.16, late: 0, past: 0.05, hold: 0.34, back: 0.7 }],
    // The butt of it, straight down before his feet, and the mountain goes off over his head.
    eruption: [
      stance({ lean: 0.01, twist: 0.10, turn: 0.04, crouch: 0.00, two: 1, z0: 0.2, z1: -0.2, hx: -0.3, jaw: 0.4, rx: -1.86, ry: -0.62, rz: -0.53, re: -0.49, rb: -2.37, ra: 1.33, rr: 0.67, lx: -1.29, ly: -0.23, lz: -0.27, le: -1, tip: 0.02 }, UP),
      stance({ lean: 0.73, tip: 0.32, twist: 0.10, turn: 0.04, crouch: 0.30, two: 1, z0: 0.3, z1: -0.26, hx: -0.4, jaw: 0.8, rx: -1.36, ry: 0.15, rz: -0.79, re: -0.14, rb: -1.17, ra: -0.26, rr: 0.64, lx: -1.33, ly: 0.17, lz: -0.23, le: -0.78 }, UP), { swing: 0.16, late: 0, past: 0.02, hold: 0.46, back: 0.7 },
    ],
    // He bends over it until it will not be bent over; and then he lets it out.
    firestorm: [
      stance({ lean: 0.34, tip: 0.04, twist: 0, turn: 0, crouch: 0.16, z0: 0.16, z1: -0.16, hx: 0.3, jaw: 0.1, rx: -0.69, ry: -0.25, rz: 0.02, re: -1.42, rb: -2.12, ra: 0.32, rr: 0.22, lx: -0.88, ly: 0.7, lz: -0.04, le: -1.17 }, UP),
      stance({ lean: -0.14, tip: 0.1, twist: 0, turn: 0, crouch: 0.1, z0: 0.3, z1: -0.2, hx: -0.24, jaw: 1, rx: 0.12, ry: 0.72, rz: 1.14, re: -1.46, rb: -1.95, ra: 0.94, rr: 1, lx: -0.04, ly: 0.07, lz: 1.22, le: -0.51 }, UP), { swing: 0.14, late: 0, past: 0.06, hold: 0.86, back: 0.7 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.36, turn: 0.14, crouch: 0.12, z0: 0.2, z1: -0.36, hx: 0.22, hy: 0.2, jaw: 0.4, rx: -0.41, ry: 0.53, rz: -0.06, re: -1.81, rb: -2.12, ra: 0.37, rr: 0.63, lx: -0.35, ly: -0.27, lz: 1.47, le: -1.23 }, UP),
  beat: { breaths: 0.9, every: 6.8, slouch: 0.03 },
  each(m, dt, C, s, wind, blow) {
    const rush = s != null && blow === 'surge' ? ramp(-0.05, 0.1, s) * (1 - ramp(0.5, 0.8, s)) : 0;
    // (As he stops they are back under him before he straightens.)
    for (const L of m.model.walk.legs) L.held = rush * (1 - ramp(0.38, 0.48, s ?? 0));
    burn(m, dt, C, s, wind, blow);
    opens(m, dt, C, s, wind, blow);
    upright(m);
    holds(m, C, s, wind, blow);
    sheds(m, C, s, wind, blow, rush);
  },
};

/**
 * He holds himself in until he cannot; it bursts out of him; and he brings the maul down for the last of it (magmalord of
 * src/data/bossSpecials.js).
 */
const hug = stance({ lean: 0.6, tip: 0.1, twist: 0, turn: 0, crouch: 0.22, z0: 0.12, z1: -0.12, hx: 0.5, jaw: 0, rx: -0.94, ry: -0.99, rz: 0.27, re: -1.26, rb: -2.65, ra: 0.39, rr: -2.74, lx: -1.11, ly: 0.34, lz: -0.14, le: -0.91 }, UP);
const burst = stance({ lean: -0.34, tip: 0.04, twist: 0, turn: 0, crouch: 0.03, z0: 0.16, z1: -0.16, hx: -0.4, jaw: 1, rx: -2.78, ry: 0.6, rz: 1.03, re: -1.21, rb: -2.31, ra: 0.5, rr: 1, lx: -0.37, ly: 0.26, lz: 1.65, le: -0.27 }, UP);
export const CORE_BURST = () => {
  const [up, down] = LORD_KIND.blows.maulfall;
  return [[-1.35, null], [-0.8, hug], [-0.07, hug], [0.05, burst, 'out'], [0.38, burst], [0.62, up], [0.7, up], [0.85, down, 'in'], [1.35, down], [2.1, null]];
};

/** What a stroke with only a top and an end to it cannot say: the three parts of the throw, and how he runs. For `track` of poseMan. */
export function lordTrack(stand, s, wind, blow) {
  if (blow === 'meteor' && s < 0) return heave(stand, [tear, high, cast], clamp(1 + s / wind, 0, 1));
  if (blow === 'surge' && s > -0.06 && s < 0.56) return strides(strokePose(stand, LORD_KIND.blows.surge, s, wind), s, ramp(-0.06, 0.02, s) * (1 - ramp(0.46, 0.56, s)), { rate: 17, long: 0.32, high: 0.34 });
  return null;
}

/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === LORD_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const bodyOf = (m) => (m.kharzul ||= { k: 0.8, w: 0.4, rage: raging(m) ? 1 : 0, L: { x: 0, v: 0 }, R: { x: 0, v: 0 }, face: { x: raging(m) ? 0.6 : 0, v: 0 }, vent: { x: 0.9, v: 0 } });
/** The attack that is his alone: seconds from the moment it bursts, or null. */
const core = (m) => (m.special && !m.special.broken ? m.special.s : null);

/* ------------------------------------------------------------ the fire in him ------------------------------------------------------------ */

const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.1 * hot), k * (1 + 0.35 * hot));
/** One beat of a heart: two knocks, the second the softer. `u`: how far round from the last. */
const knock = (u) => { const a = u - floor(u); const b = u - 0.24 - floor(u - 0.24); return Math.exp(-a * 9) + 0.6 * Math.exp(-b * 9); };

/** Banked while he stands about, up as he hunts, and white when he strikes: and all of it beating. */
function burn(m, dt, C, s, wind, blow) {
  const { parts: p, fire, ember, forge } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const up = m.man?.up || 0;
  const c = core(m);
  B.rage += ((raging(m) ? 1 : 0) - B.rage) * soon(dt, 1.6);
  const coil = s == null || s > 0 ? 0 : ramp(-wind, -0.05, s);
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s);
  const hush = habitOf(m, 3) * hushed(C.into);
  const answer = habitOf(m, 3) * ramp(ANSWER, ANSWER + 0.01, C.into) * (1 - ramp(ANSWER + 0.04, ANSWER + 0.16, C.into));
  // Drawn in until it bursts, he goes dark; between the two it goes on building.
  const held = c == null ? 0 : ramp(-1.2, -0.2, c) * (1 - ramp(-0.04, 0, c));
  const out = c == null ? 0 : ramp(-0.02, 0.02, c) * (1 - 0.6 * ramp(0.1, 0.5, c)) * (1 - ramp(1.1, 1.9, c)) + ramp(0.8, 0.86, c) * (1 - ramp(0.9, 1.5, c));
  const rate = B.rage > 0.5 ? 1.5 : up > 0.5 ? 0.95 : 0.55;
  const beat = (late) => knock((T - late) * rate) * (1 - hush);
  const to = lerp(0.74, 0.96, up) + 0.2 * B.rage + 0.4 * coil + 0.7 * lands + 0.5 * clamp(C.hk, 0, 1) - 0.42 * hush + 0.6 * answer - 0.5 * held + 0.9 * out + 0.4 * habitOf(m, 2) * coughs(C.into);
  B.k += (to - B.k) * soon(dt, 12);
  const white = clamp(max(coil * 0.6, lands, out), 0, 1);
  lights(ember, B.k * (0.92 + 0.16 * beat(0)) + 0.5 * held, white);
  // It leaves his heart, and is in his hands a moment after.
  lights(fire, max(0.1, B.k * (0.82 + 0.3 * beat(0.14))), white);
  B.w += (0.5 + 0.3 * up + 0.3 * B.rage + 1.1 * coil + 1.2 * lands + 0.8 * out - B.w) * soon(dt, 16);
  lights(forge, B.w * (0.9 + 0.16 * beat(0.24)), white);
  const big = 1 + 0.085 * beat(0) - 0.24 * held + 0.22 * min(1, out) + 0.1 * coil;
  p.heart.scale.setScalar(big);
  p.heart.rotation.set(0.1 * sin(T * 0.7), T * 0.35, 0.1 * sin(T * 0.9));
}

/** What of him comes open: the ribs over his heart, the two halves of his face, and how high the crater burns. */
function opens(m, dt, C, s, wind, blow) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const c = core(m);
  const storm = s != null && blow === 'firestorm' ? ramp(-0.12, 0, s) * (1 - ramp(0.8, 1.3, s)) : 0;
  const shut = max(c == null ? 0 : ramp(-1.2, -0.6, c) * (1 - ramp(-0.04, 0, c)), s != null && s < 0 && blow === 'firestorm' ? ramp(-wind, -wind * 0.5, s) * (1 - ramp(-0.12, 0, s)) : 0);
  const blown = c == null ? 0 : ramp(-0.03, 0, c) * (1 - ramp(1.1, 1.7, c));
  const coal = habitOf(m, 0) * ramp(0.24, 0.34, C.into) * (1 - ramp(COAL[0] + 0.02, COAL[1], C.into));
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.02, 0.4, s);
  const ribs = max(storm, blown, 0.5 * coal, 0.2 * B.rage + 0.16 * lands, 0.3 * clamp(C.hk, 0, 1)) * (1 - shut) + 0.03 * C.breath;
  for (const [k, q] of [['L', -1], ['R', 1]]) {
    spring(B[k], ribs * (q < 0 ? 1 : 1 - 0.4 * coal), storm || blown ? 210 : 90, storm || blown ? 13 : 12, dt);
    B[k].x = clamp(B[k].x, -0.03, 1.25);
    p[`rib${k}`].rotation.y = q * B[k].x * 1.15;
  }
  // The face holds until he is half beaten; after that it only hangs there, and claps as he moves.
  const face = max(0.58 * B.rage, storm, blown) * (1 - 0.8 * shut) + 0.1 * B.rage * lands;
  spring(B.face, face, storm || blown ? 240 : 80, 9, dt);
  B.face.x = clamp(B.face.x, 0, 1.2);
  for (const [k, q] of [['L', -1], ['R', 1]]) p[`mask${k}`].rotation.set(0, q * B.face.x * 1.1, q * -0.12 * B.face.x);
  const cough = habitOf(m, 2) * coughs(C.into);
  const erupts = s == null || blow !== 'eruption' ? 0 : s < 0 ? -0.5 * ramp(-wind, -0.1, s) : 1.7 * (1 - ramp(0.24, 0.9, s));
  spring(B.vent, 0.8 + 0.3 * B.rage + 0.25 * lands + 0.9 * cough + erupts + 1.2 * min(1, storm + blown) - 0.5 * shut, 160, 14, dt);
}

const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const _m = new Matrix4();
const _v = new Vector3();
/** Fire stands upright on whatever it stands on, and trails behind him as he goes. */
function flares(m, o, high, wide, q, T) {
  placeOf(o.parent, m.model.root, _m);
  _q.setFromRotationMatrix(_m.extractRotation(_m)).invert();
  const v = min(4, hypot(m.avx || 0, m.avz || 0));
  o.quaternion.copy(_q).multiply(_r.setFromEuler(_e.set(-0.13 * v + 0.05 * sin(T * 3.3 + q), 0.4 * sin(T * 0.8 + q), 0.05 * sin(T * 2.6 + q * 2))));
  const lick = 1 + 0.1 * sin(T * 11 + q) * sin(T * 4.7 + q * 2) + 0.07 * sin(T * 17 + q);
  o.scale.set(wide, max(0.03, high * lick), wide);
}
function upright(m) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const x = clamp(B.vent.x, 0.1, 3);
  flares(m, p.vent, x, 0.8 + 0.2 * x, 0, T);
  for (const [k, q] of [['L', -1], ['R', 1]]) {
    // The rock rides up on his shoulder as the arm lifts, but not as far as the arm goes.
    p[`cap${k}`].quaternion.identity().slerp(p[`arm${k}`].quaternion, 0.24);
    flares(m, p[`flames${k}`], 0.6 + 0.4 * x, 0.86 + 0.1 * x, q * 2, T);
  }
}

/** What is in his left hand: the ball he tears out of the floor, or the coal. */
const PALM = 3.4 * U;
function holds(m, C, s, wind, blow) {
  const p = m.model.parts;
  carryBlock(m, s != null && s < 0 && blow === 'meteor' ? clamp(1 + s / wind, 0, 1) : null, bodyOf(m), { r: LORD_AT.block * U, size: 1.35, palm: PALM });
  const coal = habitOf(m, 0) > 0.5 ? ramp(COAL[0] - 0.03, COAL[0], C.into) * (1 - ramp(COAL[2] - 0.02, COAL[2], C.into)) : 0;
  if (coal <= 0) return;
  p.boulder.visible = true;
  p.boulder.position.copy(_v.set(0, -PALM * 2.5, 1.6 * U).applyMatrix4(placeOf(p.handL, m.model.root, _m)));
  p.boulder.scale.setScalar(0.46 * coal);
  p.boulder.rotation.set(C.into * 6, 1, 0);
}

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const SPARK = [MAGMA.white, MAGMA.fireHi, MAGMA.fire, MAGMA.fireDeep];
const SMOKE = [0x2a2624, 0x3b3633, 0x1b1817, 0x4a4441];
const FLAKE = [0x6a6266, 0x8a8286, 0x54494c];
const SLAG = [MAGMA.crust, MAGMA.fire, MAGMA.fireHi, MAGMA.crustHi];

/** Smoke and embers out of the crater, drops off the hem of him, fire in his footprints, and whatever each blow throws. */
function sheds(m, C, s, wind, blow, rush) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const B = bodyOf(m);
  const c = core(m);
  const u = C.into;
  const k = m.baseScale || 1;
  const cough = habitOf(m, 2) * coughs(u);
  const erupts = s != null && blow === 'eruption' && s > -0.02 && s < 0.6 ? 1 - ramp(0.3, 0.6, s) : 0;
  const goes = c != null && c > -0.02 && c < 1.1 ? 1 : 0;
  const hard = max(cough, erupts, goes);
  for (const { R } of monsterEvents(m, 'smoke', 6 + 6 * B.rage + 26 * hard, true)) {
    p.vent.getWorldPosition(_v);
    g.fx.emit(_v.x + (R() - 0.5) * 1.2, _v.y + 0.8 + R() * 0.6, _v.z + (R() - 0.5) * 1.2, (R() - 0.5) * (0.6 + hard), 1.5 + R() * 1.4 + 4 * hard, (R() - 0.5) * (0.6 + hard), SMOKE[(R() * 4) | 0], 0.3 + R() * 0.3, 1.7, 0.3);
  }
  for (const { R } of monsterEvents(m, 'embers', 9 + 16 * B.rage + 90 * hard, true)) {
    p.vent.getWorldPosition(_v);
    const a = R() * 2 * PI;
    const out = 0.3 + 3.4 * hard * R();
    g.fx.emit(_v.x + cos(a) * 0.5, _v.y + 0.5, _v.z + sin(a) * 0.5, cos(a) * out, 1.8 + R() * 2 + 7 * hard * R(), sin(a) * out, SPARK[(R() * 4) | 0], 0.1 + R() * 0.1 + 0.08 * hard, 1.2, hard > 0.2 ? 6 : -0.6);
  }
  for (const { R } of monsterEvents(m, 'beacons', 8 + 8 * B.rage, true)) {
    const fl = R() < 0.6 ? p.flamesL : p.flamesR;
    fl.localToWorld(_v.set((R() - 0.5) * 8 * U, 7 * U, (R() - 0.5) * 6 * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.7, 1.4 + R() * 1.4, (R() - 0.5) * 0.7, SPARK[1 + ((R() * 3) | 0)], 0.09 + R() * 0.07, 1, -0.6);
  }
  // It has not all set: it drips from the hem.
  for (const { R } of monsterEvents(m, 'drips', 5 + 4 * B.rage + 14 * C.pace, true)) {
    const a = R() * 2 * PI;
    p.hip.localToWorld(_v.set(sin(a) * 11 * U, -9.6 * U, cos(a) * 9.6 * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, -0.2, (R() - 0.5) * 0.3, SPARK[1 + ((R() * 2) | 0)], 0.12 + R() * 0.08, 0.9, 7);
  }
  // Where he has trodden the floor burns a while.
  const step = floor(C.a / PI);
  if (C.pace > 0.3 && B.step != null && step !== B.step) {
    const L = m.model.walk.legs[((step % 2) + 2) % 2];
    L.foot.getWorldPosition(_v);
    g.vfx?.scorch?.(_v.x, _v.z, 0.28 * k, MAGMA.fire, 0.5, 2.6);
    g.fx.dust?.(_v.x, m.y, _v.z, 5, 1.6, MAGMA.ash);
  }
  B.step = step;
  const spit = habitOf(m, 1) * spits(u);
  for (const { R } of monsterEvents(m, 'crack', 40, spit > 0.3)) {
    p.body.localToWorld(_v.set(4 * U, 11 * U, 9.4 * U));
    const [x, z] = [sin(m.vyaw ?? m.yaw ?? 0), cos(m.vyaw ?? m.yaw ?? 0)];
    g.fx.emit(_v.x, _v.y, _v.z, x * (1 + R() * 2.6) + (R() - 0.5) * 1.6, 1 + R() * 2, z * (1 + R() * 2.6) + (R() - 0.5) * 1.6, SPARK[(R() * 4) | 0], 0.09 + R() * 0.08, 0.7, 6);
  }
  // What the crater threw up comes down on him.
  for (const { R } of monsterEvents(m, 'ashfall', 34, habitOf(m, 2) > 0.3 && u > COUGH[1] - 0.04 && u < 0.76)) {
    p.head.getWorldPosition(_v);
    g.fx.emit(_v.x + (R() - 0.5) * 5, _v.y + 3 + R() * 1.4, _v.z + (R() - 0.5) * 5, (R() - 0.5) * 0.5, -0.8, (R() - 0.5) * 0.5, FLAKE[(R() * 3) | 0], 0.09 + R() * 0.07, 1.6, 0.8);
  }
  const answers = habitOf(m, 3) > 0.7 && u >= ANSWER && u < ANSWER + 0.05;
  if (answers && !B.answered) {
    p.handL.getWorldPosition(_v);
    g.fx.dust?.(_v.x, m.y, _v.z, 12, 2.6, MAGMA.ash);
    g.fx.burst?.(_v.x, m.y + 0.2, _v.z, SPARK, 14, 3, 0.1, 0.7);
  }
  B.answered = answers;
  // The maul leaves its fire in the air behind it; dragged, it strikes it out of the floor.
  for (const { R } of monsterEvents(m, 'trail', 90, (s != null && /maulfall|lavasweep/.test(blow) && s > -0.2 && s < 0.2) || (c != null && c > 0.68 && c < 0.88))) {
    p.hand.localToWorld(_v.set((R() - 0.5) * 2 * THICK * U, (HEAD_AT + (R() - 0.5) * 9) * U, (R() - 0.5) * 2 * REACH * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.2, 0.6 + R() * 1.4, (R() - 0.5) * 1.2, SPARK[(R() * 4) | 0], 0.14 + R() * 0.12, 0.6, 1.2);
  }
  for (const { R } of monsterEvents(m, 'drags', 70, rush > 0.4)) {
    p.hand.localToWorld(_v.set((R() - 0.5) * THICK * U, HEAD_AT * U, (R() - 0.5) * REACH * U));
    g.fx.emit(_v.x, m.y + 0.2, _v.z, (R() - 0.5) * 2, 1.6 + R() * 2.4, (R() - 0.5) * 2, SPARK[(R() * 4) | 0], 0.12 + R() * 0.1, 0.6, 6);
  }
  if (p.boulder.visible) for (const { R } of monsterEvents(m, 'ball', p.boulder.scale.x > 0.5 ? 60 : 8, true)) {
    p.boulder.getWorldPosition(_v);
    const r = LORD_AT.block * U * p.boulder.scale.x * k * 0.8;
    g.fx.emit(_v.x + (R() - 0.5) * 2 * r, _v.y + (R() - 0.5) * 2 * r, _v.z + (R() - 0.5) * 2 * r, (R() - 0.5) * 0.8, 0.4 + R(), (R() - 0.5) * 0.8, SPARK[(R() * 4) | 0], 0.1 + R() * 0.12, 0.6, 1);
  }
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

const turned = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
/** The joints of him as he strains, as he is on his knees, and as he lies: folded up over them on his fists, the crater of him uppermost. */
const ENDS = {
  base: [turned(-0.06), turned(0.06), turned(0.24)],
  body: [turned(-0.3), turned(0.24), turned(0.62)],
  head: [turned(-0.5), turned(0.42), turned(0.5)],
  legL: [null, turned(-0.7, 0, -0.16), turned(-1, 0, -0.26)], legR: [null, turned(-0.7, 0, 0.16), turned(-1, 0, 0.26)],
  kneeL: [null, turned(1.9), turned(2.2)], kneeR: [null, turned(1.9), turned(2.2)],
  footL: [null, turned(1.4), turned(1.4)], footR: [null, turned(1.4), turned(1.4)],
  armL: [turned(-0.2, 0, -1.2), turned(-0.3, 0, -0.5), turned(-1.2, 0.4, -0.5)], armR: [turned(-0.2, 0, 1.2), turned(-0.3, 0, 0.5), turned(-1.2, -0.4, 0.5)],
  elbowL: [turned(-0.5), turned(-0.9), turned(-0.6)], elbowR: [turned(-0.5), turned(-0.9), turned(-0.6)],
};
/** When he strains, is on his knees, and is down; when the face comes off him; and the last of the mountain. */
const DOWN = { strain: 0.4, kneel: 0.96, fold: [1.1, 1.72], face: 0.98, last: 1.86 };
const D1 = new Vector3();
const D2 = new Vector3();
const _x = new Vector3();
/** Puts his wrist at `at` (in the space of his chest, metres), `w` of the way, his elbow turned out by `out`. */
function plants({ fighter: { upper, fore } }, arm, elbow, at, w, out) {
  D1.copy(at).sub(arm.position);
  const far = clamp(D1.length(), Math.abs(upper - fore) + 0.02, (upper + fore) * 0.985);
  const bend = -Math.acos(clamp((far * far - upper * upper - fore * fore) / (2 * upper * fore), -1, 1));
  D1.normalize();
  D2.set(0, -upper - fore * cos(bend), -fore * sin(bend)).normalize();
  _q.setFromUnitVectors(D2, D1).premultiply(_r.setFromAxisAngle(D1, out));
  arm.quaternion.slerp(_q, w);
  elbow.quaternion.slerp(_r.setFromAxisAngle(_x.set(1, 0, 0), bend), w);
}

/** He goes back to being a mountain: `u` seconds from his death. */
export function subside(m, dt, u, side = 1) {
  const { root, parts: p, walk: W, fighter: F, mat, fire, ember, forge } = m.model;
  const B = bodyOf(m);
  const base = F.base;
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.subsides ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, o]) => [k, o.quaternion.clone()])), at: base.position.clone(), k: B.k,
    balls: [...W.legs.flatMap((L) => [[L.knee, 0, -1, 1.4, 6.7], [L.knee, 0, -7.6, 0, 6], [L.foot, 0, -1, 7, 2.2], [L.foot, 0, -1, 0, 4.6]]), [p.hip, 0, -5, -2, 6.4]].map(([o, ...v]) => [o, ...v.map((n) => n * U)]),
    lets: [
      { o: p.maskL, at: DOWN.face, v: [-0.5, 0.5, 1], spin: [-3.4, -0.6, 0.8], lie: 'flat', big: true, bounce: 0.3 },
      { o: p.maskR, at: DOWN.face + 0.07, v: [0.6, 0.6, 1.2], spin: [-3, 0.8, -0.9], lie: 'flat', big: true, bounce: 0.3 },
    ],
  });
  const strain = smooth(clamp(u / DOWN.strain, 0, 1));
  const kneel = ramp(DOWN.strain, DOWN.kneel, u) ** 1.7;
  const fold = ramp(DOWN.fold[0], DOWN.fold[1], u) ** 1.5;
  for (const [k, o] of Object.entries(joints)) {
    const [a, b, c] = ENDS[k];
    o.quaternion.copy(D.from[k]);
    if (a) o.quaternion.slerp(a, strain);
    o.quaternion.slerp(b, kneel).slerp(c, fold);
  }
  const shakes = 0.03 * sin(u * 64) * ramp(0.05, 0.3, u) * (1 - ramp(DOWN.strain, DOWN.kneel, u));
  p.body.rotateZ(shakes);
  p.body.scale.setScalar(1);
  if (p.jaw) p.jaw.rotation.x += (0.5 * (1 - fold) - p.jaw.rotation.x) * soon(dt, 9);
  // His knees come down under him, and he is as high as they hold him.
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  base.position.set(lerp(D.at.x, F.at.x, strain), lerp(D.at.y, F.at.y, strain), lerp(D.at.z, F.at.z - 4 * U, kneel));
  if (kneel > 0) {
    const high = 9;
    base.position.y -= (high - under(m.obj, D.balls, high)) * kneel;
    base.position.y += 0.035 * sin(clamp((u - DOWN.kneel) / 0.16, 0, 1) * PI) * (1 - fold);
  }
  // And then on his fists.
  if (fold > 0) for (const [arm, elbow, q] of [[p.armL, p.elbowL, -1], [p.armR, p.elbowR, 1]]) {
    placeOf(p.body, root, _m).invert();
    plants(m.model, arm, elbow, _v.set(q * 19 * U, (q < 0 ? 3.6 : 5.4) * U, 22 * U).applyMatrix4(_m), smooth(clamp(fold * 1.15, 0, 1)), q * -0.7);
  }
  // The one that held the maul is a fist yet; the other goes down flat.
  p.handL.rotation.set(-0.95 * fold, 0, 0);
  p.handR.rotation.set(0.2 * fold, 0, 0);
  dropHeld(m, p.hand, dt, u, { from: 0.26, to: [1.35, -0.2], turn: 0.5, over: 0, long: 0.56 });
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: -0.1 * fold, open: 0.1 * kneel + 0.1 * fold });
  p.skirts.scale.y = lerp(1, 0.42, max(kneel * 0.7, fold));

  /* It all comes up in him at once, and he cannot hold it; then it goes, the rock first and the crater last. */
  const flare = ramp(0, 0.3, u) * (1 - ramp(0.9, 1.5, u));
  const last = ramp(DOWN.last, DOWN.last + 0.08, u) * (1 - ramp(DOWN.last + 0.2, DOWN.last + 0.8, u));
  const out = ramp(1.5, 3, u);
  lights(fire, max(0.05, lerp(D.k, 1.7, flare) * (1 - out) + 0.5 * last), flare);
  lights(ember, max(0.07, lerp(D.k, 2, flare) * (1 - ramp(2, 3.5, u)) + 0.9 * last), max(flare, last));
  lights(forge, max(0.06, 0.8 * (1 - ramp(0.6, 2.2, u))));
  for (const [k, q] of [['L', -1], ['R', 1]]) {
    const o = p[`rib${k}`];
    o.rotation.y += (q * (1.2 * ramp(0.1, 0.34, u) * (1 - 0.8 * fold)) - o.rotation.y) * soon(dt, 14);
    if (u < DOWN.face) p[`mask${k}`].rotation.y += (q * 1.2 * strain - p[`mask${k}`].rotation.y) * soon(dt, 14);
    p[`cap${k}`].quaternion.identity().slerp(p[`arm${k}`].quaternion, 0.2);
  }
  p.heart.scale.setScalar(max(0.4, 1 + 0.2 * flare - 0.6 * ramp(1.2, 2.4, u)));
  p.boulder.visible = false;
  const T = clock(m);
  flares(m, p.vent, max(0.03, 1.1 * flare + 0.7 * (1 - ramp(1.2, 1.8, u)) + 2.2 * last), max(0.05, (1 + 0.2 * last) * (1 - ramp(2.4, 3.1, u))), 0, T);
  for (const [k, q] of [['L', -1], ['R', 1]]) flares(m, p[`flames${k}`], max(0.02, 0.9 + 0.4 * flare - 1.2 * ramp(1, 1.9, u)), max(0.02, 1 - ramp(1.4, 2, u)), q * 2, T);
  // The ash comes down on him, and he is one grey.
  const grey = ramp(2, 3.4, u);
  mat.color.setRGB(lerp(1, 1.16, grey), lerp(1, 1.14, grey), lerp(1, 1.12, grey));
  const g = m.game;
  fallApart(m, u, D.lets, (q, hard) => { if (hard > 0.9) { q.o.getWorldPosition(_v); g?.fx?.burst?.(_v.x, m.y + 0.2, _v.z, SLAG, 8, 2, 0.1, 0.5); } });
  if (!g?.fx?.emit) return;
  const fell = (key, at) => u >= at && !D[key] && (D[key] = true);
  if (fell('knees', DOWN.kneel)) { p.hip.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 18, 3.4, MAGMA.ash); }
  if (fell('hands', DOWN.fold[1])) for (const h of [p.handL, p.handR]) { h.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 12, 2.8, MAGMA.ash); g.fx.burst?.(_v.x, m.y + 0.3, _v.z, SLAG, 10, 3, 0.12, 0.6); }
  if (fell('last', DOWN.last)) { p.vent.getWorldPosition(_v); g.fx.burst?.(_v.x, _v.y + 0.6, _v.z, SPARK, 46, 7, 0.2, 1.3); g.vfx?.flash?.(_v.x, _v.y + 2, _v.z, MAGMA.fire, 6, 0.4, 20); }
  for (const { R } of monsterEvents(m, 'goesout', 16 + 40 * last, u < 6)) {
    p.vent.getWorldPosition(_v);
    g.fx.emit(_v.x + (R() - 0.5) * 1.4, _v.y + 0.4, _v.z + (R() - 0.5) * 1.4, (R() - 0.5) * 0.6, 1.2 + R() * 1.4 + 3 * last, (R() - 0.5) * 0.6, SMOKE[(R() * 4) | 0], 0.3 + R() * 0.3, 1.8, 0.2);
  }
  for (const { R } of monsterEvents(m, 'settles', 30, u > DOWN.last + 0.4 && u < 3.6)) {
    p.body.getWorldPosition(_v);
    g.fx.emit(_v.x + (R() - 0.5) * 9, _v.y + 5 + R() * 2, _v.z + (R() - 0.5) * 9, (R() - 0.5) * 0.5, -1.2, (R() - 0.5) * 0.5, FLAKE[(R() * 3) | 0], 0.1 + R() * 0.08, 1.8, 0.6);
  }
}

const LOOK = {
  unit: U, bones: LORD_BONES, burns: true, fists: true, kind: LORD_KIND, held: 'maul', jaw: LORD_AT.jaw, skirts: 'skirts', skirtTop: -1,
  weapon: { grip: -0.28, palm: 0.06, out: 0.8, span: [-0.44, -0.16] }, hem: { stiff: 60, damp: 7, wide: 0.24 }, gait: { stride: 0.92, lift: 0.13, swing: 0.7, wide: 0.05 },
  extra(p, hang) {
    p.heart = hang(p.body, LORD_AT.heart, 'heart');
    p.vent = hang(p.body, LORD_AT.vent, 'vent');
    const [x, y, z] = LORD_AT.cap;
    for (const [k, s] of [['L', -1], ['R', 1]]) {
      p[`cap${k}`] = hang(p.body, [s * x, y, z], `cap${k}`);
      p[`flames${k}`] = hang(p[`cap${k}`], LORD_AT.flame, `flames${k}`);
      p[`rib${k}`] = hang(p.body, [s * LORD_AT.rib[0], LORD_AT.rib[1], LORD_AT.rib[2]], `rib${k}`);
      p[`mask${k}`] = hang(p.head, [s * LORD_AT.mask[0], LORD_AT.mask[1], LORD_AT.mask[2]], `mask${k}`);
    }
    p.boulder = hang(p.hip.parent, [0, 22, 0], 'boulder');
    p.boulder.visible = false;
  },
};
export function buildMagmaLord() {
  const model = buildMan(magmaLordForm(), LOOK);
  model.fire.toneMapped = false;
  const glows = () => new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  // His heart, his skull and the fires that stand on him go by themselves; and so does what is in the maul.
  model.ember = glows();
  model.forge = glows();
  for (const k of ['heart', 'vent', 'flamesL', 'flamesR', 'head', 'boulder']) model.parts[k].traverse((o) => { if (o.material === model.fire) o.material = model.ember; });
  model.parts.hand.traverse((o) => { if (o.material === model.fire) o.material = model.forge; });
  // Every one of his attacks is a stand he takes: his feet go where it has them.
  model.walk.busy = /wind|maulfall|lavasweep|surge|meteor|eruption|firestorm|coreburst|recover|stagger/;
  return model;
}
