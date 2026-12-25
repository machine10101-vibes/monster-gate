import * as THREE from 'three';
import { TWOLF, timberWolfForm } from './timberWolfForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, falling, glance, lerp, poseAt, ramp, soon, spring } from './beastMoves.js';
import { monsterEvents, ownPhase } from './monsterDice.js';

/**
 * The Timberfang Wolf: how its pieces (src/entities/timberWolfForm.js) hang together, and how it goes. It trots with its
 * back level and its tail hanging; on the hunt its head comes down in line with its spine, its hackles go up and its tail
 * stands straight out behind. It snaps and worries at what it has hold of; springs up and hangs on by its teeth; or goes
 * in under the guard with its head on one side for the back of a knee. Left alone it sits and howls, reads the ground
 * with its nose, and shakes out its coat.
 */
const U = 0.05;
const { sin, cos, max, min, PI, floor, abs } = Math;
/** From its chest back to its hips: what it rears up about. */
const BACK = -(TWOLF.loin[2] + TWOLF.rump[2] + TWOLF.thigh[2]);
const ALWAYS = { test: () => true };
const NEVER = { test: () => false };
const AT_IT = /wind|snap|howl|roar|recover/;

export function buildTimberWolf() {
  const { mat, joint } = hangForm(timberWolfForm(), U);
  const root = new THREE.Group();
  const body = joint(root, [0, TWOLF.chest[1], TWOLF.chest[2]], 'chest');
  const loin = joint(body, TWOLF.loin, 'loin');
  const rump = joint(loin, TWOLF.rump, 'rump');
  const neck = joint(body, TWOLF.neck, 'neck');
  const head = joint(neck, TWOLF.head, 'head');
  const at = ([x, y, z], side = 1) => [x * side, y, z];
  const big = (p) => p.map((v) => v * TWOLF.big);
  const jaw = joint(head, big(TWOLF.jaw), 'jaw');
  jaw.rotation.x = 0.2;
  const ears = [1, -1].map((side) => joint(head, at(big(TWOLF.ear), side), side > 0 ? 'earL' : 'earR'));
  const hackles = [joint(body, TWOLF.hackle, 'hackle'), joint(neck, TWOLF.mane, 'mane')];
  const blades = [1, -1].map((side) => joint(body, at(TWOLF.blade, side), side > 0 ? 'bladeL' : 'bladeR'));
  const fore = [1, -1].map((side, i) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(blades[i], at(TWOLF.arm, side), `arm${s}`);
    const knee = joint(hip, [0, -TWOLF.fore, 0], `fore${s}`);
    const foot = joint(knee, [0, -TWOLF.wrist, 0], `paw${s}`);
    return { hip, knee, foot, bend: -1, sole: TWOLF.paw * U, toe: 4.6 * U, heel: 0.6 * U };
  });
  const hind = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(rump, at(TWOLF.thigh, side), `thigh${s}`);
    const knee = joint(hip, [0, -TWOLF.shank, 0], `shank${s}`);
    const foot = joint(knee, [0, -TWOLF.hock, 0], `hock${s}`);
    const toes = joint(foot, TWOLF.toes, `toes${s}`);
    return { hip, knee, foot, toes, bend: 1, sole: (TWOLF.pad - TWOLF.toes[1]) * U, toe: TWOLF.toes[2] * U, heel: 0 };
  });
  const tail = [];
  for (let i = 0, from = rump, p = TWOLF.tail; i < 3; i++) {
    tail.push(from = joint(from, p, `tail${'ABC'[i]}`));
    p = [0, 0, -TWOLF.tails[i]];
  }
  const legs = [...fore, ...hind];
  const model = {
    root, body, mat, tris: timberWolfForm().tris,
    parts: { body, loin, rump, neck, head, jaw, ears, hackles, blades, tail, legs: legs.map((l) => l.hip), strikers: fore.map((l) => ({ node: l.foot, kind: 'claw' })) },
  };
  giveFeet(model, { legs, lift: 0.13, soft: 0.02, stride: 0.92, heels: false, roll: 0.8, busy: AT_IT, air: NEVER });
  // Where its feet belong as it stands: close together under it, one pair almost in the other's tracks.
  const under = [[0.8, TWOLF.chest[2] + 4, TWOLF.paw], [0.8, TWOLF.chest[2] + 4, TWOLF.paw], [0.96, -15.6, TWOLF.pad - TWOLF.toes[1]], [0.96, -15.6, TWOLF.pad - TWOLF.toes[1]]];
  model.walk.legs.forEach((L, i) => {
    L.rest.set(L.rest.x * under[i][0], under[i][2] * U, under[i][1] * U);
    poseFoot(model, i);
  });
  return model;
}

/* What it does with its body in a blow: low (0 standing, 1 flat to the ground), rear (up on its hind legs, in radians),
   fwd (metres), twist (its chest turned to the left), roll, neck and head (nose down), tilt (its head on its side), jaw,
   arch (its back humped), tail (up), worry (shaking what it has hold of); and where its paws go, in metres from where
   they stand: L the left, R the right, H the hind ones, out to its left, up and forward, and `t` how far the toes tip
   down. */
const SNAP = [
  [-0.55, {}],
  [-0.24, { low: 0.4, fwd: -0.2, neck: -0.34, head: 0.34, jaw: 0.55, arch: 0.2 }, 'out'],
  [-0.12, { low: 0.46, fwd: -0.24, neck: -0.42, head: 0.36, jaw: 0.9, arch: 0.26 }],
  [-0.04, { low: 0.3, rear: 0.05, fwd: 0.2, neck: 0.02, head: -0.18, jaw: 1, arch: -0.1, Ry: 0.1, Rz: 0.16, Rt: -0.2 }, 'in'],
  [0.02, { low: 0.3, rear: 0.03, fwd: 0.36, neck: 0.2, head: -0.2, arch: -0.2, Rz: 0.28 }, 'lin'],
  [0.09, { low: 0.4, fwd: 0.3, neck: 0.26, head: -0.12, arch: 0.05, worry: 1, Rz: 0.28 }],
  [0.34, { low: 0.5, fwd: 0.12, neck: 0.3, head: -0.1, arch: 0.2, worry: 1, Rz: 0.24 }],
  [0.46, { low: 0.42, fwd: -0.04, neck: 0, head: 0.1, jaw: 0.6, Rz: 0.12 }, 'out'],
  [0.9, {}],
];
const SPRING = [
  [-0.55, { low: 0.4 }],
  [-0.36, { low: 0.95, fwd: -0.2, arch: 0.3, neck: 0.06, head: -0.04, jaw: 0.3 }, 'out'],
  [-0.27, { low: 1, fwd: -0.24, arch: 0.36, neck: 0.04, head: -0.04, jaw: 0.4 }],
  [-0.16, { rear: 0.5, fwd: 0, arch: -0.3, neck: -0.2, head: 0.1, jaw: 0.9, tail: 0.3, Lx: 0.04, Ly: 0.5, Lz: 0.24, Lt: -0.5, Rx: -0.04, Ry: 0.46, Rz: 0.2, Rt: -0.5, Hz: -0.34, Hy: 0.06, Ht: 0.8 }, 'out'],
  [-0.04, { rear: 0.62, fwd: 0.2, arch: -0.2, neck: -0.14, head: 0, jaw: 1, tail: 0.5, Lx: 0.04, Ly: 0.86, Lz: 0.5, Lt: -0.5, Rx: -0.04, Ry: 0.8, Rz: 0.46, Rt: -0.5, Hz: -0.12, Hy: 0.1, Ht: 0.6 }],
  [0.02, { rear: 0.62, fwd: 0.3, arch: -0.1, neck: 0.12, head: -0.1, tail: 0.4, Lx: 0.03, Ly: 0.8, Lz: 0.56, Lt: -0.2, Rx: -0.03, Ry: 0.72, Rz: 0.52, Rt: -0.2, Hz: 0.04 }, 'lin'],
  [0.24, { rear: 0.4, low: 0.1, fwd: 0.22, neck: 0.3, head: -0.1, worry: 0.9, twist: 0.12, tail: 0.1, Lx: 0.08, Ly: 0.42, Lz: 0.5, Lt: -0.2, Rx: 0, Ry: 0.3, Rz: 0.46, Rt: -0.2, Hz: 0.06 }],
  [0.36, { rear: 0.02, low: 0.5, fwd: 0.1, neck: 0.16, head: -0.04, jaw: 0.5, Lz: 0.2, Rz: 0.16 }, 'in'],
  [0.5, { low: 0.4, fwd: -0.02, neck: 0.04, jaw: 0.6 }, 'out'],
  [0.9, {}],
];
const UNDER = [
  [-0.55, {}],
  [-0.28, { low: 0.85, fwd: -0.16, twist: -0.24, neck: 0.16, head: -0.1, jaw: 0.35, arch: 0.2 }, 'out'],
  [-0.14, { low: 0.95, fwd: -0.18, twist: -0.34, neck: 0.14, head: -0.1, tilt: 0.2, jaw: 0.7, arch: 0.26 }],
  [-0.03, { low: 0.92, fwd: 0.24, twist: 0.12, roll: 0.06, neck: 0.3, head: -0.16, tilt: 0.7, jaw: 1, arch: -0.1, Lz: 0.24, Ly: 0.05 }, 'in'],
  [0.03, { low: 0.9, fwd: 0.38, twist: 0.3, roll: 0.1, neck: 0.32, head: -0.16, tilt: 0.86, arch: -0.16, Lz: 0.34 }, 'lin'],
  [0.12, { low: 0.9, fwd: 0.3, twist: 0.36, roll: 0.1, neck: 0.3, head: -0.12, tilt: 0.7, worry: 0.5, Lz: 0.32 }],
  [0.34, { low: 0.7, fwd: 0, twist: -0.3, roll: -0.05, neck: 0.16, tilt: 0.1, worry: 0.6, arch: 0.24, Lz: 0.14 }, 'out'],
  [0.46, { low: 0.5, fwd: -0.06, twist: -0.12, neck: 0, jaw: 0.6 }],
  [0.9, {}],
];
const WAYS = [SNAP, SPRING, UNDER];
/** Off the ground from when to when, and how high. */
const FLY = [-0.25, 0.01, 0.2];

/** What it does with itself when there is nothing to hunt. */
const SIT = { sit: 1 };
const SCENT = { low: 0.16, neck: 0.62, head: -0.12 };
const SHAKE = { low: 0.1, neck: 0.1, head: 0.06 };

/** Which blow this is, and how far into it: { way, s } or null. */
function blowOf(m, B) {
  const s = blowTime(m);
  if (s == null) return null;
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 3)], s };
  if (/snap|lunge/.test(m.state)) B.way = /lunge/.test(m.state) ? SPRING : SNAP;
  // On the landing tour it leaps from further off: the bite lands as it comes down.
  return { way: B.way || SNAP, s: m.state === 'lunge' ? m.t - 0.24 : s };
}

/** A howl: up from nothing, held, and falling away; the same for every screen. */
function howlOut(m, dist, low = 1) {
  const near = clamp(1.2 - (dist || 0) / 34, 0, 1);
  if (!near) return;
  const tone = m.game?.audio?.tone;
  if (!tone) return;
  m.game.audio.tone(300 * low, 1.1, 'sine', 0.07 * near, 190);
  m.game.audio.tone(470 * low, 0.9, 'triangle', 0.03 * near, -90);
}

/** Its pose this frame. Returns how far its whole body is off the ground. */
export function poseTimberWolf(m, dt, { t, hk = 0, look = 0, spd = 0, dist = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.wolf ||= { low: 0, wag: { x: 0, v: 0 }, lift: { x: 0, v: 0 }, blades: [{ x: 0, v: 0 }, { x: 0, v: 0 }], ears: 0, up: 0, does: 0, sing: m.hp < m.maxHp * 0.5 ? 9 : -1, P: {} });
  const C = carriage(m, dt, { t, look, breaths: 2.4, every: 3 });
  const { pace, run, gallop, a } = C;
  const st = m.state || 'idle';
  const calm = /^(idle|wander)$/.test(st);
  const hit = blowOf(m, B);
  const P = hit ? poseAt(hit.way, hit.s, m.blow.wind, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees, and does not fly.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < FLY[0], seen: 0 });
  B.s = hit ? hit.s : null;
  if (hit && !B.whole) {
    B.seen += dt;
    for (const k in P) P[k] *= ramp(0, 0.4, B.seen) * (hit.way === SPRING && k[0] === 'H' ? 0 : 1);
  }
  const v = (k) => P[k] || 0;

  /* Half dead, it calls the rest of the pack down on whoever did it, once. */
  if (B.sing < 0 && m.hp < m.maxHp * 0.5) {
    B.sing = 0;
    if (!hit && m.serverAuthoritative) howlOut(m, dist, 0.9);
  }
  if (B.sing >= 0 && B.sing < 1.4) B.sing += dt;
  const call = /^(howl|roar)$/.test(st) ? ramp(0, 0.24, m.t) * (1 - ramp(0.8, 1.05, m.t)) : hit ? 0 : ramp(0.02, 0.24, B.sing) * (1 - ramp(0.9, 1.25, B.sing));

  /* Its habits: down on its haunches to howl; its nose to the ground; a shake that starts at its head and runs out at its tail. */
  let habit = 0;
  const G = glance(m, t + 60, 9);
  if (calm) {
    const way = G.what < 0.34 ? SIT : G.what < 0.62 ? SCENT : G.what > 0.8 ? SHAKE : null;
    B.habit = way || B.habit;
    const till = way === SIT ? 0.66 : way === SCENT ? 0.5 : 0.17;
    habit = way ? ramp(0.02, way === SHAKE ? 0.05 : 0.1, G.into) * (1 - ramp(till, till + 0.07, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, 7);
  const own = B.does > 0.004 && B.habit && !hit ? B.habit : null;
  if (own) for (const k in own) P[k] = own[k] * B.does;
  const sit = own === SIT ? B.does : 0;
  const scent = own === SCENT ? B.does : 0;
  const shook = own === SHAKE ? B.does : 0;
  const howl = sit * ramp(0.2, 0.27, G.into) * (1 - ramp(0.44, 0.52, G.into));
  if (howl > 0.5 && B.sang !== floor((t + 60) / 9)) {
    B.sang = floor((t + 60) / 9);
    howlOut(m, dist);
  }
  const sing = max(call, howl);

  /* How low it goes: down in a stalk as it closes, less as it runs. */
  const stalk = calm ? 0 : lerp(0.42, 0.04, ramp(2.2, 4, spd));
  B.low += ((hit ? 0 : stalk * (1 - sing)) - B.low) * soon(dt, 6);
  const low = max(B.low, v('low'));
  const wiggle = hit && hit.way === SPRING ? ramp(-0.48, -0.4, hit.s) * (1 - ramp(-0.3, -0.26, hit.s)) * sin(t * 36) : 0;
  const quick = soon(dt, hit ? 46 : 13);
  const rear = v('rear') + call * 0.1 + sit * 0.66;
  const worry = v('worry') * sin(t * 37);
  const twist = v('twist') + C.yaw0 * 0.9 + worry * 0.05;
  const arch = v('arch') + 0.34 * C.spine;
  const shiver = (lag) => shook * sin(t * 30 - lag) * ramp(0, 1, shook * 1.6);

  /* Its body: up about its hips when it rears, and otherwise borne on all four. Sitting, it is the hips that go down. */
  const b = p.body;
  const pitch = C.pitch * 0.8 - rear - low * 0.04 - hk * 0.08;
  const back = BACK * (1 - sit);
  const up = (back * sin(rear) - low * 5.2 - sit * 2.5) * U + C.rise * 1.1;
  b.position.y += (TWOLF.chest[1] * U + up - b.position.y) * soon(dt, 32);
  b.position.z += (TWOLF.chest[2] * U + v('fwd') - back * (1 - cos(rear)) * U - sit * 1.2 * U - b.position.z) * soon(dt, hit ? 40 : 14);
  ease(b, pitch + arch * 0.5, twist * 0.7, C.roll * 0.6 + v('roll') + shiver(1) * 0.12, soon(dt, hit ? 40 : 24));
  const sigh = C.breath * (0.012 + 0.018 * C.tired);
  b.scale.set(1 + sigh, 1 + sigh * 0.5, 1);
  // Its back: humped and hollowed at a gallop, and swung from side to side as it walks.
  ease(p.loin, -arch * 0.75 + rear * 0.12 - sit * 0.06, -twist * 0.7 + wiggle * 0.03, -C.roll * 0.8 + shiver(1.8) * 0.1, soon(dt, 26));
  ease(p.rump, -arch * 0.75 + rear * 0.2 - sit * 0.2, -twist * 0.5 + wiggle * 0.1, -C.roll * 0.8 + wiggle * 0.05 + shiver(2.6) * 0.1, soon(dt, 26));

  /* The shoulder blades: up when the leg under them bears it, and swung with the leg. */
  p.blades.forEach((s, i) => {
    const L = W.legs[i];
    const w = (W.phase + (W.run < 0.5 ? W.beats[0][i] : W.beats[1][i])) % 1;
    const stay = lerp(W.stay[0], W.stay[1], W.run);
    const reach = w < 1 - stay ? lerp(-1, 1, w / (1 - stay)) : lerp(1, -1, (w - 1 + stay) / stay);
    const bear = pace * (L.u < 1 ? -0.4 : 0.6) * (0.5 + 0.7 * low);
    const paw = i ? 'R' : 'L';
    const raised = min(1, v(`${paw}y`) * 1.4);
    s.position.y = (TWOLF.blade[1] + spring(B.blades[i], bear + low * 1.1 - raised * 0.5, 210, 21, dt)) * U;
    ease(s, -0.2 * reach * pace * (1 + low * 0.5) - raised * 0.3 - v(`${paw}z`) * 0.24 + sit * 0.3, 0, 0, soon(dt, 24));
  });

  /* Its feet: planted, but for those the pose has picked up. */
  const fly = hit && hit.way === SPRING && B.whole ? clamp((hit.s - FLY[0]) / (FLY[1] - FLY[0]), 0, 1) : 0;
  const flying = fly > 0 && fly < 1;
  W.air = flying ? ALWAYS : NEVER;
  W.busy = sit > 0.05 ? ALWAYS : AT_IT;
  W.legs.forEach((L, i) => {
    if (i < 2) {
      const n = i ? 'R' : 'L';
      poseFoot(m.model, i, v(`${n}x`), v(`${n}y`), v(`${n}z`) - sit * 0.02, v(`${n}t`));
    } else {
      L.lean = -0.5 * low - sit * 0.9;
      poseFoot(m.model, i, sit * (i & 1 ? -0.05 : 0.05), v('Hy'), v('Hz') + sit * 0.3 + (i & 1 ? 0.05 : -0.02) * (flying ? 1 : 0), v('Ht'));
    }
  });

  /* Its head, kept level while the rest of it moves; its jaw; its ears. */
  const hunt = calm ? 0 : 1 - ramp(0.2, 0.7, run) * 0.5;
  const down = -0.06 + 0.4 * low * hunt + 0.3 * hunt - 0.12 * C.high * (calm ? 1 : 0) + 0.1 * run;
  const nose = pitch + arch * 0.5;
  const sway = C.yaw * (1 - B.does);
  const smell = scent * sin(t * 2.3) * 0.26;
  ease(p.neck, down * (1 - sing) + v('neck') - nose * 0.75 - sing * 0.55 + scent * 0.03 * sin(t * 13), sway * 0.4 - twist * 0.35 + smell + worry * 0.24 + shiver(0.6) * 0.1, C.tilt * 0.4 + v('tilt') * 0.4 + shiver(0.5) * 0.16, soon(dt, hit ? 40 : 11));
  ease(p.head, 0.16 - down * 0.8 * (1 - sing) + v('head') - nose * 0.25 + C.nod * 0.2 - sing * 0.62 - hk * 0.26, sway * 0.5 - twist * 0.35 + smell * 0.6 + worry * 0.42, C.tilt + v('roll') * -0.5 + v('tilt') + worry * 0.16 + shiver(0) * 0.42, soon(dt, hit ? 44 : 13));
  const pant = C.tired * (0.26 + 0.09 * C.breath);
  const snarl = calm ? 0 : 0.16 + 0.05 * sin(t * 23) * ramp(-0.2, 0.7, sin(t * 0.9 + ownPhase(m)));
  const shut = hit && hit.s > 0 && hit.s < 0.36 ? 0 : 1;
  const gape = max(v('jaw') * 0.86, sing * (0.42 + 0.03 * sin(t * 26)), (0.1 + 0.02 * sin(t * 1.7)) * shut, pant * shut, snarl * shut, hk * 0.45);
  p.jaw.rotation.x += (gape - p.jaw.rotation.x) * (hit && hit.s > -0.04 ? soon(dt, 70) : quick);
  const flat = hit ? 1 : max(sing * 0.8, calm ? hk : 0.55);
  B.ears += (flat - B.ears) * soon(dt, 14);
  p.ears.forEach((e, i) => {
    const side = i ? -1 : 1;
    ease(e, -0.95 * B.ears + C.ears[i] * 0.2 + scent * 0.16, side * (0.3 * B.ears + C.ears[i] * 0.4), -side * (0.34 * B.ears + 0.08) + shiver(0) * 0.5, soon(dt, 20));
  });

  /* Its hackles: up along its neck and withers when it means it. */
  B.up += ((calm ? hk : hit ? 1 : 0.8) - B.up) * soon(dt, 7);
  p.hackles.forEach((h, i) => {
    h.position.y = ((i ? TWOLF.mane : TWOLF.hackle)[1] - 1.5 + 1.5 * B.up) * U;
    h.rotation.x = 0.16 * B.up - 0.06 + (i ? 0.16 : 0);
    h.scale.y = 0.6 + 0.4 * B.up + shiver(1) * 0.1;
  });

  /* The tail: hung as it strolls, held out stiff behind it on the hunt, streaming as it runs, swept round it as it sits. */
  const out = max(calm ? 0 : 0.62, run * 0.7, flying ? 1 : 0, rear > 0.3 && !sit ? 0.6 : 0);
  const lift = spring(B.lift, out + v('tail') * 0.4 + sing * 0.1 * (1 - sit), 46, 9, dt);
  const wag = spring(B.wag, sin(t * 1.1 + ownPhase(m)) * 0.16 * (1 - run) + C.yaw0 * -3 + twist * 0.6 + sit * 0.9, 40, 7, dt);
  const twitch = calm ? 0.05 : hit ? 0.24 : 0.12;
  const beatT = sin(t * (calm ? 2.1 : 7)) * twitch;
  const hang = [-1.02, -0.12, 0.3];
  const level = [-0.12, 0.04, 0.06];
  p.tail.forEach((s, i) => {
    const wave = sin(a - i * 0.9) * 0.12 * run;
    ease(s, lerp(hang[i], level[i], clamp(lift, 0, 1.3)) - (i ? 0 : pitch * 0.7 * (1 - sit) - sit * 0.5) + wave, wag * (0.5 + 0.3 * i) + beatT * [0.2, 0.5, 0.9][i] + shiver(3.2 + i) * 0.3, 0, soon(dt, 20));
  });

  // What its feet throw up at a run, and what it scrapes loose as it gathers itself.
  const beat = floor((a / PI) * (gallop > 0.5 ? 1 : 2));
  if (beat !== B.beat) {
    B.beat = beat;
    if (run > 0.5) m.game?.fx?.dust?.(m.x, m.y, m.z, 1, gallop > 0.5 ? 1.1 : 0.6);
  }
  for (const { R } of monsterEvents(m, 'dig', 8, abs(wiggle) > 0.1)) m.game?.fx?.dust?.(m.x - sin(m.yaw) * 0.7 + (R() - 0.5) * 0.4, m.y, m.z - cos(m.yaw) * 0.7 + (R() - 0.5) * 0.4, 2, 0.8);
  return flying ? sin(fly * PI) * FLY[2] : 0;
}

/** Struck down: its forelegs go from under it, it rolls over on its side, runs a little and is still. Returns how high it lies. */
export function fallTimberWolf(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const F = falling(u, 0.5);
  const k = soon(dt, 17);
  const over = min(1, F.over);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  ease(b, 0.26 * F.buckle * (1 - over), 0, 0, k);
  b.position.y += (lerp(TWOLF.chest[1] - 3.4 * F.buckle, 13, over) * U - b.position.y) * k;
  b.position.z += ((TWOLF.chest[2] + 3 * F.buckle) * U - b.position.z) * k;
  b.scale.set(1, 1, 1);
  ease(p.loin, 0.1 * F.limp, side * -0.08 * F.limp, 0, k);
  ease(p.rump, 0.16 * F.limp, side * -0.08 * F.limp, 0, k);
  ease(p.neck, lerp(-0.4, 0.1, F.limp), side * -0.04 * F.limp, 0, k);
  ease(p.head, lerp(-0.3, 0.2, F.limp), side * -0.04 * F.limp, side * -0.06 * F.limp, k);
  p.jaw.rotation.x += (lerp(0.8, 0.3, F.limp) - p.jaw.rotation.x) * k;
  p.ears.forEach((e, i) => ease(e, -0.7 * (1 - F.limp) - 0.2, 0, (i ? 1 : -1) * 0.2, k));
  p.hackles.forEach((h, i) => {
    h.position.y += (((i ? TWOLF.mane : TWOLF.hackle)[1] - 1.5) * U - h.position.y) * k;
    h.scale.y += (0.6 - h.scale.y) * k;
  });
  p.blades.forEach((s, i) => {
    s.position.y += (TWOLF.blade[1] * U - s.position.y) * k;
    ease(s, -0.2 * F.limp + (i ? 0.1 : -0.1), 0, 0, k);
  });
  p.tail.forEach((s, i) => ease(s, lerp(i ? 0.16 : 0.2, [-0.2, -0.1, 0.12][i], F.limp), side * [0.04, 0.05, 0.05][i] * F.limp, 0, k));
  W.legs.forEach((L, i) => {
    const kick = sin(u * 24 + i * 1.9) * F.kick * 0.5;
    const fore = i < 2;
    const down = F.buckle * (1 - over);
    const under = (i & 1 ? 1 : -1) === side ? 1 : 0;
    ease(L.hip, (fore ? 0.06 - 0.36 * under : -0.6 + 0.3 * under) * F.limp + kick - (fore ? 0.9 : 0.4) * down, 0, 0, k);
    ease(L.knee, (fore ? -0.6 + 0.3 * under : 0.9 - 0.3 * under) * F.limp + kick * 0.4 + (fore ? -0.5 : 0.8) * down, 0, 0, k);
    ease(L.foot, (fore ? 0.6 : -0.5) * F.limp + (fore ? 0.6 * down : -0.3 * down), 0, 0, k);
    if (L.toes) ease(L.toes, 0.5 * F.limp, 0, 0, k);
  });
  return over * 0.24 + 0.24 * Math.sqrt(max(0, sin(over * PI)));
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/forestAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, spd, lookSm, dist }) {
  if (m.stun > 0 && /^(snapwind|lungewind)$/.test(m.state) && !m.puppet) {
    m.clearWarn?.();
    Object.assign(m, { state: 'recover', t: 0, cd: 0.6 });
  }
  const rootY = poseTimberWolf(m, dt, { t, hk, look: lookSm, spd, dist });
  if (/wind$/.test(m.state)) m.model.mat.emissive.setRGB(0.1 + sin(t * 28) * 0.04, 0.05, 0);
  return { rootY };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, side * min(1.03, falling(u, 0.5).over) * 1.5);
  o.position.set(m.x, m.y + fallTimberWolf(m, dt, u, side) * bs, m.z);
  const k = dissolve(1, 0.6, [0x8c8780, 0x34322f, 0xe8dfcf, 0xa8875e], 4);
  o.scale.setScalar(bs * (1 - k * k));
}
