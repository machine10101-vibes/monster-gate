import { Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../../beastMoves.js';
import { clock } from '../../elfRig.js';
import { cornersOf } from '../../fighterMoves.js';
import { layHand, placed, wayOf } from '../../handTo.js';
import { buildMan, stance } from '../../man.js';
import { monsterEvents } from '../../monsterDice.js';
import { UPRIGHT, bothHands, pointed } from '../bothHands.js';
import { BILL, CAP_AT, CAP_BONES, CAP_U, caplingForm } from '../caplingForm.js';
import { letFall } from '../letFall.js';

/**
 * How a Capling Billman goes about it (his body is src/entities/grand/caplingForm.js). He has hedges to see to, and you are in them. He brings the bill round,
 * low, the whole width of the lane; or leans in and puts the point of it where your feet are; or has it up beside his hat, and down, as one does with a
 * thick stem. Left alone he takes his hat off to somebody who is not there, and puts it on again; sweeps in front of the door with the wrong end
 * of the bill; or rocks on his clogs, and looks at how well it is all coming on. Struck down, he sits down hard and goes over backward, and his hat settles beside him.
 *
 * (Where his bill is stands in what are his right arm's channels, as in src/entities/grand/bothHands.js, but that they tell where his fists are on it; and re
 * is how far from the middle of it that is, in tens of units.)
 */
const { cos, max, min, PI, sin } = Math;
const U = CAP_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const FLAT = -PI / 2;

const CALM = stance({ lean: -0.02, crouch: 0, rx: 1.42, ry: 1.42, rz: 0.5, re: -1.28, rb: UPRIGHT, ra: 0, rr: 0.4, lx: 0.06, ly: 0, lz: 0.5, le: -0.5, two: 0, z0: 0.06, z1: -0.02, hx: 0 });
/** Across him, low, with the iron out to his right. */
const UP = stance({ lean: 0.1, twist: 0.24, turn: 0.14, crouch: 0.1, rx: 0.1, ry: 1.3, rz: 1.0, re: -1.1, rb: -0.24, ra: 1.05, rr: FLAT, two: 1, x0: -0.14, z0: 0.3, x1: 0.14, z1: -0.24, hx: 0.02 }, CALM);
const mix = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

/** His hand is at the brim; off it comes; and on. */
export const HATS = { hand: [0.12, 0.24], off: [0.28, 0.4], on: [0.66, 0.78], lets: [0.8, 0.9] };
const offs = within(...HATS.off, ...HATS.on);
/** Four strokes, with the foot of it. */
const sweeps = within(0.08, 0.2, 0.82, 0.94);
const broom = (u) => sin((u - 0.2) * PI * 2 * 6.5);
const SWEEPS = stance({ lean: 0.24, twist: 0, crouch: 0.06, rx: 1.3, ry: 0.9, rz: 0.94, re: -1.1, rb: -0.66, ra: 1.8, two: 1, hx: 0.2, z0: 0.3, z1: -0.2 }, CALM);
const rocks = within(0.1, 0.22, 0.8, 0.94);

const HOW = { swing: 0.2, late: 0.02, past: 0.05, hold: 0.34, back: 0.56 };
export const CAPLING_KIND = {
  calm: CALM, up: UP, plain: ['side', 'lunge', 'overhead'],
  run: { lean: 0.2, crouch: 0.02, rb: -0.5 },
  habits: [
    ({ into: u }) => { const k = offs(u); return { lean: -0.02 + 0.3 * k, hx: 0.16 * k, crouch: 0.06 * k }; },
    ({ into: u }) => { const k = sweeps(u); const b = broom(u) * k; const o = mix(SWEEPS, k); return { ...o, rx: o.rx - 0.16 * b, twist: 0.3 * b, ra: o.ra + 0.3 * b, rz: o.rz + 0.5 * sin(k * PI) }; },
    ({ into: u }) => { const k = rocks(u); const w = sin(u * 42) * k; return { roll: 0.09 * w, side: 0.1 * w, hz: -0.1 * w, hx: -0.14 * k, lean: -0.02 - 0.06 * k, u0: 0.06 * max(0, w), u1: 0.06 * max(0, -w) }; },
  ],
  blows: {
    // The whole width of the lane, at the height of somebody's knees.
    side: [
      stance({ lean: 0.12, twist: 0.86, turn: 0.42, crouch: 0.18, fwd: -0.06, rx: 0.72, ry: 1.3, rz: 0.72, re: -1.0, rb: -0.12, ra: 2.2, rr: FLAT, two: 1, x0: -0.2, z0: 0.4, x1: 0.22, z1: -0.32, hx: 0.02 }, UP),
      stance({ lean: 0.36, tip: 0.05, twist: -0.82, turn: -0.44, crouch: 0.22, fwd: 0.06, rx: -0.5, ry: 1.02, rz: 0.96, re: -1.0, rb: 0.12, ra: -1.5, rr: FLAT, two: 1, x0: -0.26, z0: 0.3, x1: 0.26, z1: 0.1, hx: -0.1 }, UP), { ...HOW, swing: 0.24, late: 0.06, past: 0.1 },
    ],
    // The point of it, along the ground.
    lunge: [
      stance({ lean: 0.04, twist: 0.6, turn: 0.3, crouch: 0.16, fwd: -0.24, rx: 0.9, ry: 1.36, rz: 0.1, re: -0.8, rb: 0.03, ra: -0.06, rr: FLAT, two: 1, x0: -0.14, z0: 0.34, x1: 0.18, z1: -0.46, hx: 0.04 }, UP),
      stance({ lean: 0.5, tip: 0.04, twist: -0.3, turn: -0.16, crouch: 0.13, fwd: 0.3, rx: 0.34, ry: 1.16, rz: 1.34, re: -1.3, rb: 0.12, ra: -0.02, rr: FLAT, two: 1, x0: -0.14, z0: 0.72, x1: 0.18, z1: -0.5, hx: -0.24 }, UP), { ...HOW, swing: 0.16, late: 0.01 },
    ],
    // Up past the brim of his hat; and down, through whatever it is.
    overhead: [
      stance({ lean: -0.16, tip: -0.04, twist: 0.34, turn: 0.16, crouch: 0, fwd: -0.06, rx: 1.5, ry: 1.7, rz: 0.95, re: -1.2, rb: -0.85, ra: 1.9, rr: -0.9, two: 1, x0: -0.14, z0: 0.3, x1: 0.16, z1: -0.24, hx: -0.06 }, UP),
      stance({ lean: 0.6, tip: 0.06, twist: -0.3, turn: -0.12, crouch: 0.12, fwd: 0.16, rx: 0.2, ry: 1.02, rz: 0.95, re: -0.9, rb: 0.15, ra: -0.1, rr: 0, two: 1, x0: -0.18, z0: 0.62, x1: 0.2, z1: -0.4, hx: -0.24 }, UP), { ...HOW, hold: 0.42, late: 0 },
    ],
  },
  stagger: stance({ lean: -0.24, twist: 0.3, turn: 0.1, roll: 0.06, crouch: 0.1, fwd: -0.1, rx: 1.1, ry: 1.3, rz: 0.7, re: -1.1, rb: -1.1, ra: 1.1, rr: FLAT, two: 0, lx: -0.9, lz: 1.1, le: -0.5, z0: 0.2, z1: -0.5, hx: -0.14, hy: 0.2, hz: 0.16 }, CALM),
  beat: { breaths: 1.7, every: 7, slouch: 0.03 },
  each(m, dt, C, s, wind, blow) {
    const B = own(m);
    const does = CAPLING_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
    const u = C.into ?? 0;
    wields(m, dt, C, s, does, u);
    hats(m, dt, C, does, u, B);
    sheds(m, C, s, blow, does, u);
  },
  fall: { way: -1, knees: 0.5, down: 1.05, gone: 3.2, flat: 0.62, drop: null },
  fallen: (m, dt, u) => lies(m, dt, u),
};
const own = (m) => (m.billman ||= { up: { x: 0, v: 0 }, stands: 1 });

const _a = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const { grips, nearer, sways } = bothHands(U, CAP_BONES);
const groundOf = (m) => (m.model.walk?.drop || 0) / (m.baseScale || 1);

/** How far apart his fists are on it. */
const APART = 8;
function wields(m, dt, C, s, does, u) {
  const B = own(m);
  const { parts: p } = m.model;
  const { sp } = m.fighting;
  const { pole } = p;
  const up = smooth(clamp(m.man?.up || 0, 0, 1));
  const rest = s == null && m.state !== 'stagger' ? (1 - up) * (1 - does[1]) : 0;
  B.stands += (rest - B.stands) * soon(dt, 12);
  const hold = sp.re * 10;
  pointed(sp, 0, pole.quaternion);
  _v.set(0, 1, 0).applyQuaternion(pole.quaternion);
  pole.position.set(sp.rx * 10 * U, sp.ry * 10 * U, sp.rz * 10 * U).addScaledVector(_v, -hold * U).addScaledVector(sways(m, _a), 1 - B.stands);
  // From where it stands beside him to across him it comes round his hat, and not through it.
  const over = s == null ? sin(up * PI) : 0;
  pole.position.x += 3 * U * over;
  pole.position.z += 4 * U * over;
  // Going, he carries it with him and sets it down at every other step.
  pole.position.y += B.stands * 1.4 * U * C.pace * (1 - max(0, cos(C.a)) ** 4);
  const two = smooth(clamp(sp.two, 0, 1));
  nearer(m, [['L', hold - APART / 2, two], ['R', hold + (two > 0.5 ? APART / 2 : 0), 1]], true);
  let low = Infinity;
  for (const v of m.model.pole) low = min(low, _a.copy(v).applyQuaternion(pole.quaternion).y);
  pole.position.y = max(pole.position.y, groundOf(m) + 0.01 - low);
  grips(m, 'R', hold + (APART / 2) * two, 1, 0.7);
  grips(m, 'L', hold - APART / 2, two, 0.7);
}
/** It sits on him as loose as a hat does; and comes off, for company. */
function hats(m, dt, C, does, u, B) {
  const p = m.model.parts;
  const k = does[0] * offs(u);
  const wob = 0.035 * C.pace * sin(C.a * 2 + 0.6);
  p.hat.position.set(-1.2 * U * k, (5.2 * k + 0.5 * max(0, C.pace * sin(C.a * 2))) * U, 3.4 * U * k);
  p.hat.rotation.set(0.5 * k + wob - 0.12 * clamp(C.hk || 0, 0, 1), 0, 0.14 * k + 0.02 * sin(clock(m) * 1.3) + 0.04 * C.pace * sin(C.a));
  const hand = does[0] * within(...HATS.hand, ...HATS.lets)(u);
  if (hand > 0.002) layHand(m, 'L', placed(m, p.hat, _a, ...CAP_AT.brim.map((v) => v * U)), wayOf(m, p.hat, _d, 0.5, 0.8, 0), wayOf(m, p.hat, _p, 0.8, -0.4, 0), smooth(hand), 0, 0.6);
}

const SPORES = [0xe8d8b4, 0xd8cca0, 0xfff6e4];
function sheds(m, C, s, blow, does, u) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const at = (o, x, y, z) => o.localToWorld(_v.set(x * U, y * U, z * U));
  // A little comes down from under the hat of him wherever he goes; and a good deal when he is knocked.
  const hurt = clamp(C.hk || 0, 0, 1);
  for (const { R } of monsterEvents(m, 'spores', 1.4 + 5 * C.pace + 40 * (hurt > 0.5))) { const a = R() * PI * 2; at(p.hat, 9 * sin(a), 5.4, 9 * cos(a)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, -0.25, (R() - 0.5) * 0.4, SPORES[(R() * 3) | 0], 0.03 + 0.03 * R(), 1.5, 0.15); }
  for (const { R } of monsterEvents(m, 'sweeps', 9, does[1] * sweeps(u) > 0.6)) { at(p.pole, 0, BILL.butt, 0); g.fx.emit(_v.x, m.y + 0.06, _v.z, (R() - 0.5) * 1.2, 0.5 * R(), (R() - 0.5) * 1.2, 0xa89878, 0.06 + 0.05 * R(), 0.7, 1); }
  if (s == null || s < 0 || s > 0.3 || m.struckN === m.stateN) return;
  m.struckN = m.stateN;
  at(p.pole, 0, BILL.to - 4, BILL.edge - 1);
  g.fx.dust?.(_v.x, m.y, _v.z, blow === 'overhead' ? 10 : 6, 1.6, 0x8a7a5a);
  g.vfx?.debris?.(_v.x, m.y + 0.1, _v.z, { color: [0x6a8a3a, 0x8a5a34, 0x34481e], count: 6, speed: 2.6, up: 2.4, size: [0.04, 0.1], life: 1.1 });
}

/** His hat goes up, comes down the right way up, and sits there; and the bill goes over the other way. */
function lies(m, dt, u) {
  const p = m.model.parts;
  letFall(m, 'bill', p.pole, u, { from: 0.16, long: 0.7, to: [0.86, 0.06, 0.1], turn: [0, PI * 0.66, PI / 2], rock: 0.05 });
  const sat = letFall(m, 'hat', p.hat, u, { from: 0.34, long: 0.95, to: [-0.92, -0.14, 0.5], turn: [0.06, 0.8, 0.05], over: 0.5, rock: 0.2 });
  const end = (m.billEnd ||= {});
  const once = (key, when) => u >= when && !end[key] && (end[key] = true);
  if (sat && once('hat', 0)) { p.hat.getWorldPosition(_v); for (let i = 0; i < 2; i++) m.game?.fx?.burst?.(_v.x, m.y + 0.1, _v.z, SPORES, 12, 1.6 + i, 0.06, 1.1); }
  if (once('down', 1.05)) { p.body.getWorldPosition(_v); m.game?.fx?.dust?.(_v.x, m.y, _v.z, 10, 1.8, 0xc8b88a); }
}

export function buildCapling() {
  const model = buildMan(caplingForm(), {
    unit: U, bones: CAP_BONES, fists: true, kind: CAPLING_KIND, skirts: 'skirts', skirtTop: -0.6,
    hem: { stiff: 60, damp: 6.5, wide: 0.16 }, gait: { stride: 1.1, lift: 0.3, wide: 0.02 },
    extra(p, hang) { p.hat = hang(p.head, [0, 0, 0], 'hat'); p.pole = hang(p.hip.parent, [14, 27, 5], 'bill'); },
  });
  const { parts: p, root } = model;
  p.strikers = [{ node: p.pole, kind: 'blade' }];
  model.pole = cornersOf(p.pole);
  // For a picture of him as he is built: with his hand on it.
  const still = { model, obj: root, t: 0, phase: 0, yaw: 0, state: 'idle', fighting: { sp: { ...CALM } }, baseScale: 1 };
  sways(still, _a);
  wields(still, 1, { a: 0, pace: 0 }, null, [0, 0, 0], 0);
  return model;
}
