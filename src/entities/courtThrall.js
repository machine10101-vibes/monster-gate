import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { COURT } from '../data/greatMobs.js';
import { clamp, lerp, ramp, smooth, soon, spring, under } from './beastMoves.js';
import { fallApart, layAlong } from './boneFall.js';
import { SASH_AT, THRALL_AT, THRALL_BONES, THRALL_U, courtThrallForm } from './courtThrallForm.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { hangsBy, holdOn, placeOf, reachTo } from './fighterMoves.js';
import { plates } from './knightRig.js';
import { buildMan, stance, swing } from './man.js';
import { monsterEvents } from './monsterDice.js';

/**
 * How a Court Thrall goes about it (his body is src/entities/courtThrallForm.js). He was taught to hold a halberd once and he has held it so
 * ever since: on its butt beside him at his post, sloped on his shoulder when he goes his round, low before him in both hands for you. He
 * brings it round the whole width of the hall, or up over his candle and down. Left alone he puts up his visor to see whether the sun is
 * coming, pinches his wick, works a rusted elbow loose, and presses his sash. When he is struck down he sees it come: his candle burns up
 * bright and down to nothing, and there was nobody in the armour after all.
 */
const { sin, cos, max, min, PI } = Math;
const U = THRALL_U;

const CALM = stance({ lean: -0.04, twist: 0.04, turn: 0.02, crouch: 0, rx: -0.3, ry: 0, rz: 0.3, re: -1.02, rb: -PI / 2, ra: 0, rr: 0.3, lx: 0.08, ly: 0, lz: 0.16, le: -0.24, two: 0, x0: 0.02, z0: 0.02, x1: -0.02, z1: -0.02, hx: 0.02 });
const UP = stance({ lean: 0.22, twist: 0.52, turn: 0.34, crouch: 0.05, rx: 0.45, ry: -0.63, rz: 0.5, re: -1.8, rb: -0.42, ra: -0.34, rr: 0, lx: -0.8, lz: 0, le: -0.7, two: 1, x0: -0.06, z0: 0.34, x1: 0.08, z1: -0.28, hx: 0 }, CALM);
/** On his round: the haft on his shoulder and the blade behind his head. */
const SLOPE = { rx: 0.06, ry: 0.04, rz: 0.12, re: -1.86, rb: -2.26, ra: 0.1, rr: 0.2 };

/* What he gets up to, by how far into it he is, 0 to 1. */
const DAWN = { hand: [0.1, 0.2], up: [0.22, 0.27], down: [0.8, 0.835], away: [0.84, 0.94] };
const seeks = (u) => ramp(...DAWN.up, u) * (1 - ramp(...DAWN.down, u));
const WICK = { hand: [0.12, 0.3], pinch: [0.4, 0.44], lets: [0.6, 0.62], away: [0.68, 0.84] };
const pinched = (u) => ramp(...WICK.pinch, u) * (1 - ramp(...WICK.lets, u));
const atWick = (u) => ramp(...WICK.hand, u) * (1 - ramp(...WICK.away, u));
/** Three heaves at it, and it gives. */
const HEAVES = [0.24, 0.38, 0.52];
const FREE = 0.56;
const heave = (u) => HEAVES.reduce((k, a) => max(k, ramp(a, a + 0.03, u) * (1 - ramp(a + 0.045, a + 0.09, u))), 0);
const stuck = (u) => ramp(0.08, 0.2, u) * (1 - ramp(FREE, FREE + 0.03, u));
const PRESS = { hand: [0.08, 0.2], runs: [0.24, 0.5], away: [0.54, 0.66], knock: [0.76, 0.8, 0.82] };
const knocks = (u) => ramp(PRESS.knock[0] - 0.05, PRESS.knock[0], u) * (1 - ramp(PRESS.knock[1], PRESS.knock[2], u));

export const THRALL_KIND = {
  calm: CALM, up: UP, plain: ['side', 'overhead'],
  run: { lean: 0.34, twist: 0.46, turn: 0.12, rx: 0.3, rz: 0.34, re: -1.36, rb: -0.5, crouch: 0.1 },
  habits: [
    ({ into: u }) => { const k = seeks(u); return { hx: 0.02 - 0.34 * k, hy: -0.42 * k + 0.12 * k * sin(u * 16), lean: -0.04 - 0.06 * k, crouch: 0 }; },
    ({ into: u }) => { const k = atWick(u); return { hx: 0.02 + 0.52 * k, hz: 0.42 * k, hy: 0.1 * k, lean: -0.04 + 0.08 * k, twist: -0.1 * k }; },
    ({ into: u }) => { const [k, q] = [stuck(u), heave(u)]; const f = ramp(FREE, FREE + 0.02, u) * (1 - ramp(FREE + 0.1, FREE + 0.24, u)); return { lx: 0.08 - 0.5 * k + 0.3 * q, ly: 0.4 * k, lz: 0.16 + 0.2 * k + 0.24 * q, le: -0.24 - 1.3 * k + 0.24 * q - 0.2 * f * sin(u * 90), twist: 0.04 - 0.16 * k + 0.2 * q, lean: -0.04 + 0.1 * k, hx: 0.02 + 0.34 * k, hy: -0.44 * k + 0.1 * q, hz: -0.1 * q }; },
    ({ into: u }) => { const k = ramp(...PRESS.hand, u) * (1 - ramp(...PRESS.away, u)); const n = knocks(u); return { hx: 0.02 + 0.36 * k - 0.05 * n, hy: lerp(0.2, -0.3, ramp(...PRESS.runs, u)) * k, lean: -0.04 + 0.05 * k - 0.03 * n, rx: -0.3 - 0.24 * n, re: -1.02 - 0.2 * n }; },
  ],
  blows: {
    // From behind his shoulder, level, and round the whole width of the hall.
    side: [
      stance({ lean: 0.16, twist: 1.24, turn: 0.58, crouch: 0.2, rx: -0.93, ry: -0.63, rz: -0.34, re: -0.81, rb: 0.3, ra: 1.05, rr: 2.35, z0: 0.3, z1: -0.24, hx: 0.02 }, UP),
      stance({ lean: 0.3, twist: -0.78, turn: -0.44, crouch: 0.18, rx: -0.06, ry: -0.27, rz: 0.29, re: -1.81, rb: 0.11, ra: 0, rr: 1.67, z0: 0.02, z1: 0.26, hx: 0 }, UP), { swing: 0.22, late: 0.08, past: 0.14, hold: 0.28, back: 0.55 },
    ],
    // Up over the candle, and down.
    overhead: [
      stance({ lean: -0.24, tip: -0.08, twist: 0.4, turn: 0.16, crouch: 0.02, rx: -1.5, ry: -0.56, rz: -0.5, re: -1.69, rb: -2.7, ra: 0.71, rr: -0.48, z0: 0.24, z1: -0.2, hx: 0.05 }, UP),
      stance({ lean: 0.58, tip: 0.18, twist: -0.16, turn: -0.08, crouch: 0.22, fwd: 0.03, rx: -0.92, ry: -0.03, rz: -0.5, re: -1.12, rb: 0.24, ra: 0.21, rr: -0.46, z0: 0.46, z1: -0.34, hx: 0 }, UP), { swing: 0.2, late: 0, past: 0.05, hold: 0.36, back: 0.58 },
    ],
  },
  stagger: stance({ lean: -0.26, twist: -0.24, turn: -0.1, crouch: 0.12, rx: -0.3, ry: 0, rz: 0.5, re: -1.0, rb: -1.1, ra: 0.3, rr: 0.8, two: 0, lx: -0.5, lz: 0.75, le: -0.9, z0: 0.18, z1: -0.34, hx: -0.2, hy: 0.4, hz: 0.2 }, CALM),
  beat: { breaths: 0.5, every: 5.2, slouch: 0 },
  after(T, m, dt) {
    const B = (m.thrall ||= { march: 0 });
    const calmly = 1 - (m.man?.up || 0);
    B.march += ((m.state === 'wander' || (calmly > 0.5 && m.model.walk.speed > 0.2) ? 1 : 0) - B.march) * soon(dt, 5);
    for (const k in SLOPE) T[k] = lerp(T[k], SLOPE[k], B.march * calmly);
  },
  each(m, dt, C, s, wind, blow) {
    const p = m.model.parts;
    const B = m.thrall;
    const [fb, lr] = plates(m, dt, C);
    // On its butt beside him, while he stands about his business.
    B.post = lerp(B.post ?? 1, s == null && /^(idle|wander)$/.test(m.state || 'idle') ? 1 - B.march : 0, soon(dt, 7));
    const n = habitOf(m, 3) * knocks(C.into);
    if (B.post > 0.002) grounded(m, smooth(B.post), 0.05 * n);
    looks(m, dt, C);
    trims(m, C);
    presses(m, C);
    swing(m, 'sash', p.sash, dt, { x: clamp(-p.hip.rotation.x + max(0, fb) * 0.9, -0.8, 0.9), z: clamp(lr - p.hip.rotation.z, -0.6, 0.4), stiff: 46, damp: 5 });
    flies(m, dt);
    burns(m, dt, C, s, wind);
    m.model.fighter.weapon.sunk = blow === 'overhead' && s != null ? 0.06 * ramp(-0.05, 0, s) * (1 - ramp(0.5, 0.8, s)) : 0;
    sheds(m, C, s, wind, blow);
  },
  // What the shared brain (src/entities/pirateAI.js) shows as his armour comes apart: what was in it goes off as smoke.
  souls: [0x8a8690, 0xc8c2c8, 0x5a5660], glow: COURT.stone, bits: [COURT.plate, COURT.plateHi, 0x673318], dust: COURT.stone, falls: [1.7, 2.3, 2.34], gone: 3.7,
  apart: relieved,
};
/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === THRALL_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _a = new Vector3();
const _d = new Vector3();
const _v = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);

/** Stands the halberd straight up on its butt under his fist, `k` of the way there, `high` off the floor. */
function grounded(m, k, high = 0, from = null) {
  const { hand } = m.model.parts;
  const { weapon } = m.model.fighter;
  placeOf(hand.parent, m.model.root, _m);
  const e = _m.elements;
  const [a, b, c, d] = [e[1], e[5], e[9], e[13]];
  _q.setFromRotationMatrix(_m.extractRotation(_m)).invert().multiply(_r.setFromEuler(_e.set(0, 0.5, 0)));
  if (from) hand.quaternion.copy(from);
  hand.quaternion.slerp(_q, k);
  // It slides through his fist until its butt is on the floor.
  hand.position.copy(weapon.at);
  hand.updateMatrix();
  let low = Infinity;
  for (const v of weapon.tips) { _v.copy(v).applyMatrix4(hand.matrix); low = min(low, a * _v.x + b * _v.y + c * _v.z + d); }
  hand.position.addScaledVector(_v.set(a, b, c), ((0.012 + high - low) * k) / _v.lengthSq());
}

/* ------------------------------------------------------------ his visor and his candle ------------------------------------------------------------ */

/** He puts it up with a finger to see whether it is getting light. It never is, and it drops shut. */
function looks(m, dt, C) {
  const { model } = m;
  const p = model.parts;
  const u = C.into;
  const on = smooth(habitOf(m, 0));
  const open = on * seeks(u);
  const V = (m.visor ||= { x: 0, v: 0 });
  const jolt = clamp(C.hk || 0, 0, 1) * 0.3 + 0.03 * C.pace * C.run * max(0, sin(C.a * 2));
  p.visor.rotation.x = min(0, spring(V, -1.25 * open - jolt, 260, 17, dt));
  const has = on * ramp(...DAWN.hand, u) * (1 - ramp(...DAWN.away, u));
  if (!(has > 0.002)) return;
  // The rim of it, wherever it has got to.
  placeOf(p.visor, p.body, _m);
  reachTo(model, at(_a, -2.6, -4.6, 6.6).applyMatrix4(_m), smooth(has), -0.5, 2.4 * U);
}

/** He bends his head and takes the wick between finger and thumb. */
function trims(m, C) {
  const on = smooth(habitOf(m, 1)) * smooth(atWick(C.into));
  if (!(on > 0.002)) return;
  const p = m.model.parts;
  placeOf(p.candle, p.body, _m);
  const k = 1 - ramp(...WICK.pinch, C.into) + ramp(...WICK.lets, C.into);
  reachTo(m.model, at(_a, -1.6 - 1.6 * k, 6 + 1.2 * k, 0.6).applyMatrix4(_m), on, -0.7, 3.2 * U);
}

/** The flat of his hand down the sash, from his shoulder to where it is tied. */
function presses(m, C) {
  const u = C.into;
  const on = smooth(habitOf(m, 3)) * ramp(...PRESS.hand, u) * (1 - ramp(...PRESS.away, u));
  if (!(on > 0.002)) return;
  const k = smooth(ramp(...PRESS.runs, u));
  reachTo(m.model, at(_a, lerp(3.4, -5.4, k), lerp(11.2, 1.6, k), lerp(8.4, 6, k) + 0.8), smooth(on), -0.9, 2.2 * U);
}

/** The colours under the blade fly after it. */
function flies(m, dt) {
  const { ribbon } = m.model.parts;
  ribbon.parent.updateWorldMatrix(true, false);
  _v.setFromMatrixPosition(ribbon.matrixWorld);
  const was = (m.flown ||= _v.clone());
  const by = dt > 0 ? 0.1 / dt : 0;
  _d.set(clamp((was.x - _v.x) * by, -2, 2), -1, clamp((was.z - _v.z) * by, -2, 2));
  _d.y += clamp((was.y - _v.y) * by, -1, 2);
  was.copy(_v);
  hangsBy(ribbon, _d, soon(dt, 11));
}

/** How tall the flame is, from 0, out; it leans away from wherever he is going. */
function flame(m, k, dt) {
  const { light } = m.model.parts;
  const t = clock(m);
  light.visible = k > 0.03;
  const w = 0.5 + 0.5 * min(1.3, k);
  light.scale.set(w, max(0.02, k) * (1 + 0.1 * sin(t * 13.1) * sin(t * 4.7) + 0.05 * sin(t * 31)), w);
  _d.set((m.avx || 0) * 0.2 + 0.08 * sin(t * 3.1), -1, (m.avz || 0) * 0.2 + 0.08 * sin(t * 2.3 + 1));
  if (dt > 0) hangsBy(light, _d, soon(dt, 14));
}
const glows = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.1 * hot), k * (1 + 0.3 * hot));
function burns(m, dt, C, s, wind) {
  const u = C.into;
  const coil = s == null ? 0 : s < 0 ? ramp(-wind, -0.05, s) : 1 - ramp(0, 0.4, s);
  const F = (m.burning ||= { k: 1, flare: 0 });
  const out = habitOf(m, 1) * pinched(u);
  const flare = habitOf(m, 1) * ramp(WICK.lets[1], WICK.lets[1] + 0.03, u) * (1 - ramp(0.7, 0.8, u));
  const gust = 0.34 * clamp(C.hk || 0, 0, 1) + 0.16 * C.pace * C.run;
  F.k += (1 + 0.5 * coil + 0.55 * flare - 0.78 * out - gust - F.k) * soon(dt, 12);
  flame(m, F.k, dt);
  glows(m.model.fire, 0.92 + 0.14 * coil + 0.05 * sin(clock(m) * 9), coil);
}

const FLAKES = [0x673318, 0x8c4c25, 0x43200f];
const SPARKS = [0xfff3b0, 0xffc850, 0xff8a1e];
const WAXY = 0xeedcb0;
/** Wax off his helm, rust out of his joints, and sparks off the floor. */
function sheds(m, C, s, wind, blow) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const u = C.into;
  const falls = (o, x, y, z, c, R, r = 0.4) => { o.localToWorld(at(_v, x + (R() - 0.5) * r, y, z + (R() - 0.5) * r)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, -0.1, (R() - 0.5) * 0.3, c, 0.04 + R() * 0.04, 0.9, 6); };
  for (const { R } of monsterEvents(m, 'drips', 0.7, true)) falls(p.head, R() < 0.5 ? -4 : 2.2, 0.4, 4.4, WAXY, R);
  const flakes = (R) => FLAKES[(R() * 3) | 0];
  for (const { R } of monsterEvents(m, 'seized', 60, habitOf(m, 2) > 0.6 && (heave(u) > 0.5 || (u > FREE && u < FREE + 0.04)))) falls(p.elbowL, 0, 0, 0, flakes(R), R, 5);
  for (const { R } of monsterEvents(m, 'snuffs', 30, habitOf(m, 1) > 0.6 && u > WICK.lets[0] && u < WICK.lets[1] + 0.03)) { p.light.getWorldPosition(_v); g.fx.emit(_v.x, _v.y + 0.1, _v.z, (R() - 0.5) * 0.8, 0.8 + R(), (R() - 0.5) * 0.8, SPARKS[(R() * 3) | 0], 0.04 + R() * 0.03, 0.5, 2); }
  const knocked = habitOf(m, 3) > 0.6 && u > PRESS.knock[2];
  if (knocked && !m.knocked) { p.hand.localToWorld(at(_v, 0, -27, 0)); g.fx.dust?.(_v.x, m.y, _v.z, 7, 1.4, COURT.stone); }
  m.knocked = knocked;
  if (s == null) { m.struck = null; return; }
  for (const { R } of monsterEvents(m, 'creaks', 26, s < -0.1 && s > -wind)) falls(R() < 0.5 ? p.elbowR : p.elbowL, 0, 0, 0, flakes(R), R, 5);
  for (const { R } of monsterEvents(m, 'streams', 40, s > -0.16 && s < 0.14)) { p.light.getWorldPosition(_v); g.fx.emit(_v.x, _v.y + 0.1, _v.z, (R() - 0.5) * 0.4, 0.5 + R() * 0.6, (R() - 0.5) * 0.4, SPARKS[(R() * 3) | 0], 0.04 + R() * 0.04, 0.4, 1); }
  if (s < 0.035 || s > 0.3 || m.struck === m.stateN) return;
  m.struck = m.stateN;
  if (blow !== 'overhead') return;
  p.hand.localToWorld(at(_v, 0, 24.6, 11));
  g.fx.dust?.(_v.x, m.y, _v.z, 14, 2.6, COURT.stone);
  g.fx.burst?.(_v.x, m.y + 0.15, _v.z, SPARKS, 16, 4, 0.07, 0.4);
}

/* ------------------------------------------------------------ relieved ------------------------------------------------------------ */

/** When he is on his knees behind his halberd; when he looks up; when the candle has burnt down, and is out; and when the armour finds there is nobody in it. */
const END = { kneel: [0, 0.55], looks: [0.4, 0.8], burns: [0.5, 1.5], out: 1.55, bow: [1.5, 1.8], lets: 1.8 };
const turned = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
const KNEELS = {
  base: turned(0.04), body: turned(0.02), legL: turned(-0.1, 0, -0.1), legR: turned(-0.1, 0, 0.1), kneeL: turned(1.66), kneeR: turned(1.66), footL: turned(1.1), footR: turned(1.1),
  armL: turned(-0.9, 0.5, 0), armR: turned(-0.72, -0.3, 0.05), elbowL: turned(-1), elbowR: turned(-0.86),
};
/** `u` seconds from his death. `onHit(piece, how hard)`. */
function relieved(m, dt, u, side, onHit) {
  const { root, parts: p, walk: W, fighter: F, fire } = m.model;
  const { base } = F;
  const o = m.obj;
  const joints = { base, body: p.body, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.relieved ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), hand: p.hand.quaternion.clone(), head: [p.head.rotation.x, p.head.rotation.y, p.head.rotation.z], k: m.burning?.k ?? 1,
    balls: W.legs.flatMap((L) => [[L.knee, 0, 0.6 * U, 0.9 * U, 4.4 * U], [L.foot, 0, -2 * U, -2.6 * U, 0.9 * U], [L.foot, 0, -1.6 * U, 7.6 * U, 1.3 * U]]),
    lets: [
      { o: p.head, at: END.lets, v: [0.3 * side, 0.5, 0.9], spin: [3, 0.6, -1.4 * side], lie: 'roll', r: 5 * U, big: true, bounce: 0.34 },
      { o: p.hand, at: END.lets + 0.04, v: [0.3, 0, 0.35], spin: [0.8, 0, -1.2], lie: 'long', big: true, bounce: 0.2 },
      { o: p.capL, at: END.lets + 0.16, v: [-0.7, 0.3, 0.1], spin: [0, 1, 2.4], lie: 'top', bounce: 0.3 }, { o: p.capR, at: END.lets + 0.1, v: [0.7, 0.3, 0], spin: [0.6, 0, -2.6], lie: 'top', bounce: 0.3 },
      { o: p.armL, at: END.lets + 0.24, v: [-0.5, 0, 0.5], spin: [1.4, 0, 1], lie: 'long', bounce: 0.2 }, { o: p.armR, at: END.lets + 0.18, v: [0.6, 0, 0.3], spin: [1, 0, -1.2], lie: 'long', bounce: 0.2 },
      { o: p.body, at: END.lets + 0.3, v: [0, 0, 0.6], spin: [1.7, 0, 0.3 * side], lie: 'flat', big: true, bounce: 0.16 },
      { o: base, at: END.lets + 0.42, v: [-0.2 * side, 0, -0.1], spin: [0, 0, 0.9 * side], lie: 'side', big: true, bounce: 0.12, soft: [p.skirts, p.sash] },
    ],
  });
  const t = clock(m);
  const gone = m.boneFall?.all || [];
  const has = (i) => !gone[i]?.free;
  if (has(7)) {
    const kneel = ramp(...END.kneel, u) ** 1.3;
    for (const [k, j] of Object.entries(joints)) {
      if ((k === 'body' && !has(6)) || (k === 'armL' && !has(4)) || (k === 'armR' && !has(5))) continue;
      j.quaternion.copy(D.from[k]).slerp(KNEELS[k], kneel);
    }
    p.body.scale.setScalar(1);
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    base.position.set(lerp(D.at.x, F.at.x, kneel), lerp(D.at.y, F.at.y, kneel), lerp(D.at.z, F.at.z - 2 * U, kneel));
    const high = 9;
    base.position.y -= (high - under(o, D.balls, high)) * ramp(0, 0.12, u) + 0.004;
    base.position.y += 0.02 * sin(clamp((u - END.kneel[1]) / 0.12, 0, 1) * PI);
  }
  // He holds himself up by it, and looks for the sun.
  if (has(1)) { grounded(m, smooth(ramp(0.05, 0.42, u)), 0, D.hand); if (has(4)) holdOn(m, { down: 0, two: smooth(ramp(0.2, 0.5, u)) }); }
  const [up, bow] = [smooth(ramp(...END.looks, u)), smooth(ramp(...END.bow, u))];
  if (has(0)) p.head.rotation.set(lerp(lerp(D.head[0], -0.5, up), 0.5, bow), lerp(D.head[1], 0, up), lerp(D.head[2], 0, up));
  // The visor goes up of itself, and swings on its pins when the helm has done rolling.
  const V = (m.visor ||= { x: 0, v: 0 });
  p.visor.rotation.x = min(0, spring(V, has(0) ? -1.2 * up * (1 - bow) : -1.35, 90, 7, dt));
  for (const [cap, arm, i] of [[p.capL, p.armL, 2], [p.capR, p.armR, 3]]) if (has(i)) cap.quaternion.identity().slerp(arm.quaternion, 0.42);
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0, open: 0.06 });
  p.skirts.scale.set(1, lerp(1, 0.62, ramp(...END.kneel, u)), 1);
  o.updateWorldMatrix(true, true);

  const g = m.game;
  const pile = fallApart(m, u, D.lets, onHit);
  for (const [cloth, i] of [[p.sash, 7], [p.ribbon, 1]]) {
    hangsBy(cloth, _d.set(0, -1, 0), soon(dt, 12));
    if (!has(i)) layAlong(m, cloth);
  }

  /* Everything there was left in the candle, all at once. */
  const burnt = ramp(...END.burns, u);
  const tall = lerp(1, 0.16, burnt);
  for (const o of p.candle.children) if (o.isMesh) o.scale.set(1 + 0.3 * burnt, tall, 1 + 0.3 * burnt);
  p.light.position.y = THRALL_AT.flame[1] * U * tall;
  flame(m, u >= END.out ? 0 : lerp(D.k, 1.9, ramp(0.35, 0.7, u)) * (1 - 0.72 * ramp(1.1, END.out, u)), dt);
  glows(fire, max(0.03, 1 - ramp(END.out - 0.1, END.lets + 0.3, u)));
  if (!g?.fx?.emit) return pile;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  if (once('knees', END.kneel[1])) { p.hip.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 12, 2.2, COURT.stone); }
  for (const { R } of monsterEvents(m, 'runs', 26, burnt > 0 && burnt < 1)) { p.head.localToWorld(at(_v, (R() - 0.5) * 8, 2 + R() * 6, 3 + R() * 2)); g.fx.emit(_v.x, _v.y, _v.z, 0, -0.2, 0, WAXY, 0.05 + R() * 0.05, 0.8, 5); }
  for (const { R } of monsterEvents(m, 'smoke', 22, u > END.out && u < END.out + 1.2)) { p.candle.getWorldPosition(_v); g.fx.emit(_v.x, _v.y + 0.1, _v.z, 0.12 * sin(t * 5), 0.6 + R() * 0.4, 0.1 * cos(t * 4), [0x4a4648, 0x6a666a][(R() * 2) | 0], 0.06 + R() * 0.07, 1.2, -0.2); }
  return pile;
}

const LOOK = {
  unit: U, bones: THRALL_BONES, burns: true, fists: true, kind: THRALL_KIND, held: 'halberd', skirts: 'skirts', skirtTop: -2,
  weapon: { grip: 0.33, span: [0.09, 0.38], out: 0.4 }, hem: { stiff: 58, damp: 6, wide: 0.12 }, gait: { stride: 0.94, lift: 0.13 },
  extra(p, hang) {
    for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
      const mine = ([x, y, z]) => [x * s, y, z];
      p[`cap${k}`] = hang(p.body, mine(THRALL_AT.pauldron), `pauldron${k}`);
      p[`tas${k}`] = hang(p.hip, mine(THRALL_AT.tasset), `tasset${k}`);
    }
    p.visor = hang(p.head, THRALL_AT.visor, 'visor');
    p.candle = hang(p.head, THRALL_AT.candle, 'candle');
    p.light = hang(p.candle, THRALL_AT.flame, 'light');
    p.sash = hang(p.hip, SASH_AT, 'sash');
    p.ribbon = hang(p.hand, THRALL_AT.ribbon, 'ribbon');
  },
};
export function buildCourtThrall() {
  const model = buildMan(courtThrallForm(), LOOK);
  model.fire.toneMapped = false;
  const still = { model };
  grounded(still, 1);
  return model;
}
