import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../../beastMoves.js';
import { clock } from '../../elfRig.js';
import { placeOf } from '../../fighterMoves.js';
import { handTo, layHand, placed } from '../../handTo.js';
import { buildMan, stance } from '../../man.js';
import { monsterEvents } from '../../monsterDice.js';
import { letFall } from '../letFall.js';
import { BOARD, QUILL, SCRIBE_BONES as B, SCRIBE_U as U, SPECS, scribeForm } from '../scribeForm.js';

/**
 * How a Blotted Scribe goes about it (the body is src/entities/grand/scribeForm.js). It does not walk, it runs, as ink does, with the habit on top. What it is about to do to
 * you it writes down first: the quill goes into the well on its board, and is flicked at you over the shoulder; or rules you off, low, from one side to the other; or it is the
 * whole sleeve that is emptied. Then it makes a note of that. Left alone it gets on with the page; dips, and watches the drop until it falls; puts its spectacles back up,
 * which slide, there being no nose; and finds a mistake. Struck down it runs out of its clothes, and the spectacles are the last to hear.
 */
const { max, min, PI, sin } = Math;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };

/** Bent over the board, the quill at rest along his arm with its feather up behind him. */
const CALM = stance({ lean: 0.18, twist: 0.06, turn: 0, crouch: 0.01, rx: -0.5, ry: 0, rz: 0.42, re: -1.3, rb: 0.5, ra: 0.1, rr: 0, lx: -0.5, ly: 0.3, lz: 0.3, le: -1.2, sy: -0.3, x0: 0, z0: 0.03, x1: 0, z1: -0.03, hx: 0.2, hy: 0 });
const UP = stance({ lean: 0.1, twist: 0.3, turn: 0.16, crouch: 0.02, rx: -0.75, ry: 0, rz: 0.6, re: -1.3, rb: -0.5, ra: 0.2, rr: 0, lx: -0.6, ly: 0.3, lz: 0.3, le: -1.2, sy: -0.3, x0: -0.01, z0: 0.06, x1: 0.01, z1: -0.06, hx: 0 }, CALM);
const FLUNG = { swing: 0.13, late: 0.01, past: 0.14, hold: 0.34, back: 0.76 };

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

const notes = within(0.06, 0.16, 0.86, 0.95);
const dips = within(0.1, 0.2, 0.3, 0.36);
const looks = within(0.34, 0.46, 0.72, 0.84);
/** When it lets go of the quill. */
export const DROP = 0.64;
const slides = (u) => ramp(0.06, 0.42, u) * (1 - ramp(0.56, 0.66, u));
const pushes = within(0.44, 0.55, 0.68, 0.8);
const finds = within(0.06, 0.18, 0.84, 0.95);
const strikes = within(0.44, 0.5, 0.66, 0.72);

export const SCRIBE_KIND = {
  calm: CALM, up: UP, shots: ['flicks', 'rules', 'sleeve'],
  run: { lean: 0.36, hx: -0.2, crouch: 0.03, rx: 0.1, rz: 0.6, re: -0.9, rb: -0.3 },
  habits: [
    ({ into: u }) => { const k = notes(u); return blend(k, CALM, { lean: 0.26, hx: 0.34, hy: 0.16 - 0.3 * (u * 5 % 1), hz: 0.06 * sin(u * 24) }); },
    ({ into: u }) => { const [k, e] = [dips(u), looks(u)]; return blend(max(k, e), CALM, { lean: lerp(0.2, 0.02, e), twist: lerp(0, 0.2, e), rx: -1.5, rz: 0.3, re: -0.9, rb: 0.72, ra: 0, hx: lerp(0.32, -0.02 + 0.3 * ramp(DROP, DROP + 0.05, u), e), hy: -0.24 * e, hz: 0.2 * e }); },
    ({ into: u }) => { const [k, s] = [pushes(u), slides(u)]; return blend(max(k, s), CALM, { lean: 0.08 - 0.06 * k, hx: lerp(0.34, -0.1, ramp(0.54, 0.66, u)), lx: -1.6, ly: 0.3, lz: 0.2, le: -1.5 }); },
    ({ into: u }) => { const [k, x] = [finds(u), ramp(0.3, 0.42, u)]; return blend(k, CALM, { lean: lerp(0.5, 0.24, x), hx: lerp(0.5, 0.3, x), hy: 0.34 * sin(u * 75) * x * (1 - ramp(0.44, 0.5, u)), hz: 0.1 }); },
  ],
  blows: {
    // Over the shoulder, and off the end of the nib.
    flicks: [
      stance({ lean: -0.16, twist: 0.7, turn: 0.4, crouch: 0.03, fwd: -0.06, rx: -2.5, ry: 0, rz: 0.5, re: -0.9, rb: -2.5, ra: 0.1, rr: 0, lx: -1.3, lz: 0.2, le: -0.3, sy: -0.2, x0: 0, z0: 0.1, x1: 0, z1: -0.1, hx: 0.06, hy: 0.4 }, UP),
      stance({ lean: 0.44, tip: 0.06, twist: -0.44, turn: -0.2, crouch: 0.05, fwd: 0.1, rx: -1.25, ry: 0, rz: 0.1, re: -0.1, rb: 0.2, ra: -0.1, rr: 0, lx: 0.4, lz: 0.7, le: -0.7, sy: -0.3, x0: 0, z0: 0.16, x1: 0, z1: -0.14, hx: -0.16, hy: 0.24 }, UP), FLUNG,
    ],
    // Low, from the one side to the other, with a straight back: a line under you.
    rules: [
      stance({ lean: 0.3, twist: -0.95, turn: -0.4, crouch: 0.08, rx: -0.9, ry: 0.4, rz: -0.5, re: -0.9, rb: 0.3, ra: -1.2, rr: 0.6, lx: 0.1, lz: 0.9, le: -0.9, sy: -0.2, x0: 0, z0: -0.1, x1: 0, z1: 0.1, hx: -0.06, hy: 0.6 }, UP),
      stance({ lean: 0.34, twist: 0.6, turn: 0.34, crouch: 0.08, fwd: 0.06, rx: -0.85, ry: 0, rz: 0.55, re: -0.08, rb: 0.24, ra: 0.5, rr: 0.6, lx: 0.3, lz: 0.9, le: -0.7, sy: -0.4, x0: 0, z0: -0.1, x1: 0, z1: 0.14, hx: -0.1, hy: -0.3 }, UP), FLUNG,
    ],
    // Nothing so fine as a quill: all that there is in the one sleeve.
    sleeve: [
      stance({ lean: 0.06, twist: -0.8, turn: -0.4, crouch: 0.06, fwd: -0.08, rx: -0.9, rz: 0.9, re: -0.6, rb: -0.7, ra: 0.4, lx: 0.9, ly: 0, lz: 0.7, le: -0.3, sy: 0, x0: 0, z0: -0.1, x1: 0, z1: 0.1, hx: 0, hy: 0.5, hz: 0.2 }, UP),
      stance({ lean: 0.36, tip: 0.08, twist: 0.66, turn: 0.3, crouch: 0.04, fwd: 0.12, rx: 0.5, rz: 0.9, re: -0.6, rb: -0.4, ra: 0.6, lx: -1.6, ly: 0, lz: 0.06, le: -0.04, sy: 0, x0: 0, z0: 0.16, x1: 0, z1: -0.14, hx: -0.14, hy: -0.4 }, UP), FLUNG,
    ],
  },
  stagger: stance({ lean: -0.2, twist: -0.3, turn: -0.1, crouch: 0.06, rx: -1.1, rz: 1.1, re: -0.6, rb: -0.9, ra: 0.5, lx: -1.1, lz: 1.1, le: -0.6, sy: -0.6, x0: 0, z0: 0.06, x1: 0, z1: -0.1, hx: -0.2, hy: 0.4, hz: 0.24 }, CALM),
  beat: { breaths: 2.2, every: 6, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const S = own(m);
    const u = C.into ?? 0;
    const does = SCRIBE_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
    if (s != null) S.last = blow;
    pens(m, s, wind, blow, does, u);
    glasses(m, dt, does, u, s);
    balls(m, s, wind, blow);
    drips(m, C, s, does, u);
  },
  fall: { first: 99, down: 1.15, gone: 2.9, drop: null },
  sees: (m, dt, u) => runsOut(m, dt, u),
};
const own = (m) => (m.ink ||= { last: 'flicks', at: new Vector3(), slip: 0 });
const [_a, _d, _p, _v] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const _m = new Matrix4();
const [_q, _r] = [new Quaternion(), new Quaternion()];
const Y = new Vector3(0, 1, 0);

/** The nib on a place on his board, `w` of the way: the quill leans off to his right, and he has it lower down for that. */
const LOWER = 7;
function writes(m, x, y, z, w) {
  if (!(w > 0.002)) return;
  const { root, parts: p } = m.model;
  const k = smooth(w);
  placed(m, p.board, _a, x * U, y * U, z * U);
  _d.set(-0.5, -0.82, 0.14).normalize();
  _v.copy(_a).addScaledVector(_d, -(QUILL.nib - LOWER) * U);
  _q.setFromUnitVectors(Y, _d);
  layHand(m, 'R', _p.copy(_v), _a.set(-0.72, 0.24, 0.62), _d.clone().cross(_a).negate().normalize(), k, 0, 0.7);
  _r.setFromRotationMatrix(_m.extractRotation(placeOf(p.elbowR, root, _m))).invert();
  p.hand.quaternion.slerp(_r.multiply(_q), k);
  p.hand.position.addScaledVector(_a.set(0, 1, 0).applyQuaternion(p.hand.quaternion), -LOWER * U * k);
}
/** Where on the page he has got to: five lines, left to right, and up in between. */
function lineAt(u) { const n = (u * 6) % 1; return [-3.9 + 5.6 * min(1, n / 0.85), 0.95 + 0.9 * ramp(0.85, 0.92, n) + 0.2 * Math.abs(sin(u * 260)), 2.4 + ((u * 6) | 0) * 0.75]; }
function pens(m, s, wind, blow, does, u) {
  const p = m.model.parts;
  const [wx, wy, wz] = BOARD.well;
  p.hand.position.set(0, -B.grip * U, 0);
  writes(m, ...lineAt(u), does[0] * notes(u));
  writes(m, wx, wy, wz, does[1] * dips(u));
  const x = ramp(0.46, 0.68, u);
  writes(m, -1.2 + 3 * sin(x * PI * 5), 1, 4 + 2 * sin(x * PI * 2.5), does[3] * strikes(u));
  if (s != null) {
    if (blow !== 'sleeve') writes(m, wx, wy, wz, within(-wind, -wind * 0.72, -wind * 0.66, -wind * 0.42)(s));
    // And that is put down, too.
    writes(m, -3.4 + 3 * ramp(0.6, 0.92, s), 1, 5.4, within(0.44, 0.6, 0.92, 1.04)(s));
  }
  // His other hand is for the board; and for his spectacles.
  const busy = s != null ? 1 - ramp(0.4, 0.6, s) : 0;
  const up = does[2] * pushes(u);
  handTo(m, 'L', placed(m, p.board, _a, -BOARD.wide * U, 0.2 * U, 4.6 * U), (1 - busy) * (1 - up) * (1 - clamp(m.fighting?.sp.lz - 0.75 || 0, 0, 0.2) * 5) * 0.96, 0.4, 2.4 * U);
  if (up > 0.002) layHand(m, 'L', placed(m, p.specs, _a, -0.5 * U, -0.9 * U, 1.1 * U), _d.set(0.55, 0.62, -0.55), _p.set(0, 0.2, -1), smooth(up), 3.4 * U, 0.7);
}
/** They do not stay up of themselves; and a blow does not help. */
function glasses(m, dt, does, u, s) {
  const S = own(m);
  const { specs } = m.model.parts;
  const jolt = s != null ? 0.5 * ramp(-0.05, 0.05, s) * (1 - ramp(0.5, 0.8, s)) : 0;
  S.slip += (max(does[2] * slides(u), jolt) - S.slip) * soon(dt, 12);
  specs.position.set(SPECS[0] * U, (SPECS[1] - 2.9 * S.slip) * U, (SPECS[2] + 0.5 * S.slip) * U);
  specs.rotation.set(0.5 * S.slip, 0, 0.06 - 0.22 * S.slip);
  m.model.fire.color.setScalar(0.86 + 0.1 * sin(clock(m) * 1.7) + (s != null && s < 0 ? 0.3 * ramp(-0.6, 0, s) : 0));
}
/** What is to be flung: at the nib, or in the hand of that sleeve; and how much there is of it. */
function balls(m, s, wind, blow) {
  const S = own(m);
  const { ball, gun, hand, handL } = m.model.parts;
  if ((blow || S.last) === 'sleeve') placed(m, handL, _a, 0, -4.4 * U, 0); else placed(m, hand, _a, 0, QUILL.nib * U, 0);
  gun.position.copy(_a);
  S.at.copy(_a);
  const k = s != null && s < 0.02 ? ramp(-wind * 0.5, -0.1, s) : 0;
  ball.visible = k > 0.03;
  if (!ball.visible) return;
  ball.position.copy(_a);
  ball.scale.setScalar(0.8 * k * (1 + 0.08 * sin(clock(m) * 27)));
  ball.rotation.set(-PI / 2 + 0.3 * sin(clock(m) * 9), 0, 0);
}
const DROPS = [0x1a1c2c, 0x0c0c16, 0x3e4468];
function drips(m, C, s, does, u) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const at = (o, x, y, z) => o.localToWorld(_v.set(x * U, y * U, z * U));
  const falls = (n) => g.fx.emit(_v.x, _v.y, _v.z, 0, -0.2, 0, DROPS[n], 0.05, 0.6, 7);
  for (const { R } of monsterEvents(m, 'drips', 5 + 6 * C.pace)) {
    const k = R();
    if (k < 0.3) at(p.handL, 0, -4, (R() - 0.5) * 2); else if (k < 0.5) at(p.elbowL, 0.2, -11, -3.2); else if (k < 0.7) at(p.elbowR, 0.2, -11, -3.2); else at(p.head, (R() - 0.5) * 3, -2, 4.4);
    falls((R() * 3) | 0);
  }
  // Where it has been.
  for (const { R } of monsterEvents(m, 'trail', 9 * C.pace)) { const a = R() * PI * 2; g.fx.emit(m.x + 0.3 * sin(a), m.y + 0.05, m.z + 0.3 * Math.cos(a), 0, 0.1, 0, DROPS[(R() * 3) | 0], 0.09, 1.4, 0); }
  const fell = does[1] > 0.6 && u > DROP;
  if (fell && !m.fell) { at(p.hand, 0, QUILL.nib, 0); falls(0); g.audio?.tone?.(660, 0.07, 'sine', 0.03, 320); }
  m.fell = fell;
  for (const { R } of monsterEvents(m, 'scratch', 7, does[0] * notes(u) > 0.9 || does[3] * strikes(u) > 0.9)) g.audio?.tone?.(2100 + 500 * R(), 0.03, 'square', 0.006, -300);
  if (s == null || s < 0 || s > 0.3 || m.sentN === m.stateN) return;
  m.sentN = m.stateN;
  p.gun.getWorldPosition(_v);
  g.fx.burst?.(_v.x, _v.y, _v.z, DROPS, 18, 3.4, 0.08, 0.5);
}

/** He goes down inside his habit, and the habit after him; his quill is laid by; and then there is only the pool, and a pair of spectacles looking up out of it. */
function runsOut(m, dt, u) {
  const { parts: p, fighter: F } = m.model;
  const g = m.game;
  const k = soon(dt, 9);
  const end = (m.inkEnd ||= {});
  const once = (key, when) => u >= when && !end[key] && (end[key] = true);
  p.ball.visible = false;
  letFall(m, 'quill', p.hand, u, { from: 0.1, long: 0.62, to: [0.8, 0.05, 0.3], turn: [PI / 2, 0.5, 0], over: 0.25, rock: 0.05 });
  letFall(m, 'board', p.board, u, { from: 0.22, long: 0.5, to: [-0.25, 0.04, 0.55], turn: [0, 0.34, 0], over: 0.12, rock: 0.2 });
  if (letFall(m, 'specs', p.specs, u, { from: 0.3, long: 1, to: [0.06, 0.14, 0.34], turn: [-1.3, -0.2, 0], over: 0.26, rock: 0.24 }) && once('specs', 0)) g?.audio?.tone?.(1480, 0.14, 'triangle', 0.05, -200);
  const go = (o, x, y, z) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };
  // An arm up, as it closes over him.
  const up = 1 - ramp(0.5, 0.95, u);
  go(p.body, 0.1, 0, 0.05);
  go(p.head, lerp(0.5, -0.5, up), 0.3 * up, 0.2);
  go(p.armL, -2.7 * up, 0, lerp(-1.2, -0.3, up));
  go(p.elbowL, -0.3, 0, 0);
  go(p.armR, -0.3, 0, 1.0);
  go(p.elbowR, -0.4, 0, 0);
  const w = smooth(ramp(0.32, 1.1, u));
  const tall = lerp(1, 0.07, w);
  const b = F.base;
  b.rotation.set(0, 0, 0);
  b.scale.set(1 + 0.35 * w, tall, 1 + 0.35 * w);
  b.position.x += (F.at.x - b.position.x) * k;
  b.position.z += (F.at.z - b.position.z) * k;
  b.position.y += ((B.hip * U + 0.02) * tall - b.position.y) * (w > 0 ? 1 : k);
  p.pool.visible = u > 0.12;
  const wide = ramp(0.12, 1.3, u);
  p.pool.scale.set(0.2 + 0.95 * smooth(wide), 1, 0.2 + 0.95 * smooth(wide));
  m.model.fire.color.setScalar(max(0.1, (1 - ramp(1.9, 2.7, u)) * (ramp(1.55, 1.6, u) * (1 - ramp(1.66, 1.7, u)) > 0.4 ? 0.2 : 0.95)));
  for (const { R } of monsterEvents(m, 'runs', 46, u > 0.15 && u < 1.1)) { const a = R() * PI * 2; const r = 0.2 + 0.4 * R(); g?.fx?.emit?.(m.x + r * sin(a), m.y + 1.5 * tall * R() + 0.1, m.z + r * Math.cos(a), 1.2 * sin(a), 0.4, 1.2 * Math.cos(a), DROPS[(R() * 3) | 0], 0.09, 0.6, 7); }
  for (const { R } of monsterEvents(m, 'bubbles', 9, u > 1.1 && u < 2.3)) { const a = R() * PI * 2; g?.fx?.emit?.(m.x + 0.3 * sin(a), m.y + 0.06, m.z + 0.3 * Math.cos(a), 0, 0.5, 0, 0x3e4468, 0.06, 0.3, 2); }
  if (once('splash', 1)) { g?.fx?.burst?.(m.x, m.y + 0.12, m.z, DROPS, 20, 2.6, 0.09, 0.6); g?.audio?.tone?.(150, 0.3, 'sine', 0.08, -70); }
}

export function buildInkscribe() {
  const model = buildMan(scribeForm(), {
    unit: U, bones: B, burns: true, fists: true, kind: SCRIBE_KIND, held: 'quill', skirts: 'skirts', skirtTop: -1,
    weapon: { grip: 0.1 }, hem: { stiff: 46, damp: 6, wide: 0.16, long: true }, gait: { stride: 0.7, lift: 0.05, wide: 0, swing: 0.1 },
    extra(p, hang) {
      p.board = hang(p.body, BOARD.at, 'board');
      p.board.rotation.x = BOARD.tilt;
      p.strap = hang(p.body, [0, 0, 0], 'strap');
      p.specs = hang(p.head, SPECS, 'specs');
      p.ball = hang(p.hip.parent, [0, 40, 14], 'gout');
      p.pool = hang(p.hip.parent, [0, 0.4, 0], 'pool');
      p.ball.visible = p.pool.visible = false;
      p.gun = hang(p.hip.parent, [0, 40, 14], null);
      p.gun.userData.muzzle = [0, 0, 0];
    },
  });
  model.fire.toneMapped = false;
  const still = { model, obj: model.root, t: 0, phase: 0, avx: 0, avz: 0, yaw: 0, fighting: { sp: CALM, sag: { x: 0 } } };
  for (let i = 0; i < 3; i++) SCRIBE_KIND.each(still, 0.1, { into: 0, hk: 0, pace: 0, run: 0, a: 0 }, null, 0.8, null);
  return model;
}
