import * as THREE from 'three';
import { ramp, soon } from './beastMoves.js';
import { keysAt } from './blow.js';
import { drapeWing, holdWing, wingBetween } from './dragonSail.js';
import { drawFins, layRib } from './finSail.js';
import { ownPhase } from './monsterDice.js';
import { hash3 } from '../engine/voxel.js';
import { BACK, BACK_R, BITE_AT, GRAND_U as U, NECK, NECK_R } from './grandioseForm.js';

/**
 * How Grandiose moves (src/entities/grandioseAI.js says when). He swims: his back rises and dips through the surface, his
 * tail comes round after him along the way he went, and his neck stands up out of the water like a snake's.
 *
 * A pose is a handful of numbers (STAND). The neck is not turned bone by bone: a pose says where the skull is and which way
 * it looks, and the six bones are laid along a curve from his shoulders to it. So a bite closes on a place, whatever the
 * rest of him is doing.
 */
const { sin, cos, min, max, abs, PI, hypot, floor, asin, atan2 } = Math;
const TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const near = (a) => atan2(sin(a), cos(a));

/** Where his shoulders ride: the height of them over the root, how far ahead of it they are, and where the water comes to. */
export const RIDE = { y: 8.7, z: 14, water: 10.4 };
/** The neck's first joint, from the shoulders'. */
const ROOT = [0, 1.2, 1.4];
const LONG = NECK.reduce((a, b) => a + b, 0);
/** How far ahead of his middle his jaws close when he strikes, in units: nine cells of the world at his size. */
const FAR = 62;
const STRIKE = { f: FAR - RIDE.z - BITE_AT * cos(0.5), h: 13.2 + BITE_AT * sin(0.5) };

/**
 * `y z lean turn roll side` the shoulders, from where they ride (lean is nose up); `f h s` the skull, ahead of them, over
 * the water and to his left; `np` how steeply the neck leaves the shoulders; `up look tilt` which way the skull faces (nose down,
 * to his left, on its side); `wing` 0 shut to 1 spread, `high` raised over him, `slap` pressed down; `frill` and `crest` the
 * fins of his cheeks and his back, 0 laid flat to 1 on end; `hump` how far his back rises and dips, `coil` how far it lies curled,
 * `arc` how far it bows, `tail` how high the end of it is held, `lash` thrown to his left; `arms` 0 trailing to 1 reached out,
 * `limp` how far his wings hang.
 */
export const STAND = {
  y: 0, z: 0, lean: 0.34, turn: 0, roll: 0, f: 7, h: 30, s: 0, np: 0.8, up: 0.08, look: 0, tilt: 0, jaw: 0.03,
  wing: 1, high: 0.62, slap: 0, frill: 0.4, crest: 0.7, hump: 3.6, coil: 1, arc: 0, tail: 5, lash: 0, arms: 0.3, limp: 0,
};
const NAMES = Object.keys(STAND);
const SWIM = { ...STAND, tail: 0, lean: 0.12, f: 29, h: 17, np: 0.5, up: 0.02, wing: 1, high: 0, frill: 0.1, crest: 0.34, hump: 3.6, coil: 0, arms: 0 };
const HUNT = { ...STAND, y: 1.2, lean: 0.5, f: 3, h: 35, np: 0.95, tail: 0, up: 0.3, jaw: 0.1, wing: 1, high: 0.55, frill: 0.8, crest: 1, hump: 2.4, coil: 0.35, arms: 0.6 };

const REARED = { ...HUNT, y: 3, z: -5, lean: 0.7, f: -1, h: 44, np: 1.62, up: -0.1, jaw: 0.95, high: 0.85, frill: 1, crest: 1, hump: 1.5, arms: 0.9 };
const BIT = { ...HUNT, y: 1.5, z: 6, lean: 0.24, ...STRIKE, np: 0.8, up: 0.5, jaw: 0.02, high: 0.05, slap: 0.1, frill: 0.5, crest: 0.8, arms: 0.4 };
const LOW = { ...HUNT, y: -1, lean: 0.2, np: 0.86, jaw: 0.6, high: 0.2, frill: 0.9, crest: 0.9, hump: 1.5 };
const TOWER = { ...HUNT, y: 11, z: -5, lean: 1.02, f: -3, h: 55, np: 1.6, up: -0.42, jaw: 0.8, high: 1, frill: 1, crest: 1, hump: 0, arms: 1 };
const DOWN = { ...HUNT, y: -2.5, z: 8, lean: -0.04, f: 38, h: 6, np: 0.36, up: 0.16, jaw: 0.5, high: -0.05, slap: 0.42, frill: 0.7, crest: 0.8, hump: 0.5, arms: 0.5, tail: 9 };
const DRAWN = { ...HUNT, z: -7, lean: 0.62, f: -4, h: 36, np: 1.62, up: 0.02, jaw: 0.2, high: 0.7, frill: 1, crest: 1 };
const POUR = { ...HUNT, z: 5, lean: 0.34, f: 17, h: 29, np: 1.05, up: 0.44, jaw: 0.92, high: 0.4, frill: 1, crest: 1 };
const SUNG = { ...HUNT, y: 3, lean: 0.66, f: 9, h: 43, np: 1.5, up: -0.62, jaw: 1, high: 0.9, frill: 1, crest: 1, arms: 0.9 };
const UNDER = { ...SWIM, lean: -0.42, f: 34, h: -9, np: -0.3, up: 0.6, jaw: 0.02, wing: 0.2, frill: 0, crest: 0.05, hump: 0, tail: 16 };
const DEEP = { ...SWIM, lean: -0.05, f: 42, h: 4, np: 0.1, up: 0.05, jaw: 0.02, wing: 0.15, frill: 0, crest: 0.05, hump: 1 };
const LEAP = { ...SWIM, lean: 0.1, f: 44, h: 16, np: 0.34, up: -0.2, jaw: 0.95, wing: 1, high: 0.5, frill: 1, crest: 1, hump: 0, arc: 0.1, arms: 1 };
const FALL = { ...LEAP, f: 45, h: 5, np: 0.1, up: 0.2, jaw: 0.7, high: 0.75, arc: 0.12 };

/** [seconds from the moment it lands, a pose or null for whatever he was doing, how it is come to]. */
const BLOWS = {
  bite: [[-0.55, null], [-0.24, REARED, 'out'], [-0.12, { ...REARED, z: -6.5, h: 45, up: -0.16, jaw: 1.05 }, 'lin'], [0, BIT, 'in'], [0.1, { ...BIT, z: 7, h: BIT.h - 4, up: 0.62, jaw: 0 }, 'out'],
    [0.2, { ...BIT, h: BIT.h - 1, tilt: 0.34, look: 0.12, jaw: 0 }], [0.32, { ...BIT, h: BIT.h + 2, tilt: -0.26, look: -0.1, jaw: 0.04 }], [0.85, null]],
  // The crown brought round low, from his left to his right.
  reap: [[-0.55, null], [-0.22, { ...LOW, turn: 0.4, s: 27, f: 13, h: 26, look: 1.05, tilt: 0.62, up: 0.2, lash: -0.5 }, 'out'], [-0.13, { ...LOW, turn: 0.44, s: 28, f: 11, h: 27, look: 1.12, tilt: 0.7, up: 0.2, lash: -0.6 }, 'lin'],
    [0, { ...LOW, turn: 0.05, z: 5, s: 5, f: 33, h: 15.5, look: 0.18, tilt: 0.42, up: 0.16, jaw: 0.75 }, 'in'], [0.14, { ...LOW, turn: -0.36, s: -26, f: 17, h: 17, look: -0.95, tilt: -0.2, up: 0.1, lash: 0.6 }, 'lin'],
    [0.3, { ...LOW, turn: -0.42, s: -28, f: 12, h: 21, look: -1.1, tilt: -0.34, up: 0.1, lash: 0.7 }, 'out'], [0.95, null]],
  // Up out of the water to his waist, and all of it thrown down.
  slam: [[-0.55, null], [-0.2, TOWER, 'out'], [-0.13, { ...TOWER, h: 56, up: -0.5 }, 'lin'], [0, DOWN, 'in'], [0.1, { ...DOWN, y: -4, h: 3.4, tail: 13 }, 'out'], [0.36, { ...DOWN, y: -3, h: 5, jaw: 0.2 }], [1, null]],
  // The lake out of his throat.
  spout: [[-0.55, null], [-0.2, DRAWN, 'out'], [-0.13, { ...DRAWN, z: -8, jaw: 0.35 }, 'lin'], [-0.02, POUR, 'in'], [0.42, { ...POUR, z: 3.6, f: 15.5, up: 0.4 }, 'lin'], [0.95, null]],
  roar: [[-0.4, null], [-0.08, { ...DRAWN, h: 30, up: 0.4, jaw: 0.1 }, 'io'], [0.12, SUNG, 'out'], [0.95, { ...SUNG, h: 45 }, 'lin'], [1.5, null]],
  tidalbreach: [[-0.55, null], [-0.44, { ...SUNG, h: 41, up: -0.3, jaw: 0.6 }, 'out'], [-0.27, UNDER, 'in'], [-0.1, DEEP], [0.02, { ...DEEP, f: 45, h: 10, up: -0.2 }], [0.2, LEAP, 'out'], [0.48, { ...LEAP, high: 0.9 }], [0.75, FALL, 'in'],
    [0.84, { ...DOWN, y: 0 }, 'out'], [1.15, { ...DOWN, y: 0, h: 9, jaw: 0.3 }], [1.9, null]],
  // Struck dead: he throws up his head, and goes over like a tree.
  death: [[0, null], [0.2, { ...SUNG, f: 0, h: 47, up: -0.95, frill: 1 }, 'out'], [0.55, { ...SUNG, f: 3, h: 49, s: 5, up: -0.75, tilt: -0.3, jaw: 0.8, frill: 0.7, high: 0.6 }],
    [1.12, { ...STAND, y: -1, lean: 0.02, roll: 0.55, f: 21, h: 3.4, s: 27, np: 0.6, up: 0.1, look: 0.7, tilt: 1.15, jaw: 0.42, wing: 0.9, high: 0.12, frill: 0.35, crest: 0.4, hump: 1, coil: 0.8, arms: 0.2, limp: 0.5 }, 'in'],
    [1.3, { ...STAND, y: -1.6, lean: 0, roll: 0.8, f: 22, h: 1, s: 29, np: 0.5, up: 0.1, look: 0.76, tilt: 1.3, jaw: 0.5, wing: 0.8, high: 0.05, frill: 0.2, crest: 0.25, hump: 0.6, coil: 0.9, arms: 0.1, limp: 1 }, 'out'],
    [2.4, { ...STAND, y: -3, lean: -0.1, roll: 1.25, f: 20, h: -7, s: 30, np: 0.4, up: 0.24, look: 0.9, tilt: 1.5, jaw: 0.6, wing: 0.55, high: 0.1, frill: 0.1, crest: 0.12, hump: 0, coil: 1, arms: 0, limp: 1 }]],
};
/** What he does left alone, `u` seconds in. */
const HABITS = [
  // Nose down to the water; he drinks, and blows it out over his back.
  [[0, null], [0.9, { ...STAND, lean: 0.2, f: 24, h: 18, np: 1, up: 0.56, frill: 0.05 }], [1.7, { ...STAND, lean: 0.2, f: 24, h: 15.4, np: 1, up: 0.6, jaw: 0.16, frill: 0.05 }], [2.5, { ...STAND, h: 41, f: 10, up: -0.66, jaw: 0.1, frill: 0.5 }], [2.8, { ...STAND, h: 40, f: 10, up: -0.6, jaw: 0.6, frill: 0.8 }], [3.9, null]],
  // Round over his shoulder, to nose along his own flank.
  [[0, null], [1.1, { ...STAND, turn: -0.12, roll: -0.1, f: 2, h: 27, s: 20, up: 0.34, look: 1.75, tilt: 0.12, frill: 0.1, wing: 0.9, high: 0.3 }], [1.7, { ...STAND, turn: -0.12, roll: -0.1, f: -1, h: 23, s: 22, up: 0.5, look: 2, tilt: 0.3, jaw: 0.14, frill: 0.05, wing: 0.9, high: 0.3 }],
    [2.3, { ...STAND, turn: -0.12, roll: -0.1, f: -2, h: 25, s: 22, up: 0.42, look: 2.05, tilt: 0.05, frill: 0.05, wing: 0.9, high: 0.3 }], [3.6, null]],
  // A yawn, with every fin he has.
  [[0, null], [1, { ...STAND, f: 8, h: 39, up: -0.34, jaw: 0.5, frill: 0.8, crest: 1, wing: 1, high: 0.6 }], [1.9, { ...STAND, f: 7, h: 40, up: -0.42, jaw: 1, tilt: 0.12, frill: 1, crest: 1, wing: 1, high: 0.85 }], [2.4, { ...STAND, f: 10, h: 37, up: -0.1, jaw: 0.1, tilt: -0.1, frill: 0.4, wing: 0.8, high: 0.3 }], [3.4, null]],
  // The fluke up out of the water, and down flat on it.
  [[0, null], [1.1, { ...STAND, f: 9, h: 28, look: 0.5, tail: 74, hump: 1.5, coil: 0.7, lash: 0.5 }], [1.7, { ...STAND, f: 9, h: 28, look: 0.6, tail: 82, hump: 1.5, coil: 0.7, lash: -0.4 }], [1.92, { ...STAND, f: 7, h: 31, look: 0.4, tail: -8, coil: 0.8 }, 'in'], [2.4, { ...STAND, tail: 0 }], [3.4, null]],
];
const SLOT = 8.5;
/** Which habit he is in, and how far into it, `t` seconds on World 1's clock. */
export function habitOf(m, t, seed) {
  const n = floor(t / SLOT);
  const pick = floor(hash3(n, seed, 3, 81) * (HABITS.length + 1.4));
  return HABITS[pick] ? { keys: HABITS[pick], u: t - n * SLOT, pick } : null;
}

/* ------------------------------------------------------------ laying the neck ------------------------------------------------------------ */

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const pts = Array.from({ length: NECK.length + 1 }, V);
const curve = Array.from({ length: 25 }, V);
const [_n0, _s, _t0, _t1, _a, _b, _d, _p] = [V(), V(), V(), V(), V(), V(), V(), V()];
const [_q, _r, _hub, _head, _inv] = [Q(), Q(), Q(), Q(), Q()];
const _e = new THREE.Euler();
const AHEAD = new THREE.Vector3(0, 0, 1);

function bow(k) {
  let long = 0;
  _a.copy(_n0).addScaledVector(_t0, k);
  _b.copy(_s).addScaledVector(_t1, -k * 0.82);
  for (let i = 0; i < curve.length; i++) {
    const u = i / (curve.length - 1);
    const w = 1 - u;
    curve[i].set(0, 0, 0).addScaledVector(_n0, w * w * w).addScaledVector(_a, 3 * w * w * u).addScaledVector(_b, 3 * w * u * u).addScaledVector(_s, u * u * u);
    if (i) long += curve[i].distanceTo(curve[i - 1]);
  }
  return long;
}
/** Lays the joints from `_n0` to `_s`, leaving along `_t0` and coming in along `_t1`: the bones keep their length. */
function layNeck() {
  _d.subVectors(_s, _n0);
  const far = _d.length();
  if (far > LONG * 0.985) _s.copy(_n0).addScaledVector(_d, (LONG * 0.985) / far);
  // How far the curve swells between them is what takes up the slack.
  let [lo, hi] = [0, LONG * 1.5];
  for (let i = 0; i < 12; i++) {
    const k = (lo + hi) / 2;
    if (bow(k) > LONG) hi = k;
    else lo = k;
  }
  const all = bow(lo);
  let at = 0;
  let i = 1;
  let want = 0;
  pts[0].copy(_n0);
  for (let j = 1; j <= NECK.length; j++) {
    want += (NECK[j - 1] / LONG) * all;
    while (i < curve.length - 1 && at + curve[i].distanceTo(curve[i - 1]) < want) at += curve[i].distanceTo(curve[i++ - 1]);
    const leg = curve[i].distanceTo(curve[i - 1]) || 1;
    pts[j].lerpVectors(curve[i - 1], curve[i], clamp((want - at) / leg, 0, 1));
  }
  for (let n = 0; n < 6; n++) {
    pts[NECK.length].copy(_s);
    for (let j = NECK.length - 1; j >= 0; j--) pts[j].sub(pts[j + 1]).setLength(NECK[j]).add(pts[j + 1]);
    pts[0].copy(_n0);
    for (let j = 1; j <= NECK.length; j++) pts[j].sub(pts[j - 1]).setLength(NECK[j - 1]).add(pts[j - 1]);
  }
}

/* ------------------------------------------------------------ the whole of him ------------------------------------------------------------ */

const WING_OUT = { roll: -0.1, sweep: 0.34, raise: 0.1, fold: -0.3, hand: 0.3, bend: -0.12, tip: -0.14, spread: 1, curl: 0, billow: 0.35 };
const WING_IN = { roll: -0.5, sweep: 1.16, raise: 0.02, fold: 0.05, hand: 0.24, bend: -0.1, tip: -0.1, spread: 0.1, curl: 0, billow: 0 };
const WING_UP = { roll: -0.6, sweep: 0.2, raise: 0.98, fold: -0.46, hand: 0.5, bend: 0.3, tip: 0.1, spread: 1, curl: -0.12, billow: 0.5 };
const held = {};
const CURL = [0, 0.12, 0.24, 0.32, 0.26, 0.06, -0.2, -0.38, -0.46, -0.44, -0.4];

const fresh = (m) => ({
  at: { ...STAND }, P: { ...STAND }, go: 0, run: 0, wary: 0, c: 0, beat: 0, trail: Array(BACK_R.length).fill(m.vyaw ?? m.yaw ?? 0), curl: 1, breath: 0, hot: 0,
  lag: Q(), flow: 0, sway: 0, wake: 0, spd: 0,
});
/** What he keeps from one frame to the next. */
export const serpent = (m) => (m.serpent ||= fresh(m));

/** Lays him out as `P` says. `W` holds what runs through him: { c the swimming wave, go, beat, t, trail, yaw, flow, dt }. */
function lay(model, P, W) {
  const { parts: p } = model;
  const { hub, necks, head, jaw, segs, fluke } = p;
  hub.position.set(0, (RIDE.y + P.y) * U, (RIDE.z + P.z) * U);
  _e.set(-P.lean, P.turn, P.roll, 'YXZ');
  hub.quaternion.setFromEuler(_e);
  _hub.copy(hub.quaternion);

  /* The neck, laid from his shoulders to his skull; the skull holds its own way of looking. */
  _n0.set(...ROOT).applyQuaternion(_hub).add(_p.set(0, RIDE.y + P.y, RIDE.z + P.z));
  _s.set(P.s, RIDE.water + P.h, RIDE.z + P.z * 0.4 + ROOT[2] + P.f);
  const lead = atan2(P.s, max(6, P.f + 8)) * 0.6;
  _t0.set(sin(lead) * cos(P.np), sin(P.np), cos(lead) * cos(P.np));
  _e.set(P.up, P.look, P.tilt, 'YXZ');
  _head.setFromEuler(_e);
  _t1.copy(AHEAD).applyQuaternion(_head);
  layNeck();
  _q.copy(_hub);
  _inv.copy(_hub).invert();
  _d.copy(AHEAD).applyQuaternion(_q);
  for (let i = 0; i < necks.length; i++) {
    // Each bone turned from the one before it by no more than it needs, so the neck never twists.
    _a.subVectors(pts[i + 1], pts[i]).normalize();
    _r.setFromUnitVectors(_d, _a).multiply(_q);
    necks[i].quaternion.copy(_inv).multiply(_r);
    _q.copy(_r);
    _inv.copy(_r).invert();
    _d.copy(_a);
  }
  head.quaternion.copy(_inv).multiply(_head);
  jaw.rotation.x = P.jaw * 0.72;

  /* His back: through the water behind his shoulders in its own rise and fall, the end of it held where the pose says. */
  const n = segs.length;
  let y = RIDE.y + P.y - sin(P.lean) * BACK * cos(P.roll);
  let was = -P.lean;
  let turned = P.turn;
  _q.copy(_hub);
  const line = RIDE.y - 1.4;
  for (let i = 1; i < n; i++) {
    const k = i / (n - 1);
    const lift = P.tail * max(0, k - 0.45) ** 1.5 * 2.45;
    const want = line - k * 2.4 + lift + P.hump * min(1, i * 0.4) * sin(W.c - i * 1.02 + 2.2) * (1 - 0.35 * k);
    let a = asin(clamp((want - y) / BACK, -0.72, 0.72)) * (P.arc ? 0 : 1);
    a = was + clamp(a - was, -0.5, 0.5);
    if (P.arc) a = lerp(a, was - P.arc, min(1, abs(P.arc) * 14));
    y += sin(a) * BACK;
    const round = near((W.trail[i] ?? 0) - (W.trail[i - 1] ?? 0));
    const wave = (0.035 + 0.017 * i) * (0.22 + 0.78 * W.go) * sin(W.c - i * 0.66) + P.lash * 0.07 * k;
    // Each bone is turned the way it lies in the water, not by what the one before it does: rolled over, he does not dive.
    turned += clamp(round + wave + CURL[i] * P.coil, -0.62, 0.62);
    _e.set(a, turned, P.roll * (1 - k) ** 1.4, 'YXZ');
    _r.setFromEuler(_e);
    segs[i].quaternion.copy(_q.invert()).multiply(_r);
    _q.copy(_r);
    was = a;
  }
  fluke.rotation.set(-was * 0.3, clamp((0.25 + 0.4 * W.go) * sin(W.c - n * 0.66 - 0.5) + P.lash * 0.4, -0.8, 0.8), 0, 'YXZ');

  /* His arms trail along his ribs, and open as he rears. */
  p.arms.forEach((A, i) => {
    const s = i ? -1 : 1;
    const paddle = sin(W.c + i * PI) * 0.2 * (1 - P.arms * 0.6);
    A.a.rotation.set(lerp(1.15, -0.75, P.arms) + paddle, 0, s * lerp(0.42, 0.62, P.arms), 'ZXY');
    A.f.rotation.set(lerp(-0.5, -1.05, P.arms) + paddle * 0.7, 0, s * -0.16);
    A.h.rotation.set(lerp(0.7, 0.5, P.arms) - paddle, 0, 0);
  });

  /* His wings: rowing him along, spread on the water, or up over him. */
  for (const w of p.wing) {
    wingBetween(WING_IN, WING_OUT, clamp(P.wing, 0, 1), held);
    if (P.high > 0) wingBetween({ ...held }, WING_UP, min(1, P.high), held);
    const amp = W.row;
    const b = W.beat;
    held.raise += amp * 0.52 * sin(b) - P.slap;
    held.sweep += amp * 0.26 * sin(b + 1.2);
    held.roll += amp * 0.3 * cos(b);
    held.bend += amp * 0.44 * sin(b - 1) - P.slap * 0.2;
    held.tip += amp * 0.5 * sin(b - 1.8) + P.slap * 0.25;
    held.billow *= 1 + amp * sin(b - 0.6);
    held.bend -= P.limp * 0.62;
    held.tip -= P.limp * 0.62;
    // One dips and the other rises as he leans.
    held.raise -= w.side * P.roll * 0.5;
    holdWing(w, held);
    drapeWing(w);
  }
  layFins(model, P, W);
}

/* ------------------------------------------------------------ the fins ------------------------------------------------------------ */

const M = Array.from({ length: 24 }, () => new THREE.Matrix4());
const _pos = V();
const _dir = V();
const _to = V();
const _i3 = Q();
/** The joints' places in the root's own frame: 0 the shoulders, 1-6 the neck, 7 the skull, 8 the jaw, 9- the back, last the fluke. */
function places({ hub, necks, head, jaw, segs, fluke }) {
  hub.updateMatrix();
  M[0].copy(hub.matrix);
  necks.forEach((g, i) => (g.updateMatrix(), M[i + 1].multiplyMatrices(M[i], g.matrix)));
  head.updateMatrix();
  M[7].multiplyMatrices(M[6], head.matrix);
  jaw.updateMatrix();
  M[8].multiplyMatrices(M[7], jaw.matrix);
  for (let i = 1; i < segs.length; i++) {
    segs[i].updateMatrix();
    M[8 + i].multiplyMatrices(i === 1 ? M[0] : M[7 + i], segs[i].matrix);
  }
  fluke.updateMatrix();
  M[8 + segs.length].multiplyMatrices(M[7 + segs.length], fluke.matrix);
}
/** A rib of `fin` rooted at (x, y, z) units in joint `j`, along (dx, dy, dz) there, bending toward `to` (a world-frame way, or none). */
function rib(fin, r, j, x, y, z, dx, dy, dz, len, bx = 0, by = 0, bz = 0) {
  _pos.set(x * U, y * U, z * U).applyMatrix4(M[j]);
  _dir.set(dx, dy, dz).normalize().transformDirection(M[j]);
  layRib(fin, r, _pos.x, _pos.y, _pos.z, _dir.x, _dir.y, _dir.z, len * U, bx, by, bz);
}

/** How tall the sail stands, from his crown (0) to his fluke (1). */
const tall = (k) => (k < 0.06 ? 7 + k * 60 : k < 0.36 ? 10.6 + 6.4 * sin(((k - 0.06) / 0.3) * PI * 0.62) : 17 * (1 - ((k - 0.36) / 0.64) ** 0.8 * 0.72));
export const SAIL = NECK.length * 2 + (BACK_R.length - 1) * 2 + 1;

function layFins({ parts: p }, P, W) {
  const { fins } = p;
  const { sail, fluke, frill, feeler, beard, keel, pelvic } = fins.of;
  places(p);
  const n = p.segs.length;

  /* The sail, from between his horns to his fluke. It leans the way he is not going, and ripples. */
  const e = lerp(0.24, 1.2, clamp(P.crest, 0, 1));
  let r = 0;
  const spine = (j, z, rad) => {
    const k = r / (SAIL - 1);
    const lean = 0.075 * sin(W.t * 1.9 - r * 0.42) * (0.5 + W.go) - W.flow * (0.12 + k * 0.2) + W.go * 0.1 * sin(W.c - r * 0.33);
    const up = e + 0.05 * sin(W.t * 1.3 - r * 0.6);
    rib(sail, r, j, 0, rad * 0.94, z, lean, sin(up), -cos(up), tall(k) * (0.94 + 0.12 * hash3(r, 3, 1, 95)), 0, 0, 0);
    // Each spine is bowed back a little: laid straight, then drawn toward the tail at its tip.
    _to.set(-lean * 0.5, -0.1, -0.24).transformDirection(M[j]);
    bendRib(sail, r, _to, tall(k) * U * 0.2);
    r++;
  };
  for (let i = NECK.length - 1; i >= 0; i--) for (const u of [0.72, 0.24]) spine(i + 1, NECK[i] * u, lerp(NECK_R[i], NECK_R[i + 1], u));
  for (let i = 0; i < n; i++) for (const u of [0.22, 0.72]) spine(i ? 8 + i : 0, -BACK * u, lerp(BACK_R[i], BACK_R[i + 1], u));
  spine(8 + n, -1, 1.7);

  /* A lesser one under his tail. */
  const from = n - 5;
  for (let i = 0; i < 10; i++) {
    const seg = from + (i >> 1);
    const u = i & 1 ? 0.72 : 0.22;
    const k = i / 9;
    rib(keel, i, 8 + seg, 0, -lerp(BACK_R[seg], BACK_R[seg + 1], u) * 0.9, -BACK * u, 0.1 * sin(W.t * 1.7 - i * 0.5) - W.flow * 0.2, -0.75, -0.7, 4 + 5.5 * sin(PI * (0.12 + k * 0.7)));
  }

  /* The fluke: a fan of long ribs, the tips coming after. */
  const F = fluke.ribs;
  const late = sin(W.c - n * 0.66 - 1.6) * (0.12 + 0.34 * W.go) + W.flow * 0.3 + P.lash * 0.2;
  for (let i = 0; i < F; i++) {
    const a = lerp(1.22, -1.12, i / (F - 1));
    const len = FLUKE[i];
    rib(fluke, i, 8 + n, 0, 0.9 * sin(a), -2.2, 0, sin(a), -cos(a), len);
    _to.set(late, -sin(a) * 0.16, -0.3).transformDirection(M[8 + n]);
    bendRib(fluke, i, _to, len * U * 0.5);
  }

  /* The fins of his cheeks: shut along his neck, or thrown wide like a cobra's hood. */
  const f = clamp(P.frill, 0, 1);
  const shiver = 0.05 * sin(W.t * 13) * max(0, f - 0.7) + 0.035 * sin(W.t * 1.6);
  for (const side of [1, -1]) for (let i = 0; i < 6; i++) {
    const a = lerp(1.02, -0.92, i / 5) * lerp(0.62, 1.04, f) + shiver * (i - 2);
    const out = lerp(0.2, 0.98, f) + shiver;
    rib(frill, i + (side > 0 ? 0 : 6), 7, side * (4.9 + 0.9 * cos(a)), 0.6 + 4.2 * sin(a), -2.6 - i * 0.2, side * out * cos(a), sin(a) * lerp(0.62, 0.94, f), -lerp(1, 0.42, f), FRILL[i] * lerp(0.86, 1.08, f));
    _to.set(-side * 0.2, 0.05, -1).transformDirection(M[7]);
    bendRib(frill, i + (side > 0 ? 0 : 6), _to, FRILL[i] * U * lerp(0.05, 0.24, f));
  }

  /* The beard under his chin. */
  for (let i = 0; i < 5; i++) rib(beard, i, 8, 0, -2.6 + i * 0.12, 20 - i * 3.9, 0.05 * sin(W.t * 2 - i), -0.8, -0.66, [3.4, 5, 6.4, 7.4, 7.6][i]);

  /* His feelers stream out from the snout, and their ends come after it. */
  W.lag.slerp(_i3.setFromRotationMatrix(M[7]), W.dt > 0 ? soon(W.dt, 4.5) : 1);
  for (const side of [1, -1]) for (let i = 0; i < 2; i++) {
    const id = (side > 0 ? 0 : 2) + i;
    const len = i ? 13 : 27;
    const sweep = sin(W.t * 1.15 + side + i * 2);
    if (i) rib(feeler, id, 8, side * 2.3, -1.4, 20, side * 0.6, -0.7, 0.1, len);
    else rib(feeler, id, 7, side * 3.4, 1.6, 27, side * 0.86, 0.12 + sweep * 0.08, 0.5, len);
    _to.set(side * (0.12 + 0.1 * sweep), i ? -0.1 : 0.34 + 0.12 * sin(W.t * 0.9 + side), -1).applyQuaternion(W.lag);
    curlRib(feeler, id, _to, len * U * (i ? 0.7 : 1.05), 0.1 * len * U, W.t * 2.2 + side + i);
  }

  /* The fins of his hips, that steady him. */
  for (const side of [1, -1]) for (let i = 0; i < 4; i++) {
    const flap = 0.34 * sin(W.c - 2.4) * (0.35 + 0.65 * W.go);
    rib(pelvic, (side > 0 ? 0 : 4) + i, 8 + 5, side * 5.4, -1.6, -1 - i * 2.2, side * (0.96 - i * 0.18), -0.36 + flap, -0.34 - i * 0.3, [14, 15, 12, 8.4][i]);
  }
  drawFins(fins);
}
export const FLUKE = [17, 22, 21, 16, 13, 14, 18, 20, 14.5];
const FRILL = [11, 14.6, 16.4, 15.6, 13, 9.6];

/** Draws rib `r` toward `way`, the tip `by` metres and the rest of it less. */
function bendRib({ pts: a, joints: J }, r, way, by) {
  let o = r * J * 3;
  for (let k = 0; k < J; k++, o += 3) {
    const b = (k / (J - 1)) ** 2 * by;
    a[o] += way.x * b;
    a[o + 1] += way.y * b;
    a[o + 2] += way.z * b;
  }
}
/** The same for a feeler, with a wave running out along it. */
function curlRib(fin, r, way, by, wave, at) {
  bendRib(fin, r, way, by);
  const { pts: a, joints: J } = fin;
  let o = r * J * 3;
  for (let k = 0; k < J; k++, o += 3) {
    const u = k / (J - 1);
    a[o + 1] += sin(at - u * 5) * wave * u;
    a[o] += cos(at * 0.8 - u * 4) * wave * 0.6 * u;
  }
}

/* ------------------------------------------------------------ this frame ------------------------------------------------------------ */

const REST_RATE = 0.75;
const BEAT_RATE = 1.5;
const REST = { c: 0.6, go: 0, beat: 0, row: 0, t: 0, trail: [], flow: 0, dt: 0 };
/** How a freshly built one lies, in the codex, the portraits and before his first frame. */
export function standSerpent(model) {
  lay(model, { ...STAND, high: 0.7, frill: 0.85, crest: 1, jaw: 0.3, up: 0.12, tail: 13, hump: 2.6 }, { ...REST, lag: Q() });
}

/**
 * Poses him this frame. `act` is the blow he is in, or whatever else has a beginning and an end: { name, s (seconds from
 * the moment it lands), wind }, or null. Returns the pose.
 */
export function poseSerpent(m, dt, { t, look = 0, act = null, hk = 0 }) {
  const D = serpent(m);
  const st = m.state || 'idle';
  const v = hypot(m.avx || 0, m.avz || 0);
  const calm = /^(idle|wander|stand)$/.test(st);
  const yawRate = clamp(m.yawRate || 0, -2.2, 2.2);
  D.spd += (v - D.spd) * soon(dt, 5);
  D.go += (ramp(0.3, 3, D.spd + abs(yawRate) * 0.7) - D.go) * soon(dt, 3);
  D.run += (ramp(2.4, 5.6, D.spd) - D.run) * soon(dt, 2.6);
  D.wary += ((calm ? 0 : 1) - D.wary) * soon(dt, 3);
  D.c += dt * (REST_RATE + D.go * 1.3 + D.spd * 0.62);
  // At rest the wave through him keeps to the clock, wherever a screen first saw him in it.
  const settled = 1 - ramp(0.01, 0.1, D.go);
  D.c += near(t * REST_RATE - D.c) * soon(dt, 0.9 * settled);
  D.breath = sin(t * 1.1);

  /* What he is about. */
  const T = {};
  const w = D.wary * (1 - 0.75 * D.run);
  const g = max(D.go * 0.55, D.run) * (1 - w * 0.4);
  for (const n of NAMES) T[n] = lerp(lerp(STAND[n], HUNT[n], w), SWIM[n], g);
  const still = (1 - D.go) * (1 - D.wary);
  const glance = sin(t * 0.31) * 0.6 + sin(t * 0.73 + 1.3) * 0.4;
  T.look += clamp(look, -1, 1) * 0.85 + still * glance * 0.8 + yawRate * 0.12;
  T.s += (clamp(look, -1, 1) * 9 + still * glance * 6) * (1 - g) + w * 5 * sin(t * 0.86) + yawRate * 4 * D.go;
  T.f += w * 2.4 * sin(t * 0.57 + 1);
  T.h += D.breath * 0.7 + w * 1.6 * sin(t * 1.72) + still * sin(t * 0.47) * 2;
  T.up += still * 0.12 * sin(t * 0.53 + 2) + D.go * 0.05 * sin(D.c * 2);
  T.tilt += still * 0.1 * sin(t * 0.41) - yawRate * 0.08;
  T.y += 0.7 * sin(t * 1.4) + D.go * 1.1 * sin(D.c + 1.6);
  T.roll += (m.bank || 0) * 0.4 - yawRate * 0.07;
  T.turn += yawRate * 0.1;
  T.jaw += D.wary * 0.05 * max(0, sin(t * 1.1));
  if (/^(dive|under)$/.test(st)) Object.assign(T, st === 'dive' ? UNDER : DEEP);
  for (const n of NAMES) D.at[n] += (T[n] - D.at[n]) * soon(dt, n === 'jaw' ? 10 : n === 'crest' || n === 'frill' ? 5 : 3.4);
  const P = Object.assign(D.P, D.at);

  /* The blow, or a habit, over it. */
  let over = act && BLOWS[act.name] ? { keys: BLOWS[act.name], s: act.s, wind: act.wind } : null;
  if (!over && still > 0.6 && !hk) {
    const h = habitOf(m, t, floor(ownPhase(m) * 97) & 1023);
    if (h) over = { keys: h.keys, s: h.u, wind: 0.55 };
    D.habit = h;
  } else D.habit = null;
  let share = 0;
  if (over) {
    const [a, b, k] = keysAt(over.keys, over.s, over.wind);
    share = lerp(a ? 1 : 0, b ? 1 : 0, k);
    for (const n of NAMES) P[n] = lerp((a || D.at)[n], (b || D.at)[n], k);
  }
  D.share = share;
  if (act?.name === 'roar' || act?.name === 'spout') {
    const loud = ramp(-0.05, 0.1, act.s) * (1 - ramp(0.5, 1, act.s));
    P.look += sin(t * 9) * 0.05 * loud;
    P.tilt += sin(t * 7.3) * 0.06 * loud;
    P.h += sin(t * 31) * 0.24 * loud;
  }
  // Struck: his head is thrown back, and every fin goes up.
  if (hk > 0) {
    P.f -= 6 * hk;
    P.h += 2 * hk;
    P.up -= 0.34 * hk;
    P.tilt += 0.3 * hk;
    P.jaw = max(P.jaw, 0.6 * hk);
    P.frill = max(P.frill, hk);
    P.lean += 0.12 * hk;
  }

  /* His tail comes after him the way a rope is drawn: each bone turns toward the one before it as far as he has gone. */
  const yaw = m.vyaw ?? m.yaw ?? 0;
  const bs = m.baseScale || 1;
  const L = BACK * U * bs;
  D.trail[0] = yaw;
  const pull = (max(D.spd, abs(yawRate) * 1.6) + 0.5) / L;
  for (let i = 1; i < D.trail.length; i++) {
    const off = near(D.trail[i - 1] - D.trail[i]);
    D.trail[i] += off * soon(dt, pull * 1.4);
    const more = near(D.trail[i - 1] - D.trail[i]);
    if (abs(more) > 0.5) D.trail[i] = D.trail[i - 1] - Math.sign(more) * 0.5;
  }
  D.flow += (clamp(yawRate * 0.5, -0.8, 0.8) - D.flow) * soon(dt, 4);

  // So does the beat of his wings.
  D.beat += dt * (BEAT_RATE + 1.3 * D.go + D.run * 0.9 + D.wary * 0.5);
  D.beat += near(t * BEAT_RATE - D.beat) * soon(dt, 0.9 * settled * (1 - ramp(0.01, 0.1, D.wary)));
  const row = lerp(0.24 + 0.72 * max(D.go, D.wary * 0.6), 0.12, share);
  D.row = (D.row ?? row) + (row - (D.row ?? row)) * soon(dt, 8);
  lay(m.model, P, { c: D.c, go: D.go, beat: D.beat, row: D.row, t, trail: D.trail, flow: D.flow, dt, lag: D.lag });
  return P;
}

/** Where the inside of his mouth is, in the world. */
export function mouthOf(m, out, ahead = BITE_AT) {
  return m.model.parts.head.localToWorld(out.set(0, -2 * U, ahead * U));
}
/** Where the joints of his back are over the water, for the foam they make: [x, z, how far out of it] each, in the root's own frame. */
export function humps(m, out = []) {
  const n = m.model.parts.segs.length;
  for (let i = 0; i < n; i++) {
    const e = M[i ? 8 + i : 0].elements;
    out[i] = [e[12], e[14], e[13] / U + BACK_R[i] - RIDE.water];
  }
  return out;
}

