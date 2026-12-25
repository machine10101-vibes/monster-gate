import * as THREE from 'three';
import { SCORP, scorpionForm } from './scorpionForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring } from './beastMoves.js';
import { monsterDice, ownPhase } from './monsterDice.js';
import { spray } from './impactFx.js';
import { DUR } from './scorpionAI.js';

/**
 * The Desert Scorpion: how its pieces (src/entities/scorpionForm.js) hang together, and how it goes. It runs on two sets
 * of four legs, turn and turn about, each foot planted where it falls, with its pincers up and open before it and its
 * tail over its back. It whips the sting down over its own head and pumps; shoots out one pincer, shuts it on what is
 * there and shakes; or gets up with both of them wide and brings them down and together. Left alone it feels the sand in
 * front of it, cleans a pincer in its jaws, and rattles its tail.
 */
const U = 0.05;
const { sin, cos, max, min, PI, atan2 } = Math;
const _v = new THREE.Vector3();
const _inv = new THREE.Matrix4();
const NEVER = { test: () => false };
const AT_IT = /wind|snap|sting|recover/;

export function buildDesertScorpion() {
  const { mat, joint } = hangForm(scorpionForm(), U);
  const root = new THREE.Group();
  const body = joint(root, SCORP.body, 'body');
  const back = joint(body, SCORP.back, 'back');
  const hind = joint(back, SCORP.hind, 'hind');
  const tail = [];
  let from = hind;
  let p = SCORP.tail;
  SCORP.links.forEach((long, i) => {
    tail.push(from = joint(from, p, `tail${i}`));
    p = [0, 0, -long];
  });
  const sting = joint(from, p, 'sting');
  const at = ([x, y, z], side) => [x * side, y, z];
  const fangs = [1, -1].map((side) => joint(body, at(SCORP.mouth, side), side > 0 ? 'fangL' : 'fangR'));
  const arms = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const upper = joint(body, at(SCORP.arm, side), `upper${s}`);
    const fore = joint(upper, [0, 0, SCORP.upper], `fore${s}`);
    const hand = joint(fore, [0, 0, SCORP.fore], `hand${s}`);
    const thumb = joint(hand, at(SCORP.thumb, side), `thumb${s}`);
    for (const g of [upper, fore, hand]) g.rotation.order = 'YXZ';
    return { upper, fore, hand, thumb, side };
  });
  const legs = SCORP.legs.flatMap((l, i) => [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    // The hip turns to face the foot; the leg bends in the one plane beyond it.
    const coxa = joint(body, at(l.hip, side));
    coxa.rotation.y = side * l.out;
    const hip = joint(coxa, [0, 0, 0], `femur${s}${i}`);
    const knee = joint(hip, [0, -l.upper, 0], `shin${s}${i}`);
    const foot = joint(knee, [0, 0.3 - l.lower, 0]);
    return { coxa, hip, knee, foot, bend: 1, wide: 1.5, sole: 0.3 * U, toe: 0.3 * U, heel: 0.3 * U, rest: [side * (l.hip[0] + sin(l.out) * l.stand), l.hip[2] + cos(l.out) * l.stand] };
  }));
  const model = {
    root, body, mat, tris: scorpionForm().tris,
    parts: { body, back, hind, tail, sting, fangs, arms, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), strikers: [{ node: sting, kind: 'tail' }, ...arms.map((a) => ({ node: a.thumb, kind: 'claw' }))] },
  };
  giveFeet(model, { legs, lift: 0.34, soft: 0.02, stride: 0.76, stay: [0.68, 0.6], heels: false, roll: 0, busy: AT_IT, air: NEVER });
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, 0.3 * U, legs[i].rest[1] * U);
    poseFoot(model, i);
  });
  carry(model, { cock: 0, lash: 0, calm: 1, arms: [REST, REST] });
  return model;
}

/* How it carries its tail, joint by joint: over its back as it rests, higher as it hunts, drawn right up to strike, and
   whipped out over its head. */
const TAIL = {
  rest: [0.5, 0.55, 0.6, 0.72, 0.62, 0.5],
  hunt: [0.78, 0.6, 0.55, 0.55, 0.5, 0.5],
  cock: [0.68, 0.14, 0.12, 0.52, 1.14, 0.9],
  lash: [1.28, 0.8, 0.58, 0.42, 0.3, 0.08],
};
/* And its arms: o the shoulder turned out, b the elbow bent in, w the wrist bent in, u the whole of it pitched down, g the pincer open. */
const REST = { o: 1.12, b: 1.02, w: 0.3, u: -0.02, g: 0.26 };
const HUNT = { o: 1.06, b: 1, w: 0.26, u: -0.28, g: 0.5 };

/** Puts its tail and its arms where they are to be, all at once: how one stands that nothing has moved yet. */
function carry(model, { cock, lash, calm, arms }) {
  const { tail, sting, arms: A } = model.parts;
  [...tail, sting].forEach((s, i) => {
    s.rotation.x = lerp(lerp(lerp(TAIL.hunt[i], TAIL.rest[i], calm), TAIL.cock[i], cock), TAIL.lash[i], lash);
  });
  A.forEach(({ upper, fore, hand, thumb, side }, i) => {
    const a = arms[i];
    upper.rotation.set(a.u, side * a.o, 0);
    fore.rotation.set(0, -side * a.b, 0);
    hand.rotation.set(-a.u, -side * a.w, 0);
    thumb.rotation.y = -side * a.g;
  });
}

/* What it does with its body in a blow: low, fwd (metres), pitch (nose down), twist (to the left), cock and lash (its
   tail), quiver, pump, worry (shaking what it has hold of); and its arms, over and above how it carries them as it hunts:
   S the one that strikes, N the other, with o b w u g as above. */
const both = (a) => Object.fromEntries(Object.entries(a).flatMap(([k, v]) => [[`S${k}`, v], [`N${k}`, v]]));
const STING = [
  [-0.55, {}],
  [-0.32, { cock: 0.85, low: 0.4, fwd: -0.12, pitch: -0.08, ...both({ o: 0.3, b: 0.1, u: -0.3, g: 0.3 }) }, 'out'],
  [-0.12, { cock: 1.06, low: 0.6, fwd: -0.2, pitch: -0.14, quiver: 1, ...both({ o: 0.4, b: 0.1, u: -0.4, g: 0.4 }) }],
  [0, { lash: 1, low: 0.1, fwd: 0.32, pitch: 0.3, ...both({ o: 0.56, b: -0.1, u: -0.12, g: 0.3 }) }, 'in'],
  [0.08, { lash: 1.06, low: 0.1, fwd: 0.4, pitch: 0.38, pump: 1, ...both({ o: 0.56, b: -0.1, u: -0.12, g: 0.2 }) }, 'out'],
  [0.32, { lash: 1, low: 0.16, fwd: 0.36, pitch: 0.34, pump: 1, ...both({ o: 0.5, u: -0.1, g: 0.2 }) }],
  [0.52, { cock: 0.6, low: 0.1, fwd: 0, pitch: -0.04, ...both({ o: 0.2, g: 0.2 }) }, 'out'],
  [0.95, {}],
];
const SNATCH = [
  [-0.55, {}],
  [-0.28, { twist: 0.3, low: 0.3, fwd: -0.14, cock: 0.3, So: 0.4, Sb: 0.8, Sw: 0.3, Su: 0.1, Sg: 0.4, No: 0, Nb: 0.4, Nu: 0.1 }, 'out'],
  [-0.12, { twist: 0.42, low: 0.42, fwd: -0.2, cock: 0.4, So: 0.5, Sb: 1.1, Sw: 0.4, Su: 0.16, Sg: 0.5, No: 0, Nb: 0.6, Nu: 0.16 }],
  [-0.01, { twist: -0.26, low: 0.2, fwd: 0.4, pitch: 0.06, So: -0.86, Sb: -0.9, Sw: -0.2, Su: 0.06, Sg: 0.45, No: 0.14, Nb: 0.8, Nw: 0.3, Nu: 0.24 }, 'in'],
  [0.05, { twist: -0.3, low: 0.2, fwd: 0.46, pitch: 0.08, So: -0.9, Sb: -0.94, Sw: -0.2, Su: 0.06, Sg: -0.5, No: 0.14, Nb: 0.8, Nw: 0.3, Nu: 0.24 }, 'lin'],
  [0.16, { twist: -0.2, low: 0.3, fwd: 0.34, worry: 1, So: -0.76, Sb: -0.7, Sw: -0.1, Su: 0.02, Sg: -0.5, No: 0.1, Nb: 0.7, Nw: 0.2, Nu: 0.2 }],
  [0.44, { twist: 0.06, low: 0.4, fwd: 0.02, worry: 1, cock: 0.6, So: -0.36, Sb: 0.1, Su: -0.1, Sg: -0.5, Nb: 0.5, Nw: 0.1, Nu: 0.1 }],
  [0.6, { low: 0.1, cock: 0.2, Sg: 0.2 }, 'out'],
  [0.95, {}],
];
const CRUSH = [
  [-0.55, {}],
  [-0.3, { pitch: -0.32, fwd: -0.06, cock: 0.4, ...both({ o: 0.36, b: -0.3, u: -0.5, g: 0.4 }) }, 'out'],
  [-0.13, { pitch: -0.46, fwd: -0.1, cock: 0.5, ...both({ o: 0.5, b: -0.4, u: -0.72, g: 0.5 }) }],
  [0, { pitch: 0.1, low: 0.4, fwd: 0.38, cock: 0.2, ...both({ o: -0.2, b: 0, w: 0.2, u: 0.34, g: 0.3 }) }, 'in'],
  [0.06, { pitch: 0.14, low: 0.56, fwd: 0.42, cock: 0.2, ...both({ o: -0.34, b: 0.02, w: 0.32, u: 0.36, g: -0.5 }) }, 'lin'],
  [0.34, { pitch: 0.1, low: 0.5, fwd: 0.24, cock: 0.4, ...both({ o: -0.3, b: 0.1, w: 0.3, u: 0.3, g: -0.5 }) }],
  [0.58, { low: 0.16, fwd: 0.02, ...both({ g: 0.1 }) }, 'out'],
  [0.95, {}],
];
const WAYS = [STING, SNATCH, CRUSH];

/** What it does with itself when there is nobody to hunt. */
const FEEL = { low: 0.2, ...both({ o: -0.1, b: -0.5, w: 0, u: 0.24 }) };
const CLEAN = { low: 0.1, So: -0.4, Sb: 0.72, Sw: 0.86, Su: 0.06, No: 0.1 };
const RATTLE = { cock: 0.6, ...both({ g: 0.1 }) };

/** Which arm it strikes with: 1 the left, -1 the right. The same for the windup and the blow, on every screen. */
export const armSide = (m) => (monsterDice(m, 'arm', m.blow?.n || 0)() < 0.5 ? 1 : -1);
/** Which blow this is, how far into it, and with which arm: { way, s, side } or null. */
export function blowOf(m) {
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 3)], s: blowTime(m), side: armSide(m) };
  // On the landing tour it runs its own times (src/entities/scorpionAI.js): a wound lands a little into the snap and the sting.
  const st = m.state;
  if (st === 'stingwind') return { way: STING, s: m.t - DUR.stingwind - 0.1, side: 1 };
  if (st === 'sting') return { way: STING, s: m.t - 0.1, side: 1 };
  if (st === 'windup') return { way: SNATCH, s: m.t - DUR.windup - 0.08, side: m.side || 1 };
  if (st === 'snap') return { way: SNATCH, s: m.t - 0.08, side: m.side || 1 };
  return null;
}

/** Its pose this frame. */
export function poseScorpion(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.scorp ||= { calm: 1, low: 0, does: 0, sway: { x: 0, v: 0 }, P: {} });
  const C = carriage(m, dt, { t, look, breaths: 1.4, every: 3.4 });
  const { pace, run, a } = C;
  const st = m.state || 'idle';
  const calm = /^(idle|wander)$/.test(st);
  const hit = blowOf(m);
  const P = hit ? poseAt(hit.way, hit.s, m.blow?.wind || 0.55, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < -0.3, seen: 0 });
  if (hit && hit.way === STING && B.whole && B.s < 0 && hit.s >= 0 && worldBlow(m)) {
    try {
      spray(m.game, m.x + sin(m.yaw) * 1.5, m.y + 1, m.z + cos(m.yaw) * 1.5, 0xd2dc4a, 10, 1.8, 0.07, 0.35);
    } catch { /* node tests stub fx */ }
  }
  B.s = hit ? hit.s : null;
  if (hit && !B.whole) {
    B.seen += dt;
    for (const k in P) P[k] *= ramp(0, 0.4, B.seen);
  }
  const v = (k) => P[k] || 0;
  const side = hit ? hit.side : 1;

  /* Its habits: feeling the sand before it, a pincer through its jaws, a rattle of the tail. */
  let habit = 0;
  const G = glance(m, t + 30, 8);
  if (calm) {
    const way = G.what < 0.36 ? FEEL : G.what < 0.64 ? CLEAN : G.what > 0.78 ? RATTLE : null;
    B.habit = way || B.habit;
    const till = way === RATTLE ? 0.24 : 0.6;
    habit = way ? ramp(0.02, 0.1, G.into) * (1 - ramp(till, till + 0.08, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, 7);
  const own = B.does > 0.004 && B.habit && !hit ? B.habit : null;
  if (own) for (const k in own) P[k] = own[k] * B.does;
  const feel = own === FEEL ? B.does : 0;
  const clean = own === CLEAN ? B.does : 0;
  const rattle = own === RATTLE ? B.does : 0;

  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 6);
  const low = v('low') + 0.12 * run;
  const pitch = v('pitch') + C.pitch * 0.5 - hk * 0.1;
  const up = max(0, -pitch);
  const worry = v('worry') * sin(t * 30);
  const twist = v('twist') * side + C.yaw0 * 1.3 + worry * 0.08;
  const quick = soon(dt, hit ? 48 : 14);

  /* Its body, slung between its legs; the plates of its back give a little one after another. */
  const b = p.body;
  b.position.x += (-C.roll * 0.4 - b.position.x) * soon(dt, 20);
  b.position.y += ((SCORP.body[1] - low * 3.2 + up * 5) * U + C.rise * 0.7 - b.position.y) * soon(dt, 30);
  b.position.z += (v('fwd') - b.position.z) * soon(dt, hit ? 44 : 14);
  ease(b, pitch, twist, C.roll * 1.1, soon(dt, hit ? 44 : 22));
  const sway = spring(B.sway, clamp((m.yawRate || 0) * -0.09, -0.3, 0.3) - twist * 0.5, 60, 9, dt);
  ease(p.back, up * 0.86 - pitch * (pitch > 0 ? 0.2 : 0) + C.breath * 0.012, sway * 0.6 + C.yaw0 * -1.2, 0, soon(dt, 24));
  ease(p.hind, up * 0.1 + C.breath * 0.014, sway * 0.6 + C.yaw0 * -1.2, 0, soon(dt, 22));

  /* Its tail: each joint follows the one below it, so that a whip runs out to the tip. */
  const cock = v('cock');
  const lash = v('lash');
  const shake = (rattle * 0.05 + v('quiver') * 0.022) * sin(t * 58);
  const pump = v('pump') * max(0, sin(t * 21)) * 0.09;
  [...p.tail, p.sting].forEach((s, i) => {
    const last = i === 5;
    const base = lerp(lerp(lerp(TAIL.hunt[i], TAIL.rest[i], B.calm), TAIL.cock[i], cock), TAIL.lash[i], lash);
    const drift = sin(t * (calm ? 0.9 : 2.2) - i * 0.6 + ownPhase(m)) * (1 - lash) * (calm ? 0.03 : 0.045);
    const aside = (0.13 * B.calm * (1 - cock) + sin(t * 0.7 - i * 0.5) * 0.04) * (1 - lash) + sway * 0.5 + shake * (0.4 + 0.3 * i) + sin(a - i * 0.7) * 0.05 * pace;
    const to = base + drift - C.rise * 1.6 + (last ? pump : pump * 0.2) - hk * 0.12 * i;
    ease(s, to, aside, 0, soon(dt, hit ? 62 - i * 6 : 16 - i));
  });
  // The bulb squeezes as it pumps.
  p.sting.scale.setScalar(1 + (v('pump') * sin(t * 21) - v('quiver') * 0.4) * 0.07);

  /* Its arms: up and open as it hunts, folded before its face as it rests; the pincers work. */
  p.arms.forEach(({ upper, fore, hand, thumb, side: mine }, i) => {
    const who = mine === side ? 'S' : 'N';
    const d = (k) => lerp(HUNT[k], REST[k], B.calm) + v(`${who}${k}`);
    const turn = i ? 1.7 : 0;
    const beat = sin(t * 1.6 + turn);
    const tap = feel * max(0, sin(t * 2.6 + turn * 1.85)) ** 2;
    const shuffle = sin(a + turn * 1.85) * 0.09 * pace;
    const u = d('u') - tap * 0.34 + beat * 0.02 + C.pitch - hk * 0.3 - pitch * (hit ? 0.3 : 0.8);
    ease(upper, u, mine * (d('o') + shuffle + feel * 0.24 * sin(t * 0.8 + turn) + worry * 0.1 * mine), 0, quick);
    ease(fore, -u * 0.3 + clean * 0.06 * sin(t * 7), -mine * (d('b') - feel * 0.1 * beat), 0, quick);
    ease(hand, hit ? -0.06 - pitch * 0.6 - u * 0.2 : -u * 0.6 - pitch * 0.3, -mine * (d('w') + worry * 0.12 * mine), mine * 0.12 * (1 - B.calm) + worry * 0.24, quick);
    // They open and shut on nothing as it closes in: click, click.
    const click = calm ? feel * 0.24 * max(0, sin(t * 3.1 + turn)) + clean * (who === 'S' ? 0.2 : 0) * max(0, sin(t * 7)) : hit ? 0 : -0.34 * ramp(0.86, 0.97, sin(t * 3.4 + turn * 1.3));
    const g = clamp(d('g') + click + hk * 0.3, 0, 0.95);
    thumb.rotation.y += (-mine * g - thumb.rotation.y) * (hit && hit.s > -0.02 ? soon(dt, 80) : quick);
  });
  const chew = calm ? 0.1 + clean * 0.5 : 0.4;
  p.fangs.forEach((f, i) => ease(f, 0.16 * chew * sin(t * 9 + i * PI), (i ? 1 : -1) * 0.2 * chew * (0.5 + 0.5 * sin(t * 7 + i * 2)), 0, quick));

  /* Its legs: the hips turned to face the feet, wherever those are standing. */
  const o = m.obj;
  const k = o ? o.scale.y || 1 : 1;
  const yaw = o ? o.rotation.y : 0;
  b.updateMatrix();
  _inv.copy(b.matrix).invert();
  W.legs.forEach((L, i) => {
    const hip = p.hips[i];
    let [x, z] = [L.rest.x, L.rest.z];
    if (L.set && o) {
      const [dx, dz] = [(L.x - o.position.x) / k, (L.z - o.position.z) / k];
      x = dx * cos(yaw) - dz * sin(yaw);
      z = dx * sin(yaw) + dz * cos(yaw);
    }
    _v.set(x, L.rest.y, z).applyMatrix4(_inv).sub(hip.position);
    hip.rotation.y = atan2(_v.x, _v.z);
    poseFoot(m.model, i);
  });
  if (pace * run > 0.5) {
    const beat = Math.floor((a / PI) * 2);
    if (beat !== B.beat) {
      B.beat = beat;
      m.game?.fx?.dust?.(m.x, m.y, m.z, 1, 0.6);
    }
  }
}

/** Struck down: it is thrown on its back, its legs curl up over it one after another, and twitch, and stop. */
export function fallScorpion(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const k = soon(dt, 20);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const over = ramp(0.04, 0.46, u);
  const land = u > 0.46 ? Math.exp(-(u - 0.46) * 9) * Math.abs(sin((u - 0.46) * 17)) * 1.6 : 0;
  const b = p.body;
  b.position.x += (0 - b.position.x) * k;
  b.position.z += (0 - b.position.z) * k;
  b.position.y = (lerp(SCORP.body[1], 4.6, over) + 13 * sin(over * PI) + land) * U;
  b.rotation.set(0.1 * sin(over * PI), 0, side * PI * over);
  const still = 1 - ramp(0.7, 1.3, u);
  ease(p.back, 0, side * 0.1, 0, k);
  ease(p.hind, -0.04, side * 0.12, 0, k);
  // Its tail goes slack, and lies out along the ground.
  const slack = [0, -0.03, -0.05, -0.06, -0.08, -0.2];
  const run = soon(dt, 26);
  [...p.tail, p.sting].forEach((s, i) => ease(s, slack[i] + sin(u * 26 - i) * 0.05 * still, side * 0.16 * (0.6 + i * 0.16) * ramp(0.4, 0.8, u), 0, run));
  p.sting.scale.setScalar(1);
  p.arms.forEach(({ upper, fore, hand, thumb, side: mine }, i) => {
    ease(upper, 0.04, mine * (1.1 + 0.1 * i), 0, k);
    ease(fore, 0.06 + sin(u * 19 + i) * 0.1 * still, -mine * (0.6 + 0.3 * i), 0, k);
    ease(hand, 0, -mine * 0.4, 0, k);
    thumb.rotation.y += (-mine * (0.4 + 0.2 * i + sin(u * 23 + i * 2) * 0.2 * still) - thumb.rotation.y) * k;
  });
  W.legs.forEach((L, i) => {
    const set = SCORP.legs[i >> 1];
    const mine = i & 1 ? -1 : 1;
    // Knees up and out, feet drawn in to the middle: each in its own time.
    const curl = ramp(0.1 + 0.07 * ((i * 5) % 8), 0.7 + 0.07 * ((i * 3) % 8), u);
    const jerk = sin(u * (17 + i) + i * 2.3) * 0.16 * still;
    ease(p.hips[i], 0, mine * (set.out + jerk * 0.4), 0, k);
    ease(L.hip, lerp(-1.9, -0.9 - 0.12 * ((i * 3) % 4), curl) + jerk, 0, 0, k);
    ease(L.knee, lerp(0.85, 2.2 + 0.1 * ((i * 5) % 4), curl) - jerk * 0.6, 0, 0, k);
  });
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/desertAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, lookSm }) {
  poseScorpion(m, dt, { t, hk, look: lookSm });
  if (/^(windup|stingwind)$/.test(m.state)) {
    const pulse = 0.14 + sin(t * 28) * 0.06;
    m.model.mat.emissive.setRGB(pulse, pulse * 0.55, 0.01);
  }
  return { rootY: 0 };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  fallScorpion(m, dt, u, side);
  if (u > 0.46 && !m.scorp?.fell) {
    (m.scorp ||= {}).fell = true;
    m.game?.fx?.dust?.(m.x, m.y, m.z, 6, 1.2);
  }
  const k = dissolve(0.95, 0.5, [0xa67837, 0x54301b, 0xd3b06e, 0xbdc22c], 4);
  o.scale.setScalar(bs * (1 - min(1, k * k)));
}
