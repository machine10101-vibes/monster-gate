import { Matrix4, Vector3 } from 'three';
import { monsterVoice } from '../net/hunterSound.js';
import { clamp, lerp, ramp, soon, spring } from './beastMoves.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { giveChains, hangChains } from './chainHang.js';
import { placeOf } from './fighterMoves.js';
import { GREATER, GREATER_U, greaterDemonForm } from './greaterDemonForm.js';
import { shock } from './impactFx.js';
import { buildMan, fallMan, poseMan, stance } from './man.js';
import { monsterEvents } from './monsterDice.js';

/**
 * The Greater Demon: how it goes about it (its body is src/entities/greaterDemonForm.js). It does not run. It walks bent
 * under the weight of its own shoulders, its fists by its knees and its chains dragging after it, and bellows as it sets off
 * after someone. It brings both fists down together from over its head, chains and all; it swings one chain round at the
 * length of its arm; or it lifts a hoof and stamps, and the ground breaks. Left alone it paws at the rock, jerks at its
 * shackles, or beats its breast. What it decides for itself where World 1 does not is in src/entities/demonAI.js.
 */
const U = GREATER_U;
const { sin, cos, abs, max, min, hypot } = Math;

/** How long it takes over what it does by itself (demonAI.js), in seconds, and how far into its strike it lands. */
export const GREATER_DUR = { roar: 1.3, wind: 0.7, hit: 0.4, recover: 0.7 };
const LANDS = GREATER_DUR.hit * 0.45;
/** How long it gathers itself before it bellows, and how long the bellow is. */
const BELLOW = [0.5, 1.2];

/* ------------------------------------------------------------ its poses ------------------------------------------------------------ */

/** Both arms the same: { x back, y turned in, z out, e the elbow }. */
const arms = ({ x, y = 0, z, e }) => ({ rx: x, ry: y, rz: z, re: e, lx: x, ly: -y, lz: z, le: e });
/** The same with its other hand and its other foot. */
const other = (T) => ({
  ...T, rx: T.lx, ry: -T.ly, rz: T.lz, re: T.le, lx: T.rx, ly: -T.ry, lz: T.rz, le: T.re, twist: -T.twist, roll: -T.roll, turn: -T.turn, side: -T.side, hy: -T.hy, hz: -T.hz,
  x0: -T.x1, x1: -T.x0, z0: T.z1, z1: T.z0, u0: T.u1, u1: T.u0,
});

const CALM = stance({ lean: 0.4, tip: 0.1, crouch: 0.07, ...arms({ x: -0.44, z: 0.34, e: -0.4 }), x0: -0.08, x1: 0.08, z0: 0.1, z1: -0.08, hx: -0.12, jaw: 0.08 });
const UP = stance({ lean: 0.52, tip: 0.14, crouch: 0.15, ...arms({ x: -0.62, z: 0.66, e: -0.86 }), x0: -0.14, x1: 0.14, z0: 0.18, z1: -0.14, hx: -0.16, jaw: 0.2 }, CALM);

const SWEEP = [
  stance({ lean: 0.3, tip: 0.08, twist: 0.86, turn: 0.4, roll: -0.08, crouch: 0.16, fwd: -0.05, rx: 0.36, ry: 0, rz: 1.3, re: -0.35, lx: -1.05, ly: 0, lz: 0.4, le: -1.3, z0: 0.34, z1: -0.3, hx: -0.04, jaw: 0.3 }, UP),
  stance({ lean: 0.66, tip: 0.2, twist: -0.74, turn: -0.34, roll: 0.08, crouch: 0.24, fwd: 0.12, rx: -1.42, ry: 0, rz: 0.16, re: -0.12, lx: 0.3, ly: 0, lz: 0.8, le: -0.8, z0: -0.3, z1: 0.4, hx: -0.08, jaw: 0.46 }, UP),
];

const WAYS = ['smite', 'sweep', 'stamp', 'backsweep'];
export const GREATER_KIND = {
  calm: CALM, up: UP, plain: WAYS,
  run: { lean: 0.62, tip: 0.18 },
  habits: [
    // It paws at the rock with a hoof, its head down; it jerks at its shackles; it beats its breast; it stretches and tries the smoke.
    (C, t) => { const k = (t * 0.9) % 1; const back = ramp(0.35, 0.8, k); return { lean: 0.7, tip: 0.24, crouch: 0.16, hx: 0.42, jaw: 0.1, z1: lerp(0.3, -0.34, back) * (1 - ramp(0.86, 1, k)) + 0.3 * ramp(0.86, 1, k), u1: 0.1 * (1 - back) + 0.1 * ramp(0.84, 0.92, k), z0: 0.1, ...arms({ x: -0.6, z: 0.46, e: -0.5 }) }; },
    (C, t) => { const jerk = max(0, sin(t * 4.6)) ** 5; return { lean: 0.44 - 0.16 * jerk, crouch: 0.12, hx: 0.36 - 0.3 * jerk, hz: 0.08 * jerk, jaw: 0.08 + 0.4 * jerk, ...arms({ x: -1.08 + 0.3 * jerk, y: -0.3, z: 0.1 + 0.62 * jerk, e: -1.1 - 0.3 * jerk }) }; },
    (C, t) => { const b = sin(t * 8.4); const [r, l] = [max(0, b), max(0, -b)]; return { lean: 0.02, tip: -0.04, twist: 0.1 * b, crouch: 0.05, hx: -0.28, jaw: 0.42, rx: -0.12 - 0.2 * r, ry: -0.95 + 0.25 * r, rz: 0.46 + 0.4 * r, re: -1.86 + 0.3 * r, lx: -0.12 - 0.2 * l, ly: 0.95 - 0.25 * l, lz: 0.46 + 0.4 * l, le: -1.86 + 0.3 * l }; },
    (C, t) => ({ lean: 0.12, tip: 0, crouch: 0.02, hx: -0.34 + 0.06 * sin(t * 6), hy: 0.6 * sin(C.into * 6.3), hz: 0.2 * sin(C.into * 12.6), jaw: 0.05, ...arms({ x: 0.06, z: 0.44, e: -0.55 }) }),
  ],
  blows: {
    smite: [
      stance({ lean: -0.2, tip: -0.08, crouch: 0.05, fwd: -0.06, ...arms({ x: -2.72, y: 0, z: 0.34, e: -0.95 }), x0: -0.12, x1: 0.12, z0: 0.18, z1: -0.22, hx: -0.1, jaw: 0.42 }, UP),
      stance({ lean: 0.98, tip: 0.36, crouch: 0.32, fwd: 0.05, ...arms({ x: -1.5, y: 0, z: 0.02, e: -0.12 }), x0: -0.12, x1: 0.12, z0: 0.3, z1: -0.26, hx: -0.26, jaw: 0.5 }, UP), { swing: 0.21, past: 0.06, hold: 0.42, back: 0.72 },
    ],
    sweep: [...SWEEP, { swing: 0.24, past: 0.16, hold: 0.22, back: 0.72, late: 0.09 }],
    backsweep: [...SWEEP.map(other), { swing: 0.24, past: 0.16, hold: 0.22, back: 0.72, late: 0.09 }],
    stamp: [
      stance({ lean: -0.16, tip: -0.12, roll: -0.12, side: -0.12, crouch: -0.01, fwd: -0.1, ...arms({ x: -0.7, y: 0, z: 1.35, e: -1.2 }), x0: -0.04, x1: 0.1, z0: -0.04, z1: 0.36, u1: 0.62, hx: -0.12, jaw: 0.4 }, UP),
      stance({ lean: 0.72, tip: 0.24, roll: 0.06, side: 0.04, crouch: 0.26, fwd: 0.1, ...arms({ x: 0.12, y: 0, z: 0.86, e: -0.5 }), x0: -0.1, x1: 0.12, z0: -0.3, z1: 0.46, u1: 0, hx: -0.2, jaw: 0.5 }, UP), { swing: 0.15, past: 0.1, hold: 0.36, back: 0.7 },
    ],
    bellow: [
      stance({ lean: 0.78, tip: 0.24, crouch: 0.22, ...arms({ x: -0.5, y: -0.3, z: 0.2, e: -1 }), hx: 0.3, jaw: 0.1 }, UP),
      stance({ lean: -0.18, tip: -0.06, crouch: 0.1, ...arms({ x: -0.3, y: 0, z: 1.05, e: -0.8 }), hx: -0.5, jaw: 0.5 }, UP), { swing: 0.26, past: 0.05, hold: 0.8, back: 0.55 },
    ],
  },
  stagger: stance({ lean: -0.14, twist: 0.3, crouch: 0.12, ...arms({ x: -0.2, z: 0.9, e: -0.8 }), z0: 0.24, z1: -0.34, hx: 0.2, jaw: 0.4 }, UP),
  beat: { breaths: 1.5, every: 3.6, slouch: 0.12 },
  fall: {
    way: 1, flat: 0.52, knees: 0.56, down: 1.2, pose: {},
  },
  each,
  fallen,
};

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const LOOK = {
  kind: GREATER_KIND, bones: GREATER.bones, unit: U, jaw: GREATER.jaw, fists: true, burns: true, skirts: 'skirts', skirtTop: -3, hem: { stiff: 80, damp: 8, wide: 0.2 },
  gait: { lift: 0.2, soft: 0.03, stride: 0.95, swing: 0.8, wide: 0.05 },
  extra(p, hang) {
    p.tail = [];
    for (let i = 0, from = p.hip, at = GREATER.tail; i < GREATER.tails.length; i++) {
      p.tail.push(from = hang(from, at, `tail${i}`));
      at = [0, 0, -GREATER.tails[i]];
    }
    p.fingers = [-1, 1].map((s) => hang(s < 0 ? p.handL : p.handR, [GREATER.finger[0] * s, GREATER.finger[1], GREATER.finger[2]], s < 0 ? 'fingerL' : 'fingerR'));
    p.links = [-1, 1].map(() => Array.from({ length: GREATER.lengths }, (_, i) => hang(p.hip, [0, 0, 0], i === GREATER.lengths - 1 ? 'chainEnd' : 'chain')));
  },
};

export function buildGreaterDemon() {
  const form = greaterDemonForm();
  const model = buildMan(form, LOOK);
  const { parts: p, settle } = model;
  model.tris = form.tris;
  model.walk.busy = /wind|slam|recover|roar|attack|strike|stagger/;
  p.strikers = p.fingers.map((node) => ({ node, kind: 'claw' }));
  const [x, y, z] = GREATER.staple;
  giveChains(model, [-1, 1].map((s, i) => ({ from: s < 0 ? p.elbowL : p.elbowR, at: [s * (x + 0.6) * U, (y - 0.3) * U, z * U], joints: p.links[i], length: GREATER.length * U, thick: 0.045 })));
  model.settle = (m, dt) => {
    settle(m, dt);
    hangChains(m, dt);
  };
  const still = { model, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0 };
  poseMan(still, 1, { t: 0 });
  for (let i = 0; i < 20; i++) hangChains(still, 0.05);
  // Wherever it is put, they are hung afresh.
  for (const c of model.chains) c.p = null;
  return model;
}

/* ------------------------------------------------------------ how it moves ------------------------------------------------------------ */

/** The blow it is in: { name, s: seconds from its landing, wind }, or null. */
export function greaterBlow(m) {
  const wind = GREATER_DUR.wind + LANDS;
  if (worldBlow(m)) return { name: WAYS[strokeOf(m, WAYS.length)], s: blowTime(m), wind: m.blow.wind };
  // Where nothing else drives it, each attack is a run of states (demonAI.js).
  const name = WAYS[[0, 1, 2, 0, 3][(m.clawN || 0) % 5]];
  if (m.state === 'slamwind') return { name, s: min(-1e-3, m.t - wind), wind };
  if (m.state === 'slam') return { name, s: m.t - LANDS, wind };
  if (m.state === 'recover') return { name, s: GREATER_DUR.hit - LANDS + m.t, wind };
  return null;
}

/** What it keeps from one frame to the next. */
const bodyOf = (m) => (m.demon ||= { was: m.state, cry: null, s: null, whole: false, hot: 0, jaw: 0, grip: [0.5, 0.5], tail: GREATER.tails.map(() => [{ x: 0, v: 0 }, { x: 0, v: 0 }]) });

export function animateGreaterDemon(m, dt, { t, hk, lookSm }) {
  const B = bodyOf(m);
  const st = m.state || 'idle';
  if (B.was !== st) {
    if (st === 'roar' || (st === 'chase' && /^(idle|wander)$/.test(B.was))) {
      B.cry = -BELLOW[0];
      if (m.serverAuthoritative) bellow(m);
    } else if (st === 'slamwind' && m.serverAuthoritative) rattle(m);
  }
  B.was = st;
  const hit = greaterBlow(m);
  if (B.cry != null && (B.cry += dt) > BELLOW[1]) B.cry = null;
  if (hit) B.cry = null;
  if (hit && (B.s == null || hit.s < B.s - 0.2)) B.whole = hit.s < -0.3;
  if (hit && B.s < 0 && hit.s >= 0 && B.whole) landed(m, hit.name);
  B.s = hit ? hit.s : null;
  const way = hit || (B.cry != null ? { name: 'bellow', s: B.cry, wind: BELLOW[0] } : null);
  poseMan(m, dt, { t, hk, look: lookSm, s: way ? way.s : null, wind: way?.wind, blow: way?.name });
  // Its hide burns from inside as it draws back, and the blow follows.
  if (st === 'slamwind') m.model.mat.emissive.setRGB(0.12 + sin(t * 28) * 0.04, 0.022, 0.003);
  return { rootY: 0, level: true };
}

const _m = new Matrix4();
const _v = new Vector3();
/** How far under the ground its fist and its claws are, in the model's metres. */
function sunk(root, finger, side, low) {
  const e = placeOf(finger, root, _m).elements;
  let y = Infinity;
  for (const [a, b, c] of [[0.4, 0.8, -2.2], [0.4, 0.8, 2.2], [1.2, -2.2, -2.4], [1.2, -2.2, 2.4], [-1.4, -6, -2.3], [-1.4, -6, 2.3], [-3.2, -9.2, -2.2], [-3.2, -9.2, 2.2]]) y = min(y, (e[1] * a * side + e[5] * b + e[9] * c) * U + e[13]);
  return low + 0.01 - y;
}

/** What is its own on top of a fighter's pose: its hands, its tail, its chains, and the fire in it. */
function each(m, dt, C, s, wind, blow) {
  const { parts: p, fire, root, walk: W } = m.model;
  const B = bodyOf(m);
  const t = m.t + (m.phase || 0);
  const st = m.state || 'idle';
  const calm = /^(idle|wander|stand)$/.test(st);
  const inBlow = s != null && blow !== 'bellow';
  const crying = s != null && blow === 'bellow' ? ramp(-0.12, 0.05, s) * (1 - ramp(0.75, 1.1, s)) : 0;

  /* Its jaw goes further than a man's. */
  const gape = max(m.fighting.sp.jaw * 1.1, 0.9 * crying * (0.94 + 0.06 * sin(t * 43)));
  p.jaw.rotation.x = B.jaw += (gape - B.jaw) * soon(dt, 26);

  /* Its hands: loose, or shut into fists. */
  const low = (W.drop || 0) / (m.baseScale || 1) + 0.02;
  const fist = !inBlow ? 0 : blow === 'smite' ? ramp(-0.5, -0.3, s) * (1 - ramp(0.5, 1, s)) : blow === 'stamp' ? 0.5 : 1 - ramp(0.4, 0.8, s);
  const habit = m.fighting.habit > 0.1 && calm && m.fighting.one === GREATER_KIND.habits[2] ? m.fighting.habit : 0;
  [p.handL, p.handR].forEach((h, i) => {
    const side = i ? 1 : -1;
    const [arm, elbow] = i ? [p.armR, p.elbowR] : [p.armL, p.elbowL];
    const hang = clamp(-(p.body.rotation.x + p.hip.rotation.x + arm.rotation.x + elbow.rotation.x) * 0.3, -0.35, 0.45);
    h.rotation.set(hang * (1 - fist), 0, side * (0.05 - 0.3 * crying));
    const work = calm ? 0.2 * max(0, sin(t * 2.3 + i * 2.6)) ** 4 : 0;
    B.grip[i] += (lerp(0.42 + work - 0.6 * crying, 1.75, max(fist, habit)) - B.grip[i]) * soon(dt, 18);
    p.fingers[i].rotation.z = -side * B.grip[i];
    for (let j = 0; j < 40 && sunk(root, p.fingers[i], side, low) > 0; j++) {
      elbow.rotation.x -= 0.05;
      arm.rotation.x += 0.012;
    }
  });

  /* The chains go where its arms send them: round at their whole length, or out before it as its fists come down. */
  m.model.chains?.forEach(({ pull }, i) => {
    const side = i ? 1 : -1;
    let [a, w, y] = [0, 0, -0.3];
    if (blow === (i ? 'sweep' : 'backsweep') && inBlow) {
      // From out at its side, across what is before it, and on past.
      a = side * lerp(1.9, -1.5, ramp(-0.24, 0.24, s));
      w = ramp(-0.3, -0.2, s) * (1 - ramp(0.14, 0.26, s));
      y = -0.24;
    } else if (blow === 'smite' && inBlow) {
      w = ramp(-0.08, -0.02, s) * (1 - ramp(0.03, 0.1, s));
      y = -0.5;
    }
    const f = Math.sqrt(1 - y * y);
    Object.assign(pull, { x: sin(m.yaw + a) * f, y, z: cos(m.yaw + a) * f, w });
  });

  /* Its tail, going the other way from its shoulders. */
  const { sp } = m.fighting;
  const over = p.hip.rotation.x;
  p.tail.forEach((g, i) => {
    const w = i / (p.tail.length - 1);
    const lift = [-0.72, 0.06, 0.26, 0.32][i] + (calm ? 0 : [0.3, 0.02, 0.04, 0.08][i]) + crying * [0.5, 0.1, 0.05, 0][i] - over * (i ? 0 : 0.9);
    const wag = (0.07 + 0.12 * w) * sin(t * (calm ? 1.1 : 2.2) - i * 0.8) + sp.twist * lerp(0.24, 0.4, w) + sin(C.a - i * 0.6) * 0.1 * C.pace - (m.yawRate || 0) * 0.06;
    const [X, Y] = B.tail[i];
    g.rotation.set(spring(X, lift + 0.05 * sin(t * 0.9 - i * 0.7), 54 - 9 * i, 9 - i, dt), spring(Y, wag, 46 - 7 * i, 6 - 0.6 * i, dt), 0);
  });

  /* The fire in it: it breathes, and it flares as it draws back or bellows. */
  B.hot += ((inBlow && s < 0.1 ? 1 : crying) - B.hot) * soon(dt, 8);
  fire.color.setScalar(0.7 + 0.14 * C.breath + (calm ? 0 : 0.12) + B.hot * (0.6 + 0.1 * sin(t * 29)));
  if (m.game && !m.dead && st !== 'stand') smoke(m, C, crying, calm);
}

/** Embers off its back, smoke from its nose, sparks from under a hoof that paws. */
function smoke(m, C, crying, calm) {
  const { parts: p } = m.model;
  const fx = m.game.fx;
  if (!fx?.emit) return;
  const bs = m.baseScale || 1;
  for (const { R } of monsterEvents(m, 'embers', lerp(2, 6, bodyOf(m).hot), true)) {
    p.body.localToWorld(_v.set((R() - 0.5) * 14 * U, (4 + R() * 10) * U, (-5 + R() * 4) * U));
    fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, 0.5 + R() * 0.6, (R() - 0.5) * 0.4, R() < 0.4 ? 0xffb040 : 0xe8480f, 0.06, 1, -0.4);
  }
  const paws = m.fighting.habit > 0.7 && calm && m.fighting.one === GREATER_KIND.habits[0];
  for (const { R } of monsterEvents(m, 'nose', paws ? 7 : calm ? 1.2 : 3, !crying)) {
    p.head.localToWorld(_v.set((R() < 0.5 ? -1 : 1) * 0.9 * U, 2.4 * U, 7.6 * U));
    fx.emit(_v.x, _v.y, _v.z, sin(m.yaw) * 0.5 + (R() - 0.5) * 0.3, -0.1, cos(m.yaw) * 0.5 + (R() - 0.5) * 0.3, R() < 0.2 ? 0xff6a1c : 0x4a3f3c, 0.07 * bs, 0.7, -0.5);
  }
  for (const { R } of monsterEvents(m, 'mouth', 26, crying > 0.3)) {
    p.head.localToWorld(_v.set((R() - 0.5) * 2 * U, 0.4 * U, 6 * U));
    fx.emit(_v.x, _v.y, _v.z, sin(m.yaw) * (1 + R()) + (R() - 0.5) * 0.8, 0.8 + R(), cos(m.yaw) * (1 + R()) + (R() - 0.5) * 0.8, R() < 0.5 ? 0xffb040 : 0xff5a14, 0.08, 0.6, 0);
  }
  for (const { R } of monsterEvents(m, 'paw', 12, paws)) {
    p.footR.getWorldPosition(_v);
    fx.emit(_v.x, m.y + 0.08, _v.z, -sin(m.yaw) * (1 + R()) + (R() - 0.5), 1 + R(), -cos(m.yaw) * (1 + R()) + (R() - 0.5), R() < 0.5 ? 0xffc25a : 0x5a4a44, 0.06, 0.4, 5);
  }
}

/* ------------------------------------------------------------ what is heard and what flies ------------------------------------------------------------ */

const voice = (m) => monsterVoice(m.game, m);
/** A low tearing bellow. */
export function bellow(m) {
  try {
    const v = voice(m);
    v.tone(130, 0.9, 'sawtooth', 0.09, 29);
    v.tone(82, 1.1, 'square', 0.055, -16);
    v.tone(58, 1.2, 'sawtooth', 0.06, -10);
    v.tone(260, 0.5, 'sawtooth', 0.03, 74);
  } catch { /* node tests stub audio */ }
}
/** A growl, and the chains snatched up off the ground. */
export function rattle(m) {
  try {
    const v = voice(m);
    v.tone(93, 0.36, 'sawtooth', 0.07, 37);
    for (const [f, k] of [[1500, 0.028], [2100, 0.022], [1750, 0.02]]) v.tone(f, 0.05, 'square', k, -400);
  } catch { /* node tests stub audio */ }
}
/** The ground breaks under its fists and its hoof; the chain tears sparks and dust off it all the way round. */
function landed(m, name) {
  const g = m.game;
  if (!g) return;
  const bs = m.baseScale || 1;
  const at = (a, r) => [m.x + sin(m.yaw + a) * r * bs, m.z + cos(m.yaw + a) * r * bs];
  try {
    const v = voice(m);
    if (/sweep/.test(name)) {
      for (const a of [-0.7, -0.25, 0.25, 0.7]) {
        const [x, z] = at(a, 2.1);
        g.fx.dust(x, m.y, z, 3, 1.8, 0x4a3a36);
        g.fx.burst(x, m.y + 0.14, z, [0xffd27a, 0xff7a24, 0xffffff], 5, 3.4, 0.07, 0.35, 9, 2.2);
      }
      v.tone(1300, 0.16, 'square', 0.05, -900);
      v.tone(2300, 0.07, 'square', 0.03, -900);
      v.tone(90, 0.2, 'sawtooth', 0.08, -40);
    } else {
      const [x, z] = name === 'stamp' ? at(0.12, 0.7) : at(0, 1.5);
      shock(g, x, m.y, z, 0xff5a1a, (name === 'stamp' ? 2 : 1.7) * bs);
      g.fx.dust(x, m.y, z, 12, 2.6, 0x4a3a36);
      v.tone(name === 'stamp' ? 40 : 48, 0.3, 'square', 0.13, -20);
      if (name === 'smite') v.tone(1500, 0.09, 'square', 0.04, -700);
    }
    const P = g.player?.pos;
    if (P && hypot(P.x - m.x, P.z - m.z) < 11) g.shake?.(/sweep/.test(name) ? 0.12 : 0.26);
  } catch { /* node tests stub fx */ }
}

/* ------------------------------------------------------------ its fall ------------------------------------------------------------ */

function fallen(m, dt, u, { over, limp }) {
  const { parts: p, fire } = m.model;
  const side = m.deadSide || 1;
  const k = soon(dt, 12);
  p.jaw.rotation.x += (0.5 * (1 - 0.5 * limp) - p.jaw.rotation.x) * k;
  p.fingers.forEach((f, i) => { f.rotation.z += ((i ? -1 : 1) * lerp(0.3, 0.9, limp) - f.rotation.z) * k; });
  p.tail.forEach((g, i) => {
    g.rotation.x += (lerp([-0.5, 0.1, 0.2, 0.2][i], [-1.42, -0.06, 0.02, 0.02][i], over) - g.rotation.x) * k;
    g.rotation.y += (side * [0.3, 0.2, 0.26, 0.3][i] * over + 0.2 * max(0, 1 - u) * sin(u * 11 - i) - g.rotation.y) * k;
  });
  // The fire goes out of it.
  fire.color.setScalar(max(0.05, (1.2 - 1.05 * ramp(0.5, 2, u)) * (1 - 0.25 * abs(sin(u * 23)))));
}

export function deadGreaterDemon(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  fallMan(m, dt, u, side);
  const g = m.game;
  const D = m.felled;
  // Its knees strike the ground, and then the whole of it.
  for (const [when, r, n] of [[0.5, 0, 6], [1.2, 1.3, 14]]) {
    if (u < when || (D.thuds ||= {})[when]) continue;
    D.thuds[when] = true;
    try {
      g?.fx?.dust?.(m.x + sin(m.yaw) * r * bs, m.y, m.z + cos(m.yaw) * r * bs, n, 2.2, 0x4a3a36);
      voice(m).tone(when > 1 ? 40 : 62, 0.3, 'square', when > 1 ? 0.12 : 0.07, -18);
      if (when > 1 && g?.player?.pos && hypot(g.player.pos.x - m.x, g.player.pos.z - m.z) < 11) g.shake?.(0.2);
    } catch { /* node tests stub fx */ }
  }
  for (const { R } of monsterEvents(m, 'burn', 40, u > 1.5 && u < 2.7)) {
    g?.fx?.emit?.(m.x + (R() - 0.5) * 2 * bs + sin(m.yaw) * 0.8 * bs, m.y + R() * 0.6 * bs, m.z + (R() - 0.5) * 2 * bs + cos(m.yaw) * 0.8 * bs, (R() - 0.5) * 0.4, 0.8 + R(), (R() - 0.5) * 0.4, R() < 0.5 ? 0xff6a1c : 0x2a1410, 0.09, 1, -0.5);
  }
  const k = dissolve(2.1, 0.7, [0x2a1410, 0xff6a1c, 0x701310, 0x151012], 6);
  o.scale.setScalar(max(0.01, bs * (1 - k * k)));
  hangChains(m, dt);
}
