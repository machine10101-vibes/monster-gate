import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { OGRE } from '../data/cyclopsKing.js';
import { clamp, glance, lerp, ramp, smooth, soon } from './beastMoves.js';
import { layAlong } from './boneFall.js';
import { CYC_U } from './cyclopsForm.js';
import { buildCyclops, close, dangle, hangings, watch } from './cyclopsRig.js';
import { clock, fade } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { BUTT, HERD_AT, herdmasterForm } from './herdmasterForm.js';
import { stance, swing } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { giveStaff, walkStaff } from './plantedStaff.js';

/**
 * How Brakk goes about it (his body is src/entities/herdmasterForm.js): slow and sure, the crook set down beside him at every other
 * step. He lets it run out through his fists and brings the iron down over his head, or lays it out level and fetches
 * whatever is there round into his arm; and there is a lamb in the pouch at his hip that would sooner he did not.
 */
const { sin, max, min, PI } = Math;
const U = CYC_U;

/** Rubbing to and fro, -1 to 1, while he is at it. */
const rub = (into, fast) => sin(into * fast) * ramp(0.26, 0.34, into) * (1 - ramp(0.66, 0.74, into));
/** The crook up off the floor and down again, twice; and the two times he calls. */
const knock = (into) => { const f = (into - 0.3) / 0.16; return f < 0 || f > 2 ? 0 : sin((f % 1) ** 0.6 * PI) ** 0.8; };
const call = (into) => max(ramp(0.28, 0.34, into) * (1 - ramp(0.42, 0.46, into)), ramp(0.54, 0.6, into) * (1 - ramp(0.68, 0.74, into)));

const CALM = stance({ lean: 0.08, twist: 0.04, turn: 0.03, crouch: 0.02, rx: 0.25, ry: 0.25, rz: 0.65, re: -1.71, rb: -1.64, ra: 0.05, rr: -0.79, lx: 0.27, ly: 0.32, lz: 0.62, le: -0.86, x0: -0.08, z0: 0.05, x1: 0.08, z1: -0.06, hx: 0.02 });
const UP = stance({ lean: 0.24, twist: 0.14, turn: 0.1, crouch: 0.1, rx: 0.02, ry: -0.06, rz: 0.88, re: -1.72, rb: -1.67, ra: -0.05, rr: -0.62, lx: -0.06, ly: -0.04, lz: 0.63, le: -1.04, x0: -0.1, z0: 0.2, x1: 0.1, z1: -0.2, hx: -0.06, hy: -0.1, jaw: 0.08 }, CALM);
/** How far up through his fists the crook goes as he strikes: he takes it by the foot. */
const SLIP = 7 * U;

export const HERD_KIND = {
  calm: CALM, up: UP,
  plain: ['overhead', 'side'],
  run: { lean: 0.32, crouch: 0.07 },
  habits: [
    // He scratches the lamb behind the ears; leans on the crook with his hip out; knocks it on the floor and counts what looks up; and calls them in, to one side and to the other.
    (C) => ({ lean: 0.22, twist: 0.1, hx: 0.24, hy: -0.42, hz: 0.1, lx: 0.04 + 0.05 * rub(C.into, 40), ly: -0.07, lz: 0.92, le: -2.02 + 0.07 * rub(C.into, 40), lw: 0.4 }),
    (C) => ({ lean: 0.26, roll: -0.12, twist: -0.06, side: 0.05, hx: 0.02, hz: -0.1 + 0.04 * sin(C.into * 9), rx: -0.4, ry: 0.04, rz: 1, re: -2.2, rb: -1.55, ra: -0.16, rr: -0.81, lx: 0.9, ly: 0.32, lz: 0.73, le: -1.33, x0: -0.16, z0: 0.16 }),
    (C) => { const k = knock(C.into); return { lean: 0.08 - 0.05 * k, hy: 0.5 * sin(C.into * 11), rx: 0.25 - 0.22 * k, ry: 0.25 + 0.05 * k, rz: 0.65 + 0.22 * k, re: -1.71 - 0.2 * k, rb: -1.6, ra: 0, rr: -0.6 }; },
    (C) => { const k = call(C.into); return { lean: 0.02 - 0.1 * k, twist: 0.35 * (C.into < 0.5 ? 1 : -1) * k, hx: -0.02 - 0.2 * k, hy: 0.3 * (C.into < 0.5 ? 1 : -1), jaw: 0.5 * k, lx: -0.87, ly: 0.85, lz: 0.47, le: -1.5 }; },
  ],
  blows: {
    overhead: [
      stance({ lean: -0.31, tip: 0.15, twist: 0.05, crouch: 0.2, two: 1, rx: -3.3, ry: -1, rz: -0.99, re: -0.08, rb: -2.32, ra: 0.77, rr: 0.58, ly: -1.2, hx: 0.1, jaw: 0.4 }, UP),
      stance({ lean: 0.72, tip: 0.05, twist: 0.17, crouch: 0.09, two: 1, rx: -0.47, ry: -0.43, rz: 0.06, re: -1.58, rb: 0.12, ra: -0.03, rr: 0.64, ly: 0.03, z0: 0.34, z1: -0.3, jaw: 0.5 }, UP), { swing: 0.17, late: 0.02, past: 0.03, hold: 0.36, back: 0.6 },
    ],
    side: [
      stance({ lean: 0.26, twist: 0.97, turn: 0.4, crouch: 0, two: 1, rx: -1.24, ry: 0.39, rz: 0.2, re: -0.08, rb: 0.22, ra: 1.48, rr: 1.87, ly: 0.4, hy: -0.7, tip: 0.3 }, UP),
      stance({ lean: 0.52, twist: -0.38, turn: -0.35, crouch: 0.14, two: 1, rx: -1.31, ry: -0.69, rz: 0.01, re: -1.19, rb: 0.08, ra: -0.65, rr: 1.83, ly: 0.6, z0: 0.26, z1: -0.3, hy: 0.36, jaw: 0.4, tip: 0.3 }, UP), { swing: 0.2, late: 0.04, past: 0.2, hold: 0.3, back: 0.6 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: -0.3, turn: -0.1, crouch: 0.08, rx: 0.9, ry: 0.44, rz: 0.22, re: -1.01, rb: -1.56, ra: 0.49, rr: -0.94, lx: -0.84, ly: 1.4, lz: 0.9, le: -1.46, z0: 0.18, z1: -0.28, hx: 0.16, jaw: 0.4 }, CALM),
  beat: { breaths: 1.3, every: 4.4, slouch: 0.08 },
  fall: { way: 1, flat: 0.61, knees: 0.6, down: 1.3, pose: (over, side) => ({ hx: lerp(0.3, -1.05, over), hy: side * 0.3 * over }), drop: { from: 0.1, to: [1.1, 0.5], turn: 0.5, over: PI / 2, long: 0.6 } },
  each(m, dt, C, s, wind, blow) {
    const [fb, lr] = hangings(m, dt, C);
    dangle(m, 'bell', dt, fb, lr, { out: 0.2 });
    const [pets, , knocks, calls] = [0, 1, 2, 3].map((n) => habitOf(m, n));
    watch(m, dt, C, s, wind, { hk: max(C.hk, m.state === 'stagger' ? 1 : 0), lid: 0.45 * pets + 0.6 * calls * call(C.into), at: pets > 0.4 ? [-0.5, 0.4] : null });
    // What the hook has hold of he hauls in, hand over hand.
    const struck = s != null && s > -wind;
    walkStaff(m, dt, { free: struck || m.state === 'stagger', slip: struck ? SLIP * (1 - 1.1 * ramp(0.1, 0.32, s)) : 0, lift: knocks * 0.2 * knock(C.into) });
    drapes(m, dt, fb, lr);
    rap(m, knocks > 0.5 ? knock(C.into) : 0);
    ride(m, dt, C, s, pets);
    landed(m, s, blow);
  },
  fallen(m, dt, u, { over, give }) {
    const { parts: p } = m.model;
    fade(m, dt);
    close(m, dt, u);
    const k = soon(dt, 8);
    // The fleece settles over him; the pouch is under him, and flat.
    p.pelt.rotation.x += (-0.3 * over - p.pelt.rotation.x) * k;
    p.pelt.rotation.z += (0 - p.pelt.rotation.z) * k;
    for (const o of p.pouch.children) if (o.isMesh) o.scale.z = lerp(1, 0.36, over);
    p.skirts.scale.y = 1 - 0.3 * give * (1 - over);
    p.pouch.rotation.z = -0.5 * over;
    for (const cap of ['L', 'R']) p[`cap${cap}`].quaternion.identity().slerp(p[`arm${cap}`].quaternion, lerp(0.36, 0.2, over));
    getOut(m, dt, u);
    if (over > 0.3) for (const o of [p.beard, p.bell, p.bells]) layAlong(m, o);
    if (u > 1.28 && !m.deadFlags?.thud && m.game?.fx) {
      (m.deadFlags ||= {}).thud = 1;
      p.body.localToWorld(_v.set(0, 0, 0));
      m.game.fx.dust?.(_v.x, m.y, _v.z, 16, 3, OGRE.dust);
    }
  },
};
/** How far over he has gone to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === HERD_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
const _v = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();

/** Hung on its joint so as to be plumb, whichever way up what it hangs from is; `k` of it. */
function plumb(m, key, o, dt, { x = 0, z = 0, k = 1, most = 9, ...how }) {
  _v.set(0, -1, 0).applyQuaternion(_q.setFromRotationMatrix(_m.extractRotation(placeOf(o.parent, m.obj, _m))).invert());
  swing(m, key, o, dt, { x: clamp(k * Math.atan2(-_v.z, -_v.y) + x, -most, most), z: clamp(k * Math.asin(clamp(_v.x, -1, 1)) + z, -most, most), ...how });
}
/** The fleece down his back, his plaits and the bells of the crook. */
function drapes(m, dt, fb, lr) {
  const p = m.model.parts;
  const lean = p.body.rotation.x + p.hip.rotation.x;
  swing(m, 'pelt', p.pelt, dt, { x: min(0.8 - lean, 0.02 - lean * 0.8 + max(0, fb) * 0.5), z: lr * 0.35, stiff: 34, damp: 6 });
  plumb(m, 'beard', p.beard, dt, { x: fb * 0.5, z: lr * 0.7, k: 0.8, most: 0.9, stiff: 60, damp: 5 });
  plumb(m, 'bells', p.bells, dt, { x: fb * 1.4, z: lr * 1.6, stiff: 90, damp: 2.4 });
}

/** The foot of the crook comes down on the floor. */
function rap(m, high) {
  if (high < 0.05 && m.rapped > 0.05) {
    m.model.parts.crook.localToWorld(_v.set(0, -BUTT * U, 0));
    m.game?.fx?.dust?.(_v.x, m.y, _v.z, 6, 1.3, OGRE.dust);
  }
  m.rapped = high;
}
/** The hook goes into the floor, and ploughs it up as he hauls it home. */
function landed(m, s, blow) {
  const g = m.game;
  if (!g?.fx || s == null || s < 0.02 || s > 0.46 || blow !== 'overhead') return;
  m.model.parts.crook.localToWorld(_v.set(0, 24 * U, 10 * U));
  if (m.thumped !== m.stateN && s < 0.3) {
    m.thumped = m.stateN;
    g.fx.dust?.(_v.x, m.y, _v.z, 12, 2.2, OGRE.dust);
    g.fx.burst?.(_v.x, m.y + 0.2, _v.z, [OGRE.rock, OGRE.rockHi, OGRE.dust, 0xffd9a0], 16, 3.8, 0.1, 0.7);
  }
  for (const { R } of monsterEvents(m, 'ploughs', 22, s > 0.1)) g.fx.dust?.(_v.x + (R() - 0.5) * 0.5, m.y, _v.z + (R() - 0.5) * 0.3, 2, 1 + R(), OGRE.dust);
}

/** How the lamb sits in the pouch: its middle, about the pouch, how far it is reared up, and how its head is held to look out level. */
const SEAT = [-0.2, -0.2, 0.2];
const REARED = [-1.15, -0.55, 0, 'YXZ'];
const PERCH = 0.95;
const BIG = 1.35;
/** The lamb: up over the rim of the pouch and looking about it, or down in it until this is over; `pets`: he is scratching its head. */
function ride(m, dt, C, s, pets) {
  const p = m.model.parts;
  const S = (m.lamb ||= { up: 1, look: [0, 0] });
  const calmly = /^(idle|wander)$/.test(m.state || 'idle');
  S.up += ((s != null || C.hk > 0.1 ? 0 : calmly ? 1 : 0.55) - S.up) * soon(dt, s != null ? 9 : 2.2);
  const t = clock(m);
  const g = glance(m, t + 40, 3.1);
  p.lamb.position.set(...SEAT).multiplyScalar(U);
  p.lamb.position.y += (lerp(-5.4, 0, smooth(clamp(S.up, 0, 1))) + 0.4 * pets + C.pace * 0.4 * max(0, sin(C.a * 2 - 0.5))) * U;
  const k = soon(dt, 9);
  [lerp(-0.1 * g.high, -0.35 + 0.08 * sin(t * 9), pets), lerp(g.yaw * 0.9, 0.5, pets)].forEach((v, i) => { S.look[i] += (v - S.look[i]) * k; });
  p.lambHead.rotation.set(PERCH + 0.08 * sin(t * 2.1) + S.look[0], S.look[1], 0.2 * S.look[1] + 0.25 * pets);
}

/** Where it goes when he goes down, in metres of the model: [when, x, z]. Out from under him, off, and back to his head. */
const ROUTE = [[0.5], [0.92, -0.86, 0.66], [1.5, -1.36, 1.12], [2.3, -1.42, 1.16], [3.7, -0.98, 1.2], [4.6, -0.98, 1.2]];
const HIGH = 6.2 * BIG * U;
/** It leaps out of the pouch, runs, thinks better of it, comes back and lies down by him. */
function getOut(m, dt, u) {
  const { lamb, lambHead, lambLegs, pouch } = m.model.parts;
  if (u < ROUTE[0][0]) return;
  const S = (m.strayed ||= {});
  if (!S.from) {
    S.from = placeOf(lamb, m.obj, new Matrix4()).clone();
    [S.p, S.q] = [new Vector3(), new Quaternion()];
    S.from.decompose(S.p, S.q, new Vector3());
    S.yaw = -0.9;
    S.legs = 0;
  }
  const i = max(1, ROUTE.findIndex(([at]) => u < at) < 0 ? ROUTE.length - 1 : ROUTE.findIndex(([at]) => u < at));
  // His head lies to one side or to the other; it comes back to where that is.
  const by = (n) => (n > 3 && (m.deadSide || 1) < 0 ? 0.42 : 0);
  const [t0, x0 = S.p.x, z0 = S.p.z] = ROUTE[i - 1];
  const [t1, x1, z1] = [ROUTE[i][0], ROUTE[i][1] + by(i), ROUTE[i][2]];
  const f = clamp((u - t0) / (t1 - t0), 0, 1);
  const leap = i === 1 ? f : 1;
  const e = i === 1 ? f : smooth(f);
  const from = x0 + by(i - 1);
  const going = Math.hypot(x1 - from, z1 - z0) * (f < 1 ? 1 : 0) / (t1 - t0);
  // It faces the way it goes; when it stands, it looks round for him.
  const to = going > 0.12 ? Math.atan2(x1 - from, z1 - z0) : u > 3.7 ? 0.9 : 1.9;
  S.yaw += Math.atan2(sin(to - S.yaw), Math.cos(to - S.yaw)) * soon(dt, 8);
  S.legs += dt * going * 17;
  const down = ramp(3.9, 4.5, u);
  const run = clamp(going * 1.6, 0, 1) * (i > 1 ? 1 : 0);
  const at = _v.set(lerp(from, x1, e), 0, lerp(z0, z1, e));
  at.y = lerp(i === 1 ? S.p.y : HIGH, HIGH - down * 3 * BIG * U, leap) + (i === 1 ? 0.55 * sin(f * PI) : 0.05 * run * max(0, sin(S.legs * 2)));
  _q.setFromEuler(_e.set(0.1 * run * sin(S.legs * 2), S.yaw, 0));
  _q.copy(_r.copy(S.q).slerp(_q, smooth(leap)));
  const M = _w.compose(at, _q, _one.setScalar(BIG)).premultiply(placeOf(pouch, m.obj, _m).invert());
  M.decompose(lamb.position, lamb.quaternion, lamb.scale);
  lambLegs.forEach((o, n) => {
    const swung = 0.75 * run * sin(S.legs * 2 + (n === 0 || n === 3 ? 0 : PI));
    const tucked = n < 2 ? -1.35 : 1.35;
    o.rotation.x += (lerp(i === 1 ? (n < 2 ? -0.9 : 0.9) : swung, tucked, down) - o.rotation.x) * soon(dt, 26);
  });
  const back = going > 0.12 ? 0 : 1;
  lambHead.rotation.x += (lerp(-0.1, 0.3, down) - lambHead.rotation.x) * soon(dt, 7);
  lambHead.rotation.y += ((u > 3.6 ? 0.55 : back * 0.5) - lambHead.rotation.y) * soon(dt, 7);
  lambHead.rotation.z += (0 - lambHead.rotation.z) * soon(dt, 7);
}
const _w = new Matrix4();
const _one = new Vector3();

const LOOK = {
  kind: HERD_KIND, at: HERD_AT, held: 'haft', skirts: 'skirts', skirtTop: -1, edge: HERD_AT.crook, hem: { stiff: 60, damp: 7, wide: 0.2 },
  weapon: { grip: -0.3, palm: 0.02, out: 0.8, slide: 0.6 },
  cloths: { pelt: { top: -3, wide: 0.3, stiff: 40, damp: 6, behind: true } },
  extra(p, hang) {
    p.crook = hang(p.hand, [0, 0, 0], 'crook');
    p.bells = hang(p.crook, HERD_AT.bells, 'bells');
    p.pelt = hang(p.body, HERD_AT.pelt, 'pelt');
    for (const [k, s] of [['L', -1], ['R', 1]]) p[`cap${k}`] = hang(p.body, [s * 10.4, 12.6, 0], `cap${k}`);
    p.beard = hang(p.jaw, HERD_AT.beard, 'beard');
    p.bell = hang(p.hip, HERD_AT.bell, 'bell');
    p.pouch = hang(p.hip, HERD_AT.pouch, 'pouch');
    p.lamb = hang(p.pouch, SEAT, 'lamb');
    p.lamb.scale.setScalar(BIG);
    p.lamb.rotation.set(...REARED);
    p.lambHead = hang(p.lamb, HERD_AT.lamb.head, 'lambHead');
    p.lambHead.rotation.x = PERCH;
    p.lambLegs = HERD_AT.lamb.legs.map((at) => hang(p.lamb, at, 'lambLeg'));
    p.lambLegs.forEach((o, i) => { o.rotation.x = i < 2 ? 0.15 : 0.9; });
  },
};
export function buildHerdmaster() {
  const model = buildCyclops(herdmasterForm(), LOOK);
  // The arm goes with the crook, and the crook goes with him.
  model.fighter.carry = 0.55;
  giveStaff(model, { rig: model.parts.crook, butt: (BUTT + 0.8) * U });
  return model;
}
