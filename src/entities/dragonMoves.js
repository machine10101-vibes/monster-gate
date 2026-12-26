import * as THREE from 'three';
import { WING_HIGH, WING_OPEN, WING_SHUT, drapeWing, holdWing, wingBetween } from './dragonSail.js';
import { blowIn, blowTime, worldBlow } from './blow.js';
import { strokeAt } from './strokes.js';
import { dragonStroke } from './dragonBlow.js';
import { glance as lookAbout } from './beastMoves.js';

/**
 * How the great dragons move: the Darksycle Dragon (src/entities/darksycle.js), Volcanum (src/entities/volcanum.js) and
 * the Giant Budge Dragon (src/entities/giantBudge.js). Each brings his `frame`, the measure of his skeleton, and his `ways`, what is his own in how he goes about it; see WAYS.
 *
 * `poseDragon` decides how he holds himself this frame: the back, the neck, the tail and the wings. A pose is a
 * handful of numbers (STAND) that everything else is written over: his walk, his flight, each of his blows. Afterwards
 * `settleDragon` puts his feet where they belong. On the ground a foot stays exactly where it was set down until it
 * is lifted for the next step, whatever the body above it does, and the leg is bent to reach it; in the air the feet
 * are carried by the body. Then the skin of the wings is drawn over their bones.
 */
const TAU = Math.PI * 2;
const U = 0.05;
const { sin, cos, max, min, abs, PI, atan2, sqrt, hypot, floor } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (u) => u * u * (3 - 2 * u);
const step = (a, b, v) => smooth(clamp((v - a) / (b - a), 0, 1));
const turnTo = (a, b) => {
  const d = (b - a) % TAU;
  return d > PI ? d - TAU : d < -PI ? d + TAU : d;
};

/**
 * Standing at rest. In the rig's units and in radians; `lean` tips him nose down, about his hips when he rears and his
 * shoulders when he bows. `reach` throws the neck out long and low, `coil` draws it back into its S. `up` pitches the
 * gaze itself: the head keeps its own level whatever the neck does. `fold` is how far the wings are shut, `high` how
 * far they are raised over him instead, and `lift` how much higher than that they are held. `tail` raises it. `fore` and `hind` are how far those feet are carried by the body
 * instead of the ground (0 to 1), and `fy fz hy hz` where he carries them, from the hip.
 */
export const STAND = {
  y: 0.8, lean: 0, roll: 0, turn: 0, side: 0, chX: 0, chY: 0, chZ: 0, reach: 0, coil: 0, nY: 0, nZ: 0, up: 0.06, look: 0, tilt: 0, jaw: 0.03,
  fold: 1, high: 0, lift: 0, tail: 0, curl: 0, fore: 0, hind: 0, fy: -9, fz: -1.5, hy: -9.5, hz: -8.5,
};
const NAMES = Object.keys(STAND);
const TUCK = { fy: -9, fz: -1.5, hy: -9.5, hz: -8.5 };
/** What throwing the neck out turns each of its bones, and what drawing it back into its S does. */
const REACH = [0.3, 0.34, 0.16, -0.14, -0.3];
export const COIL = [-0.34, -0.42, -0.05, 0.6, 0.62];
const TURN = [0.1, 0.17, 0.21, 0.2, 0.16];
/** When in the stride each foot is set down, left before right. */
const BEAT = [0.25, 0.75, 0, 0.5];

/* ------------------------------------------------------------ blows ------------------------------------------------------------ */

/** [wound up, struck], over whatever he was doing. */
export const BLOWS = {
  // The whole neck drawn back like a snake's and thrown out behind the jaws.
  bite: [
    { y: -1.4, lean: -0.1, chX: -0.1, coil: 0.92, reach: -0.1, up: -0.24, jaw: 0.42, fold: 0.1, high: 1, lift: 0.22, tail: 0.05 },
    { y: -1.8, lean: 0.15, chX: 0.13, coil: -0.5, reach: 0.85, up: 0.16, jaw: 0.02, fold: 0.5, high: 0.35, lift: -0.05, tail: 0.1 },
  ],
  // Wound up on himself, then right round, the tail coming last.
  lash: [
    { y: -2.6, lean: 0.03, chY: -0.22, coil: 0.45, nY: -0.4, jaw: 0.35, fold: 0.4, high: 0.6, lift: 0.1, tail: 0.08 },
    { y: -2.2, lean: 0.07, coil: 0, reach: 0.3, jaw: 0.6, fold: 0.22, high: 0.1, lift: 0.1, tail: 0.06 },
  ],
  // Up on his hind legs under both wings, and down with all his weight.
  slam: [
    { y: 1.2, lean: -0.66, chX: -0.1, coil: 0.6, up: -0.3, jaw: 0.62, fold: 0, high: 0.7, lift: 0.5, tail: 0.17, fore: 1, fy: -11, fz: 6.5 },
    { y: -3.4, lean: 0.14, chX: 0.06, coil: -0.15, reach: 0.75, up: -0.12, jaw: 0.72, fold: 0.04, high: 0, lift: -0.55, tail: 0.06, fore: 0, fy: -15, fz: 4 },
  ],
  // Head back, wings up, and it goes out of him: what he throws when no World 1 is driving him.
  spit: [
    { y: -0.6, lean: -0.16, chX: -0.12, coil: 0.95, up: -0.28, jaw: 0.35, fold: 0, high: 1, lift: 0.3, tail: 0.06 },
    { y: -1.6, lean: 0.13, chX: 0.1, coil: -0.4, reach: 0.65, up: -0.02, jaw: 0.78, fold: 0.1, high: 0.2, lift: -0.2, tail: 0.02 },
  ],
};
export const HOW = { bite: { swing: 0.15, past: 0.1, hold: 0.2 }, lash: { swing: 0.3, late: 0.06, hold: 0.3 }, slam: { swing: 0.2, past: 0.08, hold: 0.34 }, spit: { swing: 0.16, past: 0.1, hold: 0.22, back: 0.4 } };
const PART = { y: 'body', lean: 'body', fore: 'body', fy: 'body', fz: 'body', chX: 'body', chY: 'body', coil: 'head', reach: 'head', nY: 'head', up: 'fore', jaw: 'head', fold: 'arm', high: 'arm', lift: 'arm', tail: 'blade' };

/** What each dragon may have as his own. */
export const WAYS = {
  stand: STAND, blows: BLOWS, how: HOW,
  // How fast he breathes, how long his stride is, how far his weight rolls from foot to foot.
  breath: 1.45, stride: 1, sway: 1,
  // How much of a stride each foot spends on the ground, walking and running.
  stay: [0.68, 0.58],
  // How high he picks his feet up.
  lifts: 1,
  // How far the last bone of a leg left behind him tips forward (up) or straightens out after its foot, fore and hind.
  trail: [0.85, 0.7],
  // How far his tail goes up when he is struck: for one who stands low, whose tail would go through the floor as he is knocked back.
  wince: 0,
  // At a hunter: how low he goes, how his neck is drawn back and thrown out, how high and how open his wings are held and how they are worked.
  hunt: { y: 0.8, coil: 0.3, reach: 0.24, high: 0.9, fold: 0, beat: 0.44, rate: 2.8 },
  // Where his feet are carried as he spins on them.
  spun: { fy: -15.2, fz: 0.5, hy: -14.6, hz: 1.5 },
  // The beat of his wings in the air, and climbing.
  fly: 5.6, climb: 7.4,
  // How far he stretches his neck out ahead of him up there.
  soar: 0,
  // His own attacks, when no World 1 drives him: [the stroke, how long he winds it up], and how much quicker in a rage.
  own: {}, fury: 1.25,
  // The stroke for each attack World 1 has a name for, when it has attacks of its own (src/entities/blow.js): { name: stroke }.
  named: null,
  // His strokes on World 1, when they are not the usual three (src/entities/dragonBlow.js), and `landed(m, kind)` what more the ground feels of one.
  strokes: null, landed: null,
  // What he does left alone: [how long, the pose `u` seconds in], one of them or nothing every `every` seconds.
  habits: null, every: 6,
  // While he breathes on them: laid over the pose.
  pour: () => ({ reach: 0.5, up: -0.1, jaw: 0.75, fold: 0, high: 0.8 }),
  // `wakes(m, game)` what he does the moment he first sees a hunter.
  wakes: null,
  // `light(m, p, { breath, gather, strain, t, dt })` the light in him (`strain` is how far a blow is wound up), `out(p, flick, dim)` the same as it goes out.
  light() {}, out() {},
  // `seen(m, { gather, aloft })` what is in the air about him, `tread(m, foot, run)` a foot coming down.
  seen() {}, tread: (m, F, run) => m.game?.fx?.dust?.(F.x, F.y + 0.05, F.z, 1, 0.5 + run * 0.35),
};

/** The blow he is in: { kind, s (seconds from the moment it lands), wind }, or null. */
function blowOf(m, D, W) {
  if (W.named) {
    const b = worldBlow(m);
    if (b) return W.named[b.name] ? { kind: W.named[b.name], s: blowTime(m), wind: b.wind } : null;
    // No World 1: the same attack, read off the state it is in.
    const now = blowIn(m.type, m.state, m.enraged);
    if (now) D.own = now;
    else if (m.state !== 'recover') D.own = null;
    if (!D.own) return null;
    const { name, wind, strike } = D.own;
    return { kind: W.named[name], s: !now ? strike + m.t : now.phase === 'wind' ? min(-1e-4, m.t - wind) : m.t, wind };
  }
  const kind = dragonStroke(m);
  if (kind) return { kind, s: blowTime(m), wind: m.blow.wind };
  // Only what he wound up himself is followed through: World 1 has him recover from other things too.
  if (m.state === 'windup' && !worldBlow(m)) D.own = m.atk;
  else if (m.state !== 'recover' || D.landing) D.own = null;
  if (worldBlow(m) || D.landing || !W.own[D.own]) return null;
  const [k, secs] = W.own[D.own];
  const wind = secs / (m.enraged ? W.fury : 1);
  if (m.state === 'windup') return { kind: k, s: min(-1e-4, m.t - wind), wind };
  return { kind: k, s: max(0, m.t), wind };
}

/* ------------------------------------------------------------ this frame's pose ------------------------------------------------------------ */

function fresh(m) {
  const { stand } = m.model.kin.ways;
  const yaw = m.vyaw ?? m.yaw ?? 0;
  return {
    at: { ...stand }, last: { ...stand }, from: { ...stand }, hang: 0, was: '', landing: 0, phase: 0, beat: 0, flap: 0, go: 0, run: 0, wary: 0, gather: 0, calm: 0, mood: 0,
    trail: Array(8).fill(yaw), nod: Array(8).fill(0), feet: BEAT.map(() => ({ x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, u: 1, secs: 0.4, due: -1, hold: 0, set: false })), slope: 0, speed: 0, rate: 0, shape: { ...WING_OPEN },
  };
}

/** Holds him as `P` says, `v` laying the waves that run through the neck and the tail over it, `at` being where his parts hang and `gape` how wide his jaws go. */
function apply(p, P, v, { at, gape = 1 }) {
  const { bodyG, chest, necks, head, jaw, tail } = p;
  // He rears from the hips and bows from the shoulders: the joint he turns about stays where it was.
  const [py, pz] = P.lean < 0 ? [at.hind[1], at.hind[2]] : [5, 6];
  bodyG.position.set(P.side * U, (at.body[1] + P.y + py - py * cos(P.lean) + pz * sin(P.lean)) * U, (pz - pz * cos(P.lean) - py * sin(P.lean)) * U);
  bodyG.rotation.set(P.lean, P.turn, P.roll);
  chest.rotation.set(P.chX, P.chY, P.chZ);
  let pitch = P.lean + P.chX;
  let yaw = P.turn + P.chY;
  necks.forEach((g, i) => {
    const x = P.reach * REACH[i] + P.coil * COIL[i] + v.neck[i];
    const y = P.nY * TURN[i] + v.turn[i];
    g.rotation.set(x, y, P.nZ * 0.2);
    pitch += x;
    yaw += y;
  });
  // The head holds its own level and its own line, all but a little of what the neck does under it.
  head.rotation.set(P.up - pitch * 0.94, P.look - yaw * 0.55, P.tilt - P.roll * 0.7);
  jaw.rotation.x = P.jaw * gape;
  tail.forEach((g, i) => g.rotation.set(P.tail * (i < 4 ? 1 : 0.35) + v.dip[i], P.curl * 0.13 + v.swing[i], 0));
}

const WAVE = { neck: [0, 0, 0, 0, 0], turn: [0, 0, 0, 0, 0], dip: Array(8).fill(0), swing: Array(8).fill(0) };

/** Where foot `i` stands, from the middle of him. */
const homeOf = ({ stance }, i) => {
  const [x, z] = i < 2 ? stance.fore : stance.hind;
  return [i % 2 ? x : -x, z];
};

/** How a freshly built one stands, in the codex, the portraits and before his first frame. */
export function standDragon({ parts: p, kin: { frame, ways } }) {
  const P = { ...ways.stand, coil: ways.stand.coil + 0.08, curl: 1, y: 0.8 };
  apply(p, { ...P, y: ways.stand.y }, WAVE, frame);
  for (const w of p.wing) holdWing(w, ways.high || WING_HIGH);
  for (let i = 0; i < 4; i++) {
    const front = i < 2;
    const off = front ? frame.at.chest : [0, 0, 0];
    const hip = p.legs[i].position;
    const [x, z] = homeOf(frame, i);
    bendLeg(p, frame, i, x - hip.x / U, -frame.at.body[1] - frame.ground + frame.fore.sole - off[1] - hip.y / U, z - off[2] - hip.z / U, front ? 0.16 : 0.34, 0, 0);
  }
}

/** Poses the back, neck, tail and wings for this frame, `t` running steadily. Returns how far the whole of him is turned. */
export function poseDragon(m, dt, t) {
  const { parts: p, kin: { frame, ways: W } } = m.model;
  const D = (m.drake ||= fresh(m));
  const st = m.state;
  const [ascending, aloft, diving] = [st === 'ascend', st === 'air', st === 'descend'];
  const flying = ascending || aloft || diving;
  if (D.was === 'descend' && st === 'recover') D.landing = 0.95;
  if (st !== 'recover') D.landing = 0;
  D.landing = max(0, D.landing - dt);
  if (m.serverAuthoritative) {
    // Offline his own brain has him roar (src/entities/volcanumAI.js); on World 1 it is seen from what he does next.
    if (W.wakes && st === 'chase' && D.calm > 1.5 && dt > 0) W.wakes(m, m.game);
    else m.roarT = max(0, (m.roarT || 0) - dt);
  }
  D.calm = st === 'idle' || st === 'wander' ? D.calm + dt : 0;
  if (st !== D.was) D.was = st;
  const ease = (r) => 1 - Math.exp(-dt * r);

  const v = hypot(m.avx || 0, m.avz || 0);
  const wary = st === 'idle' || st === 'wander' ? 0 : 1;
  D.go += (step(0.12, 0.8, D.speed) - D.go) * ease(7);
  D.run += (step(1.5, 3.4, v) - D.run) * ease(4);
  D.wary += (wary - D.wary) * ease(3);
  // Turning on the spot is walking too, for the feet.
  const pace = max(v, abs(m.yawRate || 0) * 1.1);
  D.speed = pace;
  // A stride is longer the faster he goes, so his legs never blur.
  D.rate = pace / (W.stride * (1.75 + 0.5 * pace));
  // Every walk begins on the same foot, so that everyone who sees him set off sees the same steps.
  if (!flying) D.phase = D.go < 0.04 ? 0 : (D.phase + dt * max(D.rate, D.go * 0.25)) % 1000;
  const c = D.phase * TAU;
  const { go, run } = D;

  /* What he is about: standing, stalking, flying. */
  const { hunt, stand } = W;
  const T = { ...stand };
  const breath = sin(t * W.breath);
  const glance = sin(t * 0.37) * 0.6 + sin(t * 0.83 + 1.3) * 0.4;
  const look = clamp(m.lookSm || 0, -0.9, 0.9);
  T.coil = stand.coil + 0.1 + breath * 0.045 + D.wary * (hunt.coil - run * 0.42);
  T.reach = stand.reach + D.wary * (hunt.reach + run * 0.3);
  T.nY = look * 0.95 + (1 - D.wary) * (1 - go) * glance * 0.55 - clamp((m.yawRate || 0) * -0.22, -0.7, 0.7) * go;
  T.look = look * 0.75 + (1 - D.wary) * (1 - go) * glance * 0.35 + clamp((m.yawRate || 0) * 0.12, -0.35, 0.35);
  T.up = stand.up - 0.01 + D.wary * 0.05 + (1 - go) * (1 - D.wary) * sin(t * 0.61) * 0.09;
  T.jaw = stand.jaw + D.wary * (0.05 + 0.05 * max(0, sin(t * 1.1)));
  T.y = stand.y - D.wary * hunt.y - go * 0.4 - run * 0.7;
  T.lean = go * 0.015 + run * 0.045;
  T.chX = breath * 0.012;
  // On the ground the wings are shut along his flanks, but for a stretch now and then; hunting, he holds them over him
  // and works them.
  const stretch = (1 - D.wary) * (1 - go) * step(0, 1.1, (t % 13) - 8) * (1 - step(2.1, 3.4, (t % 13) - 8));
  T.fold = 1 - D.wary * (1 - hunt.fold) - stretch * 0.75;
  T.high = D.wary * (hunt.high - run * 0.12) + stretch * 0.5;
  T.lift = breath * 0.014 - run * 0.06;
  T.tail = D.wary * 0.035 + run * 0.03;
  T.roll = (m.bank || 0) * 0.3;
  let beat = D.wary * hunt.beat;
  let rate = hunt.rate;
  if (flying) {
    Object.assign(T, { fold: 0, high: 0, lift: 0, coil: 0.05, reach: 0.12, tail: 0.03, y: 0, fore: 1, hind: 1, ...TUCK, jaw: 0.08 });
    beat = 1;
    rate = W.fly;
    const k = clamp(m.t / 0.95, 0, 1);
    if (ascending) {
      rate = W.climb;
      Object.assign(T, { lean: -0.42 * sin(min(1, k * 1.15) * PI * 0.62), coil: 0.3 - W.soar * 0.5 * k, reach: W.soar * k, up: -0.2, tail: 0.05, jaw: 0.35 * k, hy: lerp(-15.5, -9.5, step(0.1, 0.55, k)), hz: lerp(-3, -8.5, step(0.1, 0.7, k)) });
      T.hind = step(0.02, 0.14, k);
    } else if (aloft) {
      const charge = m.airCharge ? clamp(m.airChargeT / 0.38, 0, 1) : 0;
      Object.assign(T, { lean: -0.2 - 0.14 * charge, coil: 0.18 - W.soar * 0.4 * (1 - charge) + 0.75 * charge, reach: 0.1 + W.soar * (1 - charge), up: 0.2 - 0.35 * charge, jaw: 0.1 + 0.55 * charge, lift: 0.25 * charge });
      if (charge) beat = 1 - 0.55 * charge;
      T.chX = 0.1;
    } else {
      const u = clamp(m.t / 0.75, 0, 1);
      const flare = step(0.62, 1, u);
      beat = 0.12;
      Object.assign(T, { lean: lerp(0.5, -0.2, flare), coil: lerp(-0.3, 0.5, flare), reach: 0.3 * (1 - flare), fold: lerp(0.62, 0.02, flare), lift: lerp(0.1, 0.55, flare), up: 0.3, jaw: 0.6, tail: 0.1, fy: lerp(-9, -15, flare), fz: lerp(-1.5, 5.5, flare), hy: lerp(-9.5, -16.5, flare), hz: lerp(-8.5, 3, flare) });
    }
    T.roll = (m.bank || 0) * 0.5;
  } else if (D.landing) {
    const u = 1 - D.landing / 0.95;
    Object.assign(T, { y: -5 * (1 - step(0.15, 1, u)), lean: 0.12 * (1 - u), fold: 0.05, high: 0.9 * step(0.25, 1, u), lift: -0.35 * (1 - step(0.1, 0.8, u)), jaw: 0.5 * (1 - u), reach: 0.5 * (1 - u) });
    beat = 0.05;
  } else if (st === 'breath') Object.assign(T, W.pour(m, t));
  const quick = flying || D.landing > 0.8 ? (diving ? 12 : 9) : 6;
  const at = D.at;
  for (const n of NAMES) at[n] += (T[n] - at[n]) * ease(n === 'nY' || n === 'look' ? 4.5 : n === 'jaw' ? 14 : quick);
  D.flap += (beat - D.flap) * ease(flying ? 10 : 4);
  // The beat of his wings keeps to the clock, wherever a screen first saw him in it.
  D.beat += dt * rate + turnTo(D.beat, t * rate) * ease(1.2);

  /* What runs over it: the stride, the beat of the wings, the blow. */
  const P = D.last;
  Object.assign(P, at);
  const w = D.beat;
  const heave = flying ? D.flap * cos(w - 0.35) : 0;
  const sway = go * W.sway;
  P.y += sway * (-cos(c * 2 + 0.6) * (0.38 + 0.5 * run)) - heave * 2.1;
  P.turn += sway * sin(c) * 0.055;
  P.roll += sway * cos(c) * 0.035 + (flying ? sin(t * 1.7) * 0.03 : 0);
  P.side += sway * cos(c - 0.4) * 0.45;
  P.chY += -sway * sin(c + 0.5) * 0.075;
  P.chZ += -sway * cos(c + 0.5) * 0.05;
  P.lean += go * sin(c * 2) * 0.012 - heave * 0.045;
  P.lift += go * (1 - D.wary) * -cos(c * 2) * 0.03;
  if (W.habits) {
    const G = lookAbout(m, t, W.every);
    const i = floor(G.what * 0.999 * (W.habits.length + 1));
    const u = G.into * W.every;
    const idle = !flying && D.wary < 0.05 && go < 0.05 && D.calm > 1 && !(m.hitT > 0);
    D.habit = idle && i < W.habits.length && u < W.habits[i][0] ? { i, u } : null;
    D.mood += ((D.habit ? 1 : 0) - D.mood) * ease(7);
    if (D.habit) D.doing = W.habits[i][1](u);
    if (D.doing && D.mood > 0.002) for (const n in D.doing) P[n] = lerp(P[n], D.doing[n], D.mood);
  }
  const hk = m.hitT > 0 ? m.hitT / 0.34 : 0;
  if (hk) {
    P.coil += 0.4 * hk;
    P.jaw = max(P.jaw, 0.55 * hk);
    P.up -= 0.22 * hk;
    P.tail += W.wince * hk;
    P.lift += 0.25 * hk;
  }
  P.up += (m.kick || 0) * 0.16;
  const cry = m.roarT > 0 ? sin(clamp((1.25 - m.roarT) / 1.25, 0, 1) * PI) ** 0.6 : 0;
  if (cry) {
    // Up on his toes with his wings thrown wide, and it shakes the whole of him.
    P.lean -= 0.1 * cry;
    P.chX -= 0.16 * cry;
    P.coil += 0.45 * cry;
    P.up -= 0.44 * cry - sin(t * 40) * 0.02 * cry;
    P.jaw = max(P.jaw, 1.05 * cry);
    P.fold *= 1 - cry;
    P.high = lerp(P.high, 0.62, cry);
    P.lift += (0.3 + sin(t * 31) * 0.02) * cry;
    P.tail += 0.05 * cry;
  }

  const blow = flying ? null : blowOf(m, D, W);
  let spin = 0;
  let whip = 0;
  let gather = 0;
  let strain = 0;
  let fan = 0;
  let stroke = 0;
  if (blow) {
    const { kind, s, wind } = blow;
    const share = strokeAt(s, wind, W.how[kind]);
    const [coil, end] = W.blows[kind];
    strain = s < 0 ? clamp(1 + s / wind, 0, 1) : max(0, 1 - s * 3);
    for (const n of NAMES) {
      const from = coil[n] ?? stand[n];
      const to = end[n] ?? stand[n];
      if (coil[n] === undefined && end[n] === undefined) continue;
      const [a, b, e] = share(PART[n] || 'body');
      P[n] = P[n] * a + from * b + to * e;
    }
    // Shaking with the strain of it at the top, and never quite still.
    if (s < -0.16) P.up += sin(s * 53) * 0.014;
    if (kind === 'bite') {
      // The jaws are wide until the last moment, then they shut on what they came for, and worry it.
      if (s > -0.15) P.jaw = 0.86 * step(-0.17, -0.09, s) * (1 - smooth(clamp((s + 0.045) / 0.06, 0, 1))) + 0.02;
      if (s > 0.03 && s < 0.36) P.look += sin(s * 44) * 0.2 * (1 - s / 0.36);
    } else if (kind === 'lash') {
      const u = clamp((s + 0.24) / 0.46, 0, 1);
      const wound = smooth(clamp((s + wind) / max(0.05, wind - 0.24), 0, 1));
      spin = s > 0.22 ? 0 : -0.62 * wound * (1 - smooth(clamp(u * 2, 0, 1))) + smooth(u) * TAU;
      whip = wound * ((1 - smooth(clamp(u * 3, 0, 1))) * 0.14 - sin(clamp(u * 1.2, 0, 1) * PI) * 0.17 + (s > 0.16 ? sin(clamp((s - 0.16) / 0.5, 0, 1) * PI) * 0.12 : 0));
      // He goes round on his feet: they are picked up and carried with him.
      P.fore = P.hind = sin(clamp((s + 0.24) / 0.44, 0, 1) * PI) ** 0.5;
      Object.assign(P, W.spun);
    } else if (kind === 'slam' && s < -0.05) {
      // Pawing the air.
      P.fz += sin(s * 13) * 1.6;
    }
    if (kind === 'gust') {
      // Beat after beat of the wings, the first of them down as the wind of it lands; and each rocks him back.
      fan = step(-0.24, -0.1, s) * (1 - step(0.5, 0.82, s));
      stroke = PI * 1.5 + (s * TAU) / 0.25;
      P.lean += fan * cos(stroke) * 0.035;
      P.y += fan * sin(stroke) * -0.5;
    }
    gather = kind === 'spit' ? clamp(1 + s / wind, 0, 1) * (s < 0 ? 1 : max(0, 1 - s * 5)) : 0;
    Object.assign(D.from, P);
    D.hang = 1;
  } else if (D.hang > 0) {
    // A blow broken off, or over: he comes back out of it rather than snapping to attention.
    D.hang = max(0, D.hang - dt / 0.32);
    const k = smooth(D.hang);
    for (const n of NAMES) P[n] = lerp(P[n], D.from[n], k);
  }
  if (aloft && m.airCharge) gather = clamp(m.airChargeT / 0.38, 0, 1);
  P.fore = max(P.fore, 0);

  /* The waves through the neck and the tail. */
  const vw = D.waves ||= { neck: Array(5).fill(0), turn: Array(5).fill(0), dip: Array(8).fill(0), swing: Array(8).fill(0) };
  for (let i = 0; i < 5; i++) {
    vw.neck[i] = sin(t * 0.72 - i * 0.7) * 0.022 + go * sin(c * 2 - i * 0.55) * (0.022 + run * 0.02) + (flying ? heave * [0.1, 0.06, 0, -0.06, -0.09][i] : 0);
    vw.turn[i] = sin(t * 0.55 - i * 0.8) * 0.02 * (1 - go) + go * sin(c - i * 0.6) * 0.03;
  }
  // The tail follows his hips a bone at a time: it trails out of a turn, and the swing runs down it to the blade.
  let lead = (m.vyaw ?? m.yaw ?? 0) + P.turn;
  let nod = P.lean;
  const angry = D.wary * (0.5 + 0.5 * sin(t * 0.9));
  for (let i = 0; i < 8; i++) {
    D.trail[i] += turnTo(D.trail[i], lead) * ease(max(3.6, 9 - i * 0.7));
    const lag = clamp(turnTo(lead, D.trail[i]), -0.34, 0.34);
    D.trail[i] = lead + lag;
    lead = D.trail[i];
    D.nod[i] += (nod - D.nod[i]) * ease(max(3.5, 8 - i * 0.6));
    const drag = clamp(D.nod[i] - nod, -0.2, 0.2);
    nod = D.nod[i];
    vw.swing[i] = lag + (1 - go) * sin(t * (1.05 + D.wary * 0.5) - i * 0.62) * (0.045 + i * 0.017) + go * sin(c - 0.5 - i * 0.55) * (0.05 + i * 0.014) + (i > 4 ? angry * sin(t * 4.6 - i * 0.8) * 0.13 : 0) + whip * (0.7 + i * 0.16) - (m.bank || 0) * 0.12;
    vw.dip[i] = drag + sin(t * 0.8 - i * 0.6) * 0.02 + go * sin(c * 2 - i * 0.6) * 0.018 + (flying ? -heave * 0.05 + sin(w - 1 - i * 0.55) * 0.055 : 0);
  }
  if (diving) for (let i = 0; i < 8; i++) vw.swing[i] *= 0.4;
  apply(p, P, vw, frame);
  p.ribs.scale.set(1 + breath * 0.012, 1 + breath * 0.014, 1);

  /* The wings. */
  const beating = fan > 0 ? stroke : w;
  const up = 0.5 + 0.5 * cos(beating - 0.15);
  const give = up * up * (3 - 2 * up);
  const late = 0.5 + 0.5 * cos(beating - 0.65);
  const tip = late * late * (3 - 2 * late);
  const b = lerp(D.flap, 1, fan);
  const shut = clamp(P.fold + b * give * 0.2 * (1 - P.fold), 0, 1);
  // A fan is closed before it is put away: the fingers come together before the arm is down.
  const s = wingBetween(W.open || WING_OPEN, W.shut || WING_SHUT, shut, D.shape);
  s.spread = clamp(1 - shut * 1.12, 0, 1) * (1 - b * give * 0.18);
  if (P.high > 0) wingBetween(s, W.high || WING_HIGH, clamp(P.high, 0, 1), s);
  s.raise += P.lift + b * (0.12 + 0.78 * sin(beating)) * (1 - shut * 0.55);
  // Thrown forward on the way down, when it is the wind of them he means.
  s.sweep -= b * cos(beating) * 0.13 + fan * (0.24 - 0.34 * sin(beating));
  s.roll += b * (1 - shut) * (0.24 - 0.5 * give);
  s.bend -= 0.72 * b * (give * 0.95 - (1 - give) * 0.24);
  s.tip -= b * (tip * 0.95 - (1 - tip) * 0.24);
  s.curl += b * ((1 - give) * 0.42 - give * 0.5);
  s.billow += b * ((1 - give) * 0.95 - give * 0.75) + clamp(-P.lift, 0, 0.6);
  for (const wing of p.wing) holdWing(wing, s);

  /* The light in him: it breathes with him and swells as he gathers. */
  D.gather += (gather - D.gather) * ease(gather > D.gather ? 12 : 5);
  W.light(m, p, { breath, gather: D.gather, strain, t, dt });
  W.seen(m, { gather, aloft, t });
  return spin;
}

/* ------------------------------------------------------------ the feet ------------------------------------------------------------ */

/**
 * Bends leg `i` so that its foot joint is at (x, y, z) from the hip, in rig units. `heel` is how far the last bone
 * before the foot leans forward off upright, `flat` the pitch of the foot, `tipped` how far the body it hangs from is
 * pitched already. `high` over the floor, `claws` long, is as far as the foot can be let go down.
 */
function bendLeg(p, frame, i, x, y, z, heel, flat, tipped, high = 1e3, claws = 1) {
  const front = i < 2;
  const B = front ? frame.fore : frame.hind;
  const out = atan2(x, -y);
  const palm = heel + tipped;
  const ay = -sqrt(x * x + y * y) + B.palm * cos(palm);
  const az = z - B.palm * sin(palm);
  const [a, b] = [B.upper, B.lower];
  const want = sqrt(ay * ay + az * az);
  const d = clamp(want, abs(a - b) + 0.8, a + b - 0.12);
  // Left further behind than the leg is long, the foot rolls up on its toes.
  const line = atan2(-az, -ay);
  const short = max(0, want - d);
  flat = min(flat + short / 9, max(flat, Math.asin(min(1, (high + short * cos(line)) / claws))));
  const hip = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const knee = Math.acos(clamp((b * b + d * d - a * a) / (2 * b * d), -1, 1));
  // An elbow points back and a knee points forward.
  const k = front ? 1 : -1;
  const upper = line + k * hip;
  const lower = line - k * knee;
  p.legs[i].rotation.set(upper, 0, out);
  p.knees[i].rotation.x = lower - upper;
  p.hocks[i].rotation.x = -palm - lower;
  p.paws[i].rotation.set(flat + heel, 0, -out * 0.8);
}

const _body = new THREE.Matrix4();
const _chest = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _v = new THREE.Vector3();

/** The ground under (x, z), as long as it is about where he is standing. */
function groundAt(m, x, z) {
  const y = Number(m.game?.world?.heightAt?.(x, z));
  return Number.isFinite(y) && abs(y - m.y) < 1.4 ? y : m.y;
}

/** Sets his feet, once everything else about him this frame is known, and draws the skin of his wings. */
export function settleDragon(m, dt) {
  const { root, parts: p, kin: { frame, ways: W } } = m.model;
  const D = (m.drake ||= fresh(m));
  const o = m.obj;
  const k = o.scale.x * U;
  if (!(k > 1e-5)) return;
  // All the distances below are for a dragon at scale 2.
  const big = m.baseScale / 2;
  const P = D.last;
  const { bodyG, chest } = p;
  // On a slope he stands along it.
  if (!m.dead) root.rotation.x += D.slope;
  for (const g of [o, root, bodyG, chest]) g.updateMatrix();
  _body.multiplyMatrices(o.matrix, root.matrix).multiply(bodyG.matrix);
  _chest.multiplyMatrices(_body, chest.matrix);
  const yaw = o.rotation.y;
  const [vx, vz] = [m.avx || 0, m.avz || 0];
  const going = D.speed > 0.14 && !m.dead;
  const stay = lerp(W.stay[0], W.stay[1], D.run);
  const rate = max(D.rate, 0.3);
  // Dead, his legs have gone out from under him to either side.
  const sprawl = m.dead ? D.sprawl || 0 : 0;
  const home = (i, lead = 0) => {
    const a = yaw + clamp((m.yawRate || 0) * lead, -0.7, 0.7);
    const [x, z] = homeOf(frame, i);
    const [hx, hz] = [(x + (i % 2 ? 1 : -1) * sprawl * (i < 2 ? 8 : 9.5)) * k, (z + sprawl * (i < 2 ? 5 : 6)) * k];
    return [o.position.x + hx * cos(a) + hz * sin(a) + vx * lead, o.position.z - hx * sin(a) + hz * cos(a) + vz * lead];
  };
  const reared = clamp(p.reared.rotation.x, 0, 1);
  // Thrown out to all four sides in a leap (src/entities/bossSpecialPoses.js).
  const thrown = clamp(p.splay.rotation.x, 0, 1);
  const carried = (i) => clamp(max(thrown, i < 2 ? max(P.fore, reared) : P.hind), 0, 1);
  const lift = (F, secs) => Object.assign(F, { u: 0, secs, fx: F.x, fy: F.y, fz: F.z });

  /* Which feet leave the ground. */
  let up = 0;
  D.feet.forEach((F, i) => {
    const [hx, hz] = home(i);
    const off = hypot(F.x - hx, F.z - hz);
    // Set down where he stands when he first appears, is carried off, or comes down out of the air.
    if (!F.set || m.dead || off > 2.6 * big || m.spawnT > 0.02 || carried(i) > 0.55) Object.assign(F, { x: hx, z: hz, y: groundAt(m, hx, hz), u: 1, set: true });
    if (F.u < 1) up++;
    F.off = off;
  });
  if (!going) for (const F of D.feet) F.due = -1;
  if (going) {
    // As far as a foot may trail behind its place before it has to come, whoever's turn it is.
    const far = 0.45 * big + (0.5 * stay * hypot(vx, vz)) / rate;
    // The one left furthest behind has the first say.
    [0, 1, 2, 3].sort((a, b) => D.feet[b].off - D.feet[a].off).forEach((i) => {
      const F = D.feet[i];
      const at = D.phase + BEAT[i] + (i < 2 ? 0.18 * D.run : 0);
      const turn = Math.floor(at);
      // Two of them hold him up at any time.
      const his = at - turn >= stay && F.due !== turn;
      if (up < 2 && F.u >= 1 && (his || F.off > (F.due === -1 ? 0.28 * big : far))) {
        up++;
        // Setting off, a foot whose turn is a long way off takes a short, quick step first.
        const short = !his && at - turn < stay - 0.08;
        lift(F, short || F.due === -1 ? 0.24 : clamp((1 - stay) / rate, 0.16, 0.6));
        F.due = short ? turn - 0.5 : turn;
        // How much of a cycle it will stand before it is lifted again: it comes down half of that ahead of its place.
        F.hold = short ? max(0.1, turn + stay - at - F.secs * rate) : stay;
      }
    });
  } else if (!up) {
    // Standing, he shifts a foot only when it has been left behind him: the worst first, and the one across from it.
    const worst = [0, 1, 2, 3].sort((a, b) => D.feet[b].off - D.feet[a].off)[0];
    if (D.feet[worst].off > 0.34 * big) {
      lift(D.feet[worst], 0.4);
      const across = 3 - worst;
      if (D.feet[across].off > 0.34 * big) lift(D.feet[across], 0.48);
    }
  }

  /* Where each one is, and the leg that reaches it. */
  const tipped = root.rotation.x + bodyG.rotation.x;
  let fore = 0;
  let hind = 0;
  D.feet.forEach((F, i) => {
    const front = i < 2;
    let swing = 0;
    let arc = 0;
    if (F.u < 1) {
      F.u = min(1, F.u + dt / F.secs);
      const left = (1 - F.u) * F.secs;
      const [tx, tz] = home(i, going ? left + (F.hold / rate) * 0.5 : left);
      const e = smooth(F.u);
      F.x = lerp(F.fx, tx, e);
      F.z = lerp(F.fz, tz, e);
      const g = groundAt(m, F.x, F.z);
      swing = sin(F.u * PI);
      arc = sin(F.u ** 0.8 * PI);
      F.y = lerp(F.fy, g, e) + arc * (going ? 0.4 + 0.16 * D.run : 0.24) * big * W.lifts;
      if (F.u >= 1) {
        F.y = g;
        if (going && !m.dead) W.tread(m, F, D.run);
      }
    }
    if (front) fore += F.y / 2; else hind += F.y / 2;
    const hip = p.legs[i].position;
    _inv.copy(front ? _chest : _body).invert();
    _v.set(F.x, F.y + frame.fore.sole * k, F.z).applyMatrix4(_inv).sub(hip).divideScalar(U);
    let [x, y, z] = [_v.x, _v.y, _v.z];
    const behind = clamp(-z / 16, -0.6, 1);
    // The heel rises as the leg is left behind, folds as it swings through, and comes down toes first.
    let heel = front ? 0.14 + max(0, behind) * W.trail[0] - swing * 0.95 * (1 - F.u * 0.75) : 0.3 + max(0, behind) * W.trail[1] + swing * 0.5 * (1 - F.u);
    // Left behind, he rolls up onto its toes, and pushes off from them.
    const roll = max(0, behind - 0.25) * 0.5;
    let flat = roll + (F.u < 1 ? arc * (1.15 - 1.75 * F.u) : 0);
    const pitch = tipped + (front ? chest.rotation.x : 0);
    // Its toes point no further down than the floor lets them, nor the claw behind.
    const [spur, claws] = front ? frame.claws.fore : frame.claws.hind;
    const heeled = claws * sin(roll) * (F.u < 1 ? 1 - F.u : 1);
    const high = max(0, (F.y - groundAt(m, F.x, F.z)) / k) + heeled;
    y += heeled;
    flat = clamp(flat, -Math.asin(min(1, high / spur)), Math.asin(min(1, high / claws)));
    const c = carried(i);
    let most = PI;
    if (c > 0.001) {
      const side = i % 2 ? 1 : -1;
      const rear = front && reared > P.fore;
      const paw = front ? sin((D.beat || 0) * 1.1 + i * 2) * 0.35 : 0;
      const flung = thrown >= c;
      x = lerp(x, side * (flung ? 8.5 : front ? 0.3 : 0.5), c);
      y = lerp(y, flung ? -5.5 : front ? (rear ? -11 : P.fy) + paw : P.hy, c);
      z = lerp(z, flung ? (front ? 9 : -9.5) : front ? (rear ? 6.5 : P.fz) : P.hz, c);
      // Carried, the last bone and the toes hang back; reaching for the ground, they open.
      const open = clamp((front ? -P.fy - 9 : -P.hy - 9.5) / 6, 0, 1);
      heel = lerp(heel, front ? lerp(-0.75, 0.1, rear ? 0.35 : open) : lerp(1.15, 0.3, open), c);
      flat = lerp(flat, lerp(1.05, -0.1, rear ? 0.35 : open) + pitch, c);
      // Reaching for the floor, it is never put through it.
      _v.set(x, y, z).multiplyScalar(U).add(hip).applyMatrix4(front ? _chest : _body);
      const over = (_v.y - groundAt(m, _v.x, _v.z)) / k - frame.fore.sole;
      if (over < 0) y -= over;
      const dip = Math.asin(clamp(over / claws, 0, 1)) + pitch * c;
      flat = min(flat, dip);
      most = dip + heel;
    }
    bendLeg(p, frame, i, x, y, z, heel, flat, pitch * (1 - c * 0.6), c > 0.001 ? 1e3 : high, claws);
    if (c > 0.001) p.paws[i].rotation.x = min(most, lerp(p.paws[i].rotation.x, front ? 0.7 : 0.5, c * (1 - clamp((front ? -P.fy - 9 : -P.hy - 9.5) / 6, 0, 1))));
  });
  D.slope += (clamp(atan2(hind - fore, (frame.stance.fore[1] - frame.stance.hind[1]) * k), -0.3, 0.3) * (1 - max(P.fore, P.hind)) - D.slope) * (1 - Math.exp(-dt * 5));
  p.mats[1].emissive.copy(p.mats[0].emissive);
  // The floor he stands on, as his chest sees it, for the wings to lie on.
  _inv.copy(_chest).invert();
  _v.set(o.position.x, m.y, o.position.z).applyMatrix4(_inv);
  const e = _chest.elements;
  const s = 1 / hypot(e[1], e[5], e[9]);
  const n = [e[1] * s, e[5] * s, e[9] * s];
  const floor = { n, d: -(n[0] * _v.x + n[1] * _v.y + n[2] * _v.z) };
  for (const w of p.wing) drapeWing(w, floor);
}

/* ------------------------------------------------------------ his end ------------------------------------------------------------ */

/** How high a wing's wrist is over the floor under his feet, in rig units. */
function wristHeight(p, w, ground) {
  for (const g of [p.bodyG, p.chest, w.shoulder, w.elbow]) g.updateMatrix();
  _v.copy(w.wrist.position).applyMatrix4(w.elbow.matrix).applyMatrix4(w.shoulder.matrix).applyMatrix4(p.chest.matrix).applyMatrix4(p.bodyG.matrix);
  return _v.y / U + ground;
}

/**
 * Struck down: he throws his head up, his legs go from under him, and he comes down on his chest and his side, the neck
 * after him and the head last; the wings fall open over the ground and the light in him goes out. `u` is seconds since
 * his legs had to hold him: "aloft" they do not yet.
 */
export function fallDragon(m, dt, u, aloft) {
  const { parts: p, kin: { frame, ways: W } } = m.model;
  const { at, neck: NECK, neckLie, neckR, tail: TAIL, tailLie, tailR } = frame;
  const D = (m.drake ||= fresh(m));
  const side = m.deadSide || 1;
  const ease = (r) => 1 - Math.exp(-dt * r);
  const cry = step(0, 0.14, u) * (1 - step(0.26, 0.5, u));
  const down = aloft ? 0 : step(0.16, 0.64, u);
  const neck = aloft ? 0 : step(0.34, 0.98, u);
  const still = step(0.7, 1.6, u);
  const jolt = u > 0.62 ? Math.exp(-(u - 0.62) * 7) * sin((u - 0.62) * 26) : 0;
  const P = D.last;
  const T = {
    ...W.stand, y: 0.8 - frame.fall * down + jolt * 0.5, lean: aloft ? 0.35 : -0.2 * cry + 0.06 * down, roll: side * 0.24 * down, turn: side * 0.12 * down, chX: -0.12 * cry + 0.1 * down, chZ: side * 0.06 * down,
    coil: 0.7 * cry, reach: 0, nY: 0, up: aloft ? 0.4 : -0.5 * cry + 0.16 * neck, look: 0, tilt: side * 0.4 * neck, jaw: 0.7 * cry + (aloft ? 0.6 : 0.24 * neck), fold: lerp(0.35, 0.42, down), lift: 0.35 * cry - 0.1 * down, tail: 0,
    fore: aloft ? 1 : 0, hind: aloft ? 1 : 0, ...TUCK,
  };
  const quick = ease(16);
  for (const n of NAMES) P[n] += (T[n] - P[n]) * quick;
  const w = (D.fallen ||= { neck: Array(5).fill(0), turn: Array(5).fill(0), dip: Array(8).fill(0), swing: Array(8).fill(0) });
  for (let i = 0; i < 5; i++) {
    w.neck[i] = (1 - neck) * sin(u * 9 - i) * 0.05 + (i === 0 ? jolt * 0.06 : 0);
    w.turn[i] = side * 0.2 * neck + sin(u * 11 - i * 0.8) * 0.12 * (1 - neck);
  }
  // The tail beats once or twice, and lies where it falls. Neck and tail both come down on the floor a bone at a time:
  // each slopes as steeply as it must to reach it, and no further.
  for (let i = 0; i < 8; i++) {
    w.swing[i] = side * 0.1 * down + sin(u * 8 - i * 0.7) * 0.22 * (1 - still);
    w.dip[i] = (1 - down) * sin(u * 7 - i * 0.6) * 0.08;
  }
  apply(p, P, w, frame);
  const base = p.bodyG.position.y / U + frame.ground;
  let h = base + at.tail[1] * cos(P.lean) - at.tail[2] * sin(P.lean);
  let was = P.lean;
  p.tail[0].rotation.z = -P.roll * down;
  p.necks[0].rotation.z = -(P.roll + P.chZ) * neck;
  for (let i = 0; i < 8; i++) {
    const a = -Math.asin(clamp((h - (tailR[i + 1] ?? tailR.end ?? 4) - 0.4) / (TAIL[i] ?? 12), -0.5, 0.62));
    h += (TAIL[i] ?? 0) * sin(a);
    p.tail[i].rotation.x = lerp(p.tail[i].rotation.x, a - tailLie[i] - was, down);
    was = a - tailLie[i];
  }
  h = base + at.chest[1] + at.neck[1] - (at.chest[2] + at.neck[2]) * sin(P.lean + P.chX);
  was = P.lean + P.chX;
  for (let i = 0; i < 5; i++) {
    const a = Math.asin(clamp((h - max(neckR[i + 1], i > 2 ? frame.skull : frame.throat)) / NECK[i], -0.5, 0.8));
    h -= NECK[i] * sin(a);
    p.necks[i].rotation.x = lerp(p.necks[i].rotation.x, a - neckLie[i] - was + w.neck[i], neck);
    was = a - neckLie[i];
  }
  p.head.rotation.x = lerp(p.head.rotation.x, 0.04 - was, neck);
  const s = wingBetween(W.open || WING_OPEN, W.shut || WING_SHUT, P.fold, D.shape);
  const flail = (1 - down) * sin(u * (aloft ? 17 : 13));
  s.spread = lerp(0.8, 0.62, down);
  s.raise += P.lift + flail * 0.35;
  s.bend = flail * 0.3 - 0.12 - 0.42 * down;
  s.tip = flail * 0.35 - 0.12 - 0.48 * down;
  s.curl = -0.2 * down;
  s.billow = 0.1 * (1 - down);
  for (const g of p.wing) {
    // Each droops until its wrist is on the floor: he is over on one side, so one has further to go.
    const loose = (q) => holdWing(g, { ...s, raise: s.raise - 0.75 * q * down, bend: s.bend - 0.4 * q * down });
    let [lo, hi] = [0, 1];
    for (let n = 0; n < 6; n++) {
      const q = (lo + hi) / 2;
      loose(q);
      if (wristHeight(p, g, frame.ground) > (frame.wrist ?? 2.4)) lo = q; else hi = q;
    }
    loose(lo);
  }
  D.sprawl = down;
  p.ribs.scale.setScalar(1);
  const out = 1 - step(0.6, 1.6, u);
  W.out(p, out * (0.75 + 0.25 * sin(u * 40)), out, dt);
  settleDragon(m, dt);
}
