import { Vector3 } from 'three';
import { monsterVoice } from '../net/hunterSound.js';
import { clamp, lerp, ramp, soon } from './beastMoves.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { fallApart } from './boneFall.js';
import { holdOn } from './fighterMoves.js';
import { scatter, shock } from './impactFx.js';
import { buildMan, drift, fallMan, poseMan, stance, swing } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { yetiDur } from './yetiAI.js';
import { KING, KING_U, yetiKingForm } from './yetiKingForm.js';

/**
 * How the Ravenous Snow Yeti King goes about it (his body is src/entities/yetiKingForm.js): upright, unhurried and very
 * heavy, his belly before him and his weight rolling from one foot to the other. He hews down from over his crown with
 * both hands on the axe; he reaps with it, across and back again; or he brings his bare fist down. Half dead, he stands and
 * roars at the roof. Left alone he strokes his beard, looks his axe over, beats his breast, or scratches the belly.
 */
const U = KING_U;
const { sin, cos, abs, max, min, hypot, PI } = Math;
const ICE = [0xffffff, 0xcdeeff, 0x8fd8f6, 0x4aa8d8];

const CALM = stance({ lean: -0.03, crouch: 0.03, twist: 0.06, rx: -0.42, rz: 0.36, re: -0.95, rb: -0.78, lx: 0.02, lz: 0.4, le: -0.5, x0: -0.05, x1: 0.05, z0: 0.05, z1: -0.04, hx: 0.02 });
const UP = stance({ lean: 0.14, crouch: 0.09, twist: 0.22, turn: 0.08, rx: -0.56, rz: 0.44, re: -1.05, rb: -0.7, lx: -0.62, lz: 0.5, le: -0.9, x0: -0.09, x1: 0.09, z0: 0.16, z1: -0.12, hx: -0.02, jaw: 0.1 }, CALM);

const LOB = stance({ lean: -0.16, tip: -0.05, twist: -0.62, turn: -0.26, crouch: 0.04, rx: -0.3, rz: 0.7, re: -0.8, rb: -0.6, lx: -2.6, ly: 0, lz: 0.3, le: -1.0, z0: -0.24, z1: 0.22, hx: -0.06, jaw: 0.4 }, UP);
const HEAVY = { swing: 0.2, past: 0.03, hold: 0.36, back: 0.75 };
const ACROSS = { swing: 0.24, late: 0.09, past: 0.13, hold: 0.28, back: 0.7 };
/** How long after he is struck down the axe leaves his hands. */
const LETS_GO = 0.62;
/** The blows World 1 has him strike. */
const WAYS = ['hew', 'reap', 'pound', 'backreap'];

export const KING_KIND = {
  calm: CALM, up: UP, plain: WAYS,
  run: { lean: 0.22, twist: 0.12, crouch: 0.08 },
  habits: [
    // He strokes his beard, looking over his hall; he turns his axe over to see its edges; he beats his breast; he scratches his belly.
    (C, t) => { const k = 0.5 + 0.5 * sin(t * 2.2); return { lx: -0.28 + 0.2 * k, ly: 1.09, lz: 0.9, le: -1.71 + 0.14 * k, hx: 0.04 - 0.06 * k, hy: 0.4 * sin(t * 0.7), lean: -0.06 }; },
    (C) => ({ rx: -0.9, rz: 0.1, re: -1.25, rb: -1.25, rr: 0.9 * sin(C.into * 9), hx: 0.02, hy: -0.35, lx: -0.1, lz: 0.4, le: -0.6 }),
    (C, t) => { const k = max(0, sin(t * 7.4)); return { lean: -0.1, hx: -0.3, jaw: 0.45, lx: 0.11 - 0.3 * k, ly: 0.89 - 0.24 * k, lz: 0.9, le: -1.98 + 0.36 * k }; },
    (C, t) => ({ lean: -0.08, hx: 0.24, hy: 0.24, lx: 0.26, ly: 1.03 + 0.08 * sin(t * 6), lz: 0.9, le: -1.35 + 0.1 * sin(t * 12), jaw: 0.08 }),
  ],
  blows: {
    // Down from over his shoulder with both hands on it; round from his right; and back from his left.
    hew: [
      stance({ lean: -0.2, tip: -0.06, twist: 0.42, turn: 0.12, crouch: 0.0, fwd: -0.04, rx: -1.65, ry: -0.19, rz: -0.5, re: -1.12, rb: -2.39, two: 1, z0: 0.2, z1: -0.2, hx: -0.1, jaw: 0.4, ra: 0.53 }, UP),
      stance({ lean: 0.62, tip: 0.24, twist: -0.06, crouch: 0.26, fwd: 0.06, rx: -1.21, ry: -0.52, rz: -0.34, re: -0.67, rb: 0.56, two: 1, z0: 0.36, z1: -0.3, hx: -0.2, jaw: 0.5, ra: 0.23 }, UP), HEAVY,
    ],
    reap: [
      stance({ lean: 0.06, twist: 0.95, turn: 0.42, crouch: 0.1, rx: -0.9, ry: 0, rz: 0.95, re: -0.7, rb: -0.35, rr: 1.4, lx: -0.9, lz: 0.4, le: -1, z0: 0.3, z1: -0.24, hy: -0.4, jaw: 0.3 }, UP),
      stance({ lean: 0.3, twist: -0.7, turn: -0.3, crouch: 0.18, fwd: 0.06, rx: -1.2, ry: 0, rz: -0.35, re: -0.5, rb: 0.1, ra: -1.1, rr: 1.4, lx: 0.4, lz: 0.8, le: -0.7, z0: -0.1, z1: 0.3, hy: 0.3, jaw: 0.45 }, UP), ACROSS,
    ],
    backreap: [
      stance({ lean: 0.14, twist: -0.8, turn: -0.36, crouch: 0.12, rx: -1.25, ry: 0, rz: -0.45, re: -1.1, rb: -0.3, ra: -1.0, rr: -1.4, lx: 0.3, lz: 0.7, le: -0.8, z0: -0.16, z1: 0.3, hy: 0.35, jaw: 0.3 }, UP),
      stance({ lean: 0.2, twist: 0.75, turn: 0.32, crouch: 0.16, fwd: 0.05, rx: -1.0, ry: 0, rz: 1.0, re: -0.35, rb: 0.05, ra: 0.7, rr: -1.4, lx: -0.8, lz: 0.5, le: -0.9, z0: 0.32, z1: -0.2, hy: -0.3, jaw: 0.45 }, UP), ACROSS,
    ],
    pound: [LOB, stance({ lean: 0.72, tip: 0.26, twist: 0.42, turn: 0.2, crouch: 0.32, fwd: 0.08, rx: 0.1, rz: 1.0, re: -0.6, rb: -0.5, ra: 0.9, lx: -1.5, ly: 0, lz: 0.02, le: -0.22, z0: 0.36, z1: -0.3, hx: -0.2, jaw: 0.5 }, UP), HEAVY],
    // Everything he has, into the floor; and he leans on it while the ice runs out from it.
    avalanche: [
      stance({ lean: -0.24, tip: -0.08, twist: 0.36, turn: 0.1, crouch: -0.01, fwd: -0.06, rx: -2.43, ry: -1.4, rz: -0.16, re: -0.85, rb: -1.16, two: 1, x0: -0.12, x1: 0.12, z0: 0.12, z1: -0.12, hx: -0.16, jaw: 0.5, ra: 0.72 }, UP),
      stance({ lean: 0.8, tip: 0.3, twist: 0, crouch: 0.36, fwd: 0.06, rx: -1.47, ry: -0.48, rz: -0.5, re: -0.66, rb: 0.85, two: 1, x0: -0.14, x1: 0.14, z0: 0.3, z1: -0.24, hx: -0.55, jaw: 0.5, ra: 0 }, UP), { swing: 0.24, past: 0.02, hold: 1.0, back: 0.8 },
    ],
    roar: [
      stance({ lean: 0.36, crouch: 0.16, rx: -0.6, rz: 0.4, re: -1.1, rb: -0.5, lx: -0.8, lz: 0.3, le: -1.2, hx: 0.3, jaw: 0.1 }, UP),
      stance({ lean: -0.22, tip: -0.05, crouch: 0.08, rx: -0.9, rz: 1.1, re: -0.7, rb: -1.1, lx: -0.7, lz: 1.15, le: -0.8, hx: -0.55, jaw: 0.5 }, UP), { swing: 0.26, past: 0.05, hold: 0.8, back: 0.6 },
    ],
    // What only the tour of his hall shows: he comes down out of a leap, throws a block of ice, and breathes the cold.
    leap: [
      stance({ lean: 0.1, twist: 0.42, turn: 0.12, crouch: 0.02, rx: -1.94, ry: -1.01, rz: 0.22, re: -1.52, rb: -2.32, two: 1, u0: 0.16, u1: 0.1, z0: 0.24, z1: -0.2, hx: -0.1, jaw: 0.5, ra: 1.29 }, UP),
      stance({ lean: 0.66, tip: 0.26, twist: -0.06, crouch: 0.36, fwd: 0.06, rx: -1.07, ry: -0.11, rz: -0.48, re: -0.7, rb: -0.11, two: 1, z0: 0.36, z1: -0.3, hx: -0.2, jaw: 0.5, ra: -0.04 }, UP), { ...HEAVY, hold: 0.3 },
    ],
    hurl: [LOB, stance({ lean: 0.42, tip: 0.14, twist: 0.5, turn: 0.24, crouch: 0.14, fwd: 0.1, rx: 0.2, rz: 0.8, re: -0.8, rb: -0.6, lx: -1.0, ly: 0.3, lz: -0.1, le: -0.2, z0: 0.34, z1: -0.28, hx: -0.1, jaw: 0.5 }, UP), { swing: 0.18, past: 0.16, hold: 0.24, back: 0.6 }],
    breath: [
      stance({ lean: -0.26, tip: -0.06, crouch: 0.04, rx: -0.2, rz: 0.8, re: -0.8, rb: -0.7, lx: -0.1, lz: 0.9, le: -0.9, hx: -0.4, jaw: 0.3 }, UP),
      stance({ lean: 0.44, tip: 0.14, crouch: 0.2, fwd: 0.06, rx: 0.1, rz: 0.9, re: -0.8, rb: -0.6, lx: 0.2, lz: 0.9, le: -0.8, hx: 0.02, jaw: 0.5 }, UP), { swing: 0.2, past: 0.03, hold: 1.2, back: 0.6 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: -0.3, turn: -0.1, crouch: 0.1, rx: -0.4, rz: 0.8, re: -0.9, rb: -0.8, lx: -0.9, lz: 0.8, le: -0.9, z0: 0.24, z1: -0.32, hx: 0.24, jaw: 0.4 }, UP),
  beat: { breaths: 1.35, every: 4.8, slouch: 0.1 },
  fall: { way: 1, flat: 0.88, knees: 0.6, down: 1.35, drop: { from: LETS_GO, to: [1.5, 0.9], turn: 0.4, over: PI / 2, long: 0.6 } },
  each, fallen,
};

const LOOK = {
  kind: KING_KIND, bones: KING.bones, unit: U, jaw: KING.jaw, held: 'axe', skirts: 'skirts', skirtTop: -2, hem: { stiff: 80, damp: 8, wide: 0.2 },
  weapon: { grip: -0.62, palm: 0.02, out: 0.8, span: [-1.1, -0.5] },
  burns: true, gait: { lift: 0.17, soft: 0.03, stride: 0.98, swing: 0.8, wide: 0.05 },
  extra(p, hang) {
    p.throne = hang(p.body, [0, 0, 0], 'throne');
    p.crown = hang(p.head, KING.crown, 'crown');
    p.beard = hang(p.jaw, KING.beard, 'beard');
    p.capL = hang(p.body, [-KING.bones.shoulder[0], KING.bones.shoulder[1], KING.bones.shoulder[2]], 'padL');
    p.capR = hang(p.body, KING.bones.shoulder, 'padR');
    p.fingers = hang(p.handL, KING.finger, 'fingerL');
    p.helms = KING.helms.map((at, i) => hang(p.hip, at, i ? 'helmL' : 'helmR'));
  },
};

export function buildYetiKing() {
  const form = yetiKingForm();
  const model = buildMan(form, LOOK);
  model.tris = form.tris;
  const { parts: p } = model;
  p.axe = p.hand;
  p.cloth = p.skirts;
  // What a portrait of him is of: his face, not the crown and the beard as well.
  p.bust = p.head.children.find((o) => o.isMesh);
  return model;
}

/* ------------------------------------------------------------ how he moves ------------------------------------------------------------ */

/** How long he fills his chest before he roars, and how long the roar is. */
const ROAR = [0.45, 1.3];
/** The blow he is in: { name, s: seconds from its landing, wind }, or null. */
export function kingBlow(m) {
  const c = m.special;
  if (c && !c.broken) return { name: 'avalanche', s: c.s, wind: c.wind };
  if (worldBlow(m)) return { name: WAYS[strokeOf(m, WAYS.length)], s: blowTime(m), wind: m.blow.wind };
  // On the tour of his hall each attack is a run of states of its own (yetiAI.js).
  const [st, t] = [m.state, m.t];
  const wind = yetiDur(m, st);
  const till = (name, lands, w = 0.55) => ({ name, s: min(-1e-3, t - lands), wind: w });
  switch (st) {
    case 'rakewind': return till('reap', wind + 0.07, wind);
    case 'rake1': return { name: 'reap', s: t - 0.07, wind: 0.55 };
    case 'rake2': return { name: 'backreap', s: t - 0.17, wind: 0.36 };
    case 'rake3': return { name: 'hew', s: t - 0.42, wind: 0.5 };
    case 'slamwind': return till('leap', wind + (m.leapT || 0.74), wind + 0.5);
    case 'leap': return till('leap', m.leapT || 0.74, wind + 0.5);
    case 'land': return { name: 'leap', s: t, wind: 0.55 };
    case 'hurlwind': return till('hurl', wind, wind * 0.8);
    case 'hurl': return { name: 'hurl', s: t, wind: 0.55 };
    case 'breathwind': return till('breath', wind, wind);
    case 'breath': return { name: 'breath', s: t, wind: 0.55 };
    case 'roar': return { name: 'roar', s: t - 0.35, wind: 0.35 };
    default: return null;
  }
}
/** What he keeps from one frame to the next. */
const bodyOf = (m) => (m.king ||= { was: m.state, cry: null, s: null, whole: false, half: m.hp < m.maxHp * 0.5, grip: 0.4, jaw: 0, hot: 0 });

export function animateYetiKing(m, dt, { t, hk, lookSm, spawnS = 1 }) {
  m.obj.scale.setScalar(spawnS * (m.baseScale || 1));
  const B = bodyOf(m);
  const st = m.state || 'idle';
  const hit = kingBlow(m);
  // He roars as he catches sight of someone, and at the roof when he is half dead.
  const half = m.hp < m.maxHp * 0.5;
  const sees = B.was !== st && st === 'chase' && /^(idle|wander)$/.test(B.was);
  if (!hit && B.cry == null && m.serverAuthoritative && (sees || (half && !B.half))) {
    B.cry = -ROAR[0];
    roar(m);
  }
  if (!hit || !half) B.half = half;
  B.was = st;
  if (B.cry != null && (B.cry += dt) > ROAR[1]) B.cry = null;
  if (hit) B.cry = null;
  if (hit && (B.s == null || hit.s < B.s - 0.2)) B.whole = hit.s < -0.3;
  if (hit && B.s < 0 && hit.s >= 0 && B.whole && worldBlow(m) && !m.special) landed(m, hit.name);
  B.s = hit ? hit.s : null;
  const way = hit || (B.cry != null ? { name: 'roar', s: B.cry, wind: ROAR[0] } : null);
  poseMan(m, dt, { t, hk, look: lookSm, s: way ? way.s : null, wind: way?.wind, blow: way?.name });
  return { rootY: 0, level: true };
}

const _v = new Vector3();
/** What is his own on top of a fighter's pose: what he wears, his beard, his open hand, and the cold in him. */
function each(m, dt, C, s, wind, blow) {
  const { parts: p, fire } = m.model;
  const B = bodyOf(m);
  const t = m.t + (m.phase || 0);
  const calm = /^(idle|wander|stand)$/.test(m.state || 'idle');
  const [fb, lr] = drift(m, C, t);
  const lean = p.hip.rotation.x + p.body.rotation.x;

  /* The skull and the scales go some of the way with his arms, and jump on their straps with each step. */
  const jolt = C.pace * max(0, sin(C.a * 2)) ** 3 * 0.05;
  for (const [cap, arm, k] of [[p.capL, p.armL, 1], [p.capR, p.armR, -1]]) {
    cap.quaternion.identity().slerp(arm.quaternion, 0.34);
    cap.rotateZ(k * jolt);
  }

  /* Down on his hams his skirts gather in his lap: they do not go into the floor. */
  p.skirts.scale.y = 1 - clamp((m.fighting.sp.crouch - 0.08) * 1.3 + p.hip.rotation.x * 0.3, 0, 0.42);

  /* His jaw, and the beard on it: it hangs straight down however he holds his head, and swings. */
  const loud = s == null ? 0 : blow === 'roar' ? ramp(-0.1, 0.06, s) * (1 - ramp(0.8, 1.1, s)) : blow === 'breath' ? ramp(-0.1, 0.02, s) * (1 - ramp(1.2, 1.4, s)) : blow === 'avalanche' ? ramp(0, 0.12, s) * (1 - ramp(0.9, 1.3, s)) : 0;
  const gape = max(m.fighting.sp.jaw * 0.9, 0.62 * loud * (0.94 + 0.06 * sin(t * 41)));
  p.jaw.rotation.x = B.jaw += (gape - B.jaw) * soon(dt, 24);
  const nod = lean + p.head.rotation.x + p.jaw.rotation.x;
  swing(m, 'beard', p.beard, dt, { x: clamp(-nod * 0.9 + max(0, fb) * 0.5 - 0.04, -1.1, 0.7), z: clamp(-(p.head.rotation.z + p.body.rotation.z) + lr * 0.9, -0.5, 0.5), stiff: 60, damp: 6 });

  /* Two heads' worth of helm at his belt. */
  p.helms.forEach((h, i) => swing(m, `helm${i}`, h, dt, { x: clamp(-p.hip.rotation.x + fb * (i ? 0.9 : 1.1) - (i ? p.legL : p.legR).rotation.x * -0.25, -0.9, 0.5), z: (i ? -1 : 1) * 0.12 + lr * 1.2, stiff: 44, damp: 4.4 }));

  /* His open hand: shut to pound with, half shut round a beard. */
  const inBlow = s != null && blow !== 'roar';
  const shut = inBlow && (blow === 'pound' || blow === 'hurl') ? (blow === 'pound' ? 1.7 : s < -0.02 ? 0.9 : 0.1) : m.fighting.sp.two > 0.4 ? 1.7 : loud > 0.2 ? 0.05 : 0.5 + (calm ? 0.18 * max(0, sin(t * 1.9)) ** 4 : 0) + 0.5 * m.fighting.habit;
  B.grip += (shut - B.grip) * soon(dt, 16);
  p.fingers.rotation.z = B.grip;

  /* The cold light in him: it breathes, and it flares as he gathers a blow or roars. */
  B.hot += ((inBlow && s < 0.1 ? 1 : loud) - B.hot) * soon(dt, 8);
  fire?.color.setScalar(0.82 + 0.1 * C.breath + (calm ? 0 : 0.12) + (m.hp < m.maxHp * 0.5 ? 0.14 : 0) + B.hot * (0.5 + 0.08 * sin(t * 27)));
  if (m.game && !m.dead && m.state !== 'stand') cold(m, loud, calm, blow, s);
}

/** His breath smokes, frost falls off the axe, and what he roars is snow. */
function cold(m, loud, calm, blow, s) {
  const { parts: p } = m.model;
  const fx = m.game.fx;
  if (!fx?.emit) return;
  const bs = m.baseScale || 1;
  const [fx0, fz0] = [sin(m.yaw), cos(m.yaw)];
  for (const { R } of monsterEvents(m, 'breath', calm ? 1.4 : 3, loud < 0.2)) {
    p.head.localToWorld(_v.set((R() - 0.5) * 2 * U, 1.6 * U, 10 * U));
    fx.emit(_v.x, _v.y, _v.z, fx0 * 1.2 + (R() - 0.5) * 0.3, 0.3, fz0 * 1.2 + (R() - 0.5) * 0.3, 0xe6f4ff, 0.06 * bs, 0.9, -0.3);
  }
  for (const { R } of monsterEvents(m, 'axe', s != null && blow !== 'roar' ? 14 : 3, true)) {
    p.hand.localToWorld(_v.set((R() - 0.5) * 0.2, 0.9 + R() * 1.2, (R() - 0.5) * 1.6));
    fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, -0.4 - R() * 0.4, (R() - 0.5) * 0.3, ICE[(R() * 3) | 0], 0.03 * bs, 1, 0.4);
  }
  for (const { R } of monsterEvents(m, 'roar', blow === 'breath' ? 60 : 34, loud > 0.3)) {
    p.head.localToWorld(_v.set((R() - 0.5) * 3 * U, 0.6 * U, 9 * U));
    const far = blow === 'breath' ? 7 + R() * 4 : 3 + R() * 2;
    const a = m.yaw + (R() - 0.5) * (blow === 'breath' ? 0.6 : 0.9);
    fx.emit(_v.x, _v.y, _v.z, sin(a) * far, (R() - 0.6) * 2, cos(a) * far, ICE[(R() * 4) | 0], 0.05 * bs, 0.8, 0.6);
  }
}

/* ------------------------------------------------------------ what is heard and what flies ------------------------------------------------------------ */

const voice = (m) => monsterVoice(m.game, m);
function roar(m) {
  try {
    const v = voice(m);
    v.tone(64, 1.4, 'sawtooth', 0.1, -14);
    v.tone(96, 1.1, 'sawtooth', 0.07, 26);
    v.tone(47, 1.5, 'square', 0.06, -9);
  } catch { /* node tests stub audio */ }
}
/** The axe goes into the floor and ice comes up out of it; his fist does the same; a cut across throws a fan of splinters. */
function landed(m, name) {
  const g = m.game;
  if (!g) return;
  const bs = m.baseScale || 1;
  const at = (a, r) => [m.x + sin(m.yaw + a) * r * bs, m.z + cos(m.yaw + a) * r * bs];
  const over = /reap/.test(name);
  try {
    const v = voice(m);
    if (over) {
      for (const a of [-0.6, -0.2, 0.2, 0.6]) {
        const [x, z] = at(a, 2.6);
        scatter(g, x, m.y + 1.5, z, ICE, 5, 4, 0.12, 0.5, 8, 2);
      }
      v.tone(420, 0.2, 'sawtooth', 0.05, -260);
      v.tone(84, 0.2, 'square', 0.08, -30);
    } else {
      const [x, z] = at(name === 'hew' ? 0 : 0.06, name === 'hew' ? 2.7 : 1.7);
      shock(g, x, m.y, z, 0xcdeeff, 1.2 * bs);
      scatter(g, x, m.y + 0.4, z, ICE, 18, 5, 0.14, 0.8, 8, 4);
      g.vfx?.crack?.(x, z, 0.8 * bs, { hot: 0x7fd4ff, life: 2.4 });
      v.tone(48, 0.4, 'square', 0.14, -22);
      v.tone(name === 'hew' ? 900 : 300, 0.12, 'triangle', 0.05, -420);
    }
    const P = g.player?.pos;
    if (P && hypot(P.x - m.x, P.z - m.z) < 14) g.shake?.(over ? 0.14 : 0.32);
  } catch { /* node tests stub fx */ }
}

/* ------------------------------------------------------------ his fall ------------------------------------------------------------ */

function fallen(m, dt, u, { over, give, limp }) {
  const { parts: p, fire } = m.model;
  const k = soon(dt, 12);
  const side = m.deadSide || 1;
  // He goes down on his knees leaning on the axe, its head on the ice, until his hand opens.
  const has = 1 - ramp(LETS_GO - 0.12, LETS_GO + 0.1, u);
  if (has > 0) {
    const q = soon(dt, 60) * has;
    for (const [o, x, z] of [[p.armR, -0.85, 0.42], [p.elbowR, -0.6, 0]]) {
      o.rotation.x += (x - o.rotation.x) * q;
      o.rotation.y -= o.rotation.y * q;
      o.rotation.z += (z - o.rotation.z) * q;
    }
    // His free hand goes out before him to catch him.
    const out = soon(dt, 20) * give * has;
    p.armL.rotation.x += (-1.15 - p.armL.rotation.x) * out;
    p.elbowL.rotation.x += (-0.5 - p.elbowL.rotation.x) * out;
    // It finds the ice, and stays on top of it.
    for (let i = 0; i < 3; i++) {
      p.handL.updateWorldMatrix(true, false);
      const bs = m.baseScale || 1;
      const low = min(p.handL.localToWorld(_v.set(0, -8 * U, 0)).y, p.handL.localToWorld(_v.set(0, -4 * U, 4 * U)).y) - m.y;
      if (low < 0) p.armL.rotation.x += low / (1.6 * bs);
    }
    if (u < LETS_GO) holdOn(m, { down: ramp(0.02, 0.42, u) });
  }
  p.skirts.scale.y += (1 - 0.42 * give * (1 - over) - p.skirts.scale.y) * k;
  p.jaw.rotation.x += (0.42 * (1 - 0.5 * limp) - p.jaw.rotation.x) * k;
  p.beard.rotation.x += (lerp(0.3, -0.2, over) - p.beard.rotation.x) * k;
  p.beard.rotation.z += (side * 0.3 * over - p.beard.rotation.z) * k;
  p.fingers.rotation.z += (lerp(0.2, 0.9, limp) - p.fingers.rotation.z) * k;
  p.helms.forEach((h, i) => { h.rotation.x += (lerp(0, -1.3, over) - h.rotation.x) * k; h.rotation.z += ((i ? -1 : 1) * 0.4 * over - h.rotation.z) * k; });
  for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.34);
  // His crown leaves him as his head goes down, and rolls.
  m.lets ||= [{ o: p.crown, at: 0.95, v: [side * 0.8, 0.9, 1.5], spin: [2.6, 0, -side * 1.4], lie: 'side', bounce: 0.24, big: true }];
  fallApart(m, u, m.lets, () => { try { voice(m).tone(1500, 0.12, 'triangle', 0.06, -500); } catch { /* node tests stub audio */ } });
  // The light goes out of him.
  fire?.color.setScalar(max(0.06, (1.2 - 1.1 * ramp(0.5, 2.2, u)) * (1 - 0.2 * abs(sin(u * 21)))));
}

export function deadYetiKing(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  fallMan(m, dt, u, side);
  const g = m.game;
  // His knees strike the ice, and then the whole of him.
  for (const [when, r, big] of [[0.5, 0, 0], [1.33, 1.6, 1]]) {
    if (u < when || (m.felled.thuds ||= {})[when]) continue;
    m.felled.thuds[when] = true;
    const [x, z] = [m.x + sin(m.yaw) * r * bs, m.z + cos(m.yaw) * r * bs];
    try {
      g?.fx?.dust?.(x, m.y, z, big ? 18 : 6, 2.8, 0xe8f2fa);
      if (big) {
        g?.fx?.shockwave?.(x, m.y, z, 0xcdeeff, 3.8);
        g?.fx?.burst?.(x, m.y + 0.8, z, [0xb4d0e6, 0xe6f9ff, 0x7fd0ff, 0xffffff], 22, 5, 0.14, 0.9, 8, 3);
        g?.punch?.(0.35);
      }
      g?.shake?.(big ? 0.55 : 0.2);
      voice(m).tone(big ? 38 : 58, 0.4, 'square', big ? 0.14 : 0.08, -16);
    } catch { /* node tests stub fx */ }
  }
  const k = dissolve(2.35, 0.55, [0xb4d0e6, 0xe6f9ff, 0x7fd0ff, 0xffffff], 6);
  o.scale.setScalar(max(0.01, bs * (1 - k * k)));
}
