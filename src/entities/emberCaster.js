import { Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { MAGMA } from '../data/magmaLord.js';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { CASTER_AT, CASTER_BONES, CIN_U, ORB_R, emberCasterForm } from './emberCasterForm.js';
import { clock } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { openPalm } from './openPalm.js';

/**
 * How the Ember Caster goes about it (its body is src/entities/emberCasterForm.js): upright and in no hurry, like somebody carrying
 * a candle through a draughty house. The fire over its left hand is out of its own head. It slings it, or presses it small between
 * its hands and lets it go; and then it reaches up between the bars and takes itself another.
 */
const { sin, cos, max, min, hypot, atan2, asin, PI } = Math;
const U = CIN_U;

/** How the throw goes, by seconds from the fire leaving it: the hand is up in the flames, has hold of the next, and is down again with it. */
const NEXT = [0.24, 0.6, 0.78, 1.3];
const THROW = { swing: 0.24, late: 0.08, past: 0.14, hold: 0.18, back: 0.42 };

/*
 * In its stances `sp` is how its left palm is turned, from straight up over to the front, `sy` how far to its right, `sr` how
 * much further from it than usual the fire is; `rr` and `ra` are the same for the right palm, and `rb` how far that is held so at all. `two`:
 * how far the fire is between both hands.
 */
const CALM = stance({ lean: 0.02, twist: 0.06, turn: 0.04, crouch: 0.01, rx: 0.47, ry: -0.39, rz: 0.45, re: -1.1, lx: -0.07, ly: 0.16, lz: 0.51, le: -1.38, sp: 0.1, z0: 0.05, z1: -0.05, hx: 0.06, jaw: 0.06 });
const UP = stance({ lean: 0.1, twist: 0.2, turn: 0.1, crouch: 0.04, rx: -0.29, ry: 0.29, rz: 0.67, re: -1.98, rb: 1, rr: 1.4, lx: -0.2, ly: -0.03, lz: 0.86, le: -1.62, sp: 0.2, z0: 0.16, z1: -0.16, hx: 0, jaw: 0.14 }, CALM);
/** Up between the bars of its own head. */
const REACH = stance({ lean: -0.02, twist: 0.1, lx: -1.19, ly: 0.23, lz: 1.58, le: -1.79, sp: 1.57, sy: 1.57, hx: 0.1, hz: 0.12, jaw: 0.02 }, UP);

/* What it gets up to, each by how far into it it is, 0 to 1. */
/** A pinch of its own fire: its hand is up in the flames, then over the ball, and lets go. */
const PINCH = [0.3, 0.42, 0.54, 0.6];
/** From one hand over its head to the other, and back: 0 to 1. */
const TOSS = [0.3, 0.45, 0.55, 0.7];
const tossed = (into) => ramp(TOSS[0], TOSS[1], into) - ramp(TOSS[2], TOSS[3], into);
/** How far down its fire has burnt, and how far it has flared again. */
const gutters = (into) => ramp(0.12, 0.34, into) * (1 - ramp(0.58, 0.64, into));
const relit = (into) => ramp(0.58, 0.64, into) * (1 - ramp(0.68, 0.9, into));
/** Folded round its head, to keep the draught off. */
const CUPS = { rb: 1, rr: 1.57, ra: -2, rx: -1.61, ry: -0.29, rz: 0.35, re: -1.82, sp: 1.57, sy: 2, lx: -1.46, ly: 0.03, lz: 0.88, le: -1.79, hx: 0.24, lean: 0.14, crouch: 0.05 };

export const CASTER_KIND = {
  calm: CALM, up: UP,
  shots: ['sling', 'press'],
  run: { lean: 0.3, crouch: 0.06, hx: -0.06, rb: 0.3, rr: 2.4, rx: 0.92, ry: 0.14, rz: 0.58, re: -1.32, lx: -0.4, ly: -0.15, lz: 0.72, le: -1.67 },
  habits: [
    (C) => {
      const [up, over] = [ramp(0.12, PINCH[0], C.into) * (1 - ramp(PINCH[1], PINCH[2], C.into)), ramp(PINCH[1], PINCH[2], C.into) * (1 - ramp(0.68, 0.8, C.into))];
      const goes = (calm, high, low) => calm + (high - calm) * up + (low - calm) * over;
      return { rb: min(1, up + over), rr: goes(1, 1.57, 3.14), ra: goes(0, -1.57, 0), rx: goes(0.47, -1.35, -1.66), ry: goes(-0.39, -0.54, -1.09), rz: goes(0.45, 1.27, -0.3), re: goes(-1.1, -1.97, -1.17), lx: goes(-0.07, -0.07, -0.05), ly: goes(0.16, 0.16, 0.53), lz: goes(0.51, 0.51, 0.58), le: goes(-1.38, -1.38, -1.11), twist: goes(0.06, -0.1, 0.2), hx: goes(0.06, -0.06, 0.25), hy: goes(0, 0, -0.3), hz: goes(0, 0.16, 0.1) };
    },
    (C) => {
      const k = tossed(C.into);
      const dip = max(...TOSS.map((at, i) => ramp(at - 0.05, at, C.into) * (1 - ramp(at, at + 0.05, C.into)) * (i % 3 ? 1 : 0.7)));
      return { rb: 1, rr: 0.1, ra: 0, sy: 0, rx: 0.07, ry: 0.09, rz: 0.5, re: -1.75 + 0.2 * dip, lx: -0.03, ly: -0.25, lz: 0.63, le: -1.44 + 0.2 * dip, crouch: 0.02 + 0.04 * dip, hx: -0.16, hy: 0.7 * (k - 0.5), roll: 0.05 * (0.5 - k), twist: 0 };
    },
    (C) => ({ sp: 0.15, sy: 0.1, lx: -0.81, ly: 0.48, lz: 0.54, le: -1.47, hx: 0.2, hy: -0.1, hz: 0.1 * sin(C.into * 11), lean: 0.1, jaw: 0.02 }),
    (C) => ({ ...CUPS, hx: CUPS.hx - 0.5 * relit(C.into), jaw: 0.4 * relit(C.into) }),
  ],
  blows: {
    // Back over its shoulder, the other hand out along the line it will go; and slung.
    sling: [
      stance({ lean: -0.12, twist: 0.55, turn: 0.3, crouch: 0.1, z0: 0.36, z1: -0.3, rb: 1, rr: 1.57, rx: -1.54, ry: -0.3, rz: -0.5, re: -0.25, sp: 0.3, lx: -2.82, ly: 0.34, lz: 0.7, le: -1.59, hy: -0.4, jaw: 0.3 }, UP),
      stance({ lean: 0.4, twist: -0.5, turn: -0.3, crouch: 0.12, z0: 0.42, z1: -0.36, rb: 0, rr: 1.57, rx: 1.1, ry: 0.18, rz: -0.11, re: -0.91, sp: 1.9, lx: -2.21, ly: 1.01, lz: -0.2, le: -0.81, hy: 0.4, jaw: 0.5 }, UP), THROW,
    ],
    // Pressed small between both hands before its chest, and let go.
    press: [
      stance({ lean: 0.12, twist: 0, turn: 0, crouch: 0.1, two: 1, sp: 1.57, sy: 1.57, rb: 1, rr: 1.57, ra: -1.57, sr: -0.2, hx: 0.2, rx: -0.39, ry: -0.48, rz: 0.62, re: -1.99, lx: -0.29, ly: 0.33, lz: 0.85, le: -1.91, jaw: 0 }, UP),
      stance({ lean: 0.36, twist: 0, turn: 0, crouch: 0.12, z0: 0.36, z1: -0.3, two: 1, sp: 1.57, sy: 0.3, rb: 1, rr: 1.57, ra: -0.3, hx: 0, rx: -1.62, ry: 1.03, rz: -0.5, re: -0.12, lx: -1.89, ly: -0.28, lz: 0.02, le: -0.31, jaw: 0.5 }, UP), { ...THROW, swing: 0.16, late: 0.02 },
    ],
  },
  // Struck, it puts up an arm before its flame.
  stagger: stance({ lean: -0.16, twist: 0.24, crouch: 0.08, z0: 0.16, z1: -0.3, rb: 1, rr: 1.57, ra: 2.9, rx: -1.74, ry: -0.83, rz: -0.09, re: -0.81, sp: 0.3, sy: -0.3, lx: -0.31, ly: -0.75, lz: 1, le: -1.8, jaw: 0.5 }, CALM),
  beat: { breaths: 1.1, every: 7, slouch: 0.02 },
  // Everyone counts from the same throw, whatever World 1 has it do next.
  after(stand, m, dt, s) {
    m.thrown = s != null ? (s < 0 ? null : s) : m.thrown == null || m.thrown > 3 ? null : m.thrown + dt;
    const k = m.thrown == null ? 0 : ramp(NEXT[0] - 0.12, NEXT[1] - 0.08, m.thrown) * (1 - ramp(NEXT[2], NEXT[3], m.thrown));
    if (k > 0) for (const q in stand) stand[q] = lerp(stand[q], REACH[q], k);
  },
  each(m, dt, C, s, wind, blow) {
    // How far the throw is drawn back, and how much of it is left after; and which of the two it is.
    const draw = s == null ? 0 : s < 0 ? smooth(ramp(-wind, -0.08, s)) : 1 - ramp(0, 0.35, s);
    const does = { s, draw, press: blow === 'press' ? draw : 0 };
    carries(m, dt, C, does);
    burns(m, dt, C, does);
    hung(m, dt, C);
    sheds(m, C, does);
  },
  // What the shared brain (src/entities/pirateAI.js) shows as one of these goes out.
  souls: [MAGMA.fire, MAGMA.fireHi, MAGMA.fireDeep], glow: MAGMA.fire, bits: [MAGMA.ash, MAGMA.crust, MAGMA.fire], dust: MAGMA.ash, falls: [0.2, 1.15], gone: 2.6,
  apart,
};
/** How far it has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one && m.fighting.one === CASTER_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _v = new Vector3();
const _t = new Vector3();
const _m = new Matrix4();
/** How far over a palm the middle of the fire is, and how far down the hand the middle of the palm. */
const HOVER = (ORB_R + 1.7) * U;
const PALM = 2.2 * U;
const right = new Vector3();
/** Where its hands hold it, in the model; and in `right` where it would be over that one alone. */
export function heldAt(m, out) {
  const { sp } = m.fighting;
  right.addScaledVector(openPalm(m.model, 1, sp.rr, sp.ra, PALM, right, clamp(sp.rb, 0, 1)), HOVER);
  out.addScaledVector(openPalm(m.model, -1, sp.sp, sp.sy, PALM, out), HOVER * (1 + sp.sr));
  return out.lerp(right, 0.5 * clamp(sp.two, 0, 1));
}

/** Where it waits while both hands are busy. */
const PARK = [-0.1, 1.36, 0.68];

/** The ball of fire over its hand. */
function carries(m, dt, C, { s, draw, press }) {
  const { parts: p } = m.model;
  const S = (m.holds ||= { at: null, v: [0, 1, 2].map(() => ({ x: 0, v: 0 })), big: 1, fed: 0, tilt: [{ x: 0, v: 0 }, { x: 0, v: 0 }] });
  const t = clock(m);
  const [feeds, tosses, , cups] = [0, 1, 2, 3].map((n) => habitOf(m, n));
  const into = C?.into ?? 0;
  const reeling = m.state === 'stagger';
  heldAt(m, _v);
  if (tosses > 0) {
    const k = tossed(into) * tosses;
    _v.lerp(right, k);
    _v.y += 4 * k * (1 - k) * 1.02;
    _v.z += 4 * k * (1 - k) * 0.1;
  }
  if (cups > 0) _v.lerp(_t.fromArray(PARK), smooth(cups));
  _v.y += 0.014 * sin(t * 2.3);
  if (reeling) _v.y += 0.05 * sin(t * 15);
  if (!S.at) { S.at = _v.clone(); S.v.forEach((q, i) => { q.x = _v.getComponent(i); }); }

  /* Once it is thrown there is none, until its hand has hold of another. */
  const T = m.thrown;
  const none = T != null && T < NEXT[1];
  const born = T == null ? 1 : ramp(NEXT[1], NEXT[3] + 0.2, T);
  if (none) S.v.forEach((q, i) => { q.x = _v.getComponent(i); q.v = 0; });
  const quick = s != null || T != null || tosses > 0;
  if (!none || T === 0) S.v.forEach((q, i) => S.at.setComponent(i, spring(q, _v.getComponent(i), quick ? 1600 : 240, quick ? 76 : 22, dt)));
  if (S.gone && !none) S.lit = true;
  S.gone = none;
  p.orb.visible = !none;
  p.orb.position.copy(S.at);

  /* Small and white between its hands, big as it is slung; and it takes what it is fed. */
  if (feeds > 0.5 && into > PINCH[3] && into < 0.8) S.fed = max(S.fed, 1 - (into - PINCH[3]) * 5);
  S.fed *= 1 - soon(dt, 2.2);
  const big = lerp(0.3, 1, born) * (1 + 0.34 * S.fed + 0.16 * (draw - press) - 0.42 * press - (reeling ? 0.25 : 0) - 0.2 * habitOf(m, 3));
  S.big += (big - S.big) * soon(dt, 20);
  const shakes = 1 + 0.04 * sin(t * 17) + 0.05 * press * sin(t * 61);
  p.coal.scale.setScalar(S.big * shakes);
  p.coal.rotation.set(0.3 * sin(t * 0.7), t * 1.7 % (2 * PI), 0);
  // What goes up from it is left behind as it is moved.
  const lean = [clamp(-S.v[2].v * 0.24, -1.2, 1.2), clamp(S.v[0].v * 0.24, -1.2, 1.2)];
  const [lx, lz] = lean.map((to, i) => spring(S.tilt[i], to + 0.08 * sin(t * (3.7 + i) + i), 120, 9, dt));
  p.licks.rotation.set(lx - 0.7 * habitOf(m, 2), 0, lz);
  p.licks.scale.set(S.big, S.big * (1 + 0.14 * sin(t * 12) + 0.1 * sin(t * 19.7)) * (1 - 0.5 * press + 0.5 * S.fed), S.big);

  /* What it has pinched out of its own head, in the fingers of its right hand; and it falls. */
  const has = feeds > 0.5 && into > PINCH[1] - 0.04 && into < PINCH[3] + 0.03;
  p.mote.visible = has;
  p.mote.position.copy(right).lerp(p.orb.position, has ? 0.35 + 0.65 * ramp(PINCH[2] + 0.02, PINCH[3] + 0.02, into) : 1);
  p.mote.scale.setScalar(0.9 + 0.15 * sin(t * 16));
}

/* ------------------------------------------------------------ its own fire ------------------------------------------------------------ */

const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.1 * hot), k * (1 + 0.35 * hot));

/** Its head: how high it burns, which way it is blown, and the face in it. */
function burns(m, dt, C, { draw }) {
  const { parts: p, fire, ember } = m.model;
  const t = clock(m);
  const up = m.man?.up || 0;
  const cups = habitOf(m, 3);
  const [low, flares] = [cups * gutters(C.into), cups * relit(C.into)];
  const hurt = max(clamp(C.hk, 0, 1), m.state === 'stagger' ? 0.6 : 0);
  // The next ball comes out of it, and it is so much the less until it has got over that; and a pinch is a pinch.
  const T = m.thrown;
  const spent = T == null ? 0 : ramp(NEXT[0] + 0.1, NEXT[1], T) * (1 - ramp(NEXT[2], 2.4, T));
  const pinch = habitOf(m, 0) * ramp(PINCH[1] - 0.06, PINCH[1], C.into) * (1 - ramp(PINCH[1], PINCH[3], C.into));
  const to = lerp(0.84, 1, up) + 0.34 * draw + 0.55 * flares - 0.78 * low - 0.4 * hurt - 0.5 * spent - 0.25 * pinch;
  const B = (m.flame ||= { k: to, x: 0, z: 0 });
  B.k += (to - B.k) * soon(dt, 12);
  lights(ember, clamp(0.5 + 0.5 * B.k, 0.4, 1) * (1 + 0.04 * sin(t * 23)), max(draw, flares));
  lights(fire, lerp(0.66, 0.96, up) + 0.09 * sin(t * 2.1) + 0.5 * draw + 0.4 * hurt + 0.4 * flares, draw);
  // Fire stands straight up whatever its head does, leans back from where it is going, and goes over flat from a blow.
  placeOf(p.head, p.hip.parent, _m);
  _v.set(0, 1, 0).applyMatrix4(_m.extractRotation(_m).transpose());
  const [fb, lr] = [atan2(_v.z, _v.y), asin(clamp(-_v.x, -1, 1))];
  const v = min(5, hypot(m.avx || 0, m.avz || 0));
  const blown = m.flashDir ? [m.flashDir.x * sin(m.yaw) + m.flashDir.z * cos(m.yaw), m.flashDir.x * cos(m.yaw) - m.flashDir.z * sin(m.yaw)] : [-1, 0];
  const toward = habitOf(m, 2);
  p.blaze.forEach((o, i) => {
    swing(m, `blaze${i}`, o, dt, {
      x: clamp(fb - 0.15 * v + blown[0] * hurt + 0.42 * toward + 0.09 * sin(t * (2.9 + i * 0.7) + i * 2), -1.3, 1.3),
      z: clamp(lr - blown[1] * hurt - (m.yawRate || 0) * 0.12 + 0.1 * sin(t * (2.3 + i * 0.6) + i * 1.3), -1.2, 1.2), stiff: 90 - i * 14, damp: 6.5,
    });
    const lick = max(0.08, B.k * (1 + 0.1 * sin(t * (11 + i * 2.3) + i) + 0.07 * sin(t * (21 - i * 3) + i * 2)));
    const wide = 0.62 + 0.38 * min(1.2, lick);
    o.scale.set(wide, lick, wide);
  });
  const face = 1 - 0.42 * low + 0.06 * flares;
  p.face.scale.set(face, face * (1 + 0.02 * sin(t * 9)), face);
  p.face.position.y = (CASTER_AT.face[1] - 1.4 * low) * U;
  // Its mouth: hardly there, until it throws, or is struck.
  p.maw.scale.set(1 + 0.2 * m.fighting.sp.jaw, 0.3 + 2.6 * m.fighting.sp.jaw + 0.9 * clamp(C.hk, 0, 1), 1);
}

function hung(m, dt, C) {
  const p = m.model.parts;
  const [fb, lr] = drift(m, C, clock(m));
  swing(m, 'pot', p.pot, dt, { x: clamp(-p.hip.rotation.x + fb, -0.9, 0.9), z: clamp(-p.hip.rotation.z + lr, -0.2, 0.7), stiff: 44, damp: 2.8 });
  for (const k of ['L', 'R']) sleeves(m, k, dt, fb);
}
/** Its sleeves hang from the elbow, under the arm when that is held out and round it when it is not. */
function sleeves(m, k, dt, fb) {
  const p = m.model.parts;
  const a = p.hip.rotation.x + p.body.rotation.x + p[`arm${k}`].rotation.x + p[`elbow${k}`].rotation.x;
  swing(m, `sleeve${k}`, p[`sleeve${k}`], dt, { x: clamp(-PI / 2 - a, -0.5, 1.1) * 0.8 + fb * 0.4, stiff: 60, damp: 5 });
}

const SPARK = [MAGMA.white, MAGMA.fireHi, MAGMA.fire, MAGMA.fireDeep];
/** Sparks off its head, ash off its robe, the air drawn into what it presses together, and what a throw leaves. */
function sheds(m, C, { s, press, draw }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const S = m.holds;
  const at = (o, x = 0, y = 0, z = 0) => o.localToWorld(_v.set(x * U, y * U, z * U));
  const fx = (vx, vy, vz, colour, size, life, falls) => g.fx.emit(_v.x, _v.y, _v.z, vx, vy, vz, colour, size, life, falls);
  for (const { R } of monsterEvents(m, 'sparks', 5, (m.flame?.k || 0) > 0.7)) {
    at(p.head, (R() - 0.5) * 7, 14 + R() * 8, (R() - 0.5) * 6);
    fx((R() - 0.5) * 0.5, 1 + R(), (R() - 0.5) * 0.5, SPARK[(R() * 4) | 0], 0.04 + R() * 0.04, 0.9 + R() * 0.6, -0.5);
  }
  for (const { R } of monsterEvents(m, 'ash', 3 + 2 * min(4, hypot(m.avx || 0, m.avz || 0)))) {
    const a = R() * 2 * PI;
    at(p.hip, sin(a) * 8, -8 - R() * 11, cos(a) * 8);
    fx((R() - 0.5) * 0.4, 0.2 + R() * 0.4, (R() - 0.5) * 0.4, R() > 0.75 ? MAGMA.fire : MAGMA.ash, 0.05 + R() * 0.04, 1 + R() * 0.7, 0.1);
  }
  const ball = at(p.orb).clone();
  for (const { R } of monsterEvents(m, 'draws', 46, press > 0.15 && s < 0)) {
    const [a, b, far] = [R() * 2 * PI, (R() - 0.5) * 2.4, 0.7 + R() * 0.5];
    _v.set(ball.x + sin(a) * cos(b) * far, ball.y + sin(b) * far, ball.z + cos(a) * cos(b) * far);
    fx((ball.x - _v.x) * 3.4, (ball.y - _v.y) * 3.4, (ball.z - _v.z) * 3.4, SPARK[(R() * 3) | 0], 0.06 + R() * 0.03, 0.28, 0);
  }
  for (const { R } of monsterEvents(m, 'trail', 30, draw > press && s < 0)) {
    _v.set(ball.x + (R() - 0.5) * 0.4, ball.y + (R() - 0.5) * 0.4, ball.z + (R() - 0.5) * 0.4);
    fx((R() - 0.5) * 0.6, 0.6 + R(), (R() - 0.5) * 0.6, SPARK[1 + ((R() * 3) | 0)], 0.06 + R() * 0.05, 0.4, -0.5);
  }
  if (S.lit) {
    // Another has caught.
    S.lit = false;
    g.fx.burst?.(ball.x, ball.y, ball.z, [MAGMA.white, MAGMA.fireHi, MAGMA.fire], 9, 2.2, 0.07, 0.4);
  }
  if (s == null || s < 0 || s > 0.3 || m.slung === m.stateN) return;
  m.slung = m.stateN;
  p.footL.getWorldPosition(_v);
  g.fx.dust?.(_v.x, m.y, _v.z, 6, 1.5, MAGMA.ash);
}

/* ------------------------------------------------------------ the end of it ------------------------------------------------------------ */

/** Its robe is on the floor by now. */
const DOWN = [0.34, 1.12];
/** How low what is left of it lies, in its units. */
const HEAP = 2.6;

/** It goes up like paper: the fire in its head leaps and runs down through it, the robe falls in on nothing, and the basket drops and rolls away with the last of the face still in it. */
function apart(m, dt, u, side, onHit) {
  const { parts: p, mat, fire, ember } = m.model;
  const D = (m.comes ||= (() => {
    const R = monsterDice(m, 'apart');
    const r = () => R() - 0.5;
    return {
      hip: p.hip.position.y, k: m.flame?.k ?? 1,
      list: [
        ...(p.orb.visible ? [{ o: p.orb, at: 0.08, v: [-0.5, 0.5, 0.9 + r() * 0.4], spin: [2, 0, 1], lie: 'roll', big: true, bounce: 0.1 }] : []),
        { o: p.head, at: 0.56, v: [side * 0.75, 0.9, 1], spin: [3, 0.6, side * -2.4], lie: 'long', big: true, bounce: 0.34 },
        { o: p.pot, at: 0.62, v: [0.5, 0.2, 0.3], spin: [1, 0, -2], lie: 'long', big: true, bounce: 0.2 },
        { o: p.elbowL, at: 0.72, v: [-0.5, 0.1, 0.7 + r() * 0.3], spin: [1.4, 0, 1.2], lie: 'long', big: true, bounce: 0.14 },
        { o: p.elbowR, at: 0.78, v: [0.5, 0.1, 0.5 + r() * 0.3], spin: [1.2, 0, -1.2], lie: 'long', big: true, bounce: 0.14 },
        { o: p.hip, at: 1.2, v: [0, 0, 0], spin: [0, 0, 0], lie: 'top', big: true, bounce: 0 },
      ],
    };
  })());
  p.mote.visible = false;
  // Its arms fly up.
  if (u < 0.6) {
    const f = soon(dt, 11);
    const go = (o, x, y, z) => { o.rotation.x += (x - o.rotation.x) * f; o.rotation.y += (y - o.rotation.y) * f; o.rotation.z += (z - o.rotation.z) * f; };
    go(p.armL, -2.4, 0, -0.7);
    go(p.armR, -2.6, 0, 0.6);
    go(p.elbowL, -0.5, 0, 0);
    go(p.elbowR, -0.7, 0, 0);
    if (u < DOWN[0]) go(p.body, -0.2, 0, 0);
    if (u < 0.5) go(p.head, -0.4, 0, 0);
  }
  // And the rest of it is gone from the top down.
  const v = clamp((u - DOWN[0]) / (DOWN[1] - DOWN[0]), 0, 1);
  const k = v * v * (2 - v);
  if (u < 1.2) {
    p.hip.position.y = lerp(D.hip, HEAP * U, k);
    p.hip.rotation.set(p.hip.rotation.x * (1 - soon(dt, 6)), p.hip.rotation.y, p.hip.rotation.z * (1 - soon(dt, 6)));
    p.skirts.scale.set(1 + 0.3 * k, 1 - 0.87 * k, 1 + 0.26 * k);
    p.stole.scale.set(1, 1 - 0.8 * k, 1);
    p.body.scale.set(1 + 0.24 * k, 1 - 0.85 * k, 1 + 0.24 * k);
    if (u > DOWN[0]) p.body.rotation.set(lerp(-0.2, 0.42, k), side * 0.3 * k, side * -0.2 * k);
    for (const s of ['L', 'R']) {
      p[`leg${s}`].scale.setScalar(max(0.01, 1 - 1.04 * k));
      p[`arm${s}`].rotation.x = lerp(p[`arm${s}`].rotation.x, -0.5, u > DOWN[0] ? soon(dt, 5 * k) : 0);
      p[`sleeve${s}`].scale.setScalar(max(0.01, 1 - ramp(0.24, 0.7, u)));
    }
  }
  const leaps = ramp(0, 0.14, u) * (1 - ramp(0.26, 0.6, u));
  const all = ramp(0.2, 0.5, u) * (1 - ramp(0.9, 2.1, u));
  lights(fire, max(0.06, lerp(0.8 * (1 - ramp(1, 2.2, u)), 1.5, all)), all);
  // The face goes on looking out, and is gone.
  const last = 1 - ramp(0.8, 2.2, u);
  lights(ember, max(0.05, last * (0.94 + 0.12 * sin(u * 37))));
  const t = clock(m);
  p.blaze.forEach((o, i) => o.scale.set(1, max(0.01, (D.k * (1 - ramp(0.3, 1.5, u)) + 0.95 * leaps) * (1 + 0.12 * sin(t * 17 + i * 2))), 1));
  p.face.scale.setScalar(max(0.4, 1 - 0.6 * ramp(0.7, 2.1, u)));
  p.maw.scale.set(1.2, 1.7 * (1 - ramp(0.9, 1.6, u)) + 0.3, 1);
  const burnt = ramp(0.3, 1.3, u);
  mat.color.setRGB(lerp(1, 0.55, burnt), lerp(1, 0.52, burnt), lerp(1, 0.52, burnt));
  if (m.game?.fx?.emit) {
    for (const { R } of monsterEvents(m, 'goesup', 80, u > 0.2 && u < 1.1)) {
      const a = R() * 2 * PI;
      m.obj.localToWorld(_v.set(sin(a) * 0.3, R() * p.hip.position.y * 1.5, cos(a) * 0.3));
      m.game.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.8, 1.6 + R() * 1.6, (R() - 0.5) * 0.8, SPARK[(R() * 4) | 0], 0.09 + R() * 0.08, 0.5 + R() * 0.4, -1);
    }
    // A thread of smoke out of the basket, once there is nothing else in it.
    for (const { R } of monsterEvents(m, 'smoke', 9, u > 1.5 && u < 2.7)) {
      p.head.localToWorld(_v.set(0, 7 * U, 0));
      m.game.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.2, 0.7 + R() * 0.3, (R() - 0.5) * 0.2, MAGMA.ash, 0.12 + R() * 0.06, 1.1, -0.2);
    }
  }
  return fallApart(m, u, D.list, (b, hard) => {
    if (b.o === p.orb) {
      if (!p.orb.visible) return;
      // The ball splashes where it falls.
      p.orb.visible = false;
      p.orb.getWorldPosition(_v);
      m.game?.fx?.burst?.(_v.x, m.y + 0.2, _v.z, [MAGMA.white, MAGMA.fireHi, MAGMA.fire, MAGMA.fireDeep], 22, 3.8, 0.11, 0.6);
    } else onHit?.(b, hard);
  });
}

const LOOK = {
  unit: U, bones: CASTER_BONES, burns: true, kind: CASTER_KIND, skirts: 'skirts', skirtTop: -1,
  hem: { stiff: 44, damp: 5.5, wide: 0.26, long: { room: -0.06 } }, cloths: { stole: { top: -1, stiff: 50, damp: 5 } },
  gait: { stride: 0.72, lift: 0.06, swing: 0.55, wide: 0.02 },
  extra(p, hang) {
    p.stole = hang(p.hip, CASTER_AT.stole, 'stole');
    p.pot = hang(p.hip, CASTER_AT.pot, 'pot');
    p.face = hang(p.head, CASTER_AT.face, 'face');
    p.maw = hang(p.face, CASTER_AT.maw, 'maw');
    p.blaze = ['blazeA', 'blazeB', 'blazeC'].map((k, i) => hang(p.head, CASTER_AT.blaze[i], k));
    for (const k of ['L', 'R']) p[`sleeve${k}`] = hang(p[`elbow${k}`], [0, 0, 0], `sleeve${k}`);
    p.orb = hang(p.hip.parent, [0, 0, 0], null);
    p.coal = hang(p.orb, [0, 0, 0], 'orb');
    p.licks = hang(p.orb, [0, 0, 0], 'licks');
    p.mote = hang(p.hip.parent, [0, 0, 0], 'mote');
    p.gun = p.orb;
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildEmberCaster() {
  const model = buildMan(emberCasterForm(), LOOK);
  model.fire.toneMapped = false;
  // The fire of its own is not the fire in the cracks of it: one goes on when the other is out.
  model.ember = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  for (const o of [model.parts.head, model.parts.orb, model.parts.mote]) o.traverse((n) => { if (n.material === model.fire) n.material = model.ember; });
  model.fighter.offers = 0.2;
  // A picture of one is taken as it is built: the fire over its hand from the first.
  const still = { model, obj: model.root, t: 0, phase: 0, state: 'stand', fighting: { sp: CALM } };
  carries(still, 0, null, { s: null, draw: 0, press: 0 });
  return model;
}
