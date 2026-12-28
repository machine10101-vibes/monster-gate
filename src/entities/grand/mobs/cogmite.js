import { Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { clamp, ease, glance, lerp, poseAt, ramp, smooth, soon, spring } from '../../beastMoves.js';
import { placeOf } from '../../fighterMoves.js';
import { hangForm } from '../../formRig.js';
import { aFoot, legTo, many, strides } from '../../manyLegs.js';
import { monsterEvents } from '../../monsterDice.js';
import { COG, COG_U, cogmiteForm } from '../cogmiteForm.js';
import { makeCritter } from '../critter.js';
import { LOOKS, edge, scatter, tone } from '../looks.js';

/**
 * The Cogmite of the Starfall Orrery (src/data/grandBestiary.js): how its pieces (src/entities/grand/cogmiteForm.js) are put together, and how
 * it goes. It scuttles low on eight points, each of which stays where it was put until it is lifted, and it ticks: standing still, the great wheel on its
 * back goes round by a tooth at a time. It has three ways of going for a hunter:
 *
 *   bite     up on its hind legs, so that the face on the under side of it is seen; down, and the cutters shut twice
 *   pounce   wound down flat on the floor; and off, with its cases open
 *   leap     right over in the air, and the wheel comes down first
 *
 * Left alone it winds itself, with a hind foot to its own crown; or takes out a wheel it has by it and trims the teeth; or feels along the floor for
 * something out of true; or opens its cases and airs its works. When it is struck down it falls on its back, and the wheel goes on.
 */
const { sin, cos, max, min, abs, exp, floor, hypot, PI } = Math;
const TAU = PI * 2;
const U = COG_U;
const L = LOOKS.brass;
const fract = (v) => v - floor(v);
const _inv = new Matrix4();
const _o = new Matrix4();
const [_a, _t, _v] = [new Vector3(), new Vector3(), new Vector3()];
const ONE = new Vector3(1, 1, 1);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
/** Which way its train of wheels is set, a side. */
const SET = Math.atan2(COG.look[1], COG.look[0]);

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

const LEG = Array.from({ length: 8 }, (_, i) => {
  const s = i % 2 ? -1 : 1;
  const n = i >> 1;
  const [[x, z], [a, b, c]] = [COG.feet[n], COG.hips[n]];
  return { s, n, x: x * s, z, hip: [a * s, b, c], set: (n + (s > 0 ? 0 : 1)) % 2 };
});
const BONES = [COG.femur, COG.tibia, COG.claw];

export function buildCogmite() {
  const form = cogmiteForm();
  const fire = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const order = (g, by = 'YXZ') => { g.rotation.order = by; return g; };
  const sides = [1, -1];
  const mine = ([x, y, z], s) => [x * s, y, z];
  const root = joint({ add() {} }, [0, 0, 0], null);
  const body = order(joint(root, COG.body, 'body'));
  const cases = sides.map((s) => order(joint(body, mine(COG.hinge, s), s > 0 ? 'caseL' : 'caseR')));
  const great = joint(body, COG.wheel, 'great');
  // Each set square to its window, and turned in its own plane.
  const wheels = ['train', 'pinion'].flatMap((k) => sides.map((s) => { const g = order(joint(body, mine(COG[k], s), k), 'ZYX'); g.rotation.z = s * SET; return g; }));
  const crown = joint(body, COG.crown, 'crown');
  const hands = ['hour', 'minute'].map((k, i) => joint(body, [COG.dial[0], COG.dial[1] - 0.3 - 0.5 * i, COG.dial[2]], k));
  const head = order(joint(body, COG.head, 'head'));
  const lids = joint(head, COG.lids, 'lids');
  const glass = joint(head, COG.glass, 'glass');
  const feelers = sides.map((s) => order(joint(head, mine(COG.feeler, s), s > 0 ? 'feelerL' : 'feelerR')));
  const cutters = sides.map((s) => joint(head, mine(COG.cutter, s), s > 0 ? 'cutterL' : 'cutterR'));
  const work = joint(root, [0, 6, 24], 'work');
  work.visible = false;
  const legs = ['femur', 'tibia', 'claw'].map((k) => many(root, form, k, mat, fire, LEG.length)[0]);
  const model = {
    root, body, head, mat, fire, legs, tris: form.tris,
    parts: { body, cases, great, wheels, crown, hands, head, lids, glass, feelers, cutters, work, strikers: [...cutters.map((node) => ({ node, kind: 'claw' })), { node: great, kind: 'blade' }], bust: head },
    settle,
  };
  // A picture of it is taken as it is built.
  const still = { model, obj: root, still: true, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 20; i++) { poseCogmite(still, 0.1, { t: 0 }); settle(still, 0.1); }
  for (const o of legs) o.computeBoundingBox();
  return model;
}

/* ------------------------------------------------------------ its blows ------------------------------------------------------------ */

/* What it does with itself, in units and radians: low, fwd, pitch (nose down), over (how far round it has gone in the air: 1 is all of it), twist (to its left),
   roll; hp, hy (its head); lid (-1 wide, 1 shut); cut (its cutters open); case (its cases); whirl (how fast the great wheel goes, over how it does);
   shake; feel (its feelers laid back); F, with its two front feet to (Fx, Fy, Fz), as much as F; and A, off the floor with all of them, drawn in by `tuck`. */
const front = (x, y, z, F = 1) => ({ F, Fx: x * F, Fy: y * F, Fz: z * F });
export const BLOWS = {
  bite: [
    [-0.55, {}],
    [-0.26, { low: -3, fwd: -6, pitch: -0.66, cut: 0.9, hp: 0.34, lid: -0.8, whirl: 0.6, feel: 0.6, ...front(12, 22, 14) }, 'out'],
    [-0.09, { low: -4, fwd: -7, pitch: -0.8, cut: 1.15, hp: 0.42, lid: -1, whirl: 1, feel: 1, shake: 0.6, ...front(13, 26, 12) }],
    [0, { low: 2.4, fwd: 11, pitch: 0.16, cut: -0.34, hp: -0.1, lid: 0.6, feel: 1, whirl: 1 }, 'in'],
    [0.09, { low: 1.4, fwd: 9, pitch: 0.02, cut: 0.86, hp: -0.2, hy: 0.16, lid: -0.4, feel: 1, whirl: 1 }, 'out'],
    [0.16, { low: 2.8, fwd: 13, pitch: 0.16, cut: -0.34, hp: -0.06, hy: -0.1, roll: 0.12, lid: 0.6, feel: 1, whirl: 0.6 }, 'in'],
    [0.32, { low: 2, fwd: 9, pitch: 0.08, cut: -0.3, hy: 0.22, roll: -0.14, lid: 0.4, feel: 0.6 }],
    [0.7, {}],
  ],
  pounce: [
    [-0.55, {}],
    [-0.3, { low: 3.8, fwd: -4, pitch: 0.03, cut: 0.7, hp: -0.12, lid: 0.5, feel: 1, whirl: 0.8 }, 'out'],
    [-0.13, { low: 4.4, fwd: -7, pitch: 0.02, cut: 0.95, hp: -0.16, lid: 0.7, feel: 1, whirl: 1.6, shake: 1 }],
    [-0.07, { low: -7, fwd: 3, pitch: -0.42, cut: 1.2, hp: 0.1, lid: -1, case: 0.8, A: 0.8, feel: 1, whirl: 2 }, 'out'],
    [0, { low: -2, fwd: 17, pitch: 0.24, cut: -0.3, hp: -0.1, lid: -0.6, case: 1, A: 0.4, feel: 1, whirl: 2 }, 'in'],
    [0.1, { low: 3.6, fwd: 17, pitch: 0.12, cut: -0.34, hp: -0.2, lid: 0.8, case: 0.8, feel: 1, whirl: 1 }, 'out'],
    [0.32, { low: 2, fwd: 9, pitch: 0.02, cut: -0.1, lid: 0.3, case: 0.2 }],
    [0.7, {}],
  ],
  leap: [
    [-0.55, {}],
    [-0.36, { low: 3.6, fwd: -3, pitch: -0.05, cut: 0.4, hp: 0.1, lid: 0.3, case: 0.5, feel: 0.6, whirl: 1.4 }, 'out'],
    [-0.24, { low: 4.2, fwd: -5, pitch: -0.12, cut: 0.4, hp: 0.16, lid: 0.7, case: 1, feel: 1, whirl: 3, shake: 1 }],
    [-0.13, { low: -19, fwd: 3, over: 0.2, cut: -0.3, hp: 0.8, lid: 0.8, case: 0.9, A: 1, tuck: 1, feel: 1, whirl: 4 }, 'out'],
    [-0.04, { low: -11, fwd: 13, over: 0.4, cut: -0.3, hp: 0.9, lid: 1, case: 0.5, A: 1, tuck: 1, feel: 1.4, whirl: 5 }, 'lin'],
    [0, { low: 4, fwd: 17, over: 0.48, cut: -0.3, hp: 0.9, lid: 1, case: 0.2, A: 1, tuck: 1, feel: 1, whirl: 5 }, 'in'],
    [0.1, { low: 5, fwd: 20, over: 0.54, cut: -0.3, hp: 0.8, lid: 1, case: 0.2, A: 1, tuck: 1, feel: 1, whirl: 5, shake: 1 }],
    [0.25, { low: -16, fwd: 19, over: 0.86, cut: 0.4, hp: 0.4, lid: -0.4, case: 0.8, A: 1, tuck: 0.5, feel: 0.6, whirl: 3 }, 'out'],
    [0.36, { low: 3.6, fwd: 15, over: 1, pitch: 0.1, cut: 0.5, lid: 0.4, case: 0.3, whirl: 1 }, 'in'],
    [0.5, { low: 0.4, fwd: 9, over: 1, cut: 0.2 }],
    [0.75, { over: 1 }],
  ],
};

/* ------------------------------------------------------------ how it carries itself ------------------------------------------------------------ */

const EVERY = 7;
/** What it does then, by its number; at 0 it only waits. */
export const [WINDS, TRIMS, FEELS, AIRS] = [1, 2, 3, 4];
/** With which foot it winds itself, and how often in the time that takes. */
const WINDER = 6;
const TURNS = 5;
/** How many times a second it ticks, and how much of a turn that is. */
const TICKS = 2;
const TOOTH = TAU / 18;
/** So long a tick takes, of the time there is for one. */
const ticks = (T) => floor(T * TICKS) + smooth(clamp(fract(T * TICKS) / 0.22, 0, 1));

const bodyOf = (m) => (m.clockwork ||= {
  now: 0, does: 0, habit: 0, calm: 1, P: {}, whole: true, seen: 0, act: null, s: null, trod: 0, ran: 0, fast: 0, wound: 0, works: 0, cases: { x: 0, v: 0 }, nose: { x: 0, v: 0 }, drop: { x: 0, v: 0 },
  feet: LEG.map(() => ({ ...aFoot(), want: 0 })), lit: 1,
});
const raise = (B, i, v, w) => { const F = B.feet[i]; if (w > F.want) { F.want = w; F.to.copy(v); } };
/** Where a place (x, y, z) on it is, from the middle of it. */
const on = (b, v, x, y, z) => at(v, x, y, z).applyQuaternion(b.quaternion).add(b.position);

/** Its pose this frame. `act` the blow it is about, `s` seconds from its landing, `wind` how long it winds up. */
export function poseCogmite(m, dt, { t, hk = 0, look = 0, act = null, s = null, wind = 0.55 }) {
  const { parts: p, fire } = m.model;
  const B = bodyOf(m);
  // World 1's clock, if that is what drives it (src/entities/monsterDice.js clockPhase): it ticks alike for whoever looks.
  B.now = m.lookPhase == null ? B.now + dt : t + (m.phase || 0);
  const T = B.now;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const keys = act && s != null ? BLOWS[act] : null;
  const P = keys ? poseAt(keys, s, wind, B.P) : B.P;
  if (!keys) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees.
  if (keys && (B.s == null || s < B.s - 0.3 || act !== B.act)) Object.assign(B, { whole: s < -0.3 * wind, seen: 0 });
  if (keys && !B.whole) { B.seen += dt; const k = ramp(0, 0.4, B.seen); for (const n in P) if (n !== 'over') P[n] *= k; }
  Object.assign(B, { act: keys ? act : null, s: keys ? s : null });
  const add = (from, by) => { for (const k in from) P[k] = (P[k] || 0) + from[k] * by; };

  /* What it does while it waits. */
  const size = m.baseScale || 1;
  const [vx, vz] = [(m.avx || 0) / size, (m.avz || 0) / size];
  const speed = hypot(vx, vz);
  const ahead = vx * sin(m.yaw || 0) + vz * cos(m.yaw || 0);
  const pace = ramp(0.06, 0.8, speed);
  const run = ramp(1.6, 4.4, speed);
  const yawing = clamp(m.yawRate || 0, -4, 4);
  const still = (1 - pace) * (1 - ramp(0.3, 0.9, abs(yawing)));
  const G = glance(m, t + 5, EVERY);
  let habit = 0;
  if (calm && !m.still) {
    const way = floor(G.what * 0.999 * 5);
    if (way !== B.habit && B.does < 0.02) B.habit = way;
    habit = way && way === B.habit ? ramp(0.04, 0.12, G.into) * (1 - ramp(0.86, 0.95, G.into)) * still : 0;
  }
  B.does += (habit - B.does) * soon(dt, calm ? 8 : 16);
  const own = (n) => (B.habit === n && !keys ? B.does : 0);
  const [winds, trims, feels, airs] = [WINDS, TRIMS, FEELS, AIRS].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, calm ? 2 : 8);
  // One tick, and it is felt all through it.
  const tick = exp(-fract(T * TICKS) * 9) * still;
  const turn = clamp((G.into - 0.14) / 0.7, 0, 1) * TURNS;
  const pull = fract(turn) < 0.6 ? smooth(fract(turn) / 0.6) : 1 - smooth((fract(turn) - 0.6) / 0.4);
  const flaps = airs * ramp(0.12, 0.2, G.into) * (1 - ramp(0.74, 0.78, G.into));
  add({ low: 0.8, pitch: -0.02 }, B.calm * still);
  add({ low: 1.4 + 0.5 * pull, pitch: -0.05, roll: -0.06, lid: 0.2 + 0.7 * ramp(0.1, 0.84, G.into), case: 0.08, whirl: 0.3 * ramp(0.3, 0.9, G.into) }, winds);
  add({ low: 1.8, pitch: -0.12, hp: 0.3, lid: 0.3, cut: 0.34 }, trims);
  add({ low: 2.4, fwd: 1.5, pitch: 0.08, hp: 0.06, hy: 0.55 * sin(T * 1.5), lid: -0.5 }, feels);
  add({ low: -1.4, pitch: 0.08, hp: -0.1, lid: 0.7, shake: 0.4 }, flaps);
  // Struck, it is knocked back on its heels, with its lids shut.
  if (hk > 0.01) add({ low: 2, fwd: -4, pitch: -0.16, hp: 0.3, lid: 1, case: 0.45, cut: 0.4, feel: 1 }, hk);
  const v = (k) => P[k] || 0;

  /* Its body, slung between its knees. */
  const over = v('over') < 0.985 ? v('over') : 0;
  const quick = soon(dt, keys ? 48 : 12);
  const lifts = [0, 0];
  for (const [i, F] of B.feet.entries()) if (F.u < 1) lifts[LEG[i].set] += sin(F.u * PI) / 4;
  const shiver = v('shake') * 0.016 * sin(T * 71);
  const nose = spring(B.nose, clamp(ahead * 0.03, -0.06, 0.1), 90, 9, dt);
  const b = p.body;
  // It comes down on its springs, and they give.
  const gives = spring(B.drop, 0.9 * (lifts[0] + lifts[1]) + 0.35 * tick, 220, 16, dt);
  const [, up] = COG.body;
  // (Whoever has gone right round is as it was: it does not unwind.)
  if (!over && b.rotation.x > PI) b.rotation.x -= TAU;
  const high = up - v('low') + gives - 1.2 * run * (keys ? 0 : 1);
  b.position.x += (0.5 * sin(T * 0.9) * still * U - b.position.x) * quick;
  b.position.y += (high * U - b.position.y) * soon(dt, keys ? 48 : 20);
  b.position.z += ((v('fwd') + 1.2 * pace * (keys ? 0 : 1)) * U - b.position.z) * quick;
  ease(b, v('pitch') + TAU * over + nose + shiver, v('twist') + 0.05 * clamp(yawing, -2, 2) + shiver, v('roll') + 0.05 * (lifts[0] - lifts[1]) - 0.03 * clamp(yawing, -2, 2) * pace, over ? 1 : quick);

  /* The wheels: by a tooth at a time as it stands, and all in one when it goes. */
  const goes = 1.6 * speed + 9 * v('whirl') + 7 * hk + 12 * flaps;
  B.fast += (goes - B.fast) * soon(dt, goes > B.fast ? 12 : 3);
  B.ran += dt * B.fast;
  const round = ticks(T) * TOOTH + B.ran;
  p.great.rotation.x = round;
  p.wheels.forEach((g, i) => { g.rotation.x = (i < 2 ? -1.2 : 2.25) * round; });
  p.crown.rotation.z = -(ticks(T) * 0.05 + (B.wound += winds * ramp(0, 0.1, pull) * (fract(turn) < 0.6 ? 1 : 0) * dt * 3.4));
  p.hands[1].rotation.y = -(ticks(T) * (TAU / 60) + B.ran * 1.3);
  p.hands[0].rotation.y = -(ticks(T) * (TAU / 720) + B.ran * 0.11 + 2);

  /* Its cases, on their hinges: they spring open, and clap to. */
  const open = spring(B.cases, v('case') + flaps * (0.9 + 0.12 * sin(T * 31)) + 0.04 * run * (0.5 + 0.5 * sin(T * 23)) + 0.03 * tick, 420, 24, dt);
  setCases(p, max(-0.02, open));

  /* Its head. */
  const h = p.head;
  const glances = calm ? G.yaw * 0.6 * (1 - B.does) : clamp(look, -0.7, 0.7);
  ease(h, v('hp') - (keys ? 0 : v('pitch') * 0.7) + (calm ? 0.12 * G.high * still * (1 - B.does) : 0) + 0.03 * tick - 0.5 * nose, v('hy') + glances * (keys ? 0.3 : 1), (calm ? 0.24 * G.tilt * (1 - B.does) * still : 0) + 0.12 * trims * sin(T * 1.7) + 0.16 * hk, soon(dt, keys ? 44 : 9));
  // It blinks, one lid with the other, on a tick.
  const blink = fract(T * 0.31) < 0.045 ? sin((fract(T * 0.31) / 0.045) * PI) : 0;
  const lid = clamp(max(v('lid') + (calm ? 0 : 0.34) * (keys ? 0 : 1), 2 * blink - 1), -1, 1);
  p.lids.rotation.x += (-0.62 + (lid > 0 ? 1.5 : 0.7) * lid - p.lids.rotation.x) * soon(dt, 34);
  const down = trims * ramp(0.1, 0.18, G.into) * (1 - ramp(0.82, 0.88, G.into));
  p.glass.rotation.x += (lerp(-2.15, 0.02, down) + 0.05 * sin(T * 9) * pace - p.glass.rotation.x) * soon(dt, 12);
  p.feelers.forEach((g, i) => {
    const side = i ? -1 : 1;
    const tap = feels * max(0, sin(T * 7 + i * PI)) ** 3;
    ease(g, lerp(0.06 * sin(T * 2.3 + i * 1.9) + 0.16 * tick * (i ? 1 : 0.4) + 0.1 * run * sin(T * 19 + i * 2), 1.42 - 0.34 * tap, feels) - 1.15 * v('feel') * (1 - feels) - 0.2 * trims, side * (0.1 + 0.08 * sin(T * 1.4 + i * 2.6) + 0.3 * feels), 0, soon(dt, 16));
  });
  // Its cutters are never quite at rest: at work they nibble, and coming at you they snap.
  const nibble = trims * ramp(0.2, 0.26, G.into) * (1 - ramp(0.74, 0.8, G.into));
  const snap = (calm ? 0.05 * max(0, sin(T * PI * TICKS)) ** 6 : keys ? 0 : 0.34 * max(0, sin(T * 11)) ** 4) + nibble * (0.16 * sin(T * 27) - 0.12);
  p.cutters.forEach((g, i) => ease(g, 0, (i ? -1 : 1) * (0.1 + v('cut') + snap), 0, soon(dt, keys ? 120 : 26)));

  /* In the air, or in a crouch, no part of it goes through the floor. */
  if (keys || hk > 0.05) b.position.y += max(0, sinks(m.model) + 0.1 * U);

  /* Which of its feet are not for standing on. */
  b.updateMatrix();
  for (const F of B.feet) F.want = 0;
  if (v('F') > 0.02) for (const i of [0, 1]) { const w = v('F'); raise(B, i, at(_t, (LEG[i].s * v('Fx')) / w, v('Fy') / w + 1.4 * sin(T * 22 + i * 2), v('Fz') / w), min(1, w)); }
  if (v('A') > 0.02) {
    const [A, tuck] = [v('A'), v('tuck')];
    for (const [i, { s: side, x, z, n }] of LEG.entries()) raise(B, i, on(b, _t, lerp(x * 0.95, side * 7.4, tuck), lerp(-6 + (n < 2 ? 3 : 0), -7.4, tuck), lerp(z * 1.3 + (n < 2 ? 7 : -5), z * 0.62, tuck)), min(1, A * 1.4));
  }
  if (winds > 0.01) {
    // A hind foot goes round behind it, to its crown.
    const a = lerp(-0.7, 0.9, pull);
    raise(B, WINDER, on(b, _t, 3.6 * cos(a), 0.8 + 3.6 * sin(a), -19.2), winds);
  }
  holds(m, B, { T, G, trims, nibble });
  for (const F of B.feet) F.up += (F.want - F.up) * soon(dt, keys ? 42 : 12);

  /* Its lamps: they burn up on the tick, and all they can as it comes. */
  const hot = keys && s < 0 ? clamp(1 + s / wind, 0, 1) : 0;
  B.lit += (0.9 + 0.14 * tick + 0.4 * hot + 0.5 * hk + 0.16 * (1 - B.calm) - B.lit) * soon(dt, 14);
  fire.color.setScalar(B.lit);
}
/** The wheel it is at work on: between its front feet, and turned there. */
function holds(m, B, { T, G, trims, nibble }) {
  const { parts: { work, body: b } } = m.model;
  const out = trims * ramp(0.1, 0.17, G.into) * (1 - ramp(0.8, 0.85, G.into));
  B.works = trims;
  work.visible = out > 0.03;
  if (trims < 0.01) return;
  on(b, _v, 0, -0.6 + 0.3 * nibble * sin(T * 13), 29);
  work.position.lerpVectors(on(b, _t, 0, -1, 19), _v, out);
  work.scale.setScalar(max(0.02, out));
  // By a tooth, and a tooth, and a tooth.
  work.rotation.set(floor(T * 3) * (TAU / 10) + smooth(clamp(fract(T * 3) * 3, 0, 1)) * (TAU / 10), 0, 0.12 * sin(T * 2.1));
  for (const i of [0, 1]) raise(B, i, _t.copy(_v).add(at(_a, LEG[i].s * 1.5, (i ? 2.7 : -2.7) * cos(T * 1.2), (i ? 0.8 : -0.8))), trims);
}
/** How far its two cases stand open, 0 to 1. */
function setCases(p, k) {
  p.cases.forEach((g, i) => { const s = i ? -1 : 1; g.rotation.set(0.62 * k, -s * 0.72 * k, -s * 0.34 * k); });
}

/** Once everything else about it is known, and where it is: its feet. */
export function settle(m, dt) {
  const { root } = m.model;
  const B = bodyOf(m);
  B.trod += strides(m, dt, B.feet, LEG, { unit: U, reach: 8, short: 3, rest: 1.2, high: 4.4, secs: [0.055, 0.16], loose: (F) => F.up > 0.6 });
  root.updateWorldMatrix(true, false);
  _inv.copy(root.matrixWorld).invert();
  B.feet.forEach((F, i) => {
    if (F.up > 0.002) F.now.lerp(F.to, smooth(clamp(F.up, 0, 1)));
    limb(m, i, F.now, i < 2 ? B.works * clamp(F.up, 0, 1) : 0);
  });
  for (const o of m.model.legs) o.instanceMatrix.needsUpdate = true;
}
const BENT = { arch: 2.5, most: 1.3 };
/** One of its legs, from its side to `foot`; its knee out to the side by `aside`, and not up. */
function limb(m, i, foot, aside = 0) {
  const { legs, parts: { body } } = m.model;
  on(body, _a, ...LEG[i].hip);
  legTo(_a, foot, BONES, U, LEG[i].s, (n, where, turned) => legs[n].setMatrixAt(i, _o.compose(where, turned, ONE)), aside > 0.01 ? { arch: lerp(2.5, 3, aside), most: 1.3, pole: _t.set(LEG[i].s * aside, 1 - 0.8 * aside, 0) } : BENT);
}
/** The corners of a piece: the furthest of it each way, and between. */
const cornersOf = new WeakMap();
function corners(geo) {
  if (cornersOf.has(geo)) return cornersOf.get(geo);
  const { array: a } = geo.attributes.position;
  const out = new Map();
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    let [best, far] = [0, -Infinity];
    for (let i = 0; i < a.length; i += 3) { const d = a[i] * x + a[i + 1] * y + a[i + 2] * z; if (d > far) [best, far] = [i, d]; }
    out.set(best, [a[best], a[best + 1], a[best + 2]]);
  }
  cornersOf.set(geo, [...out.values()]);
  return cornersOf.get(geo);
}
/** How far the lowest of it, but for its legs, is under the floor; under 0, over it. */
function sinks(model) {
  const { root, parts: { body, great, crown, cases, head, cutters, feelers } } = model;
  let low = Infinity;
  for (const g of [body, crown, ...cases, head, ...cutters, ...feelers]) {
    const { elements: e } = placeOf(g, root, _o);
    const { geometry } = g.children.find((o) => o.isMesh);
    for (const [x, y, z] of corners(geometry)) low = min(low, e[1] * x + e[5] * y + e[9] * z + e[13]);
  }
  // (The wheel goes round, and what it is on it cuts into: it stands by the middle of its teeth.)
  low = min(low, placeOf(great, root, _o).elements[13] - (COG.teeth - 1.3) * U);
  return -low;
}

/* ------------------------------------------------------------ its end ------------------------------------------------------------ */

/** When, in seconds: it is thrown over, it lies on its back on the wheel, and that drives it round till it has run down; twelve o'clock; and then it is so much brass. */
export const DONE = { up: 0.24, over: 0.66, stops: 2.05, strikes: 2.2, out: 2.5, gone: 2.7, dust: 0.6 };

/** It lies on its back, `u` seconds after it was struck down, thrown over to `side`. Gives how far round it has been driven. */
export function finishes(m, dt, u, side) {
  const { root, parts: p, mat, fire } = m.model;
  const B = bodyOf(m);
  const D = (B.end ||= { round: p.great.rotation.x, hands: p.hands.map((g) => g.rotation.y), feet: B.feet.map((F) => F.now.clone()) });
  const k = soon(dt, 20);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const flung = ramp(0, 0.16, u);
  const over = ramp(0.12, DONE.over, u);
  const land = u > DONE.over ? exp(-(u - DONE.over) * 7) * sin((u - DONE.over) * 24) : 0;
  // What there was in the spring, and what there is left of it.
  const runs = clamp((u - 0.1) / (DONE.stops - 0.1), 0, 1);
  const ran = 1 - (1 - runs) ** 2.4;
  const left = (1 - runs) ** 1.4;
  const b = p.body;
  b.position.x += (0 - b.position.x) * k;
  b.position.z += (0 - b.position.z) * k;
  b.rotation.set(-0.5 * flung * (1 - over) + 0.14 * over, 0, side * (PI + 0.2 * (1 - left * 0.6)) * over + 0.05 * land + 0.03 * left * sin(u * 34) * over);
  b.position.y = -40 * U;
  setCases(p, spring(B.cases, 0.32 + 0.6 * flung * (1 - over), 300, 16, dt));
  const lies = sinks(m.model) - 40 * U;
  const flies = (COG.body[1] + 8 * flung + 15 * sin(over * PI)) * U;
  b.position.y = max(lies, lerp(flies, lies, ramp(0.4, 1, over)));
  b.updateMatrix();
  p.great.rotation.x = D.round + 30 * ran;
  p.wheels.forEach((g, i) => { g.rotation.x = (i < 2 ? -1.2 : 2.25) * (D.round + 30 * ran); });
  p.crown.rotation.z = -D.round * 0.05 - 6 * ran;
  // Its hands go backwards, and stop together at twelve.
  p.hands.forEach((g, i) => { const from = D.hands[i]; const to = (Math.ceil(from / TAU) + (i ? 6 : 2)) * TAU; g.rotation.y = lerp(from, to, ran); });
  const limp = ramp(1, 2.1, u);
  ease(p.head, -0.5 * flung * (1 - over) + lerp(0.1, -0.34, limp) + 0.1 * left * sin(u * 26), 0.3 * left * sin(u * 9), 0, k);
  ease(p.lids, -1.3 * (1 - ramp(DONE.strikes, DONE.out, u)) + 0.9 * ramp(DONE.strikes, DONE.out, u), 0, 0, k);
  ease(p.glass, -2.15 + 0.9 * over, 0, 0, k);
  p.feelers.forEach((g, i) => ease(g, lerp(0.3 * sin(u * 23 + i * 2) * left, 0.5, limp), (i ? -1 : 1) * (0.1 + 0.4 * limp), 0, k));
  p.cutters.forEach((g, i) => ease(g, 0, (i ? -1 : 1) * (0.1 + 0.5 * left * abs(sin(u * 15)) + 0.24 * limp), 0, k));
  p.work.visible = false;
  B.feet.forEach((F, i) => {
    const { s, x, z, n } = LEG[i];
    const goes = ramp(0.04, 0.34, u);
    const folds = ramp(1.1 + 0.06 * ((i * 5) % 8), 1.7 + 0.07 * ((i * 3) % 8), u);
    // Its feet go on walking, on nothing.
    const a = u * 17 + LEG[i].set * PI + n * 0.7;
    on(b, _t, lerp(x * 0.86, s * 4.6, folds) + s * 1.4 * left * cos(a), lerp(-12 - 3 * left * max(0, cos(a)), -8.4 - 0.5 * n, folds), lerp(z * 1.05 + 5 * left * sin(a), z * 0.42, folds));
    F.now.copy(D.feet[i]).lerp(_t, goes);
    limb(m, i, F.now);
  });
  for (const o of m.model.legs) o.instanceMatrix.needsUpdate = true;
  const struck = u > DONE.strikes ? exp(-(u - DONE.strikes) * 5) : 0;
  fire.color.setScalar(max(0.05, (0.45 + 0.6 * left + 0.7 * struck) * (1 - ramp(DONE.out - 0.16, DONE.out, u))));
  mat.emissive.setRGB(0, 0, 0);
  return -side * 9 * ran * over;
}

function dead(m, dt, { u, side, bs, dissolve, fl }) {
  const o = m.obj;
  const g = m.game;
  o.scale.setScalar(bs);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  if (!m.clockwork) poseCogmite(m, dt, { t: 0 });
  o.rotation.y = m.yaw + finishes(m, dt, u, side || 1);
  const once = (name, when, act) => {
    if (u < when || fl[name]) return;
    fl[name] = true;
    try { act(); } catch { /* node tests stub fx */ }
  };
  once('cogHit', 0.02, () => { tone(g, 1500, 0.24, 'square', 0.05, -900); scatter(g, m.x, m.y + 0.7, m.z, [L.hi, L.hue, 0xffffff], 14, 4.4, 0.06, 0.6, 9, 3); });
  once('cogFell', DONE.over - 0.03, () => { g.fx.dust(m.x, m.y, m.z, 7, 1.7, L.dust); scatter(g, m.x, m.y + 0.2, m.z, L.chips, 12, 3.4, 0.07, 0.8, 9, 3); tone(g, 300, 0.26, 'square', 0.08, -190); });
  // Slower, and slower.
  for (let i = 0; i < 12; i++) once(`cogTick${i}`, DONE.over + (DONE.stops - DONE.over) * (i / 12) ** 0.62, () => tone(g, i % 2 ? 1500 : 1900, 0.025, 'square', 0.05 - 0.002 * i, 0));
  once('cogStrikes', DONE.strikes, () => { tone(g, 1320, 0.7, 'sine', 0.07, 0); tone(g, 1980, 0.5, 'sine', 0.035, 0); });
  if (u > DONE.over && u < DONE.stops - 0.3) {
    try { for (const { R } of monsterEvents(m, 'grinds', 26)) g.fx.emit(m.x + (R() - 0.5) * 0.4, m.y + 0.06, m.z + (R() - 0.5) * 0.4, (R() - 0.5) * 4, 1 + 2 * R(), (R() - 0.5) * 4, R() < 0.5 ? L.hi : L.hue, 0.05, 0.4, 9); } catch { /* the same */ }
  }
  m.lasts = DONE.gone + DONE.dust + 0.3;
  const gone = dissolve(DONE.gone, DONE.dust, [L.hue, ...L.chips], 5);
  o.scale.setScalar(bs * (1 - min(1, gone * gone)));
}

/* ------------------------------------------------------------ what the game calls ------------------------------------------------------------ */

/** Sparks off the wheel, for as long as it is on the floor. */
const grinds = (m, i) => i.atk === 'leap' && i.at > -0.02 && i.at < 0.12;

export default makeCritter('cogmite', {
  look: L,
  build: buildCogmite,
  height: 1.5,
  flare: [0.4, 0.28, 0.08],
  flips: true,
  pose(p, i, m) {
    poseCogmite(m, i.dt, { t: i.t, hk: i.hk, look: i.look, act: i.atk, s: i.at, wind: i.wind });
  },
  dead,
  live(m, i) {
    if (i.at === null || (i.at > 0 && !grinds(m, i))) return;
    // What comes off the wheel as it is wound up, and as it cuts.
    const q = grinds(m, i) ? i.point(1.5, 0.06) : i.point(-0.15, 1.24);
    const [s, c] = [sin(m.yaw), cos(m.yaw)];
    for (const { R } of monsterEvents(m, 'whet', grinds(m, i) ? 160 : 8 + 26 * clamp(1 + i.at / i.wind, 0, 1))) {
      const [a, up, r] = [-1.2 - 3 * R(), 0.8 + 2.4 * R(), (R() - 0.5) * 1.6];
      m.game.fx.emit(q.x, q.y, q.z, s * a - c * r, up, c * a + s * r, R() < 0.5 ? L.hi : L.hue, 0.045, 0.35, 9);
    }
  },
  land: {
    bite(m, { g, point }) {
      const q = point(1.6, 0.45);
      scatter(g, q.x, q.y, q.z, [0xffffff, L.hi, L.hue], 9, 4, 0.06, 0.45, 8, 2);
    },
    pounce(m, { g, yaw, point }) {
      const q = point(1.6, 0.4);
      for (const s of [-1, 1]) edge(g, L, q.x + cos(yaw) * s * 0.2, q.y, q.z - sin(yaw) * s * 0.2, yaw + s * 0.3, 1.4, { sweep: s * 1.3, thick: 0.35, life: 0.18 });
      scatter(g, q.x, q.y, q.z, L.chips, 9, 4, 0.07, 0.6, 8, 2.4);
    },
    leap(m, { g, point }) {
      const q = point(1.5, 0.1);
      scatter(g, q.x, q.y, q.z, [0xffffff, L.hi, L.hue], 22, 5.4, 0.06, 0.6, 9, 3.4);
      g.fx.dust(q.x, m.y, q.z, 6, 1.6, L.dust);
    },
  },
  tones: { wind: [1200, 0.3, 'square', 0.03, 600], bite: [2100, 0.04, 'square', 0.06, -1000], pounce: [560, 0.1, 'square', 0.06, -260], leap: [880, 0.24, 'sawtooth', 0.07, 500], fall: [360, 0.5, 'triangle', 0.08, -260] },
});
