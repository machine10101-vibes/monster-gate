import * as THREE from 'three';
import { GRIZ, grizzlyForm } from './grizzlyForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, falling, glance, lerp, poseAt, ramp, soon, spring } from './beastMoves.js';
import { monsterDice, monsterEvents, ownPhase } from './monsterDice.js';
import { BELLOW, SLAM_IN, growlSound, roarSound, slam } from './bearAI.js';

/**
 * The Grizzly Bear: how its pieces (src/entities/grizzlyForm.js) hang together, and how it goes. It walks with its head
 * low, rolling from shoulder to shoulder, and comes on at a gallop that folds and stretches its whole back. It stands up
 * twice the height of a man and drops everything it has on both paws; hooks one paw round from out wide; or takes hold
 * with its jaws and shakes. Left alone it gets up on its hind legs to see who is there, digs, and shakes out its coat.
 */
const U = 0.05;
const { sin, cos, max, min, PI, floor, sqrt } = Math;
/** From its chest back to its hips: what it rears up about. */
const BACK = -(GRIZ.loin[2] + GRIZ.rump[2] + GRIZ.thigh[2]);
const NEVER = { test: () => false };
const AT_IT = /wind|maul|roar|recover/;

export function buildGrizzly() {
  const { mat, joint } = hangForm(grizzlyForm(), U);
  const root = new THREE.Group();
  const body = joint(root, [0, GRIZ.chest[1], GRIZ.chest[2]], 'chest');
  const loin = joint(body, GRIZ.loin, 'loin');
  const rump = joint(loin, GRIZ.rump, 'rump');
  const neck = joint(body, GRIZ.neck, 'neck');
  const head = joint(neck, GRIZ.head, 'head');
  const at = ([x, y, z], side = 1) => [x * side, y, z];
  const big = (p) => p.map((v) => v * GRIZ.big);
  const jaw = joint(head, big(GRIZ.jaw), 'jaw');
  jaw.rotation.x = 0.16;
  const ears = [1, -1].map((side) => joint(head, at(big(GRIZ.ear), side), side > 0 ? 'earL' : 'earR'));
  const blades = [1, -1].map((side) => joint(body, at(GRIZ.blade, side), side > 0 ? 'bladeL' : 'bladeR'));
  const fore = [1, -1].map((side, i) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(blades[i], at(GRIZ.arm, side), `arm${s}`);
    const knee = joint(hip, [0, -GRIZ.fore, 0], `fore${s}`);
    const foot = joint(knee, [0, -GRIZ.wrist, 0], `paw${s}`);
    return { hip, knee, foot, bend: -1, sole: GRIZ.paw * U, toe: 4.8 * U, heel: U, wide: 1.5 };
  });
  const hind = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(rump, at(GRIZ.thigh, side), `thigh${s}`);
    const knee = joint(hip, [0, -GRIZ.shank, 0], `shank${s}`);
    const foot = joint(knee, [0, -GRIZ.hock, 0], `foot${s}`);
    return { hip, knee, foot, bend: 1, sole: GRIZ.sole * U, toe: 4.4 * U, heel: 3.4 * U };
  });
  const legs = [...fore, ...hind];
  const model = {
    root, body, mat, tris: grizzlyForm().tris,
    parts: { body, loin, rump, neck, head, jaw, ears, blades, legs: legs.map((l) => l.hip), strikers: fore.map((l) => ({ node: l.foot, kind: 'claw' })) },
  };
  giveFeet(model, { legs, lift: 0.13, soft: 0.02, stride: 0.86, roll: 0.8, busy: AT_IT, air: NEVER, gallops: [0.8, 1.5] });
  // Where its feet belong as it stands: the hind ones set down flat, a little back of its hips.
  const under = [[0.94, GRIZ.chest[2] + 2.6, GRIZ.paw], [0.94, GRIZ.chest[2] + 2.6, GRIZ.paw], [1.06, -16.4, GRIZ.sole], [1.06, -16.4, GRIZ.sole]];
  model.walk.legs.forEach((L, i) => {
    L.rest.set(L.rest.x * under[i][0], under[i][2] * U, under[i][1] * U);
    poseFoot(model, i);
  });
  return model;
}

/* What it does with its body in a blow: low (0 standing, 1 as low as it gets), rear (up on its hind legs, in radians),
   fwd (metres), twist (its chest turned to the left), roll, neck and head (nose down), tilt (its head on its side), jaw,
   arch (its back humped), worry (shaking what it has hold of); and where its paws go, in metres from where they stand: L
   the left, R the right, out to its left, up and forward, and `t` how far the toes tip down. */
const SLAM = [
  [-0.55, {}],
  [-0.4, { rear: 0.5, neck: 0.1, head: -0.1, jaw: 0.6, arch: 0.2, Ly: 0.66, Lz: 0.1, Lt: 0.7, Ry: 0.6, Rz: 0.06, Rt: 0.7 }, 'in'],
  [-0.2, { rear: 1.2, fwd: 0.06, neck: -0.14, head: -0.3, jaw: 1, arch: -0.3, Lx: 0.24, Ly: 3.1, Lz: -0.36, Lt: -0.6, Rx: -0.24, Ry: 3.02, Rz: -0.3, Rt: -0.6 }, 'out'],
  [-0.13, { rear: 1.24, fwd: 0.14, neck: 0, head: -0.1, jaw: 1, arch: -0.34, Lx: 0.2, Ly: 3.14, Lz: -0.2, Lt: -0.8, Rx: -0.2, Ry: 3.1, Rz: -0.16, Rt: -0.8 }],
  [0, { rear: 0.06, low: 0.1, fwd: 0.4, neck: 0.4, head: -0.2, jaw: 1, arch: 0.1, Lz: 0.44, Rz: 0.44 }, 'in'],
  [0.09, { low: 0.62, fwd: 0.44, neck: 0.44, head: -0.24, jaw: 0.8, arch: 0.3, Lx: 0.04, Lz: 0.44, Rx: -0.04, Rz: 0.44 }, 'out'],
  [0.36, { low: 0.42, fwd: 0.3, neck: 0.26, head: -0.16, jaw: 0.6, arch: 0.1, Lz: 0.4, Rz: 0.4 }],
  [0.62, { low: 0.16, fwd: 0.06, jaw: 0.5, Lz: 0.12, Rz: 0.2 }],
  [0.95, {}],
];
/** Written for its left paw; the right one's is the same in a mirror. */
const HOOK = [
  [-0.55, {}],
  [-0.26, { rear: 0.6, fwd: -0.1, twist: 0.4, roll: 0.06, neck: 0.1, head: 0, jaw: 0.6, Lx: 0.8, Ly: 1.3, Lz: 0, Lt: -0.3, Rx: 0, Ry: 0.62, Rz: 0.14, Rt: 0.8 }, 'out'],
  [-0.13, { rear: 0.72, fwd: -0.08, twist: 0.62, roll: 0.1, neck: 0.06, head: 0.04, jaw: 0.95, Lx: 1, Ly: 1.56, Lz: -0.1, Lt: -0.5, Ry: 0.66, Rz: 0.12, Rt: 0.8 }],
  [0, { rear: 0.5, fwd: 0.24, twist: -0.12, roll: -0.04, neck: 0.16, head: -0.08, jaw: 1, Lx: 0.4, Ly: 1.2, Lz: 0.96, Lt: -0.1, Ry: 0.5, Rz: 0.12, Rt: 0.7 }, 'in'],
  [0.09, { rear: 0.34, fwd: 0.34, twist: -0.62, roll: -0.12, neck: 0.24, head: -0.1, jaw: 0.8, Lx: -0.6, Ly: 0.74, Lz: 0.76, Lt: 0.4, Ry: 0.2, Rz: 0.2, Rt: 0.3 }, 'lin'],
  [0.26, { rear: 0.08, low: 0.2, fwd: 0.26, twist: -0.56, roll: -0.08, neck: 0.2, jaw: 0.5, Lx: -0.42, Ly: 0.12, Lz: 0.34, Lt: 0.2, Rz: 0.24 }, 'io'],
  [0.5, { low: 0.24, fwd: 0.08, twist: -0.14, jaw: 0.5, Lx: -0.1, Lz: 0.1, Rz: 0.1 }],
  [0.95, {}],
];
const CRUSH = [
  [-0.55, {}],
  [-0.28, { low: 0.44, fwd: -0.24, twist: -0.14, neck: -0.1, head: 0.16, jaw: 0.55, arch: 0.4 }, 'out'],
  [-0.13, { low: 0.54, fwd: -0.28, twist: -0.2, neck: -0.2, head: 0.14, tilt: 0.1, jaw: 1, arch: 0.5 }],
  [-0.01, { low: 0.2, rear: 0.12, fwd: 0.34, twist: 0.08, neck: 0.1, head: -0.24, tilt: 0.36, jaw: 1, arch: -0.24, Rz: 0.34, Ry: 0.04 }, 'in'],
  [0.05, { low: 0.24, rear: 0.06, fwd: 0.44, twist: 0.1, neck: 0.24, head: -0.24, tilt: 0.34, arch: -0.24, Rz: 0.4 }, 'lin'],
  [0.14, { low: 0.42, fwd: 0.3, neck: 0.26, head: -0.12, worry: 1, arch: 0.1, Rz: 0.38 }],
  [0.42, { low: 0.52, fwd: 0.04, neck: 0.24, head: -0.06, worry: 1, arch: 0.4, Rz: 0.3 }],
  [0.56, { low: 0.26, fwd: -0.04, neck: 0, jaw: 0.7, Rz: 0.12 }, 'out'],
  [0.98, {}],
];
const WAYS = [SLAM, HOOK, CRUSH];
/** What turns over when the other paw does it. */
const MIRROR = { twist: ['twist', -1], roll: ['roll', -1], tilt: ['tilt', -1], Lx: ['Rx', -1], Ly: ['Ry', 1], Lz: ['Rz', 1], Lt: ['Rt', 1], Rx: ['Lx', -1], Ry: ['Ly', 1], Rz: ['Lz', 1], Rt: ['Lt', 1] };

/** What it does with itself when there is nobody to hunt: gets up for a look round; digs; shakes. */
const STAND = { rear: 1.02, neck: 0.3, head: 0.1, arch: 0.16, Lx: -0.06, Ly: 1.02, Lz: 0.06, Lt: 1.1, Rx: 0.04, Ry: 0.94, Rz: 0.1, Rt: 1.2 };
const DIG = { low: 0.34, neck: 0.5, head: 0.06, arch: 0.2, twist: 0.1 };
const SHAKE = { low: 0.12, neck: 0.12, head: 0.06 };

/** Which paw it hooks with: 1 the left, -1 the right. The same for the windup and the blow, on every screen. */
export const hookSide = (m) => (monsterDice(m, 'paw', m.blow?.n || 0)() < 0.5 ? 1 : -1);
/** Which blow this is, how far into it, and with which paw: { way, s, side } or null. */
export function blowOf(m) {
  const s = blowTime(m);
  if (s == null) return null;
  // On the landing tour it only slams, and the paws come down a little into the state.
  if (!worldBlow(m)) return { way: SLAM, s: s - SLAM_IN, side: 1 };
  return { way: WAYS[strokeOf(m, 3)], s, side: hookSide(m) };
}

/** Its pose this frame. Returns how far its whole body is off the ground. */
export function poseGrizzly(m, dt, { t, hk = 0, look = 0, spd = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.bear ||= { low: 0, blades: [{ x: 0, v: 0 }, { x: 0, v: 0 }], sag: { x: 0, v: 0 }, ears: 0, does: 0, bell: 0, sing: m.hp < m.maxHp * 0.5 ? 9 : -1, was: m.state, P: {} });
  const C = carriage(m, dt, { t, look, breaths: 1.7, every: 4 });
  const { pace, run, gallop, a } = C;
  const st = m.state || 'idle';
  const calm = /^(idle|wander)$/.test(st);
  const hit = blowOf(m);
  const P = hit ? poseAt(hit.way, hit.s, m.blow.wind, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < -0.3, seen: 0 });
  if (hit && B.s < 0 && hit.s >= 0 && B.whole) slam(m, hit.way === SLAM ? 1 : hit.way === HOOK ? 0.4 : 0);
  B.s = hit ? hit.s : null;
  if (hit && !B.whole) {
    B.seen += dt;
    for (const k in P) P[k] *= ramp(0, 0.4, B.seen);
  }
  const flip = hit && hit.side < 0 && hit.way !== SLAM;
  const v = (k) => (flip && MIRROR[k] ? (P[MIRROR[k][0]] || 0) * MIRROR[k][1] : P[k] || 0);

  /* What it says: a bellow as it starts after someone, a growl as it gathers itself, and once more when it is half dead. */
  if (B.was !== st && m.serverAuthoritative) {
    if (st === 'chase' && /^(idle|wander)$/.test(B.was)) {
      B.bell = BELLOW;
      roarSound(m);
    } else if (/wind$/.test(st)) growlSound(m);
  }
  B.was = st;
  if (B.sing < 0 && m.hp < m.maxHp * 0.5) {
    B.sing = 0;
    if (!hit && m.serverAuthoritative) roarSound(m);
  }
  if (B.sing >= 0 && B.sing < 1.4) B.sing += dt;
  B.bell = max(0, B.bell - dt);
  const up4 = st === 'roar' ? ramp(0, 0.36, m.t) * (1 - ramp(0.95, 1.25, m.t)) : 0;
  const bellow = max(B.bell ? ramp(0, 0.16, BELLOW - B.bell) * ramp(0, 0.3, B.bell) : 0, ramp(0.12, 0.4, up4), hit ? 0 : ramp(0.02, 0.2, B.sing) * (1 - ramp(0.85, 1.2, B.sing)));

  /* Its habits: up on its hind legs to see and smell who is there; a paw at the ground; a shake from its head to its rump. */
  let habit = 0;
  const G = glance(m, t + 40, 11);
  if (calm) {
    const way = G.what < 0.36 ? STAND : G.what < 0.62 ? DIG : G.what > 0.82 ? SHAKE : null;
    B.habit = way || B.habit;
    const till = way === STAND ? 0.54 : way === DIG ? 0.46 : 0.16;
    habit = way ? ramp(0.02, way === SHAKE ? 0.05 : 0.09, G.into) * (1 - ramp(till, till + 0.06, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, 7);
  const own = B.does > 0.004 && B.habit && !hit ? B.habit : null;
  if (own) for (const k in own) P[k] = own[k] * B.does;
  else if (up4 > 0) for (const k in STAND) P[k] = STAND[k] * up4 * (k === 'neck' || k === 'head' ? 0.2 : 1);
  const stand = own === STAND ? B.does : 0;
  const dig = own === DIG ? B.does : 0;
  const shook = own === SHAKE ? B.does : 0;
  const claw = dig * max(0, sin(t * 5.2));
  if (dig) Object.assign(P, { Lz: dig * (0.16 + 0.2 * cos(t * 5.2)), Ly: 0.12 * claw, Lt: dig * 0.3 });
  for (const { R } of monsterEvents(m, 'dig', 3, dig > 0.6)) m.game?.fx?.dust?.(m.x + sin(m.yaw) * 1.1 + (R() - 0.5) * 0.4, m.y, m.z + cos(m.yaw) * 1.1 + (R() - 0.5) * 0.4, 2, 0.9);

  /* How low it goes: its head and shoulders down as it closes. */
  const stalk = calm ? 0 : lerp(0.2, 0.06, ramp(2, 4, spd));
  B.low += ((hit ? 0 : stalk) - B.low) * soon(dt, 6);
  const low = max(B.low, v('low'));
  const quick = soon(dt, hit ? 46 : 13);
  const rear = v('rear');
  const worry = v('worry') * sin(t * 25);
  const twist = v('twist') + C.yaw0 * 1.1 + worry * 0.09;
  const arch = v('arch') + 0.36 * C.spine;
  const shiver = (lag) => shook * sin(t * 22 - lag);

  /* Its body: up about its hips when it rears, and otherwise borne on all four, rolling as it walks. */
  const b = p.body;
  const pitch = C.pitch * 0.8 - rear - low * 0.03 - hk * 0.07;
  const tall = ramp(0.4, 1, rear);
  const up = (BACK * sin(rear) - low * 5 + tall * 0.9) * U + C.rise * 0.9;
  b.position.y += (GRIZ.chest[1] * U + up - b.position.y) * soon(dt, 34);
  b.position.z += (GRIZ.chest[2] * U + v('fwd') - BACK * (1 - cos(rear)) * U - b.position.z) * soon(dt, hit ? 40 : 14);
  ease(b, pitch + arch * 0.4, twist * 0.7, C.roll * 1.3 + v('roll') + shiver(1) * 0.12, soon(dt, hit ? 40 : 22));
  const sigh = C.breath * (0.014 + 0.016 * C.tired);
  // Its weight goes on moving after it has stopped.
  const sag = spring(B.sag, -C.rise * 3 - (hit ? low * 0.05 : 0), 150, 10, dt);
  b.scale.set(1 + sigh - sag * 0.2, 1 + sigh * 0.6 + sag * 0.3, 1);
  ease(p.loin, -arch * 0.7 + rear * 0.1, -twist * 0.7, -C.roll * 1.4 + shiver(1.8) * 0.12, soon(dt, 26));
  ease(p.rump, -arch * 0.7 + rear * 0.16, -twist * 0.5, -C.roll * 1.4 + shiver(2.6) * 0.12, soon(dt, 26));

  /* The shoulders: up when the leg under them bears it, and swung with the leg. */
  p.blades.forEach((s, i) => {
    const L = W.legs[i];
    const w = (W.phase + (W.run < 0.5 ? W.beats[0][i] : W.beats[1][i])) % 1;
    const stay = lerp(W.stay[0], W.stay[1], W.run);
    const reach = w < 1 - stay ? lerp(-1, 1, w / (1 - stay)) : lerp(1, -1, (w - 1 + stay) / stay);
    const bear = pace * (L.u < 1 ? -0.5 : 0.7);
    const paw = i ? 'R' : 'L';
    const raised = min(1, v(`${paw}y`) * 0.6);
    s.position.y = (GRIZ.blade[1] + spring(B.blades[i], bear + low * 1.2 + raised * 0.8, 190, 20, dt)) * U;
    ease(s, -0.2 * reach * pace - raised * 0.5 - v(`${paw}z`) * 0.2, 0, (i ? -1 : 1) * raised * 0.1, soon(dt, 24));
  });

  /* Its feet: planted, but for those the pose has picked up. */
  W.legs.forEach((L, i) => {
    if (i < 2) {
      const n = i ? 'R' : 'L';
      poseFoot(m.model, i, v(`${n}x`), v(`${n}y`), v(`${n}z`), v(`${n}t`));
    } else {
      L.lean = -0.4 * low;
      poseFoot(m.model, i, 0, 0, 0, 0);
    }
  });

  /* Its head, low and swinging as it walks; kept level while the rest of it moves; its jaw; its ears. */
  const hunt = calm ? 0 : 1 - run * 0.4;
  const down = 0.1 + 0.16 * low * hunt + (calm ? 0 : 0.26) - 0.14 * C.high * (calm ? 1 : 0) + 0.12 * pace * (1 - run);
  const nose = pitch + arch * 0.4;
  const swing = sin(a) * 0.14 * pace * (1 - run);
  const sway = C.yaw * (1 - B.does) + stand * sin(t * 0.9) * 0.6;
  const sniff = stand * sin(t * 11) * 0.03 * ramp(0.2, 0.9, sin(t * 1.7));
  ease(p.neck, down + v('neck') - nose * 0.75 - bellow * 0.34, sway * 0.4 + swing * 0.6 - twist * 0.35 + worry * 0.26 + shiver(0.6) * 0.14, C.tilt * 0.4 + v('tilt') * 0.4 + shiver(0.5) * 0.18, soon(dt, hit ? 40 : 10));
  ease(p.head, 0.08 - down * 0.4 + v('head') - nose * 0.25 + C.nod * 0.2 - bellow * 0.3 - hk * 0.24 + sniff * 2, sway * 0.5 + swing * 0.4 - twist * 0.35 + worry * 0.44 + bellow * sin(t * 21) * 0.05, C.tilt + v('roll') * -0.5 + v('tilt') + worry * 0.2 + shiver(0) * 0.42, soon(dt, hit ? 44 : 12));
  const pant = C.tired * (0.24 + 0.09 * C.breath);
  const snarl = calm ? 0 : 0.2 + 0.05 * sin(t * 17) * ramp(-0.2, 0.7, sin(t * 0.9 + ownPhase(m)));
  const shut = hit && hit.way === CRUSH && hit.s > 0.02 && hit.s < 0.44 ? 0 : 1;
  const gape = max(v('jaw') * 0.6, bellow * (0.62 + 0.05 * sin(t * 34)), (0.09 + 0.02 * sin(t * 1.5)) * shut, pant * shut, snarl * shut, hk * 0.42);
  p.jaw.rotation.x += (gape - p.jaw.rotation.x) * (hit && hit.s > -0.04 ? soon(dt, 60) : quick);
  const flat = hit ? 1 : max(bellow, calm ? hk : 0.6);
  B.ears += (flat - B.ears) * soon(dt, 14);
  p.ears.forEach((e, i) => {
    const side = i ? -1 : 1;
    ease(e, -0.7 * B.ears + C.ears[i] * 0.2 + stand * 0.14, side * (0.2 * B.ears + C.ears[i] * 0.3), -side * 0.3 * B.ears + shiver(0) * 0.4, soon(dt, 20));
  });

  // What those feet throw up.
  const beat = floor((a / PI) * (gallop > 0.5 ? 1 : 2));
  if (beat !== B.beat) {
    B.beat = beat;
    if (run > 0.4) m.game?.fx?.dust?.(m.x, m.y, m.z, 2, gallop > 0.5 ? 1.4 : 0.8);
  }
  return 0;
}

/** Struck down: its forelegs give, and all of it goes over on its side. Returns how high it lies. */
export function fallGrizzly(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const F = falling(u, 0.72);
  const k = soon(dt, 14);
  const over = min(1, F.over);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  ease(b, 0.24 * F.buckle * (1 - over), 0, 0, k);
  b.position.y += (lerp(GRIZ.chest[1] - 4 * F.buckle, 15, over) * U - b.position.y) * k;
  b.position.z += ((GRIZ.chest[2] + 2.4 * F.buckle) * U - b.position.z) * k;
  // The flank that lands spreads under it.
  b.scale.x += (1 - 0.05 * F.limp - b.scale.x) * k;
  b.scale.y += (1 + 0.03 * F.limp - b.scale.y) * k;
  ease(p.loin, 0.08 * F.limp, side * -0.05 * F.limp, 0, k);
  ease(p.rump, 0.12 * F.limp, side * -0.05 * F.limp, 0, k);
  ease(p.neck, lerp(-0.34, 0.16, F.limp), side * -0.16 * F.limp, 0, k);
  ease(p.head, lerp(-0.3, 0.16, F.limp), side * -0.12 * F.limp, side * -0.06 * F.limp, k);
  p.jaw.rotation.x += (lerp(0.8, 0.3, F.limp) - p.jaw.rotation.x) * k;
  p.ears.forEach((e, i) => ease(e, -0.5 * (1 - F.limp) - 0.1, 0, (i ? 1 : -1) * 0.1, k));
  p.blades.forEach((s, i) => {
    s.position.y += (GRIZ.blade[1] * U - s.position.y) * k;
    ease(s, -0.16 * F.limp + (i ? 0.1 : -0.1), 0, 0, k);
  });
  W.legs.forEach((L, i) => {
    const kick = sin(u * 15 + i * 1.9) * F.kick * 0.36;
    const fore = i < 2;
    const down = F.buckle * (1 - over);
    const under = (i & 1 ? 1 : -1) === side ? 1 : 0;
    ease(L.hip, (fore ? -0.16 - 0.4 * under : -0.4 + 0.3 * under) * F.limp + kick - (fore ? 0.8 : 0.4) * down, 0, 0, k);
    ease(L.knee, (fore ? -0.5 + 0.2 * under : 0.6 - 0.2 * under) * F.limp + kick * 0.4 + (fore ? -0.6 : 0.8) * down, 0, 0, k);
    ease(L.foot, (fore ? 0.6 : 0.2) * F.limp + (fore ? 0.6 * down : -0.3 * down), 0, 0, k);
  });
  return over * 0.46 + 0.16 * sqrt(max(0, sin(over * PI)));
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/forestAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, spd, lookSm }) {
  const rootY = poseGrizzly(m, dt, { t, hk, look: lookSm, spd });
  if (/wind$/.test(m.state)) m.model.mat.emissive.setRGB(0.16 + sin(t * 28) * 0.05, 0.06, 0);
  return { rootY };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, side * min(1.03, falling(u, 0.72).over) * 1.5);
  o.position.set(m.x, m.y + fallGrizzly(m, dt, u, side) * bs, m.z);
  if (u > 0.68 && !m.bear?.fell) {
    (m.bear ||= {}).fell = true;
    m.game?.fx?.dust?.(m.x, m.y, m.z, 10, 2);
  }
  const k = dissolve(1.35, 0.7, [0x6b4526, 0x26170d, 0xcab490, 0x9c764e], 5);
  o.scale.setScalar(bs * (1 - k * k));
}
