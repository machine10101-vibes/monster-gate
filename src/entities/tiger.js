import * as THREE from 'three';
import { TIGER, tigerForm } from './tigerForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, falling, glance, lerp, poseAt, ramp, soon, spring } from './beastMoves.js';
import { monsterEvents, ownPhase } from './monsterDice.js';

/**
 * The Bengal Tiger: how its pieces (src/entities/tigerForm.js) hang together, and how it goes. It pads along with its
 * shoulder blades riding up over its back one after the other and its head held still; hunting, it goes right down
 * and creeps; then it gallops with its whole back bending. It rakes with one paw and then the other, rears up and
 * brings both down, or gathers its haunches under it and springs.
 */
const U = 0.05;
const { sin, cos, max, min, PI, floor, abs } = Math;
/** From its chest back to its hips: what it rears up about. */
const BACK = -(TIGER.loin[2] + TIGER.rump[2] + TIGER.thigh[2]);
const ALWAYS = { test: () => true };
const NEVER = { test: () => false };
const AT_IT = /wind|swipe|roar|recover|land/;

export function buildTiger() {
  const { mat, joint } = hangForm(tigerForm(), U);
  const root = new THREE.Group();
  const body = joint(root, [0, TIGER.chest[1], TIGER.chest[2]], 'chest');
  const loin = joint(body, TIGER.loin, 'loin');
  const rump = joint(loin, TIGER.rump, 'rump');
  const neck = joint(body, TIGER.neck, 'neck');
  const head = joint(neck, TIGER.head, 'head');
  const at = ([x, y, z], side = 1) => [x * side, y, z];
  const big = (p) => p.map((v) => v * TIGER.big);
  const jaw = joint(head, big(TIGER.jaw), 'jaw');
  jaw.rotation.x = 0.3;
  const ears = [1, -1].map((side) => joint(head, at(big(TIGER.ear), side), side > 0 ? 'earL' : 'earR'));
  const blades = [1, -1].map((side) => joint(body, at(TIGER.blade, side), side > 0 ? 'bladeL' : 'bladeR'));
  const fore = [1, -1].map((side, i) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(blades[i], at(TIGER.arm, side), `arm${s}`);
    const knee = joint(hip, [0, -TIGER.fore, 0], `fore${s}`);
    const foot = joint(knee, [0, -TIGER.wrist, 0], `paw${s}`);
    return { hip, knee, foot, bend: -1, sole: TIGER.paw * U, toe: 5.8 * U, heel: 0.6 * U };
  });
  const hind = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(rump, at(TIGER.thigh, side), `thigh${s}`);
    const knee = joint(hip, [0, -TIGER.shank, 0], `shank${s}`);
    const foot = joint(knee, [0, -TIGER.hock, 0], `hock${s}`);
    const toes = joint(foot, TIGER.toes, `toes${s}`);
    return { hip, knee, foot, toes, bend: 1, sole: (TIGER.pad - TIGER.toes[1]) * U, toe: TIGER.toes[2] * U, heel: 0 };
  });
  const tail = [];
  for (let i = 0, from = rump, p = TIGER.tail; i < 4; i++) {
    tail.push(from = joint(from, p, `tail${'ABCD'[i]}`));
    p = [0, 0, -TIGER.tails[i]];
  }
  const legs = [...fore, ...hind];
  const model = {
    root, body, mat,
    parts: { body, loin, rump, neck, head, jaw, ears, blades, tail, legs: legs.map((l) => l.hip), strikers: fore.map((l) => ({ node: l.foot, kind: 'claw' })) },
  };
  giveFeet(model, { legs, lift: 0.17, soft: 0.02, stride: 1.06, heels: false, roll: 0.8, busy: AT_IT, air: NEVER });
  // Where its feet belong as it stands: the forepaws under its shoulders and a little in, the hind ones under its hips.
  const under = [[0.86, TIGER.chest[2] + 4.4, TIGER.paw], [0.86, TIGER.chest[2] + 4.4, TIGER.paw], [1.06, -17.4, TIGER.pad - TIGER.toes[1]], [1.06, -17.4, TIGER.pad - TIGER.toes[1]]];
  model.walk.legs.forEach((L, i) => {
    L.rest.set(L.rest.x * under[i][0], under[i][2] * U, under[i][1] * U);
    poseFoot(model, i);
  });
  return model;
}

/* What it does with its body in a blow: low (0 standing, 1 flat to the ground), rear (up on its hind legs, in radians),
   fwd (metres), twist (its chest turned to the left), roll, neck and head (nose down), jaw, arch (its back humped), tail
   (up); and where its paws go, in metres from where they stand: L the left, R the right, H the hind ones, out to its
   left, up and forward, and `t` how far the toes tip down. */
const RAKE = [
  [-0.55, {}],
  [-0.24, { low: 0.5, rear: 0.14, fwd: -0.16, twist: -0.3, roll: 0.08, neck: -0.12, jaw: 0.5, Rx: -0.24, Ry: 0.62, Rz: 0.16, Rt: -0.7 }, 'out'],
  [-0.13, { low: 0.5, rear: 0.2, fwd: -0.18, twist: -0.42, roll: 0.12, neck: -0.2, jaw: 0.7, Rx: -0.36, Ry: 0.8, Rz: 0.18, Rt: -1 }],
  [0, { low: 0.5, rear: 0.06, fwd: 0.2, twist: 0.3, roll: -0.08, neck: 0.02, jaw: 1, Rx: 0.26, Ry: 0.56, Rz: 0.8, Rt: 0.2, Lz: 0.06 }, 'in'],
  [0.09, { low: 0.52, rear: 0.08, fwd: 0.24, twist: 0.4, roll: -0.12, jaw: 0.8, Rx: 0.36, Ry: 0.16, Rz: 0.56, Rt: 0.2, Lx: 0.2, Ly: 0.44, Lz: 0.1, Lt: -0.6 }, 'out'],
  [0.16, { low: 0.5, rear: 0.12, fwd: 0.26, twist: 0.34, roll: -0.1, jaw: 0.8, Rx: 0.2, Rz: 0.4, Lx: 0.34, Ly: 0.7, Lz: 0.22, Lt: -0.9 }],
  [0.27, { low: 0.5, rear: 0.06, fwd: 0.32, twist: -0.3, roll: 0.08, neck: 0.02, jaw: 1, Rx: 0.08, Rz: 0.34, Lx: -0.26, Ly: 0.52, Lz: 0.8, Lt: 0.2 }, 'in'],
  [0.4, { low: 0.5, fwd: 0.28, twist: -0.24, jaw: 0.5, Rz: 0.3, Lx: -0.2, Lz: 0.44 }, 'out'],
  [0.95, {}],
];
const SLAM = [
  [-0.55, {}],
  [-0.4, { low: 0.75, fwd: -0.16, neck: 0.2, jaw: 0.4 }],
  [-0.15, { low: 0.05, rear: 0.86, fwd: -0.06, arch: -0.2, neck: 0.18, head: 0.2, jaw: 0.9, Lx: 0.1, Ly: 1.14, Lz: 0.3, Lt: -0.7, Rx: -0.1, Ry: 1.24, Rz: 0.26, Rt: -0.8 }, 'out'],
  [-0.1, { low: 0.05, rear: 0.9, fwd: 0, arch: -0.2, neck: 0.2, head: 0.24, jaw: 1, Lx: 0.1, Ly: 1.18, Lz: 0.36, Lt: -0.7, Rx: -0.1, Ry: 1.28, Rz: 0.32, Rt: -0.8 }],
  [0, { low: 0.4, rear: 0.02, fwd: 0.3, arch: 0.1, neck: 0.06, jaw: 0.9, Lz: 0.46, Rz: 0.5 }, 'in'],
  [0.12, { low: 0.72, fwd: 0.34, arch: 0.16, neck: 0.04, jaw: 0.7, Lx: 0.06, Lz: 0.46, Rx: -0.06, Rz: 0.5 }, 'out'],
  [0.4, { low: 0.5, fwd: 0.22, jaw: 0.6, Lz: 0.32, Rz: 0.36 }],
  [0.95, {}],
];
const LEAP = [
  [-0.55, { low: 0.6 }],
  [-0.4, { low: 1, fwd: -0.22, arch: 0.3, neck: 0.16, jaw: 0.3, tail: 0.1 }, 'out'],
  [-0.33, { low: 1, fwd: -0.26, arch: 0.36, neck: 0.12, jaw: 0.4, tail: 0.1 }],
  [-0.22, { rear: 0.42, fwd: 0.05, arch: -0.34, neck: -0.1, jaw: 0.8, tail: 0.3, Lx: -0.02, Ly: 0.3, Lz: 0.34, Lt: 0.5, Rx: 0.02, Ry: 0.34, Rz: 0.4, Rt: 0.5, Hz: -0.5, Hy: 0.12, Ht: 0.8 }, 'out'],
  [-0.08, { rear: 0.16, fwd: 0.28, arch: -0.3, neck: -0.1, jaw: 1, tail: 0.5, Ly: 0.42, Lz: 0.66, Lt: -0.5, Ry: 0.46, Rz: 0.72, Rt: -0.5, Hz: -0.5, Hy: 0.2, Ht: 1.2 }],
  [0.02, { rear: -0.1, fwd: 0.34, arch: 0.1, jaw: 1, tail: 0.7, Lz: 0.6, Lt: 0.1, Rz: 0.66, Rt: 0.1, Hz: -0.04, Hy: 0.26, Ht: 0.7 }, 'lin'],
  [0.12, { low: 0.72, rear: -0.06, fwd: 0.3, arch: 0.3, neck: 0.06, jaw: 0.7, tail: 0.4, Lz: 0.42, Rz: 0.46, Hz: 0.24, Hy: 0.02, Ht: 0.1 }, 'out'],
  [0.4, { low: 0.6, fwd: 0.16, neck: 0.1, jaw: 0.5, Lz: 0.24, Rz: 0.24 }],
  [0.95, {}],
];
/** Off the ground from when to when, and how high. */
const FLY = [-0.31, 0.09, 0.46];

/** What it does with itself as it lies about: washes a paw, or gets its front end down and stretches, and yawns. */
const WASH = { low: 0.05, neck: 0.62, head: 0.5, twist: -0.04, Rx: 0.16, Ry: 0.58, Rz: 0.5, Rt: -0.9 };
const STRETCH = { low: 0, rear: -0.27, fwd: -0.12, arch: -0.24, neck: -0.62, head: -0.06, jaw: 1, tail: 1.2, Lz: 0.5, Rz: 0.54 };

/** Which blow this is, and how far into it: { way, s } or null. */
function blowOf(m, B) {
  const s = blowTime(m);
  if (s == null) return null;
  const st = m.state;
  if (worldBlow(m)) return { way: [RAKE, LEAP, SLAM][strokeOf(m, 3)], s };
  if (/wind|swipe|leap/.test(st)) B.way = st === 'swipe3' ? SLAM : /^(windup|leap)$/.test(st) ? LEAP : RAKE;
  return { way: B.way || RAKE, s: st === 'swipe3' ? m.t - 0.2 : s };
}

/** Its pose this frame. Returns how far its whole body is off the ground. */
export function poseTiger(m, dt, { t, hk = 0, look = 0, spd = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.tiger ||= { low: 0, wag: { x: 0, v: 0 }, lift: { x: 0, v: 0 }, blades: [{ x: 0, v: 0 }, { x: 0, v: 0 }], ears: 0, roar: m.hp < m.maxHp * 0.5 ? 9 : -1, P: {}, H: {} });
  const C = carriage(m, dt, { t, look, breaths: 1.7, every: 3.4 });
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
    for (const k in P) P[k] *= ramp(0, 0.4, B.seen) * (hit.way === LEAP && k[0] === 'H' ? 0 : 1);
  }
  const v = (k) => P[k] || 0;

  /* Half dead, it stops minding: it throws its head up and roars, once. */
  if (B.roar < 0 && m.hp < m.maxHp * 0.5) B.roar = 0;
  if (B.roar >= 0 && B.roar < 1.3) B.roar += dt;
  const roar = st === 'roar' ? ramp(0, 0.2, m.t) * (1 - ramp(0.7, 0.95, m.t)) : hit ? 0 : ramp(0, 0.18, B.roar) * (1 - ramp(0.85, 1.2, B.roar));

  /* As it stands about: a paw to wash, a long stretch. */
  let habit = 0;
  if (calm) {
    const G = glance(m, t + 40, 8.5);
    const way = G.what < 0.3 ? WASH : G.what > 0.74 ? STRETCH : null;
    B.habit = way || B.habit;
    habit = way ? ramp(0.02, 0.1, G.into) * (1 - ramp(way === WASH ? 0.62 : 0.4, way === WASH ? 0.7 : 0.5, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does = (B.does || 0) + (habit - (B.does || 0)) * soon(dt, 9);
  if (B.does > 0.004 && B.habit && !hit) for (const k in B.habit) P[k] = B.habit[k] * B.does;
  const washing = B.habit === WASH && !hit ? B.does : 0;
  const lick = washing * sin(t * 8.6);

  /* How low it goes: right down as it creeps, less as it runs, up as it strolls. */
  const creep = calm ? 0 : lerp(0.72, 0.12, ramp(1.9, 3.9, spd));
  B.low += ((hit ? 0 : creep * (1 - roar)) - B.low) * soon(dt, 6);
  const low = max(B.low, v('low'));
  const wiggle = hit && hit.way === LEAP ? ramp(-0.5, -0.42, hit.s) * (1 - ramp(-0.36, -0.32, hit.s)) * sin(t * 34) : 0;
  const quick = soon(dt, hit ? 42 : 13);
  const rear = v('rear') + roar * 0.12;
  const twist = v('twist') + C.yaw0 * 1.1;
  const arch = v('arch') + 0.4 * C.spine;

  /* Its body: up about its hips when it rears, and otherwise borne on all four. */
  const b = p.body;
  const pitch = C.pitch * 0.8 - rear + low * 0.02 - hk * 0.06;
  const up = (BACK * sin(rear) - low * 5.4) * U + C.rise * 1.1;
  b.position.y += (TIGER.chest[1] * U + up - b.position.y) * soon(dt, 32);
  b.position.z += (TIGER.chest[2] * U + v('fwd') - BACK * (1 - cos(rear)) * U - b.position.z) * soon(dt, hit ? 40 : 14);
  ease(b, pitch + arch * 0.5, twist * 0.7, C.roll * 0.7 + v('roll'), soon(dt, hit ? 40 : 24));
  const sigh = C.breath * (0.012 + 0.018 * C.tired);
  b.scale.set(1 + sigh, 1 + sigh * 0.5, 1);
  // Its back: humped and hollowed at a gallop, and swung from side to side as it walks.
  ease(p.loin, -arch * 0.75 + rear * 0.1, -twist * 0.75 + wiggle * 0.03, -C.roll * 0.9, soon(dt, 26));
  ease(p.rump, -arch * 0.75 + rear * 0.24, -twist * 0.55 + wiggle * 0.12, -C.roll * 0.9 + wiggle * 0.05, soon(dt, 26));

  /* The shoulder blades: up when the leg under them bears it, and swung with the leg. */
  p.blades.forEach((s, i) => {
    const L = W.legs[i];
    const w = (W.phase + (W.run < 0.5 ? W.beats[0][i] : W.beats[1][i])) % 1;
    const stay = lerp(W.stay[0], W.stay[1], W.run);
    const reach = w < 1 - stay ? lerp(-1, 1, w / (1 - stay)) : lerp(1, -1, (w - 1 + stay) / stay);
    const bear = pace * (L.u < 1 ? -0.5 : 0.8) * (0.5 + 0.7 * low);
    const paw = i ? 'R' : 'L';
    const raised = min(1, v(`${paw}y`) * 1.4);
    s.position.y = (TIGER.blade[1] + spring(B.blades[i], bear + low * 1.5 - raised * 0.6, 210, 21, dt)) * U;
    ease(s, -0.2 * reach * pace * (1 + low * 0.5) - raised * 0.3 - v(`${paw}z`) * 0.24, 0, 0, soon(dt, 24));
  });

  /* Its feet: planted, but for those the pose has picked up. */
  const fly = hit && hit.way === LEAP && B.whole ? clamp((hit.s - FLY[0]) / (FLY[1] - FLY[0]), 0, 1) : 0;
  const flying = fly > 0 && fly < 1;
  W.air = flying ? ALWAYS : NEVER;
  W.busy = washing > 0.2 ? ALWAYS : AT_IT;
  W.legs.forEach((L, i) => {
    if (i < 2) {
      const n = i ? 'R' : 'L';
      poseFoot(m.model, i, v(`${n}x`), v(`${n}y`), v(`${n}z`), v(`${n}t`));
    } else {
      L.lean = -0.62 * low;
      poseFoot(m.model, i, 0, v('Hy'), v('Hz') + (i & 1 ? 0.07 : -0.03) * (flying ? 1 : 0), v('Ht'));
    }
  });

  /* Its head, kept still while the rest of it moves; its jaw; its ears. */
  const hunt = calm ? 0 : 1 - ramp(0.2, 0.7, run) * 0.6;
  const down = -0.02 + 0.56 * low * hunt - 0.1 * C.high * (calm ? 1 : 0) - 0.16 * run;
  const nose = pitch + arch * 0.5;
  const sway = C.yaw * (1 - B.does);
  ease(p.neck, down + v('neck') - nose * 0.7 - roar * 0.5 + washing * 0.05 * lick, sway * 0.4 - twist * 0.35, C.tilt * 0.4, soon(dt, hit ? 34 : 12));
  ease(p.head, 0.12 - down * 0.85 + v('head') - nose * 0.3 + C.nod * 0.2 - roar * 0.34 + lick * 0.13 - hk * 0.26, sway * 0.5 - twist * 0.35, C.tilt + v('roll') * -0.5, soon(dt, hit ? 34 : 13));
  const pant = C.tired * (0.13 + 0.07 * C.breath);
  const gape = max(v('jaw') * 0.78, roar * (0.82 + 0.03 * sin(t * 40)), pant, washing * max(0, lick) * 0.2, 0.24 + 0.03 * sin(t * 1.7) + (calm ? 0 : 0.12), hk * 0.45);
  p.jaw.rotation.x += (gape - p.jaw.rotation.x) * quick;
  const flat = hit ? 1 : max(roar, calm ? hk : 0.72);
  B.ears += (flat - B.ears) * soon(dt, 14);
  p.ears.forEach((e, i) => {
    const side = i ? -1 : 1;
    ease(e, -0.85 * B.ears + C.ears[i] * 0.22, side * (0.5 * B.ears + C.ears[i] * 0.4), -side * (0.42 * B.ears), soon(dt, 20));
  });

  /* The tail: hung in a curve as it strolls, low and stiff with the tip twitching as it hunts, streaming out as it runs. */
  const stream = max(run, flying ? 1 : 0);
  const lift = spring(B.lift, v('tail') * 0.8 + stream * 0.75 + roar * 0.7 + (rear > 0.3 ? 0.4 : 0), 46, 8, dt);
  const wag = spring(B.wag, sin(t * 0.9 + ownPhase(m)) * 0.3 * (1 - run) + C.yaw0 * -3 + twist * 0.7, 40, 6, dt);
  const twitch = calm ? 0.12 : hit ? 0.5 : 0.3;
  const beatT = sin(t * (calm ? 2.1 : 6.4)) * twitch * (sin(t * 0.8 + ownPhase(m) * 3) > -0.2 ? 1 : 0.2);
  const hang = [-0.92, -0.3, 0.42, 0.62];
  const stalk = [-0.72, 0.04, 0.2, 0.34];
  p.tail.forEach((s, i) => {
    const rest = lerp(hang[i], stalk[i], clamp(low + 0.3 * hunt, 0, 1));
    const wave = sin(a - i * 0.9) * 0.14 * run;
    ease(s, rest * (1 - 0.8 * clamp(lift, 0, 1)) + (i ? 0 : 0.3 * low * (1 - run) + rear * 0.5) + lift * [0.34, 0.16, 0.05, -0.14][i] + wave - (i ? 0 : pitch * 0.6), wag * (0.5 + 0.22 * i) + beatT * [0, 0.12, 0.55, 1.1][i], 0, soon(dt, 20));
  });

  // What its feet throw up at a run, and the leaf mould it digs at as it gathers itself.
  const beat = floor((a / PI) * (gallop > 0.5 ? 1 : 2));
  if (beat !== B.beat) {
    B.beat = beat;
    if (run > 0.4) m.game?.fx?.dust?.(m.x, m.y, m.z, gallop > 0.5 ? 3 : 1, gallop > 0.5 ? 1.3 : 0.7);
  }
  for (const { R } of monsterEvents(m, 'dig', 8, abs(wiggle) > 0.1)) m.game?.fx?.dust?.(m.x - sin(m.yaw) * 0.8 + (R() - 0.5) * 0.5, m.y, m.z - cos(m.yaw) * 0.8 + (R() - 0.5) * 0.5, 2, 1);
  return flying ? sin(fly * PI) * FLY[2] : 0;
}

/** Struck down: its forelegs go from under it, it rolls over on its side, runs a little and is still. Returns how high it lies. */
export function fallTiger(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const F = falling(u, 0.55);
  const k = soon(dt, 16);
  const over = min(1, F.over);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  ease(b, 0.26 * F.buckle * (1 - over), 0, 0, k);
  b.position.y += (lerp(TIGER.chest[1] - 3.4 * F.buckle, 13, over) * U - b.position.y) * k;
  b.position.z += ((TIGER.chest[2] + 3 * F.buckle) * U - b.position.z) * k;
  b.scale.set(1, 1, 1);
  ease(p.loin, 0.1 * F.limp, side * -0.1 * F.limp, 0, k);
  ease(p.rump, 0.18 * F.limp, side * -0.12 * F.limp, 0, k);
  ease(p.neck, lerp(-0.4, 0.12, F.limp), side * 0.02 * F.limp, 0, k);
  ease(p.head, lerp(-0.3, 0.3, F.limp), side * -0.02 * F.limp, side * -0.08 * F.limp, k);
  p.jaw.rotation.x += (lerp(0.8, 0.34, F.limp) - p.jaw.rotation.x) * k;
  p.ears.forEach((e, i) => ease(e, -0.7 * (1 - F.limp), 0, (i ? 1 : -1) * 0.3, k));
  p.blades.forEach((s, i) => {
    s.position.y += (TIGER.blade[1] * U - s.position.y) * k;
    ease(s, -0.2 * F.limp + (i ? 0.1 : -0.1), 0, 0, k);
  });
  p.tail.forEach((s, i) => ease(s, lerp(i ? 0.16 : 0, [0.1, -0.1, 0.12, 0.2][i], F.limp), side * [-0.1, -0.04, 0.06, 0.12][i] * F.limp, 0, k));
  W.legs.forEach((L, i) => {
    const kick = sin(u * 22 + i * 1.9) * F.kick * 0.5;
    const fore = i < 2;
    const down = F.buckle * (1 - over);
    const under = (i & 1 ? 1 : -1) === side ? 1 : 0;
    ease(L.hip, (fore ? 0.1 - 0.34 * under : -0.62 + 0.3 * under) * F.limp + kick - (fore ? 0.9 : 0.4) * down, 0, 0, k);
    ease(L.knee, (fore ? -0.62 + 0.3 * under : 0.95 - 0.3 * under) * F.limp + kick * 0.4 + (fore ? -0.5 : 0.8) * down, 0, 0, k);
    ease(L.foot, (fore ? 0.6 : -0.5) * F.limp + (fore ? 0.6 * down : -0.3 * down), 0, 0, k);
    if (L.toes) ease(L.toes, 0.5 * F.limp, 0, 0, k);
  });
  return over * 0.27 + 0.3 * Math.sqrt(max(0, sin(over * PI)));
}
