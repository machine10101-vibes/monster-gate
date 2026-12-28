import { Euler, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { COURT } from '../data/greatMobs.js';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { lights, turned } from './bossFire.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { handTo, layHand } from './handTo.js';
import { buildMan, drift, poseMan, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { CAPE_AT, CORVIN_BONES, CORVIN_U, FACE_EYE, HINGE, NAPE, PLUME_AT, serCorvinForm, STEED, SWORD } from './serCorvinForm.js';
import { mix } from './tornBlock.js';

/**
 * How Ser Corvin, the Headless, goes about it (his body is src/entities/serCorvinForm.js). He sees with what he has in his left hand, so he
 * carries it like a lantern: low as he goes his rounds, up before him for a hunter, and always toward whatever he fights. He salutes
 * first. For a charge a horse gets up under him out of the floor, and is gone again when he has no more use for it; the head he whirls by
 * the hair and throws, and it comes back; it breathes on his sword for him; and he can put the sword into the floor and have the fire stand up
 * all round. Left alone he keeps watch, and talks it over with himself, and tries it on, to see if it will hold this time. In the end it does.
 */
const { sin, cos, max, min, abs, exp, PI } = Math;
const U = CORVIN_U;

const CALM = stance({ lean: 0.04, twist: 0.05, turn: 0.02, crouch: 0.01, rx: -0.13, ry: -0.31, rz: 0.38, re: -0.8, rb: -1.82, lx: -0.5, ly: 0, lz: 0.3, le: -1.1, x0: -0.03, z0: 0.05, x1: 0.03, z1: -0.05, hx: 0.04, ra: 0.04, rr: -0.32 });
const UP = stance({ lean: 0.14, twist: -0.24, turn: -0.12, crouch: 0.07, rx: -0.21, ry: -0.09, rz: 0.39, re: -1.53, rb: -0.77, lx: -1.4, ly: 0, lz: 0.3, le: -1.2, x0: -0.06, z0: -0.16, x1: 0.06, z1: 0.2, hx: 0, hy: 0.1, ra: 0.23, rr: 0.02 }, CALM);

/* What is more than a coil and a stroke. */
/** The flat of it before him, for his own head to breathe on; and as he brings that along it. */
export const KINDLES = stance({ lean: 0.1, twist: 0.38, turn: 0.1, crouch: 0.06, z0: 0.14, z1: -0.14, hx: 0.3, hy: -0.2, rx: -1.16, rz: -0.22, re: -0.1, rb: -0.02, ry: -0.11, ra: -1.4, rr: 1.7 }, UP);
/** Half way across. */
export const CROSSES = stance({ lean: 0.33, tip: 0.1, twist: 0.24, turn: 0, crouch: 0.14, fwd: 0.04, z0: 0.22, z1: -0.1, rx: -1.02, rz: -0.13, re: -0.91, rb: 0.07, ra: -0.07, rr: 1.56, ry: -0.06 }, UP);
/** Before his face, if he had it on. */
export const SALUTES = stance({ lean: 0, twist: 0.16, turn: 0, crouch: 0, z0: 0.02, z1: -0.02, hx: 0, rx: -1.55, rz: -0.51, re: -0.71, rb: -2.44, ry: -1.21, ra: 1.39, rr: 0.72 }, CALM);
/** It goes round over him, and it has gone. */
const WHIRLS = stance({ lean: -0.04, tip: -0.02, twist: -0.24, turn: -0.12, crouch: 0.06, z0: 0.24, z1: -0.24, hx: -0.1, hy: 0.1, rx: 0.39, rz: 0.5, re: -1.41, rb: -1.29, ry: 0.21, ra: 0.37, rr: -0.08 }, UP);
const FLUNG = stance({ lean: 0.42, tip: 0.14, twist: 0.5, turn: 0.26, crouch: 0.16, fwd: 0.06, z0: 0.4, z1: -0.3, hx: -0.1, hy: -0.2, rx: 0.35, rz: 0.51, re: -1.42, rb: -1.88, ry: 0.72, ra: 1.4, rr: 0 }, UP);

/* What he gets up to by himself, by how far into it he is, 0 to 1. */
/** It goes up; it is held there; and down. */
const HONOURS = [0.2, 0.32, 0.56, 0.68];
/** Up; that way; the other way; and that is all there is. */
const WATCHES = [0.2, 0.3, 0.44, 0.52, 0.66, 0.74];
/** Up with it; it is on; he lets go; it stays there; it does not; he has it. */
export const TRIES = [0.22, 0.34, 0.42, 0.58, 0.65, 0.72];
/** He has it before him; it says; he shrugs; it says; and he puts it down. */
const TALKS = [0.2, 0.28, 0.42, 0.5, 0.64, 0.74];
const inOut = (a, b, c, d, u) => ramp(a, b, u) * (1 - ramp(c, d, u));

export const CORVIN_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.3, crouch: 0.05, hx: -0.06 },
  habits: [
    ({ into: u }) => ({ ...SALUTES, hx: 0.3 * inOut(0.3, 0.36, 0.5, 0.56, u) }),
    ({ into: u }) => ({ lean: -0.02, twist: 0.1, hx: 0.02, hy: 0.95 * inOut(WATCHES[1], WATCHES[2] - 0.04, WATCHES[3], WATCHES[4] - 0.06, u) - 0.95 * inOut(WATCHES[3], WATCHES[4] - 0.06, WATCHES[4], WATCHES[5], u) }),
    ({ into: u }) => ({ lean: 0, twist: 0.04, hx: 0.02, crouch: 0.03 * inOut(TRIES[3] + 0.03, TRIES[4], TRIES[5], TRIES[5] + 0.06, u), hy: 0.4 * inOut(TRIES[2] + 0.03, TRIES[2] + 0.07, TRIES[2] + 0.1, TRIES[3], u) }),
    ({ into: u }) => ({ lean: 0.02, twist: -0.16, hx: 0.02, crouch: 0.02, tip: -0.03 * inOut(TALKS[2], TALKS[2] + 0.03, TALKS[3] - 0.03, TALKS[3], u), rz: CALM.rz + 0.16 * inOut(TALKS[2], TALKS[2] + 0.03, TALKS[3] - 0.03, TALKS[3], u) }),
  ],
  blows: {
    // Up in the saddle with it, and then behind the point of it.
    riderthrust: [
      stance({ lean: -0.04, twist: 0.16, turn: 0.06, crouch: 0, z0: 0.02, z1: -0.02, hx: 0, rx: -1.88, rz: -0.03, re: -1.28, rb: -1.37, ry: 0.41, ra: -0.34, rr: 0.19 }, UP),
      stance({ lean: 0.5, tip: 0.1, twist: -0.1, turn: -0.1, crouch: 0.1, z0: 0.1, z1: -0.1, hx: -0.2, rx: -0.67, rz: 0.43, re: -1.74, rb: 0.09, ry: -0.03, ra: 0.08, rr: 0.39 }, UP), { swing: 0.13, late: 0, past: 0.02, hold: 0.52, back: 0.6 },
    ],
    skullfire: [WHIRLS, FLUNG, { swing: 0.2, late: 0, past: 0.04, hold: 0.4, back: 0.7 }],
    hollowcut: [
      stance({ lean: 0.12, tip: 0.04, twist: 0.7, turn: 0.26, crouch: 0.12, fwd: -0.04, z0: 0.28, z1: -0.24, hy: -0.4, hx: 0, rx: -0.35, rz: 0.41, re: -1.91, rb: 0.25, rr: 1.7, ry: 0.36, ra: 1.28 }, UP),
      stance({ lean: 0.3, tip: 0.08, twist: -0.29, turn: -0.3, crouch: 0.15, fwd: 0.06, z0: 0.02, z1: 0.24, hy: 0.4, hx: 0, rx: -0.82, rz: 0.01, re: -1.33, rb: -0.13, rr: 1.7, ry: -0.68, ra: -0.3 }, UP), { swing: 0.24, late: 0.03, past: 0.06, hold: 0.26, back: 0.7 },
    ],
    soulbrand: [
      stance({ lean: -0.06, tip: -0.04, twist: 0.54, turn: 0.2, crouch: 0.08, z0: 0.26, z1: -0.24, hy: -0.3, hx: -0.04, rx: -1.63, rz: 0.46, re: -1.73, rb: -1.61, ry: -0.08, ra: 0.77, rr: 0.19 }, UP),
      stance({ lean: 0.3, tip: 0.14, twist: -0.25, turn: -0.2, crouch: 0.18, fwd: 0.06, z0: 0.0, z1: 0.36, hy: 0.3, hx: 0, rx: -1.23, rz: -0.25, re: -0.1, rb: 0.21, ry: -0.21, ra: -0.39, rr: -0 }, UP), { swing: 0.18, late: 0.02, past: 0.05, hold: 0.34, back: 0.7 },
    ],
    pyrecircle: [
      stance({ lean: -0.08, tip: -0.04, twist: 0.06, turn: 0, crouch: 0, z0: 0.14, z1: -0.14, hx: -0.16, rx: -2.55, rz: -0.27, re: -0.1, rb: 1.52, ry: -0.69, ra: -0.34, rr: 1.08 }, UP),
      stance({ lean: 0.3, tip: 0.08, twist: -0.1, turn: 0, crouch: 0.35, z0: 0.42, z1: -0.42, hx: 0.2, rx: -2.2, ry: -0.7, rz: 0.1, re: -0.75, rb: 1.44, ra: -0.86, rr: 1.7 }, UP), { swing: 0.15, late: 0, past: 0, hold: 0.56, back: 0.8 },
    ],
  },
  stagger: stance({ lean: -0.18, twist: 0.26, turn: 0.14, crouch: 0.09, z0: 0.2, z1: -0.34, hx: 0.24, hy: 0.2, rx: 0.32, rz: 1.09, re: -1.4, rb: -0.64, ry: -0.37, ra: 0.52, rr: -0 }, UP),
  beat: { breaths: 0.8, every: 8.2, slouch: 0.02 },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    rides(m, dt, does);
    drives(m, does);
    bears(m, dt, C, does);
    burns(m, dt, C, does);
    hangs(m, dt, C);
    sheds(m, dt, C, does);
  },
};

let ahead = null;
/** What his cut is drawn toward, that it goes through `CROSSES` when it is half way. */
const AHEAD = () => { const [a, b] = CORVIN_KIND.blows.hollowcut; const o = {}; for (const k in a) o[k] = 2 * CROSSES[k] - (a[k] + b[k]) / 2; return o; };
/** From when to when the sword is on its way across. */
const SWEEPS = [-0.22, 0.12];
/** Through the windup of his brand: it is before him; the fire goes up it, from here to here; and it is over his shoulder. */
export const BREATHES = { there: 0.16, from: 0.2, to: 0.62, coiled: 0.8 };
/** And of his throw: how the head goes up; it is thrown; and he sees it go. */
export const HURLS = { up: 0.18, thrown: 0.76, cast: 0.88 };
/** And of the charge: the horse gets up; it is up; it rears; it is as high as it goes; and comes down. By seconds from the landing, it goes out. */
export const RIDE = { calls: 0.08, stands: 0.46, rears: 0.46, high: 0.7, drops: 0.86, out: 0.36, gone: 0.62 };
/** And how the head comes back to him, by seconds from its landing. */
export const BACK = { from: 0.2, to: 0.84 };

export function corvinTrack(stand, s, wind, blow) {
  const k = clamp(1 + s / wind, 0, 1);
  const { blows } = CORVIN_KIND;
  if (blow === 'hollowcut' && s > SWEEPS[0] && s < SWEEPS[1]) {
    const q = clamp((s - SWEEPS[0]) / (SWEEPS[1] - SWEEPS[0]), 0, 1) ** 1.4;
    const [coil, end] = blows.hollowcut;
    ahead ||= AHEAD();
    return mix(mix(coil, ahead, q), mix(ahead, end, q), q);
  }
  if (blow === 'soulbrand' && k < BREATHES.coiled) return mix(mix(stand, KINDLES, ramp(0, BREATHES.there, k)), blows.soulbrand[0], ramp(BREATHES.to, BREATHES.coiled, k));
  if (blow === 'skullfire' && s < 0) {
    if (k >= HURLS.thrown - 0.08) return mix(WHIRLS, FLUNG, clamp((k - HURLS.thrown + 0.08) / (HURLS.cast - HURLS.thrown + 0.08), 0, 1) ** 1.6);
    const T = mix(stand, WHIRLS, ramp(0, HURLS.up, k));
    const a = goesRound(k);
    const g = ramp(HURLS.up, HURLS.up + 0.12, k);
    T.lean += 0.06 * cos(a) * g;
    T.roll += 0.07 * sin(a) * g;
    return T;
  }
  return null;
}

/* ------------------------------------------------------------ what he keeps in mind ------------------------------------------------------------ */

const habitOf = (m, n) => (m.fighting?.one === CORVIN_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
/** The same for what begins and ends by itself: all of the way, for as long as he is at it at all. */
const doing = (m, n) => min(1, habitOf(m, n) * 8);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const bodyOf = (m) => (m.corvin ||= { at: null, sway: new Object3D(), out: { p: new Vector3(), q: new Quaternion(), w: 0 }, jaw: 0, roar: 0, low: 1, ride: 0, lit: 0, brand: 0, fly: 0.04, rise: 0, back: 9, glow: 1, gallop: 0 });

const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _f = new Quaternion();
const _e = new Euler();
const _v = new Vector3();
const _w = new Vector3();
const _t = new Vector3();
const _s = new Vector3();
const _d = new Vector3();
const ONE = new Vector3(1, 1, 1);
const DOWN = new Vector3(0, -1, 0);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));
const wayIn = (m, o, v, x, y, z) => v.set(x, y, z).transformDirection(placeOf(o, m.model.root, _n));

/* ------------------------------------------------------------ his horse ------------------------------------------------------------ */

/** How high its saddle is, and how he sits in it. */
export const SADDLE = -STEED.fore[1] + STEED.upper + STEED.lower;
const SITS = 2.4;
const ASTRIDE = { legL: turned(-0.95, 0, -0.52), legR: turned(-0.95, 0, 0.52), kneeL: turned(1.12), kneeR: turned(1.12), footL: turned(-0.24), footR: turned(-0.24) };
/** How far it has got up, 0 to 1, and how far up before. */
const standing = (does) => (does.s == null || does.blow !== 'riderthrust' ? 0 : does.s < 0 ? smooth(clamp((does.k - RIDE.calls) / (RIDE.stands - RIDE.calls), 0, 1)) : 1 - ramp(RIDE.out, RIDE.gone, does.s));
const rearing = ({ s, k }) => (s < 0 ? 0.46 * ramp(RIDE.rears, RIDE.high, k) * (1 - ramp(RIDE.drops, 1, k)) : 0);
function rides(m, dt, does) {
  const { fighter: F, walk: W, parts: p } = m.model;
  const B = bodyOf(m);
  const h = standing(does);
  B.ride = h;
  p.steed.visible = h > 0.001;
  p.steed.scale.setScalar(h > 0.001 ? 1 : 0.001);
  // (His own feet stay under him for as long as he is not on them.)
  W.soft = h > 0 ? 0 : 0.02;
  for (const g of W.legs) g.held = h > 0.02 ? 1 : 0;
  if (!(h > 0.001)) { p.steed.position.copy(p.steed.userData.kept); p.steed.rotation.set(0, 0, 0); B.gallop = 0; return; }
  const { s, k } = does;
  const a = rearing(does);
  const runs = s > -0.1 ? ramp(-0.1, 0, s) : 0;
  B.gallop += dt * lerp(5, 21, runs);
  const g = B.gallop;
  const [c, n] = [cos(a), sin(a)];
  const high = SADDLE * h + (1.6 + 1.6 * sin(g)) * runs * h;
  const [, , hz] = STEED.hind;
  // It turns about its own hind feet, and it gets up out of the floor: no part of it is ever under that.
  at(p.steed.position, 0, high * c - hz * n, hz - hz * c - high * n);
  p.steed.rotation.set(-a - 0.07 * sin(g + 0.8) * runs, 0, 0);
  p.steed.scale.set(0.5 + 0.5 * h, max(0.02, h), 0.6 + 0.4 * h);
  p.crest.rotation.set(0.5 * a + 0.12 * sin(g + 1.6) * runs - 0.1 * sin(k * 20) * (1 - runs) * h + 0.16 * runs, 0.08 * sin(k * 16) * (1 - runs), 0);
  p.steedLegs.forEach(({ up, low, fore, side }) => {
    const f = g + (fore ? 0 : 2.5) + side * 0.35;
    const [kicks, folds] = fore ? [-1.15 * min(1, a * 3), 1.7 * min(1, a * 3)] : [a * 0.5, a * 0.2];
    const paws = fore ? 0.3 * sin(k * 34 + side) * min(1, a * 3) : 0;
    up.rotation.set(lerp(kicks + paws, (fore ? -0.2 : 0.06) - 0.86 * sin(f), runs), 0, 0);
    low.rotation.set(lerp(folds + paws, 0.16 + 0.9 * max(0, cos(f)), runs), 0, 0);
  });
  // He is on it.
  const lift = max(0, high + SITS - CORVIN_BONES.hip);
  const astride = ramp(0, 7, lift);
  const b = F.base;
  b.position.y += lift * c * U;
  b.position.z += (hz - hz * c - (high + SITS) * n) * U * astride;
  b.quaternion.premultiply(_q.setFromAxisAngle(_v.set(1, 0, 0), -0.62 * a * astride));
  [['L', 0], ['R', 1]].forEach(([q, i]) => { const L = W.legs[i]; L.hip.quaternion.slerp(ASTRIDE[`leg${q}`], astride); L.knee.quaternion.slerp(ASTRIDE[`knee${q}`], astride); L.foot.quaternion.slerp(ASTRIDE[`foot${q}`], astride); });
}

/** How far his sword is in the floor. */
function drives(m, { s, blow }) {
  m.model.fighter.weapon.sunk = s != null && blow === 'pyrecircle' ? 9 * U * ramp(-0.05, 0.01, s) * (1 - ramp(0.56, 0.76, s)) : 0;
}

/* ------------------------------------------------------------ his head, and the hand that has it ------------------------------------------------------------ */

/** Where that hand is, from the middle of his chest. */
const LOW = [-13.6, 4.6, 9];
const HIGH = [-12.4, 16.4, 13];
/** How far round over him it has gone, `k` of the way through the windup: twice. */
const goesRound = (k) => 4 * PI * clamp((k - HURLS.up) / (HURLS.thrown - HURLS.up), 0, 1) ** 1.3;
/** Which way it flies out from his hand as it goes round. */
const wayOut = (k, v) => { const a = goesRound(k); return v.set(-sin(a) * 0.98, 0.1 + 0.1 * cos(a), -cos(a) * 0.98).normalize(); };
/** On his neck: tipped over to his left by `tilt`, and turned by `yaw`. */
function seat(m, tilt, yaw, v, q) {
  const { root, parts: p } = m.model;
  q.setFromRotationMatrix(_m.extractRotation(placeOf(p.body, root, _n))).multiply(_r.setFromEuler(_e.set(0.02, yaw, tilt)));
  on(m, p.body, v, CORVIN_BONES.neck[0] - 5 * max(0, tilt - 0.2), CORVIN_BONES.neck[1] + 0.8 - 3 * max(0, tilt - 0.3), CORVIN_BONES.neck[2]);
  return v.add(at(_s, 0, NAPE, 0).applyQuaternion(q));
}
/** How high the hair of it is when it stands on the floor. */
const STANDS = 24;
/** How much higher the floor is where it lands than where he stands, in his own metres. */
function rises(m) {
  const { x, z, yaw, baseScale: big, game } = m;
  const far = (m.throwTo ?? 4) * big;
  const y = game?.world?.heightAt?.(x + sin(yaw) * far, z + cos(yaw) * far);
  return Number.isFinite(y) ? (y - m.y) / big : 0;
}
function bears(m, dt, C, { s, blow, k }) {
  const { root, parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const u = C.into;
  const L = B.out;
  const up = m.man?.up || 0;
  const reels = m.state === 'stagger';
  const [honours, watches, tries, talks] = [0, 1, 2, 3].map((n) => doing(m, n));
  /* Where the hand is to be. */
  const W = _w.set(lerp(LOW[0], HIGH[0], up), lerp(LOW[1], HIGH[1], up), lerp(LOW[2], HIGH[2], up));
  let rate = 7;
  const to = (x, y, z, w) => W.lerp(_v.set(x, y, z), w);
  if (honours) to(-12.6, 17, 11, honours * inOut(HONOURS[0], HONOURS[1], HONOURS[2], HONOURS[3], u));
  if (watches) to(-11.4, 31.4, 5, watches * inOut(WATCHES[0], WATCHES[1], WATCHES[4], WATCHES[5], u));
  if (talks) to(-7.6, 15, 16, talks * inOut(TALKS[0], TALKS[1], TALKS[4], TALKS[5], u));
  if (tries) to(-14.6, 22, 7, tries * inOut(TRIES[2] + 0.04, TRIES[2] + 0.1, TRIES[3], TRIES[4], u));
  if (reels) to(-15, 17, 4, 1);
  if (s != null) {
    rate = 14;
    if (blow === 'riderthrust') to(-11, 19, 13, s < 0 ? ramp(0.1, 0.5, k) : 1 - ramp(0.4, 0.8, s));
    if (blow === 'hollowcut') to(-15, 18, 11, s < 0 ? ramp(0, 0.5, k) : 1 - ramp(0.4, 0.8, s));
    if (blow === 'pyrecircle') to(-13, lerp(24, 13, ramp(-0.12, 0.06, s)), 9, s < 0 ? ramp(0, 0.5, k) : 1 - ramp(0.6, 1, s));
    if (blow === 'skullfire') { rate = 24; if (s < 0) to(...(k < HURLS.thrown - 0.05 ? [-6.4, 29, 2.4] : [-4, 14, 18]), ramp(0, HURLS.up, k)); else to(-12, 19, 14, 1); }
  }
  if (!B.at) B.at = W.clone(); else B.at.lerp(W, soon(dt, rate));
  /* What it has hold of. */
  p.skull.position.copy(p.skull.userData.kept);
  const free = p.handL;
  let place = on(m, p.body, _t, B.at.x, B.at.y, B.at.z);
  let along = 0;
  if (s != null && blow === 'soulbrand') {
    // Along over the blade of it, from the wings of it to the point.
    along = s < 0 ? inOut(0.02, BREATHES.there, BREATHES.to, BREATHES.coiled - 0.04, k) : 0;
    const gone = clamp((k - BREATHES.from) / (BREATHES.to - BREATHES.from), 0, 1);
    B.over = lerp(SWORD.root + 2, SWORD.root + 24, gone);
    on(m, p.hand, _d, 0, B.over, 0);
    _d.y += 14.4 * U;
    _d.z -= 7.4 * U;
    place.lerp(_d, along);
  }
  let shut = true;
  let hold = 1;
  /* Out of his hand altogether: thrown, or on his neck. */
  if (s != null && blow === 'skullfire') {
    if (s >= 0 && !B.hurled) B.back = s;
    B.hurled = s >= 0;
    if (s < 0) {
      B.back = 9;
      if (k > HURLS.thrown) {
        const f = (k - HURLS.thrown) / (1 - HURLS.thrown);
        L.w = 1;
        L.p.set(lerp(-5 * U, 0, f), lerp(44 * U, STANDS * U + rises(m), f) + 16 * U * sin(f * PI), lerp(14 * U, m.throwTo ?? 4, f));
        L.q.setFromAxisAngle(_v.set(1, 0, 0), -PI / 2 + f * PI * 2.5);
        shut = k < HURLS.thrown + 0.05;
      } else L.w = 0;
    }
  } else B.hurled = false;
  B.back += dt;
  if (B.back < BACK.to) {
    // It has gone off like a shell; and here it comes again.
    const f = smooth(clamp((B.back - BACK.from) / (BACK.to - BACK.from), 0, 1));
    const z = m.throwTo ?? 4;
    at(_d, 0, 0, 0).copy(place);
    L.p.set(lerp(0, _d.x, f), lerp(STANDS * U + rises(m) + U * abs(sin(B.back * 30)), _d.y, f) + 20 * U * sin(f * PI), lerp(z, _d.z, f));
    L.q.setFromEuler(_e.set(-0.3 * sin(f * PI), (1 - f) * PI * 4, 0));
    L.w = 1;
    shut = f > 0.93;
  } else if (!(s != null && s < 0 && blow === 'skullfire') && !tries) L.w = max(0, L.w - dt * 14);
  if (tries) {
    const tips = clamp((u - TRIES[3]) / (TRIES[4] - TRIES[3]), 0, 1);
    seat(m, 0.05 * sin(u * 60) * ramp(TRIES[2], TRIES[3], u) + 1.15 * tips ** 2.2, p.head.rotation.y, L.p, L.q);
    L.w = tries * inOut(TRIES[0], TRIES[1], TRIES[4], TRIES[5], u);
    // He has it by its wing while he sets it there; and lets go; and has it again.
    const has = inOut(TRIES[0], TRIES[0] + 0.04, TRIES[2], TRIES[2] + 0.04, u);
    const grabs = inOut(TRIES[4] - 0.03, TRIES[4], TRIES[5] - 0.03, TRIES[5] + 0.03, u);
    if (has > 0 || grabs > 0) {
      _o.compose(L.p, L.q, ONE);
      place.lerp(at(_d, -6.4, -8.6, 1.4).applyMatrix4(_o), has * ramp(0.3, 0.9, L.w));
      place.lerp(at(_d, -1.6, -2.4, 0).applyMatrix4(_o), grabs * L.w);
    }
    shut = !(has > 0.4 || (u > TRIES[2] && u < TRIES[4]));
    hold = 1;
  }
  handTo(m, 'L', place, hold, 0.5 + 0.4 * along, 1.2 * U);
  /* How it hangs there: straight down, looking where his neck is turned. */
  const [x, z] = drift(m, C, T, 1);
  const { sp } = m.fighting;
  const jolts = s != null && s >= 0 && blow === 'pyrecircle' ? exp(-s * 5) * sin(s * 16) : 0;
  swing(m, 'skull', B.sway, dt, { x: x * 0.9 + 0.1 * sin(C.a * 2 + 0.4) * C.pace + 0.5 * jolts + (reels ? 0.5 : 0) - 0.4 * B.ride * ramp(-0.05, 0.1, s ?? -1), z: z * 1.1 - 0.5 * (sp.roll || 0), stiff: 46, damp: 3.6 });
  wayIn(m, p.head, _v, 0, 0, 1);
  const talking = talks * inOut(TALKS[0], TALKS[1], TALKS[4], TALKS[5], u);
  const yaw = Math.atan2(_v.x, _v.z) + 2.7 * talking;
  const nods = talks ? 0.12 * sin(u * 70) * inOut(TALKS[1], TALKS[1] + 0.02, TALKS[2], TALKS[2] + 0.02, u) + 0.12 * sin(u * 90) * inOut(TALKS[3], TALKS[3] + 0.02, TALKS[4], TALKS[4] + 0.02, u) : 0;
  const pitch = Math.asin(clamp(-_v.y, -1, 1)) * 0.6 * (1 - talking) + 0.3 * along + nods - 0.1 * talking;
  _q.setFromEuler(_e.set(B.sway.rotation.x, 0, B.sway.rotation.z)).multiply(_r.setFromEuler(_e.set(pitch, yaw * (1 - 0.8 * along), 0, 'YXZ')));
  _e.order = 'XYZ';
  if (s != null && s < 0 && blow === 'skullfire') {
    // By the hair, as far out as that goes.
    wayOut(min(k, HURLS.thrown), _d);
    _f.setFromUnitVectors(DOWN, _d);
    _q.slerp(_f, ramp(HURLS.up - 0.1, HURLS.up + 0.06, k));
  }
  _f.setFromRotationMatrix(_m.extractRotation(placeOf(free, root, _n))).invert();
  p.skull.quaternion.copy(_f).multiply(_q);
  if (L.w > 0.001) {
    _m.copy(placeOf(p.skull.parent, root, _n)).invert().multiply(_o.compose(L.p, L.q, ONE)).decompose(_v, _q, _s);
    p.skull.position.lerp(_v, L.w);
    p.skull.quaternion.slerp(_q, L.w);
  }
  p.fistL.visible = shut;
  for (const o of p.openL) o.visible = !shut;
  /* What it says. */
  B.roar += ((m.enraged && !B.raged ? 1 : 0) - B.roar) * soon(dt, B.roar > 0.5 ? 2 : 12);
  if (m.enraged && B.roar > 0.95) B.raged = true;
  if (!m.enraged) B.raged = false;
  const says = talks ? abs(sin(u * 64)) * (inOut(TALKS[1], TALKS[1] + 0.02, TALKS[2] - 0.02, TALKS[2], u) + inOut(TALKS[3], TALKS[3] + 0.02, TALKS[4] - 0.02, TALKS[4], u)) : 0;
  const breath = along * inOut(BREATHES.there, BREATHES.from + 0.03, BREATHES.to - 0.02, BREATHES.to + 0.03, k ?? 0);
  B.breath = breath;
  const open = max(0.05 + 0.14 * (raging(m) ? 1 : 0) + 0.03 * sin(T * 2.3), 0.34 * says, 0.62 * breath, 0.7 * B.roar, 0.4 * clamp(C.hk, 0, 1), L.w > 0.5 && !tries ? 0.6 : 0, s != null && s > -0.12 && s < 0.5 ? 0.5 : 0);
  B.jaw += (open - B.jaw) * soon(dt, 26);
  p.chin.rotation.set(B.jaw, 0, 0);
}

/* ------------------------------------------------------------ what is alight ------------------------------------------------------------ */

/** The fire on his neck, that is low when his head is on it; what is on the sword; and how bright it all is. */
function burns(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const up = m.man?.up || 0;
  const covered = doing(m, 2) * B.out.w;
  const coil = s != null && s < 0 ? k : 0;
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s);
  B.low += ((0.86 + 0.1 * up + (raging(m) ? 0.34 : 0) + 0.3 * coil + 0.4 * lands + 0.3 * B.roar) * (1 - 0.86 * covered) - B.low) * soon(dt, 9);
  tended(m, B.low, T, C.pace * (1 + C.run));
  // Up the blade as it is breathed on, and off the end of it with the blow.
  let brand = 0;
  let thick = 1;
  if (s != null && blow === 'soulbrand') { brand = s < 0 ? clamp((k - BREATHES.from) / (BREATHES.to - BREATHES.from), 0, 1) : 1; thick = s < 0 ? 1 : 1 - ramp(0.04, 0.5, s); }
  else if (s != null && blow === 'pyrecircle' && s > -0.3) { brand = ramp(-0.3, -0.04, s); thick = 1 - ramp(0.2, 0.8, s); }
  p.kindle.visible = brand > 0.01 && thick > 0.02;
  p.kindle.scale.set(max(0.02, thick) * (1 + 0.12 * sin(T * 23)), max(0.02, brand), max(0.02, thick) * (1 + 0.1 * sin(T * 19 + 1)));
  B.glow += (0.8 + 0.12 * up + 0.3 * coil + 0.4 * lands + (raging(m) ? 0.12 : 0) + 0.3 * clamp(C.hk, 0, 1) - B.glow) * soon(dt, 10);
  lights(m.model.fire, B.glow + 0.05 * sin(T * 2.6) + 0.03 * sin(T * 11.3), clamp(0.3 * coil + 0.5 * lands, 0, 1));
}
/** Fire stands up however he bends, and leans away from the way he goes. */
function tended(m, high, T, pace) {
  const { root, parts: p } = m.model;
  _f.setFromRotationMatrix(_m.extractRotation(placeOf(p.head, root, _n))).invert();
  const lean = -0.16 * min(3, pace);
  p.blazeA.quaternion.copy(_f).multiply(_q.setFromEuler(_e.set(lean + 0.05 * sin(T * 3.1), 0.5 * sin(T * 0.9), 0.06 * sin(T * 2.3 + 1))));
  p.blazeB.quaternion.copy(_f).multiply(_q.setFromEuler(_e.set(lean * 0.7 + 0.06 * sin(T * 4.3 + 2), T * 0.8, 0.05 * sin(T * 3.7))));
  p.blazeA.scale.set(0.5 + 0.5 * min(1.2, high) + 0.05 * sin(T * 9), max(0.04, high * (1 + 0.09 * sin(T * 7.3) + 0.05 * sin(T * 13.1))), 0.5 + 0.5 * min(1.2, high) + 0.05 * cos(T * 8));
  p.blazeB.scale.set(0.5 + 0.5 * min(1.3, high), max(0.04, high * (1 + 0.12 * sin(T * 8.7 + 1.4) + 0.06 * sin(T * 15.7))), 0.5 + 0.5 * min(1.3, high));
}

/* ------------------------------------------------------------ what hangs from him ------------------------------------------------------------ */

const FANNED = -0.16;
function hangs(m, dt, C) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const t = clock(m);
  const [x, z] = drift(m, C, t, 1);
  const { sp } = m.fighting;
  const bristles = (m.man?.up || 0) * 0.5 + (/wind/.test(m.state) ? 0.5 : 0) + 0.3 * B.roar;
  B.rise += (bristles - B.rise) * soon(dt, 5);
  for (const [k, q] of [['L', -1], ['R', 1]]) swing(m, `plumes${k}`, p[`plumes${k}`], dt, { x: -x * 0.3 + 0.04 * sin(t * 1.7 + q) - 0.3 * clamp(C.hk, 0, 1), z: z * 0.4 + q * (0.22 * (1 - B.rise) - 0.14 * B.rise), stiff: 60, damp: 5, rest: [FANNED + 0.14 * B.rise, 0, 0] });
  // (It is heavy, and stands out behind him only when he runs, or rides.)
  B.fly += (0.05 + 0.1 * C.pace * C.run + 0.34 * B.ride - (sp.lean > 0.3 ? 0.1 : 0) - B.fly) * soon(dt, 6);
  p.cape.rotation.set(B.fly, 0, 0);
}

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const SOUL = [COURT.soul, COURT.soulHi, 0x17a896, 0xe8fffb];
function sheds(m, dt, C, { s, blow, k }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const B = bodyOf(m);
  const mote = (o, x, y, z, R, { up = 1, by = 0.6, size = 0.1, life = 0.7, fall = -0.6 } = {}) => { o.localToWorld(at(_v, x, y, z)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * by, up * (0.5 + R()), (R() - 0.5) * by, SOUL[(R() * 3) | 0], size * (0.7 + 0.6 * R()), life, fall); };
  for (const { R } of monsterEvents(m, 'neck', 16 * B.low, B.low > 0.4)) mote(p.head, (R() - 0.5) * 5, 5 + R() * 8, (R() - 0.5) * 5, R, { up: 1.8, size: 0.12 });
  for (const { R } of monsterEvents(m, 'eyes', 8, B.out.w < 0.5)) mote(p.skull, FACE_EYE[0] * (R() < 0.5 ? 1 : -1), FACE_EYE[1], FACE_EYE[2], R, { up: 0.7, by: 0.3, size: 0.07 });
  // Out of its mouth, and down on the blade.
  for (const { R } of monsterEvents(m, 'breath', 130 * (B.breath || 0), (B.breath || 0) > 0.2)) {
    p.skull.localToWorld(at(_v, (R() - 0.5) * 2, HINGE[1] - 1.2, HINGE[2] + 4.6));
    p.hand.localToWorld(at(_w, 0, (B.over || 20) + (R() - 0.5) * 3, 0)).sub(_v).multiplyScalar(3.4);
    g.fx.emit(_v.x, _v.y, _v.z, _w.x + (R() - 0.5), _w.y, _w.z + (R() - 0.5), SOUL[(R() * 4) | 0], 0.12 + R() * 0.12, 0.3, 0);
  }
  for (const { R } of monsterEvents(m, 'brand', 70, p.kindle.visible)) mote(p.kindle, 0, R() * (SWORD.tip - SWORD.root) , (R() - 0.5) * 4, R, { up: 1, size: 0.1, life: 0.5 });
  // The horse: out of the floor, and along behind it.
  if (B.ride > 0.02) for (const { R } of monsterEvents(m, 'horse', s < 0 && k < RIDE.stands + 0.1 ? 150 : 90)) mote(p.steed, (R() - 0.5) * 14, s < 0 && k < RIDE.stands ? -SADDLE * R() : -R() * 14, -18 + R() * 30, R, { up: 1.2, by: 1.6, size: 0.16, life: 0.6 });
  // Thrown, and on its way back.
  if (B.out.w > 0.6 && !doing(m, 2)) for (const { R } of monsterEvents(m, 'flies', 120)) mote(p.skull, (R() - 0.5) * 6, -9 + (R() - 0.5) * 7, (R() - 0.5) * 6, R, { up: 0.5, by: 1, size: 0.16, life: 0.5 });
  const once = (key, when) => { const now = when && B[key] !== true; B[key] = when; return now; };
  const ring = (key, o, n, by, r) => { const R = monsterDice(m, key, m.stateN || 0); o.getWorldPosition(_v); for (let i = 0; i < n; i++) { const a = R() * PI * 2; g.fx.emit(_v.x + sin(a) * r, m.y + 0.1 + R() * 0.3, _v.z + cos(a) * r, sin(a) * by, 1 + R() * by, cos(a) * by, SOUL[(R() * 4) | 0], 0.12 + R() * 0.16, 0.8, 2); } };
  if (once('called', s != null && blow === 'riderthrust' && s < 0 && k > RIDE.calls)) ring('called', m.obj, 34, 2, 2.4);
  if (once('unhorsed', s != null && blow === 'riderthrust' && s > RIDE.out)) ring('unhorsed', m.obj, 44, 4, 1.4);
  if (once('driven', s != null && blow === 'pyrecircle' && s > -0.02 && s < 0.3)) { p.hand.localToWorld(at(_v, 0, SWORD.tip, 0)); g.fx.dust?.(_v.x, m.y, _v.z, 10, 2.4, 0x5a6270); ring('driven', p.hand, 30, 5, 0.6); }
  if (once('caught', B.back > BACK.to && B.back < BACK.to + 0.3)) ring('caught', p.skull, 10, 2, 0.4);
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/**
 * By seconds since: he has put his sword into the floor; he is on one knee to it; he has his own head in his hand, over his neck, and it is on; he lets go of
 * it; and it stays. His hand is on his sword. The light in it goes; something flies up out of him; and he is still there, kneeling, when he goes to dust.
 */
export const DONE = { strain: 0.26, plants: 0.72, kneels: 0.6, knelt: 1.3, lifts: 1.3, on: 2, lets: 2.24, folds: 2.7, flies: 2.9, dims: 2.9, out: 3.8, gone: 5.2 };
const JOINTS = {
  base: [turned(-0.05), turned(0.05)], body: [turned(-0.24, 0.1), turned(0.16)], head: [turned(-0.2), turned(0.1)],
  legL: [turned(-0.24, 0, -0.08), turned(-1.2, 0, -0.14)], legR: [turned(0.14, 0, 0.08), turned(0.1, 0, 0.1)],
  kneeL: [turned(0.3), turned(1.16)], kneeR: [turned(0.2), turned(1.52)], footL: [turned(0), turned(-0.02)], footR: [turned(-0.3), turned(-0.24)],
  armL: [turned(-0.8, 0, -0.5), turned(-0.8, 0, -0.3)], armR: [turned(-1, 0, 0.3), turned(-1.2, 0, 0.1)], elbowL: [turned(-1), turned(-1)], elbowR: [turned(-0.9), turned(-1)],
};
/** Where his sword stands: the middle of the grip of it, with its point in the floor. */
const STOOD = [2.4, 36.4, 17];
export const DEEP = SWORD.tip - STOOD[1];

export function vigil(m, dt, u, side = 1) {
  const { root, parts: p, walk: W, fighter: F, mat, fire } = m.model;
  const o = m.obj;
  const B = bodyOf(m);
  const T = clock(m);
  const { base } = F;
  m.lasts = DONE.gone + 0.9;
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.ending ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), R: monsterDice(m, 'vigil', 0), low: B.low, ride: B.ride,
    balls: W.legs.flatMap((L) => [[L.foot, 0, -2, 6.6, 0.8], [L.foot, 0, -2, -2.4, 0.8], [L.knee, 0, -0.8, 5, 1.1], [L.knee, 0, 0, 1.4, 2.8]]).map(([j, ...v]) => [j, ...v.map((n) => n * U)]),
  });
  const loose = (key, node) => { if (!D[key]) { o.attach(node); D[key] = [node.position.clone(), node.quaternion.clone()]; } return D[key]; };
  const strain = smooth(clamp(u / DONE.strain, 0, 1));
  const kneels = ramp(DONE.kneels, DONE.knelt, u);
  const bows = ramp(DONE.folds, DONE.folds + 0.6, u);
  for (const [k, j] of Object.entries(joints)) j.quaternion.copy(D.from[k]).slerp(JOINTS[k][0], strain).slerp(JOINTS[k][1], kneels);
  p.body.rotateX(0.14 * bows);
  p.body.scale.setScalar(1);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);
  base.position.set(lerp(D.at.x, F.at.x, strain), lerp(lerp(D.at.y, F.at.y, strain), 17.4 * U, kneels), lerp(lerp(D.at.z, F.at.z, strain), -2 * U, kneels));
  base.position.y += under(o, D.balls, 0.01);
  // (If he was up on it.)
  p.steed.visible = false;
  p.steed.scale.setScalar(0.001);
  p.steed.position.copy(p.steed.userData.kept);

  /* His sword: up, and into the floor before him. It rings. */
  const sword = loose('sword', p.hand);
  const plant = clamp((u - DONE.strain + 0.1) / (DONE.plants - DONE.strain + 0.1), 0, 1);
  const rings = u > DONE.plants ? 0.06 * exp(-(u - DONE.plants) * 6) * sin((u - DONE.plants) * 46) : 0;
  const lifts = sin(min(1, plant / 0.8) * PI) * 13 + 12 * (1 - ramp(0.72, 1, plant) ** 2) * ramp(0, 0.5, plant);
  p.hand.position.copy(sword[0]).lerp(at(_v, ...STOOD), smooth(plant));
  p.hand.position.y += lifts * U;
  p.hand.quaternion.copy(sword[1]).slerp(_q.setFromEuler(_e.set(PI - 0.05 + rings, PI / 2, 0, 'XYZ')), smooth(min(1, plant * 1.4)));

  /* His head: over his neck, and on it; and it has a look at his hand, that lets go; and it stays. */
  const head = loose('skull', p.skull);
  const over = clamp((u - DONE.lifts) / (DONE.on - DONE.lifts), 0, 1);
  const sits = smooth(over);
  const wary = 0.05 * sin((u - DONE.on) * 13) * exp(-max(0, u - DONE.on) * 3) * (u > DONE.on ? 1 : 0);
  seat(m, wary, 0, _t, _f);
  // (Low beside him, until he is down on his knee.)
  on(m, p.body, _d, -13.4, 9, 11);
  const held = ramp(0.1, 0.7, u);
  p.skull.position.copy(head[0]).lerp(_d, held).lerp(_t, sits);
  p.skull.position.x -= 3 * U * sin(sits * PI);
  p.skull.position.y += (7 * sin(sits * PI) + 1.6 * (1 - ramp(0.86, 1, over)) * sits) * U;
  p.skull.quaternion.copy(head[1]).slerp(_q.setFromEuler(_e.set(0, 0.3, 0.06 * sin(u * 5))), held).slerp(_f, sits);
  p.chin.rotation.x += (0.3 * strain * (1 - ramp(DONE.on - 0.1, DONE.on, u)) - p.chin.rotation.x) * soon(dt, 9);

  /* His hands. */
  p.handL.rotation.set(0, 0, 0);
  p.handR.rotation.set(0, 0, 0);
  handTo(m, 'R', at(_v, 0, 0, 0).copy(p.hand.position), ramp(0, 0.2, u), 0.4, 1.2 * U);
  const side6 = ramp(DONE.lifts, DONE.lifts + 0.3, u);
  const lets = ramp(DONE.lets, DONE.lets + 0.4, u);
  _o.compose(p.skull.position, p.skull.quaternion, ONE);
  const hair = at(_v, 0, 0, 0).applyMatrix4(_o);
  hair.lerp(at(_d, -6.2, -8.4, 1.4).applyMatrix4(_o), side6);
  if (lets < 1) handTo(m, 'L', _t.copy(hair), 1 - lets, 0.6, 1.2 * U);
  if (lets > 0) layHand(m, 'L', _t.copy(p.hand.position).add(at(_d, 0.4, 3.4, -0.4)), _w.set(1, -0.1, 0.3), _s.set(0, -1, 0.2), lets, 3 * U, 0.5);
  const shut = side6 < 0.5;
  p.fistL.visible = shut;
  for (const q of p.openL) q.visible = !shut;

  /* The fire: up in him once more as it goes on, and then it is only what there is in its eyes; and then not that. */
  const shouts = ramp(0, 0.2, u) * (1 - ramp(0.5, 1, u));
  tended(m, max(0.05, (D.low + 0.5 * shouts) * (1 - ramp(DONE.on - 0.3, DONE.on, u))), T, 0);
  p.blazeA.visible = p.blazeB.visible = u < DONE.on;
  p.kindle.visible = false;
  lights(fire, max(0.05, (0.95 + 0.4 * shouts + 0.5 * exp(-(((u - DONE.on) / 0.2) ** 2))) * (1 - 0.94 * ramp(DONE.dims, DONE.out, u))), shouts);

  /* What goes up out of him. */
  flown(m, u, T);
  for (const [k, q] of [['L', -1], ['R', 1]]) { const f = p[`plumes${k}`]; f.rotation.x += (FANNED - 0.14 * bows - f.rotation.x) * soon(dt, 4); f.rotation.z += (q * 0.34 * kneels - f.rotation.z) * soon(dt, 4); }
  p.cape.rotation.x += (0.16 * kneels + 0.05 - p.cape.rotation.x) * soon(dt, 5);
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0, open: 0.4 * kneels });
  mat.emissive?.setRGB(0, 0, 0);
  leavesOff(m, u, D, side);
}
/** A raven, that gets up off his shoulder and goes. (It is lit apart from the rest: the rest of him is going out.) */
function flown(m, u) {
  const p = m.model.parts;
  const f = clamp((u - DONE.flies) / (DONE.gone - 0.2 - DONE.flies), 0, 1);
  p.raven.visible = f > 0 && f < 1;
  p.raven.scale.setScalar(p.raven.visible ? 1.5 * ramp(0, 0.12, f) * (1 - ramp(0.8, 1, f)) + 0.001 : 0.001);
  if (!p.raven.visible) { p.raven.position.copy(p.raven.userData.kept); return; }
  const a = 1.1 + f * 4.6;
  const r = 6 + 22 * f;
  on(m, p.body, _v, 0, CORVIN_BONES.neck[1] + 14, -2);
  p.raven.position.set(_v.x + sin(a) * r * U - sin(1.1) * 6 * U, _v.y + (62 * f ** 1.3) * U, _v.z + cos(a) * r * U - cos(1.1) * 6 * U);
  p.raven.rotation.set(-0.35, a + PI / 2, 0.3, 'YXZ');
  const beat = sin(u * 15);
  p.wings.forEach((w, i) => w.rotation.set(0, 0, (i ? 1 : -1) * (0.16 + 0.75 * beat)));
}

/** What the floor makes of it, and the air. */
function leavesOff(m, u, D) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  const { R } = D;
  const CHIPS = [0x5a6270, 0x3a4250, 0x7a8496, COURT.soul];
  const heap = (x, y, z, n, v, pal) => { m.obj.localToWorld(at(_v, x, y, z)); g.fx.dust?.(_v.x, _v.y, _v.z, 6, 2.2, 0x5a6270); for (let i = 0; i < n; i++) g.fx.emit(_v.x + (R() - 0.5), _v.y + 0.1, _v.z + (R() - 0.5), (R() - 0.5) * v, v * (0.3 + R() * 0.7), (R() - 0.5) * v, pal[(R() * pal.length) | 0], 0.1 + R() * 0.12, 0.9, 10); };
  if (once('stuck', DONE.plants)) { heap(STOOD[0], 0, STOOD[2], 26, 4, CHIPS); m.game.shake?.(0.2); }
  if (once('knee', DONE.knelt - 0.1)) heap(4, 0, -1, 10, 2.4, CHIPS);
  if (once('on', DONE.on)) { p.body.localToWorld(at(_v, 0, 16, 0)); g.fx.burst?.(_v.x, _v.y, _v.z, SOUL, 22, 2.6, 0.12, 0.8); }
  for (const { R: r } of monsterEvents(m, 'goes', 40, u > DONE.dims && u < DONE.gone - 0.3)) { p.body.localToWorld(at(_v, (r() - 0.5) * 16, -12 + r() * 30, (r() - 0.5) * 12)); g.fx.emit(_v.x, _v.y, _v.z, (r() - 0.5) * 0.4, 0.7 + r() * 0.9, (r() - 0.5) * 0.4, SOUL[(r() * 3) | 0], 0.08 + r() * 0.1, 1.2, -0.4); }
  if (p.raven.visible) for (const { R: r } of monsterEvents(m, 'wake', 50)) { p.raven.localToWorld(at(_v, (r() - 0.5) * 8, 0, -4)); g.fx.emit(_v.x, _v.y, _v.z, (r() - 0.5) * 0.3, -0.2, (r() - 0.5) * 0.3, SOUL[(r() * 3) | 0], 0.08 + r() * 0.08, 0.8, 0); }
}

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: CORVIN_BONES, burns: true, kind: CORVIN_KIND, held: 'sword', skirts: 'skirts', skirtTop: -1,
  weapon: { grip: 0, palm: 0.02 }, hem: { stiff: 60, damp: 6, wide: 0.16 }, gait: { stride: 0.95, lift: 0.12, swing: 0.5, wide: 0.02, round: 0.5 },
  cloths: { cape: { top: -2, wide: 0.5, stiff: 34, damp: 5.5, behind: true } },
  extra(p, hang) {
    p.openL = p.handL.children.filter((o) => o.isMesh);
    p.fistL = hang(p.handL, [0, 0, 0], 'fistL');
    p.skull = hang(p.handL, [0, -1.2, 0], 'face');
    p.chin = hang(p.skull, HINGE, 'chin');
    p.kindle = hang(p.hand, [0, SWORD.root, 0], 'kindle');
    p.blazeA = hang(p.head, [0, 0.4, 0], 'blazeA');
    p.blazeB = hang(p.head, [0, 0.4, 0], 'blazeB');
    p.cape = hang(p.body, CAPE_AT, 'cape');
    p.plumesL = hang(p.body, [-PLUME_AT[0], PLUME_AT[1], PLUME_AT[2]], 'plumesL');
    p.plumesR = hang(p.body, PLUME_AT, 'plumesR');
    p.steed = hang(p.hip.parent, [0, 24, 0], 'barrel');
    p.crest = hang(p.steed, STEED.neck, 'crest');
    p.steedLegs = [];
    for (const fore of [true, false]) for (const side of [-1, 1]) { const [x, y, z] = fore ? STEED.fore : STEED.hind; const up = hang(p.steed, [x * side, y, z], 'legUp'); p.steedLegs.push({ up, low: hang(up, [0, -STEED.upper, 0], 'legLow'), fore, side }); }
    p.raven = hang(p.hip.parent, [0, 24, 0], 'raven');
    p.wings = [hang(p.raven, [-1.2, 0.8, 0.6], 'wingL'), hang(p.raven, [1.2, 0.8, 0.6], 'wingR')];
    for (const o of [p.steed, p.raven]) { o.scale.setScalar(0.001); o.visible = false; }
    p.kindle.visible = p.fistL.visible = false;
    for (const o of [p.skull, p.steed, p.raven]) o.userData.kept = o.position.clone();
  },
};
export function buildSerCorvin() {
  const model = buildMan(serCorvinForm(), LOOK);
  model.fire.toneMapped = false;
  model.walk.busy = /wind|riderthrust|skullfire|hollowcut|soulbrand|pyrecircle|recover|stagger/;
  // A picture of him is taken as he is built: he has his head in his hand from the first, and it hangs as it would.
  const still = { model, obj: model.root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 12; i++) poseMan(still, 0.1, { t: 0 });
  return model;
}
