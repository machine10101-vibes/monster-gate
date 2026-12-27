import * as THREE from 'three';
import { OGRE } from '../data/cyclopsKing.js';
import { clamp, lerp, ramp, soon, spring, under } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { CYC_U } from './cyclopsForm.js';
import { KING_BONES, URGOTH_AT, cyclopsKingForm } from './cyclopsKingForm.js';
import { buildCyclops, close, dangle, hangings, watch } from './cyclopsRig.js';
import { clock, lit } from './elfRig.js';
import { placeOf, strokePose } from './fighterMoves.js';
import { stance, swing } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { carryBlock, heave, mix, strides } from './tornBlock.js';

/**
 * How Urgoth goes about it (his body is src/entities/cyclopsKingForm.js, what each attack does src/entities/cyclopsKingAI.js). He is
 * too heavy to hurry and has never needed to: the oak lies on the saddle on his shoulder, his fist on his gut, and the gut goes on
 * after the rest of him has stopped. Left alone he eats, belches, smells the air for more of it, and sets his crown straight. From
 * half his strength on the eye burns, and does not go out until he does.
 */
const { sin, cos, max, min, PI } = Math;
const U = CYC_U;

const CALM = stance({ lean: -0.02, twist: 0.08, turn: 0.04, crouch: 0.03, rx: -0.36, ry: -0.33, rz: 0.49, re: -2.2, rb: -2.47, ra: 0.14, lx: -0.01, ly: 0.57, lz: 0.63, le: -1.57, x0: -0.1, z0: 0.08, x1: 0.1, z1: -0.08, hx: 0.04, rr: 0.26 });
const UP = stance({ lean: 0.18, twist: 0.2, turn: 0.12, crouch: 0.1, lx: 0.43, ly: 0.04, lz: 0.99, le: -1.71, x0: -0.1, z0: 0.22, x1: 0.12, z1: -0.22, hx: -0.06, hy: -0.16, rx: -0.56, ry: -0.55, rz: 0.63, re: -2.14, rb: -2.56, ra: 0.21, rr: 0.11 }, CALM);

const tear = stance({ lean: 0.86, tip: 0.22, twist: 0.34, turn: 0.16, crouch: 0.16, z0: 0.36, z1: -0.3, hx: 0.1, hy: -0.2, lx: -1.37, ly: -0.36, lz: 0.18, le: -0.28, rx: -1.08, ry: -0.22, rz: 0.72, re: -2.08, rb: -3.26, ra: 0.68, rr: 0.45 }, UP);
const high = stance({ lean: -0.22, tip: -0.08, twist: -0.35, turn: -0.16, crouch: 0.03, z0: 0.2, z1: -0.2, hx: -0.3, jaw: 0.35, lx: -1.11, ly: 1.37, lz: 1.4, le: -0.38, rx: -1.04, ry: -0.38, rz: 0.84, re: -2.05, rb: -2.37, ra: 0.24, rr: -0.69 }, UP);
const cast = stance({ lean: 0.46, tip: 0.16, twist: 0.72, turn: 0.36, crouch: 0.2, fwd: 0.08, z0: 0.46, z1: -0.34, hx: -0.16, hy: -0.4, jaw: 0.5, lx: -0.45, ly: 0.61, lz: 1.56, le: -0.84, rx: -1.11, ry: -0.19, rz: 0.3, re: -2.1, rb: -3.04, ra: 1.16, rr: 0.66 }, UP);

/** His tantrum (cyclopsking of src/data/bossSpecials.js): the oak on one side of him, his fist on the other, and then the oak in both hands, twice, the last time with all of him off the floor. */
const rightUp = stance({ lean: -0.12, twist: 0.5, turn: 0.24, crouch: 0.04, z0: 0.26, z1: -0.24, hx: -0.1, hy: -0.3, jaw: 0.6, rx: -2.23, ry: -0.39, rz: 0.29, re: -0.73, rb: -1.94, ra: 0.81, rr: -0.36, lx: 0.83, ly: -0.11, lz: 1.35, le: -1.1 }, UP);
const rightDown = stance({ lean: 0.62, tip: 0.16, twist: -0.24, turn: -0.1, crouch: 0.2, z0: 0.3, z1: -0.26, hx: -0.1, hy: 0.1, jaw: 0.8, lx: -0.46, ly: -0.85, lz: 1.6, le: -1.25, rx: -1.32, ry: 0.8, rz: 0.07, re: -1.2, rb: 0.4, ra: -0.18, rr: -2.33 }, UP);
const leftDown = stance({ lean: 0.78, tip: 0.2, twist: 0.5, turn: 0.2, crouch: 0.2, z0: 0.36, z1: -0.3, hx: -0.1, hy: -0.3, jaw: 0.8, rx: -2.62, ry: -0.34, rz: 1.44, re: -1.4, rb: -3.93, ra: 1.47, rr: 0.98, lx: 0.11, ly: 0.89, lz: 1.49, le: -0.12 }, UP);
export const TANTRUM = () => {
  const [up, down] = URGOTH_KIND.blows.clubfall;
  return [[-1, null], [-0.5, rightUp], [-0.14, rightUp], [0.01, rightDown, 'in'], [0.14, rightDown], [0.36, leftDown, 'in'], [0.44, leftDown], [0.6, up], [0.72, down, 'in'], [0.84, down], [1.08, up], [1.18, up], [1.3, down, 'in'], [1.85, down], [2.6, null]];
};

/** His free hand, left to itself: down to the haunch at his belt, up to his mouth with it and away again with what comes off; the rim of his crown; and his belly. */
const REACH = { lx: 0.59, ly: 0.75, lz: 1.13, le: -1.33, hx: 0.24, hy: 0.5, twist: -0.04, jaw: 0 };
const BITE = { lx: -0.5, ly: 1.09, lz: 0.67, le: -1.09, hx: 0.04, hy: 0.1, twist: 0.04, jaw: 0.55 };
const TEAR = { lx: -1.05, ly: 1.29, lz: 0.15, le: -0.49, hx: -0.12, hy: 0.34, twist: 0.1, jaw: 0.1 };
const PUSH = { lx: -1, ly: 0.79, lz: 1.42, le: -1.43, hx: 0.16 };
const PAT = { lx: -0.08, ly: 1.17, lz: 0.81, le: -0.92 };
const OFF = { lx: -0.57, ly: 1.14, lz: 0.52, le: -0.53 };
const bump = (u, a, b) => (u <= a || u >= b ? 0 : sin(((u - a) / (b - a)) * PI));
/** How far the haunch is from his belt to his mouth, and how much of the next bite has come away. */
const lifted = (u) => ramp(0.32, 0.44, u) * (1 - ramp(0.64, 0.74, u));
const bitten = (u) => bump(u, 0.46, 0.54) + bump(u, 0.55, 0.64);
/** The flat of his hand on his belly, twice; and what comes of it. */
const slapped = (u) => [0.36, 0.47].reduce((a, at) => a + bump(u, at - 0.07, at) * (u < at ? 1 : 0), 0);
const belch = (u) => bump(u, 0.55, 0.72);
/** The crown goes down over his brow, and is put back. */
const slipped = (u) => ramp(0.08, 0.3, u) * (1 - ramp(0.4, 0.48, u));

export const URGOTH_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.32, twist: 0.16, turn: 0.04, crouch: 0.06 },
  habits: [
    (C) => { const u = C.into; const up = mix(BITE, TEAR, bitten(u)); const o = mix(REACH, up, lifted(u)); return { ...o, jaw: max(o.jaw, 0.22 * max(0, sin(u * 90)) * ramp(0.62, 0.66, u)) }; },
    (C) => ({ hx: -0.3 + 0.05 * sin(C.into * 70) * ramp(0.3, 0.4, C.into), hy: 0.75 * sin((C.into - 0.5) * 6), lean: -0.06, twist: 0.08 - 0.16 * sin((C.into - 0.5) * 6), jaw: 0.08 }),
    (C) => ({ ...PUSH, lx: PUSH.lx - 0.16 * ramp(0.38, 0.48, C.into), hx: 0.2 - 0.26 * ramp(0.4, 0.5, C.into), hz: 0.12 * slipped(C.into) }),
    (C) => { const b = belch(C.into); return { ...mix(PAT, OFF, slapped(C.into)), lean: -0.1 - 0.12 * b, hx: 0.12 - 0.5 * b, jaw: 0.9 * b }; },
  ],
  blows: {
    // From as far behind his crown as his arms will take it, to the floor a stride ahead of his belly.
    clubfall: [
      stance({ lean: -0.31, tip: 0.07, twist: 0.52, turn: 0.2, crouch: 0.00, two: 0, z0: 0.24, z1: -0.22, hx: -0.1, hy: -0.24, jaw: 0.4, rx: -2.23, ry: -0.61, rz: -0.27, re: -0.15, rb: -2.13, ra: 0.63, rr: 0.03, ly: -0.36, lx: -1.32, lz: 0.55, le: -0.30 }, UP),
      stance({ lean: 0.70, tip: 0.16, twist: -0.29, turn: -0.06, crouch: 0.13, fwd: 0.06, two: 1, z0: 0.44, z1: -0.3, hx: -0.2, jaw: 0.7, rx: -1.83, ry: -0.18, rz: -0.12, re: -0.30, rb: 0.78, ra: 0.15, rr: 1.49, ly: 0.69, lx: 0.38, lz: 1.42, le: -1.37 }, UP), { swing: 0.2, late: 0.02, past: 0.03, hold: 0.4, back: 0.7 },
    ],
    // One-handed, flat, from far out behind his right shoulder: his belly goes round after it.
    clubsweep: [
      stance({ lean: -0.09, twist: 0.77, turn: 0.5, crouch: 0.07, fwd: -0.04, z0: 0.36, z1: -0.28, hy: -0.85, hx: 0.04, jaw: 0.2, rx: 0.90, ry: -0.49, rz: 1.37, re: -0.08, rb: -1.25, ra: 1.16, rr: 2.83, lx: -0.7, ly: -0.2, lz: 0.6, le: -0.9 }, UP),
      stance({ lean: 0.66, twist: -0.35, turn: -0.4, crouch: 0.19, fwd: 0.08, z0: 0.12, z1: 0.3, hy: 0.4, hx: -0.1, jaw: 0.6, rx: -1.18, ry: -1.09, rz: -0.17, re: -0.32, rb: -1.15, ra: 0.30, rr: 1.97, lx: 0.5, ly: 0, lz: 1.2, le: -0.8 }, UP), { swing: 0.24, late: 0.04, past: 0.18, hold: 0.32, back: 0.7 },
    ],
    // His head goes down until the points of his crown are level, and he runs at what is in front of them.
    charge: [
      stance({ lean: 0.5, tip: 0.16, twist: 0.3, turn: 0.2, crouch: 0.16, fwd: -0.12, z0: 0.34, z1: -0.44, hx: 0.1, hy: -0.2, jaw: 0.2, rx: -1.15, ry: 1.26, rz: 1.09, re: -1.7, rb: -2.91, ra: 1.39, rr: -0.15, lx: -0.48, ly: 0, lz: 0.87, le: -1.13 }, UP),
      stance({ lean: 0.72, tip: 0.14, twist: 0.2, turn: 0.1, crouch: 0.1, fwd: 0.14, z0: 0.4, z1: -0.4, hx: 0.8, hy: 0, jaw: 0.6, rx: 0.51, ry: 0.64, rz: 1.03, re: -1.56, rb: -3.65, ra: 0.81, rr: 1.58, lx: -0.1, ly: -0.39, lz: 1.26, le: -1.69 }, UP), { swing: 0.12, late: 0, past: 0.04, hold: 0.56, back: 0.6 },
    ],
    rockthrow: [high, cast, { swing: 0.16, late: 0, past: 0.05, hold: 0.34, back: 0.7 }],
    // His knee comes up to his belly, and all of that weight comes down after it.
    stomp: [
      stance({ lean: -0.18, tip: -0.06, twist: 0.2, turn: 0.1, side: -0.12, crouch: 0, x0: -0.02, z0: 0, z1: 0.3, x1: 0.12, u1: 0.4, hx: -0.14, hy: -0.1, jaw: 0.3, rx: -0.76, ry: -0.41, rz: 1.6, re: -2.15, rb: -2.7, ra: 0.91, rr: -0.11, lx: -0.11, ly: -0.51, lz: 1.59, le: -1.44 }, UP),
      stance({ lean: 0.44, tip: 0.16, twist: -0.06, turn: -0.06, crouch: 0.26, fwd: 0.04, x0: -0.14, z0: -0.2, z1: 0.36, x1: 0.14, u1: 0, hx: -0.1, jaw: 0.7, rx: -0.95, ry: -0.25, rz: 0.88, re: -2.13, rb: -2.93, ra: 0.27, rr: 0.11, lx: 0.26, ly: -0.4, lz: 0.82, le: -1.28 }, UP), { swing: 0.16, late: 0.02, past: 0.04, hold: 0.42, back: 0.7 },
    ],
    // He shoves the crown up off his brow; then he goes down with a hand on his knee, and looks.
    gaze: [
      stance({ lean: -0.26, tip: -0.06, twist: 0.1, turn: 0.04, crouch: 0.04, z0: 0.2, z1: -0.2, hx: -0.26, hy: 0, jaw: 0.1, rx: -1.13, ry: -0.18, rz: 0.25, re: -2.16, rb: -2.4, ra: 0.5, rr: 0.67, lx: -1.42, ly: 0.95, lz: 1.03, le: -1.26 }, UP),
      stance({ lean: 0.6, tip: 0.16, twist: 0.1, turn: 0.04, crouch: 0.18, z0: 0.4, z1: -0.34, hx: -0.02, hy: -0.1, jaw: 0.8, rx: -1.08, ry: -0.18, rz: 0.22, re: -2.12, rb: -2.71, ra: 0.4, rr: 0.43, lx: 0.19, ly: 0.63, lz: 1.42, le: -1.24 }, UP), { swing: 0.16, late: 0, past: 0.03, hold: 0.86, back: 0.6 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.36, turn: 0.14, crouch: 0.12, z0: 0.2, z1: -0.36, hx: 0.22, hy: 0.2, jaw: 0.4, rx: -0.29, ry: -0.27, rz: 0.63, re: -0.79, rb: -2.61, ra: 0.75, rr: -0.64, lx: -0.83, ly: 1.2, lz: 0.65, le: -1.3 }, UP),
  beat: { breaths: 1.2, every: 6, slouch: 0.04 },
  fall: { way: -1, flat: 0.5, knees: 1.5, down: 2.1, settle: sit, pose: (over) => ({ hx: lerp(0.3, 0.1, over), armL: [lerp(0.2, 0.86, over), 0, -lerp(0.52, 1.1, over)], armR: [lerp(-0.2, 0.8, over), 0, lerp(0.6, 1.25, over)], el: lerp(-0.4, -0.2, over), er: lerp(-0.7, -0.1, over) }), drop: { from: 0.3, to: [1.6, 0.6], turn: -0.6, over: 0, long: 0.6 } },
  each, fallen,
};

/** What a stroke with only a top and an end to it cannot say: the three parts of the throw, and how he runs. For `track` of poseMan. */
export function urgothTrack(stand, s, wind, blow) {
  if (blow === 'rockthrow' && s < 0) return heave(stand, [tear, high, cast], clamp(1 + s / wind, 0, 1));
  if (blow === 'charge' && s > -0.06 && s < 0.56) return strides(strokePose(stand, URGOTH_KIND.blows.charge, s, wind), s, ramp(-0.06, 0.02, s) * (1 - ramp(0.46, 0.56, s)), { rate: 17 });
  return null;
}

const bodyOf = (m) => (m.urgoth ||= { rage: 0, held: 0, sag: { x: 0, v: 0 }, sway: { x: 0, v: 0 }, slip: { x: 0, v: 0 } });
const raging = (m) => m.enraged || m.hp < m.maxHp / 2;
const habitOf = (m, n) => (m.fighting?.one === URGOTH_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
const _m = new THREE.Matrix4();
const _n = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0);
const PALM = 2.4 * U;

/** The haunch: at his belt, or in his fist by the bone of it with the meat toward his mouth. */
function serve(m, dt, u) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  B.held += ((habitOf(m, 0) > 0.4 && u > 0.3 && u < 0.76 ? 1 : 0) - B.held) * soon(dt, 13);
  if (B.held < 0.004) return;
  // Everything in the hips' own terms: where the fist is, and where his mouth is from there.
  _n.copy(placeOf(p.hip, root, _m)).invert();
  _v.set(0, -PALM, 0).applyMatrix4(placeOf(p.handL, root, _m).premultiply(_n));
  _w.set(0, 0.6 * U, 9 * U).applyMatrix4(placeOf(p.head, root, _m).premultiply(_n)).sub(_v).normalize();
  _q.setFromUnitVectors(DOWN, _w);
  p.meat.quaternion.slerp(_q, B.held * lifted(u));
  p.meat.position.set(...URGOTH_AT.meat).multiplyScalar(U).lerp(_v, B.held);
}

/** His belly and his crown are the last of him to hear of anything. */
function heaves(m, dt, C, s, blow) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const high = p.hip.position.y + p.hip.parent.position.y;
  const round = p.body.rotation.y + p.hip.rotation.y;
  B.high ??= B.sag.x = high;
  B.round ??= B.sway.x = round;
  const slap = habitOf(m, 3) * ([0.36, 0.47].some((q) => C.into > q && C.into < q + 0.012) ? 1 : 0);
  B.sag.v -= slap * 0.12;
  // However fast he moves it goes no further than his belt lets it.
  const down = clamp(spring(B.sag, high, 130, 6.5, dt) - high, -2.4 * U, 1.8 * U);
  B.sag.x = high + down;
  const side = clamp(spring(B.sway, round, 90, 6, dt) - round, -0.22, 0.22);
  B.sway.x = round + side;
  const breath = (C.breath || 0) * 0.014;
  p.gut.position.set(URGOTH_AT.gut[0] * U + side * 5 * U, URGOTH_AT.gut[1] * U + down * 0.8, URGOTH_AT.gut[2] * U);
  // It hangs: bent over, he bends round it.
  p.gut.rotation.set(-down * 1.6 - 0.62 * clamp(p.body.rotation.x + p.hip.rotation.x, -0.2, 0.9), side * 0.8, side * 0.2);
  p.gut.scale.set(1 + breath, 1 - 0.3 * breath, 1 + 1.6 * breath);
  // The crown sits on a head too small for it: it nods after every blow, and he has to put it straight.
  const land = s != null && s > 0 && s < 0.3 && blow !== 'gaze' ? sin((s / 0.3) * PI) : 0;
  const tilt = spring(B.slip, clamp(-p.head.rotation.x * 0.2 + down * 2.2, -0.12, 0.12) + 0.2 * land - (blow === 'gaze' && s != null ? 0.3 * ramp(-0.8, -0.3, s) * (1 - ramp(0.8, 1.2, s)) : 0), 60, 6, dt);
  const slip = habitOf(m, 2) * slipped(C.into);
  p.crown.rotation.set(tilt + 0.3 * slip, side * 0.5, -0.1 * slip);
  p.crown.position.set(URGOTH_AT.crown[0] * U, (URGOTH_AT.crown[1] + 1.4 * land - 1.4 * slip) * U, URGOTH_AT.crown[2] * U);
}

function each(m, dt, C, s, wind, blow) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const [fb, lr] = hangings(m, dt, C);
  const lean = p.hip.rotation.x + p.body.rotation.x;
  const rush = s != null && blow === 'charge' ? ramp(-0.05, 0.1, s) * (1 - ramp(0.5, 0.8, s)) : 0;
  for (const L of m.model.walk.legs) L.held = rush;
  watch(m, dt, C, s, wind, { hk: max(C.hk, m.state === 'stagger' ? 1 : 0), lid: blow === 'gaze' && s != null && s < -0.12 ? 0.9 * ramp(-wind, -wind * 0.6, s) : 0 });
  heaves(m, dt, C, s, blow);
  swing(m, 'cape', p.cape, dt, { x: min(0.9 - lean, 0.03 - lean * 0.85 + max(0, fb) * 0.7 + 0.6 * rush), z: lr * 0.4, stiff: 30, damp: 6 });
  swing(m, 'stirrup', p.stirrup, dt, { x: clamp(-lean - p.capR.rotation.x + fb * 1.3, -1.2, 0.7), z: clamp(-p.capR.rotation.z + lr, -0.3, 0.8), stiff: 60, damp: 2.4 });
  p.meat.position.set(...URGOTH_AT.meat).multiplyScalar(U);
  dangle(m, 'meat', dt, fb, lr);
  serve(m, dt, C.into);
  // From half his strength on it burns; and before the gaze it goes up like a hearth with the door opened.
  B.rage += ((raging(m) ? 1 : 0) - B.rage) * soon(dt, 1.4);
  const open = blow === 'gaze' && s != null ? ramp(-wind * 0.5, 0, s) * (1 - ramp(0.7, 1.1, s)) : 0;
  const fire = max(B.rage * 0.7, open);
  p.blaze.visible = fire > 0.02;
  const lick = clock(m) * 11;
  p.blaze.scale.set(fire * (0.92 + 0.08 * sin(lick * 1.3)), fire * (0.8 + 0.5 * open + 0.16 * sin(lick) + 0.08 * sin(lick * 2.7)), fire);
  p.blaze.rotation.set(-p.eye.rotation.x - 0.5 * lean - p.head.rotation.x, 0, 0.1 * sin(lick * 0.7));
  lit(m.model, 0.92 + 0.5 * open + 0.12 * B.rage * sin(lick));
  carryBlock(m, s != null && s < 0 && blow === 'rockthrow' ? clamp(1 + s / wind, 0, 1) : null, B, { r: URGOTH_AT.block * U, size: 1.35, palm: PALM });
}

/** What of him can come down on the floor as he sits and as he lies: the middle of each piece, and how round it is. */
const touching = (p, legs) => [
  ...legs.flatMap((L) => [[L.knee, 0, 0.4, 0, 4.2], [L.knee, 0, -6, -1, 3.6], [L.foot, 0, -1.4, -1.6, 1.8]]),
  [p.hip, -5, -1.4, -2, 5.6], [p.hip, 5, -1.4, -2, 5.6], ...[-6, 6].flatMap((x) => [[p.body, x, 4, -4, 5.4], [p.body, x, 13, -5, 5.2]]), [p.head, 0, 7, -2, 6],
].map(([o, ...at]) => [o, ...at.map((v) => v * U)]);
const HIGH = 9;
const SIT = [new THREE.Euler(-1.42, 0, -0.26), new THREE.Euler(-1.5, 0, 0.3)].map((e) => new THREE.Quaternion().setFromEuler(e));
const BENT = [0.34, 0.16].map((x) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, 0)));
const FLAT = new THREE.Quaternion();
/** His legs go out from under him and he sits down on the floor of his own hall; then the rest of him goes over, and his heels come down last. */
function sit(m, dt, u, over) {
  const { root, walk: W, parts: p } = m.model;
  const k = ramp(0.08, 0.56, u) ** 1.6;
  const up = k * (1 - ramp(0.8, 1, over) * ramp(1.96, 2.3, u));
  W.legs.forEach((L, i) => {
    L.hip.quaternion.slerp(SIT[i], up);
    L.knee.quaternion.slerp(BENT[i], up);
    L.foot.quaternion.slerp(FLAT, up);
  });
  const loose = ramp(1.98, 2.36, u);
  if (loose > 0) W.legs.forEach((L, i) => {
    L.hip.rotation.x = lerp(L.hip.rotation.x, LIES[i][0], loose);
    L.knee.rotation.x = lerp(L.knee.rotation.x, LIES[i][1], loose);
  });
  const B = bodyOf(m);
  B.balls ||= touching(p, W.legs);
  root.position.y -= (HIGH - under(m.obj, B.balls, HIGH)) * k;
}

/** When the haunch comes off his belt, seconds from his death: before he is sitting on it. */
const HAUNCH = 0.24;
/** How his legs lie once he does: down from his great back to the floor, the one bent more than the other. */
const LIES = [[0.3, 0.16], [0.12, 0.5]];

function fallen(m, dt, u, { over }) {
  const { parts: p } = m.model;
  const side = m.deadSide || 1;
  const B = bodyOf(m);
  close(m, dt, u);
  p.boulder.visible = false;
  B.rage *= 1 - soon(dt, 2.4);
  p.blaze.visible = B.rage > 0.03;
  p.blaze.scale.setScalar(max(0.01, 0.7 * B.rage));
  lit(m.model, max(0.12, 0.92 * (1 - ramp(0.7, 2.2, u)) * (1 + 0.2 * sin(u * 16))));
  for (const cap of ['L', 'R']) p[`cap${cap}`].quaternion.identity().slerp(p[`arm${cap}`].quaternion, lerp(0.36, 0.2, over));
  // He sits, and his belly goes on sitting; he lies down, and it does it again.
  const sat = ramp(0.2, 0.56, u);
  p.skirts.scale.set(1 + 0.1 * sat, 1 - lerp(0.52, 0.3, over) * sat, 1 + 0.14 * sat - 0.36 * over);
  const shook = [[0.56, 1], [2.06, 1.3]].reduce((a, [at, k]) => a + (u > at ? k * Math.exp(-(u - at) * 4.2) * sin((u - at) * 17) : 0), 0);
  p.gut.position.set(0, (URGOTH_AT.gut[1] - 1.7 * shook * (1 - over)) * U, (URGOTH_AT.gut[2] - 1.5 * shook * over) * U);
  p.gut.rotation.set(0.06 * shook, 0, 0);
  p.gut.scale.setScalar(1);
  const k = soon(dt, 8);
  p.cape.rotation.x += (0.12 * (1 - over) + 0.3 * ramp(0.3, 0.6, u) * (1 - over) - p.cape.rotation.x) * k;
  p.cape.rotation.z += (0 - p.cape.rotation.z) * k;
  p.stirrup.rotation.x += (1.2 * over - p.stirrup.rotation.x) * k;
  if (u < HAUNCH) p.meat.position.set(...URGOTH_AT.meat).multiplyScalar(U);
  // The arrows in his back break off under him.
  p.arrows.scale.z = lerp(1, 0.42, ramp(0.3, 0.85, over));
  p.cape.scale.z = lerp(1, 0.8, over);
  // The jolt puts his crown down over his eye; it is off him by the time he goes over.
  if (u < 1.2) {
    const down = ramp(0.52, 0.64, u);
    p.crown.rotation.set(0.42 * down, 0, 0.12 * side * down);
    p.crown.position.set(URGOTH_AT.crown[0] * U, (URGOTH_AT.crown[1] - 2.6 * down) * U, (URGOTH_AT.crown[2] + 1.6 * down) * U);
  }
  m.lets ||= [
    { o: p.crown, at: 1.2, v: [0.9 * side, 0.7, 1.5], spin: [5, 1.5, -3 * side], lie: 'top', big: true, bounce: 0.36 },
    { o: p.meat, at: HAUNCH, v: [-0.7, 0.8, 1.1], spin: [6, 1, 4], lie: 'long', big: true, bounce: 0.3 },
  ];
  fallApart(m, u, m.lets, (q, hard) => { if (q.o === p.crown && hard > 0.9) { q.o.getWorldPosition(_v); m.game?.fx?.dust?.(_v.x, m.y, _v.z, 6, 1.8, OGRE.dust); } });
}

const LOOK = {
  kind: URGOTH_KIND, at: URGOTH_AT, bones: KING_BONES, held: 'oak', skirts: 'skirts', skirtTop: -1, edge: URGOTH_AT.oak, weapon: { grip: -0.24, palm: 0.02, out: 0.8, span: [-0.44, -0.16] }, hem: { stiff: 60, damp: 7, wide: 0.2 },
  cloths: { cape: { top: -3, wide: 0.5, stiff: 26, damp: 6, behind: true } },
  gait: { stride: 0.95, lift: 0.13, swing: 0.7 },
  extra(p, hang) {
    p.gut = hang(p.body, URGOTH_AT.gut, 'gut');
    p.arrows = hang(p.body, [0, 0, 0], 'arrows');
    p.cape = hang(p.body, URGOTH_AT.cape, 'cape');
    p.capL = hang(p.body, URGOTH_AT.skull, 'skull');
    p.capR = hang(p.body, URGOTH_AT.saddle, 'saddle');
    p.stirrup = hang(p.capR, URGOTH_AT.stirrup, 'stirrup');
    p.meat = hang(p.hip, URGOTH_AT.meat, 'meat');
    p.crown = hang(p.head, URGOTH_AT.crown, 'crown');
    p.blaze = hang(p.eye, [0, 0, 0], 'blaze');
    p.blaze.visible = false;
    p.boulder = hang(p.hip.parent, [0, 22, 0], 'boulder');
    p.boulder.visible = false;
  },
};

export function buildCyclopsKing() {
  const model = buildCyclops(cyclopsKingForm(), LOOK);
  // Every one of his attacks is a stand he takes: his feet go where it has them.
  model.walk.busy = /wind|clubfall|clubsweep|charge|rockthrow|stomp|gaze|tantrum|recover|stagger/;
  return model;
}
