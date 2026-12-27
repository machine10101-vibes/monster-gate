import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { QUAG } from '../data/quagmaw.js';
import { BOGLING, boglingForm } from './boglingForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { ends, stoodAt } from './crabLegs.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, falling, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, monsterEvents, monsterJitter, ownPhase } from './monsterDice.js';
import { scatter, shock } from './impactFx.js';
import { DUR, FX } from './boglingAI.js';

/**
 * The Bogling: how its pieces (src/entities/boglingForm.js) hang together, and how it goes. It walks as a newt does, a
 * forefoot and the hind foot across from it together, its whole body swinging from side to side to throw them forward and its
 * tail swinging after; its two lights hang on springs and never quite stop. It has four ways to strike: it gapes and bites,
 * and swallows, which a toad does with its eyes; it shoots out its tongue; it rears up on its hind legs and comes down flat on
 * its belly; or it fills its throat and spits. Left alone it croaks, fishes with its lights, takes flies, dozes, or shakes the
 * fen off itself. Struck down, it goes over on its back, paddles, and is still, and its lights go out.
 */
const U = 0.05;
/** How much bigger than its model it is drawn. */
export const BOGLING_SCALE = 1.35;
const { sin, cos, max, min, abs, PI, asin, atan2, floor } = Math;
const TAU = PI * 2;
const NEVER = { test: () => false };
const ALWAYS = { test: () => true };
const AT_IT = /wind|bite|slam|spit|attack|recover/;
const S = BOGLING;
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _e = new THREE.Euler();

/* ------------------------------------------------------------ how it hangs together ------------------------------------------------------------ */

const from = (a, b, side = 1) => a.map((v, i) => (v - b[i]) * (i ? 1 : side));

export function buildBogling() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const eyes = fire.clone();
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const form = boglingForm();
  const { joint } = hangForm(form, U, mat, fire);
  const root = new THREE.Group();
  const body = joint(root, S.body, 'body');
  const rump = joint(body, from(S.rump, S.body), 'rump');
  const reeds = joint(body, from(S.reeds, S.body), 'reeds');
  const head = joint(body, from(S.head, S.body), 'head');
  const jaw = joint(head, from(S.jaw, S.head), 'jaw');
  const pouch = joint(jaw, from(S.pouch, S.jaw), 'pouch');
  const tongue = joint(head, from(S.tongue, S.head), 'tongue');
  const tip = joint(head, from(S.tongue, S.head), 'tip');
  const both = (make) => [1, -1].map((side) => make(side, side > 0 ? 'L' : 'R'));
  const looks = both((side, s) => {
    const eye = joint(head, from(S.eye, S.head, side), `eye${s}`);
    eye.children.forEach((o) => { if (o.material === fire) o.material = eyes; });
    return Object.assign(eye, { side, high: eye.position.y, lid: joint(eye, [0, 0, 0], `lid${s}`) });
  });
  const gills = both((side, s) => Object.assign(joint(head, from(S.gill, S.head, side), `gill${s}`), { side }));
  const lures = both((side, s) => {
    const stalk = joint(head, from(S.stalk, S.head, side), `stalk${s}`);
    const rod = joint(stalk, [S.rod[0] * side, S.rod[1], S.rod[2]], `rod${s}`);
    return { stalk, rod, lamp: joint(rod, [S.lamp[0] * side, S.lamp[1], S.lamp[2]], `lamp${s}`), side };
  });
  const tail = [];
  S.links.forEach((long, i) => tail.push(joint(tail[i - 1] || rump, i ? [0, 0, -S.links[i - 1]] : from(S.tail, S.rump), `tail${i}`)));
  const legs = [['arm', 'fore', 'hand', body, S.body], ['leg', 'shank', 'foot', rump, S.rump]].flatMap(([a, b, c, on, at]) => both((side, s) => {
    const L = S[a];
    const coxa = joint(on, from(L.hip, at, side));
    const hip = joint(coxa, [0, 0, 0], `${a === 'arm' ? 'arm' : 'thigh'}${s}`);
    const knee = joint(hip, [0, -L.upper, 0], `${b}${s}`);
    const foot = joint(knee, [0, -L.lower, 0], `${c}${s}`);
    return { hip, knee, foot, swivel: coxa, bend: 1, wide: 0.5, sole: L.sole * U, toe: 3.6 * U, heel: 1.2 * U, side, rest: [side * L.rest[0], L.rest[1]] };
  }));
  const at = (ids, node) => ends(ids.map((id) => form.geos[id].solid)).map((p) => [node, ...p, 0]);
  const model = {
    root, body, mat, tris: form.tris,
    parts: {
      body, rump, reeds, head, jaw, pouch, tongue, tip, eyes: looks, gills, lures, tail, fire, gold: eyes, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.swivel), feet: legs.map((l) => l.foot),
      ends: [...looks.map((o) => [o, 0, 0, 0, 2.1 * U]), ...at(['body'], body), ...at(['rump'], rump), ...at(['head'], head), ...at(['jaw'], jaw), ...tail.map((g, i) => [g, 0, 0, -S.links[i] * 0.5 * U, 1.2 * U])],
      legEnds: legs.map((l, i) => [...at([`${i < 2 ? 'hand' : 'foot'}${i & 1 ? 'R' : 'L'}`], l.foot), [l.knee, 0, 0, 0, 1.5 * U]]),
      strikers: [{ node: jaw, kind: 'jaw' }],
    },
  };
  giveFeet(model, { legs, heels: false, lift: 0.34, soft: 0.02, stride: 0.95, stay: [0.62, 0.42], roll: 0.7, busy: AT_IT, air: NEVER, round: 0.9, beats: [[0.55, 0.05, 0, 0.5], [0.5, 0, 0, 0.5], [0.5, 0, 0, 0.5]] });
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, L.sole, legs[i].rest[1] * U);
    put(model, i);
  });
  for (const l of lures) hangLure(l, 0, 0, 0);
  lickTo(model, 0);
  for (const o of looks) o.lid.rotation.x = LID.open;
  layTail(model, {});
  return model;
}

/** Its lids: turned back into its head, and down over its eyes. */
const LID = { open: -1.25, shut: 0.9 };

/** The turning of all that `g` hangs from, up to the root. */
function turned(g, out) {
  out.identity();
  for (let j = g; j.parent; j = j.parent) out.premultiply(j.quaternion);
  return out;
}
/** Puts a foot (x, y, z) metres from where it rests, tipped down by `tip` and otherwise flat to the ground, its hip turned to face it, or to face where it still stands, `to` [x, z]. */
function put(model, i, x = 0, y = 0, z = 0, tip = 0, to = null) {
  const L = model.walk.legs[i];
  const hip = L.swivel;
  _m.identity();
  for (let j = hip.parent; j && j !== model.root; j = j.parent) {
    j.updateMatrix();
    _m.premultiply(j.matrix);
  }
  const [fx, fz] = to || [L.rest.x + x, L.rest.z + z];
  _v.set(fx, L.rest.y + y, fz).applyMatrix4(_m.invert()).sub(hip.position);
  hip.rotation.y = atan2(_v.x, _v.z);
  poseFoot(model, i, x, y, z);
  L.foot.quaternion.copy(turned(L.knee, _q).invert()).multiply(_r.setFromEuler(_e.set(tip, 0, 0)));
}

/** A light on its stalk: laid `back` (less than 0, thrown forward), swung `aside`, and hanging down from the end of the rod whatever that does. */
function hangLure(l, back, aside, swing) {
  l.stalk.rotation.set(-back, 0, aside - l.side * 0.1);
  l.rod.rotation.set(-back * 0.7, 0, aside * 0.8);
  l.lamp.rotation.set(back * 1.5 + swing, 0, -aside * 1.6);
}
/** Its tongue, `out` metres of it, from the front of its mouth. */
function lickTo(model, out, down = 0, aside = 0) {
  const { tongue, tip } = model.parts;
  const seen = out > 0.02;
  tongue.visible = tip.visible = seen;
  if (!seen) return;
  tongue.scale.z = out / (10 * U);
  tongue.rotation.set(down, aside, 0);
  tip.rotation.copy(tongue.rotation);
  tip.position.copy(tongue.position).add(_v.set(sin(aside) * cos(down), -sin(down), cos(aside) * cos(down)).multiplyScalar(out));
}

/** Lays its tail out behind it, from however high and at whatever slope the body holds the root of it: `up` lifts it clear, `free` 0 to 1 lets it trail, `down` is how far its legs have it down, `wave(i)` how far each link swings. */
function layTail(model, { up = 0, free = 0, wave = null, k = 1, down = 0 }) {
  const { body, rump, tail } = model.parts;
  const [P, R] = [body.rotation.x, body.rotation.x + rump.rotation.x];
  const high = (body.position.y - down) / U + (S.body[2] - S.rump[2]) * sin(P) + (S.rump[2] - S.tail[2]) * sin(R) - 0.5 * cos(R);
  const spare = high - S.clear[0];
  const at = (i) => S.clear[i] + spare * (1 - i / 4) ** 1.6 + up * (i / 4) ** 1.4;
  let was = R;
  tail.forEach((g, i) => {
    const lie = asin(clamp((at(i + 1) - at(i)) / S.links[i], -0.9, 0.9));
    const slope = lerp(lie, was * 0.8 + up * 0.04, free);
    ease(g, slope - was, wave ? wave(i) : 0, 0, k);
    was = slope;
  });
}

/* ------------------------------------------------------------ its blows ------------------------------------------------------------ */

/* What it does with its body in a blow, in the blow's own time: low (0 standing, 1 on its belly), fwd (metres), rear (up on its hind legs, in radians), twist
   and roll, nod (its head, nose down), turn (its head to the side), jaw (open), lick (its tongue, metres out), pouch (its throat, blown up), sink (its eyes,
   drawn down into its head), lure (its lights, laid back; less than 0, thrown forward), gill (spread), hot (its lights), quiver, tail (up), and where its
   hands go, in metres from where they stand: `out` to each side, `up` and `on` (forward), `tip`ped so far. */
const BITE = [
  [-0.55, {}],
  [-0.3, { low: 0.5, fwd: -0.12, nod: -0.12, jaw: 0.4, lure: 0.3, gill: 0.6, hot: 0.4, tail: 1.4 }, 'out'],
  [-0.1, { low: 0.5, fwd: -0.18, nod: -0.36, jaw: 0.96, lure: 0.6, gill: 1, hot: 0.8, tail: 2.4 }],
  [-0.02, { low: 0.2, fwd: 0.22, nod: -0.3, jaw: 1, lure: 0.9, gill: 0.8, hot: 0.6, tail: 1 }, 'in'],
  [0.03, { low: 0.26, fwd: 0.3, nod: 0.14, jaw: 0, lure: -0.3, gill: 0.2, tail: 0.6 }, 'lin'],
  [0.13, { low: 0.44, fwd: 0.24, nod: 0.1, jaw: 0, sink: 0.6, lure: -0.5, worry: 1 }],
  [0.3, { low: 0.36, fwd: 0.14, nod: -0.12, jaw: 0.04, sink: 1, pouch: 0.36, worry: 0.7 }],
  [0.52, { low: 0.2, fwd: 0.04, nod: -0.16, jaw: 0, sink: 0.2, pouch: 0.1 }, 'out'],
  [0.9, {}],
];
const LICK = [
  [-0.55, {}],
  [-0.34, { low: 0.3, fwd: -0.05, rear: 0.1, nod: -0.02, turn: 0.2, jaw: 0, lure: 0.2, gill: 0.3, hot: 0.3 }, 'out'],
  [-0.1, { low: 0.42, fwd: -0.12, rear: 0.16, nod: 0.1, turn: 0.04, jaw: 0.12, pouch: 0.36, lure: 0.44, gill: 0.7, hot: 0.7, tail: 1 }],
  [-0.045, { low: 0.36, fwd: 0, rear: 0.1, nod: -0.14, jaw: 0.62, lick: 0.3, lure: 0.7, gill: 1, hot: 0.9, tail: 1.4 }, 'in'],
  [0, { low: 0.3, fwd: 0.08, rear: 0.04, nod: -0.1, jaw: 0.66, lick: 1.4, lure: 0.8, gill: 1, hot: 1, tail: 1.8 }, 'lin'],
  [0.05, { low: 0.3, fwd: 0.08, rear: 0.04, nod: -0.06, jaw: 0.66, lick: 1.44, lure: 0.2, gill: 0.8, hot: 0.4, tail: 1.6 }, 'lin'],
  [0.15, { low: 0.4, fwd: -0.02, nod: -0.2, jaw: 0.5, lick: 0.06, lure: -0.4, sink: 0.2, tail: 0.6 }, 'in'],
  [0.2, { low: 0.42, fwd: -0.03, nod: 0.12, jaw: 0, sink: 1, lure: -0.3 }],
  [0.36, { low: 0.26, nod: -0.1, sink: 0.9, pouch: 0.3 }],
  [0.54, { low: 0.12, nod: -0.06 }, 'out'],
  [0.9, {}],
];
const FLOP = [
  [-0.55, {}],
  [-0.38, { low: 0.7, fwd: -0.1, nod: 0.14, jaw: 0.1, lure: -0.2, gill: 0.3, hot: 0.4, tail: 0.6 }, 'out'],
  [-0.12, { rear: 0.98, fwd: 0, nod: 0.5, jaw: 0.5, pouch: 0.5, lure: 0.5, gill: 1, hot: 0.9, tail: 0, out: 0.12, up: 0.8, on: 0.1, tip: -0.7 }, 'out'],
  [-0.06, { rear: 0.92, fwd: 0.05, nod: 0.5, jaw: 0.7, pouch: 0.5, lure: 0.6, gill: 1, hot: 0.9, out: 0.2, up: 0.86, on: 0.16, tip: -0.9 }],
  [0, { rear: -0.02, low: 0.98, fwd: 0.16, nod: -0.06, jaw: 0.5, lure: -0.9, gill: 0.6, hot: 0.3, tail: 3, out: 0.14, on: 0.12 }, 'in'],
  [0.07, { rear: 0.05, low: 0.86, fwd: 0.16, nod: 0.02, jaw: 0.26, pouch: 0, sink: 0.7, lure: -0.7, tail: 1.6, out: 0.14, on: 0.12, quiver: 1 }],
  [0.16, { low: 1, fwd: 0.15, nod: 0.02, jaw: 0.1, sink: 0.5, lure: 0.2, out: 0.14, on: 0.12, quiver: 0.7 }],
  [0.42, { low: 0.9, fwd: 0.1, nod: -0.06, jaw: 0.06, sink: 0.1, out: 0.08, on: 0.06 }],
  [0.66, { low: 0.2, fwd: 0.02 }, 'out'],
  [0.95, {}],
];
const SPIT = [
  [-0.55, {}],
  [-0.36, { low: 0.2, fwd: -0.08, rear: 0.12, nod: -0.1, jaw: 0.3, pouch: 0.5, lure: 0.24, gill: 0.5, hot: 0.4 }, 'out'],
  [-0.12, { low: 0.1, fwd: -0.16, rear: 0.34, nod: -0.34, jaw: 0, pouch: 1.2, sink: 0.3, lure: 0.5, gill: 1, hot: 0.8, tail: 0.4, quiver: 0.5 }],
  [-0.03, { low: 0.24, fwd: 0.04, rear: 0.12, nod: 0.02, jaw: 0.6, pouch: 0.9, lure: 0.8, gill: 0.8, hot: 0.8, tail: 1.4 }, 'in'],
  [0.03, { low: 0.24, fwd: 0.12, nod: 0.02, jaw: 0.72, pouch: -0.2, sink: 0.6, lure: -0.8, gill: 0.2, tail: 2 }, 'lin'],
  [0.16, { low: 0.3, fwd: 0.08, nod: 0.1, jaw: 0.56, pouch: -0.2, sink: 0.4, lure: -0.4, tail: 1 }],
  [0.36, { low: 0.24, nod: 0.08, jaw: 0.24, worry: 0.5 }],
  [0.58, { low: 0.08, nod: -0.05, jaw: 0.04 }, 'out'],
  [0.92, {}],
];
const WAYS = [BITE, LICK, FLOP, SPIT];

/** Which blow this is and how far into it: { way, s, wind } or null. */
export function blowOf(m) {
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 4)], s: blowTime(m), wind: m.blow.wind };
  // On the landing tour it runs its own times (src/entities/boglingAI.js), and does its three by name.
  const near = () => WAYS[strokeOf(m, 2)];
  const K = (m.bog ||= fresh());
  for (const [name, way] of [['bite', near], ['slam', () => FLOP], ['spit', () => SPIT]]) {
    if (m.state === `${name}wind`) return (K.last = { way: way(), wind: DUR[`${name}wind`], for: DUR[name] }) && { ...K.last, s: min(-1e-4, m.t - DUR[`${name}wind`]) };
    if (m.state === name) return { ...(K.last ||= { way: way(), wind: DUR[`${name}wind`], for: DUR[name] }), s: m.t };
  }
  return m.state === 'recover' && K.last ? { ...K.last, s: K.last.for + m.t } : null;
}

/** What it does with itself when there is nobody about: so far of the time between one thought and the next. */
const HABITS = [['croaks', 0.26, 0.7], ['fishes', 0.5, 0.88], ['flies', 0.66, 0.42], ['dozes', 0.84, 0.9], ['shakes', 0.95, 0.3]];
const hung = () => ({ x: 0, v: 0 });
const fresh = () => ({ calm: 1, does: 0, P: {}, low: 0, jaw: 0, pouch: 0, sink: 0, hot: 0, jolt: 0, shut: 0, yaw: 0, tilt: 0, gill: 0, nose: 0, lures: [0, 1].map(() => [hung(), hung(), hung()]), reeds: [hung(), hung()], sway: hung(), last: null });

/* ------------------------------------------------------------ its pose this frame ------------------------------------------------------------ */

/** Its pose this frame. */
export function poseBogling(m, dt, { t, hk = 0, look = 0, dist = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.bog ||= fresh());
  const C = carriage(m, dt, { t, look, breaths: 2, every: 3 });
  const { pace, run, a } = C;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const hit = blowOf(m);
  const P = hit ? poseAt(hit.way, hit.s, hit.wind, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < -0.3, seen: 0 });
  if (hit && !B.whole) {
    B.seen += dt;
    for (const k in P) P[k] *= ramp(0, 0.4, B.seen);
  }
  B.s = hit ? hit.s : null;
  const v = (k) => P[k] || 0;

  /* Its habits. */
  const G = glance(m, t + 40, 10);
  let habit = 0;
  if (calm) {
    const way = HABITS.find(([, upTo]) => G.what < upTo) || null;
    if (way && way[0] !== B.habit && B.does < 0.05) B.habit = way[0];
    if (way && way[0] === B.habit) habit = ramp(0.02, 0.08, G.into) * (1 - ramp(way[2], way[2] + 0.06, G.into)) * ramp(0.7, 1, C.still);
  }
  B.does += (habit - B.does) * soon(dt, calm ? 6 : 20);
  const own = (name) => (B.habit === name && !hit ? B.does : 0);
  const [croaks, fishes, flies, dozes, shakes] = ['croaks', 'fishes', 'flies', 'dozes', 'shakes'].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 6);
  B.jolt = max(hk, B.jolt - dt * 2.4);
  const angry = 1 - B.calm;

  const jit = monsterJitter(m, 'bog', 30);
  const quiver = v('quiver') * sin(t * 44) * 0.03;
  const shiver = (lag) => shakes * sin(t * 34 - lag);
  const worry = v('worry') * sin(t * 25);
  const quick = soon(dt, hit ? 46 : 13);
  // A croak: its throat fills, and is let go in a run of short ones.
  const song = (t * 0.8 + ownPhase(m)) % 1;
  const fill = croaks * (song < 0.34 ? ramp(0, 0.34, song) : max(0, 1 - ramp(0.34, 0.9, song) * 0.9 + 0.12 * sin(song * 60)));
  const sings = croaks * ramp(0.34, 0.38, song) * (1 - ramp(0.8, 0.92, song));
  // A fly: it follows it with its nose, and has it.
  const fly = flies * (1 - ramp(0.3, 0.33, G.into));
  const [flyX, flyY] = [sin(t * 1.7) * 0.5 + sin(t * 4.1) * 0.16, 0.2 + 0.16 * sin(t * 2.3)];
  B.fly = [flyX, flyY];
  const snap = flies > 0.5 ? max(0, 1 - abs(G.into * 10 - 3.1) / 0.09) : 0;
  const gulp = flies * ramp(0.318, 0.325, G.into) * (1 - ramp(0.36, 0.4, G.into));

  /* Its body: swung from side to side by its walk, up about its hips when it rears, and otherwise borne on all four. */
  const b = p.body;
  const rear = v('rear') + croaks * 0.27 + fly * 0.06;
  // The side whose hand has just gone down leads.
  const lead = a - TAU * (0.5 + 1 - lerp(W.stay[0], W.stay[1], run));
  const snake = -pace * lerp(0.17, 0.2, run) * cos(lead);
  const wants = hit ? v('low') : max(angry * 0.16 * (1 - pace), 0.14 * run, dozes, fishes * 0.72, flies * 0.26, shakes * 0.1);
  B.low += (max(wants, hk * 0.5) - B.low) * soon(dt, hit ? 50 : calm ? 5 : 20);
  const pitch = C.pitch * 0.6 - rear + hk * -0.06 + 0.03 * B.low;
  const back = S.body[2] - S.leg.hip[2];
  // (Stretching for the ends of a lunge its legs have it down some of the way already.)
  const stretched = W.drop / (m.obj?.scale.y || 1);
  const up = back * sin(rear) * U - max(0, B.low * 2.75 * U - stretched) + C.rise + C.breath * 0.006 * (1 - B.low);
  b.position.y += (S.body[1] * U + up - b.position.y) * soon(dt, hit ? 50 : 32);
  b.position.x += (shiver(1) * 0.012 - b.position.x) * soon(dt, 40);
  b.position.z += (S.body[2] * U + v('fwd') - back * (1 - cos(rear)) * U - hk * 0.12 - b.position.z) * soon(dt, hit ? 46 : 13);
  const twist = v('twist') + snake;
  const waddle = C.roll * 1.5 * (1 - 0.5 * run);
  const roll = waddle + shiver(1) * 0.13 + quiver;
  ease(b, pitch, twist, roll, soon(dt, hit ? 46 : 22));
  const sigh = 1 + C.breath * (0.012 + 0.014 * C.tired + 0.014 * dozes) + 0.03 * fill + (hit ? 0.03 * max(0, v('pouch')) : 0) - quiver * 0.6;
  b.scale.set(sigh + quiver, 1 + (sigh - 1) * 0.7 - quiver, 1);
  const sway = spring(B.sway, clamp((m.yawRate || 0) * -0.12, -0.35, 0.35), 40, 8, dt);
  ease(p.rump, rear * 0.1 + 0.03 * v('low'), -snake * 1.9 + sway * 0.4 - v('twist') * 0.6, -waddle * 1.4 + shiver(2.2) * 0.16 - quiver * 1.6, soon(dt, 24));

  /* Its head: it goes level, whatever the rest of it does, and looks about. */
  B.yaw += (C.yaw * (1 - B.does) * (calm ? 0.8 : 1) - B.yaw) * soon(dt, 10);
  B.tilt += (C.tilt * 1.6 * (1 - B.does) - B.tilt) * soon(dt, 8);
  const nose = v('nod') + (hit ? 0 : -0.04 * angry - 0.1 * C.high * (1 - B.does) - 0.05 * run) - pitch * 0.82 - hk * 0.26 - fill * 0.2 - croaks * 0.06 - fly * flyY * 0.6 - snap * 0.1 - 0.03 * dozes;
  ease(p.head, nose, B.yaw * 0.7 - twist * 0.85 + v('turn') + worry * 0.16 + fly * flyX * 0.5, B.tilt - roll * 0.8 + worry * 0.14 + shiver(0) * 0.36, quick);
  const chirr = calm ? 0 : 0.24 * ramp(0.55, 0.9, sin(t * 2.4 + ownPhase(m) * 3));
  const gape = hit ? v('jaw') : max(chirr, sings * 0.1, snap * 0.8, hk * 0.7, C.tired * (0.16 + 0.06 * C.breath), 0.01);
  B.jaw += (gape - B.jaw) * soon(dt, hit || snap ? 90 : 20);
  p.jaw.rotation.set(0.72 * B.jaw, 0, 0);
  lickTo(m.model, hit ? v('lick') : snap * 1.1, 0.02 + 0.1 * B.jaw, 0);
  // Its throat goes all the time, a little; and it cannot be blown out through the ground.
  const full = hit ? v('pouch') : max(fill * 1.25, 0.1 * (0.5 + 0.5 * sin(t * 9)) * (1 - pace), 0.1 * angry);
  B.pouch += (full - B.pouch) * soon(dt, hit ? 40 : 24);
  const shake = 1 + sings * 0.05 * sin(t * 60);
  const room = clamp(((b.position.y - stretched) / U - 2.7 - 4 * sin(pitch) * 1.6 - 11 * sin(pitch + p.head.rotation.x) + 6 * sin(rear) - 1.4) / 3, 0.3, 3);
  p.pouch.scale.set(1 + 0.42 * B.pouch * shake, min(1 + 1.15 * B.pouch * shake, max(1, room * 1.4)), 1 + 0.3 * B.pouch * shake);
  // It blinks its eyes down into its head, and swallows with them.
  const wink = (t * 0.23 + ownPhase(m)) % 1 < 0.03 ? 1 : 0;
  const sunk = hit ? v('sink') : max(hk > 0.2 ? 1 : 0, gulp, wink * 0.4, dozes * 0.5, shakes * 0.6);
  B.sink += (sunk - B.sink) * soon(dt, 30);
  const shut = max(wink, hk > 0.2 ? 1 : 0, ramp(0.6, 1, dozes), gulp, fishes * 0.42, shakes, sings * 0.3, hit ? ramp(0.3, 0.8, v('sink')) : 0);
  B.shut += (shut - B.shut) * soon(dt, 32);
  for (const o of p.eyes) {
    o.position.y = o.high - 1.5 * U * B.sink;
    o.lid.rotation.x = lerp(LID.open + angry * 0.34, LID.shut, B.shut);
  }
  // Its gills beat, and stand out when it is roused.
  const spread = hit ? v('gill') : max(0.4 * angry * (1 - run), 0.3 * fill) - 0.6 * run * pace;
  B.gill += (spread - B.gill) * soon(dt, hit ? 26 : 8);
  p.gills.forEach((g, i) => {
    const beat = 0.09 * sin(t * 3.1 + i * 0.5) + 0.05 * C.breath;
    ease(g, 0.1 * sin(t * 2.3 + i) + shiver(0.4) * 0.3 - 0.2 * B.jolt, g.side * (0.4 * B.gill + beat - 0.2 * B.jolt), g.side * (0.24 * B.gill + beat * 0.5), soon(dt, 20));
  });

  /* Its lights, that come after its head. Fishing, it lets them down in front of its nose and plays them. */
  const nods = ((p.head.rotation.x + b.rotation.x) - B.nose) / max(dt, 1e-3);
  B.nose = p.head.rotation.x + b.rotation.x;
  const turns = p.head.rotation.y + b.rotation.y;
  const veer = clamp((turns - (B.was ?? turns)) / max(dt, 1e-3), -6, 6);
  B.was = turns;
  p.lures.forEach((l, i) => {
    const [x, z, d] = B.lures[i];
    const play = sin(t * 2.1 + i * PI) * 0.5 + 0.5;
    const back = (hit ? v('lure') : 0.05 + 0.34 * run * pace - 0.42 * fishes * (0.5 + 0.7 * play) + 0.3 * angry * (1 - run) - 0.2 * dozes + fill * 0.16) + clamp(nods, -5, 5) * 0.05 + hk * 0.8;
    const aside = l.side * (0.1 * angry + 0.12 * fishes * sin(t * 1.3 + i)) - veer * 0.07 + shiver(0.3 + i) * 0.5 - roll * 0.6;
    spring(x, back, 90, 7, dt);
    spring(z, aside, 80, 6, dt);
    spring(d, -x.v * 0.05 - C.rise * 6 + 0.05 * sin(t * 1.9 + i * 2), 60, 4, dt);
    hangLure(l, clamp(x.x, -1, 1.2), clamp(z.x, -0.9, 0.9), clamp(d.x, -0.8, 0.8));
  });
  spring(B.reeds[0], 0.05 * sin(t * 1.1 + ownPhase(m)) - pitch * 0.4 - v('fwd') * 0.5 + (hit ? v('low') * 0.1 : 0) - 0.12 * run * pace - hk * 0.3, 70, 6, dt);
  spring(B.reeds[1], -roll * 1.4 - veer * 0.03 + 0.04 * sin(t * 0.9), 60, 5, dt);
  p.reeds.rotation.set(clamp(B.reeds[0].x, -0.6, 0.6), 0, clamp(B.reeds[1].x + shiver(1.6) * 0.3, -0.6, 0.6));

  /* Its tail, swung after it. */
  const flick = dozes ? 0 : ramp(0.8, 0.97, sin(t * 0.7 + ownPhase(m) * 2)) * sin(t * 6);
  layTail(m.model, {
    up: v('tail') + 0.8 * run * pace + 1.6 * B.jolt + 0.8 * fill, free: 0.5 * run * pace, down: stretched, k: soon(dt, hit ? 70 : 24),
    wave: (i) => pace * lerp(0.2, 0.26, run) * cos(lead - 0.7 - i * 0.75) * (0.8 + 0.2 * i) + sway * 0.5 + 0.05 * sin(t * 1.2 - i * 0.7) + dozes * 0.34 + flick * 0.1 * i + shiver(3 + i) * 0.3 + worry * 0.08 * i,
  });

  /* Its feet: planted, but for those the pose has picked up. */
  const face = m.obj?.rotation.y || 0;
  W.busy = dozes > 0.05 || fishes > 0.05 ? ALWAYS : AT_IT;
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    const far = i < 2 ? 1 : 0;
    const high = far * v('up');
    L.held = far * ramp(0.01, 0.1, high);
    // Flat on its belly, its feet are pushed out to the sides of it.
    const out = mine * (far * v('out') + 0.05 * B.low);
    const posed = L.held > 0 || (hit && far && abs(v('out')) + abs(v('on')) > 0.005);
    put(m.model, i, out, high, far * v('on') + 0.03 * B.low * (far ? 1 : -1), far * v('tip') * L.held, posed ? null : stoodAt(m, L, face));
  });

  /* The lights themselves. */
  const slow = 0.5 + 0.5 * sin(t * 1.3 + ownPhase(m) * 4);
  const hot = hit ? v('hot') : max(0.3 * angry, fishes * (0.5 * slow + 0.2 * sin(t * 7)), sings * 0.3 * (1 + sin(t * 60)));
  B.hot += (hot - B.hot) * soon(dt, 24);
  p.fire.color.setScalar(max(0.16, 0.72 + 0.14 * slow + 0.5 * B.hot - 0.42 * dozes - B.jolt * 0.4 * jit()));
  p.gold.color.setScalar(lerp(0.86, 1.1, angry) + 0.1 * B.hot);
  m.model.mat.color.setScalar(1);
  wets(m, { hit, dist, shakes, fly, pace, angry });
}

/* ------------------------------------------------------------ what comes off it ------------------------------------------------------------ */

const MUD = [QUAG.peat, QUAG.peatMid, QUAG.muckHi, QUAG.moss];
const WATER = [0x4a6a5a, 0x7a9a84, 0x31483a];

/** Drips, motes round its lights, the fly it is after, and what each blow throws up as it lands. */
function wets(m, { hit, dist, shakes, fly, pace, angry }) {
  const B = m.bog;
  const g = m.game;
  if (!g?.fx?.emit || dist > 45) return;
  const landed = !!hit && hit.s >= 0 && hit.s < 0.2;
  const k = m.baseScale || BOGLING_SCALE;
  const [fx, fz] = [sin(m.yaw || 0), cos(m.yaw || 0)];
  try {
    for (const { R } of monsterEvents(m, 'drips', 1.4 + pace * 3)) {
      const [x, z] = [(R() - 0.5) * 0.9 * k, (R() - 0.6) * 1.4 * k];
      g.fx.emit(m.x + fx * z + fz * x, m.y + 0.2 * k, m.z + fz * z - fx * x, 0, -0.4, 0, MUD[floor(R() * 4)], 0.04 + 0.03 * R(), 0.5, 6);
    }
    for (const { R } of monsterEvents(m, 'motes', 1.2 + angry)) {
      const i = R() < 0.5 ? 0 : 1;
      m.model.parts.lures[i].lamp.getWorldPosition(_v);
      g.fx.emit(_v.x + (R() - 0.5) * 0.3, _v.y - 0.14 * k, _v.z + (R() - 0.5) * 0.3, (R() - 0.5) * 0.3, 0.2 + 0.3 * R(), (R() - 0.5) * 0.3, i ? QUAG.wisp : QUAG.lantern, 0.03 + 0.03 * R(), 1.1, -0.1);
    }
    for (const { R } of monsterEvents(m, 'shakes', 26, shakes > 0.6)) {
      const w = R() * TAU;
      g.fx.emit(m.x + sin(w) * 0.5 * k, m.y + (0.3 + R() * 0.4) * k, m.z + cos(w) * 0.5 * k, sin(w) * (1.4 + R() * 1.6), 1 + R() * 1.6, cos(w) * (1.4 + R() * 1.6), (R() < 0.6 ? WATER : MUD)[floor(R() * 3)], 0.04 + 0.05 * R(), 0.7, 7);
    }
    for (const _ of monsterEvents(m, 'fly', 30, fly > 0.6)) {
      const w = (m.yaw || 0) + B.fly[0];
      g.fx.emit(m.x + sin(w) * 1.35 * k, m.y + (0.5 + B.fly[1] * 0.5) * k, m.z + cos(w) * 1.35 * k, 0, 0, 0, 0x101408, 0.05, 0.07, 0);
    }
    if (landed && !B.landed) lands(m, hit.way, dist, k, fx, fz);
  } catch { /* node tests stub fx */ }
  B.landed = landed;
}
function lands(m, way, dist, k, fx, fz) {
  const g = m.game;
  if (way === BITE) return void scatter(g, m.x + fx * 1.4 * k, m.y + 0.45 * k, m.z + fz * 1.4 * k, [QUAG.toothHi, ...WATER], 7, 2.6, 0.05, 0.35, 7, 1.2);
  if (way === LICK) return void scatter(g, m.x + fx * 2.2 * k, m.y + 0.5 * k, m.z + fz * 2.2 * k, [0xc86a58, 0xf4ecd0, WATER[1]], 7, 2.2, 0.05, 0.35, 7, 1);
  // (On the landing tour its own brain splashes and spits these.)
  if (!worldBlow(m)) return;
  if (way === FLOP) {
    shock(g, m.x + fx * 0.5, m.y, m.z + fz * 0.5, 0x3a4a34, 1.9);
    scatter(g, m.x + fx * 0.6, m.y + 0.2, m.z + fz * 0.6, [...MUD, ...WATER], 22, 4.6, 0.1, 0.7, 9, 2.8);
    if (dist < 8) g.shake?.(0.08);
    return;
  }
  m.model.parts.jaw.localToWorld(_v.set(0, 0, 0.5));
  const R = monsterDice(m, 'spit', m.blow?.n || 0);
  for (let i = 0; i < 16; i++) {
    const w = (m.yaw || 0) + (R() - 0.5) * 0.44;
    const far = 4 + R() * 4;
    g.fx.emit(_v.x, _v.y, _v.z, sin(w) * far, 0.6 + R() * 1.8, cos(w) * far, MUD[floor(R() * 4)], 0.07 + 0.09 * R(), 0.55, 9);
  }
  scatter(g, m.x + fx * 1.9 * k, m.y + 0.3 * k, m.z + fz * 1.9 * k, [...MUD, QUAG.moss], 12, 3, 0.1, 0.5, 8, 1.8);
}

/* ------------------------------------------------------------ struck down ------------------------------------------------------------ */

/** It goes right over on its back, paddles at the air, and gives up; its tongue comes out, and its lights go. */
export function fallBogling(m, dt, u, side) {
  const { root, parts: p, walk: W, mat } = m.model;
  const B = (m.bog ||= fresh());
  const D = falling(u, 0.5);
  const k = soon(dt, 18);
  const over = min(1.03, D.over);
  const live = D.kick;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  b.scale.set(1 + 0.05 * D.limp, 1 - 0.08 * D.limp, 1);
  b.rotation.set(-0.2 * D.buckle * (1 - over), side * 0.16 * over, side * PI * 0.96 * over);
  ease(p.rump, 0.08 * D.limp, side * -0.14 * D.limp + 0.1 * live * sin(u * 21), 0, k);
  ease(p.head, lerp(-0.34, 0.12, D.limp) + 0.08 * sin(u * 24) * live, side * 0.16 * D.limp, side * -0.1 * D.limp, k);
  B.jaw += ((0.9 * (1 - ramp(0.1, 0.5, u)) + 0.5 * D.limp) - B.jaw) * k;
  p.jaw.rotation.set(0.72 * B.jaw, 0, 0);
  lickTo(m.model, 0.34 * ramp(0.5, 0.9, u), -0.5, side * 0.5);
  B.pouch += ((0.7 * (1 - D.limp) - 0.3) * ramp(0, 0.2, u) - B.pouch) * k;
  p.pouch.scale.set(1 + 0.3 * max(0, B.pouch), 1 + 0.9 * B.pouch, 1 + 0.2 * max(0, B.pouch));
  B.shut += (ramp(0.55, 0.9, u) * 0.8 - B.shut) * soon(dt, 20);
  B.sink += (0.5 * D.limp - B.sink) * k;
  for (const o of p.eyes) {
    o.position.y = o.high - 1.5 * U * B.sink;
    o.lid.rotation.x = lerp(LID.open, LID.shut, B.shut);
  }
  // Its gills are pressed to its neck as it goes over them.
  for (const g of p.gills) ease(g, 0, g.side * 0.75 * ramp(0, 0.2, over), g.side * 0.5 * D.limp, soon(dt, 30));
  // What grows on its back is under it now.
  p.reeds.rotation.set(lerp(p.reeds.rotation.x, -1.75 * ramp(0.2, 0.7, over), soon(dt, 30)), 0, 0);
  p.lures.forEach((l, i) => {
    const [x, z] = B.lures[i];
    // They come to rest on the ground in front of it.
    const down = ramp(0.02, 0.3, over);
    spring(x, 0.3 * (1 - down) - (1.25 + 0.3 * (1 - D.limp)) * down, 420, 34, dt);
    spring(z, l.side * 0.3 * down, 120, 16, dt);
    l.stalk.rotation.set(-x.x, l.side * 0.35 * down, z.x);
    l.rod.rotation.set(min(0, x.x), 0, 0);
    l.lamp.rotation.set(-1.5 * down, 0, 0);
  });
  p.tail.forEach((g, i) => ease(g, [0.1, -0.06, -0.06, -0.1][i] * D.limp, side * 0.2 * D.limp + 0.3 * live * sin(u * 20 - i), 0, k));
  b.position.x += (0 - b.position.x) * k;
  b.position.z += (S.body[2] * U - b.position.z) * k;
  const tips = over > 0.03;
  if (!tips) B.stood = b.position.y = lerp(b.position.y, (S.body[1] - 1.8 * D.buckle) * U, k);
  W.legs.forEach((L, i) => {
    // It stands on them until it has begun to go over.
    if (!tips) return void put(m.model, i);
    const mine = i & 1 ? -1 : 1;
    const fore = i < 2;
    const paddle = sin(u * 25 + (i % 3 ? PI : 0)) * live;
    // Those it goes over lie along it meanwhile: held out, they would prop it up.
    const low = mine === -side;
    const along = low ? 1 - ramp(0.7, 1, over) : 0;
    const quick = low ? soon(dt, 60) : soon(dt, 18) * ramp(0.1, 0.4, over);
    // On its back its arms and legs fall open.
    ease(L.swivel, 0, mine * (lerp(fore ? 1 : 1.9, fore ? 0.15 : 2.95, along) + 0.5 * paddle * (1 - along)), 0, quick);
    ease(L.hip, lerp(lerp(-0.9, fore ? (low ? -1.9 : -2.05) : -1.95, D.limp) + 0.5 * paddle, -1.5, along), 0, 0, quick);
    ease(L.knee, lerp(lerp(1.5, fore ? 0.5 : 0.8, D.limp) - 0.4 * paddle, 0.3, along), 0, 0, quick);
    ease(L.foot, -0.5 * D.limp, 0, 0, quick);
  });
  if (tips) {
    // It lies on whatever of it is lowest.
    b.position.y = 0;
    // (Whatever leg is under it as it goes over gives.)
    const lying = max(under(root, p.ends), under(root, p.legEnds.flat()) - 0.1 * (1 - ramp(0.6, 1, over)));
    b.position.y = max(lying, lerp(B.stood ?? S.body[1] * U, lying, ramp(0, 0.5, over)) + 0.05 * sin(PI * ramp(0, 0.5, over)));
  }
  // First the one light, and then the other.
  const gone = 1 - ramp(0.5, 1.1, u);
  p.fire.color.setScalar(max(0.1, gone * (monsterDice(m, 'gutter', floor(u * 20))() > 0.4 ? 1.1 : 0.36)));
  p.gold.color.setScalar(max(0.12, 1 - ramp(0.5, 0.9, u)));
  mat.color.setScalar(1);
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/quagmawFenAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, lookSm, dist }) {
  poseBogling(m, dt, { t, hk, look: lookSm, dist });
  if (/wind$/.test(m.state || '')) {
    const pulse = 0.05 + sin(t * 26) * 0.025;
    m.model.mat.emissive.setRGB(pulse * 0.5, pulse * 0.7, pulse * 0.2);
  }
  // (Tipped as a whole, its tail would go into the ground.)
  return { rootY: 0, rootX: 0, level: true };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  const k = dissolve(0.95, 0.5, FX.death, 4);
  fallBogling(m, dt, u, side);
  if (u > 0.42 && !m.bog.fell) {
    m.bog.fell = true;
    try { scatter(m.game, m.x, m.y + 0.2, m.z, [...MUD, ...WATER], 14, 3, 0.09, 0.6, 8, 1.8); } catch { /* node tests stub fx */ }
  }
  o.scale.setScalar(bs * (1 - k * k));
}
