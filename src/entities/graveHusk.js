import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { COURT } from '../data/greatMobs.js';
import { clamp, lerp, ramp, smooth } from './beastMoves.js';
import { layAlong } from './boneFall.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { placeOf, reachTo } from './fighterMoves.js';
import { BELL, BELL_AT, CLAW, EYE, graveHuskForm, HUSK_BONES, HUSK_U, JAW, LID, LID_AT } from './graveHuskForm.js';
import { buildMan, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';

/**
 * How a Gravehusk goes about it (its body is src/entities/graveHuskForm.js). It hangs about with its head on one side, like something on a
 * hook. When it has heard you it is down on its hands and coming, its lid banging on its back and its bell going. It rakes, or it digs at
 * you, as it once dug, the wrong way. Left alone it tugs at its string and listens for somebody to come; it digs a little; it offers its coin,
 * and nobody will have it; it puts its jaw up, and that falls down again. Struck down, it hears the bell go of its own accord. It lies back
 * on its lid and folds its hands, as it was laid out in the first place, and what was keeping it up goes out.
 */
const { sin, cos, max, min, atan2, asin, exp, PI } = Math;
const U = HUSK_U;
const TURN = PI * 2;

/* Its hands are put where they are to go. In its stances `two` is how far that holds (0: its arms hang); then rb, rr and ra are where the ends
   of the right one's fingers are, and sp, sy and sr the left's: how far round to that side, in radians, how high, and how far out, both in tens of
   its units. ry and ly: how far the hand is turned, from its palm inward (0) to its palm down or back (1); -1, up. */
const CALM = stance({ lean: 0.36, twist: 0.05, tip: 0.1, crouch: 0.055, rx: -0.56, ry: 0, rz: 0.1, re: -0.16, lx: -0.44, ly: 0, lz: 0.12, le: -0.3, two: 0, rb: 0.3, rr: 1.5, ra: 1.3, sp: 0.35, sy: 1.6, sr: 1.3, hx: 0.24, hy: 0.06, hz: 0.34, z0: 0.05, z1: -0.05, jaw: 0.26 });
const UP = stance({ lean: 0.5, twist: -0.1, turn: -0.06, tip: 0.16, crouch: 0.085, rx: -1.1, ry: 0.5, rz: 0.3, re: -0.9, lx: -1.2, ly: 0.5, lz: 0.3, le: -0.8, two: 1, rb: 0.36, rr: 1.9, ra: 2, sp: 0.3, sy: 2.3, sr: 2.35, hx: -0.12, hy: 0, hz: -0.06, x0: -0.06, x1: 0.06, z0: 0.2, z1: -0.2, jaw: 0.4 }, CALM);
const RAKE = { swing: 0.17, late: 0.02, past: 0.14, hold: 0.24, back: 0.46 };
const DIG = { swing: 0.18, late: 0.01, past: 0.05, hold: 0.2, back: 0.46 };
/** By seconds from its hands going in: it drags them back to it, and what was there with them. */
const DRAGS = [0.1, 0.4];

const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };
const within = (a, b, c, d) => (into) => ramp(a, b, into) * (1 - ramp(c, d, into));

/* What it gets up to, each by how far into it it is, 0 to 1. */
/** Three pulls on the string; and then it listens. */
const PULLS = [0.24, 0.32, 0.4];
const strung = within(0.1, 0.2, 0.46, 0.56);
const pull = (into) => PULLS.reduce((k, a) => max(k, ramp(a, a + 0.022, into) * (1 - ramp(a + 0.026, a + 0.07, into))), 0);
const listens = within(0.46, 0.52, 0.8, 0.9);
/** Down on its heels, one hand after the other; then it looks into it. */
const digging = within(0.1, 0.22, 0.8, 0.92);
const SCOOPS = [0.24, 0.58];
const scoops = (into) => clamp((into - SCOOPS[0]) / (SCOOPS[1] - SCOOPS[0]), 0, 1) * 7;
const peers = within(0.58, 0.64, 0.78, 0.86);
/** One stroke of a hand that digs, `k` of the way through it: [how far out, how high]. */
const scoop = (k) => (k < 0.5 ? [2.3 - 1.3 * smooth(k * 2), 0.32] : [1 + 1.3 * smooth(k * 2 - 1), 0.32 + 1 * sin((k * 2 - 1) * PI)]);
/** It takes its coin, holds it out to one side and then to the other, and puts it back. */
const PAYS = { eye: [0.07, 0.17], takes: 0.21, out: [0.23, 0.33], over: [0.47, 0.57], back: [0.66, 0.75], puts: 0.79, away: [0.82, 0.92] };
const atEye = (into) => (into < PAYS.over[0] ? ramp(...PAYS.eye, into) * (1 - ramp(...PAYS.out, into)) : ramp(...PAYS.back, into) * (1 - ramp(...PAYS.away, into)));
const offers = (into) => ramp(...PAYS.out, into) * (1 - ramp(...PAYS.back, into));
/** Up with its jaw, and it drops; up with it again, and it holds it there, and lets go very carefully; and it drops. */
const JAWS = { hand: [0.1, 0.2], up: [0.22, 0.245], falls: [0.34, 0.355], again: [0.42, 0.445], lets: [0.6, 0.7], drops: [0.76, 0.775] };
const shut = (into) => (into < JAWS.falls[1] ? ramp(...JAWS.up, into) * (1 - ramp(...JAWS.falls, into)) : ramp(...JAWS.again, into) * (1 - ramp(...JAWS.drops, into)));
const atJaw = (into) => ramp(...JAWS.hand, into) * (1 - ramp(...JAWS.lets, into));

export const HUSK_KIND = {
  calm: CALM, up: UP,
  shots: ['rakes', 'digs'],
  // It never goes faster than a little over half a run, and by that much of the way it is to be down on its hands.
  run: { lean: 1.42, crouch: 0.4, hx: -0.9, hz: 0, twist: 0, turn: 0, tip: 0.7, z0: 0, z1: 0 },
  habits: [
    ({ into: u }) => { const [k, q, l] = [strung(u), pull(u), listens(u)]; return { ...blend(k, CALM, { two: 1, rb: 0.3, rr: 1.4, ra: 1, sp: 0.5, sy: 2.9, sr: 1.5, ly: 0.4, ry: 0 }), sy: lerp(CALM.sy, 2.9 - 1.1 * q, k), lean: 0.44 - 0.14 * k + 0.12 * q - 0.2 * l, hx: 0.24 - 0.2 * k - 0.3 * l, hz: 0.34 - 0.2 * k - 0.6 * l, hy: 0.06 - 0.36 * k + 0.5 * l * (u > 0.66 ? 1 : -0.4), crouch: 0.055 + 0.02 * q }; },
    ({ into: u }) => {
      const [k, n, l] = [digging(u), scoops(u), peers(u)];
      const at = (o) => (n > 0 && n < 7 ? scoop((n / 2 + o) % 1) : [1.9, 0.32]);
      const [R, L] = [at(0), at(0.5)];
      const g = n > 0 && n < 7 ? sin(n * PI) : 0;
      return { ...blend(k, CALM, { two: 1, lean: 1, crouch: 0.3, tip: 0.44, rb: 0.24, sp: 0.24, ry: 1, ly: 1, z0: 0.12, z1: -0.1, x0: -0.08, x1: 0.08, hz: 0 }), rr: lerp(CALM.rr, R[1], k), ra: lerp(CALM.ra, R[0], k), sy: lerp(CALM.sy, L[1], k), sr: lerp(CALM.sr, L[0], k), twist: 0.05 + 0.14 * g * k, hx: lerp(0.24, 0.2 + 0.4 * l, k), hy: 0.06 * (1 - k) + 0.24 * l * sin(u * 60) };
    },
    ({ into: u }) => { const [e, o, v] = [atEye(u), offers(u), ramp(...PAYS.over, u)]; const k = max(e, o); const side = 1 - 2 * v; return { ...blend(k, CALM, { two: 1, sp: 0.35, sy: 1.5, sr: 1.1, lean: 0.24, rb: 0.1, rr: 3.4, ra: 1.5 }), rb: lerp(lerp(CALM.rb, 0.1, k), 0.3 + 0.45 * side, o), rr: lerp(lerp(CALM.rr, 3.4, k), 2.6, o), ra: lerp(lerp(CALM.ra, 1.5, k), 2.1, o), ry: 0.5 * e - 1 * o, twist: 0.05 - 0.26 * side * o, hx: 0.24 - 0.14 * k, hy: 0.06 + 0.5 * side * o, hz: 0.34 - 0.3 * k + 0.2 * o * side }; },
    ({ into: u }) => { const [k, j] = [atJaw(u), shut(u)]; return { ...blend(k, CALM, { two: 1, sp: 0.35, sy: 1.5, sr: 1.1, lean: 0.3, rb: 0, rr: 3, ra: 1.4 }), ry: 0.1 * k, jaw: lerp(u > JAWS.hand[0] && u < 0.9 ? 0.46 : 0.26, 0, j), hx: lerp(0.24, 0.02, k) - 0.16 * j * k, hz: lerp(0.34, 0.06, k) }; },
  ],
  blows: {
    // Out from its shoulder and right across.
    rakes: [
      stance({ lean: 0.3, twist: 0.72, turn: 0.3, tip: 0.1, crouch: 0.12, z0: 0.32, z1: -0.34, rb: 1.75, rr: 3.3, ra: 2, ry: 0.1, sp: 0.1, sy: 2.4, sr: 1.9, ly: 0.4, hx: -0.1, hy: 0, hz: 0.1, jaw: 0.5 }, UP),
      stance({ lean: 0.8, twist: -0.76, turn: -0.34, tip: 0.3, crouch: 0.17, fwd: 0.12, z0: 0.12, z1: 0.36, rb: -0.95, rr: 1.35, ra: 2.5, ry: 0.35, sp: 1.7, sy: 2.6, sr: 1.8, ly: 0.2, hx: -0.16, hy: 0.1, hz: -0.1, jaw: 0.3 }, UP), RAKE,
    ],
    // Both hands, over its head and down.
    digs: [
      stance({ lean: -0.1, twist: 0.06, turn: 0, tip: -0.1, crouch: 0.02, z0: 0.2, z1: -0.3, rb: 0.42, rr: 5.3, ra: 0.9, ry: 0.9, sp: 0.42, sy: 5.2, sr: 0.9, ly: 0.9, hx: -0.1, hy: 0, hz: 0.12, jaw: 0.5 }, UP),
      stance({ lean: 1.12, twist: 0, turn: 0, tip: 0.5, crouch: 0.26, fwd: 0.1, z0: 0.36, z1: -0.3, rb: 0.16, rr: 0.2, ra: 2.75, ry: 1, sp: 0.16, sy: 0.2, sr: 2.75, ly: 1, hx: -0.2, hy: 0, hz: 0, jaw: 0.3 }, UP), DIG,
    ],
  },
  stagger: stance({ lean: -0.06, twist: 0.36, crouch: 0.1, z0: 0.16, z1: -0.34, two: 0, rx: 0.3, ry: 0, rz: 0.9, re: -0.6, lx: 0.2, ly: 0, lz: 1, le: -0.5, hx: -0.4, hy: 0.4, hz: 0.5, jaw: 0.5 }, UP),
  beat: { breaths: 0.7, every: 6.4, slouch: 0 },
  after(stand, m, dt, s) {
    m.dug = s != null ? (s < 0 ? null : s) : m.dug == null || m.dug > 2 ? null : m.dug + dt;
  },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, draw: s == null ? 0 : s < 0 ? smooth(ramp(-wind, -0.08, s)) : 1 - ramp(0, 0.35, s) };
    if (s != null) m.blown = blow;
    clutches(m, C, does);
    pays(m, C);
    rattles(m, dt, C, does);
    sheds(m, C, does);
    lights(m.model.fire, 0.8 + 0.1 * sin(clock(m) * 1.9) + 0.06 * sin(clock(m) * 13) + 0.3 * does.draw);
  },
  fall: { way: -1, knees: 0, down: 1.3, gone: 4, drop: null },
  fallen: rests,
};
/** How far it has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one && m.fighting.one === HUSK_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _v = new Vector3();
const _t = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const [_x, _y, _z] = [new Vector3(), new Vector3(), new Vector3()];
const DOWN = new Vector3(0, -1, 0);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const lights = (mat, k) => mat.color.setRGB(k, k, k);

/* ------------------------------------------------------------ its hands ------------------------------------------------------------ */

/** From the wrist to where its fingers touch. */
const TIP = CLAW * 0.82 * U;
/** Puts the ends of its fingers at a place in the model, `w` of the way. */
function puts(m, k, place, w, out = 0.5) {
  if (!(w > 0.002)) return;
  place.applyMatrix4(placeOf(m.model.parts.body, m.model.root, _m).invert());
  reachTo(m.model, place, w, out, TIP, k);
}
/** Puts a hand at a place in the model, `len` of its length along it, and turns it: `dir` is the way its fingers go, and `palm` what the palm of it faces. */
function sets(m, k, place, dir, palm, w, len = TIP, out = 0.5) {
  if (!(w > 0.002)) return;
  const { root, parts: p } = m.model;
  dir.normalize();
  _y.copy(dir).negate();
  _x.copy(palm).addScaledVector(dir, -palm.dot(dir)).normalize().multiplyScalar(k === 'R' ? -1 : 1);
  _z.crossVectors(_x, _y);
  _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  _x.copy(place).addScaledVector(dir, -len).applyMatrix4(placeOf(p.body, root, _m).invert());
  reachTo(m.model, _x, w, out, 0, k);
  _r.setFromRotationMatrix(_m.extractRotation(placeOf(p[`elbow${k}`], root, _n))).invert();
  p[`hand${k}`].quaternion.slerp(_r.multiply(_q), w);
}
/** A place, or a way, on one of its parts, as it is in the model. */
const placed = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));
const wayOf = (m, o, v, x, y, z) => v.set(x, y, z).transformDirection(placeOf(o, m.model.root, _n));
/** How the hand is turned on its wrist: `palm` 0 inward, 1 down or back, -1 up; `bend` toward the palm. */
const turns = (p, k, palm, bend) => (k === 'R' ? p.handR.rotation.set(0, -PI / 2 * palm, -bend, 'YXZ') : p.handL.rotation.set(0, PI / 2 * palm, bend, 'YXZ'));
/** At a run its hands take their share of the way: how long one is down, of the whole stride, how far before it that begins, and how high it comes back. */
const PAWS = { down: 0.3, from: 27, high: 8 };
/** How far down on them it is, 0 to 1. */
const afoot = (C) => smooth(ramp(0.2, 0.5, C.pace * C.run));
/** Where in its stride the left hand comes down. */
const LANDS = 0.84 / TURN;
const paw = (C, k) => (((C.a / TURN - LANDS + (k === 'R' ? 0.5 : 0)) % 1) + 1) % 1;

function clutches(m, C, { s, blow }) {
  const { root, parts: p } = m.model;
  const { sp } = m.fighting;
  const { W } = C;
  const drags = m.blown === 'digs' && m.dug != null ? ramp(...DRAGS, m.dug) * (1 - ramp(DRAGS[1] + 0.04, DRAGS[1] + 0.34, m.dug)) : 0;
  const runs = s == null ? afoot(C) : 0;
  const far = W.rate > 0.01 ? W.speed / W.rate / ((m.baseScale || 1) * U) : 40;
  // Its body gives as its feet reach out; the floor does not.
  const floor = max(0, -root.position.y / U);
  for (const [k, side, [round, high, out], palm] of [['R', 1, [sp.rb, sp.rr, sp.ra], sp.ry], ['L', -1, [sp.sp, sp.sy, sp.sr], sp.ly]]) {
    const r = (out - 1.5 * drags) * 10;
    at(_t, side * sin(round) * r, floor + max(0.6, (high + 0.16 * drags) * 10), cos(round) * r);
    let w = clamp(sp.two, 0, 1);
    let [turned, bend] = [palm, 0.12 + 0.3 * drags];
    if (runs > 0) {
      const f = paw(C, k);
      const down = f < PAWS.down;
      const u = down ? 0 : (f - PAWS.down) / (1 - PAWS.down);
      // It is going back already as it comes down, so that it does not skid; and it is still going back as it comes up.
      const back = PAWS.from - PAWS.down * far;
      const z = down ? PAWS.from - f * far : lerp(back, PAWS.from, smooth(u)) - 0.6 * far * (1 - PAWS.down) * u * (1 - u) * (1 - 2 * u);
      const up = down ? 0 : sin(u ** 0.8 * PI);
      at(_w, side * 5.6, floor + 0.9 + PAWS.high * up, z);
      _t.lerp(_w, runs);
      w = max(w, runs);
      turned = lerp(turned, 1, runs);
      bend = lerp(bend, lerp(-0.4, 0.35, up), runs);
    }
    puts(m, k, _t, w, blow === 'digs' ? 0.9 : 0.5);
    turns(p, k, turned * w, lerp(0.1, bend, w));
  }
  const into = C.into ?? 0;
  // All of the way, for as long as it is at it at all: what these do begins and ends by itself.
  const [coins, jaws] = [2, 3].map((n) => min(1, habitOf(m, n) * 8));
  if (coins > 0) {
    // Two fingers to its eye; and then its hand out flat, and the coin on it.
    sets(m, 'R', placed(m, p.head, _t, EYE[0] + 0.3, EYE[1] - 0.3, EYE[2] + 1.6), wayOf(m, p.head, _w, -0.5, 0.35, -0.8), wayOf(m, p.head, _v, -0.7, -0.6, 0), coins * atEye(into), TIP, 0.7);
    at(_t, sin(sp.rb) * sp.ra * 10, sp.rr * 10, cos(sp.rb) * sp.ra * 10);
    sets(m, 'R', _t, _w.set(sin(sp.rb), 0.1, cos(sp.rb)), _v.set(0, 1, 0), coins * offers(into));
  }
  // Two fingers under its chin.
  if (jaws > 0) sets(m, 'R', placed(m, p.head, _t, 0.2, -1.9 - 1.2 * (1 - shut(into)), 2.2), wayOf(m, p.head, _w, -0.5, 0.6, -0.5), wayOf(m, p.head, _v, 0, 0.5, -0.8), jaws * atJaw(into), TIP, 0.6);
}

/** Where the coin is: on its eye, or in its hand. */
function pays(m, C) {
  const { root, parts: p } = m.model;
  const into = C.into ?? 0;
  const held = habitOf(m, 2) > 0.02 && into > PAYS.takes && into < PAYS.puts;
  if (!held) { p.coin.position.set(EYE[0] * U, EYE[1] * U, (EYE[2] + 0.75) * U); p.coin.quaternion.identity(); return; }
  // On its palm, its face to whoever is offered it.
  const k = ramp(PAYS.takes, PAYS.takes + 0.02, into) * (1 - ramp(PAYS.puts - 0.02, PAYS.puts, into));
  _m.copy(placeOf(p.head, root, _n)).invert().multiply(placeOf(p.handR, root, _n));
  at(_v, -1.1, -3.2, 0.1).applyMatrix4(_m);
  _q.setFromRotationMatrix(_m.extractRotation(_m)).multiply(FLAT);
  p.coin.position.copy(at(_w, EYE[0], EYE[1], EYE[2] + 0.75)).lerp(_v, k);
  p.coin.quaternion.identity().slerp(_q, k);
}
const FLAT = new Quaternion().setFromEuler(new Euler(0, -PI / 2, 0));

/* ------------------------------------------------------------ its lid, its bell and the string ------------------------------------------------------------ */

const STRING = 34;
/** How hard the bell is going, 0 to 1. */
function rung(m, C, { s, blow }) {
  const pulled = habitOf(m, 0) * PULLS.reduce((k, a) => max(k, C.into > a ? exp(-(C.into - a) * 15) : 0), 0);
  const runs = afoot(C) * (0.35 + 0.25 * sin(C.a));
  return max(pulled, runs, C.pace * 0.12, s != null && s > 0 ? (blow === 'digs' ? 0.9 : 0.5) * exp(-s * 3) : 0, 0.7 * smooth(clamp(C.hk || 0, 0, 1)));
}
function rattles(m, dt, C, does) {
  const p = m.model.parts;
  const t = clock(m);
  const run = afoot(C);
  const ring = rung(m, C, does);
  // The lid bangs on its back at every step; and it gives when it puts its head up.
  const bang = C.pace * lerp(0.05, 0.13, run) * max(0, sin(C.a * 2 + 0.6));
  swing(m, 'lid', p.lid, dt, { x: -0.07 - 0.26 * run - bang - 0.12 * clamp(-p.head.rotation.x - 0.3, 0, 0.6), z: 0.03 * sin(C.a) * C.pace, stiff: 260, damp: 16 });
  tolls(m, dt, ring, t);
  hangs(m);
}
/** The bell hangs straight down whatever it is on, and swings; its tongue after it. */
function tolls(m, dt, ring, t, low = 1) {
  const p = m.model.parts;
  _v.set(0, -1, 0).applyQuaternion(_q.setFromRotationMatrix(_m.extractRotation(placeOf(p.lid, m.obj, _m))).invert());
  const [x, z] = [atan2(-_v.z, -_v.y), asin(clamp(_v.x, -1, 1))];
  p.bell.rotation.set((x + 0.62 * ring * sin(t * 15)) * low, 0, (z + 0.2 * ring * sin(t * 11 + 1)) * low);
  p.clapper.rotation.set(-0.36 * ring * sin(t * 15 - 0.7), 0, 0.14 * ring * sin(t * 13));
}
/** From the tongue of the bell to its left wrist: what there is of it over hangs down between them. */
function hangs(m, floor0 = 0.6) {
  const { root, parts: p } = m.model;
  const from = at(_t, 0, BELL.tongue - 0.4, 0).applyMatrix4(placeOf(p.clapper, root, _m));
  const to = at(_w, 0, 0.3, 0.6).applyMatrix4(placeOf(p.handL, root, _m));
  const far = from.distanceTo(to) / U;
  const sag = far < STRING ? Math.sqrt((3 * far * (STRING - far)) / 8) * U : 0;
  const n = p.string.length;
  let [ax, ay, az] = [from.x, from.y, from.z];
  p.string.forEach((o, i) => {
    const k = (i + 1) / n;
    const [bx, by, bz] = [lerp(from.x, to.x, k), max(floor0 * U, lerp(from.y, to.y, k) - 4 * sag * k * (1 - k)), lerp(from.z, to.z, k)];
    o.position.set(ax, ay, az);
    _v.set(bx - ax, by - ay, bz - az);
    const L = max(1e-4, _v.length());
    o.scale.set(1, L / U, 1);
    o.quaternion.setFromUnitVectors(DOWN, _v.divideScalar(L));
    [ax, ay, az] = [bx, by, bz];
  });
}

/* ------------------------------------------------------------ what falls off it ------------------------------------------------------------ */

const DIRT = [0x2e2014, 0x453220, 0x5e4630, 0x1c130c];
const throws = (g, R, vx, vy, vz, size, life) => g.fx.emit(_v.x, _v.y, _v.z, vx, vy, vz, DIRT[(R() * 4) | 0], size, life, 9.5);
function sheds(m, C, { s, blow }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const into = C.into ?? 0;
  const k = m.baseScale || 1;
  // It has been a long time getting all of it off.
  for (const { R } of monsterEvents(m, 'crumbs', 0.5 + 5 * C.pace)) { p.body.localToWorld(at(_v, (R() - 0.5) * 9, 6 + R() * 6, -2 + R() * 3)); throws(g, R, (R() - 0.5) * 0.6, -0.1, (R() - 0.5) * 0.6, 0.05 + R() * 0.06, 0.8); }
  // What a hand pulls up as it runs, or digs; it goes out behind.
  const run = s == null ? afoot(C) : 0;
  const digs = habitOf(m, 1) > 0.5 && scoops(into) > 0 && scoops(into) < 7;
  const hauls = m.blown === 'digs' && m.dug != null && m.dug > DRAGS[0] && m.dug < DRAGS[1];
  for (const [q, o] of [['R', 0], ['L', 0.5]]) {
    const node = p[`tip${q}`];
    const on = digs ? (scoops(into) / 2 + o) % 1 < 0.5 : hauls || (run > 0.6 && paw(C, q) < PAWS.down);
    for (const { R } of monsterEvents(m, `earth${q}`, digs || hauls ? 34 : 16, on)) {
      node.getWorldPosition(_v);
      _v.y = m.y + 0.05;
      const [a, v] = [m.yaw + PI + (R() - 0.5) * 1.1, 1 + R() * 2.2];
      throws(g, R, sin(a) * v, 1.4 + R() * 1.6, cos(a) * v, 0.06 + R() * 0.08, 0.7);
    }
  }
  if (s == null || s < 0 || s > 0.3 || m.slung === m.stateN) return;
  m.slung = m.stateN;
  if (blow !== 'digs') return;
  for (const q of ['L', 'R']) { p[`tip${q}`].getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 7, 1.8 * k * 0.6, COURT.earth); g.fx.burst?.(_v.x, m.y + 0.1, _v.z, DIRT, 12, 3.2, 0.11, 0.6); }
}

/* ------------------------------------------------------------ the end of it ------------------------------------------------------------ */

/** By seconds since: the bell goes; it hears it; it goes over; is down; folds its hands; its jaw shuts; and the light leaves it. */
const END = { rings: [0.12, 1.5], hears: [0.12, 0.42], falls: [0.56, 1.24], folds: [1.5, 2.2], shuts: [2.1, 2.3], out: [2.3, 3.2] };
const turned = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
/** Each joint of it: as it listens, as it goes, and as it lies. */
const ends = {
  base: [turned(0), turned(-0.7), turned(-PI / 2)], body: [turned(0.1), turned(-0.14), turned(0)], head: [turned(-0.3, 0.1, -0.24), turned(0.2), turned(0.1, 0, 0)],
  legL: [turned(-0.12, 0, -0.06), turned(-0.5, 0, -0.08), turned(0.14, 0, -0.07)], legR: [turned(0.1, 0, 0.06), turned(-0.3, 0, 0.08), turned(0.14, 0, 0.07)],
  kneeL: [turned(0.2), turned(0.9), turned(0.02)], kneeR: [turned(0.2), turned(0.7), turned(0.02)], footL: [turned(-0.1), turned(-0.1), turned(0.4, -0.2)], footR: [turned(-0.1), turned(0), turned(0.4, 0.2)],
  armL: [turned(-0.2, 0, -0.2), turned(-1.2, 0, -0.7), turned(-0.3, 0, -0.5)], armR: [turned(-0.2, 0, 0.2), turned(-1.1, 0, 0.8), turned(-0.3, 0, 0.6)],
  elbowL: [turned(-0.3), turned(-0.5), turned(-0.6)], elbowR: [turned(-0.3), turned(-0.6), turned(-0.6)], handL: [turned(0), turned(0), turned(0)], handR: [turned(0), turned(0), turned(0)],
};
/** Where it touches the floor as it goes over: on its lid, and its feet. */
const LOWS = { lid: [[-3.3, LID.foot, -1.5], [3.3, LID.foot, -1.5], [-LID.wide, 6.4, -1.5], [LID.wide, 6.4, -1.5], [-3.6, LID.top, -1.5], [3.6, LID.top, -1.5], [-3, 17, -1.2]], foot: [[0, -HUSK_BONES.sole, -2.4], [0, -HUSK_BONES.sole, 4.8], [0, -0.6, -2.4]] };
/** Somebody has come. It gets it over with: it lies down as it was laid out, and is let go. */
function rests(m, dt, u) {
  const { root, parts: p, walk: W, fighter: F, fire } = m.model;
  const { base } = F;
  const g = m.game;
  const t = clock(m);
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR, handL: p.handL, handR: p.handR };
  const D = (m.rested ||= { from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), lid: p.lid.rotation.clone(), jaw: p.jaw.rotation.x, R: monsterDice(m, 'rest') });
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);

  const hears = ramp(...END.hears, u);
  const f = clamp((u - END.falls[0]) / (END.falls[1] - END.falls[0]), 0, 1);
  const goes = ramp(0, 0.5, f);
  const lies = clamp((f - 0.3) / 0.7, 0, 1) ** 1.7;
  for (const [q, j] of Object.entries(joints)) j.quaternion.copy(D.from[q]).slerp(ends[q][0], hears).slerp(ends[q][1], goes).slerp(ends[q][2], lies);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  p.body.scale.set(1, 1, 1);
  const H = HUSK_BONES.hip;
  base.position.set(lerp(D.at.x, 0, hears), lerp(lerp(D.at.y, (H - 1) * U, hears), 6.6 * U, f ** 1.5), lerp(D.at.z, -7 * U, smooth(f)));
  // The lid comes down flat under it.
  p.lid.rotation.set(lerp(D.lid.x, 0, goes), 0, lerp(D.lid.z, 0, goes));
  m.obj.updateWorldMatrix(true, true);
  let low = 9;
  const under = (o, pts) => { for (const q of pts) low = min(low, o.localToWorld(at(_v, ...q)).y - m.y); };
  under(p.lid, LOWS.lid);
  for (const { foot } of W.legs) under(foot, LOWS.foot);
  // On its feet, and then on that; it does not hang in the air on the way. And it comes down hard enough to jump.
  const hit = u - END.falls[1];
  base.position.y += ((hit > 0 && hit < 0.16 ? 0.05 * sin((hit / 0.16) * PI) : 0) + 0.012 - low) / (m.baseScale || 1);
  for (const d of F.drapes) stirDrape(d, dt, { fwd: 0.2 * goes * (1 - lies), side: 0, open: 0.1 * goes * (1 - lies), legs: [0, 0] });

  /* Its hands, on its breast, the one over the other. */
  const folds = smooth(ramp(...END.folds, u));
  sets(m, 'L', placed(m, p.body, _t, 0.9, 8.9, 4.9), wayOf(m, p.body, _w, 0.9, 0.36, -0.06), wayOf(m, p.body, _v, 0, 0, -1), folds, 3.4 * U, 0.9);
  sets(m, 'R', placed(m, p.body, _t, -0.9, 7.2, 5.9), wayOf(m, p.body, _w, -0.9, 0.36, -0.06), wayOf(m, p.body, _v, 0, 0, -1), folds, 3.4 * U, 0.9);
  p.jaw.rotation.x = lerp(lerp(D.jaw, 0.44, goes), 0, ramp(...END.shuts, u) ** 2);

  /* Nobody has hold of the string. */
  const rings = ramp(END.rings[0], END.rings[0] + 0.1, u) * (1 - ramp(END.falls[1], END.falls[1] + 0.12, u));
  tolls(m, dt, rings, t, 1);
  if (lies > 0.5) layAlong(m, p.bell);
  hangs(m, 0.4);

  /* What was keeping it up. */
  const out = ramp(...END.out, u);
  lights(fire, max(0.04, (0.9 + 0.5 * hears * (1 - goes) + 0.12 * sin(t * 9)) * (1 - out)));
  if (!g?.fx?.emit) return;
  for (const { R } of monsterEvents(m, 'crumbs', 60, u > 0.1 && u < 0.5)) { p.body.localToWorld(at(_v, (R() - 0.5) * 9, 4 + R() * 8, (R() - 0.5) * 5)); throws(g, R, (R() - 0.5) * 1.4, 0.4 * R(), (R() - 0.5) * 1.4, 0.06 + R() * 0.07, 0.8); }
  if (once('bang', END.falls[1])) for (const y of [-10, 0, 10]) { p.lid.localToWorld(at(_v, 0, y, 0)); g.fx.dust?.(_v.x, m.y, _v.z, 9, 2.4, COURT.earth); }
  // It goes up out of its breast, in no hurry.
  for (const { R } of monsterEvents(m, 'goes', 34, u > END.out[0] - 0.1 && u < END.out[1])) {
    p.body.localToWorld(at(_v, (R() - 0.5) * 4, 5 + R() * 4, 5));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.24, 0.7 + R() * 0.8, (R() - 0.5) * 0.24, [COURT.soul, COURT.soulHi, COURT.soulHi][(R() * 3) | 0], 0.06 + R() * 0.07, 1.1 + R() * 0.6, -0.4);
  }
}

const LOOK = {
  unit: U, bones: HUSK_BONES, burns: true, fists: true, jaw: JAW, kind: HUSK_KIND, held: null, skirts: 'skirts', skirtTop: -1,
  hem: { stiff: 52, damp: 5, wide: 0.2 }, gait: { stride: 1, lift: 0.14, swing: 0.8 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.coin = hang(p.head, [EYE[0], EYE[1], EYE[2] + 0.75], 'coin');
    p.lid = hang(p.body, LID_AT, 'lid');
    p.bell = hang(p.lid, BELL_AT, 'bell');
    p.clapper = hang(p.bell, [0, 0, 0], 'clapper');
    p.string = Array.from({ length: 7 }, () => hang(root, [0, 0, 0], 'string'));
    for (const [k, s] of [['R', 1], ['L', -1]]) p[`tip${k}`] = hang(p[`hand${k}`], [-s * 1.4, -CLAW + 0.8, 0.1], null);
    // It fights with its nails: the ribbon behind a stroke comes off them (src/entities/strikeFx.js).
    p.strikers = [p.handR, p.handL].map((node) => ({ node, kind: 'claw' }));
  },
};
export function buildGraveHusk() {
  const model = buildMan(graveHuskForm(), LOOK);
  model.fire.toneMapped = false;
  // For a picture of it as it is built: the bell hanging, and the string from that to its hand.
  const still = { model, obj: model.root, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0, fighting: { sp: { ...CALM } } };
  model.parts.lid.rotation.x = -0.07;
  tolls(still, 0.1, 0, 0);
  hangs(still);
  return model;
}
