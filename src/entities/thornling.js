import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { VEL } from '../data/velthra.js';
import { THORNLING, THORNLING_ROSES, thornlingForm } from './thornlingForm.js';
import { hangForm } from './formRig.js';
import { giveFeet } from './footfall.js';
import { crabLegs, ends, fold, plant, stoodAt } from './crabLegs.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, monsterJitter, ownPhase } from './monsterDice.js';
import { scatter } from './impactFx.js';
import { DUR, FX } from './thornlingAI.js';

/**
 * The Thornling: how its pieces (src/entities/thornlingForm.js) hang together, and how it goes. It runs on six canes, three and
 * three, rocking as a mantis does, with its face held still on whoever it is after. It snaps: the head is drawn back with the
 * jaws wide, and shoots out. It reaps: it rears with both scythes folded, opens them, and brings them down together. Or it
 * bursts: the rose on its back clenches to a bud, the seed under it goes white, and it tips itself up and lets fly out of the
 * open flower. Struck, the rose snaps shut. Left alone it folds up under its own thorns and is a rose bush until something
 * comes by; or it draws a scythe through its jaws, rocks as a leaf does in the wind, or shakes itself. Struck down, its legs
 * slide out from under it, the seed gutters out, it withers, and the rose drops its petals.
 *
 * Which of three roses it wears goes by its name on World 1, so every hunter sees the same one on the same Thornling.
 */
const U = 0.05;
/** How much bigger than its model it is drawn. */
export const THORNLING_SCALE = 1.3;
const { sin, cos, max, min, PI, abs, floor, exp } = Math;
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const NEVER = { test: () => false };
const AT_IT = /wind|bite|spit|attack|recover/;
const S = THORNLING;

/* ------------------------------------------------------------ how it hangs together ------------------------------------------------------------ */

const from = (a, b, side = 1) => a.map((v, i) => (v - b[i]) * (i ? 1 : side));

const weigh = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh) n += o.geometry.index.count / 3; }); return n; };

export function buildThornling(kind = THORNLING_ROSES[0]) {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const eyes = fire.clone();
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const form = thornlingForm();
  const { joint } = hangForm(form, U, mat, fire);
  const root = new THREE.Group();
  const body = joint(root, S.body, 'body');
  const chest = joint(body, from(S.chest, S.body), 'chest');
  const head = joint(chest, from(S.head, S.chest), 'head');
  head.children.forEach((o) => { if (o.material === fire) o.material = eyes; });
  const pairOf = (id) => [1, -1].map((side) => Object.assign(joint(head, from(S[id], S.head, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const jaws = pairOf('jaw');
  const feelers = pairOf('feeler');
  const rose = joint(body, from(S.rose, S.body), `heart-${kind}`);
  const petals = S.petals.flatMap(([n, off, size], ring) => Array.from({ length: n }, (_, i) => {
    const way = joint(rose, [0, 0.6 + ring * 0.3, 0]);
    way.rotation.y = ((i + ring * 0.5) / n) * PI * 2;
    const petal = joint(way, [0, 0, off], `petal-${kind}`);
    petal.scale.setScalar(size);
    return Object.assign(petal, { ring, off: off * U, own: ((i * 7 + ring * 3) % 5) / 5 });
  }));
  const tail = joint(body, from(S.tail, S.body), 'tail');
  const curl = joint(tail, from(S.curl, S.tail), 'curl');
  const legs = crabLegs(joint, { body, chest }, S, null);
  const lies = ends([form.geos.body.solid]);
  const model = {
    root, body, mat, tris: weigh(root),
    parts: {
      body, chest, head, jaws, feelers, rose, petals, tail, curl, fire, eyes, roseKind: kind, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), toes: legs.map((l) => l.toe),
      ends: [...lies.map((at) => [body, ...at, 0]), ...ends([form.geos.head.solid]).map((at) => [head, ...at, 0]), ...jaws.map((j) => [j, 0, -2.3 * U, 7.2 * U, 0.2 * U])],
      // How far under its joint the cage reaches.
      sits: min(...lies.map((at) => at[1])),
      strikers: jaws.map((node) => ({ node, kind: 'claw' })),
    },
  };
  giveFeet(model, {
    legs: legs.map((l) => ({ hip: l.hip, knee: l.knee, foot: l.foot, swivel: l.coxa, bend: 1, wide: 0.3, sole: S.sole * U, toe: 0.02, heel: 0.02 })),
    lift: 0.46, soft: 0.02, stride: 0.8, stay: [0.64, 0.54], heels: false, roll: 0, busy: AT_IT, air: NEVER, round: 0.8,
  });
  // Drawing its legs in or putting them out, whatever of it would be in the floor holds it off it.
  const tips = legs.map((l) => [l.toe, 0, 0, 0, S.sole * U]);
  const { settle } = model;
  model.settle = (m, dt) => {
    settle(m, dt);
    if (!m.dead && model.walk.legs[5].held > 0.001) body.position.y += under(root, [...model.parts.ends, ...tips]);
  };
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, S.sole * U, legs[i].rest[1] * U);
    plant(model, i);
  });
  openRose(model, 0.8);
  return model;
}

/** Another of the three roses. */
export function wearRose(model, kind) {
  const p = model.parts;
  if (p.roseKind === kind) return;
  const { geos } = thornlingForm();
  p.rose.children[0].geometry = geos[`heart-${kind}`].solid;
  for (const l of p.petals) l.children[0].geometry = geos[`petal-${kind}`].solid;
  p.roseKind = kind;
}
/** Which it wears: by the number at the end of its name on World 1; with no name, by where it was posted. */
export function roseOf(m) {
  if (m.serverId == null) return THORNLING_ROSES[abs(floor(m.home?.x || 0) + floor(m.home?.z || 0) * 2) % 3];
  const n = /(\d+)$/.exec(String(m.serverId));
  return THORNLING_ROSES[n ? Number(n[1]) % 3 : floor(monsterDice(m, 'rose', 0)() * 3)];
}
/** The rose, 0 a bud, 1 open, more than that flung back; each petal a little its own way (`stir`). */
function openRose(model, open, stir = null) {
  for (const l of model.parts.petals) {
    const mine = open + (stir ? stir(l) : 0);
    l.position.set(0, 0, l.off);
    l.rotation.set(l.ring ? lerp(-0.12, 0.46, mine) : lerp(0.02, 0.98, mine), 0, 0);
  }
}

/** Its legs drawn up under it: which way each pair points, and how the thigh and the shin are folded. */
const DRAWN = [[0.7, 1.5, 2.3], [-2.2, 2.95, 0]];

/* ------------------------------------------------------------ its blows ------------------------------------------------------------ */

/* What it does with its body in a blow, in the blow's own time: low, fwd (metres), pitch (nose down), neck and nod (the stalk's and the head's own),
   jaw (open), up (0 to 1, the scythes off the ground, with th and sh and out how thigh, shin and hip are then), sx and sz (where they strike: that much
   of the way in to the middle, and metres ahead of where they stand), bud (the rose shut; less than 0, flung open), hot (the seed), feel (feelers laid
   back), quiver, worry. */
const SNAP = [
  [-0.55, {}],
  [-0.3, { low: 0.3, fwd: -0.16, pitch: -0.06, neck: -0.36, nod: 0.16, jaw: 0.95, bud: 0.4, feel: 0.6 }, 'out'],
  [-0.1, { low: 0.4, fwd: -0.24, pitch: -0.08, neck: -0.48, nod: 0.2, jaw: 1.15, bud: 0.5, feel: 0.8, quiver: 1 }],
  [0, { low: 0.3, fwd: 0.4, pitch: 0.08, neck: 0.46, nod: -0.46, jaw: -0.12, bud: 0.2, feel: 1 }, 'in'],
  [0.12, { low: 0.3, fwd: 0.38, pitch: 0.04, neck: 0.4, nod: -0.36, jaw: -0.16, feel: 0.9, worry: 1 }],
  [0.4, { low: 0.24, fwd: 0.16, neck: 0.2, nod: -0.1, jaw: -0.1, feel: 0.4, worry: 0.7 }],
  [0.68, { low: 0.04, jaw: 0.3 }, 'out'],
  [0.95, {}],
];
const REAP = [
  [-0.55, {}],
  [-0.32, { low: -0.5, fwd: -0.1, pitch: -0.56, neck: -0.2, nod: 0.6, jaw: 0.3, up: 1, th: -2.05, sh: 2.6, out: 0.24, feel: 0.2 }, 'out'],
  [-0.1, { low: -0.62, fwd: -0.12, pitch: -0.68, neck: -0.24, nod: 0.7, jaw: 0.9, up: 1, th: -2.7, sh: 1.35, out: 0.8, bud: -0.3, feel: 0.4, quiver: 1 }],
  [0, { low: 0.36, fwd: 0.2, pitch: 0.12, neck: 0.22, nod: -0.22, jaw: 0.9, th: -1.5, sh: 0.9, out: 0.2, sx: 0.5, sz: 0.44, feel: 0.9 }, 'in'],
  [0.14, { low: 0.42, fwd: 0.2, pitch: 0.14, neck: 0.2, nod: -0.2, jaw: 0, sx: 0.6, sz: 0.24, feel: 0.8 }, 'out'],
  [0.42, { low: 0.24, fwd: 0.1, pitch: 0.04, neck: 0.04, sx: 0.3, sz: 0.06, feel: 0.3 }],
  [0.7, { low: 0.02 }, 'out'],
  [0.95, {}],
];
const BURST = [
  [-0.55, {}],
  [-0.32, { low: 0.34, fwd: -0.06, pitch: -0.04, neck: 0.06, nod: 0.12, bud: 0.9, hot: 0.7, feel: 0.5 }, 'out'],
  [-0.1, { low: 0.5, fwd: -0.1, pitch: -0.1, neck: 0.02, nod: 0.16, bud: 1.1, hot: 1.5, feel: 0.9, quiver: 1.6 }],
  [0, { low: -0.16, fwd: 0.12, pitch: 0.62, neck: -0.54, nod: -0.26, jaw: 0.7, bud: -0.9, hot: 1.9, feel: 0.7, whip: 1 }, 'in'],
  [0.16, { low: -0.1, fwd: 0.06, pitch: 0.54, neck: -0.48, nod: -0.22, jaw: 0.6, bud: -0.7, hot: 0.8, feel: 0.6, whip: 0.7 }, 'out'],
  [0.46, { low: 0.08, pitch: 0.14, neck: -0.14, jaw: 0.2, bud: -0.2, hot: -0.3 }],
  [0.72, {}, 'out'],
  [0.95, {}],
];
const WAYS = [SNAP, REAP, BURST];

/** Which blow this is and how far into it: { way, s, wind } or null. */
export function blowOf(m) {
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 3)], s: blowTime(m), wind: m.blow.wind };
  // On the landing tour it runs its own times (src/entities/thornlingAI.js), and spits its thorns at one who stands off.
  const { bitewind, bite, spitwind, spit } = DUR;
  if (m.state === 'bitewind') m.spits = false;
  if (m.state === 'spitwind') m.spits = true;
  const near = () => WAYS[strokeOf(m, 2)];
  const [way, s] = m.state === 'bitewind' ? [near(), m.t - bitewind] : m.state === 'bite' ? [near(), m.t] : m.state === 'spitwind' ? [BURST, m.t - spitwind] : m.state === 'spit' ? [BURST, m.t] : m.state === 'recover' ? (m.spits ? [BURST, spit + m.t] : [near(), bite + m.t]) : [null, 0];
  return way && { way, s, wind: way === BURST ? spitwind : bitewind };
}

/** What it does with itself when there is nobody about: so far of the time between one thought and the next. */
const HABITS = [['hides', 0.28, 0.84], ['preens', 0.52, 0.62], ['sways', 0.72, 0.8], ['shakes', 0.86, 0.3]];
const fresh = () => ({ calm: 1, does: 0, P: {}, tuck: 0, look: 0, tip: 0, jolt: 0, jaw: 0, bud: 0.2, hot: 0, whip: [0, 1, 2, 3].map(() => ({ x: 0, v: 0 })), nods: [0, 1].map(() => ({ x: 0, v: 0 })), tail: [0, 1].map(() => ({ x: 0, v: 0 })) });

/* ------------------------------------------------------------ its pose this frame ------------------------------------------------------------ */

export function poseThornling(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.briar ||= fresh());
  if (m.roseFor !== (m.serverId ?? null)) {
    m.roseFor = m.serverId ?? null;
    wearRose(m.model, roseOf(m));
  }
  const C = carriage(m, dt, { t, look, breaths: 1.4, every: 3.1 });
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
  const G = glance(m, t + 30, 10);
  let habit = 0;
  if (calm) {
    const way = HABITS.find(([, upTo]) => G.what < upTo) || null;
    if (way && way[0] !== B.habit && B.does < 0.05) B.habit = way[0];
    if (way && way[0] === B.habit) habit = ramp(0.02, 0.1, G.into) * (1 - ramp(way[2], way[2] + 0.08, G.into)) * ramp(0.7, 1, C.still);
  }
  B.does += (habit - B.does) * soon(dt, calm ? 6 : 12);
  const own = (name) => (B.habit === name && !hit ? B.does : 0);
  const [hides, preens, sways, shakes] = ['hides', 'preens', 'sways', 'shakes'].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 6);
  B.jolt = max(hk, B.jolt - dt * 2.2);
  const tucked = ramp(0.25, 0.95, hides);

  const jit = monsterJitter(m, 'briar', 30);
  const quiver = v('quiver') * (jit() - 0.5) * 0.05 + shakes * 0.05 * sin(t * 34);
  const worry = v('worry') * sin(t * 21);
  const quick = soon(dt, hit ? 46 : 13);
  // A mantis rocks from side to side, as if a wind had hold of it: idling, and as it takes the measure of a hunter.
  const wind = sin(t * 2.3) * 0.7 + sin(t * 3.7 + 1) * 0.3;
  const rocks = max(sways, (1 - B.calm) * C.still * (hit ? 0 : 0.55)) * wind;
  const low = v('low') + 0.16 * run + hk * 0.5 + (1 - B.calm) * 0.1 * (hit ? 0 : 1) + preens * 0.1;
  const pitch = v('pitch') + C.pitch * 0.6 - hk * 0.1 - preens * 0.1 + run * 0.04 - sways * 0.05;

  /* Its cage between its legs. */
  const b = p.body;
  const stands = S.body[1] * U + C.rise * 0.9 + C.breath * 0.006 - low * 4 * U;
  B.high = lerp(B.high ?? stands, lerp(stands, 0.01 - p.sits, ramp(0.2, 1, tucked)), soon(dt, hit ? 46 : 26));
  b.position.y = B.high;
  b.position.x += (rocks * 0.09 - C.roll * 0.5 + quiver * 0.5 - b.position.x) * soon(dt, 18);
  b.position.z += (S.body[2] * U + v('fwd') - hk * 0.08 - b.position.z) * soon(dt, hit ? 44 : 12);
  const roll = C.roll * 1.2 - rocks * 0.09 + quiver;
  ease(b, pitch * (1 - tucked), C.yaw0 * 1.2, roll * (1 - tucked), soon(dt, hit ? 42 : 17));

  /* Its stalk and its face. The face gives back what the body does, and turns further than a face should. */
  const wide = calm ? 1.5 : 1;
  B.look += (C.yaw * wide - B.look) * soon(dt, 12);
  B.tip += (C.tilt * (calm ? 2.4 : 1) - B.tip) * soon(dt, 10);
  const nib = sin(t * 11);
  ease(p.chest, v('neck') - C.pitch * 0.5 - hk * 0.2 + hides * 0.3 + preens * 0.12 + C.breath * 0.012, B.look * 0.3 + preens * 0.2 - C.yaw0, 0, quick);
  p.chest.scale.setScalar(1 + C.breath * 0.01);
  const nod = v('nod') + C.nod * 0.8 - (hit ? 0 : pitch) + C.high * -0.16 * (1 - B.does) - hides * 0.3 + preens * (0.34 + 0.04 * nib) + hk * 0.36 + (1 - B.calm) * (hit ? 0 : 0.06);
  ease(p.head, nod, B.look * 0.8 + preens * 0.34 + worry * 0.22, B.tip - roll * 0.8 + rocks * 0.06 + worry * 0.16 - preens * 0.2, quick);

  /* Its jaws: working as it thinks, wide on the hunter. */
  const chew = 0.5 + 0.5 * sin(t * (calm ? 1.7 : 6) + ownPhase(m));
  const gape = hit ? v('jaw') : lerp(0.1 + 0.42 * chew * (0.4 + 0.6 * (1 - C.still)), 0.06, calm ? 0.8 - 0.8 * preens : 0) + preens * 0.22 * (1 + nib) - hides * 0.1 - hk * 0.1;
  B.jaw += (gape - B.jaw) * soon(dt, hit ? 60 : 15);
  for (const j of p.jaws) j.rotation.set(0.1 * B.jaw, j.side * max(-0.1, B.jaw) * 0.78, 0);

  /* Its feelers. */
  p.feelers.forEach((f, i) => {
    const lash = sin(t * (1.3 + 2.4 * pace + 1.6 * (1 - B.calm)) + i * 2.1 + ownPhase(m)) * 0.2 + sin(t * 4.1 + i) * 0.05;
    const back = max(v('feel'), hk, ramp(0.3, 1, hides), run * 0.4);
    const x = spring(B.whip[i], lash - back * 0.9 - v('fwd') * 0.4 - C.rise * 3 - (1 - B.calm) * 0.1, 80, 8, dt);
    const y = spring(B.whip[i + 2], f.side * (0.12 * sin(t * 0.9 + i * 1.7) - back * 0.4) - (m.yawRate || 0) * 0.06 - rocks * 0.3, 60, 8, dt);
    f.rotation.set(x, y, 0);
  });

  /* The rose: open in peace, half shut on the hunt, shut when it is struck; and it nods on its stem. */
  const shut = hit ? v('bud') : 0;
  const open = clamp(lerp(0.52, 0.92, B.calm) + hides * 0.14 + C.breath * 0.04 - shut - ramp(0.05, 0.5, B.jolt) * 0.9, -0.06, 1.7);
  B.bud += (open - B.bud) * soon(dt, hit ? 40 : open < B.bud ? 22 : 5);
  openRose(m.model, B.bud, (l) => 0.05 * sin(t * 1.7 + l.own * 9) + (shakes * 0.16 + max(0, -shut) * 0.1) * sin(t * 40 + l.own * 20));
  const rx = spring(B.nods[0], -v('fwd') * 0.3 - C.rise * 3 - pitch * 0.2 + hk * 0.2, 120, 9, dt);
  const rz = spring(B.nods[1], -roll * 0.9 - (m.yawRate || 0) * 0.04 + rocks * 0.1, 90, 8, dt);
  p.rose.rotation.set(rx + max(0, -shut) * 0.24, 0, rz);
  p.rose.scale.setScalar(1 + max(0, -shut) * 0.12 - max(0, shut) * 0.06);

  /* The fern it has for a tail. */
  const tx = spring(B.tail[0], -0.3 * run * pace - C.rise * 4 + v('fwd') * 0.5 + v('whip') * 0.5 + hk * 0.3 - hides * 0.2, 60, 7, dt);
  const tz = spring(B.tail[1], C.roll * 2 + rocks * 0.16 + (m.yawRate || 0) * 0.08 + shakes * 0.2 * sin(t * 26), 60, 7, dt);
  p.tail.rotation.set(tx, 0, tz);
  p.curl.rotation.set(tx * 0.9 + 0.08 * sin(t * 1.1 + ownPhase(m)) + v('bud') * 0.2, 0, tz * 0.8);

  /* Its legs; the scythes are raised, or strike, or one is drawn through its jaws. */
  const face = m.obj?.rotation.y || 0;
  W.legs.forEach((L, i) => {
    const front = i < 2;
    const up = front ? max(v('up'), i ? 0 : ramp(0.1, 0.8, preens)) : 0;
    const strikes = front ? ramp(0, 0.06, v('sx') + abs(v('sz'))) : 0;
    L.held = max(tucked, up, strikes);
    plant(m.model, i, -L.rest.x * v('sx') * strikes, 0, v('sz') * strikes, L.held ? null : stoodAt(m, L, face));
    if (up > 0.001) {
      const P2 = preens > 0.02 ? [[-0.22 + 0.06 * nib], [-1.86 + 0.16 * sin(t * 2.6), 2.5 + 0.22 * sin(t * 2.6), 0]] : [[v('out') / max(v('up'), 0.2)], [v('th') / max(v('up'), 0.2), v('sh') / max(v('up'), 0.2), 0]];
      fold(m.model, i, up, ...P2);
    }
    if (tucked > 0.001) fold(m.model, i, tucked, ...DRAWN);
  });

  /* The seed beats like a heart, faster on the hunt, and white hot before it bursts. */
  B.pulse = (B.pulse || 0) + dt * lerp(8.4, 4.6, B.calm);
  const beat = max(0, sin(B.pulse)) ** 6 + 0.6 * max(0, sin(B.pulse - 0.9)) ** 6;
  B.hot += (v('hot') + (hit ? 0.25 * ramp(-0.5, -0.1, hit.s) * (1 - ramp(0.1, 0.5, hit.s)) : 0) - B.hot) * soon(dt, 30);
  p.fire.color.setScalar(max(0.2, 0.78 + 0.26 * beat + B.hot * 0.7 - ramp(0.2, 0.9, B.jolt) * 0.4));
  p.eyes.color.setScalar(max(0.3, lerp(1.12, 0.92, B.calm) - hides * 0.62 + B.hot * 0.12));
  m.model.mat.color.setScalar(1);
  b.scale.setScalar(1);
  sheds(m, hit, shakes, a);
}

const LEAVES = [VEL.leaf, VEL.leafHi, VEL.moss];
const PETALS = { crimson: [VEL.petal, VEL.petalHi], blush: [VEL.petalLip, 0xfae6d8], dusk: [0x884498, 0xc088c4] };
/** What flies off it: sap and petals out of the rose as it bursts, chips where the scythes land, leaves as it shakes itself. */
function sheds(m, hit, shakes) {
  const B = m.briar;
  const g = m.game;
  const p = m.model.parts;
  const landed = !!hit && hit.s >= 0 && hit.s < 0.2;
  try {
    if (landed && !B.landed) {
      if (hit.way === BURST) {
        const at = p.rose.getWorldPosition(_v);
        const [fx, fz] = [sin(m.yaw || 0), cos(m.yaw || 0)];
        for (const far of [0.3, 1, 1.7]) scatter(g, at.x + fx * far, at.y + 0.2 - far * 0.1, at.z + fz * far, [VEL.sapHi, VEL.sap, ...PETALS[p.roseKind]], 7, 3.4, 0.08, 0.45, 7, 1.2);
      } else if (hit.way === REAP) {
        for (const i of [0, 1]) {
          const at = p.toes[i].getWorldPosition(_v);
          scatter(g, at.x, m.y + 0.08, at.z, [VEL.barkMid, VEL.roseHi, VEL.leaf], 5, 2.2, 0.06, 0.4, 7, 1.6);
        }
      }
    }
    if (shakes > 0.6 && !B.shook) scatter(g, m.x, m.y + 0.9, m.z, [...LEAVES, PETALS[p.roseKind][1]], 9, 1.8, 0.07, 0.8, 3, 1);
  } catch { /* node tests stub fx */ }
  B.landed = landed;
  B.shook = shakes > 0.6;
}

/* ------------------------------------------------------------ struck down ------------------------------------------------------------ */

/** Its forelegs go, then the rest, sliding out from under it; it lies over to one side; the seed gutters out, and it withers. */
export function fallThornling(m, dt, u, side) {
  const { root, parts: p, walk: W, mat } = m.model;
  const B = (m.briar ||= fresh());
  const k = soon(dt, 16);
  const front = ramp(0.03, 0.26, u);
  const rear = ramp(0.16, 0.42, u);
  const live = 1 - ramp(0.4, 0.95, u);
  const bounce = u > 0.42 ? exp(-(u - 0.42) * 7) * abs(sin((u - 0.42) * 13)) : 0;
  const b = p.body;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const dry = ramp(0.45, 1.05, u);
  // The cage sinks in on itself as the canes dry.
  b.scale.set(1 + 0.05 * dry, 1 - 0.2 * dry, 1);
  // Nose first; then its hindquarters come down after it, and it settles over.
  b.rotation.set(lerp(b.rotation.x, 0.42 * front * (1 - rear) - 0.05 * rear, k), lerp(b.rotation.y, side * 0.16 * rear, k), lerp(b.rotation.z, side * 0.34 * rear + 0.05 * bounce, k));
  b.position.x += (0 - b.position.x) * k;
  b.position.z += (S.body[2] * U + 0.1 * front - b.position.z) * k;
  // (Its chin comes to rest along the ground, and its jaws beside it.)
  ease(p.chest, 0.1 * front + 0.36 * rear, side * 0.16 * rear, 0, k);
  ease(p.head, -0.3 * front - 0.16 * (1 - live) + 0.1 * sin(u * 23) * live, side * 0.2 * rear, side * 0.34 * (1 - live), k);
  for (const j of p.jaws) j.rotation.y += (j.side * (0.5 * live + 0.3) - j.rotation.y) * k;
  p.feelers.forEach((f, i) => ease(f, 0.3 * sin(u * 19 + i * 2) * live + 2.2 * (1 - live), f.side * 0.4 * (1 - live), 0, soon(dt, 7)));
  // The fern goes slack and opens out behind it.
  ease(p.tail, -0.86 * (1 - live) - 0.2 * front, 0, side * 0.3 * rear, soon(dt, 7));
  ease(p.curl, -0.9 * (1 - live), 0, 0, soon(dt, 6));
  // It lies on its cage and its chin, and its legs go where that leaves them.
  b.position.y = 0;
  const lying = under(root, p.ends);
  const high = S.body[1] * U;
  b.position.y = max(lying, lerp(high, lying, max(front * 0.6, rear)) + 0.05 * bounce + 0.08 * sin(PI * ramp(0, 0.2, u)));
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    const { out } = S.legs[i >> 1];
    const down = i < 2 ? front : rear;
    const kick = max(0, sin(u * 25 + i * 2.4)) * live * down;
    // The feet slide out from under it until the canes lie flat, pawing, less and less.
    const far = (0.3 + 0.05 * ((i * 5) % 3)) * down;
    plant(m.model, i, mine * sin(out) * far, 0.12 * kick, cos(out) * far);
  });
  // A light that is going out jumps before it goes.
  const jumps = sin(u * 43) > 0.2 || u < 0.2 ? 1 : 0.35;
  p.fire.color.setScalar(max(0.07, live * jumps * 1.1));
  p.eyes.color.setScalar(max(0.1, 1 - ramp(0.5, 0.95, u)));
  mat.color.setRGB(lerp(1, 0.66, dry), lerp(1, 0.52, dry), lerp(1, 0.42, dry));
  dropPetals(m, u);
}
/** The petals let go one after another and come down turning, wherever they are blown. */
function dropPetals(m, u) {
  const { parts: p } = m.model;
  const B = m.briar;
  const o = m.obj;
  const size = o ? o.scale.y || 1 : 1;
  if (u < 0.05) B.fallen = null;
  const hung = lerp(B.bud, 0.9, ramp(0.1, 0.4, u));
  B.fallen ||= [];
  p.petals.forEach((l, i) => {
    const at = 0.34 + ((i * 4) % 9) * 0.055;
    if (u < at) {
      l.position.set(0, 0, l.off);
      l.rotation.set(l.ring ? lerp(-0.12, 0.46, hung) : lerp(0.02, 0.98, hung), 0, 0);
      return;
    }
    // (Once it has begun to shrink away they go with it.)
    if (B.shrinks) return;
    l.parent.updateWorldMatrix(true, false);
    const F = (B.fallen[i] ||= { from: l.parent.localToWorld(_v.set(0, 0, l.off)).clone(), way: l.own * 19 });
    const s = u - at;
    const flat = (o ? m.y || 0 : 0) + 0.05 * size;
    const y = max(flat, F.from.y - s * 1.7 - s * s * 1.2);
    const down = clamp((F.from.y - y) / max(0.01, F.from.y - flat), 0, 1);
    const swing = sin(s * 9 + F.way) * 0.12 * (1 - down * 0.7);
    _v.set(F.from.x + (sin(F.way) * 0.5 * down + cos(F.way) * swing) * size, y, F.from.z + (cos(F.way) * 0.5 * down - sin(F.way) * swing) * size);
    l.position.copy(l.parent.worldToLocal(_v));
    // It tips as it falls, but never so far that its edge is in the ground.
    const tips = min(0.7, (y - flat) / (0.5 * size));
    l.rotation.set(1.5 + sin(s * 8 + F.way) * tips, 0, sin(s * 6 + F.way) * tips);
    // (By the level of the ground, not of the body it fell from.)
    l.quaternion.premultiply(l.parent.getWorldQuaternion(_q).invert());
  });
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/briarAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, lookSm }) {
  poseThornling(m, dt, { t, hk, look: lookSm });
  if (/wind$/.test(m.state || '')) {
    const pulse = 0.05 + sin(t * 30) * 0.025;
    m.model.mat.emissive.setRGB(pulse, pulse * 0.4, pulse * 0.1);
  }
  return { rootY: 0, level: true };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  const k = dissolve(1.0, 0.5, FX.death, 4);
  if (!m.briar) m.briar = fresh();
  m.briar.shrinks = k > 0.02;
  fallThornling(m, dt, u, side);
  if (u > 0.4 && !m.briar.fell) {
    m.briar.fell = true;
    try {
      m.game?.fx?.dust?.(m.x, m.y, m.z, 6, 1.2, VEL.barkMid);
      scatter(m.game, m.x, m.y + 0.5, m.z, LEAVES, 8, 1.8, 0.07, 0.7, 4, 1);
    } catch { /* node tests stub fx */ }
  }
  o.scale.setScalar(bs * (1 - min(1, k * k)));
}
