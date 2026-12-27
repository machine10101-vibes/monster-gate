import { MeshBasicMaterial, Vector3 } from 'three';
import { MAGMA } from '../data/magmaLord.js';
import { clamp, lerp, ramp, smooth, soon } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { CIN_U } from './cinderForm.js';
import { THRALL_AT, THRALL_BONES, cinderThrallForm } from './cinderThrallForm.js';
import { clock } from './elfRig.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';

/**
 * How the Cinder Thrall goes about it (its body is src/entities/cinderThrallForm.js). There is nobody in there any more: it stands
 * where it was left, bowed under its own crust, and the fire in it burns low until something that is not burning comes by. Then it
 * goes straight at it with the glass dragging behind.
 */
const { sin, max, min, floor, PI } = Math;
const U = CIN_U;

const CALM = stance({ lean: 0.3, twist: 0.06, crouch: 0.05, rx: 0.23, rz: 0.21, re: -1.48, rb: -0.51, ra: 0.1, lx: -0.12, lz: 0.2, le: -0.3, x0: -0.08, x1: 0.08, z0: 0.06, z1: -0.08, hx: -0.02, jaw: 0.16, ry: 0.11, rr: -0.6 });
const UP = stance({ lean: 0.42, twist: 0.24, turn: 0.1, crouch: 0.12, rx: 0.12, ry: 0.06, rz: 0.21, re: -1.9, rb: -0.67, ra: -0.08, rr: -0.82, lx: 0.12, ly: -0.04, lz: 0.59, le: -1.82, x0: -0.1, x1: 0.1, z0: 0.2, z1: -0.2, hx: -0.1, jaw: 0.3 }, CALM);

/** Up along the glass and down again, a few times: 0 to 1. */
const honed = (into) => 0.5 - 0.5 * Math.cos((clamp(into, 0.28, 0.76) - 0.28) * (PI * 8 / 0.48));
/** How far it has gone out, and how far it has caught again. */
const COLD = [0.1, 0.5];
const CATCH = [0.6, 0.68];
/** Pulling at the collar, in jerks. */
const tugs = (into) => max(0, sin((into - 0.3) * 46)) ** 2 * ramp(0.3, 0.36, into) * (1 - ramp(0.66, 0.72, into));
/** What it brings up, and when. */
const HAWK = [0.4, 0.56];
const hawks = (into) => max(...HAWK.map((at) => ramp(at - 0.05, at, into) * (1 - ramp(at + 0.02, at + 0.1, into))));

export const THRALL_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.62, twist: 0.3, crouch: 0.1, hx: -0.2 },
  habits: [
    // It draws its fist along the glass and back; the fire goes out of it, and catches; it pulls at the collar; it brings up a mouthful of the melt.
    (C) => { const k = honed(C.into); return { lean: 0.3, twist: 0.1, rx: -0.39, ry: -0.55, rz: 0.09, re: -1.11, rb: -0.62, ra: -0.29, rr: 1.16, lx: lerp(-1.22, -1.41, k), ly: lerp(0.36, 0.67, k), lz: lerp(-0.32, -0.09, k), le: -0.2, hx: 0.1, hy: lerp(-0.1, -0.3, k) }; },
    (C) => {
      const [cold, lights] = [ramp(...COLD, C.into) * (1 - ramp(...CATCH, C.into)), ramp(...CATCH, C.into) * (1 - ramp(0.74, 0.9, C.into))];
      const goes = (calm, out, high) => calm + (out - calm) * cold + (high - calm) * lights;
      return { lean: goes(0.3, 0.6, -0.12), twist: goes(0.06, 0.06, 0), crouch: goes(0.05, 0.1, 0.05), hx: goes(-0.02, 0.3, -0.4), jaw: goes(0.16, 0.1, 0.5), rx: goes(0.23, -0.21, 0.45), ry: goes(0.11, 0.4, 0.73), rz: goes(0.21, -0.14, 0.25), re: goes(-1.48, -1.27, -1.83), rb: goes(-0.51, -0.42, -0.54), ra: goes(0.1, -0.17, 0.15), rr: goes(-0.6, -0.58, -1.17), lx: goes(-0.12, -0.5, 0.47), ly: goes(0, -0.1, -0.58), lz: goes(0.2, 0.1, 0.68), le: goes(-0.3, -0.12, -1.59) };
    },
    (C) => { const k = tugs(C.into); return { lean: 0.06 - 0.08 * k, twist: -0.1 - 0.12 * k, rx: 0.51, ry: 0.3, rz: 0.15, re: -1.54, rb: -0.44, ra: 0.17, rr: -0.46, lx: -0.94 - 0.2 * k, ly: 1.1, lz: 0.47, le: -1.33 + 0.3 * k, hx: -0.3 - 0.2 * k, hz: 0.16 * k, jaw: 0.3 + 0.2 * k }; },
    (C) => { const k = hawks(C.into); return { lean: 0.6 + 0.12 * k, crouch: 0.1, twist: 0.1, rx: -0.24, ry: 0.39, rz: -0.18, re: -1.3, rb: -0.46 - 0.16 * k, ra: -0.17, rr: -0.23, lx: -0.36, ly: 0.11, lz: -0.08, le: -1.41, hx: 0.1 - 0.3 * k, jaw: 0.14 + 0.36 * k }; },
  ],
  blows: {
    side: [
      stance({ rx: 0.90, ry: 0.09, rz: 1.33, re: -2.09, rb: -1.35, ra: 1.47, rr: -0.08, lean: 0.02, twist: 0.99, crouch: 0.16, lx: -0.06, ly: -1.06, lz: 0.13, le: -1.54, hy: -0.5 }, UP),
      stance({ rx: -1.20, ry: -0.05, rz: -0.43, re: -0.08, rb: 0.37, ra: 0.15, rr: 1.28, lean: 0.46, twist: -0.84, crouch: 0.04, lx: -0.36, ly: 0.71, lz: 0.42, le: -0.08, hy: 0.2, jaw: 0.5 }, UP), { swing: 0.18, late: 0.03, past: 0.16, hold: 0.24, back: 0.6 },
    ],
    overhead: [
      stance({ rx: -3.02, ry: -0.58, rz: 0.97, re: -0.25, rb: -0.18, ra: -1.50, rr: 0.68, lean: -0.10, twist: 0.20, crouch: 0.02, lx: -2.07, ly: 0.24, lz: 0.43, le: -1.58, jaw: 0.4, hx: -0.2 }, UP),
      stance({ rx: -1.33, ry: -0.69, rz: -0.23, re: -0.49, rb: 0.67, ra: 0.11, rr: 0.01, lean: 0.80, twist: 0.11, crouch: 0.20, lx: -1.1, ly: 0.28, lz: 0.07, le: -0.08, jaw: 0.5 }, UP), { swing: 0.16, late: 0.02, past: 0.04, hold: 0.34, back: 0.6 },
    ],
  },
  // Struck, it covers the fire in its chest.
  stagger: stance({ lean: -0.04, twist: -0.35, turn: -0.15, crouch: 0.1, rx: 0.9, ry: 0.19, rz: 0.4, re: -1.4, rb: -0.42, ra: 0.83, rr: -0.4, lx: -1.49, ly: 1.02, lz: -0.6, le: -0.78, z0: 0.2, z1: -0.28, hx: -0.3, jaw: 0.5 }, CALM),
  beat: { breaths: 1.3, every: 7, slouch: 0.02 },
  each(m, dt, C, s, wind, blow) {
    burn(m, dt, C, s, wind);
    hung(m, dt, C);
    sheds(m, C, s, blow);
  },
  // What the shared brain (src/entities/pirateAI.js) shows as one of these comes apart.
  souls: [MAGMA.fire, MAGMA.fireHi, MAGMA.fireDeep], glow: MAGMA.fire, bits: [MAGMA.crust, MAGMA.crustHi, MAGMA.fire], dust: MAGMA.ash, falls: [0.62, 1.15], gone: 2.6,
  apart,
};
/** How far it has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === THRALL_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

/* ------------------------------------------------------------ the fire in it ------------------------------------------------------------ */

/** A heart's double knock, `t` in beats: 0 to 1. */
const knock = (t) => { const k = t - floor(t); return max(sin(clamp(k / 0.16, 0, 1) * PI), 0.6 * sin(clamp((k - 0.2) / 0.16, 0, 1) * PI)); };
const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.1 * hot), k * (1 + 0.35 * hot));

/** It burns low while there is nothing to burn for, up as it hunts, and white as it strikes; and it beats. */
function burn(m, dt, C, s, wind) {
  const { parts: p, fire, ember } = m.model;
  const T = clock(m);
  const up = m.man?.up || 0;
  const cools = habitOf(m, 1);
  const cold = cools * ramp(...COLD, C.into) * (1 - ramp(...CATCH, C.into));
  const flares = cools * ramp(...CATCH, C.into) * (1 - ramp(0.74, 0.95, C.into));
  const blow = s == null ? 0 : s < 0 ? ramp(-wind, -0.05, s) : 1 - ramp(0.05, 0.5, s);
  const hurt = clamp(C.hk, 0, 1);
  const beat = lerp(knock(T * 0.55), knock(T * 1.15), up) * (1 - cold);
  const to = lerp(0.62, 0.95, up) + 0.1 * C.breath + 0.12 * beat + 0.7 * blow + 0.8 * flares + 0.7 * hurt - 0.5 * cold;
  const B = (m.burns ||= { k: to });
  B.k += (to - B.k) * soon(dt, 14);
  lights(fire, B.k, max(blow, flares));
  lights(ember, max(0.24, 0.3 + B.k * 0.72), max(blow, flares));
  const big = 0.86 + 0.16 * beat + 0.26 * blow + 0.3 * flares - 0.4 * cold;
  p.heart.scale.set(big, big, big);
  // The tongues between the columns lean away from where it is going, and never stand still.
  const lick = (0.35 + 0.75 * B.k) * (1 + 0.12 * sin(T * 13) * sin(T * 5.3 + 1) + 0.08 * sin(T * 21));
  p.flames.scale.set(0.8 + 0.2 * lick, max(0.05, lick), 0.8 + 0.2 * lick);
  const v = min(4, Math.hypot(m.avx || 0, m.avz || 0));
  swing(m, 'flames', p.flames, dt, { x: -0.1 * v - (p.hip.rotation.x + p.body.rotation.x) * 0.7 + 0.05 * sin(T * 3.1), z: 0.07 * sin(T * 4.3), stiff: 60, damp: 6 });
}

/** The two bits of chain. */
function hung(m, dt, C) {
  const p = m.model.parts;
  const [fb, lr] = drift(m, C, clock(m));
  const tug = habitOf(m, 2) * tugs(C.into);
  p.collar.rotation.set(0.3 - 0.1 * tug, 0.1 * tug, 0.08 * tug);
  swing(m, 'chain', p.chain, dt, { x: clamp(-p.hip.rotation.x - p.body.rotation.x - 0.3 + fb + 0.5 * tug, -1.1, 0.6), z: clamp(-p.hip.rotation.z - p.body.rotation.z + lr - 0.4 * tug, -0.6, 0.6), stiff: 44, damp: 2.8 });
  const arm = p.hip.rotation.x + p.body.rotation.x + p.armL.rotation.x + p.elbowL.rotation.x;
  swing(m, 'shackle', p.shackle, dt, { x: -arm + fb * 0.8, z: clamp(-p.armL.rotation.z + lr, -1.4, 0.4), stiff: 40, damp: 2.6 });
}

const _v = new Vector3();
const SPARK = [MAGMA.white, MAGMA.fireHi, MAGMA.fire, MAGMA.fireDeep];
const tipOf = (m, y = 27) => m.model.parts.hand.localToWorld(_v.set(0, y * U, 1.4 * U));

/** Sparks off the glass as it is honed, embers off its back, a drip from its fist, and what a blow does to the floor. */
function sheds(m, C, s, blow) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const spit = (R, at, up, wide, big = 0.07) => g.fx.emit(at.x, at.y, at.z, (R() - 0.5) * wide, up * (0.5 + R()), (R() - 0.5) * wide, SPARK[(R() * 4) | 0], big * (0.7 + R() * 0.6), 0.35 + R() * 0.3, 5);
  const hones = habitOf(m, 0) > 0.9 && C.into > 0.3 && C.into < 0.74;
  for (const { R } of monsterEvents(m, 'hone', 26, hones)) spit(R, p.handL.localToWorld(_v.set(0, -4 * U, 2 * U)), 1.2, 1.8, 0.05);
  for (const { R } of monsterEvents(m, 'cinders', 5, (m.burns?.k || 0) > 0.75)) {
    p.flames.localToWorld(_v.set((R() - 0.5) * 9 * U, 4 * U, 0));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.5, 0.9 + R(), (R() - 0.5) * 0.5, SPARK[1 + ((R() * 3) | 0)], 0.05 + R() * 0.04, 1 + R() * 0.6, -0.5);
  }
  for (const { R } of monsterEvents(m, 'drip', 0.7)) {
    p.handL.localToWorld(_v.set((R() - 0.5) * 2 * U, -6.4 * U, (R() - 0.5) * 3 * U));
    g.fx.emit(_v.x, _v.y, _v.z, 0, -0.2, 0, SPARK[1 + ((R() * 2) | 0)], 0.1, 0.8, 9);
  }
  // Once for each mouthful.
  const n = habitOf(m, 3) > 0.8 ? HAWK.findIndex((k) => C.into > k && C.into < k + 0.05) : -1;
  if (n >= 0 && m.hawked !== n) {
    const R = monsterDice(m, `hawk${n}`);
    p.jaw.localToWorld(_v.set(0, 0, 6 * U));
    for (let i = 0; i < 9; i++) g.fx.emit(_v.x, _v.y, _v.z, sin(m.yaw) * (1 + R()) + (R() - 0.5), 0.6 + R(), Math.cos(m.yaw) * (1 + R()) + (R() - 0.5), SPARK[(R() * 3) | 0], 0.07 + R() * 0.06, 0.7, 9);
  }
  m.hawked = n;
  if (s == null || s < 0.02 || s > 0.3 || m.struck === m.stateN) return;
  m.struck = m.stateN;
  if (blow !== 'overhead') return;
  tipOf(m, 18);
  g.fx.dust?.(_v.x, m.y, _v.z, 10, 2.2, MAGMA.ash);
  g.fx.burst?.(_v.x, m.y + 0.2, _v.z, [MAGMA.crust, MAGMA.fire, MAGMA.fireHi], 16, 3.6, 0.1, 0.6);
}

/* ------------------------------------------------------------ the end of it ------------------------------------------------------------ */

const LAST = { bx: 0.06, hx: -0.5, armL: [-1.29, 0.73, -0.17], le: -0.91 };
/** By now it is stone from head to foot. */
const SET = 0.5;

/** The fire goes out of it from the hands in. It gets one arm up toward the light, is stone before it gets further, stands so for a moment, and comes to pieces. */
function apart(m, dt, u, side, onHit) {
  const { parts: p, mat, fire, ember } = m.model;
  const D = (m.comes ||= (() => {
    const R = monsterDice(m, 'apart');
    const r = () => R() - 0.5;
    const piece = (o, at, v, spin, lie, more) => ({ o, at, v, spin, lie, ...more });
    return {
      list: [
        piece(p.elbowL, 0.78, [-0.3 + r() * 0.3, 0, 0.6], [1.6, 0, 1.4], 'long', { big: true, bounce: 0.16 }),
        piece(p.hand, 0.86, [0.5, 0.2, 0.1], [0, 0.6, -1], 'side', { big: true, bounce: 0.3 }), piece(p.elbowR, 0.88, [0.3, 0.1, r() * 0.4], [0.6, 0, -1.6], 'long', { big: true, bounce: 0.16 }),
        piece(p.head, 0.96, [side * 0.5, 0.9, 1.1], [3.4, 0.4, side * -1.6], 'roll', { big: true, bounce: 0.3, r: 0.3 }),
        piece(p.armL, 0.98, [-0.7, 0.2, 0.2], [0.8, 0, 1.8], 'long', { big: true, bounce: 0.14 }), piece(p.armR, 1.04, [0.7, 0.2, -0.2], [0.8, 0, -1.8], 'long', { big: true, bounce: 0.14 }),
        piece(p.kneeL, 1.06, [-0.5, 0.1, 0.4], [1.2, 0, 1], 'long', { big: true, bounce: 0.14 }), piece(p.kneeR, 1.12, [0.5, 0.1, 0.1], [1.4, 0, -1], 'long', { big: true, bounce: 0.14 }),
        piece(p.legL, 1.12, [-0.5, 0.1, 0.1], [-1, 0, 1], 'long', { big: true, bounce: 0.12 }), piece(p.legR, 1.16, [0.5, 0.1, 0], [-1, 0, -1], 'long', { big: true, bounce: 0.12 }),
        piece(p.body, 1.08, [r() * 0.2, 0, 0.3], [1.1, 0, side * -0.3], 'flat', { big: true, bounce: 0.08 }), piece(p.hip, 1.12, [0, 0, -0.2], [-0.8, 0, 0], 'top', { big: true, bounce: 0.08 }),
      ],
      k: m.burns?.k ?? 0.8,
    };
  })());
  // The pose goes stiff as it is taken up.
  if (u < SET) {
    const f = soon(dt, 9 * (1 - smooth(u / SET)));
    const go = (o, x, y, z) => { o.rotation.x += (x - o.rotation.x) * f; o.rotation.y += (y - o.rotation.y) * f; o.rotation.z += (z - o.rotation.z) * f; };
    go(p.body, LAST.bx, p.body.rotation.y * 0.5, 0);
    go(p.head, LAST.hx, 0, 0);
    go(p.armL, ...LAST.armL);
    go(p.elbowL, LAST.le, 0, 0);
    p.jaw.rotation.x += (0.45 - p.jaw.rotation.x) * f;
  }
  const out = 1 - ramp(0, 0.42, u);
  lights(fire, max(0.05, D.k * out));
  // Its eyes and its heart go last of all, and flare as it breaks.
  const last = max(1 - ramp(0.3, 0.7, u), 1.5 * ramp(1, 1.08, u) * (1 - ramp(1.12, 1.9, u)));
  lights(ember, max(0.07, last * (0.9 + 0.2 * sin(u * 31))));
  p.heart.scale.setScalar(max(0.35, 0.86 * last));
  p.flames.scale.setScalar(max(0.001, 1 - ramp(0.05, 0.45, u)));
  const grey = ramp(0.05, SET, u);
  mat.color.setRGB(lerp(1, 0.86, grey), lerp(1, 0.88, grey), lerp(1, 0.94, grey));
  for (const k of ['chain', 'shackle']) p[k].rotation.x *= 1 - soon(dt, 2);
  return fallApart(m, u, D.list, onHit);
}

const LOOK = {
  unit: U, bones: THRALL_BONES, burns: true, fists: true, kind: THRALL_KIND, held: 'blade', jaw: THRALL_AT.jaw, skirts: 'skirts', skirtTop: -1,
  weapon: { grip: 0, out: 0.6 }, hem: { stiff: 80, damp: 7, wide: 0.19 }, gait: { stride: 0.95, lift: 0.13, swing: 0.8, wide: 0.06 },
  extra(p, hang) {
    p.heart = hang(p.body, THRALL_AT.heart, 'heart');
    p.flames = hang(p.body, THRALL_AT.flames, 'flames');
    p.collar = hang(p.body, THRALL_AT.collar, 'collar');
    p.collar.rotation.x = 0.3;
    p.chain = hang(p.collar, THRALL_AT.chain, 'chain');
    p.shackle = hang(p.elbowL, THRALL_AT.shackle, 'shackle');
  },
};
export function buildCinderThrall() {
  const model = buildMan(cinderThrallForm(), LOOK);
  model.fire.toneMapped = false;
  // The heart, the eyes and what licks up behind him burn on when the rest of him has gone dark.
  model.ember = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  for (const k of ['heart', 'flames', 'head']) model.parts[k].traverse((o) => { if (o.material === model.fire) o.material = model.ember; });
  model.edge = THRALL_AT.edge.map((v) => v * U);
  return model;
}
