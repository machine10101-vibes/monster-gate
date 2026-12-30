import { DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { HELL } from '../data/pitTyrant.js';
import { toonMaterial } from '../engine/materials.js';
import { clamp, lerp, ramp, smooth, soon, spring, under } from './beastMoves.js';
import { flares, lights, plants, turned } from './bossFire.js';
import { drapeWing, hangWings, holdWing, wingBetween } from './dragonSail.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { placeOf, reachTo, strokePose } from './fighterMoves.js';
import { buildMan, stance } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { BALL, BOSS_R, PIT_R, RACK, ROOTS, SEAL, SHARDS, SWORD, TAIL, TYRANT_AT, TYRANT_BONES, TYRANT_U, WINGS, pitTyrantForm } from './pitTyrantForm.js';
import { mix, strides } from './tornBlock.js';

/**
 * How Malzagoth, the Pit Tyrant, goes about it (his body is src/entities/pitTyrantForm.js, what each attack does
 * src/entities/pitTyrantAI.js). He wears the Seal that was put over him, and it is still trying: as he winds up, its letters light
 * one after another, and when the last of them is lit he strikes. His wings are shut behind him as he goes about his
 * hall, up over him as he hunts, and wide when he means to be looked at. Left alone he follows the letters round with
 * a claw until they burn him, shakes his wings out, takes fire from between his horns to whet his sword with, and leans on it and yawns.
 * When he is beaten he goes down on one knee, and then on both, and the fire between his horns goes out; and the Seal, which
 * has waited nine hundred years for it, comes off his neck and shuts over him. It does not quite shut: his sword is in the crack.
 */
const { sin, cos, max, min, abs, floor, PI } = Math;
const U = TYRANT_U;

const CALM = stance({ lean: 0.16, twist: 0.06, turn: 0.04, crouch: 0.03, rx: -0.14, ry: 0.09, rz: 0.37, re: -0.81, rb: -1.66, lx: 0.12, ly: 0.33, lz: 0.39, le: -0.70, x0: -0.06, z0: 0.08, x1: 0.06, z1: -0.08, hx: 0.04, ra: 0.11, rr: 0.63 });
const UP = stance({ lean: 0.3, twist: 0.3, turn: 0.12, crouch: 0.08, rx: 0.80, ry: -0.09, rz: 1.06, re: -1.25, rb: -0.14, lx: -0.70, ly: -0.34, lz: 0.57, le: -1.50, x0: -0.08, z0: 0.24, x1: 0.1, z1: -0.24, hx: -0.12, hy: -0.2, ra: -0.18, rr: 0.37 }, CALM);

/* Brimstone, drawn out of the air over his palm, and thrown. */
const calls = stance({ lean: -0.04, tip: -0.04, twist: -0.34, turn: -0.16, crouch: 0.03, z0: 0.22, z1: -0.2, hx: -0.36, hy: -0.3, jaw: 0.3, rx: 1.39, rz: 0.87, re: -0.89, rb: -3.17, lx: -2.14, ly: 0.31, lz: 0.05, le: -0.97, ry: -0.34, ra: -0.05, rr: 0.80 }, UP);
const hurls = stance({ lean: 0.5, tip: 0.14, twist: 0.7, turn: 0.34, crouch: 0.18, fwd: 0.08, z0: 0.46, z1: -0.34, hx: -0.14, hy: -0.4, jaw: 0.6, rx: 0.82, rz: 1.40, re: -0.57, rb: -2.82, lx: -2.12, ly: -0.58, lz: 0.53, le: -0.40, ry: -0.37, ra: 0.60, rr: 0.28 }, UP);

/* What he gets up to by himself, by how far into it he is, 0 to 1. */
/** Round the letters with a claw: it is on the first, on the last; and that is when they burn him. */
const READS = [0.28, 0.6, 0.64];
const reads = (u) => ramp(READS[0], READS[1], u);
const burnt = (u) => ramp(READS[1], READS[1] + 0.02, u) * (1 - ramp(READS[2] + 0.06, 0.9, u));
/** His wings out, shaken, and shut. */
const SHAKES = [0.3, 0.42, 0.72, 0.86];
const thrown = (u) => ramp(SHAKES[0], SHAKES[1], u) * (1 - ramp(SHAKES[2], SHAKES[3], u));
/** His hand is at the fire between his horns, at the guard, and at the point. */
const WHETS = [0.24, 0.34, 0.46, 0.68, 0.76];
/** He opens his mouth, and shuts it. */
const YAWNS = [0.36, 0.5, 0.66, 0.74];
const yawns = (u) => ramp(YAWNS[0], YAWNS[1], u) * (1 - ramp(YAWNS[2], YAWNS[3], u));

export const TYRANT_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.5, twist: 0.2, turn: 0.06, crouch: 0.08, hx: -0.24 },
  habits: [
    (C) => { const b = burnt(C.into); const k = reads(C.into); return { lean: 0.12 - 0.1 * b, twist: 0.1, lx: lerp(-0.7, 0.1, b), ly: 0.2, lz: lerp(0.4, 0.9, b), le: lerp(-1.2, -1.3, b), hx: lerp(0.52, -0.16, b), hy: 0.12 * sin(k * 7) * (1 - b), hz: 0.12 * (1 - b), jaw: 0.4 * b }; },
    (C) => { const k = thrown(C.into); const w = ramp(0.1, 0.28, C.into) * (1 - ramp(SHAKES[0], SHAKES[0] + 0.05, C.into)); return { lean: 0.16 + 0.24 * w - 0.32 * k, crouch: 0.03 + 0.1 * w, rx: lerp(-0.3, 0.2, k), rz: lerp(0.3, 0.9, k), lx: lerp(0.1, 0.2, k), lz: lerp(0.4, 1.1, k), le: -0.6, hx: 0.24 * w - 0.4 * k, hz: 0.16 * k * sin(C.into * 90), jaw: 0.5 * k, twist: 0.05 * k * sin(C.into * 110) }; },
    (C) => { const k = ramp(WHETS[1], WHETS[2], C.into); return { lean: 0.1, twist: 0.24 * k, rx: -0.4, ry: -0.59, rz: 0.2, re: -1.12, rb: -0.83, ra: -0.28, rr: -0.72, lx: -1.6, ly: 0.2, lz: 0.4, le: -1.2, hx: 0.12, hy: 0.4 * k, jaw: 0.12 * k }; },
    (C) => { const k = yawns(C.into); return { lean: 0.26 - 0.22 * k, crouch: 0.08, twist: 0, turn: 0, rx: -1.4, ry: -0.25, rz: -0.49, re: -0.34, rb: 1.7, ra: -0.09, rr: -0.92, two: 1, lx: -1.2, ly: 0.4, lz: -0.2, le: -0.7, hx: 0.14 - 0.5 * k, hz: 0.1 * k, jaw: k }; },
  ],
  blows: {
    // From over his crown, edge first, to the floor two strides ahead of him.
    hellcleave: [
      stance({ lean: -0.12, tip: -0.06, twist: 0.36, turn: 0.14, crouch: 0.02, z0: 0.24, z1: -0.24, hx: -0.16, hy: -0.3, jaw: 0.4, rx: -3.01, ry: -0.12, rz: -0.23, re: -0.10, rb: -2.74, lx: -0.98, ly: -0.08, lz: 0.48, le: -0.88, ra: 0.29, rr: 0.42 }, UP),
      stance({ lean: 0.66, tip: 0.16, twist: -0.16, turn: -0.06, crouch: 0.22, fwd: 0.08, z0: 0.46, z1: -0.34, hx: -0.3, jaw: 0.8, rx: -0.76, ry: -0.40, rz: -0.41, re: -0.83, rb: 0.56, lx: 0.48, ly: -0.53, lz: 0.76, le: -1.21, ra: 0.35, rr: -0.07 }, UP), { swing: 0.18, late: 0.02, past: 0.03, hold: 0.36, back: 0.7 },
    ],
    reaping: [
      stance({ lean: 0.25, tip: -0.03, twist: 0.75, turn: 0.45, crouch: 0.14, fwd: -0.11, z0: 0.34, z1: -0.28, hy: -0.7, hx: -0.04, jaw: 0.3, rx: 0.52, ry: 0.52, rz: 0.09, re: -0.70, rb: 0.17, lx: -0.74, ly: -0.22, lz: 0.02, le: -1.19, ra: 0.30, rr: -0.84 }, UP),
      stance({ lean: 0.59, tip: 0.02, twist: -0.38, turn: -0.45, crouch: 0.18, fwd: -0.09, z0: 0.1, z1: 0.3, hy: 0.3, hx: -0.1, jaw: 0.7, rx: -0.86, ry: -0.56, rz: 0.14, re: -0.66, rb: 0.17, lx: 0.81, ly: -0.33, lz: 1.02, le: -1.09, ra: -0.61, rr: -1.55 }, UP), { swing: 0.24, late: 0.04, past: 0.16, hold: 0.32, back: 0.7 },
    ],
    // Down behind his horns, and the sword out behind him.
    wingrush: [
      stance({ lean: 0.5, tip: 0.12, twist: 0.2, turn: 0.1, crouch: 0.22, fwd: -0.14, z0: 0.34, z1: -0.3, hx: -0.1, jaw: 0.3, rx: 1.37, rz: 1.37, re: -1.16, rb: -2.97, lx: -0.81, ly: 0.34, lz: 0.55, le: -0.10, ry: -0.02, ra: 0.31, rr: 1.55 }, UP),
      stance({ lean: 0.9, tip: 0.24, twist: 0.2, turn: 0.06, crouch: 0.14, fwd: 0.14, z0: 0.4, z1: -0.4, hx: 0.1, jaw: 0.8, rx: 0.97, rz: 0.76, re: -0.41, rb: -2.70, lx: 0.48, ly: -0.10, lz: 0.54, le: -0.10, ry: -0.41, ra: 0.60, rr: 0.72 }, UP), { swing: 0.12, late: 0, past: 0.04, hold: 0.56, back: 0.7 },
    ],
    doomfall: [calls, hurls, { swing: 0.16, late: 0, past: 0.05, hold: 0.32, back: 0.7 }],
    // A hoof up, and every wing he has; and then the hoof comes down.
    hoofquake: [
      stance({ lean: -0.16, tip: -0.06, twist: 0.1, turn: 0.06, crouch: 0, side: 0.12, x0: -0.1, z0: 0.36, u0: 0.62, x1: 0.02, z1: -0.1, hx: -0.3, jaw: 0.5, rx: -1.22, rz: 1.15, re: -1.53, rb: -1.47, lx: -3.00, lz: 1.15, le: -0.39, ry: 0.18, ra: 0.43, rr: 0.58, ly: -0.45 }, UP),
      stance({ lean: 0.5, tip: 0.14, twist: 0.16, turn: 0.1, crouch: 0.24, z0: 0.4, u0: 0, z1: -0.3, hx: -0.34, jaw: 0.9, rx: 1.02, rz: 1.20, re: -0.65, rb: -2.70, lx: 1.20, lz: 1.38, le: -1.13, ry: -0.18, ra: 0.36, rr: 1.03, ly: 0.06 }, UP), { swing: 0.14, late: 0, past: 0.03, hold: 0.42, back: 0.7 },
    ],
    // His chest fills; and he breathes.
    hellbreath: [
      stance({ lean: -0.26, tip: -0.08, twist: 0, turn: 0, crouch: 0.02, z0: 0.2, z1: -0.2, hx: -0.44, jaw: 0.2, rx: 1.20, rz: 0.95, re: -0.81, rb: -2.62, lx: 1.18, lz: 0.94, le: -1.26, ry: 0.10, ra: 0.02, rr: 0.26, ly: -0.29 }, UP),
      stance({ lean: 0.62, tip: 0.18, twist: 0, turn: 0, crouch: 0.16, fwd: 0.06, z0: 0.36, z1: -0.3, hx: -0.5, jaw: 1, rx: 1.38, rz: 0.84, re: -0.27, rb: -2.54, lx: 1.17, lz: 0.94, le: -0.10, ry: -0.70, ra: 0.60, rr: 0.40, ly: 0.63 }, UP), { swing: 0.18, late: 0, past: 0.05, hold: 0.86, back: 0.7 },
    ],
  },
  stagger: stance({ lean: -0.24, twist: 0.3, turn: 0.14, crouch: 0.12, z0: 0.2, z1: -0.36, hx: 0.24, hy: 0.24, jaw: 0.5, lx: -0.41, lz: 0.87, le: -1.40, rx: 0.77, ry: 0.05, rz: 1.29, re: -1.16, rb: -2.89, ra: 0.50, rr: -0.05, ly: 0.12 }, UP),
  beat: { breaths: 0.9, every: 7.2, slouch: 0.04 },
  each(m, dt, C, s, wind, blow) {
    const rush = s != null && blow === 'wingrush' ? ramp(-0.05, 0.1, s) * (1 - ramp(0.5, 0.8, s)) : 0;
    for (const L of m.model.walk.legs) L.held = rush * (1 - ramp(0.38, 0.48, s ?? 0));
    const c = dive(m);
    m.model.fighter.weapon.sunk = max(LEANS * habitOf(m, 3), c == null ? 0 : 0.34 * ramp(0.76, 0.85, c) * (1 - ramp(1.5, 1.8, c)));
    hands(m, C);
    burn(m, dt, C, s, wind, blow, c);
    wings(m, dt, C, s, wind, blow, c);
    tail(m, dt, C, s, wind, blow, c);
    holds(m, C, s, wind, blow);
    sheds(m, dt, C, s, wind, blow, c, rush);
    gathers(m);
  },
};
/** What he wears hangs almost to his hooves: as he gets down it lies in folds on the floor, not in it. */
const HEM = [22.4, 9.6];
function gathers({ model }) {
  const { skirts } = model.parts;
  skirts.scale.y = 1;
  const e = placeOf(skirts, model.root, _m).elements;
  skirts.scale.y = clamp((e[13] - (HEM[1] * abs(e[9]) + 0.4) * U) / (HEM[0] * U * max(0.2, e[5])), 0.35, 1);
}
/** How far into the floor the point of it is, while he leans on it. */
const LEANS = 0.62;

/** Down with his wings back, up, and down again on whoever he was looking at, the sword under him (pittyrant of src/data/bossSpecials.js). */
const crouch = stance({ lean: 0.66, tip: 0.18, twist: 0.1, turn: 0.04, crouch: 0.32, z0: 0.24, z1: -0.24, hx: -0.44, jaw: 0.3, rx: 1.37, rz: 1.11, re: -0.20, rb: -2.74, lx: -0.47, lz: 0.40, le: -1.00, ry: -0.37, ra: 0.59, rr: 0.34, ly: 0.12 }, UP);
const fly = stance({ lean: -0.1, tip: 0, twist: 0, turn: 0, crouch: 0, z0: 0.2, u0: 0.3, z1: -0.2, u1: 0.12, hx: 0.3, jaw: 0.6, two: 1, rx: -2.69, ry: -0.22, rz: -0.24, re: -0.10, rb: 1.32, lx: -2.6, lz: 0, le: -0.6, ra: 0.32, rr: 0.69 }, UP);
const stab = stance({ lean: 0.36, tip: 0.1, twist: 0, turn: 0, crouch: 0.02, z0: 0.24, u0: 0.24, z1: -0.24, u1: 0.12, hx: 0.3, jaw: 1, two: 1, rx: -1.73, ry: -0.44, rz: -0.12, re: -0.96, rb: 1.60, lx: -1.6, lz: -0.2, le: -0.8, ra: -0.06, rr: 0.67 }, UP);
const land = stance({ lean: 0.7, tip: 0.18, twist: 0, turn: 0, crouch: 0.34, z0: 0.4, z1: -0.34, u0: 0, u1: 0, hx: -0.2, jaw: 0.8, two: 1, rx: -2.29, ry: -0.50, rz: -0.10, re: -0.93, rb: 1.59, lx: -1.3, lz: -0.2, le: -0.6, ra: -0.16, rr: 0.40 }, UP);
export const HELLFALL = () => [[-1.1, null], [-0.5, crouch], [-0.03, crouch], [0.14, fly, 'out'], [0.54, fly], [0.74, stab, 'in'], [0.85, land, 'in'], [1.45, land], [2.2, null]];

/** What a stroke with only a top and an end to it cannot say: how long he holds the brimstone up, and how he runs. For `track` of poseMan. */
export const THROWN = 0.72;
export function tyrantTrack(stand, s, wind, blow) {
  if (blow === 'doomfall' && s < 0) {
    const k = clamp(1 + s / wind, 0, 1);
    return k < 0.6 ? mix(stand, calls, ramp(0, 0.36, k)) : mix(calls, hurls, clamp((k - 0.62) / 0.14, 0, 1) ** 2);
  }
  if (blow === 'wingrush' && s > -0.06 && s < 0.56) return strides(strokePose(stand, TYRANT_KIND.blows.wingrush, s, wind), s, ramp(-0.06, 0.02, s) * (1 - ramp(0.46, 0.56, s)), { rate: 18, long: 0.4, high: 0.3 });
  return null;
}

/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === TYRANT_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const bodyOf = (m) => (m.malzagoth ||= { k: 0.8, crown: 0.8, blade: 0.8, whet: 0, rage: raging(m) ? 1 : 0, runes: SEALED.map(() => 0.3), wing: { ...WING_SHUT }, flap: { x: 0, v: 0 }, tail: { x: 0, v: 0 } });
/** The attack that is his alone: seconds from the moment he leaves the floor, or null. */
const dive = (m) => (m.special && !m.special.broken ? m.special.s : null);

const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _v = new Vector3();
const _u = new Vector3();
const _w = new Vector3();

/* ------------------------------------------------------------ his left hand ------------------------------------------------------------ */

/** The end of his first claw, from his wrist; and how far below it his palm is. */
const CLAW = new Vector3(3, -10.6, -1.3).multiplyScalar(U);
const FROM = CLAW.clone().normalize();
const PALM = 3 * U;
const toChest = (m, v) => v.applyMatrix4(_n.copy(placeOf(m.model.body, m.model.root, _m)).invert());
function hands(m, C) {
  const { parts: p } = m.model;
  const u = C.into;
  const read = habitOf(m, 0) * (1 - burnt(u));
  if (read > 0) {
    // Round it with the end of one claw. His wrist stands off to his own side, and bends to it.
    const at = -1 + reads(u) * 7;
    p.boss.updateWorldMatrix(true, false);
    _v.set(sin(at) * 2.2 * U, (1.3 + 0.3 * sin(u * 80)) * U, cos(at) * 2.2 * U).applyMatrix4(placeOf(p.boss, m.model.root, _m));
    _w.set(-0.9, 0.35, 0.36).normalize();
    reachTo(m.model, toChest(m, _u.copy(_v).addScaledVector(_w, CLAW.length())), read, -0.6);
    _q.setFromRotationMatrix(_n.extractRotation(placeOf(p.elbowL, m.model.root, _m))).invert();
    p.handL.quaternion.slerp(_r.setFromUnitVectors(FROM, _w.negate().applyQuaternion(_q)), read);
  }
  const whet = habitOf(m, 2);
  if (whet > 0) {
    // In the fire, and then along the blade from the guard of it to the point.
    const go = ramp(WHETS[1], WHETS[2], u);
    _v.set(-2 * U, 8 * U, 2 * U).applyMatrix4(placeOf(p.head, m.model.root, _m));
    _w.set(-1.6 * U, lerp(13, 32, ramp(WHETS[2], WHETS[3], u)) * U, 0).applyMatrix4(placeOf(p.hand, m.model.root, _m));
    reachTo(m.model, toChest(m, _v.lerp(_w, go)), whet * ramp(0.08, WHETS[0], u) * (1 - ramp(WHETS[3] + 0.01, WHETS[4], u)), 0.4, PALM);
  }
}

/* ------------------------------------------------------------ what burns ------------------------------------------------------------ */

/** The pieces of the Seal in the order their letters light, and last the one on his belt. */
const SEALED = [...SEAL.parts.map((_, i) => `shard${i}`), 'boss'];
const BELT = SEAL.parts.length;

function burn(m, dt, C, s, wind, blow, c) {
  const { fire, crown, forge, hem, glyphs, parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const up = m.man?.up || 0;
  const u = C.into;
  B.rage += ((raging(m) ? 1 : 0) - B.rage) * soon(dt, 1.6);
  const coil = s != null && s < 0 ? ramp(-wind, -0.05, s) : c != null && c < 0 ? ramp(-1.1, -0.05, c) : 0;
  const lands = max(s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s), c == null ? 0 : ramp(0.8, 0.85, c) * (1 - ramp(0.95, 1.7, c)));
  const breathes = s != null && blow === 'hellbreath' ? (s < 0 ? coil : 1 - ramp(0.7, 1.1, s)) : 0;
  const pulse = 0.08 * sin(T * (2.2 + 2 * B.rage));
  const white = clamp(max(0.5 * coil, lands, breathes), 0, 1);
  B.k += (0.78 + 0.16 * up + 0.18 * B.rage + 0.3 * coil + 0.4 * lands + 0.8 * breathes + 0.4 * habitOf(m, 3) * yawns(u) + 0.3 * clamp(C.hk, 0, 1) - B.k) * soon(dt, 12);
  lights(fire, B.k + pulse, white);
  B.crown += (0.7 + 0.24 * up + 0.4 * B.rage + 0.5 * coil + 0.4 * lands + 0.4 * breathes - 0.35 * habitOf(m, 2) * ramp(WHETS[1], WHETS[1] + 0.06, u) - B.crown) * soon(dt, 9);
  lights(crown, 0.8 + 0.2 * B.crown, clamp(B.crown - 1, 0, 0.6));
  flares(m, p.crown, 0.5 + 0.5 * B.crown, 0.78 + 0.22 * B.crown, 0, T);
  // What he has whetted it with stays in it a while.
  B.whet = max(B.whet - dt * 0.07, habitOf(m, 2) * ramp(WHETS[2], WHETS[3], u));
  const swings = s != null && /hellcleave|reaping/.test(blow) ? max(coil, lands) : c != null ? max(coil, lands, ramp(0, 0.1, c) * (1 - ramp(0.9, 1.4, c))) : 0;
  B.blade += (0.62 + 0.18 * up + 0.2 * B.rage + 0.4 * B.whet + 0.7 * swings - B.blade) * soon(dt, 14);
  lights(forge, B.blade + 0.06 * sin(T * 5.1) + 0.04 * sin(T * 13), clamp(swings + 0.4 * B.whet, 0, 1));
  lights(hem, 0.62 + 0.2 * up + 0.16 * B.rage + 0.3 * white + 0.1 * sin(T * 1.7) + 0.05 * sin(T * 7.3), 0);
  // The word lights a piece at a time as he winds up: when all of it is lit, it comes.
  const read = habitOf(m, 0) * (1 - ramp(0.86, 0.96, u));
  glyphs.forEach((mat, i) => {
    let to = 0.34 + 0.07 * sin(T * 0.9 + i * 1.1) + 0.1 * B.rage;
    if (coil > 0) to = max(to, 1.35 * ramp(i / 6.6, (i + 0.8) / 6.6, s != null ? 1 + s / wind : 1 + c / 1.1));
    to = max(to, 1.5 * lands, read * (i === BELT ? 1.1 * reads(u) : 0), read * 1.6 * ramp(READS[1] - 0.01, READS[1], u) * (1 - ramp(READS[2], 0.84, u)), 0.8 * clamp(C.hk, 0, 1));
    B.runes[i] += (to - B.runes[i]) * soon(dt, to > B.runes[i] ? 22 : 3.4);
    lights(mat, B.runes[i], clamp(B.runes[i] - 0.9, 0, 0.5));
  });
}

/* ------------------------------------------------------------ his wings and his tail ------------------------------------------------------------ */

/** Shut behind him; up over him; wide, for a hunter to look at; swept back, as he comes; and thrown down before him. */
export const WING_SHUT = { roll: 0, sweep: 0.12, raise: 0.5, fold: -1.42, hand: 2.94, bend: 0.36, tip: -0.12, spread: 0.36, curl: 0.06, billow: 0.1 };
const MANTLED = { roll: 0, sweep: -0.5, raise: 0.5, fold: -0.86, hand: 2.2, bend: 0.2, tip: -0.1, spread: 0.6, curl: -0.04, billow: 0.3 };
const WIDE = { roll: 0, sweep: -0.72, raise: 0.42, fold: 0.1, hand: 0.5, bend: 0.1, tip: 0.06, spread: 1, curl: 0, billow: 0.4 };
const HIGH = { roll: 0, sweep: -1.05, raise: 0.5, fold: -0.14, hand: 0.7, bend: 0.1, tip: 0.1, spread: 0.94, curl: 0.05, billow: 0.3 };
const SWEPT = { roll: 0, sweep: -0.36, raise: 1.12, fold: 0.1, hand: 0.4, bend: 0.12, tip: 0.1, spread: 0.7, curl: 0, billow: 0.2 };
const BEATEN = { roll: 0, sweep: 0.06, raise: -0.1, fold: 0.16, hand: 0.4, bend: -0.2, tip: -0.3, spread: 1, curl: -0.1, billow: 0.8 };
/** As he goes down the pit they are dragged up after him. */
const DRAGGED = { roll: 0, sweep: -1.45, raise: -0.02, fold: -0.06, hand: 0.1, bend: 0, tip: 0, spread: 0.1, curl: 0, billow: 0 };
/** What they do for each of his attacks: as he winds up, and as it lands. */
const WINGS_FOR = {
  hellcleave: [HIGH, SWEPT], reaping: [SWEPT, WIDE], wingrush: [HIGH, SWEPT], doomfall: [WIDE, SWEPT], hoofquake: [HIGH, BEATEN], hellbreath: [WIDE, HIGH],
};
const [_a, _b] = [{}, {}];

function wings(m, dt, C, s, wind, blow, c) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const up = m.man?.up || 0;
  let to = wingBetween(WING_SHUT, MANTLED, up, _a);
  let rate = 5;
  let shiver = 0;
  const go = (shape, k, fast) => { if (k > 0) { to = wingBetween(to, shape, k, to === _a ? _b : _a); rate = max(rate, fast); } };
  if (s != null && WINGS_FOR[blow]) {
    const [coil, end] = WINGS_FOR[blow];
    const back = 1 - ramp(0.5, 1.1, s);
    go(coil, ramp(-wind, -wind * 0.4, s) * back, 9);
    go(end, ramp(-0.12, 0.04, s) * back, 30);
    shiver = blow === 'hellbreath' && s > 0 ? 0.05 * back : s < 0 ? 0.02 * ramp(-wind * 0.4, 0, s) : 0;
  }
  if (c != null) {
    // Up behind him, one great beat, and out; he holds the air with them, and shuts them to drop.
    go(HIGH, ramp(-1, -0.4, c), 8);
    go(BEATEN, ramp(-0.04, 0.08, c) * (1 - ramp(0.16, 0.34, c)), 34);
    go(WIDE, ramp(0.2, 0.34, c), 20);
    go(SWEPT, ramp(0.52, 0.66, c), 24);
    go(BEATEN, ramp(0.8, 0.88, c), 34);
    go(MANTLED, ramp(1.2, 2, c), 6);
  }
  const u = C.into;
  const wide = habitOf(m, 1) * thrown(u);
  go(SWEPT, habitOf(m, 1) * ramp(0.1, 0.28, u) * (1 - ramp(SHAKES[0], SHAKES[1], u)) * 0.5, 6);
  go(WIDE, wide, 11);
  shiver += 0.09 * wide * ramp(SHAKES[1], SHAKES[1] + 0.05, u) * (1 - ramp(SHAKES[2] - 0.08, SHAKES[2], u));
  go(MANTLED, habitOf(m, 3) * yawns(u) * 0.7, 6);
  go(WING_SHUT, 0.5 * clamp(C.hk, 0, 1), 20);
  // They ride on his back: every stride and every turn goes through them.
  const v = min(5, Math.hypot(m.avx || 0, m.avz || 0));
  spring(B.flap, 0.045 * sin(C.a * 2) * C.pace + 0.03 * v * C.pace + 0.025 * sin(T * 0.9), 70, 7, dt);
  for (const k in to) B.wing[k] += (to[k] - B.wing[k]) * soon(dt, rate);
  const floorAt = placeOf(p.rack, m.model.root, _m).elements;
  const big = Math.hypot(floorAt[1], floorAt[5], floorAt[9]);
  const ground = { n: [floorAt[1] / big, floorAt[5] / big, floorAt[9] / big], d: floorAt[13] / big };
  for (const w of p.wing) {
    const q = w.side;
    Object.assign(_b, B.wing);
    _b.sweep += B.flap.x + shiver * sin(T * 34 + q) + 0.012 * sin(T * 1.1 + q);
    _b.raise += 0.8 * B.flap.x + shiver * sin(T * 29 + q * 2) - q * 0.12 * clamp(m.yawRate || 0, -2, 2);
    _b.hand += 1.2 * shiver * sin(T * 37 + q * 3) + 0.02 * sin(T * 0.8 + q * 2);
    holdWing(w, _b);
    drapeWing(w, ground);
  }
}

/** Down from the root of it, and up again to the blade on the end; it goes after him, and it is never still. */
const HANGS = [-0.72, -0.16, 0.2, 0.3, 0.34, 0.3];
function tail(m, dt, C, s, wind, blow, c) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const up = m.man?.up || 0;
  const strikes = s != null && s > -0.1 ? 1 - ramp(0.1, 0.7, s) : 0;
  const coil = s != null && s < 0 ? ramp(-wind, -0.1, s) : c != null && c < 0 ? ramp(-1, -0.2, c) : 0;
  const lifts = max(s != null && blow === 'wingrush' ? ramp(-0.1, 0.1, s) * (1 - ramp(0.5, 0.9, s)) : 0, c == null ? 0 : ramp(0, 0.2, c) * (1 - ramp(0.9, 1.6, c)), 0.5 * coil);
  spring(B.tail, -0.5 * clamp(m.yawRate || 0, -2.4, 2.4) + (blow === 'reaping' ? (coil - 1.4 * strikes) * 0.5 : 0), 26, 5, dt);
  // Whatever his hips do, it hangs by its own weight.
  const e = placeOf(p.hip, m.model.root, _m).elements;
  const pitch = Math.asin(clamp(-e[9] / Math.hypot(e[8], e[9], e[10]), -1, 1));
  p.tail.forEach((g, i) => {
    const late = i * 0.55;
    const sway = (0.05 + 0.02 * i) * sin(T * (0.8 + 0.5 * up) - late) + 0.09 * C.pace * sin(C.a - late);
    const lash = up * (0.02 + 0.045 * i) * sin(T * 2.3 - late * 1.3);
    g.rotation.set(HANGS[i] * (1 - 0.8 * lifts) + (i === 0 ? 0.36 * lifts + pitch : 0) + 0.05 * C.pace * sin(C.a * 2 - late) + 0.03 * sin(T * 1.3 - late), sway + lash + B.tail.x * (0.16 + 0.07 * i), 0);
  });
}

/* ------------------------------------------------------------ what he holds ------------------------------------------------------------ */

const BIG = 1.5;
/** The ball that gathers over his palm and is thrown, or the fire he has taken out of his own crown. */
function holds(m, C, s, wind, blow) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const b = p.boulder;
  const k = s != null && s < 0 && blow === 'doomfall' ? clamp(1 + s / wind, 0, 1) : null;
  const T = clock(m);
  if (k != null && k > 0.06) {
    const big = BIG * ramp(0.06, THROWN - 0.06, k);
    if (k < THROWN) {
      _v.set(0, -4 * U, 0).applyMatrix4(placeOf(p.handL, root, _m));
      (B.ball ||= new Vector3()).set(_v.x, _v.y + (BALL * big + 1.6) * U, _v.z);
      b.position.copy(B.ball);
    } else {
      const u = (k - THROWN) / (1 - THROWN);
      b.position.set(lerp(B.ball?.x ?? 0, 0, u), lerp(B.ball?.y ?? 2, 0.3, u) + sin(u * PI) * 0.7, lerp(B.ball?.z ?? 0, m.throwTo ?? 3.2, u));
    }
    b.visible = true;
    b.scale.setScalar(max(0.02, big * (1 + 0.06 * sin(T * 24))));
    b.rotation.set(T * 3.4, T * 2.1, 0);
    return;
  }
  const lit = habitOf(m, 2) * ramp(WHETS[0], WHETS[1], C.into) * (1 - ramp(WHETS[3], WHETS[4], C.into));
  b.visible = lit > 0.05;
  if (!b.visible) return;
  b.position.copy(_v.set(3.2 * U, -5 * U, 0).applyMatrix4(placeOf(p.handL, root, _m)));
  b.scale.setScalar(0.5 * lit * (1 + 0.12 * sin(T * 21)));
  b.rotation.set(T * 4, T * 3, 0);
}

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const SPARK = [HELL.white, HELL.fireHi, HELL.fire, HELL.fireDeep];
const SMOKE = [0x2a2022, 0x3a2c2e, 0x1a1214, 0x463638];
const GILT = [0xffd890, 0xffeec4, 0xd08c34];

function sheds(m, dt, C, s, wind, blow, c, rush) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const B = bodyOf(m);
  const u = C.into;
  const k = m.baseScale || 1;
  const breath = s != null && blow === 'hellbreath' && s > -0.04 ? 1 - ramp(0.7, 0.95, s) : 0;
  for (const { R } of monsterEvents(m, 'crown', 10 + 12 * B.rage, true)) {
    p.crown.localToWorld(_v.set((R() - 0.5) * 6 * U, (4 + R() * 6) * U, (R() - 0.5) * 4 * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.8, 1.6 + R() * 2, (R() - 0.5) * 0.8, SPARK[1 + ((R() * 3) | 0)], 0.09 + R() * 0.09, 1.1, -0.6);
  }
  // Out of his nose, with every breath of his.
  const snort = max(0, C.breath) * 0.5 + 3 * habitOf(m, 0) * burnt(u) + 1.4 * B.rage;
  for (const { R } of monsterEvents(m, 'nose', 3 + 12 * snort, true)) {
    const q = R() < 0.5 ? -1 : 1;
    p.head.localToWorld(_v.set(q * 0.8 * U, 2 * U, 10.6 * U));
    p.head.localToWorld(_w.set(q * 4 * U, -2 * U, 20 * U)).sub(_v).normalize();
    g.fx.emit(_v.x, _v.y, _v.z, _w.x * (1 + 2 * R()), 0.5 + _w.y + R() * 0.4, _w.z * (1 + 2 * R()), R() < 0.25 + 0.3 * B.rage ? SPARK[2] : SMOKE[(R() * 4) | 0], 0.16 + R() * 0.2, 1, 0.1);
  }
  for (const { R } of monsterEvents(m, 'hem', 7 + 5 * B.rage + 70 * habitOf(m, 1) * thrown(u) * (1 - ramp(0.6, 0.72, u)), true)) {
    const w = p.wing[R() < 0.5 ? 0 : 1];
    const at = w.sail.geometry.attributes.position;
    w.sail.localToWorld(_v.fromBufferAttribute(at, floor(R() * at.count)));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.6, -0.4 + R() * 0.8, (R() - 0.5) * 0.6, SPARK[2 + ((R() * 2) | 0)], 0.09 + R() * 0.07, 1.2, 0.8);
  }
  const step = floor(C.a / PI);
  if (C.pace > 0.3 && B.step != null && step !== B.step) {
    m.model.walk.legs[((step % 2) + 2) % 2].foot.getWorldPosition(_v);
    g.vfx?.scorch?.(_v.x, _v.z, 0.24 * k, HELL.fire, 0.4, 1.8);
    g.fx.dust?.(_v.x, m.y, _v.z, 5, 1.6, HELL.ash);
  }
  B.step = step;
  // The sword leaves its fire in the air behind it; and where his palm goes along it, it spits.
  for (const { R } of monsterEvents(m, 'trail', 90, (s != null && /hellcleave|reaping/.test(blow) && s > -0.24 && s < 0.2) || (c != null && c > 0.5 && c < 0.9) || rush > 0.4)) {
    p.hand.localToWorld(_v.set((R() - 0.5) * 2 * U, lerp(SWORD.heel + 4, SWORD.tip, R()) * U, (R() - 0.5) * 6 * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.2, 0.6 + R() * 1.4, (R() - 0.5) * 1.2, SPARK[(R() * 4) | 0], 0.14 + R() * 0.12, 0.6, 1.2);
  }
  const whet = habitOf(m, 2);
  for (const { R } of monsterEvents(m, 'whets', 60, whet > 0.5 && u > WHETS[2] && u < WHETS[3])) {
    p.boulder.getWorldPosition(_v);
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 3, 0.6 + R() * 2.6, (R() - 0.5) * 3, SPARK[(R() * 4) | 0], 0.09 + R() * 0.08, 0.7, 6);
  }
  if (p.boulder.visible) for (const { R } of monsterEvents(m, 'ball', p.boulder.scale.x > 0.6 ? 60 : 12, true)) {
    p.boulder.getWorldPosition(_v);
    const r = BALL * U * p.boulder.scale.x * k * 0.9;
    g.fx.emit(_v.x + (R() - 0.5) * 2 * r, _v.y + (R() - 0.5) * 2 * r, _v.z + (R() - 0.5) * 2 * r, (R() - 0.5) * 0.8, 0.6 + R(), (R() - 0.5) * 0.8, SPARK[(R() * 4) | 0], 0.1 + R() * 0.12, 0.6, 0.6);
  }
  // The word burns him, and he is not used to it.
  const burns = habitOf(m, 0) > 0.6 && u >= READS[1] && u < READS[1] + 0.05;
  if (burns && !B.burns) { p.handL.localToWorld(_v.set(0, -8 * U, 0)); g.fx.burst?.(_v.x, _v.y, _v.z, GILT, 22, 4, 0.12, 0.7); }
  B.burns = burns;
  const sighs = max(breath, habitOf(m, 3) * ramp(YAWNS[1] - 0.06, YAWNS[1], u) * (1 - ramp(YAWNS[2] - 0.04, YAWNS[2], u)) * 0.4);
  for (const { R } of monsterEvents(m, 'breath', 40 + 160 * breath, sighs > 0.05)) {
    p.head.localToWorld(_v.set((R() - 0.5) * 3 * U, -1 * U, 8 * U));
    p.head.localToWorld(_w.set((R() - 0.5) * 8 * U, (R() - 0.6) * 8 * U, 26 * U)).sub(_v).normalize();
    const v = (5 + 11 * R()) * (0.3 + 0.7 * breath);
    g.fx.emit(_v.x, _v.y, _v.z, _w.x * v, _w.y * v, _w.z * v, SPARK[(R() * 4) | 0], 0.18 + R() * 0.24, 0.5 + 0.3 * R(), -0.6);
  }
  // When they come down the floor feels it.
  const beats = (s != null && blow === 'hoofquake' && s > 0 && s < 0.1) || (c != null && c > 0.04 && c < 0.12);
  if (beats && !B.beats) for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; g.fx.dust?.(m.x + cos(a) * 3.4, m.y, m.z + sin(a) * 3.4, 3, 4, HELL.ash); }
  B.beats = beats;
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/** The joints of him as he strains, on one knee, on both, and as he is dragged down with one arm out. */
const ENDS = {
  base: [turned(-0.1), turned(0.04, 0.1), turned(0.06), turned(0.02)],
  body: [turned(-0.34), turned(0.34, 0.1), turned(0.44), turned(-0.1, 0.16, 0.1)],
  head: [turned(-0.5), turned(0.24), turned(0.46), turned(-0.6, 0, 0.1)],
  legL: [null, turned(-1.5, 0, -0.14), turned(-0.62, 0, -0.16), turned(-0.3, 0, -0.1)], legR: [null, turned(-0.16, 0, 0.1), turned(-0.62, 0, 0.16), turned(-0.1, 0, 0.1)],
  kneeL: [null, turned(1.5), turned(1.96), turned(1.2)], kneeR: [null, turned(1.6), turned(1.96), turned(0.9)],
  footL: [null, null, turned(1.2), turned(1)], footR: [null, turned(1.1), turned(1.2), turned(1)],
  armL: [turned(-0.3, 0, -1.1), turned(-0.5, 0.3, -0.4), turned(-0.5, 0.2, -0.4), turned(-2.6, 0, -0.2)], armR: [turned(-0.4, 0, 0.9), null, turned(-0.4, 0, 0.4), turned(-2.3, 0, 0.5)],
  elbowL: [turned(-0.5), turned(-1), turned(-0.9), turned(-0.4)], elbowR: [turned(-0.6), null, turned(-0.8), turned(-0.8)],
};
/** When he is on one knee, and on both; when the floor opens; when he is under; when it shuts; and when the last of it falls in. */
export const DOWN = { strain: 0.36, knee: 0.84, kneels: 1.06, both: 1.46, out: 1.5, opens: 1.6, drags: 1.95, under: 3.75, shuts: 3.6, shut: 4.05, falls: 4.3, gone: 5.6 };
/** The Seal as it lies round him, and as it shuts: how many times what he wore; and how far the middle of it is then. */
const RING = { open: 2.5, shut: 1.95 };
/** It does not get as much thicker as it gets wider. */
const FLAT = 0.6;
/** The sword, where the crack is: how far before him, how deep in the floor, and how far it goes on in with his weight on it. */
const CRACK = [17.4, 9, 16];
/** How far down he is dragged, in units. */
const DEPTH = 84;
/** Three pulls of it. */
const dragged = (u) => { const k = clamp((u - DOWN.drags) / (DOWN.under - DOWN.drags), 0, 1); return 0.2 * smooth(clamp(k / 0.22, 0, 1)) + 0.25 * smooth(clamp((k - 0.3) / 0.24, 0, 1)) + 0.55 * clamp((k - 0.6) / 0.4, 0, 1) ** 1.6; };

/** The Seal has him again: `u` seconds from his death. */
export function sealed(m, dt, u, side = 1) {
  const { root, parts: p, walk: W, fighter: F, mat, fire, crown, forge, hem, glyphs } = m.model;
  const o = m.obj;
  const B = bodyOf(m);
  const T = clock(m);
  const { base } = F;
  m.lasts = DOWN.gone + 0.9;
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.sealing ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), crown: B.crown, blade: B.blade,
    balls: [...W.legs.flatMap((L) => [[L.knee, 0, -1, 1.4, 3.4], [L.knee, 0, -6, -2, 3.2], [L.foot, 0, -1, 6, 2], [L.foot, 0, -1, 0, 3]]), [p.hip, 0, -5, -2, 5]].map(([j, ...v]) => [j, ...v.map((n) => n * U)]),
  });
  const strain = smooth(clamp(u / DOWN.strain, 0, 1));
  const knee = ramp(DOWN.strain, DOWN.knee, u) ** 1.6;
  const both = ramp(DOWN.kneels, DOWN.both, u) ** 1.4;
  const goes = ramp(DOWN.drags - 0.1, DOWN.drags + 0.5, u);
  const deep = dragged(u);
  const poses = (to, over) => { for (const [k, j] of Object.entries(joints)) { if (!over) j.quaternion.copy(D.from[k]); for (const [i, w] of to) if (ENDS[k][i] && w > 0) j.quaternion.slerp(ENDS[k][i], w); } };
  poses([[0, strain], [1, knee], [2, both]]);
  p.body.scale.setScalar(1);
  if (p.jaw) p.jaw.rotation.x += (max(0.6 * strain * (1 - both), 0.9 * goes) - p.jaw.rotation.x) * soon(dt, 9);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  base.position.set(lerp(D.at.x, F.at.x, strain), lerp(D.at.y, F.at.y, strain), lerp(D.at.z, F.at.z - 3 * U, both));
  if (knee > 0) {
    const high = 9;
    base.position.y -= (high - under(o, D.balls, high)) * knee;
  }
  // (Everything above is measured from the floor he kneels on; what follows is how far that is from where he is.)
  base.position.y -= deep * DEPTH * U;
  poses([[3, goes]], true);
  p.body.rotateZ(0.03 * sin(u * 60) * ramp(0.05, 0.3, u) * (1 - ramp(DOWN.strain, DOWN.knee, u)) + 0.04 * sin(u * 23) * goes * (1 - deep));

  /* His sword goes in before him, and his weight is on it until there is no more of him to lean. */
  const plant = ramp(DOWN.strain - 0.06, DOWN.knee - 0.08, u);
  if (!D.sword) { o.attach(p.hand); D.sword = [p.hand.position.clone(), p.hand.quaternion.clone()]; D.stands = turned(PI + 0.05, 0, side * 0.04); }
  const into = lerp(CRACK[1], CRACK[2], ramp(DOWN.kneels, DOWN.both, u));
  const rung = u > DOWN.shut ? 0.03 * Math.exp(-(u - DOWN.shut) * 5) * sin((u - DOWN.shut) * 42) : 0;
  p.hand.position.copy(D.sword[0]).lerp(_v.set(0, (SWORD.tip - into) * U, CRACK[0] * U), plant);
  p.hand.position.y += sin(plant * PI) * 7 * U;
  p.hand.quaternion.copy(D.sword[1]).slerp(D.stands, plant).multiply(_q.setFromAxisAngle(_u.set(1, 0, 0), rung));
  const leans = min(plant, 1 - ramp(DOWN.drags + 0.1, DOWN.drags + 0.4, u));
  if (leans > 0) plants(m.model, p.armR, p.elbowR, toChest(m, _v.copy(p.hand.position)), leans, -0.6);
  // One claw has the edge of it to the last.
  const clings = ramp(DOWN.drags + 0.15, DOWN.drags + 0.5, u) * (1 - ramp(DOWN.under - 0.36, DOWN.under - 0.24, u));
  if (clings > 0) plants(m.model, p.armL, p.elbowL, toChest(m, _v.set(-13 * U, 9 * U, 9 * U)), clings, 0.4);
  p.handL.rotation.set(-0.8 * clings, 0, 0);
  p.handR.rotation.set(0, 0, 0);
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0.1 * goes, open: 0.1 * knee });
  p.skirts.scale.y = lerp(1, 0.5, both);
  p.boulder.visible = false;

  /* The Seal. */
  p.ring.updateWorldMatrix(true, true);
  if (!D.seal) D.seal = SEALED.map((k) => { o.attach(p[k]); return [p[k].position.clone(), p[k].quaternion.clone()]; });
  const shut = clamp((u - DOWN.shuts) / (DOWN.shut - DOWN.shuts), 0, 1) ** 3;
  const jolt = u > DOWN.shut ? 0.05 * Math.exp(-(u - DOWN.shut) * 9) * abs(sin((u - DOWN.shut) * 26)) : 0;
  SHARDS.forEach(([x, z, a], i) => {
    const node = p[`shard${i}`];
    const at = LANDS[i];
    const w = clamp((u - at + 0.62) / 0.62, 0, 1);
    const big = lerp(1, lerp(RING.open, RING.shut, shut), smooth(w));
    const gap = (1 - shut) * 2.4;
    node.position.copy(D.seal[i][0]).lerp(_v.set((x * big + sin(a) * gap) * U, 0.95 * FLAT * big * U + jolt, (z * big + cos(a) * gap) * U), smooth(w) * 0.4 + 0.6 * w * w);
    node.position.y += sin(w * PI) * (16 + 3 * (i % 2)) * U;
    node.quaternion.copy(D.seal[i][1]).slerp(_q.identity(), smooth(w));
    if (w > 0 && w < 1) node.quaternion.premultiply(_r.setFromAxisAngle(_u.set(cos(a), 0, -sin(a)), sin(w * PI) * (i % 2 ? 1 : -0.8)));
    node.scale.set(big, big * lerp(1, FLAT, smooth(w)), big);
  });
  // What he wore on his belt goes up, waits over the hole for him, and is the lid of it.
  const lid = (RING.shut * SEAL.in) / BOSS_R;
  const rises = ramp(DOWN.kneels, DOWN.opens + 0.2, u);
  const drop = clamp((u - DOWN.falls + 0.34) / 0.34, 0, 1) ** 2;
  const rests = u > DOWN.falls ? 0.04 * Math.exp(-(u - DOWN.falls) * 9) * abs(sin((u - DOWN.falls) * 26)) : 0;
  p.boss.position.copy(D.seal[5][0]).lerp(_v.set(0, lerp(74, 0.95 * FLAT * RING.shut, drop) * U + rests, -6 * (1 - drop) * U), rises);
  p.boss.quaternion.copy(D.seal[5][1]).slerp(_q.setFromAxisAngle(_u.set(0, 1, 0), (1 - drop) * 1.4), rises);
  p.boss.scale.set(lerp(1, lid, rises), lerp(1, FLAT * RING.shut * 1.1, rises), lerp(1, lid, rises));

  /* The floor goes. */
  const open = ramp(DOWN.opens, DOWN.opens + 0.36, u);
  p.pit.visible = open > 0 && u < DOWN.falls;
  if (p.pit.visible) {
    if (p.pit.parent !== o) o.attach(p.pit);
    p.pit.position.set(0, 0.004, 0);
    p.pit.rotation.set(0, T * 0.8, 0);
    p.pit.scale.set((open * RING.open * SEAL.in * 1.04) / PIT_R, 0.3, (open * RING.open * SEAL.in * 1.04) / PIT_R);
  }
  if (u > DOWN.under && base.visible) base.visible = false;

  /* His fires: up, and out; and the letters, one after another. */
  const flare = ramp(0, 0.24, u) * (1 - ramp(0.8, 1.3, u));
  const out = ramp(DOWN.both - 0.1, DOWN.out + 0.3, u);
  lights(fire, max(0.12, lerp(0.9, 1.7, flare) * (1 - 0.6 * out)), flare);
  lights(crown, max(0.04, 1 + 0.4 * flare - out), flare);
  flares(m, p.crown, max(0.02, D.crown + 0.7 * flare - (D.crown + 0.7) * out), max(0.02, 1 - out), 0, T);
  lights(hem, 0.9 * (1 - 0.6 * out));
  lights(forge, lerp(D.blade, 0.3, ramp(1, 4.4, u)) + 0.5 * ramp(DOWN.shut - 0.02, DOWN.shut, u) * (1 - ramp(DOWN.shut + 0.1, DOWN.shut + 0.9, u)));
  // Each as its piece comes down; all of it as it shuts; and it stays lit, a little.
  const low = ramp(DOWN.falls + 0.3, DOWN.gone, u);
  glyphs.forEach((g, i) => {
    const at = i === 5 ? DOWN.falls : LANDS[i];
    const flash = ramp(at - 0.02, at, u) * (1 - ramp(at, at + 0.5, u)) + ramp(DOWN.shut - 0.02, DOWN.shut, u) * (1 - ramp(DOWN.shut + 0.1, DOWN.shut + 0.8, u));
    lights(g, lerp(0.4, lerp(1.05, 0.62, low), ramp(at - 0.02, at + 0.1, u)) + 0.6 * flash + 0.05 * sin(T * (6 - 4 * low) + i), 0.5 * flash);
  });

  /* His wings are thrown wide, sink, and are dragged up after him as he goes. */
  const wide = strain * (1 - ramp(DOWN.strain, DOWN.both, u));
  let to = wingBetween(MANTLED, WIDE, wide, _a);
  to = wingBetween(to, DRAGGED, ramp(DOWN.drags - 0.2, DOWN.drags + 0.4, u), _b);
  for (const k in to) B.wing[k] += (to[k] - B.wing[k]) * soon(dt, wide > 0.2 ? 14 : 7);
  if (base.visible) {
    const e = placeOf(p.rack, root, _m).elements;
    const big = Math.hypot(e[1], e[5], e[9]);
    const ground = goes > 0 ? null : { n: [e[1] / big, e[5] / big, e[9] / big], d: e[13] / big };
    for (const w of p.wing) { holdWing(w, { ...B.wing, sweep: B.wing.sweep + 0.05 * sin(T * 21 + w.side) * strain * (1 - out) }); drapeWing(w, ground); }
    p.tail.forEach((g, i) => { g.rotation.x += (lerp(HANGS[i] * 0.8, i === 0 ? 1.2 : 0.12, goes) + (i === 0 ? 0.1 : 0) - g.rotation.x) * soon(dt, 9); g.rotation.y += (0.1 * sin(T * 5 - i * 0.6) * (1 - deep) - g.rotation.y) * soon(dt, 9); });
  }
  mat.emissive?.setRGB(0, 0, 0);

  /* What the floor makes of it. */
  const g = m.game;
  if (!g?.fx?.emit) return;
  const fell = (key, at) => u >= at && !D[key] && (D[key] = true);
  const spot = (x, z) => o.localToWorld(_v.set(x * U, 0, z * U));
  if (fell('plant', DOWN.knee - 0.08)) { spot(0, CRACK[0]); g.fx.burst?.(_v.x, m.y + 0.3, _v.z, SPARK, 24, 5, 0.14, 0.7); g.fx.dust?.(_v.x, m.y, _v.z, 10, 2.6, HELL.ash); }
  if (fell('knee', DOWN.knee)) { spot(6, 0); g.fx.dust?.(_v.x, m.y, _v.z, 14, 3, HELL.ash); }
  if (fell('both', DOWN.both)) { spot(0, 2); g.fx.dust?.(_v.x, m.y, _v.z, 20, 3.8, HELL.ash); p.crown.getWorldPosition(_v); g.fx.burst?.(_v.x, _v.y + 0.6, _v.z, SMOKE, 26, 2.4, 0.4, 1.6); }
  SHARDS.forEach(([x, z], i) => { if (fell(`land${i}`, LANDS[i])) { spot(x * RING.open, z * RING.open); g.fx.dust?.(_v.x, m.y, _v.z, 10, 3, 0x9a8f82); g.fx.burst?.(_v.x, m.y + 0.5, _v.z, GILT, 12, 3, 0.12, 0.7); } });
  if (fell('opens', DOWN.opens)) g.vfx?.flash?.(m.x, m.y + 2, m.z, HELL.fire, 6, 0.5, 20);
  if (fell('shut', DOWN.shut)) { g.fx.ring?.(m.x, m.y + 0.3, m.z, GILT[0], 40, 9, 0.2, 0.7); for (const [x, z] of SHARDS) { spot(x * RING.shut, z * RING.shut); g.fx.dust?.(_v.x, m.y, _v.z, 8, 3.4, 0x9a8f82); } }
  if (fell('lid', DOWN.falls)) { g.fx.burst?.(m.x, m.y + 0.6, m.z, GILT, 40, 6, 0.16, 1); g.fx.dust?.(m.x, m.y, m.z, 24, 4, 0x9a8f82); g.vfx?.flash?.(m.x, m.y + 2, m.z, GILT[0], 5, 0.4, 18); }
  for (const { R } of monsterEvents(m, 'pit', 70, open > 0.3 && u < DOWN.shut)) {
    const a = R() * 2 * PI;
    const r = (0.7 + 0.3 * R()) * RING.open * SEAL.in;
    spot(sin(a) * r, cos(a) * r);
    g.fx.emit(_v.x, m.y + 0.2, _v.z, -sin(a) * 0.8, 2 + R() * 4, -cos(a) * 0.8, SPARK[(R() * 4) | 0], 0.12 + R() * 0.12, 0.9, -0.4);
  }
  for (const { R } of monsterEvents(m, 'letters', 24, u > LANDS[0] && u < DOWN.gone + 1)) {
    const [x, z] = SHARDS[(R() * 5) | 0];
    const big = u < DOWN.shuts ? RING.open : RING.shut;
    spot((x + (R() - 0.5) * 6) * big, (z + (R() - 0.5) * 6) * big);
    g.fx.emit(_v.x, m.y + 0.5, _v.z, 0, 0.8 + R(), 0, GILT[(R() * 3) | 0], 0.09 + R() * 0.06, 1.2, -0.4);
  }
}
/** When each piece of it is on the floor: round from the crack, one after another. */
const LANDS = [0.9, 1.02, 1.14, 1.26, 1.38];

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

/** How each piece of the Seal sits on him: [out from his neck, up, how far its outer edge hangs, turned, slid round it]. It is before him that it broke. */
const WORN = [[0.5, -0.5, 0.4, 0.1, 2.6], [0.2, 0.4, 0.24, -0.05, 0.6], [0.3, 0.9, 0.2, 0.04, 0], [0.2, 0.5, 0.2, -0.04, -0.8], [0.7, -0.2, 0.36, -0.14, -2.4]];
const LOOK = {
  unit: U, bones: TYRANT_BONES, burns: true, kind: TYRANT_KIND, held: 'sword', jaw: TYRANT_AT.jaw, skirts: 'skirts', skirtTop: -1,
  weapon: { grip: -0.2, palm: 0.08, out: 0.7, span: [-0.3, -0.1] }, hem: { stiff: 52, damp: 6, wide: 0.3 }, gait: { stride: 0.94, lift: 0.18, swing: 0.7, wide: 0.05 },
  extra(p, hang) {
    p.head.scale.setScalar(TYRANT_AT.big);
    p.crown = hang(p.head, TYRANT_AT.crown, 'crown');
    p.ring = hang(p.body, TYRANT_AT.ring, null);
    p.ring.rotation.x = 0.4;
    SHARDS.forEach(([x, z, a], i) => {
      const o = (p[`shard${i}`] = hang(p.ring, [x, 0, z], `shard${i}`));
      const [out, up, lean, yaw, by] = WORN[i];
      o.position.set((x + sin(a) * out + cos(a) * by) * U, up * U, (z + cos(a) * out - sin(a) * by) * U);
      o.quaternion.setFromAxisAngle(_v.set(cos(a), 0, -sin(a)), lean).multiply(_q.setFromAxisAngle(_u.set(0, 1, 0), yaw));
    });
    p.boss = hang(p.hip, TYRANT_AT.boss, 'boss');
    p.boss.rotation.x = PI / 2;
    p.tail = [];
    TAIL.long.forEach((_, i) => { p.tail.push(hang(i ? p.tail[i - 1] : p.hip, i ? [0, 0, -TAIL.long[i - 1]] : TAIL.at, `tail${i}`)); p.tail[i].rotation.x = HANGS[i]; });
    p.rack = hang(p.body, RACK, null);
    p.boulder = hang(p.hip.parent, [0, 22, 0], 'ball');
    p.pit = hang(p.hip.parent, [0, 0, 0], 'pit');
    p.boulder.visible = p.pit.visible = false;
  },
};
export function buildPitTyrant() {
  const form = pitTyrantForm();
  const model = buildMan(form, LOOK);
  const { parts: p } = model;
  const glows = (more) => new MeshBasicMaterial({ vertexColors: true, toneMapped: false, ...more });
  model.fire.toneMapped = false;
  // The fire on his head, in his sword and along his wings goes by itself; and so does every piece of the Seal.
  model.crown = glows();
  model.forge = glows();
  model.hem = glows({ side: DoubleSide });
  model.glyphs = SEALED.map(() => glows());
  const own = (o, mat) => o.traverse((n) => { if (n.material === model.fire) n.material = mat; });
  own(p.crown, model.crown);
  own(p.hand, model.forge);
  for (const k of ['boulder', 'pit']) own(p[k], glows());
  SEALED.forEach((k, i) => own(p[k], model.glyphs[i]));
  // The kit for them hangs a wing out to the side of a beast: he is upright, and so is what they hang on.
  p.rack.rotation.x = -PI / 2;
  p.rack.scale.setScalar(U / 0.05);
  const bone = (id) => {
    const g = new Group();
    for (const k of ['solid', 'glow']) {
      const geo = form.geos[id][k];
      if (!geo) continue;
      const o = new Mesh(geo, k === 'glow' ? model.fire : model.mat);
      o.castShadow = k === 'solid';
      o.userData.sharedGeo = true;
      // (The rack is measured in the dragons' unit; what is carved is in metres already.)
      o.scale.setScalar(0.05 / U);
      g.add(o);
    }
    return g;
  };
  model.sheet = toonMaterial({ vertexColors: true, side: DoubleSide });
  p.wing = hangWings(p.rack, ROOTS, bone, model.sheet, WINGS, model.hem);
  for (const w of p.wing) { holdWing(w, WING_SHUT); drapeWing(w); }
  model.walk.busy = /wind|hellcleave|reaping|wingrush|doomfall|hoofquake|hellbreath|skydive|recover|stagger/;
  return model;
}
