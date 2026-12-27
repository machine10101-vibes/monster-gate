import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { SKY } from '../data/skyrend.js';
import { FLEDGLING, stormfledglingForm } from './stormfledglingForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { ends } from './crabLegs.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, falling, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, monsterEvents, monsterJitter, ownPhase } from './monsterDice.js';
import { scatter, shock } from './impactFx.js';
import { DUR, FX } from './stormfledglingAI.js';

/**
 * The Stormfledgling: how its pieces (src/entities/stormfledglingForm.js) hang together, and how it goes. It walks with its
 * head held still in the air between one step and the next, as a pigeon does, and when it is in a hurry it hops: both hind
 * feet and then both fore, its half-grown wings going to keep it upright. It has four ways to strike: it pecks, twice; it
 * rears and rakes with both feet; it beats up a gust with its wings; or it puffs itself up, crackling, and lets go. Left
 * alone it preens, tries its wings, begs for food that is not coming, shakes itself, or settles down in a heap and shuts
 * its eyes. Struck down, it goes over on its side with its wings out, and the sparks on it go out one at a time.
 */
const U = 0.05;
/** How much bigger than its model it is drawn. */
export const STORMFLEDGLING_SCALE = 1.4;
const { sin, cos, max, min, PI, abs, floor } = Math;
const NEVER = { test: () => false };
const ALWAYS = { test: () => true };
const AT_IT = /wind|peck|gust|spark|attack|recover/;
const S = FLEDGLING;
const { fore: F, hind: H } = S;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _x = new THREE.Vector3(1, 0, 0);
const _y = new THREE.Vector3(0, 1, 0);
const _z = new THREE.Vector3(0, 0, 1);

/* ------------------------------------------------------------ how it hangs together ------------------------------------------------------------ */

const from = (a, b, side = 1) => a.map((v, i) => (v - b[i]) * (i ? 1 : side));

export function buildStormfledgling() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const eyes = fire.clone();
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const form = stormfledglingForm();
  const { joint } = hangForm(form, U, mat, fire);
  const root = new THREE.Group();
  const body = joint(root, S.body, 'body');
  const rump = joint(body, from(S.rump, S.body), 'rump');
  const neck = joint(body, from(S.neck, S.body), 'neck');
  const head = joint(neck, from(S.head, S.neck), 'head');
  head.children.forEach((o) => { if (o.material === fire) o.material = eyes; });
  const jaw = joint(head, from(S.jaw, S.head), 'jaw');
  const crest = joint(head, from(S.crest, S.head), 'crest');
  const pairOf = (id, on, of) => [1, -1].map((side) => Object.assign(joint(on, from(S[id === 'lid' ? 'eye' : id], of, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const lids = pairOf('lid', head, S.head);
  const ears = pairOf('ear', head, S.head);
  const wings = pairOf('wing', body, S.body).map((arm) => {
    const s = arm.side > 0 ? 'L' : 'R';
    const hand = joint(arm, from(S.hand, S.wing, arm.side), `hand${s}`);
    return { arm, hand, fan: joint(hand, [0, 0, 0], `fan${s}`), side: arm.side };
  });
  const tail = [joint(rump, from(S.tail[0], S.rump), 'tailA')];
  tail.push(joint(tail[0], from(S.tail[1], S.tail[0]), 'tailB'));
  tail.push(joint(tail[1], from(S.tail[2], S.tail[1]), 'puff'));
  const legs = [F, H].flatMap((L, k) => [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(k ? rump : body, from(L.hip, k ? S.rump : S.body, side), `${k ? 'thigh' : 'arm'}${s}`);
    const knee = joint(hip, [0, -L.upper, 0], `${k ? 'shank' : 'shin'}${s}`);
    const foot = joint(knee, [0, -L.lower, 0], `${k ? 'hock' : 'foot'}${s}`);
    if (k) return { hip, knee, foot, toes: joint(foot, L.toes, `paw${s}`), bend: 1, sole: (L.pad - L.toes[1]) * U, toe: L.toes[2] * U, heel: 0, side };
    return { hip, knee, foot, talons: joint(foot, L.talons, `talons${s}`), bend: -1, sole: L.sole * U, toe: 3.4 * U, heel: 1.4 * U, side };
  }));
  const at = (ids, node) => ends(ids.map((id) => form.geos[id].solid)).map((p) => [node, ...p, 0]);
  const model = {
    root, body, mat, tris: form.tris,
    parts: {
      body, rump, neck, head, jaw, crest, lids, ears, wings, tail, fire, eyes, legs: legs.map((l) => l.hip), talons: legs.slice(0, 2).map((l) => l.talons), paws: legs.slice(2).map((l) => l.toes),
      ends: [...legs.flatMap((l, i) => (i < 2 ? at([`talons${i ? 'R' : 'L'}`], l.talons) : [[l.foot, 0, -4 * U, 2 * U, 1.6 * U]])), ...at(['body'], body), ...at(['rump'], rump), ...at(['head'], head), ...wings.flatMap((w) => at([`hand${w.side > 0 ? 'L' : 'R'}`, `fan${w.side > 0 ? 'L' : 'R'}`], w.hand)), ...at(['puff'], tail[2])],
      strikers: legs.slice(0, 2).map((l) => ({ node: l.talons, kind: 'claw' })),
    },
  };
  giveFeet(model, {
    legs, heels: false, lift: 0.3, soft: 0.03, stride: 0.86, stay: [0.62, 0.38], busy: AT_IT, air: NEVER, round: 0.9, roll: 0.8,
    // Two and two at a run: the hind feet, and then the fore.
    beats: [[0.75, 0.25, 0, 0.5], [0.5, 0, 0, 0.5], [0.44, 0.5, 0, 0.05]], gallops: [1, 2],
  });
  model.walk.legs.forEach((L, i) => {
    const { rest: [x, z], sole, pad, toes } = i < 2 ? F : H;
    L.rest.set((i & 1 ? -x : x) * U, (sole ?? pad - toes[1]) * U, z * U);
    poseFoot(model, i);
  });
  for (const w of wings) wingAt(w, 0, 0.04, 0);
  for (const l of lids) l.rotation.x = LID.open;
  model.stand = model.walk.legs.map((L) => [L.hip, L.knee, L.foot, L.toes].map((j) => j?.rotation.x || 0));
  return model;
}

/**
 * A wing, `open` 0 folded along its side to 1 stretched out from it, held `flap` up from the level (in radians), and its hand
 * bent `bow` up from the arm. It opens as a bird's does: lifted off its side, and swung forward as it is, its feathers spreading.
 */
function wingAt(w, open, flap, bow) {
  const s = w.side;
  w.arm.quaternion.setFromAxisAngle(_z, s * (flap * lerp(0.35, 1, open) + 0.1 * open));
  w.arm.quaternion.multiply(_q.setFromAxisAngle(_y, -s * 1.5 * open));
  w.arm.quaternion.multiply(_q.setFromAxisAngle(_z, s * 1.42 * open));
  w.hand.rotation.set(0.5 * open, -s * bow, 0);
  w.fan.rotation.set(lerp(0.2, -0.66, open), 0, 0);
}

/* ------------------------------------------------------------ its blows ------------------------------------------------------------ */

/* What it does with its body in a blow, in the blow's own time: low (0 standing, 1 on its belly), fwd (metres), rear (up on its hind legs, in radians), twist
   and roll, neck and nod (the neck's and the head's own; nose down), jaw, open, flap and bow (its wings), crest (up), puff (its down on end), hot (the
   sparks), quiver, tail (up); and where its feet go, in metres from where they stand: L the left fore, R the right, out to its left, up and forward, `t` how
   far they tip, and `g` how hard they grip (less than 0, spread). */
const PECK = [
  [-0.55, {}],
  [-0.3, { low: 0.2, fwd: -0.08, neck: -0.5, nod: 0.42, jaw: 0.15, open: 0.2, flap: 0.3, crest: 0.8 }, 'out'],
  [-0.1, { low: 0.24, fwd: -0.12, rear: 0.08, neck: -0.68, nod: 0.56, jaw: 0.5, open: 0.34, flap: 0.6, crest: 1, tail: 0.4 }],
  [0, { low: 0.08, fwd: 0.06, rear: -0.24, neck: 0.72, nod: 0.16, jaw: 0.04, open: 0.5, flap: 0.1, crest: 0.2, tail: 0.6 }, 'in'],
  [0.11, { low: 0.06, fwd: 0.04, rear: -0.08, neck: 0.1, nod: 0.24, jaw: 0.4, open: 0.42, flap: 0.5, crest: 0.7, tail: 0.3 }, 'out'],
  [0.2, { low: 0.1, fwd: 0.06, rear: -0.26, neck: 0.76, nod: 0.2, jaw: 0, open: 0.4, flap: 0.1, twist: 0.1, tail: 0.5 }, 'in'],
  [0.3, { low: 0.1, fwd: 0.05, rear: -0.2, neck: 0.6, nod: 0.16, jaw: 0, open: 0.3, flap: 0.2, worry: 1 }],
  [0.6, { low: 0.04, neck: -0.1, nod: 0.06, jaw: 0.3, crest: 0.5 }, 'out'],
  [0.9, {}],
];
const RAKE = [
  [-0.55, {}],
  [-0.36, { low: 0.4, fwd: -0.1, neck: -0.2, nod: 0.2, open: 0.4, flap: 0.5, crest: 0.6, tail: 0.3 }, 'out'],
  [-0.12, { rear: 0.84, fwd: 0, neck: -0.12, nod: 0.62, jaw: 0.9, open: 1, flap: 0.95, bow: 0.2, crest: 1, tail: 0.2, Lx: 0.05, Ly: 0.86, Lz: 0.26, Lt: -0.7, Lg: -0.5, Rx: -0.05, Ry: 0.7, Rz: 0.34, Rt: -0.7, Rg: -0.5 }, 'out'],
  [0, { rear: 0.42, fwd: 0.08, neck: 0.2, nod: 0.24, jaw: 0.9, open: 1, flap: -0.2, bow: 0.3, crest: 0.6, Lx: 0.02, Ly: 0.3, Lz: 0.66, Lt: -0.1, Lg: -0.4, Rx: 0, Ry: 0.4, Rz: 0.6, Rt: -0.3, Rg: -0.5 }, 'in'],
  [0.12, { rear: -0.12, low: 0.16, fwd: 0.08, neck: 0.34, nod: 0.06, jaw: 0.6, open: 0.8, flap: -0.3, Lx: 0.02, Lz: 0.36, Rx: 0, Ry: 0.06, Rz: 0.5 }, 'out'],
  [0.34, { low: 0.16, fwd: 0.05, neck: 0.1, jaw: 0.3, open: 0.4, flap: 0.2, Lz: 0.12, Rz: 0.16 }],
  [0.62, { low: 0.06, open: 0.1 }, 'out'],
  [0.92, {}],
];
const GUST = [
  [-0.55, {}],
  [-0.38, { low: 0.4, fwd: 0.04, neck: 0.2, nod: -0.1, open: 0.7, flap: -0.3, tail: 0.2 }, 'out'],
  [-0.12, { rear: 0.5, fwd: -0.14, neck: -0.34, nod: 0.5, jaw: 0.3, open: 1, flap: 1.24, bow: -0.3, crest: 1, tail: 0.5, Ly: 0.2, Lz: 0.06, Lg: 0.2, Ry: 0.24, Rz: 0.04, Rg: 0.2 }, 'out'],
  [0, { rear: 0.12, low: 0.04, fwd: 0.02, neck: 0.26, nod: -0.06, jaw: 1, open: 1, flap: -0.62, bow: 0.66, crest: 0.4, tail: 0.6 }, 'in'],
  [0.1, { low: 0.16, rear: -0.1, fwd: 0.02, neck: 0.36, nod: -0.16, jaw: 0.9, open: 1, flap: -0.74, bow: 0.2, tail: 0.5 }, 'out'],
  [0.26, { low: 0.06, rear: 0.1, fwd: 0, neck: 0, jaw: 0.4, open: 0.94, flap: 0.7, bow: -0.3, crest: 0.5 }],
  [0.38, { low: 0.16, fwd: 0.03, neck: 0.12, open: 0.9, flap: -0.4, bow: 0.4 }, 'in'],
  [0.56, { open: 0.5, flap: 0.4 }],
  [0.9, {}],
];
const JOLT = [
  [-0.55, {}],
  [-0.36, { low: 0.34, fwd: -0.06, neck: -0.3, nod: 0.44, open: 0.24, flap: 0.5, crest: 0.7, puff: 0.7, hot: 0.7, quiver: 0.6, tail: 0.7 }, 'out'],
  [-0.1, { low: 0.46, fwd: -0.08, neck: -0.42, nod: 0.66, jaw: 0.2, open: 0.4, flap: 0.8, crest: 1.1, puff: 1, hot: 1.5, quiver: 1.4, tail: 1 }],
  [0, { low: 0, fwd: 0.04, neck: 0.3, nod: -0.2, jaw: 1.1, open: 0.8, flap: 0.7, crest: 1.3, puff: 0.4, hot: 2.2, tail: 0.6 }, 'in'],
  [0.14, { low: 0.04, fwd: 0.03, neck: 0.24, nod: -0.16, jaw: 1, open: 0.74, flap: 0.5, crest: 1, hot: 0.9, quiver: 0.6 }],
  [0.36, { low: 0.2, neck: 0.06, jaw: 0.4, open: 0.3, flap: 0.2, crest: 0.2, hot: -0.4 }],
  [0.62, { hot: -0.3 }],
  [0.95, {}],
];
const WAYS = [PECK, RAKE, GUST, JOLT];

/** Which blow this is and how far into it: { way, s, wind } or null. */
export function blowOf(m) {
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 4)], s: blowTime(m), wind: m.blow.wind };
  // On the landing tour it runs its own times (src/entities/stormfledglingAI.js), and does its three by name.
  const near = () => WAYS[strokeOf(m, 2)];
  const K = (m.chick ||= fresh());
  for (const [name, way] of [['peck', near], ['gust', () => GUST], ['spark', () => JOLT]]) {
    if (m.state === `${name}wind`) return (K.last = { way: way(), wind: DUR[`${name}wind`], for: DUR[name] }) && { ...K.last, s: min(-1e-4, m.t - DUR[`${name}wind`]) };
    if (m.state === name) return { ...(K.last ||= { way: way(), wind: DUR[`${name}wind`], for: DUR[name] }), s: m.t };
  }
  return m.state === 'recover' && K.last ? { ...K.last, s: K.last.for + m.t } : null;
}

/** Its lids: turned back into its head, and down over its eyes. */
const LID = { open: -1.2, shut: 0.96 };

/** What it does with itself when there is nobody about: so far of the time between one thought and the next. */
const HABITS = [['preens', 0.22, 0.74], ['flaps', 0.4, 0.42], ['begs', 0.54, 0.5], ['roosts', 0.76, 0.88], ['shakes', 0.88, 0.3]];
const pair = () => [0, 1].map(() => ({ x: 0, v: 0 }));
const fresh = () => ({ calm: 1, does: 0, P: {}, low: 0, open: 0, flap: 0.04, bow: 0, jaw: 0, crest: 0, puff: 0, hot: 0, jolt: 0, shut: 0, yaw: 0, nod: 0, tilt: 0, bob: 0, grip: [0, 0], tail: pair(), wag: pair(), last: null });

/* ------------------------------------------------------------ its pose this frame ------------------------------------------------------------ */

/** Its pose this frame. Returns how far its whole body is off the ground. */
export function poseFledgling(m, dt, { t, hk = 0, look = 0, dist = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.chick ||= fresh());
  const C = carriage(m, dt, { t, look, breaths: 2.8, every: 2.1, spring: 1.5 });
  const { pace, run, gallop, a } = C;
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
  const G = glance(m, t + 39, 9);
  let habit = 0;
  if (calm) {
    const way = HABITS.find(([, upTo]) => G.what < upTo) || null;
    if (way && way[0] !== B.habit && B.does < 0.05) B.habit = way[0];
    if (way && way[0] === B.habit) habit = ramp(0.02, 0.09, G.into) * (1 - ramp(way[2], way[2] + 0.07, G.into)) * ramp(0.7, 1, C.still);
  }
  B.does += (habit - B.does) * soon(dt, calm ? 6 : 20);
  const own = (name) => (B.habit === name && !hit ? B.does : 0);
  const [preens, flaps, begs, roosts, shakes] = ['preens', 'flaps', 'begs', 'roosts', 'shakes'].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 6);
  B.jolt = max(hk, B.jolt - dt * 2.4);
  const angry = 1 - B.calm;

  const jit = monsterJitter(m, 'static', 30);
  const quiver = v('quiver') * (jit() - 0.5) * 0.06;
  // A shake starts at its head and runs out at its tail.
  const shiver = (lag) => shakes * sin(t * 38 - lag) * ramp(0, 1, shakes * 1.5);
  const worry = v('worry') * sin(t * 24);
  const quick = soon(dt, hit ? 46 : 13);
  // Trying its wings, it beats them faster and faster, and its forefeet all but leave the ground.
  const tries = min(1, flaps * (1 + 0.3 * sin(t * 1.3)));
  const beat = t * 19;

  /* Its body: up about its hips when it rears, and otherwise borne on all four. */
  const b = p.body;
  const rear = v('rear') + tries * (0.2 + 0.05 * sin(beat + 1)) - begs * 0.04;
  const hop = pace * gallop * 0.09 * max(0, cos(2 * a - 1.2));
  const wants = hit ? v('low') : angry * 0.1 * (1 - run) + roosts + begs * 0.42 + preens * 0.14 + shakes * 0.1;
  // (Startled, it is up in a moment.)
  B.low += (max(wants, hk * 0.22) - B.low) * soon(dt, hit ? 46 : calm ? 7 : 22);
  const pitch = C.pitch * 1.1 - rear + hk * -0.1 + begs * -0.12 + preens * 0.05;
  const back = S.body[2] - H.hip[2];
  const up = (back * sin(rear) - B.low * 6.5) * U + C.rise + hop + C.breath * 0.005 - tries * 0.02 * sin(beat);
  b.position.y += (S.body[1] * U + up - b.position.y) * soon(dt, hit ? 46 : 32);
  b.position.x += (quiver * 0.6 + shiver(1) * 0.012 - b.position.x) * soon(dt, 40);
  b.position.z += (S.body[2] * U + v('fwd') - back * (1 - cos(rear)) * U - hk * 0.1 - b.position.z) * soon(dt, hit ? 42 : 13);
  const twist = v('twist') + C.yaw0 * 1.2 + preens * 0.16;
  // It waddles.
  const waddle = C.roll * (1.7 - run);
  const roll = waddle + v('roll') + shiver(1) * 0.13 + quiver;
  ease(b, pitch, twist, roll, soon(dt, hit ? 42 : 22));
  const puffed = max(v('puff'), roosts * 0.9, shakes * 0.6, B.jolt * 0.5, angry * 0.12);
  B.puff += (puffed - B.puff) * soon(dt, hit ? 24 : 6);
  const sigh = 1 + C.breath * (0.012 + 0.014 * C.tired + 0.012 * roosts) + 0.08 * B.puff;
  b.scale.set(sigh, 1 + (sigh - 1) * 0.6, 1);
  ease(p.rump, -0.3 * C.spine * 1.2 + rear * 0.16 + v('low') * 0.05 - roosts * 0.12, -twist * 0.9, -waddle * 1.3 + shiver(2.2) * 0.14 + quiver, soon(dt, 24));

  /* Its wings: folded, out for balance as it hops, and beaten. */
  const hops = pace * gallop;
  const stroke = sin(2 * a - 0.4);
  const flail = B.jolt * (0.5 + 0.5 * sin(t * 40));
  const open = hit ? v('open') : max(0.44 * hops, 0.1 * angry, tries, preens * 0.34, begs * 0.34, 0.55 * flail, 0.14 * roosts, 0.3 * shakes);
  const flap = hit ? v('flap') : 0.04 + hops * (0.3 + 0.62 * stroke) + tries * (0.24 + 0.74 * sin(beat)) + preens * 0.62 + begs * (0.5 + 0.16 * sin(t * 33)) + flail * 0.7 + roosts * -0.06 + angry * 0.1 + shiver(1.4) * 0.3 - 0.02 * C.breath;
  const bow = hit ? v('bow') : hops * -0.4 * cos(2 * a - 0.4) + tries * -0.5 * cos(beat);
  B.open += (open - B.open) * soon(dt, hit ? 38 : 14);
  B.flap += (flap - B.flap) * soon(dt, hit ? 40 : 30);
  B.bow += (bow - B.bow) * soon(dt, 30);
  p.wings.forEach((w, i) => {
    // It lifts only the one it is preening.
    const mine = preens > 0.01 && w.side < 0 ? 1 - preens : 1;
    wingAt(w, B.open * mine, B.flap * mine + quiver * 2 * w.side, B.bow + shiver(1.6 + i) * 0.2);
  });

  /* Its neck and its head. A bird's eyes do not turn in its head: it holds its head still in the air while the rest goes on
     under it, throws it forward, and holds it again; and it looks at a thing with its head on one side. */
  const u = (a / PI + 0.1) % 1;
  const jut = pace * (1 - run) * (u < 0.3 ? lerp(-1, 1, ramp(0, 0.3, u)) : lerp(1, -1, (u - 0.3) / 0.7));
  B.bob += (jut - B.bob) * soon(dt, 30);
  B.yaw += (C.yaw * (calm ? 1.5 : 1) * (1 - B.does) - B.yaw) * soon(dt, 16);
  B.tilt += (C.tilt * (calm ? 4.2 : 1) * (1 - B.does) - B.tilt) * soon(dt, 16);
  const nib = sin(t * 15) * ramp(-0.3, 0.3, sin(t * 2.1));
  const plead = sin(t * 9);
  const neckX = v('neck') + (hit ? 0 : -0.06 + 0.24 * run - 0.1 * angry * (1 - run)) + B.bob * 0.13 - pitch * 0.8 - hk * 0.3 + preens * 0.24 - begs * 0.24 + roosts * 0.5 - tries * 0.1;
  const level = v('nod') + (hit ? 0 : 0.06 - 0.24 * run + 0.1 * angry * (1 - run)) - B.bob * 0.13 - C.high * 0.24 * (1 - B.does) - pitch * 0.2 + hk * 0.2;
  ease(p.neck, neckX, B.yaw * 0.45 - twist * 0.6 + preens * 1.05 + worry * 0.1 + begs * 0.12 * plead, B.tilt * 0.3 - roll * 0.5 + shiver(0.5) * 0.2, quick);
  ease(p.head, level + preens * (0.42 + 0.07 * nib) - begs * (0.5 + 0.06 * plead) - roosts * 0.3 + tries * 0.1, B.yaw * 0.75 - twist * 0.4 + preens * (1.0 + 0.04 * nib) + worry * 0.24, B.tilt - roll * 0.5 + worry * 0.2 + shiver(0) * 0.5 - preens * 0.3, soon(dt, hit ? 48 : 16));
  const chirp = calm ? 0 : 0.3 * ramp(0.5, 0.9, sin(t * 2.6 + ownPhase(m) * 3)) * (0.7 + 0.3 * sin(t * 30));
  const gape = hit ? v('jaw') : max(chirp, begs * (0.8 + 0.2 * plead), preens * 0.12 * (1 + nib), hk * 0.8, C.tired * (0.2 + 0.08 * C.breath), 0.02);
  B.jaw += (gape - B.jaw) * soon(dt, hit ? 70 : 20);
  p.jaw.rotation.set(0.56 * B.jaw, 0, 0);
  // Its lids: a blink now and then, screwed up as it is struck, and shut as it settles.
  const wink = (t * 0.29 + ownPhase(m)) % 1 < 0.035 ? 1 : 0;
  const shut = max(wink, hk > 0.3 ? 1 : 0, ramp(0.7, 1, roosts), preens * 0.4, hit && hit.s > -0.03 && hit.s < 0.05 && hit.way === PECK ? 1 : 0);
  B.shut += (shut - B.shut) * soon(dt, 34);
  for (const l of p.lids) l.rotation.x = lerp(LID.open + angry * 0.24, LID.shut, B.shut);
  const raised = hit ? v('crest') : max(angry * 0.55, 0.12 + 0.2 * C.high * C.still, begs * 0.3, tries * 0.8) - roosts * 0.7 - hk * 0.5 - run * 0.2;
  B.crest += (raised - B.crest) * soon(dt, hit ? 34 : 9);
  p.crest.rotation.set(0.62 * B.crest - 0.2 + shiver(0) * 0.2, 0, 0);
  p.ears.forEach((e, i) => {
    const laid = max(hk, B.jolt, hit ? 0.4 : 0, run * 0.7, begs * 0.7, roosts * 0.6);
    ease(e, -0.75 * laid + C.ears[i] * 0.4 + 0.12 * B.crest, e.side * 0.2 * C.ears[i], -e.side * (0.3 * laid + 0.1 * C.ears[i]) + shiver(0.2) * 0.5, soon(dt, 20));
  });

  /* Its tail: a lion cub's. */
  const lift = spring(B.tail[0], 0.1 + 0.34 * run + angry * 0.24 + v('tail') * 0.7 - roosts * 0.36 + tries * 0.4 - C.rise * 4, 60, 8, dt);
  const flick = ramp(0.6, 0.95, sin(t * 0.8 + ownPhase(m) * 2)) * sin(t * 7);
  const wag = spring(B.wag[0], sin(t * 1.4 + ownPhase(m)) * 0.24 * (1 - run) - (m.yawRate || 0) * 0.12 - twist * 0.8 + roosts * 1.1 + begs * 0.3 * sin(t * 8), 44, 7, dt);
  p.tail.forEach((s, i) => ease(s, lift * [0.5, 0.7, 0.4][i] + [0, 0.12, 0][i] - (i ? 0 : pitch * 0.5) + 0.12 * run * sin(2 * a - i), wag * (0.5 + 0.2 * i) + flick * [0, 0.16, 0.4][i] * angry + shiver(3 + i) * 0.3, 0, soon(dt, 22)));

  /* Its feet: planted, but for those the pose has picked up. */
  W.busy = roosts > 0.05 ? ALWAYS : AT_IT;
  W.legs.forEach((L, i) => {
    if (i < 2) {
      const n = i ? 'R' : 'L';
      const pat = tries * max(0, sin(beat * 0.5 + i * PI)) * 0.05;
      const high = v(`${n}y`);
      poseFoot(m.model, i, v(`${n}x`), high + pat, v(`${n}z`) - roosts * 0.05, v(`${n}t`));
      L.held = ramp(0.01, 0.08, high);
      // (Its toes close only once they are clear of the ground.)
      const swing = L.u < 1 && !hit ? ramp(0.02, 0.14, L.foot.getWorldPosition(_v).y - m.obj.position.y - L.sole * m.obj.scale.y) : 0;
      B.grip[i] += (swing * 0.9 + v(`${n}g`) * L.held - B.grip[i]) * soon(dt, 34);
      // They stay flat on the ground as its heel comes up off it, until the foot is well away.
      const flat = max(0, L.roll || 0) * (L.u < 1 ? 1 - ramp(0.35, 0.7, L.u) : 1);
      p.talons[i].rotation.set(max(-0.5, B.grip[i]) * 0.95 - flat, 0, 0);
    } else {
      L.lean = -0.5 * B.low;
      poseFoot(m.model, i, 0, 0, roosts * 0.34, 0);
    }
  });

  /* The storm in it. */
  const buzz = monsterDice(m, 'buzz', floor(t * 14))();
  const hot = hit ? v('hot') + 0.3 * ramp(-0.5, -0.1, hit.s) * (1 - ramp(0.05, 0.4, hit.s)) : 0;
  B.hot += (hot - B.hot) * soon(dt, 30);
  p.fire.color.setScalar(max(0.12, 0.7 + 0.3 * buzz * buzz + 0.16 * angry + B.hot * 0.6 - roosts * 0.2));
  p.eyes.color.setScalar(lerp(0.94, 1.12, angry) + max(0, B.hot) * 0.1);
  m.model.mat.color.setScalar(1);
  storms(m, { hit, dist, shakes, tries, angry });
  return 0;
}

/** The tips of the pins along its back and on its crown, in units of the joint each stands on: what the static jumps between. */
const TIPS = [['crest', 0, 5.2, -3.4], ['crest', 2.3, 4, -4], ['crest', -2.3, 4, -4], ['body', 3.6, 9, -3], ['body', -3.6, 9, -3], ['body', 4, 9.4, -7.6], ['body', -4, 9.4, -7.6], ['body', 3.6, 8.4, -10], ['body', -3.6, 8.4, -10]];
const tipOf = (m, i, out) => {
  const [on, x, y, z] = TIPS[i % TIPS.length];
  return m.model.parts[on].localToWorld(out.set(x * U, y * U, z * U));
};
const FLUFF = [SKY.cloudHi, SKY.whiteLo, SKY.white];
const LIGHT = 0xb8e4ff;

/** What comes off it: static between its pins, down on the wind, and what each blow throws up as it lands. */
function storms(m, { hit, dist, shakes, tries, angry }) {
  const B = m.chick;
  const g = m.game;
  if (!g?.vfx?.bolt || dist > 45) return;
  const landed = !!hit && hit.s >= 0 && hit.s < 0.2;
  try {
    const charge = hit && hit.way === JOLT ? ramp(-0.5, -0.1, hit.s) * (1 - ramp(0, 0.3, hit.s)) : 0;
    for (const { R } of monsterEvents(m, 'static', charge > 0.1 ? 16 : angry > 0.5 ? 2.4 : 0.7)) {
      const i = floor(R() * TIPS.length);
      const a = tipOf(m, i, _v);
      const b = tipOf(m, i + 1 + floor(R() * 3), _w);
      g.vfx.bolt({ x: a.x, y: a.y, z: a.z }, { x: b.x, y: b.y, z: b.z }, { color: LIGHT, width: 0.035 + 0.03 * charge, jag: 0.5, seg: 5, branches: 0, life: 0.12 });
    }
    for (const { R } of monsterEvents(m, 'fluff', 14, shakes > 0.6 || tries > 0.7)) g.fx.emit(m.x + (R() - 0.5) * 1.4, m.y + 0.8 + R() * 0.8, m.z + (R() - 0.5) * 1.4, (R() - 0.5) * 2, 0.6 + R(), (R() - 0.5) * 2, FLUFF[floor(R() * 3)], 0.05 + 0.05 * R(), 1.2, 1.2);
    if (landed && !B.landed) lands(m, hit.way, dist);
  } catch { /* node tests stub fx */ }
  B.landed = landed;
}
function lands(m, way, dist) {
  const g = m.game;
  const [fx, fz] = [sin(m.yaw || 0), cos(m.yaw || 0)];
  const k = m.baseScale || STORMFLEDGLING_SCALE;
  if (way === PECK) return void scatter(g, m.x + fx * 1.5 * k, m.y + 0.5 * k, m.z + fz * 1.5 * k, [SKY.boltHi, SKY.goldHi, 0xffffff], 5, 2.4, 0.05, 0.3, 6, 1);
  if (way === RAKE) {
    shock(g, m.x + fx * 1.1 * k, m.y, m.z + fz * 1.1 * k, SKY.whiteLo, 0.9);
    return void scatter(g, m.x + fx * 1.2 * k, m.y + 0.2, m.z + fz * 1.2 * k, [0xc0bcae, 0xd8d4c6, SKY.boltHi], 7, 2.8, 0.07, 0.5, 7, 1.6);
  }
  // (On the landing tour its own brain blows and throws these.)
  if (!worldBlow(m)) return;
  if (way === GUST) {
    for (let i = 0; i < 3; i++) g.vfx.ring(m.x + fx * (1.3 + i * 0.9), m.y + 0.9, m.z + fz * (1.3 + i * 0.9), { color: 0xdce8f4, r0: 0.4, r1: 1.2 + i * 0.3, life: 0.4, thick: 0.12, gain: 0.5, delay: i * 0.05, axis: { x: fx, y: 0, z: fz } });
    g.vfx.plume(m.x + fx * 1.4, m.y + 0.2, m.z + fz * 1.4, { color: [0xdfe6ec, 0xc8ccc8], count: 7, spread: 0.8, out: 1.8, up: 0.5, size: 0.5, life: 0.7, grow: 2, alpha: 0.34 });
    scatter(g, m.x + fx * 1.6, m.y + 0.8, m.z + fz * 1.6, FLUFF, 8, 4, 0.07, 0.6, 3, 1);
    return;
  }
  const a = tipOf(m, 0, _v);
  const R = monsterDice(m, 'jolt', m.blow?.n || 0);
  for (let i = 0; i < 3; i++) {
    const w = (m.yaw || 0) + (i - 1) * 0.42 + (R() - 0.5) * 0.2;
    const far = (1.7 + R() * 0.5) * k;
    g.vfx.bolt({ x: a.x, y: a.y, z: a.z }, { x: m.x + sin(w) * far, y: m.y + 0.1 + R() * 0.8, z: m.z + cos(w) * far }, { color: LIGHT, width: 0.12, jag: 0.5, seg: 7, branches: 1, life: 0.2 });
  }
  g.vfx.glow(a.x, a.y, a.z, LIGHT, 1.2, 0.2);
  g.vfx.sparks(m.x + fx * 1.7 * k, m.y + 0.5, m.z + fz * 1.7 * k, [SKY.boltHi, SKY.bolt, 0xffffff], 9, 3.4, 0.06, 0.35);
  if (dist < 8) g.shake?.(0.05);
}

/* ------------------------------------------------------------ struck down ------------------------------------------------------------ */

/** Its forelegs go from under it and it rolls onto its side, wings out; it kicks, and is still; the sparks on it go out. */
export function fallFledgling(m, dt, u, side) {
  const { root, parts: p, walk: W, mat } = m.model;
  const B = (m.chick ||= fresh());
  const D = falling(u, 0.52);
  const k = soon(dt, 17);
  const over = min(1.04, D.over);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  b.scale.set(1, 1, 1);
  ease(b, 0.24 * D.buckle * (1 - over), side * 0.1 * over, side * 1.46 * over, soon(dt, 26));
  ease(p.rump, 0.08 * D.limp, side * -0.1 * D.limp, side * 0.1 * over, k);
  const squawk = 1 - ramp(0.1, 0.5, u);
  ease(p.neck, lerp(-0.5, 0.2, D.limp), side * -0.34 * D.limp, 0, k);
  ease(p.head, lerp(-0.4, 0.3, D.limp) + 0.06 * sin(u * 26) * D.kick, side * -0.16 * D.limp, side * 0.1 * D.limp, k);
  p.jaw.rotation.x += (0.56 * max(squawk, 0.34) - p.jaw.rotation.x) * k;
  p.crest.rotation.x += (lerp(0.5, -0.5, D.limp) - p.crest.rotation.x) * k;
  for (const e of p.ears) ease(e, -0.6 * D.limp, 0, -e.side * 0.3 * D.limp, k);
  B.shut += (ramp(0.5, 0.8, u) - B.shut) * soon(dt, 20);
  for (const l of p.lids) l.rotation.x = lerp(LID.open, LID.shut, B.shut);
  // Its wings fly open, beat at nothing, and come down as they will: the upper one across it, the lower along the ground.
  const beats = D.kick * sin(u * 34);
  p.wings.forEach((w) => {
    const top = w.side === side;
    const open = lerp(B.open, top ? 0.8 : 0, ramp(0, 0.3, u)) + (top ? 0 : 0.5 * D.kick * (1 - over));
    wingAt(w, open, lerp(B.flap, lerp(0.7, top ? -1.34 : 0, D.limp), ramp(0, 0.2, u)) + beats * 0.4 * open, beats * 0.2 + (top ? -0.4 * D.limp : 0));
  });
  p.tail.forEach((s, i) => ease(s, lerp(0.3, [0.1, -0.05, -0.1][i], D.limp), side * [0.1, 0.16, 0.16][i] * D.limp, 0, k));
  W.legs.forEach((L, i) => {
    const kick = sin(u * 24 + i * 1.9) * D.kick * 0.5;
    const fore = i < 2;
    const down = D.buckle * (1 - over);
    const [hip, knee, foot, toes] = m.model.stand[i].map((r) => r * (1 - over));
    const low = (i & 1 ? -1 : 1) === side ? 0 : 1;
    ease(L.hip, (fore ? -0.3 + 0.34 * low : -0.5 - 0.3 * low) * D.limp + kick - (fore ? 0.8 : 0.3) * down + hip, 0, side * 0.24 * low * D.limp, k);
    ease(L.knee, (fore ? -0.7 - 0.2 * low : 0.9 + 0.2 * low) * D.limp + kick * 0.4 + (fore ? -0.5 : 0.7) * down + knee, 0, 0, k);
    ease(L.foot, (fore ? 0.7 : -0.5) * D.limp + (fore ? 0.6 : -0.3) * down + foot, 0, 0, k);
    if (L.toes) ease(L.toes, 0.5 * D.limp + toes, 0, 0, k);
    else p.talons[i].rotation.x += (0.8 * D.limp - p.talons[i].rotation.x) * k;
  });
  // It lies on whatever of it is lowest.
  b.position.x += (0 - b.position.x) * k;
  b.position.z += ((S.body[2] + 2 * D.buckle) * U - b.position.z) * k;
  b.position.y = 0;
  const lying = under(root, p.ends);
  b.position.y = max(lying, lerp(S.body[1] * U, lying, max(0.4 * D.buckle, over)) + 0.12 * sin(PI * ramp(0, 0.3, u)));
  // The sparks gutter, and go.
  const left = 1 - ramp(0.35, 1, u);
  p.fire.color.setScalar(max(0.1, left * (monsterDice(m, 'gutter', floor(u * 22))() > 0.35 ? 1.2 : 0.4)));
  p.eyes.color.setScalar(max(0.1, 1 - ramp(0.4, 0.8, u)));
  mat.color.setScalar(1);
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/aerieAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, lookSm, dist }) {
  const rootY = poseFledgling(m, dt, { t, hk, look: lookSm, dist });
  if (/wind$/.test(m.state || '')) {
    const pulse = 0.05 + sin(t * 30) * 0.025;
    m.model.mat.emissive.setRGB(pulse * 0.4, pulse * 0.7, pulse * 1.1);
  }
  return { rootY };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  const k = dissolve(0.95, 0.5, FX.death, 4);
  fallFledgling(m, dt, u, side);
  if (u > 0.4 && !m.chick.fell) {
    m.chick.fell = true;
    try {
      m.game?.fx?.dust?.(m.x, m.y, m.z, 6, 1.2, 0xc0bcae);
      const R = monsterDice(m, 'down', 0);
      for (let i = 0; i < 16; i++) m.game.fx.emit(m.x + (R() - 0.5) * 1.6, m.y + 0.5 + R() * 0.6, m.z + (R() - 0.5) * 1.6, (R() - 0.5) * 2.4, 1 + R() * 1.4, (R() - 0.5) * 2.4, FLUFF[floor(R() * 3)], 0.06 + 0.06 * R(), 1.6, 1.4);
    } catch { /* node tests stub fx */ }
  }
  o.scale.setScalar(bs * (1 - k * k));
}
