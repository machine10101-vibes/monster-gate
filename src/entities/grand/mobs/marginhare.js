import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../../beastMoves.js';
import { clock, leap } from '../../elfRig.js';
import { placeOf } from '../../fighterMoves.js';
import { handTo, placed } from '../../handTo.js';
import { buildMan, drift, stance, swing } from '../../man.js';
import { monsterEvents } from '../../monsterDice.js';
import { AXE, EAR, HARE_BONES as B, HARE_U as U, HORN, SHELL, hareForm } from '../hareForm.js';
import { letFall } from '../letFall.js';

/**
 * How a Marginal Hare goes about it (its body is src/entities/grand/hareForm.js). In the margin it is always the hare that has the axe, and it has never got over how good that
 * is. It does not run, it bounds. The axe comes round low, from behind its haunch; or you have the snail's house in the teeth; or it is right up off the floor with the axe
 * over its ears, and cannot stop. Left alone it blows its horn, though it has not caught anybody; raps on the shell, to hear whether there is still nobody in; sits up, and
 * one ear goes round and then the other; and has a little dance. Struck down it goes over backwards with its feet in the air, as they do when they are drawn dead.
 */
const { abs, max, min, PI, sin } = Math;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };

/** On its haunches: knees well bent, its back round, and the axe over its shoulder. */
const CALM = stance({ lean: 0.2, twist: -0.05, turn: -0.03, crouch: 0.07, rx: -0.4, ry: 0, rz: 0.55, re: -1.6, rb: -1.9, ra: 0.5, rr: 0, lx: -0.5, ly: 0.1, lz: 0.5, le: -1.15, sy: -0.3, sp: 0, sr: 0, x0: -0.02, z0: 0.05, x1: 0.02, z1: -0.04, hx: -0.06 });
const UP = stance({ lean: 0.36, twist: 0.36, turn: 0.18, crouch: 0.09, rx: -0.5, ry: 0, rz: 0.7, re: -1.5, rb: -1.2, ra: 0.3, rr: 0, lx: -1.05, ly: 0.2, lz: 0.4, le: -0.95, sy: -0.1, sp: 0, sr: 0, x0: -0.05, z0: 0.12, x1: 0.06, z1: -0.12, hx: -0.1 }, CALM);

/* ------------------------------ what it gets up to, by how far into it it is, 0 to 1 ------------------------------ */

const blows = within(0.12, 0.3, 0.8, 0.94);
const puffs = (u) => ramp(0.38, 0.44, u) * (1 - ramp(0.72, 0.76, u));
/** One, two, on the shell with the butt of the axe; and an ear to it. */
export const RAPS = [0.28, 0.38];
const raps = within(0.08, 0.2, 0.42, 0.54);
const rap = (u) => RAPS.reduce((k, a) => max(k, ramp(a - 0.05, a, u) * (1 - ramp(a, a + 0.04, u))), 0);
const listens = within(0.46, 0.6, 0.84, 0.95);
const sits = within(0.1, 0.24, 0.84, 0.96);
const dances = within(0.06, 0.14, 0.86, 0.94);
const STEPS = 7;
const hopAt = (u) => abs(sin(u * PI * STEPS));

export const HARE_KIND = {
  calm: CALM, up: UP, plain: ['side', 'lunge', 'overhead'],
  run: { lean: 0.66, crouch: 0.1, rx: 0.1, rz: 0.6, re: -1.3, rb: -1.5, ra: 0.5, lx: -0.5, lz: 0.6, le: -1.2, sy: -0.5, hx: -0.4 },
  habits: [
    ({ into: u }) => { const [k, b] = [blows(u), puffs(u)]; return blend(k, CALM, { lean: 0.2 - 0.34 * b, hx: 0.06 - 0.26 * b, crouch: 0.07 - 0.04 * b, lx: -1.2, lz: 0.2, le: -1.4, sy: -2.8, sp: 0, twist: -0.1 }); },
    ({ into: u }) => { const [k, h] = [raps(u), listens(u)]; const o = blend(k, CALM, { lx: -0.8, ly: 0.3, lz: 0.1, le: -1.2, sy: 0, hx: 0.3, hy: -0.2, rb: -1.5, ra: 0.3 }); return h > 0 ? { ...o, ...blend(h, { ...CALM, ...o }, { lx: -1.5, ly: 0.5, lz: 0, le: -1.5, sy: 0.9, hz: -0.4, hy: -0.3, hx: 0.1 }) } : o; },
    ({ into: u }) => { const k = sits(u); return blend(k, CALM, { lean: -0.04, crouch: 0.0, lx: 0, lz: 0.3, le: -1.2, sy: -0.3, hx: -0.14 + 0.05 * sin(u * 90) * k, hy: 0.3 * sin(u * 9) }); },
    ({ into: u }) => { const k = dances(u); const e = sin(u * PI * STEPS) > 0 ? 1 : -1; const h = hopAt(u); return blend(k, CALM, { lean: 0.06, roll: 0.14 * e * h, crouch: 0.03 + 0.06 * (1 - h), side: 0.03 * e * h, rx: -2.3, rz: 0.7, re: -0.7, rb: -1.7, ra: 0.5 * e, lx: -1.0 - 0.6 * h, lz: 1.1, le: -0.9, sy: -0.9, hz: -0.2 * e * h, hx: -0.1, x0: -0.08, x1: 0.08, z0: 0.06 * e, z1: -0.06 * e }); },
  ],
  blows: {
    // From behind its own haunch, and round at the height of your shins.
    side: [
      stance({ lean: 0.5, twist: 1.0, turn: 0.5, crouch: 0.32, rx: 0.1, ry: 0, rz: 1.0, re: -0.7, rb: 0.1, ra: 1.5, rr: PI / 2, lx: -1.2, ly: 0.3, lz: 0.3, le: -0.7, sy: 0.3, z0: 0.3, z1: -0.24, hx: -0.3, hy: -0.2 }, UP),
      stance({ lean: 0.62, tip: 0.1, twist: -0.9, turn: -0.44, crouch: 0.34, fwd: 0.08, rx: -0.95, ry: -0.2, rz: -0.1, re: -0.16, rb: 0.24, ra: -0.7, rr: PI / 2, lx: 0.4, lz: 1.1, le: -0.5, sy: -0.9, z0: 0.1, z1: 0.3, hx: -0.36, hy: 0.3 }, UP), { swing: 0.18, late: 0.05, past: 0.14, hold: 0.26, back: 0.46 },
    ],
    // With the snail's house, and all of its back legs.
    lunge: [
      stance({ lean: 0.02, twist: -0.6, turn: -0.3, crouch: 0.34, fwd: -0.14, rx: 0.1, rz: 0.9, re: -1.4, rb: -1.4, ra: 0.4, lx: -0.5, ly: 0.2, lz: 0.2, le: -2.1, sy: 0.1, z0: -0.1, z1: 0.18, hx: 0 }, UP),
      stance({ lean: 0.5, tip: 0.1, twist: 0.7, turn: 0.4, crouch: 0.14, fwd: 0.24, rx: 0.6, rz: 1.1, re: -1.1, rb: -1.1, ra: 0.8, lx: -2.05, ly: 0, lz: 0, le: -0.14, sy: -0.1, sp: 0.1, z0: 0.6, z1: -0.62, hx: -0.4 }, UP), { swing: 0.13, late: 0.01, past: 0.05, hold: 0.28, back: 0.48 },
    ],
    // Right up; and there is no stopping it now.
    overhead: [
      stance({ lean: -0.16, twist: 0.14, turn: 0.06, crouch: 0.02, rx: -2.7, rz: 0.24, re: -0.8, rb: -2.5, ra: 0, lx: -2.2, lz: 0.8, le: -0.5, sy: -0.4, z0: 0.12, z1: -0.16, hx: 0.16 }, UP),
      stance({ lean: 0.9, tip: 0.24, twist: -0.1, turn: 0, crouch: 0.3, fwd: 0.06, rx: -1.15, rz: 0.02, re: -0.12, rb: 0.66, ra: 0, lx: 0.9, lz: 1.3, le: -0.3, sy: -0.8, z0: 0.34, z1: -0.3, hx: -0.4 }, UP), { swing: 0.17, late: 0, past: 0.05, hold: 0.34, back: 0.5 },
    ],
  },
  stagger: stance({ lean: -0.26, twist: 0.4, turn: 0.14, crouch: 0.14, rx: -0.7, rz: 1.2, re: -0.7, rb: -1, ra: 0.7, lx: -1.2, lz: 1.1, le: -0.5, sy: -0.7, z0: 0.14, z1: -0.28, hx: -0.3, hz: 0.24 }, CALM),
  beat: { breaths: 1.8, every: 5.4, slouch: 0.03 },
  each(m, dt, C, s, wind, blow) {
    const p = m.model.parts;
    const t = clock(m);
    const u = C.into ?? 0;
    const own = HARE_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
    if (blow === 'overhead' && s != null) leap(m, 0.95 * ramp(-0.36, -0.15, s) * (1 - ramp(-0.13, 0.01, s) ** 2), { tuck: 0.3 });
    else if (blow === 'lunge' && s != null) leap(m, 0.16 * ramp(-0.16, -0.04, s) * (1 - ramp(-0.03, 0.07, s)), { tuck: 0.1 });
    else if (own[3] > 0.3) leap(m, 0.2 * hopAt(u) * own[3] * dances(u), { tuck: 0.1 });
    else if (s == null) bounds(m, C);
    ears(m, dt, t, C, own, u, s, blow);
    knocks(m, own[1] * raps(u), rap(u));
    horns(m, own[0] * blows(u), own[0] > 0.5 ? u : 0);
    // Its nose is never still, nor is its tail.
    p.head.rotation.x += 0.012 * sin(t * 17) * (sin(t * 1.3) > 0 ? 1 : 0);
    marks(m, s, blow);
  },
  fall: { way: -1, flat: 0.3, knees: 0.1, down: 0.7, gone: 2.3, drop: { from: 0.16, to: [0.95, 0.4], turn: 0.8, over: PI / 2 } },
  fallen: (m, dt, u) => ends(m, dt, u),
};

/** Off both feet, nearly together, and up for as long as neither of them is down. */
function bounds(m, C) {
  const { walk: W, fighter: F } = m.model;
  m.spun = 0;
  const up = W.legs.reduce((k, L) => min(k, L.u < 1 ? sin(PI * L.u) : 0), 1);
  F.base.position.y += 0.16 * up * C.pace * (0.3 + 0.7 * (C.run || 0)) * F.H;
}
/** Each of them goes its own way: to where the noise was; flat along its back as it runs or strikes; and up, when it is pleased. */
function ears(m, dt, t, C, own, u, s, blow) {
  const p = m.model.parts;
  const [fb, lr] = drift(m, C, t);
  const sit = own[2] * sits(u);
  const flat = max(0.9 * C.pace * (C.run || 0), s != null ? 0.85 * ramp(-0.5, -0.1, s) * (1 - ramp(0.3, 0.6, s)) : 0, 0.5 * own[0] * puffs(u));
  for (const [k, e] of [['L', -1], ['R', 1]]) {
    const turns = sit * (e > 0 ? ramp(0.3, 0.36, u) * (1 - ramp(0.5, 0.56, u)) : ramp(0.52, 0.58, u) * (1 - ramp(0.72, 0.78, u)));
    const flick = ramp(0.94, 0.97, wrapped(t * 0.21 + (e > 0 ? 0.4 : 0))) * (1 - ramp(0.97, 1, wrapped(t * 0.21 + (e > 0 ? 0.4 : 0))));
    const near = own[1] * listens(u) * (e < 0 ? 1 : 0);
    swing(m, `ear${k}`, p[`ear${k}`], dt, { x: -0.26 - 1.25 * flat - 0.5 * fb + 0.16 * sit + 0.5 * near + 0.3 * flick, z: -e * (0.16 + 0.2 * flat * 0.3 - 0.08 * sit + 0.5 * near) + lr * 0.4 - e * 0.3 * flick, stiff: 150, damp: 9 });
    const E = (m.earTurns ||= { L: 0, R: 0 });
    E[k] = lerp(E[k], e * (0.3 + 1.1 * turns), soon(dt, 14));
    p[`ear${k}`].rotation.y = E[k];
  }
  return blow;
}
const wrapped = (v) => v - Math.floor(v);

const [_v, _w] = [new Vector3(), new Vector3()];
const _m = new Matrix4();
const [_q, _r] = [new Quaternion(), new Quaternion()];
const quatOf = (m, o, out) => out.setFromRotationMatrix(_m.extractRotation(placeOf(o, m.model.root, _m)));
const _flat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.95);
const _up = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -0.4);
const _fist = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -PI / 2);
/** The shell held flat before it, and the butt of the axe brought down on the middle of that: `b`, how far. */
function knocks(m, k, b) {
  if (!(k > 0.002)) return;
  const p = m.model.parts;
  const w = smooth(k);
  const own = (o, arm, q) => o.quaternion.slerp(quatOf(m, arm, _r).invert().multiply(q), w);
  placed(m, p.body, _v, 1.6 * U, -0.6 * U, 12 * U);
  _w.set(0, 0, 1).applyQuaternion(_flat).multiplyScalar(SHELL.top * U).add(_v);
  handTo(m, 'L', _v, w, 0.6, 0);
  own(p.shield, p.elbowL, _flat);
  _v.set(0, 1, 0).applyQuaternion(_up).multiplyScalar((-AXE.butt + 0.6 + 4.5 * (1 - b)) * U).add(_w);
  handTo(m, 'R', _v, w, 0.6, 0);
  own(p.hand, p.elbowR, _up);
  own(p.handR, p.elbowR, _q.copy(_up).multiply(_fist));
}
/** At its hip, or at its lips, in the hand that has the shell on it. */
const AT = [-4.6, 1.6, 0.4];
const _hangs = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 1.15);
const _blown = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.34);
function horns(m, k, u) {
  const { parts: p } = m.model;
  const { horn: o } = p;
  const has = smooth(ramp(0.35, 1, k));
  placed(m, p.hip, _v, AT[0] * U, AT[1] * U, AT[2] * U);
  quatOf(m, p.hip, _q).multiply(_hangs);
  if (has > 0) {
    placed(m, p.head, _w, 0, 2 * U, 8 * U);
    _v.lerp(_w, has);
    _q.slerp(quatOf(m, p.head, _r).multiply(_blown), has);
  }
  o.position.copy(_v);
  o.quaternion.copy(_q);
  if (k > 0) { _w.set(HORN.hold[0] * U, (HORN.hold[1] - 1) * U, HORN.hold[2] * U).applyQuaternion(_q).add(_v); handTo(m, 'L', _w, smooth(clamp(k * 1.6, 0, 1)), 0.5, 0); }
  const g = m.game;
  if (!g?.fx?.emit || !(puffs(u) > 0.5 && k > 0.8)) { if (!(k > 0.5)) m.blew = false; return; }
  for (const { R } of monsterEvents(m, 'toots', 16)) { o.localToWorld(_w.set(0, HORN.bell[1] * U, HORN.bell[2] * U)); g.fx.emit(_w.x, _w.y, _w.z, (R() - 0.5) * 1.4, 0.8 + R(), (R() - 0.5) * 1.4, [0xd8b868, 0x8c3a30, 0x2c1a0c][(R() * 3) | 0], 0.05, 0.7, -0.2); }
  if (!m.blew) { m.blew = true; g.audio?.tone?.(233, 0.5, 'sawtooth', 0.03, 0); g.audio?.tone?.(311, 0.9, 'sawtooth', 0.025, 30); }
}
const INKS = [0x2c1a0c, 0x8c2c28, 0xd8b868];
/** What comes off a blow of his, as it lands. */
function marks(m, s, blow) {
  if (s == null || s < 0 || s > 0.3 || m.struckN === m.stateN) return;
  m.struckN = m.stateN;
  const g = m.game;
  const p = m.model.parts;
  if (blow === 'lunge') {
    p.shield.localToWorld(_v.set(0, 0, (SHELL.z + 4) * U));
    g?.fx?.burst?.(_v.x, _v.y, _v.z, [0xdcc096, 0x80522e, 0x2c1a0c], 14, 3, 0.07, 0.4);
    g?.audio?.tone?.(190, 0.12, 'square', 0.05, -60);
    return;
  }
  p.hand.localToWorld(_v.set(0, AXE.at * U, AXE.edge * U));
  g?.fx?.burst?.(_v.x, max(_v.y, m.y + 0.1), _v.z, INKS, blow === 'overhead' ? 14 : 8, 2.8, 0.05, 0.36);
  if (blow === 'overhead') g?.fx?.dust?.(_v.x, m.y, _v.z, 7, 1.6, 0xb0a080);
}
/** The shell rolls off on its edge; and both its feet are in the air, and one of them goes on for a bit. */
function ends(m, dt, u) {
  const { parts: p } = m.model;
  letFall(m, 'shell', p.shield, u, { from: 0.2, long: 0.6, to: [-1.05, 0.07, 0.5], turn: [-PI / 2, 0, 0.6], over: 0.3, spins: 1, rock: 0.5 });
  horns(m, 0, 0);
  const up = ramp(0.55, 0.85, u) * (1 - ramp(1.7, 2.1, u));
  const kick = up * sin(u * 30) * (1 - ramp(0.9, 1.5, u));
  for (const [k, e] of [['L', -1], ['R', 1]]) {
    p[`leg${k}`].rotation.x = lerp(p[`leg${k}`].rotation.x, -1.2 + 0.24 * kick * e, up);
    p[`knee${k}`].rotation.x = lerp(p[`knee${k}`].rotation.x, 0.5 - 0.3 * kick * e, up);
    const o = p[`ear${k}`];
    o.rotation.x += (-0.5 - o.rotation.x) * soon(dt, 6);
    o.rotation.z += (-e * 0.5 - o.rotation.z) * soon(dt, 6);
  }
}

export function buildMarginhare() {
  const model = buildMan(hareForm(), {
    unit: U, bones: B, fists: true, kind: HARE_KIND, held: 'axe', shield: 'shell', skirts: 'skirts', skirtTop: -1,
    weapon: { grip: 0.1 }, hem: { stiff: 70, damp: 6, wide: 0.14 }, gait: { stride: 1.15, lift: 0.2, wide: 0.03, swing: 0.4 },
    extra(p, hang) {
      for (const [k, s] of [['L', -1], ['R', 1]]) p[`ear${k}`] = hang(p.head, [s * EAR[0], EAR[1], EAR[2]], `ear${k}`);
      p.horn = hang(p.hip.parent, [0, 18, 0], 'horn');
    },
  });
  model.edge = [8 * U, AXE.top * U];
  model.walk.beats = [[0, 0.1]];
  const still = { model, obj: model.root, t: 0, phase: 0, avx: 0, avz: 0, yaw: 0, fighting: { sp: CALM, sag: { x: 0 } } };
  HARE_KIND.each(still, 0.1, { into: 0, hk: 0, pace: 0, run: 0, a: 0 }, null, 0.55, null);
  return model;
}
