import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { SUN } from '../data/greatSphinx.js';
import { clamp, lerp, ramp, smooth, soon, spring, under } from './beastMoves.js';
import { fallApart, layAlong } from './boneFall.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { dropHeld, hangsBy, placeOf, reachTo } from './fighterMoves.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { TOMB_U } from './tombForm.js';
import { JACKAL_AT, JACKAL_BONES, JAR, TAIL, tombJackalForm } from './tombJackalForm.js';

/**
 * How a Tomb Jackal goes about it (his body is src/entities/tombJackalForm.js). He was a soldier of the guard and he still is: he
 * stands to attention at his post with the blade upright, he marches when he has nobody to fight, and every blow of his is a drill: the
 * hook drawn right back and brought flat across, the long step with the point, the chop down on one knee. Left alone he presents arms to a
 * king who does not come, listens for what is not there, holds the jar they put his heart in to his ear, and now and then takes hold of the
 * mask to see whether it comes off. It does when he is dead.
 */
const { sin, cos, max, min, hypot, PI } = Math;
const U = TOMB_U;

const CALM = stance({ lean: 0, twist: 0, turn: 0, crouch: 0.02, rx: -0.02, ry: -0.12, rz: 0.19, re: -0.88, rb: -1.03, ra: 0.15, rr: -0.02, lx: 0.04, ly: 0, lz: 0.12, le: -0.1, x0: 0.02, z0: 0, x1: -0.02, z1: 0, hx: 0.02, jaw: 0.02 });
const UP = stance({ lean: 0.2, twist: 0.3, turn: 0.14, crouch: 0.09, rx: 0.21, ry: -0.78, rz: 0.83, re: -1, rb: -0.33, ra: 0.09, rr: 0.08, lx: 0.23, ly: -0.26, lz: 0.68, le: -1.44, x0: 0, z0: 0.2, x1: 0, z1: -0.2, hx: -0.06, jaw: 0.1 }, CALM);

/* What he gets up to, by how far into it he is, 0 to 1. */
/** Attention; the blade up before his face, and the heel down; and away to the side, to whoever is on the empty throne. */
const DRILL = { up: [0.2, 0.27], heel: [0.3, 0.37, 0.395], sweep: [0.58, 0.63], home: [0.76, 0.83] };
const SALUTE = { lean: -0.03, twist: 0, crouch: 0, rx: -0.49, ry: -0.31, rz: -0.01, re: -1.36, rb: -1.6, ra: 0.14, rr: -0.3, lx: 0.06, lz: 0.1, le: -0.06, hx: 0 };
const DOWN = { lean: 0.1, twist: 0, crouch: 0, rx: 0.1, ry: 0, rz: 0.62, re: -0.1, rb: 0.3, ra: 0, rr: 0.4, lx: 0.06, lz: 0.1, le: -0.06, hx: 0.34 };
const heel = (u) => ramp(DRILL.heel[0], DRILL.heel[1], u) * (1 - ramp(DRILL.heel[1] + 0.005, DRILL.heel[2], u));
/** There, and there: his head goes round all at once, and stays. */
const HEARS = [[0.2, 0.225, -0.95], [0.46, 0.485, 0.85], [0.72, 0.75, 0]];
const heard = (u) => HEARS.reduce((n, [a, b, to]) => lerp(n, to, ramp(a, b, u)), 0);
const sniffs = (u) => ramp(0.56, 0.58, u) * (1 - ramp(0.68, 0.7, u)) * max(0, sin(u * 150));
/** The jar off his belt, to his ear; shaken; to his ear again; and back. */
const KEEPS = { takes: [0.16, 0.25], lifts: [0.29, 0.4], shakes: [0.5, 0.59], puts: [0.74, 0.86], lets: 0.88 };
const shook = (u) => (u > KEEPS.shakes[0] && u < KEEPS.shakes[1] ? sin(((u - KEEPS.shakes[0]) / (KEEPS.shakes[1] - KEEPS.shakes[0])) * PI * 6) : 0);
const lifted = (u) => ramp(...KEEPS.lifts, u) * (1 - ramp(...KEEPS.puts, u));
/** Three pulls at it, each longer than the last. */
const PULLS = [[0.34, 0.4], [0.46, 0.53], [0.59, 0.7]];
const pull = (u) => PULLS.reduce((k, [a, b]) => max(k, ramp(a, a + 0.035, u) * (1 - ramp(b - 0.01, b + 0.02, u))), 0);
const holds = (u) => ramp(0.2, 0.3, u) * (1 - ramp(0.75, 0.84, u));
const blend = (k, A, B) => { const out = {}; for (const q in A) out[q] = lerp(A[q], B[q] ?? A[q], k); return out; };

export const JACKAL_KIND = {
  calm: CALM, up: UP, plain: ['side', 'lunge', 'overhead'],
  // Low and long, the hook before him.
  run: { lean: 0.46, twist: 0.34, turn: 0.1, crouch: 0.1, rx: 0.36, re: -1.1, rb: -0.56, lx: -0.35, ly: -0.47, lz: 0.7, le: -1.78, hx: -0.2, jaw: 0.24 },
  habits: [
    ({ into: u }) => {
      const [up, away] = [ramp(...DRILL.up, u) * (1 - ramp(...DRILL.home, u)), ramp(...DRILL.sweep, u)];
      return { ...blend(up, CALM, blend(away, SALUTE, DOWN)), u1: 0.34 * heel(u), z1: 0.1 * heel(u) };
    },
    ({ into: u }) => { const h = heard(u); return { hy: h, twist: -0.12 * h, hz: 0.1 * h, hx: 0.02 - 0.12 * Math.abs(h) - 0.07 * sniffs(u), crouch: 0.02 + 0.03 * Math.abs(h), jaw: 0.02 + 0.05 * sniffs(u) }; },
    ({ into: u }) => { const [k, q] = [lifted(u), shook(u)]; return { hz: 0.3 * k - 0.05 * q, hy: 0.24 * k, hx: 0.02 + 0.3 * ramp(...KEEPS.takes, u) * (1 - ramp(...KEEPS.lifts, u)) + 0.2 * ramp(...KEEPS.puts, u) * (1 - ramp(KEEPS.lets, KEEPS.lets + 0.05, u)), lean: 0.02 + 0.05 * k, twist: 0.1 * k }; },
    ({ into: u }) => { const [k, q] = [holds(u), pull(u)]; return { lean: 0.02 + 0.12 * k + 0.1 * q, twist: -0.06 * k, hx: 0.24 * k - 0.44 * q, hz: 0.1 * q * sin(u * 200), crouch: 0.02 + 0.04 * q, jaw: 0.02 }; },
  ],
  blows: {
    // Drawn right back, and flat across.
    side: [
      stance({ lean: 0.12, twist: 0.95, turn: 0.5, crouch: 0.1, fwd: -0.06, rx: -0.06, ry: 0.8, rz: 0.19, re: -1.58, rb: 0.25, ra: 0.82, rr: 1.88, lx: -0.66, ly: -0.6, lz: 0.84, le: -1.58, x0: 0, z0: 0.34, x1: 0.1, z1: -0.24, hy: -0.4, jaw: 0.1 }, UP),
      stance({ lean: 0.34, twist: -0.78, turn: -0.4, crouch: 0.13, fwd: 0.12, rx: -0.59, ry: -0.68, rz: 0.06, re: -0.85, rb: 0.06, ra: 0.01, rr: 1.65, lx: -0.47, ly: -0.14, lz: 0.92, le: -0.1, z0: -0.22, z1: 0.36, hy: 0.3, jaw: 0.3 }, UP), { swing: 0.19, late: 0.04, past: 0.16, hold: 0.26, back: 0.56 },
    ],
    // A long step, and the point.
    lunge: [
      stance({ lean: 0.22, twist: 0.7, turn: 0.44, crouch: 0.17, fwd: -0.16, rx: 1, ry: 0.23, rz: 1.21, re: -1.67, rb: -0.31, ra: -0.8, rr: 0.44, lx: -1.33, ly: -0.54, lz: 0.53, le: -1.23, z0: 0.3, z1: -0.3, hy: -0.3, jaw: 0.06 }, UP),
      stance({ lean: 0.5, tip: 0.12, twist: -0.44, turn: -0.2, crouch: 0.17, fwd: 0.26, rx: -1.07, ry: -0.49, rz: 0.68, re: -0.94, rb: 0.51, ra: 0.74, rr: 0.7, lx: -0.17, ly: -0.6, lz: 0.79, le: -0.08, z0: -0.46, z1: 0.56, hy: 0.2, jaw: 0.4 }, UP), { swing: 0.15, late: 0.02, past: 0.06, hold: 0.26, back: 0.6 },
    ],
    // Over his head and down, on one knee.
    overhead: [
      stance({ lean: -0.2, twist: 0.4, turn: 0.16, crouch: 0, fwd: -0.05, rx: -1.66, ry: 0.08, rz: 0.35, re: -1.61, rb: -2.78, ra: 0.55, rr: 0.46, lx: -1.23, ly: -0.6, lz: 0.37, le: -0.59, z0: 0.22, z1: -0.2, hy: -0.15, jaw: 0.2 }, UP),
      stance({ lean: 0.62, tip: 0.2, twist: -0.2, turn: -0.1, crouch: 0.24, fwd: 0.1, rx: -1.21, ry: 0.09, rz: -0.03, re: -0.2, rb: 0.2, ra: 0, rr: -0.15, lx: 0.14, ly: -0.6, lz: 0.62, le: -0.88, z0: 0.4, z1: -0.34, hy: 0.05, jaw: 0.45 }, UP), { swing: 0.17, past: 0.05, hold: 0.36, back: 0.6 },
    ],
  },
  // The blow turns his face to one side; he turns it back.
  stagger: stance({ lean: -0.14, twist: -0.3, turn: -0.14, crouch: 0.1, rx: 0.67, ry: 0.37, rz: 0.32, re: -1.33, rb: -0.86, ra: 0.53, rr: 0.06, lx: -0.5, ly: 0.2, lz: 0.6, le: -0.9, z0: 0.16, z1: -0.3, hx: -0.1, hy: 0.8, hz: 0.24, jaw: 0.42 }, CALM),
  beat: { breaths: 3, every: 5.6, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    listens(m, dt, C, s);
    masked(m, C);
    keeps(m, dt, C);
    m.model.walk.legs[1].held = habitOf(m, 0) * smooth(ramp(DRILL.heel[0] - 0.01, DRILL.heel[0] + 0.03, C.into) * (1 - ramp(DRILL.heel[2], DRILL.heel[2] + 0.02, C.into)));
    trails(m, dt, C);
    burns(m, dt, C, s, wind);
    // The end of the hook goes into the floor.
    m.model.fighter.weapon.sunk = blow === 'overhead' && s != null ? 0.05 * ramp(-0.05, 0, s) * (1 - ramp(0.5, 0.8, s)) : 0;
    sheds(m, C, s, wind, blow);
  },
  fall: { way: 1, knees: 0.7, down: 2.06, gone: 3.6, drop: null },
  fallen: relieved,
};
/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === JACKAL_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _a = new Vector3();
const _d = new Vector3();
const _e = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const at = (o, [x, y, z]) => o.set(x * U, y * U, z * U);

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** Each ear goes its own way: round to a noise, flat back at a run or when he is hit. */
function listens(m, dt, C, s) {
  const p = m.model.parts;
  const t = clock(m);
  const up = m.man?.up || 0;
  const u = C.into;
  const hear = habitOf(m, 1);
  const flat = max(C.run * C.pace, s == null ? 0 : 0.8, clamp(C.hk, 0, 1), m.state === 'stagger' ? 1 : 0, 0.7 * habitOf(m, 3) * pull(u));
  const E = (m.ears ||= [-1, 1].map(() => ({ x: { x: 0, v: 0 }, y: { x: 0, v: 0 } })));
  p.ears.forEach((o, i) => {
    const side = i ? 1 : -1;
    // A twitch now and then, one ear at a time.
    const tick = sin(t * (0.9 + 0.23 * i) + i * 2) > 0.965 ? 1 : 0;
    const round = hear * (i ? ramp(0.24, 0.27, u) * (1 - ramp(0.4, 0.43, u)) * 1.1 - ramp(0.5, 0.53, u) * 0.7 * (1 - ramp(0.7, 0.72, u)) : ramp(0.52, 0.55, u) * (1 - ramp(0.66, 0.69, u)) * 1.1 - ramp(0.22, 0.25, u) * 0.7 * (1 - ramp(0.43, 0.46, u)));
    const x = spring(E[i].x, 0.1 * up * (1 - flat) - 0.85 * flat - 0.24 * tick, 240, 17, dt);
    const y = spring(E[i].y, side * (0.16 + round + 0.5 * flat + 0.5 * tick), 200, 16, dt);
    o.rotation.set(x, y, side * -0.1 * flat);
  });
  // The ring in the left one hangs, and is late for everything he does.
  hangsBy(p.ring, _d.set(-(m.avx || 0) * 0.12 + (m.yawRate || 0) * 0.1 * cos(m.vyaw || 0), -1, -(m.avz || 0) * 0.12 - (m.yawRate || 0) * 0.1 * sin(m.vyaw || 0)), soon(dt, 11));
}

/** From the chest, where he has it by the muzzle. */
const MUZZLE = [-2.5, JACKAL_BONES.neck[1] + 0.2, 9.4];
/** It gives a very little, at the throat. */
function masked(m, C) {
  const { model } = m;
  const p = model.parts;
  const u = C.into;
  const on = habitOf(m, 3);
  const k = on * pull(u);
  p.mask.position.set(0, 0.7 * U * k, 0.3 * U * k);
  p.mask.rotation.set(-0.09 * k, 0, 0);
  if (on > 0) reachTo(model, at(_a, [MUZZLE[0], MUZZLE[1] + 2.2 * k, MUZZLE[2] - 0.6 * k]), on * smooth(holds(u)), -0.6, 3 * U);
}

/* ------------------------------------------------------------ the jar ------------------------------------------------------------ */

/** From his wrist, the middle of his palm. */
const PALM = 2.6 * U;
/** Off its hook: in his hand, at his ear, shaken, and on the hook again. Otherwise it swings there. */
function keeps(m, dt, C) {
  const { model } = m;
  const p = model.parts;
  const u = C.into;
  const on = smooth(habitOf(m, 2));
  const [fb, lr] = drift(m, C, clock(m), 1);
  swing(m, 'jar', p.jar, dt, { x: clamp(-p.hip.rotation.x - fb, -0.9, 0.2), z: clamp(lr - 0.06, -0.5, 0.02), stiff: 60, damp: 4 });
  at(p.jar.position, JACKAL_AT.jar);
  if (!(on > 0)) return;
  const [take, lift, q] = [ramp(...KEEPS.takes, u) * (1 - ramp(KEEPS.lets, KEEPS.lets + 0.07, u)), lifted(u), shook(u)];
  // Where it hangs, and where his ear is, both from the chest.
  p.hip.updateMatrix();
  p.body.updateMatrix();
  _n.copy(p.body.matrix).invert();
  at(_a, [JACKAL_AT.jar[0] + JAR.mid[0], JACKAL_AT.jar[1] + JAR.mid[1], JACKAL_AT.jar[2]]).applyMatrix4(_n);
  at(_v, [-10.2, JACKAL_BONES.neck[1] + 5.6 + 1.3 * q, 2.4]);
  _a.lerp(_v, smooth(lift));
  reachTo(model, _a, on * smooth(take), -0.6, PALM);
  const has = on * ramp(KEEPS.lifts[0] - 0.03, KEEPS.lifts[0], u) * (1 - ramp(KEEPS.puts[1], KEEPS.puts[1] + 0.02, u));
  if (!(has > 0)) return;
  // His fingers are round it, and it is the right way up.
  placeOf(p.handL, p.hip, _m);
  _e.set(1.9 * U, -2.7 * U, 0).applyMatrix4(_m);
  p.jar.rotation.set(p.jar.rotation.x * (1 - has), 0, lerp(p.jar.rotation.z, 0.3 * lift + 0.3 * q, has));
  _e.sub(at(_w, JAR.mid).applyQuaternion(p.jar.quaternion));
  p.jar.position.lerp(_e, smooth(has));
}

/* ------------------------------------------------------------ what trails from him ------------------------------------------------------------ */

function trails(m, dt, C) {
  const p = m.model.parts;
  const t = clock(m);
  const up = m.man?.up || 0;
  const [fb, lr] = drift(m, C, t, 1);
  const lean = p.hip.rotation.x;
  const going = min(1, hypot(m.avx || 0, m.avz || 0) / 4);
  // His brush hangs, and streams out behind him when he runs.
  p.tail.forEach((o, i) => {
    const wag = 0.1 * sin(t * (1.3 + up * 1.4) - i * 0.9) * (0.5 + 0.5 * up) + 0.14 * sin(C.a - i * 0.8) * C.pace;
    swing(m, `tail${i}`, o, dt, { x: i ? -0.16 + 0.14 * going * C.run - 0.1 * up * (i > 1 ? 1 : 0) : 0.44 - lean * 0.8 + 0.9 * going * C.run + 0.24 * up + 0.4 * fb, z: wag + lr * 0.6 - (m.yawRate || 0) * 0.05 * (i + 1), stiff: 70 - 14 * i, damp: 7 });
  });
  // The ends of the linen hang down whatever his arms are doing.
  p.strips.forEach((o, i) => {
    _d.set(-(m.avx || 0) * 0.2 + 0.1 * sin(t * 1.7 + i * 2), -1, -(m.avz || 0) * 0.2 + 0.1 * sin(t * 1.3 + i));
    hangsBy(o, _d, soon(dt, 9 - 2 * i));
  });
}

/* ------------------------------------------------------------ the lamps ------------------------------------------------------------ */

const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.1 * hot), k * (1 + 0.4 * hot));
function burns(m, dt, C, s, wind) {
  const t = clock(m);
  const up = m.man?.up || 0;
  const coil = s == null || s > 0 ? 0 : ramp(-wind, -0.05, s);
  const B = (m.burns ||= { k: 0.8 });
  // Trimmed low at his post, and up for you. He shuts them, now and then.
  const blink = up < 0.5 && s == null && sin(t * 0.71) > 0.996 ? 0.5 : 0;
  B.k += (0.78 + 0.22 * up + 0.5 * coil - 0.4 * clamp(C.hk, 0, 1) - blink - B.k) * soon(dt, 16);
  lights(m.model.fire, B.k * (1 + 0.04 * sin(t * 11) * sin(t * 5.3)), coil);
}

const GRAIN = [0xc09650, 0xa27a3e, 0x7e5c30];
const GOLD = [SUN.white, SUN.sunHi, SUN.gold];
const EDGES = [[20, 5.2], [24, 6.6], [28, 6.2], [31.4, 3.6]];
/** Sand: out of his wrappings, off his feet, and off the edge of the blade. */
function sheds(m, C, s, wind, blow) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const u = C.into;
  const grain = (R) => GRAIN[(R() * 3) | 0];
  const falls = (o, x, y, z, R) => { o.localToWorld(_v.set((x + (R() - 0.5)) * U, y * U, (z + (R() - 0.5)) * U)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.2, -0.2, (R() - 0.5) * 0.2, grain(R), 0.04 + R() * 0.03, 0.8, 5); };
  for (const { R } of monsterEvents(m, 'runs', 3 + 9 * C.pace, true)) falls(R() < 0.5 ? p.elbowL : p.armR, 0, -6.5, 0, R);
  for (const { R } of monsterEvents(m, 'jarred', 40, habitOf(m, 2) > 0.6 && Math.abs(shook(u)) > 0.3)) falls(p.jar, 0, -3.4, 0.6, R);
  for (const { R } of monsterEvents(m, 'under', 34, habitOf(m, 3) > 0.6 && pull(u) > 0.5)) falls(p.head, (R() - 0.5) * 4, 0, 3, R);
  const beats = habitOf(m, 0) > 0.6 && u > DRILL.heel[2];
  if (beats && !m.heeled) { p.footR.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 9, 1.6, GRAIN[0]); }
  m.heeled = beats;
  if (s == null) { m.struck = null; m.stood = null; return; }
  // He sets his feet before he does anything.
  if (s < 0 && s > -wind * 0.6 && m.stood !== m.stateN) { m.stood = m.stateN; p.footL.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 6, 1.4, GRAIN[0]); }
  for (const { R } of monsterEvents(m, 'trail', 50, s > -0.15 && s < 0.1)) {
    const [y, z] = EDGES[(R() * 4) | 0];
    p.hand.localToWorld(_v.set(0, y * U, z * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.5, 0.2 + R() * 0.4, (R() - 0.5) * 0.5, R() < 0.5 ? GOLD[(R() * 3) | 0] : grain(R), 0.05 + R() * 0.05, 0.4, 1);
  }
  if (s < 0 || s > 0.3 || m.struck === m.stateN) return;
  m.struck = m.stateN;
  if (blow === 'side') return;
  if (blow === 'lunge') { p.footR.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 10, 2, GRAIN[0]); return; }
  p.hand.localToWorld(_v.set(0, 29 * U, 6 * U));
  g.fx.dust?.(_v.x, m.y, _v.z, 12, 2.4, GRAIN[0]);
  g.fx.burst?.(_v.x, m.y + 0.15, _v.z, GOLD, 14, 3.6, 0.08, 0.45);
}

/* ------------------------------------------------------------ relieved ------------------------------------------------------------ */

/** When he is on his knees; lays the blade before him; bows; when the mask lets go of him, and he of everything; and when the lamps in it go out. */
const END = { kneel: [0.05, 0.5], lays: 0.36, bow: [0.6, 1], mask: 1.16, fold: [1.44, 2.04], jar: 1.74, lamps: [2.5, 3.1] };
const turned = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
/** Each joint as he kneels, as he bows, and on his side: laid as they laid the dead before there were tombs, his knees drawn up. */
const endsOf = (side) => ({
  base: [turned(0.02), turned(0.1), turned(0.06, 0.12 * side, -1.5 * side)], body: [turned(0.06), turned(0.5), turned(0.55, 0.1 * side, 0.06 * side)], head: [turned(0.05), turned(0.86), turned(0.6, 0, -0.16 * side)],
  legL: [turned(-0.12, 0, -0.1), turned(-0.2, 0, -0.1), turned(-1.5, 0, -0.04)], legR: [turned(-0.12, 0, 0.1), turned(-0.2, 0, 0.1), turned(-1.3, 0, 0.04)],
  kneeL: [turned(1.7), turned(1.76), turned(2)], kneeR: [turned(1.7), turned(1.76), turned(1.9)], footL: [turned(1.2), turned(1.2), turned(0.5)], footR: [turned(1.2), turned(1.2), turned(0.7)],
  armL: [turned(-0.5, 0, -0.2), turned(-0.2, 0, -0.16), turned(-1.1, 0, -0.1)], armR: [turned(-1, 0, 0.1), turned(-0.2, 0, 0.16), turned(-1.3, 0, 0.1)],
  elbowL: [turned(-0.4), turned(-0.3), turned(-1.7)], elbowR: [turned(-0.2), turned(-0.3), turned(-1.5)],
});
/** `u` seconds from his death. */
function relieved(m, dt, u) {
  const { root, parts: p, walk: W, fighter: F, fire } = m.model;
  const { base } = F;
  const o = m.obj;
  const side = m.deadSide || 1;
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.relieved ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), k: m.burns?.k ?? 0.8, ends: endsOf(side),
    balls: [...W.legs.flatMap((L) => [[L.knee, 0, 0, 0.4, 2.2], [L.knee, 0, -6, 0, 1.9], [L.foot, 0, -1, 3, 1.4], [L.foot, 0, -1.5, 5, 1], [L.foot, 0, -1.8, -1, 0.9]]), [p.hip, -3, -1, 0, 3], [p.hip, 3, -1, 0, 3], [p.body, -6.6, 10.8, 0, 3], [p.body, 6.6, 10.8, 0, 3], [p.head, 0, 4, -0.4, 3.6], [p.elbowL, 0, -0.4, 0, 1.9], [p.elbowR, 0, -0.4, 0, 1.9], [p.handL, 0, -2.4, 0, 1.8], [p.handR, 0, -2.4, 0, 1.8]].map(([j, ...v]) => [j, ...v.map((n) => n * U)]),
    lets: [
      { o: p.mask, at: END.mask, v: [-0.12 * side, 0.3, 0.5], spin: [1.6, 0, -0.5 * side], lie: 'side', big: true, bounce: 0.3 },
      { o: p.jar, at: END.jar, v: [-0.7, 0.3, 0.5], spin: [1, 0, 2], lie: 'roll', r: JAR.r * U, bounce: 0.4 },
    ],
  });
  const t = clock(m);
  const kneel = ramp(...END.kneel, u) ** 1.4;
  const bow = smooth(ramp(...END.bow, u));
  const fold = clamp((u - END.fold[0]) / (END.fold[1] - END.fold[0]), 0, 1) ** 2;
  for (const [k, j] of Object.entries(joints)) {
    const [a, b, c] = D.ends[k];
    j.quaternion.copy(D.from[k]).slerp(a, kneel).slerp(b, bow).slerp(c, fold);
  }
  p.body.scale.setScalar(1);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  base.position.set(lerp(D.at.x, F.at.x, kneel) + 7 * U * side * fold, lerp(D.at.y, F.at.y, kneel), lerp(D.at.z, F.at.z - 3 * U, kneel));
  const high = 9;
  base.position.y -= (high - under(o, D.balls, high)) * ramp(0, 0.12, u);
  base.position.y += 0.02 * sin(clamp((u - END.kneel[1]) / 0.12, 0, 1) * PI) + 0.03 * sin(clamp((u - END.fold[1]) / 0.14, 0, 1) * PI);
  p.handL.rotation.set(0, 0, 0);
  // Laid down across before him, as he was taught to.
  dropHeld(m, p.hand, dt, u, { from: END.lays, to: [-0.55, 1.34], turn: PI / 2 - 0.12, over: PI / 2, long: 0.3 });
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0.04 * fold, open: 0.06 * kneel });
  // On his knees it is rucked up under him, and on his side he has it pressed flat.
  p.skirts.scale.set(lerp(1, 0.9, fold), lerp(1, 0.72, kneel * (1 - fold)), 1);
  o.updateWorldMatrix(true, true);

  /* The mask comes away over his bowed head, and lies looking at you. */
  const slips = ramp(END.bow[1] - 0.02, END.mask, u);
  if (!m.boneFall?.all[0].free) { p.mask.position.set(0, 4.4 * U * slips, 0.4 * U * slips); p.mask.rotation.set(-0.16 * slips, 0, 0); }
  p.jaw.rotation.x = lerp(p.jaw.rotation.x, 0.34, soon(dt, 5));
  p.ears.forEach((e, i) => e.rotation.set(-0.3 * bow, (i ? 1 : -1) * 0.3, 0));
  if (!m.boneFall?.all[1].free) hangsBy(p.jar, _d.set(0, -1, 0), soon(dt, 12));
  const g = m.game;
  fallApart(m, u, D.lets, (q, hard) => { if (hard > 0.8 && g?.fx) { q.o.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 5, 1.2, GRAIN[0]); } });
  // What is loose on him settles on the floor beside him.
  for (const [i, s] of [...p.strips, ...p.tail].entries()) {
    if (i < 2) hangsBy(s, _d.set(0, -1, 0), soon(dt, 12));
    else s.rotation.set(lerp(s.rotation.x, i === 2 ? 0.5 : 0, soon(dt, 5)), 0, lerp(s.rotation.z, 0.12, soon(dt, 5)));
    if (i > 1 || fold > 0.4) layAlong(m, s);
  }
  if (m.boneFall?.all[0].free) { hangsBy(p.ring, _d.set(0, -1, 0), soon(dt, 12)); layAlong(m, p.ring); } else hangsBy(p.ring, _d.set(0, -1, 0), soon(dt, 12));

  /* They burn on in it for a while, with nobody behind them. */
  const out = ramp(...END.lamps, u);
  lights(fire, max(0.03, lerp(D.k, 0.9, bow) * (1 - out) * (1 + 0.3 * out * sin(t * 31) + 0.05 * sin(t * 9))));
  if (!g?.fx?.emit) return;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  if (once('knees', END.kneel[1])) { p.hip.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 12, 2.2, GRAIN[0]); }
  if (once('down', END.fold[1])) { p.body.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 18, 2.8, GRAIN[0]); }
  // There is nothing in him but sand.
  for (const { R } of monsterEvents(m, 'empties', 70, u > END.mask && u < END.fold[1] + 0.7)) {
    p.head.localToWorld(_v.set((R() - 0.5) * 3 * U, 1.4 * U, 2 * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, -0.3, (R() - 0.5) * 0.3, GRAIN[(R() * 3) | 0], 0.05 + R() * 0.05, 0.9, 5);
  }
  for (const { R } of monsterEvents(m, 'goes', 12, out > 0.4 && u < END.lamps[1] + 0.8)) { p.mask.getWorldPosition(_v); g.fx.emit(_v.x + (R() - 0.5) * 0.2, _v.y + 0.2, _v.z + (R() - 0.5) * 0.2, 0, 0.5 + R() * 0.3, 0, [0x4a4038, 0x6a5a48][(R() * 2) | 0], 0.09 + R() * 0.08, 1.1, -0.1); }
}

const LOOK = {
  unit: U, bones: JACKAL_BONES, burns: true, kind: JACKAL_KIND, held: 'khopesh', skirts: 'skirts', skirtTop: -1.2,
  weapon: { grip: -0.1, palm: 0.1, out: 0.6, span: [-0.14, 0.06] }, hem: { stiff: 80, damp: 7, wide: 0.12 }, gait: { stride: 1, lift: 0.18, swing: 0.6 },
  extra(p, hang) {
    p.mask = hang(p.head, [0, 0, 0], 'mask');
    p.jaw = hang(p.mask, JACKAL_AT.jaw, 'chops');
    p.ears = [[-1, 'L'], [1, 'R']].map(([s, k]) => hang(p.mask, [s * JACKAL_AT.ear[0], JACKAL_AT.ear[1], JACKAL_AT.ear[2]], `ear${k}`));
    p.ring = hang(p.ears[0], JACKAL_AT.ring, 'ring');
    p.jar = hang(p.hip, JACKAL_AT.jar, 'jar');
    p.strips = [hang(p.elbowL, [-0.9, -7.6, -0.9], 'strip'), hang(p.armR, [1, -8, -1.2], 'strip')];
    p.tail = [];
    TAIL.lengths.forEach((_, i) => p.tail.push(hang(i ? p.tail[i - 1] : p.hip, i ? [0, -TAIL.lengths[i - 1], 0] : TAIL.at, `tail${i}`)));
    [0.44, -0.16, -0.16].forEach((x, i) => { p.tail[i].rotation.x = x; });
  },
};
export function buildTombJackal() {
  const model = buildMan(tombJackalForm(), LOOK);
  model.fire.toneMapped = false;
  return model;
}
