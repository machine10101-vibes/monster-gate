import { Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { HELL } from '../data/pitTyrant.js';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { clock } from './elfRig.js';
import { placeOf, reachTo } from './fighterMoves.js';
import { buildMan, stance } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { CLEAVER, PIT_U, RAVAGER_AT, RAVAGER_BONES, TONGUE, lipLine, ravagerForm } from './ravagerForm.js';

/**
 * How the Hellmaw Ravager goes about it (its body is src/entities/ravagerForm.js). There are two of them in there: the head looks where it is
 * going and swings the cleaver, and the mouth in its belly wants to eat, and gapes at whatever comes near. It hews across, it comes down
 * with the cleaver and one fist together, or it goes at you belly first with its arms wide and the great mouth open. Left alone it feeds the thing,
 * whets the cleaver with its own arm, and has words with it.
 */
const { sin, cos, max, min, hypot, atan2, PI } = Math;
const U = PIT_U;

const CALM = stance({ lean: 0.24, twist: 0.1, turn: 0.04, crouch: 0.05, rx: 0.14, ry: 0, rz: 0.36, re: -1.2, rb: -0.62, ra: 0.5, rr: 0, lx: 0.02, ly: 0.1, lz: 0.4, le: -0.5, x0: -0.12, z0: 0.08, x1: 0.12, z1: -0.08, hx: 0.02, jaw: 0.08 });
const UP = stance({ lean: 0.42, twist: 0.26, turn: 0.12, crouch: 0.13, rx: 0.34, ry: 0, rz: 0.56, re: -1.5, rb: -0.55, ra: 0.5, rr: 0, lx: -0.5, ly: 0, lz: 0.8, le: -0.9, x0: -0.16, z0: 0.2, x1: 0.16, z1: -0.2, hx: -0.08, jaw: 0.2 }, CALM);

/* What it gets up to, by how far into it it is, 0 to 1. */
/** One of the helmets off its belt: when it has it, when it lets it fall into the mouth, and the bites after. */
const FEED = { has: 0.33, drops: 0.53, bites: [0.56, 0.61, 0.66, 0.71] };
const feeds = {
  takes: (u) => ramp(0.2, 0.3, u) * (1 - ramp(0.33, 0.4, u)), looks: (u) => ramp(0.34, 0.41, u) * (1 - ramp(0.46, 0.51, u)), gives: (u) => ramp(0.46, 0.52, u) * (1 - ramp(0.56, 0.66, u)),
  gapes: (u) => ramp(0.38, 0.5, u) * (1 - ramp(0.545, 0.56, u)), chews: (u) => FEED.bites.reduce((k, at) => max(k, ramp(at - 0.03, at - 0.012, u) * (1 - ramp(at - 0.008, at, u))), 0),
};
/** The iron on its arm down along the edge, three times. */
const STROKES = [[0.34, 0.43], [0.47, 0.56], [0.6, 0.69]];
const whets = (u) => { for (const [a, b] of STROKES) { if (u >= a && u < b) return { on: 1, k: (u - a) / (b - a) }; if (u < a) return { on: 0, k: 1 - ramp(a - 0.045, a, u) }; } return { on: 0, k: 1 }; };
/** What the mouth has to say, and the slap it gets for it. */
const SLAP = 0.57;
const yaps = (u) => (u < SLAP ? ramp(0.3, 0.34, u) * (0.5 + 0.5 * sin(u * 150)) * (0.6 + 0.4 * sin(u * 41)) : 0.5 * ramp(0.68, 0.7, u) * (1 - ramp(0.71, 0.73, u)));
const slaps = (u) => ramp(SLAP - 0.12, SLAP - 0.05, u) * (1 - ramp(SLAP + 0.07, SLAP + 0.15, u));
/** The tongue, over the lip and along the edge of the cleaver, from one end to the other and back. */
const licks = (u) => ramp(0.3, 0.4, u) * (1 - ramp(0.64, 0.72, u));

const TAKES = { lean: 0.2, twist: -0.16, lx: 0.4, ly: -0.3, lz: 0.42, le: -1, hx: 0.24, hy: -0.5 };
const LOOKS = { lean: 0.12, twist: 0, lx: -1.5, ly: 0.3, lz: 0.24, le: -1.3, hx: 0.16, hy: -0.12, hz: 0.2 };
const GIVES = { lean: -0.02, twist: 0.04, lx: -0.9, ly: 0.5, lz: 0.1, le: -1.1, hx: 0.42, hy: 0 };
/** Several poses at once, each `k` of the way from how it stands. */
const blend = (...list) => {
  const out = {};
  for (const [, T] of list) for (const q in T) out[q] = CALM[q] + list.reduce((n, [k, P]) => n + k * ((P[q] ?? CALM[q]) - CALM[q]), 0);
  return out;
};

/** The cleaver under the lip of the mouth, level, the edge up. */
const UNDER = { lean: 0.06, crouch: 0.04, twist: 0, rx: -0.62, ry: -0.6, rz: 0.18, re: -0.12, rb: 0.35, ra: -0.78, rr: 3.08 };

export const RAVAGER_KIND = {
  calm: CALM, up: UP, plain: ['side', 'overhead', 'lunge'],
  run: { lean: 0.6, twist: 0.2, crouch: 0.1, hx: -0.12, lz: 0.6, jaw: 0.3 },
  habits: [
    ({ into: u }) => blend([feeds.takes(u), TAKES], [feeds.looks(u) * (1 - feeds.takes(u)), LOOKS], [feeds.gives(u) * (1 - feeds.looks(u)), GIVES]),
    ({ into: u }) => { const w = whets(u); return { ...UNDER, lean: 0.12, twist: 0.08 - 0.12 * w.k, lx: -1, ly: 0.4, lz: 0.3, le: -0.8, hx: 0.24, hy: 0.1 - 0.4 * w.k, jaw: 0.05 }; },
    ({ into: u }) => { const s = slaps(u); return { lean: 0.1 + 0.1 * s, hx: 0.5 - 0.5 * ramp(0.62, 0.66, u) * (1 - ramp(0.685, 0.7, u)), hy: 0.1 * sin(u * 40) * (u < SLAP ? 1 : 0), jaw: 0.26 * (u < SLAP ? 0.5 + 0.5 * sin(u * 97 + 2) : 0), lx: lerp(0.1, -0.9, s), lz: lerp(0.5, 0.9, s), le: lerp(-0.9, -1.2, s) }; },
    ({ into: u }) => ({ ...UNDER, hx: -0.34, hy: 0.4 * sin(u * 9), hz: 0.12, jaw: 0.05 }),
  ],
  blows: {
    // Hauled back as far as it goes, and through everything before it.
    side: [
      stance({ lean: 0.22, twist: 0.86, turn: 0.42, crouch: 0.04, fwd: -0.06, rx: 0.78, ry: -0.38, rz: 1.59, re: -1.58, rb: -0.51, ra: 1.50, rr: 1.51, lx: -1.39, ly: 0.31, lz: 0.53, le: -0.83, z0: 0.3, z1: -0.26, hy: -0.4, jaw: 0.3 }, UP),
      stance({ lean: 0.52, twist: -0.63, turn: -0.36, crouch: 0.04, fwd: 0.1, rx: -1.04, ry: 0.22, rz: -0.51, re: -0.21, rb: 0.27, ra: -0.98, rr: 1.09, lx: 0.52, ly: -0.44, lz: 1.16, le: -0.4, z0: -0.2, z1: 0.34, hy: 0.3, jaw: 0.5 }, UP), { swing: 0.2, late: 0.04, past: 0.16, hold: 0.28, back: 0.62 },
    ],
    // Down with all of its weight, and the claws of the other hand go into the floor beside it.
    overhead: [
      stance({ lean: -0.36, tip: 0.22, twist: 0.44, turn: 0.1, crouch: 0.06, rx: -1.52, ry: -1.37, rz: 1.49, re: -0.09, rb: -0.96, ra: 0.42, rr: 0.83, z0: 0.2, z1: -0.24, hx: -0.2, jaw: 0.4, lx: -0.77, ly: 0.38, lz: 1.09, le: -0.78 }, UP),
      stance({ lean: 0.70, tip: 0.24, twist: 0.05, turn: -0.06, crouch: 0.17, fwd: 0.05, rx: -0.48, ry: -0.36, rz: -0.05, re: -1.24, rb: 1.26, ra: 0.02, rr: -0.05, z0: 0.36, z1: -0.28, hx: -0.2, jaw: 0.5, lx: -0.15, ly: 0.17, lz: 1.05, le: -1.31 }, UP), { swing: 0.17, past: 0.04, hold: 0.38, back: 0.62 },
    ],
    // Its arms go wide, and it falls on you mouth first.
    lunge: [
      stance({ lean: -0.02, tip: -0.12, twist: 0.1, crouch: 0.2, fwd: -0.16, rx: 0.5, ry: 0, rz: 1.3, re: -1, rb: -0.5, ra: 0.3, rr: 0, lx: 0.4, ly: 0, lz: 1.4, le: -1, z0: 0.36, z1: -0.3, hx: -0.3, jaw: 0.4 }, UP),
      stance({ lean: 0.1, tip: -0.16, twist: -0.06, crouch: 0.1, fwd: 0.24, rx: 0.1, ry: 0, rz: 1.15, re: -0.9, rb: -0.35, ra: 0.75, rr: 0.5, lx: -1.0, ly: 0.1, lz: 0.75, le: -1.1, z0: 0.5, z1: -0.4, hx: -0.4, jaw: 0.5 }, UP), { swing: 0.2, past: 0.06, hold: 0.3, back: 0.6 },
    ],
  },
  // Struck, it is the belly that howls.
  stagger: stance({ lean: -0.1, twist: -0.4, turn: -0.16, crouch: 0.12, rx: 0.7, ry: 0, rz: 0.9, re: -1.2, rb: -0.5, ra: 0.4, lx: -0.9, ly: 0.5, lz: 0.2, le: -1.1, z0: 0.22, z1: -0.32, hx: 0.2, hy: 0.3, jaw: 0.4 }, CALM),
  beat: { breaths: 1.3, every: 5.6, slouch: 0.08 },
  fall: {
    way: -1, flat: 0.74, knees: 0.5, down: 1.05, gone: 2.5, settle: sprawls,
    // Its arms are flung wide of it, and hang to the floor from shoulders that lie well above it.
    pose: (over, side) => {
      const [low, high] = [[-0.3, 1.3, -0.05], [1.5, 0.45, 0]];
      const [r, l] = side > 0 ? [low, high] : [high, low];
      // Its head goes back over the hump: face up, its horns would stand in the air.
      return { hx: lerp(0, -0.8, over), hy: 0.3 * side * over, armR: [lerp(-0.9, r[0], over), 0, lerp(0.7, r[1], over)], armL: [lerp(-1.2, l[0], over), 0, -lerp(0.7, l[1], over)], er: lerp(-0.6, r[2], over), el: lerp(-0.6, l[2], over) };
    },
    drop: { from: 0.12, to: [1.3, 0.2], turn: 0.5, over: PI / 2, long: 0.5 },
  },
  each(m, dt, C, s, wind, blow) {
    hungers(m, dt, C, s, wind, blow);
    minds(m, dt, C);
    hangs(m, dt, C, s);
    burns(m, dt, C, s, wind);
    // The cleaver goes into the floor by its edge, and out again as it straightens up.
    m.model.fighter.weapon.sunk = blow === 'overhead' && s != null ? 0.07 * ramp(-0.06, 0, s) * (1 - ramp(0.5, 0.8, s)) : 0;
    sheds(m, C, s, blow);
  },
  fallen,
};
/** How far it has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === RAVAGER_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

/* ------------------------------------------------------------ the mouth ------------------------------------------------------------ */

/** As far as the jaw of it goes, in radians. */
const GAPE = 0.8;
/** When it snaps shut on whoever was before it, by the blow it is in: seconds from the landing. */
const SNAPS = { side: 0.1, lunge: 0, overhead: 0.42 };

/** How far it would have its great mouth open, 0 to 1, and how far the tongue out. */
function wants(m, C, s, wind, blow) {
  const T = clock(m);
  const up = m.man?.up || 0;
  const u = C.into;
  if (m.state === 'stagger') return [0.85, 0.8];
  if (s != null) {
    const at = SNAPS[blow] ?? 0;
    const opens = ramp(-wind * 0.9, -wind * 0.2, s);
    const shut = ramp(at - 0.07, at, s) * (1 - ramp(at + 0.2, at + 0.5, s));
    const big = blow === 'lunge' ? 1 : blow === 'side' ? 0.6 : s < 0 ? 0.12 : 0.9;
    return [opens * big * (1 - shut) + 0.14 * ramp(at + 0.2, at + 0.5, s), opens * (blow === 'lunge' ? 0.7 : 0.3) * (1 - shut)];
  }
  // Hungry, it works away as it goes, and slaps with every step.
  const works = 0.5 + 0.5 * sin(T * 2.3) * sin(T * 1.1 + 1);
  let k = lerp(0.1 + 0.06 * C.breath, 0.24 + 0.16 * works, up) + C.pace * lerp(0.05, 0.22, C.run) * (0.4 + 0.6 * max(0, sin(C.a * 2)));
  let out = up * (0.3 + 0.3 * works) + 0.3 * C.run * C.pace;
  const [feed, , talk, lick] = [0, 1, 2, 3].map((n) => habitOf(m, n));
  k = lerp(k, 0.72 * feeds.gapes(u) + 0.3 * feeds.chews(u), feed);
  out *= 1 - feed;
  k = lerp(k, 0.5 * yaps(u), talk);
  out = lerp(out, 0.25 * ramp(0.3, 0.34, u) * (1 - ramp(SLAP - 0.02, SLAP, u)), talk);
  k = lerp(k, 0.42 * licks(u), lick);
  out = lerp(out, 1.1 * licks(u), lick);
  return [clamp(k + 0.5 * clamp(C.hk, 0, 1), 0, 1), out];
}

function hungers(m, dt, C, s, wind, blow) {
  const [k, out] = wants(m, C, s, wind, blow);
  const G = (m.gob ||= { x: 0, v: 0, was: 0, out: 0, snap: 0 });
  const quick = k < G.x;
  spring(G, k, quick ? 700 : 190, quick ? 40 : 22, dt);
  // Its teeth meet: how hard, for what flies off them.
  G.snap = G.x < 0.06 && G.was > 0.06 && G.v < -2 ? -G.v : 0;
  if (G.x < 0) { G.x = 0; G.v *= -0.25; }
  G.was = G.x;
  G.out += (out * min(1, 0.4 + G.x * 4) - G.out) * soon(dt, 9);
  gobbles(m, G.x, G.out, C, dt);
}

/** The jaw let down by `k`, and the tongue `out`: 0 it lies curled behind the teeth, 1 it hangs over them. */
function gobbles(m, k, out, C, dt) {
  const p = m.model.parts;
  const T = clock(m);
  p.gob.rotation.x = GAPE * k;
  const big = 0.5 + 0.5 * min(1, out * 1.6);
  const lolls = smooth(min(1, out));
  const lick = habitOf(m, 3) * licks(C.into);
  const W = (m.wags ||= { x: 0, v: 0 });
  const wag = spring(W, -(m.yawRate || 0) * 0.2 + 0.25 * sin(T * 3.1) * min(1, out) + 0.3 * sin(C.a) * C.pace, 60, 6, dt);
  const flap = 0.2 * sin(C.a * 2 + 1) * C.pace + 0.1 * sin(T * 4.3);
  const goes = wag + 1.5 * lick * sin((C.into - 0.3) * 26);
  p.tongue.forEach((o, i) => {
    // Out over the lip and down; or laid across the edge of the cleaver.
    const [hangs, lies] = [[0.02, 0.02, 0.62, 0.62, 0.3][i], [-0.06, 0.04, 0.06, 0.5, 0.7][i]];
    o.rotation.set((lerp(hangs, lies, lick) + (i > 1 ? flap * (1 - lick) : 0)) * lolls + 0.1 * (1 - lolls) * (i % 2 ? 1 : -1), goes * (0.12 + 0.1 * i), 0);
  });
  p.tongue[0].scale.set(lerp(0.8, 1, big), lerp(0.8, 1, big), big * (1 + 0.25 * lick));
  // Low as the belly comes, the tongue lies along the floor, not in it.
  const last = p.tongue.length - 1;
  const floor = 0.08 + (m.model.walk.drop || 0) / m.baseScale;
  for (let i = 0; i < 14 && lolls > 0.1; i++) {
    if (placeOf(p.tongue[last], m.model.root, _m) && _e.set(0, -0.6 * U, TONGUE.lengths[last] * U).applyMatrix4(_m).y > floor) break;
    p.tongue[2].rotation.x -= 0.09;
  }
}

/* ------------------------------------------------------------ its hands ------------------------------------------------------------ */

const _a = new Vector3();
const _e = new Vector3();
const _q = new Quaternion();
const _m = new Matrix4();
const at = (x, y, z) => _a.set(x * U, y * U, z * U);
/** From its wrist to the middle of its palm. */
const PALM = 4 * U;

/** The ends of those claws, from the wrist. */
const CLAWS = [[2.9, -9.2, 3.4], [2.9, -9.2, -3.4], [2.2, -9.4, 0], [3.8, -5.6, 5.2]].map((v) => new Vector3(...v).multiplyScalar(U));

/** What its left hand does by itself: the helmet, the iron, and the slap. */
function minds(m, dt, C) {
  const { model } = m;
  const p = model.parts;
  const u = C.into;
  const feed = habitOf(m, 0);
  if (feed > 0) {
    reachTo(model, at(-13.4, -4.6, -1.6), smooth(feeds.takes(u)) * feed, 0.4, PALM);
    reachTo(model, at(-0.4, lipLine(0) + 3.4, 15.4), smooth(feeds.gives(u)) * feed, 0.9, PALM);
  }
  const has = feed > 0.5 && u > FEED.has - 0.03 && u < FEED.bites[0];
  p.snack.visible = has;
  if (has) {
    // Let go of, it drops into the mouth.
    const f = ramp(FEED.drops, FEED.bites[0], u);
    p.snack.scale.setScalar(ramp(FEED.has - 0.03, FEED.has, u) * (1 - 0.3 * f));
    if (f > 0) {
      placeOf(p.handL, p.body, _m);
      const [x, y, z] = [0, 2 * U, 5 * U];
      _e.set(...RAVAGER_AT.snack).multiplyScalar(U).applyMatrix4(_m).lerp(_a.set(x, y, z), f * f);
      p.snack.position.copy(_e.applyMatrix4(_m.invert()));
    } else p.snack.position.set(...RAVAGER_AT.snack).multiplyScalar(U);
  }
  const slap = habitOf(m, 2) * slaps(u);
  if (slap > 0) reachTo(model, at(-2, lipLine(0) - 1, 15 + 9 * (1 - ramp(SLAP - 0.03, SLAP, u))), smooth(slap), 0.8, PALM);
  const whet = habitOf(m, 1);
  if (whet > 0) {
    // Its forearm is laid across the edge, and drawn along it from the heel to the end.
    placeOf(p.hand, p.body, _m);
    const { k, on } = whets(u);
    _a.set(0, lerp(CLEAVER.edge[0] + 2, CLEAVER.edge[1] - 4, k) * U, CLEAVER.edge[2] * U).applyMatrix4(_m).add(_e.set(1 * U, (1 + 3 * (1 - on)) * U, 7 * U));
    reachTo(model, _a, smooth(whet) * ramp(0.2, 0.32, u) * (1 - ramp(0.7, 0.78, u)), 1.1);
  }
  // Its arms are as long as its legs: it bends the free one before its claws come to the floor.
  const floor = 0.02 + (model.walk.drop || 0) / m.baseScale;
  for (let i = 0; i < 16; i++) {
    if (min(...CLAWS.map((q) => _e.copy(q).applyMatrix4(placeOf(p.handL, model.root, _m)).y)) > floor) break;
    p.elbowL.rotation.x -= 0.05;
  }
}

/* ------------------------------------------------------------ what hangs from it ------------------------------------------------------------ */

/** The knocker's ring hangs straight down however the cleaver is held, and its quills lie flat or stand up. */
function hangs(m, dt, C, s) {
  const p = m.model.parts;
  placeOf(p.hand, m.model.root, _m);
  _q.setFromRotationMatrix(_m.extractRotation(_m)).invert();
  _e.set(0, -1, 0).applyQuaternion(_q);
  const R = (m.rings ||= { x: 0, v: 0, to: 0 });
  if (hypot(_e.y, _e.z) > 0.25) {
    const to = atan2(-_e.z, -_e.y);
    R.to += atan2(sin(to - R.to), cos(to - R.to));
  }
  spring(R, R.to, 90, 5, dt);
  p.ring.rotation.x = R.x;
  const up = m.man?.up || 0;
  const Q = (m.hackles ||= { x: 0, v: 0 });
  const raised = -0.12 + 0.3 * up + 0.34 * (s == null ? 0 : 1) + 0.4 * clamp(C.hk, 0, 1) + 0.3 * habitOf(m, 2) * ramp(SLAP, SLAP + 0.03, C.into);
  spring(Q, raised, 90, 8, dt);
  p.quills.rotation.x = Q.x + 0.02 * sin(clock(m) * 2.1);
}

/* ------------------------------------------------------------ the fire in it ------------------------------------------------------------ */

const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.16 * hot), k * (1 + 0.3 * hot));

/** It is lit from the pit of its stomach: low when the mouth is shut, and up as it opens. */
function burns(m, dt, C, s, wind) {
  const { fire, eyes } = m.model;
  const T = clock(m);
  const up = m.man?.up || 0;
  const coil = s == null || s > 0 ? 0 : ramp(-wind, -0.05, s);
  const B = (m.burns ||= { k: 0.6 });
  B.k += (0.62 + 0.14 * C.breath + 0.2 * up + 0.5 * (m.gob?.x || 0) + 0.24 * coil - B.k) * soon(dt, 14);
  lights(fire, B.k * (1 + 0.06 * sin(T * 9) * sin(T * 4.1)), coil);
  lights(eyes, 0.74 + 0.26 * up + 0.5 * coil);
}

const _v = new Vector3();
const SPARK = [HELL.white, HELL.fireHi, HELL.fire, HELL.fireDeep];
const SMOKE = [HELL.smoke, 0x2a1a1c, HELL.ash];
const IRON = [HELL.white, 0xffd0a0, HELL.fireHi];

/** Steam and spit out of its mouth, sparks off the iron, and what the cleaver does to the floor. */
function sheds(m, C, s, blow) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const u = C.into;
  const open = m.gob?.x || 0;
  const [x, z] = [sin(m.vyaw), cos(m.vyaw)];
  const lip = (a, dy) => p.gob.localToWorld(_v.set(sin(a) * 9 * U, (lipLine(sin(a) * 9) - RAVAGER_AT.gob[1] + dy) * U, (1.2 + cos(a) * 9.4 - RAVAGER_AT.gob[2]) * U));
  for (const { R } of monsterEvents(m, 'breath', 5 + 26 * open, true)) {
    lip((R() - 0.5) * 1.6, 0.6);
    const v = 0.3 + 1.8 * open;
    g.fx.emit(_v.x, _v.y, _v.z, x * v + (R() - 0.5) * 0.4, 0.5 + R() * 0.6, z * v + (R() - 0.5) * 0.4, R() < 0.24 + 0.5 * open ? SPARK[1 + ((R() * 3) | 0)] : SMOKE[(R() * 3) | 0], 0.08 + R() * 0.1, 0.8, 0.3);
  }
  // It dribbles, and it burns where it falls.
  for (const { R } of monsterEvents(m, 'spit', 2.4 + 5 * open, true)) { lip((R() - 0.5) * 1.9, -1); g.fx.emit(_v.x, _v.y, _v.z, 0, -0.1, 0, SPARK[2 + ((R() * 2) | 0)], 0.07 + R() * 0.04, 0.7, 7); }
  if ((m.gob?.snap || 0) > 3) { lip(0, 0.4); g.fx.burst?.(_v.x, _v.y, _v.z, SPARK, 10, 2.4, 0.07, 0.4); }
  if (habitOf(m, 0) > 0.6) for (const { R } of monsterEvents(m, 'crumbs', 26, feeds.chews(u) > 0.2)) { lip((R() - 0.5) * 1.6, 0.5); g.fx.emit(_v.x, _v.y, _v.z, x * 1.4 + (R() - 0.5) * 2, 1 + R() * 1.6, z * 1.4 + (R() - 0.5) * 2, [0x6d7380, 0xb08d52, 0x343640][(R() * 3) | 0], 0.07 + R() * 0.07, 0.8, 7); }
  const rubs = habitOf(m, 1) > 0.6 ? whets(u) : null;
  for (const { R } of monsterEvents(m, 'whets', 60, !!rubs?.on)) {
    p.hand.localToWorld(_v.set(0, lerp(CLEAVER.edge[0] + 2, CLEAVER.edge[1] - 4, rubs.k) * U, CLEAVER.edge[2] * U));
    g.fx.emit(_v.x, _v.y, _v.z, x + (R() - 0.5) * 2, 0.6 + R() * 1.4, z + (R() - 0.5) * 2, IRON[(R() * 3) | 0], 0.05 + R() * 0.04, 0.4, 5);
  }
  if (s == null) { m.struck = null; return; }
  for (const { R } of monsterEvents(m, 'trail', 44, blow !== 'lunge' && s > -0.15 && s < 0.1)) {
    p.hand.localToWorld(_v.set(0, lerp(CLEAVER.edge[0], CLEAVER.edge[1], R()) * U, CLEAVER.edge[2] * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.6, 0.3 + R() * 0.6, (R() - 0.5) * 0.6, SPARK[1 + ((R() * 3) | 0)], 0.07 + R() * 0.06, 0.4, 1);
  }
  if (s < 0 || s > 0.3 || m.struck === m.stateN) return;
  m.struck = m.stateN;
  if (blow !== 'overhead') return;
  p.hand.localToWorld(_v.set(0, (CLEAVER.tip - 5) * U, CLEAVER.edge[2] * U));
  g.fx.dust?.(_v.x, m.y, _v.z, 12, 2.6, HELL.ash);
  g.fx.burst?.(_v.x, m.y + 0.2, _v.z, IRON, 18, 4.2, 0.09, 0.5);
}

/* ------------------------------------------------------------ the end of it ------------------------------------------------------------ */

/** On that back its hips lie high: the knee it rolls toward stays up with the foot under it, and the other leg falls out to the side. */
const LEGS = [[0.2, 0.1, 1.15, 0.2], [0.6, 0.36, 0.6, 0.4]];
function sprawls(m, dt, u, over) {
  if (over < 0.2) return;
  const { legs } = m.model.walk;
  const S = (m.sprawl ||= legs.map((L) => [L.hip.rotation.x, L.hip.rotation.z, L.knee.rotation.x, L.foot.rotation.x]));
  const k = ramp(0.2, 1, over);
  legs.forEach((L, i) => {
    const [x, z, knee, foot] = LEGS[L.rest.x * (m.deadSide || 1) > 0 ? 0 : 1].map((v, n) => lerp(S[i][n], n === 1 ? v * Math.sign(L.rest.x) : v, k));
    L.hip.rotation.set(x, 0, z);
    L.knee.rotation.set(knee, 0, 0);
    L.foot.rotation.set(foot, 0, 0);
  });
}
/** It goes over on its back, and the mouth is the last of it to die: it gapes straight up, gives back the fire it had in it, and falls shut on its own tongue. */
const ENDS = { gapes: [0.7, 1.15], gives: [1.2, 1.9], shuts: [1.95, 2.12] };
function fallen(m, dt, u) {
  const { parts: p, fire, eyes, mat } = m.model;
  const g = m.game;
  const [open, gives, shut] = [ramp(...ENDS.gapes, u), ramp(...ENDS.gives, u), ramp(...ENDS.shuts, u)];
  const D = (m.lastly ||= { R: monsterDice(m, 'lastly'), from: m.gob?.x || 0, quills: p.quills.rotation.x });
  const k = max(0.16 * shut, (D.from + (1 - D.from) * open + 0.06 * sin(u * 34) * open) * (1 - shut));
  p.gob.rotation.x = GAPE * k;
  p.tongue.forEach((o, i) => o.rotation.set((i > 1 ? 0.62 : 0.1) * open + 0.16 * sin(u * 13 - i) * open * (1 - shut), 0.24 * open, 0));
  p.tongue[0].scale.setScalar(lerp(0.6, 1, open));
  // What it lies on: pressed up past its head, fanned out on the floor.
  p.quills.rotation.x = lerp(D.quills, 1.35, ramp(0.35, 1.05, u));
  p.snack.visible = false;
  const blaze = open * (1 - gives);
  lights(fire, max(0.08, lerp(0.8, 1.9, blaze) * (1 - ramp(1.4, 2.2, u))), blaze);
  lights(eyes, max(0.06, 1 - ramp(0.5, 1.1, u)));
  const grey = ramp(1.2, 2.4, u);
  mat.color.setRGB(lerp(1, 0.72, grey), lerp(1, 0.7, grey), lerp(1, 0.74, grey));
  if (!g?.fx?.emit) return;
  for (const { R } of monsterEvents(m, 'gives', 90, u > ENDS.gives[0] - 0.1 && u < ENDS.gives[1])) {
    p.body.localToWorld(_v.set((R() - 0.5) * 11 * U, 3 * U, (6 + R() * 4) * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.4, 2.6 + R() * 3.4 * (1 - gives), (R() - 0.5) * 1.4, R() < 0.7 ? SPARK[(R() * 4) | 0] : SMOKE[(R() * 3) | 0], 0.12 + R() * 0.14, 0.9, 0.2);
  }
}

const LOOK = {
  unit: U, bones: RAVAGER_BONES, burns: true, fists: true, kind: RAVAGER_KIND, held: 'cleaver', jaw: RAVAGER_AT.jaw, skirts: 'skirts', skirtTop: -1,
  weapon: { grip: -0.2, palm: 0.1, out: 0.6, span: [-0.26, -0.1] }, hem: { stiff: 80, damp: 7, wide: 0.22 }, gait: { stride: 0.96, lift: 0.14, swing: 0.8, wide: 0.06 },
  extra(p, hang) {
    p.gob = hang(p.body, RAVAGER_AT.gob, 'gob');
    p.quills = hang(p.body, RAVAGER_AT.quills, 'quills');
    p.tongue = [];
    TONGUE.lengths.forEach((_, i) => p.tongue.push(hang(i ? p.tongue[i - 1] : p.body, i ? [0, 0, TONGUE.lengths[i - 1]] : TONGUE.at, `tongue${i}`)));
    p.ring = hang(p.hand, RAVAGER_AT.ring, 'ring');
    p.snack = hang(p.handL, RAVAGER_AT.snack, 'snack');
    p.snack.visible = false;
  },
};
export function buildRavager() {
  const model = buildMan(ravagerForm(), LOOK);
  model.fire.toneMapped = false;
  // Its eyes go out before the fire in its belly does.
  model.eyes = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  model.parts.head.traverse((o) => { if (o.material === model.fire) o.material = model.eyes; });
  return model;
}
