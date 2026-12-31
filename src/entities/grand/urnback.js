import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { carriage, clamp, ease, glance, lerp, ramp, soon, spring, under } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { giveFeet, poseFoot, settleFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { along } from './fighterBody.js';
import { URNBACK, URNBACK_U as U, URNS, urnbackForm } from './urnbackForm.js';

/**
 * Old Urnback, the Cistern Tortoise: how his pieces (src/entities/grand/urnbackForm.js) hang together, and how he goes, which is slowly. He puts each foot
 * down as if it were to stay there. His neck is eight folds that are drawn out one from another, and it is a good deal longer than anybody thinks. The water on
 * his back never quite stops moving, and the urns round it knock together.
 *
 *   snapjaw     he draws his head in, all of it, and looks at you from in there; and then it is where you were
 *   shellspin   he draws in, and drops, and the whole of him goes round like a top and wanders as he does
 *   sluicejet   braced, his head out of the way; the spout chokes, tips down, and lets go
 *   urnburst    he shakes until the well boils over, and with seven jolts sends up seven urns
 *   aftershock  up on his hind legs, pawing, and he lets himself drop
 *
 * Left alone he drinks from his own spout; looks round at what they have built on him, and says what he thinks of it; and draws in and sleeps, with one eye.
 * At the end his legs give one after another, he lays his chin down, two of the urns roll off him, and the well goes dry.
 */
const { sin, cos, abs, max, min, floor, exp, PI, atan2 } = Math;
const TAU = PI * 2;
const V = URNBACK;
const NEVER = { test: () => false };
const AT_IT = /wind|snapjaw|shellspin|sluicejet|urnburst|aftershock|recover/;
const SIDES = [1, -1];
const rel = (at, base, side = 1) => [at[0] * side - base[0], at[1] - base[1], at[2] - base[2]];
const flip = ([x, y, z], side) => [x * side, y, z];

export function buildUrnback() {
  const form = urnbackForm();
  const light = () => new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const [tide, eyes] = [light(), light()];
  const { mat, joint } = hangForm(form, U, undefined, tide);
  const { joint: seen } = hangForm(form, U, mat, eyes);
  const root = new Group();
  const body = joint(root, V.body, 'shell');
  body.rotation.order = 'YXZ';
  const pool = joint(body, rel(V.pool, V.body), 'pool');
  const urns = V.urns.map((at) => joint(body, rel(at, V.body), 'urn'));
  urns.forEach((g) => { g.rotation.order = 'YXZ'; });
  const spout = joint(body, rel(V.spout, V.body), 'spout');
  const valve = joint(body, rel(V.valve, V.body), 'valve');
  const pail = joint(body, rel(V.pail, V.body), 'pail');
  const folds = Array.from({ length: V.links }, () => joint(body, rel(V.neck, V.body), 'fold'));
  const head = seen(body, rel(V.head, V.body), 'head');
  head.rotation.order = 'YXZ';
  head.scale.setScalar(1.24);
  const jaw = joint(head, V.jaw, 'jaw');
  const lids = SIDES.map((s) => joint(head, flip(V.lid, s), 'lid'));
  const tail = joint(body, rel(V.tail, V.body), 'tail');
  const legs = V.legs.flatMap((L) => SIDES.map((s) => {
    const n = s > 0 ? 'L' : 'R';
    const hip = joint(body, rel(flip(L.hip, s), V.body), `${L.id}thigh${n}`);
    const knee = joint(hip, rel(flip(L.knee, s), flip(L.hip, s)), `${L.id}shank${n}`);
    const foot = joint(knee, rel(flip(L.foot, s), flip(L.knee, s)), `${L.id}foot${n}`);
    return { hip, knee, foot, bend: L.bend, sole: V.legs[0].foot[1] * U, toe: 0.02, heel: 0.02, wide: 1.1, home: hip.position.clone() };
  }));
  const model = {
    root, body, mat, tris: form.tris,
    parts: {
      body, pool, urns, spout, valve, pail, folds, head, jaw, lids, tail, tide, eyes, bust: head, legs: legs.map((l) => l.hip), hips: legs,
      strikers: [{ node: head, kind: 'jaws' }, { node: legs[0].foot, kind: 'claw' }, { node: legs[1].foot, kind: 'claw' }],
      keel: [[0, 17], [0, -17], [12, 0], [-12, 0], [0, 0]].map(([x, z]) => [body, x * U, (V.under - V.body[1]) * U, z * U, 0]),
    },
  };
  giveFeet(model, { legs, lift: 0.13, soft: 0.02, stride: 0.62, stay: [0.76, 0.6], heels: false, roll: 0, busy: AT_IT, air: NEVER, give: 0.5, round: 0.25 });
  model.settle = settleFeet;
  strung(model, new Vector3(...rel(V.head, V.body)).multiplyScalar(U));
  return model;
}

/* ------------------------------------------------------------ his neck ------------------------------------------------------------ */

const NECK = new Vector3(...rel(V.neck, V.body)).multiplyScalar(U);
const [_a, _b, _c, _d] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
/** Hangs the folds between the hole in his shell and his head, which is at `to` of the body: near together, or a long way apart. */
function strung({ parts: p }, to) {
  p.head.position.copy(to);
  const n = p.folds.length;
  // Out of the hole level, and into the back of his head from under it.
  const far = to.distanceTo(NECK);
  _a.copy(NECK).addScaledVector(_d.set(0, 0, 1), far * 0.42);
  _b.set(0, -0.3, -1).normalize().applyEuler(p.head.rotation).multiplyScalar(far * 0.36).add(to);
  const each = far / n;
  p.folds.forEach((g, i) => {
    const k = (i + 0.2) / n;
    const q = 1 - k;
    g.position.copy(NECK).multiplyScalar(q * q * q).addScaledVector(_a, 3 * q * q * k).addScaledVector(_b, 3 * q * k * k).addScaledVector(to, k * k * k);
    _c.copy(_a).sub(NECK).multiplyScalar(q * q).addScaledVector(_d.copy(_b).sub(_a), 2 * q * k).addScaledVector(_d.copy(to).sub(_b), k * k);
    g.rotation.set(-atan2(_c.y, Math.hypot(_c.x, _c.z)), atan2(_c.x, _c.z), 0, 'YXZ');
    const long = clamp(each / (3 * U), 0.55, 1.6);
    const wide = (1.16 - 0.26 * k) * (1 - 0.2 * max(0, long - 0.8));
    g.scale.set(wide, wide, long);
  });
}

/** However low he has it, it is on the floor, and his beard under it. */
function chin({ root, parts: p }) { p.head.position.y += under(root, [[p.head, 0, -5.8 * U, 6 * U, 0], [p.head, 0, -5 * U, 0, 0], [p.head, 0, -2.4 * U, 11 * U, 0]], -root.position.y); }

/* ------------------------------------------------------------ what he does with himself ------------------------------------------------------------ */

/*
 * Of the body, in units: low, fwd, side; pitch (nose down), roll; rear: up on his hind legs, in radians; quiver. spin: how far round he has gone, orb: how far out he wanders as
 * he does; tuck: his legs drawn in, 0 to 1; draw: his head. hx, hy, hz: his head, from where he carries it; nod, turn, tilt; jaw; lids, 0 open to 1 shut; spout: how far it is
 * tipped down; boil: how high the water stands; knock: how the urns rattle; paw: his forefeet; splay: how far out his feet are.
 */
const REST = { low: 0, fwd: 0, side: 0, pitch: 0, roll: 0, rear: 0, quiver: 0, spin: 0, orb: 0, tuck: 0, draw: 0, hx: 0, hy: 0, hz: 0, nod: 0, turn: 0, tilt: 0, jaw: 0, lids: 0.3, spout: 0, boil: 0, knock: 0, paw: 0, splay: 0 };
const IN = { draw: 1, lids: 0.12, nod: 0.1 };
const SNAPJAW = [
  [-1.05, {}],
  [-0.66, { ...IN, low: 1.6, fwd: -3, pitch: -0.04 }, 'out'],
  [-0.14, { ...IN, low: 2.4, fwd: -5, pitch: -0.07, jaw: 0.3, quiver: 0.5, knock: 0.3 }],
  [-0.05, { low: 1.4, fwd: 2, hy: -7, hz: 4, jaw: 1.1, lids: 0.1, nod: 0.04 }, 'in'],
  [0, { low: 1.2, fwd: 5, pitch: 0.05, hy: -10, hz: 17, jaw: 1, lids: 0.6, nod: 0.06 }, 'lin'],
  [0.05, { low: 1.2, fwd: 5, pitch: 0.06, hy: -10.6, hz: 18, jaw: 0, lids: 1, nod: 0.14, knock: 1 }, 'in'],
  [0.24, { low: 1.4, fwd: 4, pitch: 0.05, hy: -10, hz: 15, jaw: 0, lids: 0.5, nod: 0.1, tilt: 0.24 }],
  [0.4, { low: 1.2, fwd: 3, pitch: 0.04, hy: -9, hz: 12, jaw: 0.1, nod: 0.1, tilt: -0.24 }],
  [1.15, {}],
];
const SHUT = { draw: 1, tuck: 1, low: 7.4, lids: 0.5 };
const SHELLSPIN = [
  [-1.3, {}],
  [-0.92, { draw: 0.9, tuck: 0.6, low: 1, knock: 0.4 }],
  [-0.78, { ...SHUT, knock: 1 }, 'in'],
  [-0.6, { ...SHUT, roll: 0.08, spin: 0.24 }, 'out'],
  [-0.4, { ...SHUT, roll: -0.06, spin: -0.4, quiver: 0.6 }],
  [0, { ...SHUT, low: 6.8, pitch: 0.06, spin: TAU * 1.2, orb: 0.4, knock: 1, boil: 0.6 }, 'in'],
  [0.5, { ...SHUT, low: 6.8, pitch: 0.06, spin: TAU * 4.2, orb: 1, knock: 1, boil: 1 }, 'lin'],
  [0.95, { ...SHUT, spin: TAU * 6, orb: 0, knock: 0.4 }, 'out'],
  [1.15, { ...SHUT, spin: TAU * 6 }],
  [1.6, { spin: TAU * 6 }],
];
const BRACED = { splay: 1, draw: 0.74, nod: 0.3, lids: 0.8 };
const SLUICEJET = [
  [-1.35, {}],
  [-0.9, { ...BRACED, low: 1.6, spout: -0.5, boil: 0.4, knock: 0.3 }],
  [-0.64, { ...BRACED, low: 1, spout: -0.34, boil: 0.8, quiver: 0.7, knock: 0.6 }], [-0.52, { ...BRACED, low: 2.6, spout: -0.6, boil: 0.5, quiver: 0.7, knock: 0.6 }, 'in'],
  [-0.14, { ...BRACED, low: 2.4, fwd: -3, pitch: 0.02, spout: -0.3, boil: 1.3, quiver: 1.3, knock: 1 }],
  [0, { ...BRACED, low: 2.6, fwd: 1, pitch: 0.11, spout: 0.13, boil: 1, quiver: 1, knock: 1 }, 'in'],
  [0.1, { ...BRACED, low: 3, fwd: -4, pitch: 0.08, spout: 0.13, boil: 0.7, quiver: 1.4, knock: 1 }, 'out'],
  [0.78, { ...BRACED, low: 3, fwd: -5, pitch: 0.08, spout: 0.14, boil: -0.7, quiver: 1, knock: 0.6 }],
  [0.95, { low: 1.4, fwd: -2, spout: 0.3, boil: -0.8, lids: 0.6 }],
  [1.5, {}],
];
/** When each of the urns goes up, before it lands. */
export const FLIGHT = 0.58;
export const POPS = Array.from({ length: URNS }, (_, i) => -FLIGHT - 0.24 + 0.04 * ((i * 3) % URNS));
const SQUAT = { splay: 0.8, draw: 0.4, lids: 0.6, hy: -4, jaw: 0.3 };
const URNBURST = [
  [-1.5, {}],
  [-1.16, { ...SQUAT, low: 3, boil: 0.4, knock: 0.6, quiver: 0.4 }],
  [-0.94, { ...SQUAT, low: 4.4, boil: 1.2, knock: 1.6, quiver: 1.6 }],
  [-0.8, { ...SQUAT, low: -0.6, boil: 1.8, knock: 1, hy: 3, draw: 0, jaw: 0.8 }, 'in'],
  [-0.66, { ...SQUAT, low: 2, boil: 1, hy: 1, draw: 0, jaw: 0.6, roll: 0.05 }], [-0.56, { low: -0.8, splay: 0.8, boil: 1.4, hy: 4, nod: -0.24, jaw: 0.9, roll: -0.04 }, 'in'],
  [-0.1, { low: 0.6, splay: 0.6, hy: 4, nod: -0.3, jaw: 0.5, boil: 0 }],
  [0, { low: 3, splay: 0.8, hy: -2, nod: 0.1, lids: 1, boil: -0.6, knock: 0 }, 'in'],
  [0.6, { low: 1.4, splay: 0.3, boil: -0.7, turn: 0.4, lids: 0.3 }],
  [1.5, {}],
];
const AFTERSHOCK = [
  [-1.35, {}],
  [-1.0, { low: 2.6, fwd: -2, draw: 0.5, lids: 0.6, boil: -0.2 }],
  [-0.52, { rear: 0.5, low: -0.4, hy: 3, hz: 3, nod: 0.24, jaw: 0.7, paw: 0.5, boil: 0.4, knock: 0.5 }, 'out'],
  [-0.14, { rear: 0.6, low: -0.8, hy: 5, hz: 4, nod: 0.1, jaw: 1.1, lids: 0, paw: 1, boil: 0.5, knock: 0.3 }],
  [0, { rear: 0, low: 7, splay: 1, hy: -5, hz: 2, nod: -0.06, jaw: 0.1, lids: 1, boil: 1.8, knock: 1.6 }, 'in'],
  [0.12, { low: 6, splay: 1, hy: -3, hz: 2, lids: 1, boil: 1, knock: 1 }, 'out'],
  [0.24, { low: 7, splay: 1, hy: -4, hz: 1, lids: 0.8, boil: 0.4, knock: 0.6 }],
  [0.6, { low: 6, splay: 0.9, hy: -2, lids: 0.6 }],
  [1.4, {}],
];
export const MOVES = { snapjaw: { wind: 1.05, rows: SNAPJAW }, shellspin: { wind: 1.3, rows: SHELLSPIN }, sluicejet: { wind: 1.35, rows: SLUICEJET }, urnburst: { wind: 1.5, rows: URNBURST }, aftershock: { wind: 1.35, rows: AFTERSHOCK } };

/* What he does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
const UNDER = { hy: 5, hz: -11.4, nod: -0.86, jaw: 0.9, lids: 0.9, low: 0.6, spout: 0.5 };
const ROUND = { turn: 1.5, hy: 5, hz: -7, hx: 9, nod: -0.1, lids: 0.05 };
const SLEEPS = { draw: 0.86, low: 7, splay: 0.5, lids: 1, nod: 0.3 };
export const SIPS = [1.7, 4.9];
const HABITS = [
  ['drinks', [[0.3, {}], [1.6, UNDER], [2.3, { ...UNDER, jaw: 0.5 }], [2.6, UNDER], [3.6, { ...UNDER, jaw: 0.4 }], [3.9, UNDER], [5, { ...UNDER, jaw: 0.1, spout: 0 }], [5.6, { hy: 2, lids: 1, jaw: 0 }], [6, { hy: 1, lids: 1, jaw: 0.24 }], [7.2, {}]]],
  ['looks', [[0.3, {}], [1.8, ROUND], [3, { ...ROUND, tilt: 0.24, knock: 0.6 }], [3.4, { ...ROUND, tilt: 0.2, jaw: 0.5 }], [3.7, { ...ROUND, jaw: 0 }], [4, { ...ROUND, jaw: 0.6 }], [4.3, { ...ROUND, jaw: 0, lids: 0.7 }], [6.4, {}]]],
  ['sleeps', [[0.3, {}], [2, SLEEPS], [5.2, SLEEPS], [5.6, { ...SLEEPS, draw: 0.6, lids: 0.2, turn: 0.3 }], [6.6, { ...SLEEPS, draw: 0.6, lids: 0.2, turn: -0.4 }], [7.2, { ...SLEEPS, draw: 0.8 }], [9, {}]]],
];
export const URNBACK_KIND = { habits: HABITS, beat: { every: 12 } };
const { every: EVERY } = URNBACK_KIND.beat;

/* ------------------------------------------------------------ his pose ------------------------------------------------------------ */

const fresh = () => ({ calm: 1, habit: null, yaw: 0, jolt: 0, boil: { x: 0, v: 0 }, slop: [{ x: 0, v: 0 }, { x: 0, v: 0 }], tail: { x: 0, v: 0 }, pail: [{ x: 0, v: 0 }, { x: 0, v: 0 }], wheel: 0, sway: { x: 0, v: 0 }, urns: V.urns.map(() => [{ x: 0, v: 0 }, { x: 0, v: 0 }]), gone: 0 });
/** A thing `at` from what he turns about, turned up on his hind legs by `a`: [up, ahead], in units. */
const HEEL = [3, -13];
const reared = (y, z, a) => [HEEL[0] + (y - HEEL[0]) * cos(a) + (z - HEEL[1]) * sin(a), HEEL[1] - (y - HEEL[0]) * sin(a) + (z - HEEL[1]) * cos(a)];
/** Whether the `i`th urn is on him, `s` seconds from its landing: 0 to 1. */
export const sits = (i, s) => (s == null || s < POPS[i] ? 1 : ramp(1 + 0.05 * i, 1.4 + 0.05 * i, s));
const _t = new Vector3();

export function goes(m, dt, info, move) {
  const { parts: p, walk: W } = m.model;
  const { ctx, atk, s, windS, enraged } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.urnback ||= fresh());
  const C = carriage(m, dt, { t, look, breaths: 1, every: 5.4 });
  const { pace, a } = C;
  const calm = !atk && /^(idle|wander)$/.test(m.state || 'idle');
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 3);
  if (hk > B.jolt + 0.3) for (const S of B.slop) S.v += 3;
  B.jolt = max(hk, B.jolt - dt * 2.6);

  const G = glance(m, t, EVERY);
  const T = G.into * EVERY;
  if (!calm) B.habit = null;
  else if (T < 0.3) B.habit = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null;
  const P = move ? along(move.rows, REST, s, windS, move.wind) : B.habit ? along(B.habit[1], REST, T, 1, 1) : REST;
  const own = move ? 1 : ramp(0.6, 1, C.still);
  const v = (k) => lerp(REST[k], P[k], own);
  m.habit = !move && own > 0.5 && B.habit && T > 0.3 && T < B.habit[1].at(-1)[0] ? B.habit[0] : null;
  B.T = T;
  const quick = soon(dt, move ? 50 : 9);
  const shakes = v('quiver') * sin(t * 57);
  const tuck = v('tuck');

  /* His body: he goes from foot to foot, and all that brick goes with him. */
  const b = p.body;
  const rate = soon(dt, move ? 52 : 12);
  const rear = v('rear');
  const [ry, rz] = reared(V.body[1], V.body[2], rear);
  const spin = v('spin');
  const out = v('orb') * 1.05;
  const round = spin * 0.5;
  // Off the floor a little as he comes to it; and drawn in, on it.
  const heave = 0.5 * C.breath * (1 - pace) * (1 - tuck);
  const low = v('low') + 0.5 * pace + 1.4 * hk;
  b.position.x += ((v('side') + 0.4 * shakes) * U - 1.2 * C.roll + out * sin(round) - b.position.x) * rate;
  b.position.y += ((ry - low + 0.4 * heave) * U + C.rise * 0.5 - b.position.y) * rate;
  b.position.z += ((rz + v('fwd') - 1.6 * hk) * U + out * (cos(round) - 1) * 0.8 - b.position.z) * rate;
  const lean = 1 - tuck;
  b.rotation.y -= B.yaw;
  ease(b, v('pitch') - rear + C.pitch * lean - 0.05 * hk, 0.8 * C.yaw0 * lean, (1.3 * C.roll + 0.012 * sin(t * 0.9)) * lean + v('roll') + 0.014 * shakes + 0.03 * B.jolt * sin(t * 40), rate);
  B.yaw = spin;
  b.rotation.y += spin;
  // However low he lets himself, it is the floor he lies on.
  if (!m.dead) b.position.y += under(m.model.root, p.keel, 0.1 * U - m.model.root.position.y);

  /* His head: he carries it low and well out, and it looks where he does before the rest of him has made up its mind to. */
  const hunt = 1 - B.calm;
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.5, -0.7, 0.7), 26, 7, dt);
  const draws = clamp(v('draw') + 0.5 * B.jolt, 0, 1);
  const free = move ? 0 : 1 - abs(v('turn')) * 0.5;
  const at = [
    v('hx') + (C.yaw * 5 + sway * 6) * free, V.head[1] + v('hy') - (3.4 * hunt * (move ? 0 : 1)) + (C.high * 2.6 + 0.5 * sin(a * 2 + 0.6) * pace + 0.3 * C.breath) * free,
    V.head[2] + v('hz') + (1.6 * hunt + 1.3 * sin(a * 2) * pace) * free,
  ];
  const [ix, iy, iz] = [0.4 * sin(t * 0.7), 13, 19.6];
  _t.set(lerp(at[0], ix, draws) - V.body[0], lerp(at[1], iy, draws) - V.body[1], lerp(at[2], iz, draws) - V.body[2]).multiplyScalar(U);
  // What the body does he gives back, or he could not see where he was going.
  const level = (1 - tuck) * (rear > 0.01 ? 0.7 : 1);
  _t.y += (b.rotation.x * (_t.z - NECK.z) * 0.8) * level * (1 - draws);
  ease(p.head, v('nod') - b.rotation.x * level + 0.05 * hunt * free - C.high * 0.12 * free - 0.3 * hk + C.nod * 0.5, v('turn') + (C.yaw * 0.6 + sway * 0.7) * free, v('tilt') + C.tilt * free - b.rotation.z * level, quick);
  p.head.position.lerp(_t, quick);
  chin(m.model);
  strung(m.model, _t.copy(p.head.position));
  const mutters = calm && !m.habit ? 0.16 * max(0, sin(t * 1.1)) * max(0, sin(t * 7)) : 0;
  p.jaw.rotation.x += (0.62 * v('jaw') + 0.24 * hk + mutters + 0.05 * C.tired - p.jaw.rotation.x) * soon(dt, move ? 50 : 14);
  const blink = max(0, 1 - abs(((t * 0.23) % 1) - 0.5) * 26);
  // In his sleep it is only the one eye that is shut all the time.
  p.lids.forEach((g, i) => {
    const watch = m.habit === 'sleeps' && i === 0 && T > 3 && T < 4.6 ? 0.7 * ramp(3, 3.2, T) * (1 - ramp(4.3, 4.6, T)) : 0;
    g.scale.y += (lerp(0.36, 1.2, clamp(max(v('lids') + 0.1 * C.tired - watch - 0.16 * hunt * (move ? 0 : 1), blink), 0, 1)) - g.scale.y) * soon(dt, 30);
  });
  p.eyes.color.setRGB(1, enraged ? 0.55 : 0.94, enraged ? 0.3 : 0.86);

  /* The water: it goes the other way from him, and comes back. */
  const boil = spring(B.boil, v('boil') + 0.12 * enraged, 70, 7, dt);
  const [sx, sz] = [spring(B.slop[0], clamp(-(m.accAlong || 0) * 0.04 - b.rotation.x * 1.1, -0.3, 0.3), 40, 2.4, dt), spring(B.slop[1], clamp(-b.rotation.z * 1.1 - 1.4 * C.roll, -0.3, 0.3), 40, 2.4, dt)];
  p.pool.rotation.set(clamp(sx, -0.34, 0.34), t * 0.2, clamp(sz, -0.34, 0.34));
  p.pool.position.y = (V.pool[1] - V.body[1] + clamp(boil, -1.6, 1.8) * 1.3 + 0.14 * sin(t * 2.1)) * U;
  const lit = 0.86 + 0.08 * sin(t * 1.9) + 0.18 * max(0, boil) + 0.12 * enraged;
  p.tide.color.setScalar(lit);

  /* The urns knock together; the spout nods; the stopcock turns by itself when it has to. */
  p.urns.forEach((g, i) => {
    const [x, , z] = V.urns[i];
    const [A, D] = B.urns[i];
    const k = v('knock') * 0.05 + 0.03 * B.jolt;
    const on = sits(i, atk === 'urnburst' ? s : null);
    g.visible = on > 0.02;
    g.rotation.set(spring(A, k * sin(t * (31 + i) + i) - (C.pitch + b.rotation.x) * 0.3, 160, 9, dt), i * 2.4, spring(D, k * cos(t * (29 + i) + i * 2) - C.roll * 0.8, 160, 9, dt));
    g.position.set(x * U, (V.urns[i][1] - V.body[1] - 7 * (1 - on)) * U, z * U);
    g.scale.setScalar(0.94 + 0.05 * sin(i * 2.6));
  });
  ease(p.spout, v('spout') + 0.02 * sin(t * 1.3) + 0.04 * shakes, 0, 0.03 * shakes, quick);
  p.pail.rotation.set(spring(B.pail[0], -b.rotation.x - (m.accAlong || 0) * 0.05 + 0.3 * shakes, 30, 1.6, dt), 0, spring(B.pail[1], -b.rotation.z - 2 * C.roll + 0.1 * sin(t * 1.2), 30, 1.6, dt));
  B.wheel += dt * (move ? 7 * max(0, v('boil')) : 0);
  p.valve.rotation.x = B.wheel;
  const wag = spring(B.tail, 0.2 * sin(t * 0.8) + 0.3 * sin(a) * pace - sway * 0.5, 50, 6, dt);
  p.tail.scale.setScalar(1 - 0.6 * tuck);
  ease(p.tail, 0.4 * tuck + 1.2 * rear, wag * (1 - tuck), 0, soon(dt, 20));

  /* His legs. */
  const splay = v('splay');
  W.soft = tuck > 0.02 || rear > 0.02 ? 0 : 0.02;
  W.legs.forEach((L, i) => {
    const front = i < 2;
    const side = SIDES[i % 2];
    let [x, y, z] = [side * 3 * splay, 0, (front ? 2.4 : -2) * splay];
    let tip = 0;
    L.held = 0;
    if (front && rear > 0.001) {
      const [fy, fz] = reared(V.legs[0].foot[1], V.legs[0].foot[2], rear);
      const beat = v('paw') * sin(t * 9 + i * PI);
      y += (fy - V.legs[0].foot[1]) * 0.86 + 1.6 * beat;
      z += fz - V.legs[0].foot[2] + 1.6 * beat;
      tip = 0.7 * ramp(0.04, 0.3, rear);
      L.held = ramp(0.02, 0.1, rear);
    }
    const { home } = p.hips[i];
    L.hip.position.copy(home);
    L.hip.scale.setScalar(1);
    poseFoot(m.model, i, x * U, y * U, z * U, tip);
    if (tuck > 0.001) {
      // Up under the rim of him, folded.
      L.held = 1;
      L.hip.position.x = home.x * lerp(1, 0.66, tuck);
      L.hip.position.z = home.z * lerp(1, 0.8, tuck);
      L.hip.scale.setScalar(lerp(1, 0.62, tuck));
      ease(L.hip, front ? -0.5 : 0.5, 0, side * 0.7, tuck);
      ease(L.knee, front ? 1.3 : -1.1, 0, -side * 0.5, tuck);
      ease(L.foot, 0, 0, 0, tuck);
      L.hip.position.y += under(m.model.root, [[L.foot, 0, -L.sole, 0, 0]], -m.model.root.position.y);
    }
  });
  return {};
}

/* ------------------------------------------------------------ his end ------------------------------------------------------------ */

/** When: his legs, one after another; the floor; his chin; the urns off him, and at rest; the last of the water; and the whole of it. */
export const DONE = { gives: [0.2, 0.7, 0.45, 0.95], lies: 1.3, chin: 2.1, rolls: [1.4, 1.75], still: 1.3, dry: 3.2, gone: 4.2 };
/** Which two of the urns come off him. */
export const LOOSE = [1, 5];
export function goesDown(m, dt, u, { sfx, safe }) {
  const { parts: p, walk: W, root } = m.model;
  const B = (m.urnback ||= fresh());
  const k = soon(dt, 14);
  const side = m.deadSide || 1;
  const cry = ramp(0, 0.24, u) * (1 - ramp(0.5, 0.9, u));
  const down = DONE.gives.map((at) => ramp(at, at + 0.36, u));
  const flat = ramp(0.5, DONE.lies, u);
  const jar = u > DONE.lies ? exp(-(u - DONE.lies) * 5) * sin((u - DONE.lies) * 24) : 0;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  b.rotation.y -= B.yaw;
  B.yaw = 0;
  // Down at whichever corner has nothing under it.
  const [fl, fr, hl, hr] = down;
  b.position.x += (0 - b.position.x) * k;
  b.position.z += (0 - b.position.z) * k;
  ease(b, 0.1 * (fl + fr - hl - hr) * (1 - flat) - 0.06 * cry + 0.03 * jar, 0, -0.1 * (fl + hl - fr - hr) * (1 - flat) + side * 0.03 * flat, k);
  const stands = (V.body[1] - 1.6 * (fl + fr + hl + hr)) * U;
  b.position.y = 0;
  const lies = under(root, p.keel);
  b.position.y = max(lies, lerp(stands, lies, flat)) + max(0, jar) * 0.03;

  /* His chin, along the floor; and he looks at nothing. */
  const laid = ramp(0.9, DONE.chin, u);
  const floorAt = 4.6 - b.position.y / U;
  _t.set(side * 3 * laid, lerp(V.head[1] - V.body[1] + 5 * cry, floorAt, laid), lerp(V.head[2] + 2 * cry, V.head[2] + 1.6, laid)).multiplyScalar(U);
  ease(p.head, -0.3 * cry - b.rotation.x + 0.02 * laid, side * 0.2 * laid, side * 0.12 * laid, k);
  p.head.position.lerp(_t, k);
  chin(m.model);
  strung(m.model, _t.copy(p.head.position));
  p.jaw.rotation.x += (0.7 * cry * (0.8 + 0.2 * sin(u * 30)) + 0.05 * laid - p.jaw.rotation.x) * k;
  const shut = ramp(DONE.chin, DONE.chin + 0.7, u);
  p.lids.forEach((g) => { g.scale.y += (lerp(0.36, 1.24, max(shut, 0.4 * laid)) - g.scale.y) * k; });

  /* The well goes down in him, and out. */
  const dry = ramp(0.8, DONE.dry, u);
  p.pool.position.y = (V.pool[1] - V.body[1] - 9 * dry) * U;
  p.pool.rotation.set(0.12 * jar, p.pool.rotation.y, 0.1 * jar);
  p.tide.color.setScalar(lerp(0.95, 0.24, dry));
  p.eyes.color.setScalar(lerp(0.9, 0.1, shut));
  ease(p.spout, 0.4 * ramp(1, 1.7, u) + 0.1 * jar, 0, 0, k);
  ease(p.tail, 0.3 * flat, 0, 0, k);

  /* Two of the urns are shaken loose. */
  p.urns.forEach((g, i) => {
    const n = LOOSE.indexOf(i);
    const [x, y, z] = V.urns[i];
    g.visible = true;
    if (n < 0) { ease(g, 0.06 * jar, i * 2.4, 0.05 * jar, k); return; }
    const w = clamp((u - DONE.rolls[n]) / DONE.still, 0, 1);
    if (!w) return;
    // Over the side of him, off the rim, and on along the floor on its side.
    const dir = atan2(x, z);
    const r0 = Math.hypot(x, z);
    const go = 1 - (1 - w) ** 1.5;
    const r = lerp(r0, 40, go);
    const drop = clamp((r - 24) / 7, 0, 1);
    const high = lerp(y + 1.6 * sin(min(1, w * 5) * PI) - 0.5 * (r - r0) * (r < 24 ? 1 : 0) - (r >= 24 ? 0.5 * (24 - r0) : 0), 5, drop * drop);
    g.position.set(r * sin(dir) * U, high * U - b.position.y, r * cos(dir) * U);
    g.rotation.set(lerp(0, PI / 2 + 0.24, ramp(0, 0.3, w)), dir + 0.7 * go, 0);
    g.rotateY(go * 5);
    if (w > 0.45 && !B[`fell${n}`]) { B[`fell${n}`] = true; safe?.(() => sfx(m.game, 210 - 40 * n, 0.3, 'triangle', 0.12, -90)); }
  });

  /* His legs go out from under him. */
  W.legs.forEach((L, i) => {
    const s = SIDES[i % 2];
    L.held = 1;
    L.hip.position.copy(p.hips[i].home);
    L.hip.scale.setScalar(1);
    poseFoot(m.model, i, s * 5 * down[i] * U, 0, (i < 2 ? 4 : -4) * down[i] * U, 0);
  });
  if (u > DONE.lies && !B.lay) { B.lay = true; safe?.(() => { m.game.fx.dust(m.x, m.y, m.z, 16, 4, 0xc8a878); sfx(m.game, 44, 0.6, 'square', 0.22, -20); }); }
}
