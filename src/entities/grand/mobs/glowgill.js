import { Vector3 } from 'three';
import { clamp, ramp, smooth, soon } from '../../beastMoves.js';
import { clock } from '../../elfRig.js';
import { layHand, placed, wayOf } from '../../handTo.js';
import { buildMan, drift, stance } from '../../man.js';
import { monsterEvents } from '../../monsterDice.js';
import { plumb } from '../../plumb.js';
import { CROOK, GLOW_AT, GLOW_BONES, GLOW_U, LAMPS, glowgillForm } from '../glowgillForm.js';
import { letFall } from '../letFall.js';

/**
 * How a Glowgill Lampbearer goes about it (his body is src/entities/grand/glowgillForm.js). He goes round at dusk and lights everything; and under the Cap it
 * is always dusk. While there is nobody there he sees to the lamp with his long fingers; counts the others, down the lane; or holds it up to where a face would
 * be, and it is not the one he was waiting for. For you he swings it back and shakes the light out of it, down the line; or takes it out between finger and thumb,
 * and it grows, and he gives it to you. Struck down, he folds up over it, and it goes on shining a little after he does not.
 */
const { cos, max, min, PI, sin } = Math;
const U = GLOW_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const THROW = { swing: 0.2, late: 0.02, past: 0.12, hold: 0.3, back: 0.55 };

const CALM = stance({ lean: 0.34, twist: -0.06, crouch: 0.02, rx: -0.72, ry: 0, rz: 0.34, re: -0.72, rb: -1.5, ra: 0, rr: 0, lx: -0.3, ly: 0, lz: 0.2, le: -0.6, lw: 0, z0: 0.05, z1: -0.05, hx: 0.06 });
const UP = stance({ lean: 0.42, twist: 0.1, turn: 0.06, crouch: 0.06, rx: -0.95, rz: 0.3, re: -0.62, rb: -1.32, lx: -0.7, lz: 0.5, le: -0.9, z0: 0.16, z1: -0.18, hx: -0.06 }, CALM);

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

/** He has his fingers in the lamp. */
const tends = within(0.1, 0.24, 0.76, 0.9);
/** One; and one; and one. */
const counts = within(0.08, 0.18, 0.84, 0.94);
/** Up with it, and he looks; and it was not. */
export const FACE = { up: [0.12, 0.3], looks: [0.34, 0.5], sinks: [0.56, 0.72] };
const held = within(...FACE.up, ...FACE.sinks);
const sad = within(0.58, 0.72, 0.86, 0.96);

export const GLOW_KIND = {
  calm: CALM, up: UP, shots: ['shakes', 'hands'],
  run: { lean: 0.5, crouch: 0.05 },
  habits: [
    ({ into: u }) => { const k = tends(u); return { lean: 0.34 + 0.06 * k, hx: 0.06 + 0.1 * k, hz: 0.14 * k, rx: -0.72 - 0.2 * k, re: -0.72 - 0.2 * k, rb: -1.5 + 0.06 * k, rr: 1.5 * k }; },
    ({ into: u }) => { const k = counts(u); const n = ramp(0.24, 0.3, u) + ramp(0.42, 0.48, u) + ramp(0.6, 0.66, u); return { hy: (0.6 - 0.5 * n) * k, twist: -0.06 + (0.24 - 0.2 * n) * k, lx: -0.3 - 1.15 * k, lz: 0.2 + (0.5 - 0.35 * n) * k, le: -0.6 + 0.4 * k, hx: 0.06 + 0.1 * k * sin(n * PI) ** 2, lean: 0.34 - 0.08 * k }; },
    ({ into: u }) => { const k = held(u); const o = sad(u); return { lean: 0.34 - 0.1 * k + 0.2 * o, rx: -0.72 - 0.72 * k, re: -0.72 + 0.4 * k - 0.3 * o, rb: -1.5 + 0.12 * k, hx: 0.06 - 0.3 * k + 0.34 * o, hz: 0.24 * k, fwd: 0.05 * k, crouch: 0.02 + 0.06 * o }; },
  ],
  blows: {
    // He shakes it, once, the way one does a cloth; and it has come off.
    shakes: [
      stance({ lean: 0.1, tip: -0.04, twist: 0.5, turn: 0.24, crouch: 0.02, rx: -2.1, rz: 0.5, re: -0.72, rb: -2.16, lx: -0.9, lz: 0.5, le: -0.5, z0: 0.3, z1: -0.28, hx: 0.1 }, UP),
      stance({ lean: 0.6, tip: 0.1, twist: -0.4, turn: -0.2, crouch: 0.12, rx: -1.86, rz: 0.06, re: -0.12, rb: -0.3, lx: 0.3, lz: 0.6, le: -0.5, z0: -0.14, z1: 0.32, hx: -0.16 }, UP), THROW,
    ],
    // Out of the lamp with it; and here, you have it.
    hands: [
      stance({ lean: 0.5, twist: -0.24, turn: -0.1, crouch: 0.14, rx: -0.7, ry: 0, rz: 0.3, re: -0.9, rb: -1.45, rr: 1.5, lx: -1.5, ly: 0, lz: 0.1, le: -1.15, lw: -0.3, z0: -0.14, z1: 0.14, hx: 0.16, hz: -0.1 }, UP),
      stance({ lean: 0.46, tip: 0.08, twist: 0.42, turn: 0.2, crouch: 0.08, rx: -0.6, rz: 0.7, re: -0.8, rb: -1.5, lx: -2.1, ly: 0, lz: 0.06, le: -0.06, lw: 0.3, z0: 0.46, z1: -0.34, hx: -0.14 }, UP), THROW,
    ],
  },
  stagger: stance({ lean: 0.02, twist: 0.36, crouch: 0.1, rx: -1.2, rz: 0.7, re: -0.9, rb: -1.7, lx: -1.3, lz: 0.7, le: -1.1, z0: 0.14, z1: -0.32, hx: -0.34, hy: 0.3, hz: 0.24 }, CALM),
  beat: { breaths: 0.7, every: 7.4, slouch: 0.02 },
  each(m, dt, C, s, wind, blow) {
    const B = own(m);
    const u = C.into ?? 0;
    const does = GLOW_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
    if (s != null) B.last = blow;
    hangs(m, dt, C, s, blow);
    balls(m, s, wind, blow);
    fingers(m, s, wind, blow, does, u);
    lights(m, dt, C, s, wind, does, u);
    sheds(m, C, s, wind, blow, does, u);
  },
  fall: { way: 1, knees: 0.6, down: 1.5, gone: 4.2, drop: null },
  fallen: (m, dt, u) => goesOut(m, dt, u),
};
const own = (m) => (m.lamps ||= { light: 0.8, last: 'shakes', at: new Vector3() });
const _a = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _v = new Vector3();

/** The lamp hangs straight down from its hook; but a shake of it is not over as soon as the hand is. */
function hangs(m, dt, C, s, blow) {
  const p = m.model.parts;
  const [fb, lr] = drift(m, C, clock(m));
  const flung = blow === 'shakes' && s != null ? 1.1 * ramp(-0.14, 0.02, s) * (1 - ramp(0.1, 0.5, s)) : 0;
  plumb(m, 'lamp', p.lamp, dt, { x: clamp(fb * 0.7, -0.5, 0.5) - flung + 0.04 * sin(clock(m) * 1.3), z: lr * 1.3, low: -2.9, high: 2.9, stiff: 62, damp: 3.2 });
}
/** Where it is growing, and how much of it there is. */
function balls(m, s, wind, blow) {
  const B = own(m);
  const { ball, gun, lamp, handL } = m.model.parts;
  if ((blow || B.last) === 'hands') { placed(m, handL, _a, 0, -6.4 * U, 0.6 * U); _a.y += 2.6 * U; _a.z += 1.4 * U; } else placed(m, lamp, _a, 0, LAMPS.light * U, 0);
  gun.position.copy(_a);
  B.at.copy(_a);
  const k = s != null && s < 0.02 ? ramp(-wind * 0.8, -0.12, s) : 0;
  ball.visible = k > 0.02;
  if (!ball.visible) return;
  ball.position.copy(_a);
  ball.scale.setScalar(k * (1 + 0.07 * sin(clock(m) * 24)));
  ball.rotation.set(clock(m) * 2, clock(m) * 3, 0);
}
/** To the lamp, for what is the matter with it, or for what is in it. */
function fingers(m, s, wind, blow, does, u) {
  const { lamp } = m.model.parts;
  const t = clock(m);
  const tend = does[0] * tends(u);
  const takes = blow === 'hands' && s != null ? within(-wind * 0.96, -wind * 0.7, -wind * 0.62, -wind * 0.34)(s) : 0;
  const k = max(tend, takes);
  if (k < 0.002) return;
  const r = 2.6 + 0.9 * sin(t * 3.1) * tend;
  layHand(m, 'L', placed(m, lamp, _a, -r * U, (LAMPS.light - 0.4 + 0.8 * sin(t * 2.3) * tend) * U, 0.6 * U), wayOf(m, lamp, _d, 1, 0.1, 0), wayOf(m, lamp, _p, 0, 0, -1), smooth(k), 5.6 * U, 0.8);
}

const MOTE = [0xd0ecff, 0x6ab8ff, 0xd8b8ff];
function lights(m, dt, C, s, wind, does, u) {
  const B = own(m);
  const t = clock(m);
  const coil = s == null ? 0 : s < 0 ? ramp(-wind, -0.08, s) : -0.7 * (1 - ramp(0.02, 0.7, s));
  const to = (0.8 + 0.07 * sin(t * 1.4) + 0.5 * coil + 0.3 * does[2] * held(u) - 0.35 * does[2] * sad(u) + 0.16 * does[0] * tends(u) * sin(t * 9)) * (1 - 0.6 * clamp(C.hk || 0, 0, 1));
  B.light += (to - B.light) * soon(dt, 10);
  m.model.fire.color.setScalar(max(0.05, B.light));
}
function sheds(m, C, s, wind, blow, does, u) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const at = (o, x, y, z) => o.localToWorld(_v.set(x * U, y * U, z * U));
  // Light comes down out of his cap as dust does, and hangs about the lamp.
  for (const { R } of monsterEvents(m, 'gleams', 3.4 + 4 * C.pace)) { const a = R() * PI * 2; at(p.head, 6 * sin(a), 3, 6 * cos(a)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, -0.3, (R() - 0.5) * 0.3, MOTE[(R() * 3) | 0], 0.03 + 0.03 * R(), 1.6, 0.05); }
  at(p.lamp, 0, LAMPS.light, 0);
  g.vfx?.glowNow?.(_v.x, _v.y, _v.z, 0x6ab8ff, 1.1 + 0.3 * own(m).light, 0.2 * own(m).light);
  for (const { R } of monsterEvents(m, 'moths', 1.6)) { const a = R() * PI * 2; g.fx.emit(_v.x + sin(a) * 0.3, _v.y + (R() - 0.5) * 0.4, _v.z + cos(a) * 0.3, cos(a) * 0.6, 0.2, -sin(a) * 0.6, MOTE[(R() * 3) | 0], 0.04, 0.9, 0); }
  if (s == null) return;
  const B = own(m);
  if (s < 0) {
    m.model.root.localToWorld(_v.copy(B.at));
    const k = ramp(-wind * 0.8, 0, s);
    g.vfx?.glowNow?.(_v.x, _v.y, _v.z, 0x6ab8ff, 1 + 1.8 * k, 0.34 * k);
    const [x, y, z] = [_v.x, _v.y, _v.z];
    for (const { R } of monsterEvents(m, 'gathers', 44, s > -wind * 0.8 && s < -0.06)) {
      const a = R() * PI * 2;
      if (R() < 0.4) { at(p.head, 5 * sin(a), 3, 5 * cos(a)); g.fx.emit(_v.x, _v.y, _v.z, (x - _v.x) * 2.5, (y - _v.y) * 2.5, (z - _v.z) * 2.5, MOTE[(R() * 3) | 0], 0.05, 0.4, 0); continue; }
      g.fx.emit(x + sin(a) * 0.8, y + (R() - 0.4) * 0.9, z + cos(a) * 0.8, -sin(a) * 2, -(R() - 0.4) * 2, -cos(a) * 2, MOTE[(R() * 3) | 0], 0.05, 0.36, 0);
    }
    return;
  }
  if (s > 0.3 || m.sentN === m.stateN) return;
  m.sentN = m.stateN;
  p.gun.getWorldPosition(_v);
  g.fx.burst?.(_v.x, _v.y, _v.z, MOTE, 16, 3, 0.07, 0.5);
  g.vfx?.ring?.(_v.x, _v.y, _v.z, { axis: 'cam', color: 0x6ab8ff, r0: 0.1, r1: 1, life: 0.26, thick: 0.1 });
}

/** His own light first; and then that of the lamp, where it has rolled to. */
function goesOut(m, dt, u) {
  const p = m.model.parts;
  const g = m.game;
  p.ball.visible = false;
  m.model.fire.color.setScalar(max(0.02, 0.9 * (1 - ramp(0.4, 2.4, u)) * (0.78 + 0.22 * sin(u * 19))));
  const end = (m.lampEnd ||= {});
  const once = (key, when) => u >= when && !end[key] && (end[key] = true);
  letFall(m, 'crook', p.hand, u, { from: 0.3, long: 0.7, to: [0.72, 0.05, 0.1], turn: [0, PI * 0.7, PI / 2], rock: 0.04 });
  if (letFall(m, 'lamp', p.lamp, u, { from: 0.24, long: 0.5, to: [0.5, 0.1, 1.35], turn: [0, 0.6, PI / 2 + 0.06], over: 0.2, rock: 0.3 }) && once('lamp', 0)) {
    p.lamp.getWorldPosition(_v);
    g?.fx?.burst?.(_v.x, _v.y + 0.1, _v.z, MOTE, 18, 2.2, 0.06, 0.8);
  }
  if (!m.letGo?.lamp) hangs(m, dt, { a: 0, pace: 0 }, null, null);
  if (once('down', 1.45)) { p.body.getWorldPosition(_v); g?.fx?.dust?.(_v.x, m.y, _v.z, 10, 1.8, 0x8a86a8); }
  for (const { R } of monsterEvents(m, 'leaves', 20, u > 0.4 && u < 2.2)) { p.head.getWorldPosition(_v); g?.fx?.emit?.(_v.x + (R() - 0.5) * 0.5, _v.y, _v.z + (R() - 0.5) * 0.5, 0, 0.5 + 0.6 * R(), 0, MOTE[(R() * 3) | 0], 0.05, 1.4, -0.2); }
}

export function buildGlowgill() {
  const model = buildMan(glowgillForm(), {
    unit: U, bones: GLOW_BONES, burns: true, fists: true, kind: GLOW_KIND, held: 'crook', skirts: 'skirts', skirtTop: -1,
    hem: { stiff: 50, damp: 6, wide: 0.2, long: true }, gait: { stride: 0.8, lift: 0.08, swing: 0.2 },
    extra(p, hang) {
      p.lamp = hang(p.hand, GLOW_AT.lamp, 'lamp');
      p.ball = hang(p.hip.parent, [0, 40, 14], 'ball');
      p.ball.visible = false;
      p.gun = hang(p.hip.parent, [0, 40, 14], null);
      p.gun.userData.muzzle = [0, 0, 0];
    },
  });
  model.fire.toneMapped = false;
  const still = { model, obj: model.root, yaw: 0, avx: 0, avz: 0, phase: 0, t: 0, fighting: { sp: CALM, sag: { x: 0 } } };
  for (let i = 0; i < 30; i++) hangs(still, 0.05, { a: 0, pace: 0 }, null, null);
  return model;
}
