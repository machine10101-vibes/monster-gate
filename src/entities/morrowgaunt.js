import * as THREE from 'three';
import { MORROW, MORROW_RAGE, MORROW_SKILLS } from '../data/morrowgaunt.js';
import { POINTS, STAG, morrowgauntForm } from './morrowgauntForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowTime, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { looseChain, swingChain } from './looseChain.js';
import { monsterDice, monsterEvents, ownPhase } from './monsterDice.js';
import { scatter, shock } from './impactFx.js';
import { FX, ghostStag, tickGhosts } from './morrowgauntAI.js';

/**
 * Morrowgaunt, the Barrow Stag: how his pieces (src/entities/morrowgauntForm.js) hang together, and how he goes. He walks as
 * a red deer does, slowly, every hoof set down and left, the crown carried level over it; the lanterns and shrouds that
 * were hung on it swing on their own (src/entities/looseChain.js). The fire in his ribs, eyes and hooves is one light, which
 * draws in before a blow and flares with it; below half his health it stands on every point of his crown.
 *
 * Sweep: the crown goes down to the ground on one side and is mown across to the other. Stamp: he goes up on his hind legs,
 * boxes the air and comes down with both hooves. Charge: he tears the ground with a forehoof, lays the crown out ahead of him, and
 * goes. Toll: he shakes the crown till every lantern rings, and nods. Bellow: neck stretched, muzzle up, all his breath. For
 * the Pale Hunt he rears and calls the stags that ran before him, and tosses the crown at each as it goes by. Left alone he
 * bells, noses at the ground where nothing grows, listens and stamps, thrashes the turf with his crown, or shakes himself.
 */
const U = 0.05;
/** How much bigger than his model he is drawn. */
export const MORROW_SCALE = 2;
const { sin, cos, max, min, abs, floor, exp, PI } = Math;
const NEVER = { test: () => false };
/** When his legs are at something other than going somewhere: his charge is a run. */
const AT_IT = /wind|sweep|stamp|toll|bellow|palehunt|attack|recover/;
const PEAT = 0x3a3228;
const FIRE = [MORROW.fire, MORROW.fireHi];

export function buildMorrowgaunt() {
  // (Not toned down with the rest of the picture: his fire stays green however bright it burns.)
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const form = morrowgauntForm();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const V = STAG;
  const at = ([x, y, z], side) => [x * side, y, z];
  const pairOf = (parent, id, where) => [1, -1].map((side) => Object.assign(joint(parent, at(where, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const body = joint(root, V.chest, 'chest');
  const rump = joint(body, V.rump, 'rump');
  const neck = joint(body, V.neck, 'neck');
  const nape = joint(neck, V.nape, 'nape');
  const head = joint(nape, V.head, 'head');
  const jaw = joint(head, V.jaw, 'jaw');
  const ears = pairOf(head, 'ear', V.ear);
  const antlers = pairOf(head, 'antler', [0, 0, 0]);
  const blaze = pairOf(head, 'blaze', [0, 0, 0]);
  blaze.forEach((g) => { g.visible = false; });
  const disc = joint(neck, V.disc, 'disc');
  const pall = pairOf(rump, 'flap', V.pall);
  const tail = joint(rump, V.tail, 'tail');
  const lanterns = V.lamps.flatMap(([x, y, z, big]) => [1, -1].map((side) => {
    const g = joint(head, [x * side, y, z], 'lamp');
    g.scale.setScalar(big);
    return g;
  }));
  const shrouds = V.shrouds.flatMap(([x, y, z, big]) => [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const g = joint(head, [x * side, y, z], `cloth${s}`);
    g.scale.setScalar(big);
    return [g, joint(g, [0, -V.cloth, 0], `rag${s}`)];
  }));
  const fore = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(body, at(V.fore, side), `arm${s}`);
    const knee = joint(hip, [0, -V.upper, 0], `shin${s}`);
    return { hip, knee, foot: joint(knee, [0, -V.shin, 0], `hoof${s}`), bend: 1, sole: V.sole * U, toe: 4 * U, heel: 1.6 * U };
  });
  const hind = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(rump, at(V.thigh, side), `thigh${s}`);
    const knee = joint(hip, [0, -V.shank, 0], `shank${s}`);
    const foot = joint(knee, [0, -V.hock, 0], `hock${s}`);
    return { hip, knee, foot, toes: joint(foot, V.toes, `toes${s}`), bend: 1, sole: (V.pad - V.toes[1]) * U, toe: V.toes[2] * U, heel: 0 };
  });
  const legs = [...fore, ...hind];
  const model = {
    root, body, mat, tris: form.tris,
    parts: {
      body, rump, neck, nape, head, jaw, ears, antlers, blaze, disc, pall, tail, lanterns, shrouds, fire, legs: legs.map((l) => l.hip),
      strikers: antlers.map((node) => ({ node, kind: 'claw' })),
    },
  };
  giveFeet(model, { legs, lift: 0.15, soft: 0.004, stride: 0.86, heels: false, busy: AT_IT, air: NEVER, give: 1.3, round: 0.8 });
  model.walk.legs.forEach((L, i) => {
    const [x, z, y] = V.under[i >> 1];
    L.rest.set(L.rest.x * x, y * U, z * U);
    poseFoot(model, i);
  });
  return model;
}

/** How far his feet have let him down below his pose (src/entities/footfall.js). */
const sunk = (m) => (m.dead ? 0 : (m.model.walk.drop || 0) / (m.obj?.scale?.y || MORROW_SCALE));

/* ------------------------------------------------------------ what hangs on him ------------------------------------------------------------ */

/** The lanterns and the shrouds of his crown: they lag behind a turn of it, stream at a run and lie on the ground when it does. */
function hang(m, dt, B, { pull = null } = {}) {
  const { lanterns, shrouds } = m.model.parts;
  const o = m.obj;
  if (!o || !(dt > 0)) return;
  const size = o.scale.y;
  B.lamps ||= lanterns.map((g) => looseChain([g], STAG.lamp * U * g.scale.y, { drag: 1.5, thick: 0.34 }));
  B.cloths ||= shrouds.map(([g, h]) => looseChain([g, h], STAG.cloth * U * g.scale.y, { drag: 5, thick: 0.3 }));
  for (const rope of B.lamps) swingChain(rope, dt, { size, floor: m.y, pull });
  for (const rope of B.cloths) swingChain(rope, dt, { size, floor: m.y });
}

/* ------------------------------------------------------------ his attacks ------------------------------------------------------------ */

/* What he does with his body in a blow, in the blow's own time (0 as it lands; before that, by the share of a windup of 0.55 s).
   low, fwd (metres of the model), pitch (about his hips, nose down), rear (0 to 1, up on his hind legs), neck (nose down: the whole of
   his neck) and nod (his head on it), turn (neck and head to one side), yaw and roll (his body), tilt (his head), jaw, ears (1 pricked, below
   0 laid back), paw (a forehoof), shake (the crown), box (his forelegs drawn up and striking), reach (his forehooves out ahead of him). */
const SWEEP = [
  [-0.55, {}],
  [-0.3, { low: 0.22, fwd: -0.24, pitch: 0.1, neck: 1.1, nod: 0.37, turn: -0.6, yaw: -0.1, tilt: -0.26, ears: -0.7 }, 'out'],
  [-0.09, { low: 0.35, fwd: -0.88, pitch: 0.12, neck: 1.34, nod: 0.46, turn: -0.84, yaw: -0.19, roll: -0.05, tilt: -0.44, ears: -1 }],
  [0, { low: 0.36, fwd: -0.87, pitch: 0.08, neck: 1.16, nod: 0.35, turn: -0.22, yaw: -0.05, tilt: -0.2, ears: -1, reach: 0.4 }, 'in'],
  [0.16, { low: 0.28, fwd: -0.3, pitch: 0.07, neck: 0.76, nod: 0.24, turn: 0.6, yaw: 0.08, roll: 0.05, tilt: 0.24, ears: -1, reach: 0.4, jaw: 0.3 }, 'out'],
  [0.42, { low: 0.21, fwd: -0.26, pitch: 0.06, neck: 0.36, nod: 0.12, turn: 0.68, yaw: 0.11, tilt: 0.3, ears: -0.5, jaw: 0.4, reach: 0.3 }],
  [0.8, { low: 0.06, neck: 0.06, nod: -0.06, turn: 0.2 }],
  [1.2, {}],
];
const STAMP = [
  [-0.55, {}],
  [-0.44, { low: 0.36, pitch: 0.1, fwd: -0.08, neck: 0.5, nod: 0.1, ears: -0.4 }, 'out'],
  [-0.24, { rear: 0.96, box: 1, neck: -0.2, nod: 0.3, jaw: 0.7, ears: -0.6 }, 'out'],
  [-0.09, { rear: 1.05, box: 1, neck: -0.34, nod: 0.24, jaw: 0.9, ears: -0.8 }],
  [0, { low: 0.3, pitch: 0.06, fwd: 0.36, neck: 0.5, nod: 0.2, reach: 1, ears: -1, jaw: 0.2 }, 'in'],
  [0.12, { low: 0.56, pitch: 0.14, fwd: 0.4, neck: 0.95, nod: 0.24, reach: 1, ears: -1 }, 'out'],
  [0.36, { low: 0.26, pitch: 0.03, fwd: 0.3, neck: 0.36, nod: 0.04, reach: 1, ears: -0.4 }],
  [0.62, { low: 0.34, pitch: 0.05, fwd: 0.24, neck: 0.44, nod: 0.06, reach: 0.8 }],
  [1.3, {}],
];
const CHARGE = [
  [-0.55, {}],
  [-0.4, { low: 0.16, fwd: -0.12, pitch: 0.05, neck: 0.8, nod: 0.3, paw: 1, ears: -0.6, shake: 0.12 }, 'out'],
  [-0.15, { low: 0.24, fwd: -0.2, pitch: 0.07, neck: 0.96, nod: 0.36, paw: 1, ears: -0.9, tilt: 0.08 }],
  [-0.05, { low: 0.5, fwd: -0.44, pitch: 0.05, neck: 1.0, nod: 0.4, ears: -1 }, 'out'],
  [0.05, { low: 0.26, fwd: 0.2, pitch: 0.08, neck: 1.06, nod: 0.34, ears: -1 }, 'in'],
  [0.5, { low: 0.22, fwd: 0.2, pitch: 0.08, neck: 1.04, nod: 0.34, ears: -1 }],
  [0.68, { low: 0.4, fwd: 0, pitch: -0.02, neck: 0.4, nod: -0.1, ears: -0.4, jaw: 0.5, reach: 0.6 }, 'out'],
  [0.95, { low: 0.16, neck: -0.05, nod: -0.05, tilt: 0.12, jaw: 0.3 }],
  [1.4, {}],
];
const TOLL = [
  [-0.55, {}],
  [-0.44, { low: 0.12, pitch: -0.03, neck: -0.3, nod: 0.06, ears: 0.4, jaw: 0.2 }, 'out'],
  [-0.38, { low: 0.12, pitch: -0.04, neck: -0.34, nod: 0.08, ears: -0.4, shake: 1 }],
  [-0.12, { low: 0.14, pitch: -0.06, neck: -0.42, nod: 0.02, ears: -0.6, shake: 1.2, jaw: 0.3 }],
  [-0.05, { low: 0.1, pitch: -0.09, neck: -0.52, nod: -0.2, ears: -0.4, jaw: 0.4 }],
  [0.03, { low: 0.34, fwd: 0.24, pitch: 0.12, neck: 0.8, nod: 0.36, ears: -1, reach: 0.3 }, 'in'],
  [0.4, { low: 0.36, fwd: 0.24, pitch: 0.12, neck: 0.86, nod: 0.3, ears: -0.8, shake: 0.3, reach: 0.3 }],
  [0.85, { low: 0.08, neck: 0.1, nod: 0 }],
  [1.3, {}],
];
const BELLOW = [
  [-0.55, {}],
  [-0.36, { low: 0.2, fwd: -0.3, pitch: -0.04, neck: -0.3, nod: 0.44, ears: -0.3 }, 'out'],
  [-0.1, { low: 0.26, fwd: -0.44, pitch: -0.07, neck: -0.46, nod: 0.5, ears: -0.5, jaw: 0.1 }],
  [0.03, { low: 0.34, fwd: 0.34, pitch: 0.08, neck: 1.04, nod: -1.34, ears: -1, jaw: 1, reach: 0.7 }, 'in'],
  [0.5, { low: 0.4, fwd: 0.4, pitch: 0.08, neck: 1.14, nod: -1.46, ears: -1, jaw: 1, reach: 0.7, drone: 1 }],
  [0.74, { low: 0.2, fwd: 0.1, pitch: 0.02, neck: 0.5, nod: -0.4, jaw: 0.4, ears: -0.4, reach: 0.4 }],
  [1.25, {}],
];
/* The Pale Hunt runs 1.6 seconds past its windup of 1.2: a stag goes by down the middle, his left and his right at 0.2, 0.58 and 0.96. */
const HUNT = [
  [-0.55, {}],
  [-0.45, { low: 0.34, pitch: 0.08, neck: 0.4, nod: 0.2, ears: -0.3 }, 'out'],
  [-0.26, { rear: 0.92, box: 0.8, neck: 0.1, nod: -0.3, jaw: 1, ears: -1 }, 'out'],
  [-0.08, { rear: 1, box: 0.8, neck: 0.16, nod: -0.4, jaw: 1, ears: -1, drone: 1 }],
  [0.05, { low: 0.4, pitch: 0.08, fwd: 0.2, neck: 0.2, nod: -0.2, reach: 0.7, jaw: 0.4 }, 'in'],
  [0.2, { low: 0.3, pitch: 0.08, fwd: 0.2, neck: 0.9, nod: 0.3, reach: 0.7, ears: -0.8 }, 'in'],
  [0.4, { low: 0.16, neck: -0.2, nod: -0.1, turn: -0.4, reach: 0.6 }],
  [0.58, { low: 0.28, pitch: 0.07, yaw: 0.08, neck: 0.86, nod: 0.3, turn: 0.6, tilt: 0.2, reach: 0.6, ears: -0.8 }, 'in'],
  [0.78, { low: 0.16, neck: -0.2, nod: -0.1, turn: 0.3, reach: 0.5 }],
  [0.96, { low: 0.28, pitch: 0.07, yaw: -0.08, neck: 0.86, nod: 0.3, turn: -0.6, tilt: -0.2, reach: 0.5, ears: -0.8 }, 'in'],
  [1.3, { low: 0.1, neck: -0.1, nod: -0.06, turn: -0.1 }],
  [1.7, {}],
];
const ACTS = { sweep: SWEEP, stamp: STAMP, charge: CHARGE, toll: TOLL, bellow: BELLOW };

/** Which way he mows with his crown: 1 from his right to his left, -1 the other way. The same on every screen. */
export const wayOf = (m) => (monsterDice(m, 'mow', m.blow?.n || 0)() < 0.5 ? 1 : -1);
/** What he is doing, how far into it and how long it winds up: { act, name, s, wind, side } or null. */
export function blowOf(m) {
  const c = m.special;
  if (c) return { act: HUNT, name: 'palehunt', s: c.s, wind: c.wind, side: 1, whole: c.broken ? max(0, 1 - c.gone / 0.35) : 1 };
  const b = worldBlow(m);
  if (b) return ACTS[b.name] ? { act: ACTS[b.name], name: b.name, s: blowTime(m), wind: b.wind, side: b.name === 'sweep' ? wayOf(m) : 1, whole: 1 } : null;
  // Where no server runs him he keeps his own times (src/entities/morrowgauntAI.js).
  const st = m.state || '';
  const name = st === 'recover' ? m.atk : st.replace(/wind$/, '');
  const S = MORROW_SKILLS[name];
  if (!S) return null;
  const wind = S.wind / (m.enraged ? MORROW_RAGE : 1);
  return { act: ACTS[name], name, s: st === 'recover' ? S.strike + m.t : st.endsWith('wind') ? m.t - wind : m.t, wind, side: 1, whole: 1 };
}

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

/* What he does with himself when there is nobody about, second by second. */
const HABITS = [
  ['bell', 0.26, [
    [0.4, {}], [1.3, { low: 0.06, neck: 0.3, nod: 0.2, ears: -0.3 }], [2, { low: 0.08, neck: 0.52, nod: -0.8, jaw: 0.8, ears: -0.8, drone: 0.5 }, 'out'],
    [3.6, { low: 0.08, neck: 0.56, nod: -0.86, jaw: 0.9, ears: -0.8, drone: 0.6 }], [4.2, { neck: 0.3, nod: -0.2, jaw: 0.2 }], [5.2, {}],
  ]],
  ['graze', 0.5, [
    [0.4, {}], [2, { low: 0.2, pitch: 0.12, neck: 1.7, nod: -0.7, ears: 0.2 }], [3.2, { low: 0.2, pitch: 0.12, neck: 1.74, nod: -0.66, turn: 0.24, ears: 0.4 }], [4.4, { low: 0.2, pitch: 0.12, neck: 1.72, nod: -0.7, turn: -0.2, ears: 0.2 }],
    [5, { neck: -0.1, nod: -0.04, ears: 1 }, 'out'], [6.4, { neck: -0.1, turn: 0.3, ears: 1 }], [7.4, {}],
  ]],
  ['listen', 0.7, [
    [0.4, {}], [1, { neck: -0.2, nod: 0.06, ears: 1 }, 'out'], [1.8, { neck: -0.2, nod: 0.06, turn: 0.34, ears: 1 }], [2.2, { neck: -0.18, nod: 0.06, turn: 0.34, ears: 1, stomp: 1 }], [2.36, { neck: -0.16, nod: 0.1, turn: 0.34, ears: 1 }, 'in'],
    [3.4, { neck: -0.2, nod: 0.06, turn: -0.34, ears: 1 }], [3.8, { neck: -0.18, nod: 0.06, turn: -0.34, ears: 1, stomp: 1 }], [3.96, { neck: -0.16, nod: 0.1, turn: -0.34, ears: 1 }, 'in'], [5.4, {}],
  ]],
  ['thrash', 0.86, [
    [0.4, {}], [1.5, { low: 0.24, pitch: 0.12, neck: 1.2, nod: 0.3, turn: -0.4, tilt: -0.3, ears: -0.6 }], [2.1, { low: 0.26, pitch: 0.12, neck: 1.2, nod: 0.3, turn: 0.5, tilt: 0.34, ears: -0.6 }],
    [2.7, { low: 0.26, pitch: 0.12, neck: 1.2, nod: 0.3, turn: -0.5, tilt: -0.34, ears: -0.6 }], [3.3, { low: 0.26, pitch: 0.12, neck: 1.2, nod: 0.3, turn: 0.4, tilt: 0.3, ears: -0.6 }], [4, { neck: -0.2, nod: -0.1, jaw: 0.3 }], [5.4, {}],
  ]],
  ['shake', 1.01, [
    [0.3, {}], [0.8, { low: 0.06, neck: 0.16, nod: 0.1 }], [1.1, { low: 0.06, neck: 0.1, nod: 0.06, shake: 0.8 }], [2, { low: 0.04, neck: 0.04, shake: 0.7, ears: -0.4 }], [2.5, {}],
  ]],
];
const EVERY = 11;

const _at = new THREE.Vector3();
/** Where a point of one of his joints is in the world, in the joint's own units. */
const spot = (g, x, y, z) => {
  g.updateWorldMatrix(true, false);
  return _at.set(x * U, y * U, z * U).applyMatrix4(g.matrixWorld);
};
/** The points of his crown and his muzzle, as `under` (src/entities/beastMoves.js) wants them. */
const crownOf = (p) => [...p.antlers.flatMap((g) => POINTS.map(([x, y, z]) => [g, g.side * x * U, y * U, z * U, 1.2 * U])), [p.head, 0, -3 * U, 26 * U, 2 * U]];

/** His pose this frame. */
export function poseMorrowgaunt(m, dt, { t, hk = 0, look = 0 }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.stag ||= { calm: 1, rage: 0, P: {}, sway: { x: 0, v: 0 }, sun: { x: 0, v: 0 }, ear: [{ x: 0, v: 0 }, { x: 0, v: 0 }], tail: [{ x: 0, v: 0 }, { x: 0, v: 0 }], cloth: [{ x: 0, v: 0 }, { x: 0, v: 0 }], jolt: 0 });
  const C = carriage(m, dt, { t, look, breaths: 1.1 + 0.8 * B.rage, every: 4.8 });
  const { pace, run, gallop, a } = C;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const hit = blowOf(m);
  const enraged = m.hp < m.maxHp / 2;

  /* A blow, or one of his habits: both are runs of poses. */
  const G = glance(m, t + 30, EVERY);
  const T = G.into * EVERY;
  if (calm && !hit) {
    const way = HABITS.find(([, upTo]) => G.what < upTo);
    if (way && T < 0.4) B.habit = way;
  } else B.habit = null;
  const P = hit ? poseAt(hit.act, hit.s, hit.wind, B.P) : B.habit ? poseAt(B.habit[2], T, 0.55, B.P) : B.P;
  if (!hit && !B.habit) for (const k in P) P[k] = 0;
  if (!hit) for (const k in P) P[k] *= ramp(0.6, 1, C.still);
  // First seen in the middle of a blow, he comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2 || hit.name !== B.name)) Object.assign(B, { whole: hit.s < -0.3, seen: 0, name: hit.name });
  if (hit) {
    B.seen += dt;
    const w = hit.whole * (B.whole ? 1 : ramp(0, 0.4, B.seen));
    if (w < 1) for (const k in P) P[k] *= w;
  }
  B.s = hit ? hit.s : null;
  const v = (k) => P[k] || 0;
  const side = hit ? hit.side : 1;
  const name = hit?.name;
  const charging = name === 'charge' && hit.s > 0 && hit.s < 0.62;
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 3);
  B.rage += ((enraged ? 1 : 0) - B.rage) * soon(dt, 2);
  B.jolt = max(hk, B.jolt - dt * 2.4);
  const war = 1 - B.calm;
  const quick = soon(dt, hit ? 34 : 7);

  /* His body, tipped about his hips when he rears or bows. */
  const rear = v('rear');
  const tip = v('pitch') - 0.78 * rear;
  const b = p.body;
  const hz = -26 * U;
  const low = v('low') + pace * 0.03 + 0.12 * run + hk * 0.12 + 0.2 * rear;
  const rate = soon(dt, hit ? 40 : 12);
  const to = [
    -C.roll * 1.2,
    STAG.chest[1] * U + hz * sin(tip) - low + C.rise * 0.8 + C.breath * 0.014,
    STAG.chest[2] * U + hz * (1 - cos(tip)) + v('fwd') + 0.24 * rear,
  ];
  b.position.x += (to[0] - b.position.x) * rate;
  b.position.y += (to[1] - b.position.y) * rate;
  b.position.z += (to[2] - b.position.z) * rate;
  ease(b, tip + C.pitch * 0.9 - 0.05 * C.spine - hk * 0.05, v('yaw') * side + C.yaw0 * 0.7, C.roll * 0.8 + v('roll') * side, rate);
  ease(p.rump, 0.26 * rear + 0.16 * C.spine - 0.4 * v('pitch') + 0.1 * hk, -C.yaw0 * 1.2 - v('yaw') * side * 0.6 - clamp((m.yawRate || 0) * 0.06, -0.1, 0.1), -C.roll * 1.1, rate);

  /* His neck, carried high, comes after the turn of him; the crown rides level on it. */
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.2, -0.36, 0.36), 26, 6.4, dt);
  const turn = v('turn') * side;
  const rock = v('shake') * sin(t * 25);
  const down = v('neck') + 0.16 * war * (hit ? 0 : 1) + 0.24 * run * (hit ? 0 : 1) - hk * 0.3;
  const step = C.nod * 0.8 - C.pitch * 0.5 + 0.02 * pace * sin(2 * a + 0.6);
  ease(p.neck, down * 0.62 + step + C.breath * 0.01 - 0.5 * min(0, tip) * (1 - v('box') * 0.4), turn * 0.4 + sway * 0.5 + C.yaw * 0.3 - C.yaw0 * 0.4, rock * 0.05, quick);
  ease(p.nape, down * 0.38 + step * 0.4 + C.breath * 0.006 - 0.2 * min(0, tip), turn * 0.34 + sway * 0.3 + C.yaw * 0.3, rock * 0.1 - C.roll * 0.2, quick);
  ease(p.head, v('nod') - step * 1.3 - C.high * 0.06 * B.calm - 0.1 * war * (hit ? 0 : 1) + v('drone') * 0.03 * sin(t * 41) - hk * 0.24, turn * 0.26 + sway * 0.2 + C.yaw * 0.34 + rock * 0.1 + hk * 0.2, v('tilt') * side + C.tilt * 0.7 + rock * 0.24 - C.roll * 0.4, quick);
  // His crown mows the ground. It does not go into it.
  const points = (B.points ||= crownOf(p));
  const fell = sunk(m);
  const deeper = fell + 1.6 * clamp(fell - (B.fell ?? fell), 0, 0.15);
  B.fell = fell;
  for (let n = 0; n < 4; n++) {
    const deep = under(root, points, 0.03 + deeper);
    if (deep < 0.004) break;
    p.head.rotation.x -= min(0.16, deep * 0.24);
    p.neck.rotation.x -= min(0.06, deep * 0.1);
  }
  const chew = B.calm * max(0, sin(t * 0.6 + ownPhase(m))) * 0.05 * (0.5 + 0.5 * sin(t * 4.4));
  ease(p.jaw, 0.56 * v('jaw') + v('drone') * 0.04 * sin(t * 37) + chew + 0.04 * (C.breath + 1) * (C.tired + 0.6 * B.rage) + hk * 0.3, 0, 0, soon(dt, hit ? 26 : 10));

  /* His ears turn to what they hear, and lie back to fight. */
  p.ears.forEach((e, i) => {
    const want = clamp(v('ears') + 0.3 * B.calm - 0.5 * war * (hit ? 0 : 1) - hk, -1, 1);
    const out = spring(B.ear[i], want, 110, 12, dt);
    const flick = C.ears[i] * 0.35 + v('shake') * 0.4 * sin(t * 25 - 1 + i);
    e.rotation.set(out < 0 ? 0.9 * out : 0.16 * out, e.side * (0.5 - 0.5 * out + flick * 0.6), -e.side * (1.08 - 0.3 * out + flick));
  });

  /* What he wears: the disc knocks on his breast, the pall swings from his loins, his tail flags. */
  const lean = b.rotation.x + p.neck.rotation.x;
  const swing = spring(B.sun, clamp(-lean, -1.5, 0.12) + pace * 0.12 * sin(2 * a - 1), 46, 5, dt);
  p.disc.rotation.set(clamp(swing, -1.6, 0.2), 0, -0.4 * sway + rock * 0.2 + pace * 0.06 * sin(a));
  p.pall.forEach((g, i) => {
    const out = spring(B.cloth[i], 0.03 + pace * (0.05 + 0.12 * run) * (1 + sin(2 * a + i * PI)) + 0.1 * rear + 0.05 * abs(rock) + 0.01 * sin(t * 1.3 + i * 2), 40, 6, dt);
    g.rotation.set(clamp(-0.6 * (b.rotation.x + p.rump.rotation.x) - 0.16 * run, -0.24, 0.3), 0, g.side * clamp(out, -0.02, 0.5));
  });
  const flag = spring(B.tail[0], 0.9 * max(gallop, hk) + 0.5 * rear + 0.2 * war, 60, 9, dt);
  const wag = spring(B.tail[1], 0.24 * sin(t * 2.1) * max(0, sin(t * 0.47)) + pace * 0.1 * sin(a), 50, 7, dt);
  p.tail.rotation.set(flag, 0, wag);

  /* His legs. */
  W.legs.forEach((L, i) => {
    L.held = 0;
    if (i > 1) {
      // His hind feet come in under him to carry it all.
      poseFoot(m.model, i, 0, 0, 0.46 * rear);
      return;
    }
    const left = i ? -1 : 1;
    const box = v('box');
    if (rear > 0.02) {
      // Up off the ground: drawn in, and striking at the air one after the other.
      L.held = ramp(0.02, 0.1, rear);
      const beat = sin(t * 10.5 + (i ? PI : 0));
      L.hip.rotation.set(-0.86 * rear - 0.3 * beat * box, 0, left * 0.1);
      L.knee.rotation.set((1.5 - 0.5 * beat) * box + 0.4 * rear * (1 - box), 0, 0);
      L.foot.rotation.set(0.7 * rear, 0, 0);
    } else if (!i && v('paw') > 0.02) {
      const s = t * 7.6;
      L.held = ramp(0.05, 0.4, v('paw'));
      const scrape = sin(s);
      poseFoot(m.model, i, 0, (0.05 + max(0, cos(s)) * 0.46) * v('paw'), (0.2 + scrape * 0.56) * v('paw'), 0.7 * max(0, cos(s)));
      if (scrape < -0.9 && !B.scraped) {
        const q = spot(L.foot, 0, -STAG.sole, 0);
        try {
          m.game.fx.dust(q.x, m.y, q.z, 5, 1.6, PEAT);
          scatter(m.game, q.x, m.y + 0.2, q.z, [PEAT, MORROW.moss, MORROW.fire], 5, 4, 0.14, 0.6, 9, 2);
        } catch { /* node tests stub fx */ }
      }
      B.scraped = scrape < -0.9;
    } else if (!i && v('stomp') > 0.02) {
      L.held = ramp(0.02, 0.3, v('stomp'));
      poseFoot(m.model, i, 0, 0.5 * v('stomp'), 0.3 * v('stomp'), 0.8 * v('stomp'));
    } else poseFoot(m.model, i, left * 0.06 * v('reach'), 0, 0.5 * v('reach'));
  });

  /* The fire in him. */
  const drawn = hit ? ramp(-hit.wind, -0.1, hit.s) * (1 - ramp(-0.06, 0.02, hit.s)) : 0;
  const burst = hit ? ramp(-0.03, 0.05, hit.s) * (1 - ramp(0.2, 0.8, hit.s)) : 0;
  const flicker = 0.05 * sin(t * 7.3 + ownPhase(m)) + 0.04 * sin(t * 12.7);
  p.fire.color.setScalar(0.92 + flicker + 0.06 * C.breath + 0.18 * B.rage + 0.3 * drawn + 0.6 * burst + 0.4 * B.jolt || 0.92);
  p.blaze.forEach((g, i) => {
    g.visible = B.rage > 0.2 && !m.dead;
    g.scale.set(1, 1 + 0.02 * sin(t * 9 + i * 2), 1);
  });
  hang(m, dt, B, { pull: name === 'toll' && hit.s > 0 && hit.s < 0.24 ? [sin(m.yaw || 0) * 60, 0, cos(m.yaw || 0) * 60] : null });

  /* Where each hoof comes down. */
  const beat = floor((a / PI) * 2);
  if (pace > 0.4 && beat !== B.beat) {
    const L = W.legs[beat & 3];
    try {
      m.game.fx.dust(L.x, m.y, L.z, charging ? 5 : 1, charging ? 2 : 0.8, PEAT);
      if (charging || enraged) scatter(m.game, L.x, m.y + 0.2, L.z, FIRE, 3, 2.4, 0.13, 0.5, -1, 1.4);
    } catch { /* node tests stub fx */ }
  }
  B.beat = beat;
  return { charging, enraged, pace, drone: v('drone') };
}

/** What comes off him: cold mist all the time, fire from his ribs, breath with his voice, and from his crown when it burns. */
function haunt(m, { charging, enraged, pace, drone }) {
  const p = m.model.parts;
  const g = m.game;
  if (!g) return;
  try {
    for (const { R } of monsterEvents(m, 'mist', 16)) {
      if (R() >= (6 + pace * 6) / 16) continue;
      const a = R() * PI * 2;
      const r = 1.4 + R() * 1.8;
      scatter(g, m.x + cos(a) * r, m.y + 0.4 + R() * 2, m.z + sin(a) * r, [MORROW.mist, 0xb8d8cc, 0x7aa898], 1, 0.4, 0.42, 1.8, -0.3, 0.25);
    }
    for (const { R } of monsterEvents(m, 'ribfire', 18)) {
      if (!enraged && R() >= 5 / 18) continue;
      const q = spot(p.body, (R() < 0.5 ? 1 : -1) * 11, -4 + R() * 8, -4 + (R() - 0.5) * 12);
      scatter(g, q.x, q.y, q.z, [...FIRE, MORROW.fireLo], 1, 0.6, 0.15, 0.7, -2, 0.6);
    }
    for (const { R } of monsterEvents(m, 'crownfire', 14, enraged)) {
      const [x, y, z] = POINTS[floor(R() * POINTS.length)];
      const q = spot(p.head, (R() < 0.5 ? 1 : -1) * x, y + 4, z);
      scatter(g, q.x, q.y, q.z, [...FIRE, 0xffffff], 1, 0.8, 0.18, 0.6, -3, 0.8);
    }
    for (const { R } of monsterEvents(m, 'breath', 26, drone > 0.3)) {
      const q = spot(p.head, 0, -4, 26);
      scatter(g, q.x + (R() - 0.5) * 0.6, q.y, q.z + (R() - 0.5) * 0.6, [MORROW.mist, MORROW.fire, 0xffffff], 2, 3 * drone + 1, 0.22, 0.9, -0.5, 0.3);
    }
    // One left standing where he springs from, and another every so many metres he goes.
    const B = m.stag;
    if (!charging) B.left = null;
    else if (!B.left || Math.hypot(m.x - B.left[0], m.z - B.left[1]) > 4.6) {
      ghostStag(m);
      B.left = [m.x, m.z];
    }
  } catch { /* node tests stub fx */ }
}

/* ------------------------------------------------------------ his fall ------------------------------------------------------------ */

/** The points of a piece that reach furthest each way: what it can come to rest on. */
const REACH = new Map();
const WAYS = Array.from({ length: 24 }, (_, i) => { const a = (i % 12) * (PI / 6); const f = i < 12 ? 0.5 : -0.5; return [sin(a), cos(a), f]; });
function reachOf(geo) {
  if (!REACH.has(geo)) {
    const q = geo.attributes.position;
    const best = WAYS.map(() => [-Infinity, 0]);
    for (let i = 0; i < q.count; i++) WAYS.forEach(([x, y, z], k) => { const d = q.getX(i) * x + q.getY(i) * y + q.getZ(i) * z; if (d > best[k][0]) best[k] = [d, i]; });
    REACH.set(geo, [...new Set(best.map(([, i]) => i))].map((i) => [q.getX(i), q.getY(i), q.getZ(i)]));
  }
  return REACH.get(geo);
}
const restsOn = (...joints) => joints.flatMap((g) => g.children.filter((o) => o.isMesh).flatMap((o) => reachOf(o.geometry).map(([x, y, z]) => [g, x, y, z, 0])));

/** How his neck and head lie when he is on his side (mirrored for the other): his throat and a point of the crown on the ground. */
const LAID = { neck: [0.44, -0.25, 0.06], nape: [0.24, 0, -0.06], head: [-0.07, 0.18, -0.6] };

/**
 * Struck down: he throws up his head and calls; his forelegs go, and he is on his knees with the crown sinking; his quarters
 * follow, and he rolls over on his flank. The crown props his head up off the ground, as it does a dead stag's, and the
 * fire goes out of him from the ribs to the last lantern.
 */
export function fallMorrowgaunt(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.stag ||= { rage: 0 });
  const k = soon(dt, 9);
  const cry = ramp(0, 0.3, u) * (1 - ramp(0.6, 1.2, u));
  const knees = ramp(0.35, 0.95, u);
  const down = ramp(1, 1.7, u);
  const w = clamp((u - 1.55) / 0.85, 0, 1);
  const bounce = u > 2.4 ? exp(-(u - 2.4) * 7) * sin((u - 2.4) * 17) * 0.04 : 0;
  const over = w * w * (2.2 - 1.2 * w) + bounce;
  const limp = ramp(1.6, 2.7, u);
  const b = p.body;
  const bow = 0.62 * knees * (1 - down) - 0.1 * cry + 0.02 * down;
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  const hz = -26 * U;
  b.rotation.set(bow, 0, side * 1.36 * over + 0.02 * sin(u * 30) * (1 - down));
  b.position.x += (side * -0.3 * over - b.position.x) * k;
  b.position.z += (STAG.chest[2] * U + hz * (1 - cos(bow)) - b.position.z) * k;
  ease(p.rump, 0.1 * knees * (1 - over), 0, side * 0.1 * over, k);
  const stands = STAG.chest[1] * U + hz * sin(bow) - 0.12 * knees;
  b.position.y = 0;
  const lies = under(root, (B.rest ||= [...restsOn(b, p.rump), ...W.legs.map((L) => [L.hip, 0, 0, 0, 5.4 * U])]));
  b.position.y = max(lies, lerp(stands, lies, down));

  // His neck goes down in front of him, held up by the points of his crown; on his side it lies along the ground, and one antler holds his head.
  p.neck.rotation.x += B.prop || 0;
  // (He turns it as he begins to go over: left until he lands, the crown would be flung up again off the floor.)
  const first = ramp(1.5, 2.15, u);
  const laid = (g, up, bent, [x, y, z]) => ease(g, lerp(up * cry + bent * knees, x, first), side * y * first, side * z * first, k);
  laid(p.neck, -0.36, 0.5, LAID.neck);
  laid(p.nape, -0.2, 0.3, LAID.nape);
  B.nod = lerp(B.nod ?? p.head.rotation.x, lerp(-0.7 * cry, LAID.head[0], first), k);
  p.head.rotation.set(B.nod, lerp(p.head.rotation.y, side * LAID.head[1] * first, k), lerp(p.head.rotation.z, side * LAID.head[2] * first, k));
  const points = (B.points ||= crownOf(p));
  B.prop = 0;
  for (let n = 0; n < 12; n++) {
    const deep = under(root, points) * (1 - over);
    if (deep < 0.01) break;
    p.neck.rotation.x -= deep * 0.25;
    B.prop += deep * 0.25;
  }
  ease(p.jaw, 0.6 * cry + 0.24 * limp, 0, 0, k);
  p.ears.forEach((e) => ease(e, -0.5 * cry - 0.2 * limp, e.side * 0.5, -e.side * (1.1 + 0.4 * limp), k));
  ease(p.disc, clamp(-(b.rotation.x + p.neck.rotation.x), -1.2, 0.1), 0, side * -0.3 * over, k);
  // The pall is crushed flat under the side he lies on, and hangs from the other.
  p.pall.forEach((g) => ease(g, 0, 0, g.side * (g.side === side ? 0.1 : -0.34) * over + 0.06 * sin(u * 9) * (1 - limp), k));
  ease(p.tail, 0.8 * cry, 0, side * -0.3 * over, k);
  p.blaze.forEach((g) => { g.visible = false; });
  p.fire.color.setScalar(max(0.05, 1.5 * (1 - ramp(1.6, 3, u)) * (0.8 + 0.2 * sin(u * 26))));
  hang(m, dt, B);

  const out = ramp(1.65, 2.4, u);
  W.legs.forEach((L, i) => {
    const hind = i > 1;
    const left = i & 1 ? -1 : 1;
    // Folding under him as a deer lies down, then out along the ground from under his side.
    const mine = hind ? ramp(1 + (i & 1) * 0.08, 1.6, u) : ramp(0.35 + (i & 1) * 0.12, 0.95, u);
    const kick = sin(u * 9 + i * 1.7) * 0.12 * (1 - ramp(2.3, 3, u)) * out;
    // Until it gives, a leg stands where it stood.
    poseFoot(m.model, i);
    const to = (j, fold, lie, z = 0) => j.rotation.set(lerp(lerp(j.rotation.x, fold, mine), lie, out), 0, lerp(lerp(j.rotation.z, z * left, mine), 0, out));
    to(L.hip, hind ? -1.25 : lerp(-0.45, -1.3, down), (hind ? -0.1 : -0.3) + kick, 0.12);
    to(L.knee, hind ? 2.55 : lerp(1.6, 2.75, down), (hind ? 0.8 : 0.5) - kick);
    to(L.foot, hind ? -2.7 : 0.5, hind ? -0.5 : 0.3);
    if (L.toes) to(L.toes, 0, 0.3);
  });
  // What he has folded under him bears him up until he is on his side; there each leg lies on the ground or on the other.
  const limbs = (B.limbs ||= W.legs.map((L) => restsOn(L.hip, L.knee, L.foot, ...(L.toes ? [L.toes] : [])).filter(([g, , y]) => g !== L.hip || y < -9 * U)));
  b.position.y += under(root, limbs.flat()) * (1 - out);
  W.legs.forEach((L, i) => {
    for (let n = 0; n < 12; n++) {
      const deep = under(root, limbs[i]);
      if (deep < 0.01) break;
      L.hip.rotation.z += side * min(0.16, deep * 0.4) * out;
    }
  });
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/barrowAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, lookSm }) {
  const doing = poseMorrowgaunt(m, dt, { t, hk, look: lookSm });
  tickGhosts(m, dt);
  haunt(m, doing);
  if (/wind$/.test(m.state || '')) {
    // Kept faint: on the peat-black hide any more reads as a green beast rather than a black one.
    const pulse = 0.02 + sin(t * 22) * 0.008;
    m.model.mat.emissive.setRGB(pulse * 0.3, pulse, pulse * 0.6);
  } else if (doing.enraged) {
    const pulse = 0.008 + sin(t * 6) * 0.004;
    m.model.mat.emissive.setRGB(pulse * 0.3, pulse, pulse * 0.6);
  }
  return { rootY: 0, level: true };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  tickGhosts(m, dt);
  fallMorrowgaunt(m, dt, u, side);
  const g = m.game;
  const B = m.stag;
  const falls = (key, at, hard) => {
    if (B[key] || u < at) return;
    B[key] = true;
    try {
      shock(g, m.x, m.y, m.z, PEAT, 4 + 4 * hard);
      if (hard > 0.8) {
        scatter(g, m.x, m.y + 1.2, m.z, [PEAT, MORROW.bone, ...FIRE], 36, 8, 0.2, 1.1, 6, 3);
        g.vfx?.ring?.(m.x, m.y + 0.15, m.z, { color: MORROW.fire, r0: 1, r1: 11, life: 0.8, thick: 0.3, gain: 1 });
        g.punch?.(0.4);
      }
      g.shake(0.3 + 0.5 * hard);
    } catch { /* node tests stub fx */ }
  };
  falls('knelt', 0.95, 0.4);
  falls('settled', 1.7, 0.4);
  falls('rolled', 2.4, 1);
  for (const { R } of monsterEvents(m, 'soul', 30, u > 1.5)) {
    try {
      g.fx.burst(m.x + (R() - 0.5) * 3, m.y + 1.4 + R() * 3, m.z + (R() - 0.5) * 3, [...FIRE, MORROW.mist], 2, 1.4, 0.2, 1, -3, 1);
    } catch { /* node tests stub fx */ }
  }
  const k = dissolve(3.2, 1, FX.death, 9);
  o.scale.setScalar(bs * (1 - k * k));
}
