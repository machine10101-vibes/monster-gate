import { Matrix4, Quaternion, Vector3 } from 'three';
import { HOUR_S, worldHour, worldMs } from '../../../world/worldClock.js';
import { clamp, lerp, ramp, smooth, soon, spring } from '../../beastMoves.js';
import { fallApart } from '../../boneFall.js';
import { clock } from '../../elfRig.js';
import { dropHeld, placeOf, reachTo } from '../../fighterMoves.js';
import { buildMan, stance, swing } from '../../man.js';
import { many, nothing } from '../../manyLegs.js';
import { monsterEvents } from '../../monsterDice.js';
import { tone } from '../looks.js';
import { APRON_AT, COG_AT, DIAL, DRUM, EYE, GLASS_AT, HAND, LINK, SENT_BONES, SENT_U, SWING, TRAIN, WEIGHT, sentinelForm } from '../sentinelForm.js';

/**
 * How a Brass Sentinel goes about it (its body is src/entities/grand/sentinelForm.js). It is a clock, and does nothing but by the click: its
 * head goes round a notch at a time, and what it winds up it winds up tooth by tooth. The dial on its breast has World 1's own time on it.
 *
 * At its post it stands with the sword upright at its shoulder and its pendulum going. For you it puts up a palm, and levels the point. It winds
 * its trunk back at the waist and cuts across, and goes on right round to where it was; or its hand comes out of its sleeve on a rod, sword
 * and all; or the sword goes up as the hand of a clock does, to twelve, and drops. Left alone it sets its watch, runs down and winds itself up again,
 * takes off its head to look about with, and salutes a Keeper who has not come by for a long time. Struck down its weights run out.
 */
const { abs, cos, exp, floor, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;
const U = SENT_U;
const fract = (v) => v - floor(v);
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** `u` from 0 to 1 by `n` clicks: over quickly, and then it waits for the next. */
const geared = (u, n) => { const k = clamp(u, 0, 1) * n; return (floor(k) + smooth(min(1, (k - floor(k)) / 0.5))) / n; };

const CALM = stance({ lean: -0.02, twist: 0, turn: 0, crouch: 0, rx: 0.03, ry: 0.12, rz: 0.06, re: -1.37, rb: -1.57, ra: -0.04, rr: 0.06, lx: -0.12, ly: 0, lz: 0.3, le: -0.3, x0: -0.02, z0: 0, x1: 0.02, z1: 0 });
const UP = stance({ lean: 0.1, twist: 0.42, turn: 0.26, crouch: 0.07, rx: -0.32, ry: -0.79, rz: 0.56, re: -1.16, rb: -0.41, ra: 0.3, rr: 0, lx: -1.3, ly: 0, lz: 0.2, le: -0.4, lw: -0.9, x0: -0.05, z0: 0.24, x1: 0.08, z1: -0.24 }, CALM);

/* ------------------------------ what it gets up to, by how far into it it is, 0 to 1 ------------------------------ */

/** It has lost some minutes: it puts a finger to the hand of its own dial, and puts it on, and on; and looks to see. */
const WATCH = { taps: [0.4, 0.52] };
const atDial = within(0.14, 0.26, 0.66, 0.76);
const late = (u) => ramp(0.08, 0.16, u) - WATCH.taps.reduce((k, a) => k + 0.5 * ramp(a - 0.05, a, u), 0);
/** It runs down, and its head goes with it; and it finds the chain, and winds. */
const PULLS = [[0.4, 0.45], [0.5, 0.55], [0.6, 0.65]];
const pulling = (u) => PULLS.reduce((k, [a, b]) => max(k, ramp(a, b, u) * (1 - ramp(b + 0.005, b + 0.04, u))), 0);
const wound = (u) => PULLS.reduce((k, [a, b]) => k + ramp(a, b, u) / PULLS.length, 0);
const ranDown = (u) => ramp(0.08, 0.3, u) * (1 - wound(u));
const atChain = within(0.3, 0.38, 0.68, 0.76);
/** Its head comes off with a quarter turn; it is held out, as a lamp is; and goes on again. */
const LAMP = { takes: [0.1, 0.17], turns: [0.17, 0.21], lifts: [0.21, 0.32], home: [0.63, 0.73], shuts: [0.73, 0.77], lets: [0.78, 0.84], at: [-12, 20, 12.5] };
const holds = (u) => ramp(...LAMP.takes, u) * (1 - ramp(...LAMP.lets, u));
const lifted = (u) => ramp(...LAMP.lifts, u) * (1 - ramp(...LAMP.home, u));
/** Which way it is shone. */
const SHINES = [[0.34, 0.36, -0.55], [0.4, 0.42, -1.15], [0.46, 0.5, 0.3], [0.53, 0.55, 0.95], [0.6, 0.63, 0]];
const steps = (list, u) => list.reduce((n, [a, b, to]) => lerp(n, to, ramp(a, b, u)), 0);
/** Up before its face; a step out of the way; and it sees them by. */
const PASSES = [[0.36, 0.38, -0.9], [0.42, 0.44, -0.5], [0.48, 0.5, 0], [0.54, 0.56, 0.45], [0.6, 0.62, 0.85], [0.7, 0.74, 0]];
const salutes = within(0.12, 0.2, 0.68, 0.76);
const aside = within(0.24, 0.32, 0.76, 0.86);
const SALUTE = { lean: -0.04, twist: 0, rx: -0.5, ry: -0.3, rz: 0, re: -1.4, rb: -PI / 2, ra: 0, rr: 0 };

/** How many teeth each windup has, and how long before it lands it lets go. */
const TEETH = { side: 4, lunge: 3, overhead: 5 };
export const SENTINEL_KIND = {
  calm: CALM, up: UP, plain: ['side', 'lunge', 'overhead'],
  run: { lean: 0.2, crouch: 0.07, lx: 0.1, lz: 0.3, le: -1, lw: 0 },
  habits: [
    ({ into: u }) => { const k = atDial(u); return { hx: 0.7 * within(0.1, 0.2, 0.7, 0.8)(u), hy: -0.1 * k, twist: 0.06 * k, lean: -0.02 + 0.03 * k }; },
    ({ into: u }) => { const [d, p, k] = [ranDown(u), pulling(u), atChain(u)]; return { lean: -0.02 + 0.3 * d + 0.03 * p, crouch: 0.09 * d + 0.02 * p, hx: 0.55 * d, hz: 0.24 * d, hy: -0.4 * k, roll: -0.1 * k - 0.06 * p, twist: -0.1 * k, rx: 0.1 + 0.16 * d }; },
    ({ into: u }) => { const k = lifted(u); return { lean: -0.02 + 0.06 * k, twist: 0.2 * holds(u) - 0.16 * steps(SHINES, u) * k, x0: -0.02 - 0.05 * k, z0: 0.08 * k, z1: -0.08 * k }; },
    ({ into: u }) => { const [k, a] = [salutes(u), aside(u)]; const out = {}; for (const q in SALUTE) out[q] = lerp(CALM[q], SALUTE[q], k); return { ...out, hy: steps(PASSES, u) * k, hx: 0.1 * k, side: 0.16 * a, x0: -0.02 + 0.2 * a, x1: 0.02 + 0.22 * a, turn: -0.24 * a, twist: -0.24 * a }; },
  ],
  /** What it winds up goes by the tooth. */
  time(s, wind, blow) {
    const { swing: a = 0.17, late: b = 0.035 } = SENTINEL_KIND.blows[blow][2];
    const free = min(a, wind * 0.45) - b;
    return s > -free ? s : geared((s + wind) / (wind - free), TEETH[blow]) * (wind - free) - wind;
  },
  blows: {
    // Wound back at the waist; across; and on round, to where it was.
    side: [
      stance({ lean: 0.06, twist: 1.3, turn: 0.4, crouch: 0.12, rx: -0.41, ry: 0.08, rz: 0.51, re: -1.6, rb: 0.13, ra: 1.17, rr: 1.85, lx: -1.1, ly: -0.5, lz: 0.4, le: -0.6, lw: 0, z0: 0.3, z1: -0.24 }, UP),
      stance({ lean: 0.2, twist: -0.8, turn: -0.3, crouch: 0.12, rx: -0.78, ry: -0.03, rz: 0.18, re: -1.11, rb: -0.03, ra: -0.31, rr: 1.59, lx: 0.1, lz: 1.1, le: -0.5, lw: 0, z0: 0.12, z1: 0.06 }, UP), { swing: 0.2, late: 0.06, past: 0.1, hold: 0.14, back: 0.56 },
    ],
    // Its hand comes out of its sleeve.
    lunge: [
      stance({ lean: 0.06, twist: 0.8, turn: 0.5, crouch: 0.14, fwd: -0.14, rx: 0.68, ry: -0.01, rz: 1.04, re: -2.1, rb: -0.26, ra: -0.85, rr: 0, lx: -1.4, ly: 0, lz: 0, le: -0.2, lw: -0.4, z0: 0.3, z1: -0.3 }, UP),
      stance({ lean: 0.4, tip: 0.1, twist: -0.5, turn: -0.2, crouch: 0.14, fwd: 0.24, rx: -0.77, ry: 0.45, rz: -0.65, re: -1.66, rb: -0.11, ra: -0.05, rr: 0, lx: 0.5, lz: 0.7, le: -0.5, lw: 0, z0: 0.5, z1: -0.44 }, UP), { swing: 0.13, late: 0.02, past: 0.04, hold: 0.32, back: 0.55 },
    ],
    // Up to twelve, and down.
    overhead: [
      stance({ lean: -0.14, twist: 0.12, turn: 0.1, crouch: -0.02, rx: -2.2, ry: 0.2, rz: -0.28, re: -0.18, rb: -1.61, ra: -0.09, rr: 0, two: 1, lw: 0, z0: 0.2, z1: -0.2, hx: -0.1 }, UP),
      stance({ lean: 0.6, tip: 0.2, twist: -0.1, turn: -0.06, crouch: 0.2, fwd: 0.1, rx: -1.4, ry: -0.23, rz: -0.08, re: -0.12, rb: 1.13, ra: 0.03, rr: 0, two: 1, lw: 0, z0: 0.4, z1: -0.36, hx: 0 }, UP), { swing: 0.15, late: 0, past: 0.03, hold: 0.36, back: 0.55 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: -0.36, turn: -0.12, crouch: 0.1, rx: 0.18, ry: 0.84, rz: 0.86, re: -1.3, rb: -0.73, ra: 0.25, rr: 0.3, lx: -0.5, lz: 1.1, le: -0.6, lw: 0, z0: 0.16, z1: -0.32, hx: -0.2, hy: 0.6, hz: 0.3 }, CALM),
  // It does not breathe.
  beat: { breaths: 0, every: 7.2, slouch: 0 },
  after: (stand, m, dt, s) => reaches(m, dt, s),
  each(m, dt, C, s, wind, blow) {
    const B = worksOf(m);
    const own = habitsOf(m);
    const u = C.into ?? 0;
    B.up = m.man?.up || 0;
    whirls(m, dt, s, blow);
    if (own[2] > 0.002) lantern(m, own[2], u); else m.model.parts.head.position.copy(NECK);
    if (own[0] > 0.002) reachTo(m.model, dialHand(m, _a), smooth(clamp(own[0] * atDial(u), 0, 1)), -1.8, 3.4 * U);
    if (own[1] > 0.002) reachTo(m.model, chainAt(m, _a, 2.4 - 5.4 * pulling(u)), smooth(clamp(own[1] * atChain(u), 0, 1)), 0.5, 2.4 * U);
    clicksRound(m, dt, C, s);
    dials(m, dt, C, own[0] * late(u));
    looks(m, dt, C, { s, wind, blow, own, u });
    drives(m, dt, C, [own[1] * (9.5 * ranDown(u) - 1.6 * wound(u)), 0]);
    hangs(m, dt, C, s, blow);
    m.model.fighter.weapon.sunk = blow === 'overhead' && s != null ? 0.05 * ramp(-0.03, 0, s) * (1 - ramp(0.44, 0.7, s)) : 0;
    sheds(m, { s, wind, blow, own, u });
  },
  fall: { way: 1, flat: 0.37, knees: 1.36, down: 1.86, gone: 3.2, drop: null },
  fallen: (m, dt, u, D) => runsOut(m, dt, u, D),
};
/** How far it has gone over to each of its habits, 0 to 1. */
const habitsOf = (m) => SENTINEL_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
/** What it keeps from one frame to the next: how far its hand is out, how far round it is, where its eye is, and what each weight hangs by. */
const worksOf = (m) => (m.works ||= { rod: 0, spin: 0, up: 0, gone: 0, notch: null, yaw: { x: 0, v: 0 }, lens: { x: 0, v: 0 }, lids: 0.6, off: { x: 0, v: 0 }, long: REST.map((x) => ({ x, v: 0 })), lit: 0.9 });

const _a = new Vector3();
const _b = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const NECK = at(new Vector3(), ...SENT_BONES.neck);
const Y = new Vector3(0, 1, 0);

/* ------------------------------ its hand, and its waist ------------------------------ */

/** How far its hand comes out on its rod, and how long that takes to be drawn in again, by the tooth. */
export const ROD = { out: 10, from: -0.1, in: [0.34, 0.8], teeth: 4 };
function reaches(m, dt, s) {
  const B = worksOf(m);
  const { fighter: F } = m.model;
  const goes = m.atk === 'lunge' && s != null;
  const to = goes ? ramp(ROD.from, 0, s) * (1 - geared((s - ROD.in[0]) / (ROD.in[1] - ROD.in[0]), ROD.teeth)) : 0;
  // And drawn back up its sleeve as it is wound.
  B.rod += (to * ROD.out - (goes && s < ROD.from ? 1.2 * ramp(-0.5, -0.2, s) : 0) - B.rod) * soon(dt, goes ? 60 : 9);
  const y = -(SENT_BONES.grip + B.rod) * U;
  F.weapon.at.y = y;
  F.handR.position.y = y;
}
/** When the cut across goes on round, in seconds from its landing. */
export const ROUND = [0.02, 0.72];
/** Its trunk goes round on its hips, and its head stays on you. */
function whirls(m, dt, s, blow) {
  const B = worksOf(m);
  const p = m.model.parts;
  if (blow === 'side' && s != null) B.spin = s > ROUND[0] ? 1 - (1 - clamp((s - ROUND[0]) / (ROUND[1] - ROUND[0]), 0, 1)) ** 1.7 : 0;
  // Broken off, it still goes the rest of the way round.
  else B.spin = B.spin > 0 && B.spin < 1 ? B.spin + dt * 2.6 : 0;
  if (!(B.spin > 0 && B.spin < 1)) return;
  _q.copy(p.body.quaternion);
  p.body.rotation.y -= TAU * B.spin;
  p.head.quaternion.premultiply(_r.copy(p.body.quaternion).invert().multiply(_q));
  // Its free arm flies out as it goes, as the balls of a governor do.
  p.armL.rotation.z -= 0.7 * sin(PI * min(1, B.spin * 1.4));
}

/* ------------------------------ its head, and what it looks through ------------------------------ */

/** It looks about it by the notch: three to the second. */
function clicksRound(m, dt, C, s) {
  const B = worksOf(m);
  const { head } = m.model.parts;
  const n = floor(clock(m) * 3);
  const y = head.rotation.y;
  const k = (1 - C.pace) * (s == null && !(C.hk > 0) && m.state !== 'stagger' && !(B.spin > 0) ? 1 : 0);
  if (n !== B.notch || B.aim == null) { B.notch = n; B.aim = y; }
  B.stiff = lerp(B.stiff ?? 1, k, soon(dt, 12));
  const to = spring(B.yaw, k > 0.5 ? B.aim : y, 1100, 40, dt);
  head.rotation.y = lerp(y, to, B.stiff);
}
/** Its head is in its hand, and its hand is held out: how far round it has been turned in its collar, and shone. */
function lantern(m, w, u) {
  const { parts: p } = m.model;
  const k = lifted(u) * w;
  const up = sin(PI * clamp(k, 0, 1)) * 3;
  const quarter = -1.2 * w * ramp(...LAMP.turns, u) * (1 - ramp(...LAMP.shuts, u));
  p.head.position.lerpVectors(NECK, at(_v, ...LAMP.at), smooth(clamp(k, 0, 1)));
  p.head.position.y += up * U;
  p.head.quaternion.multiply(_q.setFromAxisAngle(Y, lerp(quarter, steps(SHINES, u) * 1.1, k)));
  // Its palm is at the rim of it, and then under it.
  _a.copy(p.head.position).add(at(_b, lerp(-6, 0, k), lerp(-0.6, -1.8, k), lerp(4.6, 0.4, k)));
  reachTo(m.model, _a, smooth(clamp(holds(u) * w, 0, 1)), lerp(0.9, 0.3, k), 2 * U);
}
/** Its spyglass, and the lids of that, and the light in it. */
const SHUT = { up: 1.24, low: 1.1 };
function looks(m, dt, C, { s, wind, own, u }) {
  const B = worksOf(m);
  const p = m.model.parts;
  const t = clock(m);
  const hurt = max(clamp(C.hk || 0, 0, 1), m.state === 'stagger' ? 0.8 : 0);
  const coil = s == null ? 0 : s < 0 ? ramp(-wind, -0.1, s) : 1 - ramp(0, 0.3, s);
  const out = 1.7 * B.up + 1.4 * coil + 2.6 * own[0] * atDial(u) + 2.6 * own[2] * lifted(u) - 2.6 * own[1] * ranDown(u) - 1.6 * hurt;
  p.tube.position.z = (EYE[2] + clamp(spring(B.lens, geared(clamp(out + 1.6, 0, 4.8) / 4.8, 6) * 4.8 - 1.6, 700, 30, dt), -2, 3.6)) * U;
  const blink = fract(t / 4.3) < 0.035 || fract(t / 11.7 + 0.4) < 0.014 ? 1 : 0;
  const wide = lerp(0.62, 0.86, B.up) - 0.36 * coil * (s < 0 ? 1 : -0.3) - 0.5 * own[1] * ranDown(u) + 0.3 * own[2] * lifted(u);
  B.lids = lerp(B.lids, clamp(wide, 0.1, 1) * (1 - blink) * (1 - smooth(clamp(hurt * 1.6, 0, 1))), soon(dt, 34));
  lids(p, B.lids);
  B.lit = lerp(B.lit, 0.86 + 0.16 * B.up + 0.5 * coil - 0.6 * own[1] * ranDown(u) + 0.04 * sin(t * 2.1), soon(dt, 14));
  glows(m, B.lit);
}
const lids = (p, open) => { p.lidU.rotation.set(-SHUT.up * open, 0, 0); p.lidD.rotation.set(SHUT.low * open, 0, PI); };
const glows = (m, k) => m.model.fire.color.setScalar(max(0.02, k));

/* ------------------------------ the clock ------------------------------ */

/** The hour and the minute, as World 1's sky has them, to the second: how far round the dial each is. */
export const hourNow = (ms = worldMs()) => { const h = worldHour(floor(ms / 1000) * 1000); return [fract(h / 12), fract(h)]; };
/** It beats seconds: its pendulum, and a tooth of the wheels in its back to each. */
function dials(m, dt, C, behind) {
  const B = worksOf(m);
  const p = m.model.parts;
  const T = worldMs() / 1000;
  const [h, n] = hourNow(T * 1000);
  const beat = fract(T);
  // It is over in a moment, and shakes.
  const tick = 1 - exp(-26 * beat) * cos(beat * 60);
  // A blow sets the hand whirling; and it comes back to the time.
  const hurt = clamp(C.hk || 0, 0, 1);
  if (hurt > (B.was || 0) + 0.2) B.off.v += 34;
  B.was = hurt;
  spring(B.off, 0, 60, 7, dt);
  hands(p, h - 0.012 * behind, n + (tick - 1) / HOUR_S - 0.15 * behind + B.off.x / TAU);
  p.swing.rotation.z = lerp(0.24, 0.42, B.up) * sin(PI * (T % 2)) + 0.4 * hurt * sin(clock(m) * 21);
  teeth(p, (T % 840) - beat + tick);
}
const hands = (p, h, n) => { p.hour.rotation.z = -TAU * h; p.minute.rotation.z = -TAU * n; };
const teeth = (p, n) => { p.train.rotation.z = (n * TAU) / 14; p.pinion.rotation.z = (-n * TAU) / 9 + 0.2; };
/** Where the end of the minute hand is, from its chest, and a finger before it: its elbow is held up and out, or its arm would go through its breast. */
function dialHand(m, out) {
  const a = m.model.parts.minute.rotation.z;
  return at(out, DIAL[0] - 3.4 * sin(a), DIAL[1] + 3.4 * cos(a), DIAL[2] + 3.2);
}

/* ------------------------------ what drives it ------------------------------ */

/** How far down each weight hangs, as it goes about: its left, and its right. */
const REST = [7, 10.5];
const CHAIN_AT = [DRUM[0] + 0.7, DRUM[1] - 0.6, DRUM[2] + 1.7];
/** As many links as there can be: from its belt to the floor, and what is wound on the drum. */
const LINKS = 18;
/** `up` of its links, from the weight's ring: `lies(i, out)` where each is that has come off it. */
function chained(o, long, lies = null) {
  for (const n of o.links) {
    for (let i = 0; i < LINKS; i++) {
      const y = 0.7 + i * LINK;
      if (lies) lies(i, _m); else if (y > long + 0.4) _m.copy(nothing); else _m.makeTranslation(0, y * U, 0);
      n.setMatrixAt(i, _m);
    }
    n.instanceMatrix.needsUpdate = true;
  }
}
function drives(m, dt, C, more) {
  const B = worksOf(m);
  const p = m.model.parts;
  const hurt = clamp(C.hk || 0, 0, 1);
  p.chains.forEach((o, i) => {
    const side = i ? 1 : -1;
    // They jump on their chains as it is struck, and at each step it takes.
    const long = spring(B.long[i], REST[i] + more[i] - 2.4 * hurt + 0.5 * C.pace * abs(sin(C.a + i)), 260, 15, dt);
    p.weights[i].position.y = -max(1, long) * U;
    chained(p.weights[i], long);
    swing(m, `drive${i}`, o, dt, { x: -p.hip.rotation.x + 0.16 * C.pace * sin(C.a + i * PI) + 0.2 * C.pace * C.run, z: -p.hip.rotation.z + side * (0.07 + 0.06 * C.pace), stiff: 46, damp: 3.4 });
  });
}
/** Where it takes hold of the chain at its left hip, `y` from the drum: from its chest. */
function chainAt(m, out, y) {
  const { body } = m.model.parts;
  at(out, -CHAIN_AT[0], CHAIN_AT[1] + y, CHAIN_AT[2] + 1).sub(body.position);
  return out.applyQuaternion(_q.copy(body.quaternion).invert());
}

/* ------------------------------ the rest of what turns on it ------------------------------ */

function hangs(m, dt, C, s, blow) {
  const p = m.model.parts;
  const lean = p.hip.rotation.x;
  const hurry = C.pace * C.run;
  for (const [k, side] of [['L', -1], ['R', 1]]) {
    const arm = p[`arm${k}`];
    p[`cap${k}`].quaternion.identity().slerp(arm.quaternion, 0.4);
    // The cog at its shoulder is what its arm goes by.
    p[`cog${k}`].rotation.x = 1.7 * arm.rotation.x + 1.2 * p[`elbow${k}`].rotation.x;
    const leg = p[`leg${k}`].rotation;
    p[`tas${k}`].rotation.set(clamp(leg.x, -1.2, 0.3) * 0.94, 0, clamp(leg.z, -0.5, 0.5) * 0.7 + side * 0.03);
  }
  const step = C.pace * abs(sin(C.a));
  swing(m, 'apron', p.apron, dt, { x: clamp(min(-lean, p.legL.rotation.x * 0.5, p.legR.rotation.x * 0.5) - 0.08 * step, -0.8, 0.2), z: -p.hip.rotation.z + 0.05 * sin(C.a) * C.pace, stiff: 120, damp: 9 });
  swing(m, 'rear', p.rear, dt, { x: clamp(max(-lean, p.legL.rotation.x * 0.5, p.legR.rotation.x * 0.5) + 0.3 * hurry, -0.2, 0.7), z: -p.hip.rotation.z, stiff: 90, damp: 8 });
  if (blow === 'side' && s != null) p.cogL.rotation.x += TAU * worksOf(m).spin;
}

const SPARKS = [0xfff0c0, 0xffc850, 0xff9a30];
const STARS = [0xffffff, 0x9fd8ff, 0x4a86e8];
function sheds(m, { s, wind, blow, own, u }) {
  const g = m.game;
  if (!g?.fx) return;
  const B = worksOf(m);
  const p = m.model.parts;
  /* The clicks of it, for whoever is near. */
  const free = s != null && s < 0 ? floor(clamp((s + wind) / (wind * 0.7), 0, 1) * TEETH[blow]) : null;
  const key = free != null ? `w${free}` : own[1] > 0.5 ? `p${PULLS.filter(([a]) => u > a).length}` : own[2] > 0.5 ? `h${SHINES.filter(([a]) => u > a).length}` : null;
  if (key !== B.heard) {
    const P = g.player?.pos;
    const near = P ? clamp(1.1 - hypot(P.x - m.x, P.z - m.z) / 14, 0, 1) : 0;
    if (key && B.heard !== undefined && near) try { tone(g, free != null ? 760 + 90 * free : 980, 0.03, 'square', 0.024 * near, 0); } catch { /* node tests stub fx */ }
    B.heard = key;
  }
  // Sparks from its waist as it goes round.
  for (const { R } of monsterEvents(m, 'grinds', 46, B.spin > 0.04 && B.spin < 0.7)) {
    p.hip.localToWorld(at(_v, (R() - 0.5) * 7, 4, (R() - 0.5) * 7));
    g.fx.emit?.(_v.x, _v.y, _v.z, (R() - 0.5) * 5, 0.6 + R() * 1.4, (R() - 0.5) * 5, SPARKS[(R() * 3) | 0], 0.05 + R() * 0.04, 0.4, 9);
  }
  if (s == null) { m.struckAt = null; return; }
  if (s < 0.01 || s > 0.3 || m.struckAt === m.stateN) return;
  m.struckAt = m.stateN;
  p.hand.localToWorld(at(_v, 0, HAND.point - 1, 0));
  if (blow === 'overhead') { g.fx.dust?.(_v.x, m.y, _v.z, 14, 2.6, 0x8a94b8); g.fx.burst?.(_v.x, m.y + 0.15, _v.z, SPARKS, 18, 4, 0.08, 0.5); } else if (blow === 'lunge') g.fx.burst?.(_v.x, _v.y, _v.z, STARS, 12, 3, 0.07, 0.35);
}

/* ------------------------------ its end ------------------------------ */

/** By seconds since: its weights run to the floor, and their chains off their drums; it goes round on what is left, slower; its head is off; its eye goes out. */
export const END = { floor: 0.56, frees: 0.66, whirl: 1.24, turns: 3, head: 1.7, peers: [2.24, 2.4], out: [2.56, 2.86] };
function runsOut(m, dt, u, { over = 0 } = {}) {
  const { parts: p, root } = m.model;
  const B = worksOf(m);
  const g = m.game;
  const side = m.deadSide || 1;
  const D = (m.ranOut ||= {
    long: B.long.map((o) => o.x), spin: B.spin > 0 && B.spin < 1 ? B.spin : 0, minute: p.minute.rotation.z, teeth: p.train.rotation.z, at: p.head.position.clone(),
    lets: [
      ...p.weights.map((o, i) => ({ o, at: END.frees, v: [(i ? 1 : -1) * 0.5, 0.2, 0.3], spin: [1.2, 0, (i ? -1 : 1) * 2.2], lie: 'long', bounce: 0.12 })),
      { o: p.head, at: END.head, v: [0.5 * side, 1.5, 1.1], spin: [3.4, 0, -2.6 * side], lie: 'side', big: true, bounce: 0.3 },
    ],
  });
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  const free = (i) => m.boneFall?.all[i]?.free;
  // It goes over the points of its shoes, and they are long.
  root.position.y += 2.8 * U * sin(PI * clamp(over, 0, 1));
  /* What drove it runs out, faster and faster. */
  const k = clamp(u / END.floor, 0, 1) ** 2;
  p.chains.forEach((o, i) => {
    const w = p.weights[i];
    if (free(i)) return;
    placeOf(o, root, _m);
    const high = _m.elements[13] / U;
    o.rotation.set(o.rotation.x * (1 - soon(dt, 10)), 0, o.rotation.z * (1 - soon(dt, 10)));
    const long = min(lerp(D.long[i], high - WEIGHT.long, k), high - WEIGHT.long);
    w.position.y = -long * U;
    chained(w, long);
  });
  /* It goes round on its hips, and its arms go out; and its hands go round, and its wheels. */
  const run = clamp(u / END.whirl, 0, 1);
  const left = 1 - run;
  const gone = 1 - left ** 2;
  // (By the turn it is in: once it has stopped it falls as anybody does.)
  if (run < 1) { const a = lerp(D.spin, END.turns, gone); p.body.rotation.y = -TAU * (a - Math.round(a)); }
  const flung = smooth(clamp(left * 1.5, 0, 1)) * ramp(0, 0.2, u);
  p.armR.rotation.set(lerp(p.armR.rotation.x, -0.1, flung), lerp(p.armR.rotation.y, 0, flung), lerp(p.armR.rotation.z, 1.3, flung));
  p.armL.rotation.set(lerp(p.armL.rotation.x, -0.1, flung), lerp(p.armL.rotation.y, 0, flung), lerp(p.armL.rotation.z, -1.3, flung));
  p.minute.rotation.z = D.minute - TAU * 4 * gone;
  p.train.rotation.z = D.teeth + TAU * 2 * gone;
  p.pinion.rotation.z = -1.55 * p.train.rotation.z;
  p.swing.rotation.set(-over * 0.5, 0, 0.7 * left * sin(u * 17));
  for (const [q, s] of [['L', -1], ['R', 1]]) {
    p[`cap${q}`].quaternion.identity().slerp(p[`arm${q}`].quaternion, 0.4);
    p[`tas${q}`].rotation.set(clamp(p[`leg${q}`].rotation.x, -1.2, 0.3) * (1 - over), 0, s * 0.05);
  }
  p.apron.rotation.x += (0.3 * over - p.apron.rotation.x) * soon(dt, 8);
  p.rear.rotation.x += (0.1 * over - p.rear.rotation.x) * soon(dt, 8);
  /* Its head turns with it no longer, and then is not on it. */
  if (!free(2)) p.head.position.lerpVectors(D.at, NECK, ramp(0, 0.2, u));
  B.rod += (0 - B.rod) * soon(dt, 8);
  p.handR.position.y = -(SENT_BONES.grip + B.rod) * U;
  // The sword goes out of its fist as that comes round.
  dropHeld(m, p.hand, dt, u, { from: 0.34, to: [1.15, 0.5], turn: 0.5, long: 0.44 });
  root.updateMatrixWorld(true);
  fallApart(m, u, D.lets, (q, hard) => {
    if (!(hard > 0.8) || !g?.fx) return;
    q.o.getWorldPosition(_v);
    g.fx.dust?.(_v.x, m.y, _v.z, 7, 1.6, 0x8a94b8);
    g.fx.burst?.(_v.x, m.y + 0.1, _v.z, SPARKS, 8, 2.6, 0.06, 0.4);
  });
  p.weights.forEach((w, i) => { if (free(i)) strewn(w, i ? 1 : -1, ramp(END.frees, END.frees + 0.5, u)); });
  /* It has one more look. */
  const peers = geared(clamp((u - END.peers[0]) / (END.peers[1] - END.peers[0]), 0, 1), 2);
  p.tube.position.z = lerp(p.tube.position.z, (EYE[2] - 1.4 + 4 * peers) * U, soon(dt, 26));
  const out = ramp(...END.out, u);
  B.lids = lerp(B.lids, lerp(0.3 + 0.5 * peers, 0.16, out), soon(dt, 16));
  lids(p, B.lids);
  glows(m, lerp(B.lit * lerp(1, 0.6, run) + 0.5 * peers, 0, out) * (1 + 0.14 * sin(u * 57) * (1 - out)));
  if (!g?.fx) return;
  if (once('ran', END.floor)) p.weights.forEach((o) => { o.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 8, 2, 0x8a94b8); });
  if (once('down', SENTINEL_KIND.fall.down)) { p.body.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 18, 3, 0x8a94b8); g.fx.burst?.(_v.x, m.y + 0.3, _v.z, SPARKS, 16, 3.6, 0.07, 0.5); }
  for (const { R } of monsterEvents(m, 'grinds', 40, u > 0.1 && u < END.whirl)) { p.hip.localToWorld(at(_v, (R() - 0.5) * 7, 4, (R() - 0.5) * 7)); g.fx.emit?.(_v.x, _v.y, _v.z, (R() - 0.5) * 5, 0.6 + R() * 1.4, (R() - 0.5) * 5, SPARKS[(R() * 3) | 0], 0.05 + R() * 0.04, 0.4, 9); }
}
/** A chain that has come off its drum lies along the floor after the weight, in curves. */
function strewn(w, side, k) {
  w.getWorldQuaternion(_q).invert();
  _w.set(0, -1, 0).applyQuaternion(_q);
  // Across the way it lies, and level.
  _b.crossVectors(Y, _w).normalize();
  if (!(_b.lengthSq() > 0.5)) _b.set(1, 0, 0);
  chained(w, LINKS * LINK, (i, out) => {
    const far = min(1, i / 4);
    const [down, wide] = [(WEIGHT.thick - 0.65) * far * k, side * sin(i * 0.52) * 2.4 * far * k];
    out.makeTranslation((_w.x * down + _b.x * wide) * U, (0.7 + i * LINK * lerp(1, 0.86, k)) * U + (_w.y * down + _b.y * wide) * U, (_w.z * down + _b.z * wide) * U);
  });
}

/* ------------------------------ put together ------------------------------ */

const LOOK = {
  unit: U, bones: SENT_BONES, burns: true, kind: SENTINEL_KIND, held: 'sword',
  weapon: { grip: -0.34, palm: 0.12, out: 0.5, span: [-0.42, -0.24] }, gait: { stride: 0.96, lift: 0.17, swing: 0.6 },
  extra(p, hang) {
    p.tube = hang(p.head, EYE, 'tube');
    p.lidU = hang(p.tube, [0, 0, GLASS_AT - 0.6], 'lid');
    p.lidD = hang(p.tube, [0, 0, GLASS_AT - 0.6], 'lid');
    p.hour = hang(p.body, [DIAL[0], DIAL[1], DIAL[2] + 0.4], 'hour');
    p.minute = hang(p.body, [DIAL[0], DIAL[1], DIAL[2] + 0.85], 'minute');
    p.swing = hang(p.body, SWING.at, 'pendulum');
    p.train = hang(p.body, TRAIN[0], 'train');
    p.pinion = hang(p.body, TRAIN[1], 'pinion');
    p.apron = hang(p.hip, APRON_AT, 'apron');
    p.rear = hang(p.hip, [0, -0.6, -0.4], 'rear');
    p.chains = [];
    p.weights = [];
    for (const [i, side, k] of [[0, -1, 'L'], [1, 1, 'R']]) {
      const mine = ([x, y, z]) => [x * side, y, z];
      p[`cap${k}`] = hang(p.body, mine(SENT_BONES.shoulder), `cap${k}`);
      p[`cog${k}`] = hang(p[`cap${k}`], mine(COG_AT), `cog${k}`);
      p[`tas${k}`] = hang(p.hip, mine([SENT_BONES.leg[0] + 0.2, -0.6, 0.4]), `tasset${k}`);
      p.chains.push(hang(p.hip, mine(CHAIN_AT), null));
      p.weights.push(hang(p.chains[i], [0, -REST[i], 0], 'weight'));
    }
  },
};
export function buildBrassSentinel() {
  const form = sentinelForm();
  const model = buildMan(form, LOOK);
  const { parts: p, mat, fire } = model;
  fire.toneMapped = false;
  p.weights.forEach((w, i) => { w.links = many(w, form, 'link', mat, fire, LINKS); chained(w, REST[i]); });
  // For a picture of it as it is built: at its post, with the time on it.
  lids(p, 0.62);
  hands(p, 10.15 / 12, 9 / 60);
  p.chains.forEach((o, i) => { o.rotation.z = (i ? 1 : -1) * 0.07; });
  return model;
}
