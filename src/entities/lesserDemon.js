import * as THREE from 'three';
import { LESSER, LESSER_U, lesserDemonForm } from './lesserDemonForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot, settleFeet } from './footfall.js';
import { giveChains, hangChains } from './chainHang.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { momentOf, monsterEvents } from './monsterDice.js';
import { monsterVoice } from '../net/hunterSound.js';

/**
 * The Lesser Demon: how its pieces (src/entities/lesserDemonForm.js) hang together, and how it goes. It walks bent over on
 * its toes with its hands at its knees and the ends of its chains dragging after it, always looking at something; after a
 * hunter it runs bent right down with its claws trailing. It strikes with one hand and then the other: down over its
 * shoulder, or both of them across, one behind the other; or it swings the chain round its head and brings that down.
 * What it decides for itself where World 1 does not is in src/entities/demonAI.js.
 */
const U = LESSER_U;
const { sin, cos, max, min, PI } = Math;
const BUSY = /wind|claw|recover|attack|strike|roar/;
const NEVER = /^$/;
/** How long it takes over what it does by itself (demonAI.js), in seconds, and how far into its strike it lands. */
export const LESSER_DUR = { roar: 0.9, wind: 0.45, hit: 0.3, recover: 0.45 };
const LANDS = LESSER_DUR.hit * 0.4;
/** How long it shrieks as it sets off after someone. */
const SCREAM = 1;

export function buildLesserDemon() {
  const form = lesserDemonForm();
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true });
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const hips = joint(root, LESSER.hip, 'hips');
  const body = joint(hips, LESSER.chest, 'chest');
  const neck = joint(body, LESSER.neck, 'neck');
  const head = joint(neck, LESSER.head, 'head');
  const jaw = joint(head, LESSER.jaw, 'jaw');
  const flaps = [joint(hips, LESSER.flapF, 'flapF'), joint(hips, LESSER.flapB, 'flapB')];
  const hem = joint(flaps[0], LESSER.flapG, 'flapG');
  const tail = [];
  for (let i = 0, from = hips, at = LESSER.tail; i < LESSER.tails.length; i++) {
    tail.push(from = joint(from, at, `tail${i}`));
    at = [0, 0, -LESSER.tails[i]];
  }
  const at = ([x, y, z], side) => [x * side, y, z];
  const arms = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const up = joint(body, at(LESSER.arm, side), `arm${s}`);
    const fore = joint(up, [0, -LESSER.fore, 0], `fore${s}`);
    const cuff = joint(fore, [0, -LESSER.cuff, 0], `cuff${s}`);
    const hand = joint(fore, [0, -LESSER.wrist, 0], `hand${s}`);
    const finger = joint(hand, LESSER.finger, `finger${s}`);
    const chain = Array.from({ length: LESSER.lengths }, (_, i) => joint(root, [0, 0, 0], i === LESSER.lengths - 1 ? 'chainEnd' : 'chain'));
    return { side, up, fore, cuff, hand, finger, chain };
  });
  const legs = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(hips, at(LESSER.thigh, side), `thigh${s}`);
    const knee = joint(hip, [0, -LESSER.shin, 0], `shin${s}`);
    const foot = joint(knee, [0, -LESSER.hock, 0], `hock${s}`);
    const toes = joint(foot, LESSER.toes, `toes${s}`);
    return { hip, knee, foot, toes, bend: 1, sole: (LESSER.pad - LESSER.toes[1]) * U, toe: LESSER.toes[2] * U, heel: 0 };
  });
  const model = {
    root, body, mat, fire, tris: form.tris,
    parts: { hips, body, chest: body, neck, head, jaw, cloth: flaps, hem, tail, arms, legs: legs.map((l) => l.hip), strikers: arms.map((a) => ({ node: a.finger, kind: 'claw' })) },
  };
  giveFeet(model, { legs, lift: 0.16, soft: 0.02, stride: 0.95, heels: false, roll: 0.9, hang: 0.7, busy: BUSY, air: NEVER, man: true });
  model.walk.legs.forEach((L) => {
    L.rest.set(L.rest.x * 1.15, (LESSER.pad - LESSER.toes[1]) * U, -2.6 * U);
    L.lean = 0.28;
  });
  giveChains(model, arms.map((a) => ({ from: a.cuff, at: [a.side * (LESSER.ring[0] + 0.55) * U, (LESSER.ring[1] - 0.2) * U, LESSER.ring[2] * U], joints: a.chain, length: LESSER.length * U })));
  model.settle = (m, dt) => {
    settleFeet(m, dt);
    slideCuffs(m, dt);
    hangChains(m, dt);
  };
  const still = { model, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0 };
  poseLesserDemon(still, 1, { t: 0 });
  for (let i = 0; i < 20; i++) {
    slideCuffs(still, 0.05);
    hangChains(still, 0.05);
  }
  // Wherever it is put, they are hung afresh.
  for (const c of model.chains) c.p = null;
  return model;
}

/** The shackles are too big for it: with an arm up they slip down toward the elbow, and back over the wrist again. */
function slideCuffs(m, dt) {
  const B = (m.demon ||= {});
  m.model.parts.arms.forEach((a, i) => {
    a.fore.updateWorldMatrix(true, false);
    const e = a.fore.matrixWorld.elements;
    const up = -e[5] / Math.hypot(e[4], e[5], e[6]);
    const s = (B.cuffs ||= [{ x: 0, v: 0 }, { x: 0, v: 0 }])[i];
    s.x = clamp(spring(s, up > -0.1 ? LESSER.slide * U : 0, 160, 15, dt), 0, LESSER.slide * U);
    a.cuff.position.y = -LESSER.cuff * U + s.x;
    a.cuff.rotation.x = 0.1 * sin(s.x * 60);
  });
}

/* ------------------------------------------------------------ its poses ------------------------------------------------------------ */

/* tip, lean: how far its hips and its back bend forward; twist: its chest turned to its left; turn: its hips; roll; crouch,
   side: in units; fwd: in metres. nx: its neck, from the line of its back; hx, hy, hz: its head, from level. For either arm
   (L, R): x forward from hanging straight down, o out to the side, y turned about itself, e the elbow, w the wrist, f the
   fingers closing. x0 z0 u0 the left foot, x1 z1 u1 the right, in units. tail: how high it is carried, curl: how far it
   comes round to its left. */
const REST = {
  tip: 0, lean: 0, twist: 0, turn: 0, roll: 0, crouch: 0, side: 0, fwd: 0, nx: 0, hx: 0, hy: 0, hz: 0, jaw: 0, tail: 0, curl: 0,
  Lx: 0, Lo: 0, Ly: 0, Le: 0, Lw: 0, Lf: 0, Rx: 0, Ro: 0, Ry: 0, Re: 0, Rw: 0, Rf: 0, x0: 0, z0: 0, u0: 0, x1: 0, z1: 0, u1: 0,
};
const KEYS = Object.keys(REST);
/** The same for both arms: { x, o, y, e, w, f }. */
const arms = (a) => Object.fromEntries(Object.entries(a).flatMap(([k, v]) => [[`L${k}`, v], [`R${k}`, v]]));
const set = (o, from) => ({ ...from, ...o });

const CALM = set({ tip: 0.2, lean: 0.46, crouch: 1.6, nx: 0.06, hx: 0.04, jaw: 0.1, tail: 0.05, ...arms({ x: 0.16, o: 0.16, y: 0.3, e: 0.36, w: 0.12, f: 0.34 }), z0: 1.6, z1: -1.4 }, REST);
const UP = set({ tip: 0.3, lean: 0.5, crouch: 3.4, nx: 0.1, hx: 0, jaw: 0.4, tail: 0.5, ...arms({ x: 0.2, o: 0.56, y: 0.1, e: 1, w: 0.1, f: 0.42 }), x0: 1.3, x1: -1.3, z0: 2.6, z1: -2.4 }, REST);
/** Bent right down and running, its hands trailing. */
const RUN = set({ tip: 0.5, lean: 0.52, crouch: 3, nx: 0.16, hx: -0.02, jaw: 0.42, tail: 0.42, ...arms({ x: -0.3, o: 0.46, y: -0.2, e: 0.62, w: 0.2, f: 0.14 }) }, REST);

/* A blow is written for [seconds from its landing, pose, ease]; `on` 0 is however it stood. Written for the left hand. */
const HOLD = { on: 0 };
const key = (o, from = UP) => ({ ...from, on: 1, ...o });
/** Back over its shoulder, and down across whoever is there. */
const RAKE = [
  [-0.55, HOLD],
  [-0.32, key({ tip: 0.16, lean: 0.2, twist: 0.5, turn: 0.2, crouch: 4.4, fwd: -0.08, jaw: 0.6, tail: 0.7, curl: -0.3, Lx: 2.1, Lo: 0.9, Ly: 0, Le: 1.6, Lw: -0.4, Lf: 0.1, Rx: 0.8, Ro: 0.4, Re: 1.2, z0: -3, z1: 3.4 }), 'out'],
  [-0.13, key({ tip: 0.04, lean: -0.04, twist: 0.86, turn: 0.36, roll: 0.1, crouch: 3, fwd: -0.14, nx: -0.1, hx: -0.1, jaw: 1, tail: 0.9, curl: -0.5, Lx: 2.85, Lo: 0.7, Ly: 0, Le: 1.75, Lw: -0.55, Lf: -0.1, Rx: 0.95, Ro: 0.3, Re: 1.25, z0: -3.4, z1: 4 })],
  [0, key({ tip: 0.42, lean: 0.5, twist: -0.3, turn: -0.14, roll: -0.06, crouch: 5.4, fwd: 0.26, jaw: 1.05, tail: 0.3, curl: 0.2, Lx: 1.3, Lo: 0.12, Ly: 0, Le: 0.16, Lw: 0.1, Lf: 0.3, Rx: -0.2, Ro: 0.7, Re: 1, z0: 6.4, z1: -4.6 }), 'in'],
  [0.08, key({ tip: 0.52, lean: 0.62, twist: -0.86, turn: -0.34, roll: -0.12, crouch: 6.4, fwd: 0.3, jaw: 0.95, tail: 0.2, curl: 0.6, Lx: 0.7, Lo: -0.5, Ly: 0, Le: 0.4, Lw: 0.4, Lf: 0.8, Rx: -0.6, Ro: 0.8, Re: 0.9, z0: 6.4, z1: -4.6 }), 'lin'],
  [0.28, key({ tip: 0.48, lean: 0.58, twist: -0.78, turn: -0.3, crouch: 6, fwd: 0.26, jaw: 0.6, tail: 0.3, curl: 0.5, Lx: 0.6, Lo: -0.42, Ly: 0, Le: 0.66, Lw: 0.2, Lf: 0.7, Rx: -0.3, Ro: 0.7, Re: 1, z0: 6, z1: -4.2 })],
  [0.52, key({ twist: -0.2, crouch: 4.4, fwd: 0.08, jaw: 0.4, z0: 3.6 })],
  [0.92, HOLD],
];
/** Both hands across, the one on the heels of the other. */
const FLAY = [
  [-0.55, HOLD],
  [-0.36, key({ tip: 0.2, lean: 0.24, twist: -0.62, turn: -0.24, crouch: 4.2, fwd: -0.12, jaw: 0.7, tail: 0.7, curl: 0.4, Rx: 1.1, Ro: 1.5, Ry: 0, Re: 1.1, Rw: -0.3, Rf: 0, Lx: 0.9, Lo: 0.4, Le: 1.2, z0: 3.4, z1: -3 }), 'out'],
  [-0.19, key({ tip: 0.32, lean: 0.4, twist: 0.52, turn: 0.2, crouch: 4.8, fwd: 0.08, jaw: 1, tail: 0.5, curl: -0.4, Rx: 1.25, Ro: -0.4, Ry: 0, Re: 0.3, Rw: 0.2, Rf: 0.4, Lx: 1.15, Lo: 1.55, Ly: 0, Le: 1.1, Lw: -0.3, Lf: 0, z0: 1, z1: 3 }), 'in'],
  [-0.12, key({ tip: 0.3, lean: 0.36, twist: 0.7, turn: 0.28, crouch: 4.8, fwd: 0.1, jaw: 1, tail: 0.5, curl: -0.5, Rx: 1, Ro: -0.55, Ry: 0, Re: 0.6, Rw: 0.2, Rf: 0.6, Lx: 1.15, Lo: 1.7, Ly: 0, Le: 1.2, Lw: -0.4, Lf: 0, z0: -1, z1: 4 })],
  [0, key({ tip: 0.42, lean: 0.48, twist: -0.36, turn: -0.16, crouch: 5.6, fwd: 0.28, jaw: 1.05, tail: 0.3, curl: 0.3, Lx: 1.3, Lo: 0.1, Ly: 0, Le: 0.2, Lw: 0.2, Lf: 0.4, Rx: 0.1, Ro: 0.8, Re: 1.2, z0: 6, z1: -4 }), 'in'],
  [0.08, key({ tip: 0.44, lean: 0.52, twist: -0.92, turn: -0.36, roll: -0.08, crouch: 5.8, fwd: 0.3, jaw: 0.95, tail: 0.3, curl: 0.7, Lx: 1.1, Lo: -0.6, Ly: 0, Le: 0.5, Lw: 0.4, Lf: 0.7, Rx: -0.4, Ro: 0.9, Re: 0.9, z0: 6, z1: -4 }), 'lin'],
  [0.26, key({ tip: 0.4, lean: 0.5, twist: -0.8, turn: -0.3, crouch: 5.4, fwd: 0.26, jaw: 0.6, tail: 0.4, curl: 0.5, Lx: 0.9, Lo: -0.45, Ly: 0, Le: 0.8, Lw: 0.2, Lf: 0.6, Rx: -0.1, Ro: 0.7, Re: 1, z0: 5.6, z1: -3.8 })],
  [0.52, key({ twist: -0.2, crouch: 4.2, fwd: 0.08, jaw: 0.4, z0: 3.6 })],
  [0.92, HOLD],
];
/** The chain: up behind, round over its head, and down at the length of it. */
const LASH = [
  [-0.55, HOLD],
  [-0.4, key({ tip: 0.24, lean: 0.36, twist: 0.5, turn: 0.2, crouch: 4.4, fwd: -0.08, jaw: 0.5, tail: 0.6, curl: -0.2, Lx: -0.5, Lo: 0.7, Ly: 0, Le: 0.3, Lw: 0, Lf: 1.5, Rx: 0.9, Ro: 0.3, Re: 1.2, z0: -3, z1: 3 }), 'out'],
  [-0.22, key({ tip: 0.06, lean: 0, twist: 0.8, turn: 0.34, crouch: 3, fwd: -0.12, nx: -0.1, jaw: 0.8, tail: 0.8, curl: -0.4, Lx: 1.6, Lo: 1.7, Ly: 0, Le: 0.5, Lw: 0, Lf: 1.5, Rx: 1, Ro: 0.3, Re: 1.2, z0: -3, z1: 4 }), 'lin'],
  [-0.1, key({ tip: -0.02, lean: -0.14, twist: 0.5, turn: 0.24, crouch: 2.4, fwd: -0.06, nx: -0.16, hx: -0.06, jaw: 1, tail: 0.9, curl: -0.3, Lx: 3, Lo: 0.5, Ly: 0, Le: 0.5, Lw: 0, Lf: 1.5, Rx: 0.9, Ro: 0.3, Re: 1.2, z0: 1, z1: 1 }), 'lin'],
  [0, key({ tip: 0.4, lean: 0.46, twist: -0.24, turn: -0.12, crouch: 5.4, fwd: 0.24, jaw: 1.05, tail: 0.3, curl: 0.2, Lx: 1.5, Lo: 0.1, Ly: 0, Le: 0.1, Lw: 0.1, Lf: 1.5, Rx: -0.3, Ro: 0.8, Re: 0.9, z0: 6.4, z1: -4.6 }), 'in'],
  [0.1, key({ tip: 0.54, lean: 0.64, twist: -0.5, turn: -0.24, crouch: 6.8, fwd: 0.28, jaw: 0.9, tail: 0.3, curl: 0.4, Lx: 0.95, Lo: -0.1, Ly: 0, Le: 0.2, Lw: 0.2, Lf: 1.5, Rx: -0.5, Ro: 0.9, Re: 0.8, z0: 6.4, z1: -4.6 }), 'out'],
  [0.34, key({ tip: 0.48, lean: 0.56, twist: -0.4, turn: -0.2, crouch: 6, fwd: 0.22, jaw: 0.6, tail: 0.4, curl: 0.3, Lx: 0.75, Lo: 0, Ly: 0, Le: 0.5, Lw: 0.1, Lf: 1.3, Rx: -0.2, Ro: 0.7, Re: 1, z0: 6, z1: -4.2 })],
  [0.95, HOLD],
];
const WAYS = [RAKE, FLAY, LASH];

/** What turns over when it does it with the other hand. */
const other = (T) => {
  const o = { ...T };
  for (const k of ['x', 'o', 'y', 'e', 'w', 'f']) [o[`L${k}`], o[`R${k}`]] = [T[`R${k}`], T[`L${k}`]];
  for (const k of ['twist', 'turn', 'roll', 'side', 'hy', 'hz', 'curl']) o[k] = -T[k];
  [o.x0, o.x1, o.z0, o.z1, o.u0, o.u1] = [-T.x1, -T.x0, T.z1, T.z0, T.u1, T.u0];
  return o;
};

/**
 * Which hand it strikes with: 1 the left, -1 the right. The hands take turns, and every screen agrees. World 1 numbers each
 * change of state, and one attack is four of them (chase, windup, blow, recover), so the windup's number counted in fours is
 * the count of attacks. The blow is the state after its windup: the same hand.
 */
export function clawSide(m) {
  if (!m.serverAuthoritative) return (m.clawN || 0) & 1 ? 1 : -1;
  const n = m.blow ? m.blow.n : momentOf(m) - (m.state === 'claw' ? 1 : 0);
  return (n >> 2) & 1 ? 1 : -1;
}

/** The blow it is in: { way, s: seconds from its landing, wind, side }, or null. */
export function blowOf(m) {
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 3)], s: blowTime(m), wind: m.blow.wind, side: clawSide(m) };
  // Where nothing else drives it, each attack is a run of states (demonAI.js).
  const way = WAYS[[0, 1, 0, 2][(m.clawN || 0) % 4]];
  if (m.state === 'clawwind') return { way, s: min(-1e-3, m.t - LESSER_DUR.wind - LANDS), wind: 0.55, side: clawSide(m) };
  if (m.state === 'claw') return { way, s: m.t - LANDS, wind: 0.55, side: clawSide(m) };
  if (m.state === 'recover') return { way, s: LESSER_DUR.hit - LANDS + m.t, wind: 0.55, side: clawSide(m) };
  return null;
}

/* What it gets up to when there is nobody about: `T` is how it stands, `t` the time. */
const HABITS = [
  // Up as tall as it goes, it tries the smoke for a scent, a little at a time.
  (T, t) => set({ tip: 0.04, lean: 0.14, crouch: 0.6, nx: -0.12, hx: -0.4 + 0.05 * sin(t * 11) * ramp(-0.2, 0.6, sin(t * 1.7)), hy: 0.7 * sin(t * 0.9), jaw: 0.05, tail: 0.3, ...arms({ x: 0.3, o: 0.2, y: 0.4, e: 1.1, w: 0.3, f: 0.6 }) }, T),
  // It takes hold of the shackle on its left wrist and wrenches at it, and it will not come off.
  (T, t) => {
    const pull = max(0, sin(t * 5.2)) ** 3;
    return set({ tip: 0.26, lean: 0.5, crouch: 3, twist: 0.16 - 0.2 * pull, nx: 0.24, hx: 0.42, hy: 0.24, hz: 0.12 * pull, jaw: 0.2 + 0.5 * pull, tail: 0.3 + 0.2 * pull, Lx: 0.95 + 0.1 * pull, Lo: 0.02, Ly: 0.5, Le: 1.35, Lw: 0.2, Lf: 1.2, Rx: 0.76 + 0.41 * pull, Ro: -0.33 + 0.5 * pull, Ry: 0.98, Re: 1.46 + 0.06 * pull, Rw: 0, Rf: 1.5 }, T);
  },
  // Down on its hocks, it hones its claws on the rock, one hand and then the other.
  (T, t) => {
    const a = sin(t * 4.4);
    const b = -a;
    return set({ tip: 0.5, lean: 0.72, crouch: 9, nx: 0.1, hx: 0.3, hy: 0.24 * a, twist: 0.1 * a, jaw: 0.3, tail: 0.25, Lx: 0.95 + 0.34 * a, Lo: 0.1, Le: 0.42 - 0.3 * a, Lw: 0.2, Lf: 0.6, Rx: 0.95 + 0.34 * b, Ro: 0.1, Re: 0.42 - 0.3 * b, Rw: 0.2, Rf: 0.6, x0: 1.4, x1: -1.4 }, T);
  },
];

/* ------------------------------------------------------------ the pose ------------------------------------------------------------ */

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const ACROSS = new THREE.Vector3(1, 0, 0);
const _m = new THREE.Matrix4();

/** Hangs an arm `x` forward and `o` out from straight down, turned by `y`, however far over (`bent`) its back is. */
const hang = (g, x, o, y, bent) => g.quaternion.setFromEuler(_e.set(-x, y, o, 'ZXY')).premultiply(_q.setFromAxisAngle(ACROSS, -bent));

/** How far under the ground a hand and its claws are, in the model's metres. */
function sunk(p, a, low) {
  _m.identity();
  for (const g of [p.hips, p.body, a.up, a.fore, a.hand, a.finger]) {
    g.updateMatrix();
    _m.multiply(g.matrix);
  }
  const e = _m.elements;
  const y = (px, py, pz) => (e[1] * px + e[5] * py + e[9] * pz) * U + e[13];
  return low + 0.01 - min(y(0, 0, 0) - 0.03, y(-2, -8.4, -2.4), y(2, -8, -2.4), y(-1.8, -5.4, -0.4), y(1.8, -5.4, -0.4));
}

/** Its pose this frame. */
export function poseLesserDemon(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W, fire } = m.model;
  const B = (m.demon ||= {});
  if (!B.sp) Object.assign(B, { sp: { ...CALM }, P: {}, up: 0, run: 0, does: 0, scream: 0, cry: 0, was: m.state, hot: 0, sag: { x: 0, v: 0 }, arm: [{ x: 0, v: 0 }, { x: 0, v: 0 }], flap: [{ x: 0, v: 0 }, { x: 0, v: 0 }], hem: { x: 0, v: 0 }, tail: p.tail.map(() => [{ x: 0, v: 0 }, { x: 0, v: 0 }]) });
  const st = m.state || 'idle';
  const calm = /^(idle|wander|stand)$/.test(st);
  const C = carriage(m, dt, { t, look, breaths: 2.3, every: 2.3, two: true });
  const { pace, a } = C;
  const hit = blowOf(m);

  /* It shrieks as it catches sight of someone. */
  if (B.was !== st) {
    if (st === 'roar' || (st === 'chase' && /^(idle|wander)$/.test(B.was))) {
      B.scream = SCREAM;
      if (m.serverAuthoritative) shriek(m);
    } else if (st === 'clawwind' && m.serverAuthoritative) hiss(m);
  }
  B.was = st;
  B.scream = max(0, B.scream - dt);
  B.cry += ((hit || !B.scream ? 0 : ramp(0, 0.2, SCREAM - B.scream) * ramp(0, 0.3, B.scream)) - B.cry) * soon(dt, 16);
  if (B.cry < 0.003) B.cry = 0;

  /* How it stands: about its business, squaring up, or running. */
  B.up += ((calm ? 0 : 1) - B.up) * soon(dt, 6);
  B.run += ((calm || hit ? 0 : ramp(1.1, 2.4, W.speed / Math.sqrt(m.baseScale || 1))) - B.run) * soon(dt, 7);
  const T = {};
  for (const k of KEYS) T[k] = lerp(lerp(CALM[k], UP[k], B.up), RUN[k], B.run);

  /* Its habits. */
  const G = glance(m, t + 20, 9);
  let habit = 0;
  if (calm && st !== 'stand') {
    const one = G.what < 0.3 ? 0 : G.what < 0.58 ? 1 : G.what < 0.84 ? 2 : -1;
    if (one >= 0) B.one = one;
    habit = one < 0 ? 0 : ramp(0.03, 0.1, G.into) * (1 - ramp(0.46, 0.54, G.into)) * ramp(0.7, 1, C.still);
  }
  B.does += (habit - B.does) * soon(dt, 6);
  if (B.does > 0.004 && !hit) {
    const h = HABITS[B.one](T, t);
    for (const k of KEYS) T[k] = lerp(T[k], h[k], B.does);
  }

  /* Its walk: over the foot that stands, its shoulders against its hips; at a run it bounds, folding and stretching. */
  const go = hit ? 0 : pace;
  const step = cos(a - 2.5);
  T.side -= cos(a - 1.15) * 0.8 * go * (1 - 0.5 * C.run);
  T.roll += cos(a - 1.15) * 0.06 * go;
  T.turn += step * lerp(0.14, 0.2, C.run) * go;
  T.twist -= step * lerp(0.2, 0.3, C.run) * go;
  // (On its way it stands a little out of its crouch, as the others on two legs do.)
  T.crouch -= go * (0.28 * C.run * T.crouch + lerp(0.35, 1.5, C.run) * sin(2 * a - 0.8));
  T.lean += go * (0.04 + lerp(0.02, 0.07, C.run) * sin(2 * a + 0.5));

  /* A blow. */
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < -0.3, seen: 0 });
  if (hit && B.s < 0 && hit.s >= 0 && B.whole) landed(m, hit);
  B.s = hit ? hit.s : null;
  let mine = 0;
  if (hit) {
    let P = poseAt(hit.way, hit.s, hit.wind, B.P);
    mine = P.on;
    if (hit.side < 0) P = other(P);
    // One first seen in the middle of a blow comes into it by degrees.
    if (!B.whole) mine *= ramp(0, 0.3, (B.seen += dt));
    const part = mine / (P.on || 1);
    for (const k of KEYS) T[k] = T[k] * (1 - mine) + (P[k] || 0) * part;
  } else if (B.cry > 0) {
    // Arms thrown wide and its head back: on its way, only its head and as much of its arms as it can spare.
    const cry = set({ tip: 0.02, lean: -0.12, crouch: 3.4, nx: -0.2, hx: -0.62, hz: 0.06 * sin(t * 31), jaw: 1.15, tail: 1.1, ...arms({ x: 0.5, o: 1.3, y: 0, e: 0.75, w: -0.4, f: -0.2 }), x0: 2, x1: -2, z0: 1, z1: -1 }, T);
    for (const k of KEYS) T[k] = lerp(T[k], cry[k], B.cry * (/^(hx|hz|jaw|tail)$/.test(k) ? 1 : 1 - 0.55 * pace));
  }
  // The chain goes where the hand sends it: out at its whole length as the blow comes down.
  p.arms.forEach((A, i) => {
    const lash = hit?.way === LASH && hit.side === A.side ? ramp(-0.1, -0.02, hit.s) * (1 - ramp(0.05, 0.11, hit.s)) * mine : 0;
    const pull = m.model.chains?.[i]?.pull;
    if (pull) Object.assign(pull, { x: sin(m.yaw) * 0.84, y: -0.54, z: cos(m.yaw) * 0.84, w: lash });
  });

  /* The pose it is in follows the one it means to be in: at once in a blow, by degrees otherwise. */
  const sp = B.sp;
  const k = soon(dt, hit ? 16 + 50 * mine : B.cry > 0.1 ? 22 : 10);
  for (const q of KEYS) sp[q] += (T[q] - sp[q]) * k;

  const breath = C.breath * (0.7 + 1.2 * C.tired);
  const hurt = clamp(hk, 0, 1);
  const [hf, hs] = m.flashDir ? [m.flashDir.x * sin(m.yaw) + m.flashDir.z * cos(m.yaw), m.flashDir.x * cos(m.yaw) - m.flashDir.z * sin(m.yaw)] : [-1, 0];
  const jolt = hurt * 0.75 * (m.hitWeight ? clamp(m.hitWeight, 0.7, 1.5) : 1);
  const sag = spring(B.sag, clamp((m.accAlong || 0) * 0.02, -0.25, 0.25) + jolt * hf * 0.5, 100, 10, dt);

  /* Hips and back. */
  const tip = sp.tip;
  const lean = sp.lean + 0.03 * breath * (1 - mine) + sag * 0.7;
  p.hips.position.set((LESSER.hip[0] + sp.side) * U, (LESSER.hip[1] - sp.crouch) * U + 0.006 * breath * (1 - mine) - 0.07 * hurt, LESSER.hip[2] * U + sp.fwd + 0.09 * jolt * hf);
  p.hips.rotation.set(tip, sp.turn, sp.roll * 0.4);
  p.body.rotation.set(lean, sp.twist - sp.turn + jolt * hs * 0.5, sp.roll * 0.6 - jolt * hs * 0.16);
  p.body.scale.set(1 + 0.014 * breath + 0.04 * B.cry, 1, 1 + 0.03 * breath + 0.05 * B.cry);
  const bent = tip + lean;

  /* Its neck reaches out from under its shoulders and its head stays up and on what it is after. */
  const yaw = clamp(C.yaw * (1 - mine) * (1 - B.does) + sp.hy, -1.1, 1.1) - sp.twist * 0.85 - jolt * hs * 0.4;
  // Standing about, it looks round by starts, its head on one side.
  const start = calm && !B.does ? C.still : 0;
  p.neck.rotation.set(clamp(sp.nx - bent * 0.18 - 0.04 * C.nod, -0.9, 0.6), clamp(yaw * 0.4, -0.6, 0.6), 0);
  p.head.rotation.set(
    clamp(sp.hx - (bent + p.neck.rotation.x) * 0.92 - C.high * 0.2 * (1 - mine) - sag * 0.4 - jolt * 0.3 + 0.03 * cos(2 * a) * pace, -1.45, 0.9),
    clamp(yaw * 0.6, -0.85, 0.85),
    sp.hz - sp.roll * 0.8 + C.tilt * (1 + 1.4 * start) * (1 - mine) + jolt * hs * 0.24,
  );
  const gape = max(sp.jaw * 0.62, 0.42 * hurt, C.tired * (0.24 + 0.1 * C.breath));
  p.jaw.rotation.x += (gape - 0.03 + 0.04 * B.cry * sin(t * 43) - p.jaw.rotation.x) * soon(dt, 40);

  /* Its arms: hung from its shoulders and coming after them. */
  const swing = go * lerp(0.42, 0.36, C.run);
  const low = (W.drop || 0) / (m.baseScale || 1) + 0.02;
  p.arms.forEach((A, i) => {
    const n = i ? 'R' : 'L';
    const s = A.side;
    const loose = spring(B.arm[i], -s * step * swing * (1 - B.does) - sag * 0.8 - jolt * 0.5, 70, 9, dt);
    const x = sp[`${n}x`] + loose;
    hang(A.up, x, s * (sp[`${n}o`] + 0.02 * breath + 0.3 * jolt) - sp.roll * 0.5, s * -sp[`${n}y`], bent);
    A.fore.rotation.set(-max(0.04, sp[`${n}e`] + max(0, loose) * 0.5), 0, 0);
    A.hand.rotation.set(sp[`${n}w`] + 0.05 * sin(t * 2.1 + i * 2) * (1 - mine), 0, 0);
    // Its fingers are never still.
    const work = calm ? 0.16 * max(0, sin(t * 3.1 + i * 2.6)) ** 4 : 0;
    A.finger.rotation.x += (sp[`${n}f`] + work - A.finger.rotation.x) * soon(dt, 50);
    for (let j = 0; j < 30 && sunk(p, A, low) > 0; j++) {
      A.fore.rotation.x -= 0.05;
      A.up.quaternion.premultiply(_q.setFromAxisAngle(ACROSS, 0.02));
    }
  });
  W.legs.forEach((L, n) => {
    L.lean = 0.28 + 0.14 * B.up;
    poseFoot(m.model, n, sp[`x${n}`] * U, sp[`u${n}`] * U, sp[`z${n}`] * U, sp[`u${n}`] > 0.4 ? 0.5 : 0);
  });

  /* Its tail: carried after it, going the other way from its shoulders, the end of it never still. */
  const rate = m.yawRate || 0;
  p.tail.forEach((g, i) => {
    const w = i / (p.tail.length - 1);
    const lift = [-0.62, 0.02, 0.24, 0.34][i] + sp.tail * [0.62, 0.1, 0.06, 0.1][i] - tip * (i ? 0 : 0.85);
    const wag = (0.1 + 0.14 * w) * sin(t * lerp(1.3, 3.4, B.up) - i * 0.8) * (1 - 0.5 * mine) + sp.curl * lerp(0.3, 0.45, w) - step * go * 0.14 - rate * 0.07;
    const [X, Y] = B.tail[i];
    g.rotation.set(spring(X, lift + 0.06 * sin(t * 1.1 - i * 0.7) - sag * 0.3 + 0.08 * go * sin(2 * a - i), 70 - 12 * i, 8 - i, dt), spring(Y, wag, 60 - 9 * i, 6 - 0.8 * i, dt), 0);
  });

  /* The rag it wears, before and behind. */
  const v = clamp((m.avx || 0) * sin(m.yaw) + (m.avz || 0) * cos(m.yaw), -5, 5) / (m.baseScale || 1);
  const thighs = W.legs.map((L) => L.hip.rotation.x);
  // Before, it lies over whichever thigh is higher and hangs from there; behind, it is pushed out by the one that goes back.
  const straight = (i) => -tip + 0.1 * v + 0.05 * sin(2 * a + i) * pace + 0.02 * sin(t * 1.7 + i);
  const [over, back] = [min(straight(0), min(...thighs) - 0.02), clamp(max(straight(1), max(0, max(...thighs)) * 0.5), -0.2, 1.2)];
  const sway = 0.06 * sin(a) * pace - sp.roll * 0.4;
  p.cloth[0].rotation.set(spring(B.flap[0], over, 120, 14, dt), 0, sway);
  p.cloth[1].rotation.set(spring(B.flap[1], back, 70, 8, dt), 0, sway);
  p.hem.rotation.x = spring(B.hem, max(0, straight(0) + 0.1 * v - p.cloth[0].rotation.x), 60, 7, dt);

  /* The fire in it: it breathes, and it flares as it draws back. */
  B.hot += ((hit && hit.s < 0.1 ? 1 : B.cry > 0.2 ? 0.8 : 0) - B.hot) * soon(dt, 9);
  fire.color.setScalar(0.66 + 0.12 * C.breath + 0.1 * B.up + B.hot * (0.7 + 0.12 * sin(t * 29)));

  if (!m.game || m.dead || st === 'stand') return 0;
  const bs = m.baseScale || 1;
  // Honing its claws throws sparks.
  for (const { R } of monsterEvents(m, 'hone', 9, B.does > 0.85 && B.one === 2 && !hit)) {
    const s = R() < 0.5 ? 1 : -1;
    const [f, r] = [0.95 * bs, s * 0.3 * bs];
    m.game.fx?.emit?.(m.x + sin(m.yaw) * f + cos(m.yaw) * r, m.y + 0.06, m.z + cos(m.yaw) * f - sin(m.yaw) * r, (R() - 0.5) * 1.4, 1.2 + R(), (R() - 0.5) * 1.4, R() < 0.5 ? 0xffc25a : 0xff6a1c, 0.05, 0.35, 5);
  }
  // Embers come off its shoulders.
  for (const { R } of monsterEvents(m, 'embers', lerp(1.2, 4, max(B.up, B.hot)), true)) {
    m.game.fx?.emit?.(m.x + (R() - 0.5) * 0.8 * bs, m.y + (1.1 + R() * 0.7) * bs, m.z + (R() - 0.5) * 0.8 * bs, (R() - 0.5) * 0.3, 0.5 + R() * 0.5, (R() - 0.5) * 0.3, R() < 0.4 ? 0xffb040 : 0xe8480f, 0.045, 0.9, -0.4);
  }
  return 0;
}

const voice = (m) => monsterVoice(m.game, m);
/** A harsh rising shriek. */
export function shriek(m) {
  try {
    const v = voice(m);
    v.tone(210, 0.7, 'sawtooth', 0.09, 46);
    v.tone(132, 0.8, 'square', 0.05, -22);
    v.tone(420, 0.4, 'sawtooth', 0.03, 120);
  } catch { /* node tests stub audio */ }
}
/** A hiss, and the chains snatched up off the ground. */
export function hiss(m) {
  try {
    const v = voice(m);
    v.tone(150, 0.32, 'sawtooth', 0.07, 60);
    v.tone(1900, 0.05, 'square', 0.025, -300);
    v.tone(2400, 0.04, 'square', 0.02, -500);
  } catch { /* node tests stub audio */ }
}
/** What flies as it lands: torn air and ash for its claws, and sparks off the ground for the chain. */
function landed(m, { way }) {
  const g = m.game;
  if (!g) return;
  const reach = (way === LASH ? 2.3 : 1.6) * (m.baseScale || 1);
  const [x, z] = [m.x + sin(m.yaw) * reach, m.z + cos(m.yaw) * reach];
  try {
    const v = voice(m);
    g.fx.dust(x, m.y, z, way === LASH ? 6 : 4, 1.4, 0x4a3a36);
    if (way === LASH) {
      g.fx.burst(x, m.y + 0.12, z, [0xffd27a, 0xff7a24, 0xffffff], 9, 3.2, 0.06, 0.35, 9, 2.4);
      v.tone(1500, 0.1, 'square', 0.05, -900);
      v.tone(2600, 0.05, 'square', 0.03, -900);
    } else {
      v.tone(520, 0.1, 'sawtooth', 0.06, -380);
      v.tone(1800, 0.05, 'square', 0.025, -400);
    }
  } catch { /* node tests stub fx */ }
}

/* ------------------------------------------------------------ what src/entities/demonAI.js calls ------------------------------------------------------------ */
export function animateLesserDemon(m, dt, { t, hk, lookSm }) {
  const rootY = poseLesserDemon(m, dt, { t, hk, look: lookSm });
  // Its skin burns from inside as it draws back, and the blow follows.
  if (m.state === 'clawwind') m.model.mat.emissive.setRGB(0.16 + sin(t * 28) * 0.05, 0.03, 0.008);
  return { rootY, level: true };
}

/** Struck down: flung back, its legs fold, and it goes over on its side and curls up round the wound. */
export function fallLesserDemon(m, dt, u, side) {
  const { parts: p, walk: W, root, fire } = m.model;
  const D = (m.felled ||= { arm: [] });
  const fold = ramp(0.05, 0.42, u);
  const w = clamp((u - 0.26) / 0.46, 0, 1);
  const over = w * w * (2.1 - 1.1 * w) + (u > 0.72 ? Math.exp(-(u - 0.72) * 8) * sin((u - 0.72) * 24) * 0.04 : 0);
  const limp = ramp(0.8, 1.5, u);
  const kick = max(0, 1 - u / 1.3);
  const k = soon(dt, 16);
  const ease = (o, x, y, z, q = k) => {
    o.rotation.x += (x - o.rotation.x) * q;
    o.rotation.y += (y - o.rotation.y) * q;
    o.rotation.z += (z - o.rotation.z) * q;
  };
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const flung = ramp(0, 0.1, u) * (1 - ramp(0.14, 0.4, u));
  const h = p.hips.position;
  h.x += (side * -0.5 * over - h.x) * k;
  h.y += (lerp(lerp(LESSER.hip[1] - 2, 13, fold), 3.4, over) * U - h.y) * soon(dt, 22);
  h.z += (lerp(-0.14 * fold, -0.1, over) - h.z) * k;
  ease(p.hips, lerp(lerp(0, 0.3, fold), 0, over), side * 0.3 * over, side * 1.46 * over);
  ease(p.body, lerp(lerp(-0.4 * flung, 0.55, fold), 0.5 + 0.12 * limp, over), side * 0.1 * over, side * 0.14 * over);
  ease(p.neck, lerp(-0.4 * flung, 0.34, over), 0, side * 0.1 * over);
  ease(p.head, lerp(-0.7 * flung, 0.3, over), side * 0.2 * over, side * 0.24 * over);
  p.jaw.rotation.x += (lerp(0.7, 0.3, limp) - p.jaw.rotation.x) * k;
  const q = soon(dt, 14);
  p.arms.forEach((A, i) => {
    const s = A.side;
    // The one it falls on goes out before it; the other is clutched to its side.
    const low = s === -side;
    const a = (D.arm[i] ||= { x: 0.3, o: 0.4, e: 0.7 });
    const [x, o, e] = low ? [lerp(0.5 - 0.6 * flung, 1.9, over), lerp(0.7, -0.16, over), lerp(0.9, 0.5, over)] : [lerp(0.8 - 0.6 * flung, 0.7, over), lerp(0.5, 0.05, over), lerp(1.2, 1.5, over)];
    a.x += (x - a.x) * q;
    a.o += (o - a.o) * q;
    a.e += (e + 0.2 * kick * sin(u * 21 + i) - a.e) * q;
    hang(A.up, a.x, s * a.o, 0, 0);
    A.fore.rotation.set(-a.e, 0, 0);
    ease(A.hand, 0.3, 0, 0);
    // Its claws close.
    ease(A.finger, lerp(0.2, 1.3, limp), 0, 0);
  });
  W.legs.forEach((L, i) => {
    const s = i ? -1 : 1;
    const near = s === -side;
    const run = kick * 0.3 * sin(u * 17 + i * PI) * over;
    ease(L.hip, lerp(-0.75 * fold, near ? -1.35 : -1.05, over) + run, 0, s * lerp(0.12, near ? 0.02 : -0.06, over));
    ease(L.knee, lerp(1.6 * fold, near ? 1.75 : 1.5, over) - run, 0, 0);
    ease(L.foot, lerp(-0.5 * fold, -0.55, over), 0, 0);
    ease(L.toes, 0.5 * limp, 0, 0);
  });
  p.tail.forEach((g, i) => ease(g, lerp([-0.3, 0.1, 0.2, 0.3][i], [-0.05, 0, 0, 0][i], over), side * lerp(0.2, [0.34, 0.1, -0.2, -0.3][i], over) + 0.3 * kick * sin(u * 13 - i), 0, soon(dt, 12 - i)));
  p.cloth.forEach((f, i) => ease(f, i ? 0.12 : min(...W.legs.map((L) => L.hip.rotation.x)), 0, side * 0.2 * over));
  ease(p.hem, 0.5, 0, 0);
  // It lies on what is lowest of it.
  const balls = (D.balls ||= [
    [p.hips, 0, 0, 0, 0.15], [p.body, 0, 0.2, 0, 0.16], [p.body, 0, 0.36, 0, 0.23], [p.head, 0, 0.16, 0.02, 0.13], [p.head, 0.16, 0.42, -0.1, 0.03], [p.head, -0.16, 0.42, -0.1, 0.03],
    ...p.arms.flatMap((A) => [[A.up, 0, 0, 0, 0.1], [A.fore, 0, 0, 0, 0.06], [A.hand, 0, 0, 0, 0.05], [A.finger, 0, -0.2, 0, 0.03]]),
    ...W.legs.flatMap((L) => [[L.hip, 0, -0.1, 0, 0.12], [L.knee, 0, 0, 0, 0.07], [L.foot, 0, 0, 0, 0.05], [L.toes, 0, 0, 0.12, 0.05]]),
    ...p.tail.map((g, i) => [g, 0, 0, 0, 0.07 - 0.012 * i]), [p.tail[3], 0, 0, -0.4, 0.04],
  ]);
  h.y += under(root, balls);
  // The fire goes out of it.
  fire.color.setScalar(max(0.06, (1.1 - 0.95 * ramp(0.3, 1.5, u)) * (1 - 0.25 * max(0, sin(u * 31)))));
  return over;
}

export function deadLesserDemon(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  fallLesserDemon(m, dt, u, side);
  const g = m.game;
  if (u > 0.72 && !m.felled.down) {
    m.felled.down = true;
    try {
      g?.fx?.dust?.(m.x, m.y, m.z, 8, 1.6, 0x4a3a36);
      voice(m).tone(1300, 0.08, 'square', 0.03, -500);
    } catch { /* node tests stub fx */ }
  }
  for (const { R } of monsterEvents(m, 'burn', 34, u > 1.1 && u < 2.1)) {
    g?.fx?.emit?.(m.x + (R() - 0.5) * 1.5 * bs, m.y + R() * 0.4 * bs, m.z + (R() - 0.5) * 1.5 * bs, (R() - 0.5) * 0.4, 0.8 + R(), (R() - 0.5) * 0.4, R() < 0.5 ? 0xff6a1c : 0x2a1410, 0.07, 0.9, -0.5);
  }
  const k = dissolve(1.6, 0.7, [0x2a1410, 0xff6a1c, 0x701310, 0x151012], 5);
  o.scale.setScalar(max(0.01, bs * (1 - k * k)));
  slideCuffs(m, dt);
  hangChains(m, dt);
}
