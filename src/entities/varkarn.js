import * as THREE from 'three';
import { VARKARN_RAGE, VARKARN_SKILLS } from '../data/varkarn.js';
import { VARKARN, hingeOf, spineRootOf, varkarnForm } from './varkarnForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowTime, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, ownPhase } from './monsterDice.js';
import { scatter, shock } from './impactFx.js';
import { FX } from './varkarnAI.js';

/**
 * Varkarn the Unbreakable: how his pieces (src/entities/varkarnForm.js) hang together, and how he goes. He walks on two sets
 * of three legs, each foot set down and left where it is until its turn comes, and the weight of him rolls over them. His
 * trunk is seven links that come after one another like a rope; his plates lift when he is roused, with the amber glowing
 * between them, and clap shut when he is struck.
 *
 * Gore: the tusks go down to the sand and come up through whatever is there. Trunk: he winds himself back and goes right
 * round, stamping, with the trunk flung out ahead of him. Charge: he scrapes the floor, rolls up his trunk, and goes. Quake: he
 * stands up on his hind legs, bellows, and comes down. His spines he shakes loose and throws, and they grow again. Left alone
 * he blows sand over his back, smells the air, rubs his tusks on the floor, or shakes himself till he rattles.
 */
const U = 0.05;
/** How much bigger than his model he is drawn. */
export const VARKARN_SCALE = 2;
const TAU = Math.PI * 2;
const { sin, cos, max, min, abs, floor, exp } = Math;
const NEVER = { test: () => false };
/** When his legs are at something other than going somewhere: his charge is a run. */
const AT_IT = /wind|gore|trunk|quake|spinerain|attack|recover/;
const DUST = 0xc9a86a;

export function buildVarkarn() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true });
  const { mat, joint } = hangForm(varkarnForm(), U, undefined, fire);
  const root = new THREE.Group();
  const V = VARKARN;
  const from = (at, base, side = 1) => at.map((v, i) => (v - base[i]) * (i ? 1 : side));
  const pairOf = (parent, id, base) => [1, -1].map((side) => Object.assign(joint(parent, from(V[id], base, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const body = joint(root, V.body, 'body');
  const plates = V.plates.map((_, i) => joint(body, from(hingeOf(i), V.body), `plate${i}`));
  const spines = plates.map((p, i) => joint(p, from(spineRootOf(i), hingeOf(i)), `spines${i}`));
  const neck = joint(body, from(V.neck, V.body), 'neck');
  const head = joint(neck, from(V.head, V.neck), 'head');
  const jaw = joint(head, from(V.jaw, V.head), 'jaw');
  const tusks = pairOf(head, 'tusk', V.head);
  const ears = pairOf(head, 'ear', V.head);
  const trunk = [];
  V.links.forEach((_, i) => trunk.push(joint(i ? trunk[i - 1] : head, i ? [0, -V.links[i - 1], 0] : from(V.trunk, V.head), `link${i}`)));
  const tail = joint(body, from(V.tail, V.body), 'tail');
  const tuft = joint(tail, [0, -V.tuft, 0], 'tuft');
  const legs = V.legs.flatMap((l, i) => [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(body, from(l.hip, V.body.map((v, k) => (k ? v : 0)), side), `thigh${s}${i}`);
    const knee = joint(hip, [0, -l.upper, 0], `shin${s}${i}`);
    return { hip, knee, foot: joint(knee, [0, -l.lower, 0], `foot${s}`), bend: 1, wide: 0.8, sole: V.sole * U, toe: 0.3, heel: 0.3 };
  }));
  const model = {
    root, body, mat, tris: varkarnForm().tris,
    parts: {
      body, plates, spines, neck, head, jaw, tusks, ears, trunk, tail, tuft, fire, legs: legs.map((l) => l.hip),
      strikers: [...tusks.map((node) => ({ node, kind: 'claw' })), { node: trunk[trunk.length - 1], kind: 'tail' }],
    },
  };
  giveFeet(model, { legs, lift: 0.17, soft: 0.02, stride: 0.76, stay: [0.66, 0.54], heels: false, roll: 0.45, ball: 1, busy: AT_IT, air: NEVER, give: 1.25, round: 0.8 });
  model.walk.legs.forEach((L, i) => {
    L.rest.set((i & 1 ? -1 : 1) * V.legs[i >> 1].hip[0] * U, V.sole * U, V.legs[i >> 1].hip[2] * U);
    poseFoot(model, i);
  });
  carry(model, new Array(5).fill(0));
  trunk.forEach((g, i) => g.rotation.set(REST[i], 0, 0));
  tail.rotation.x = 0.34;
  return model;
}

/** Its plates raised by so much each (0 shut, 1 on end), turning about their front edges. */
function carry(model, up) {
  model.parts.plates.forEach((g, i) => {
    g.rotation.x = up[i] * (i ? 0.17 : 0.07);
    g.position.y = (hingeOf(i)[1] - VARKARN.body[1] + up[i] * (i ? 1 : 0.6)) * U;
  });
}

/** How far his feet have let him down below his pose (src/entities/footfall.js). */
const sunk = (m) => (m.dead ? 0 : (m.model.walk.drop || 0) / (m.obj?.scale?.y || VARKARN_SCALE));

/* ------------------------------------------------------------ his trunk ------------------------------------------------------------ */

/** How each link hangs from the one above it, and what each way of moving the trunk does to it (radians, less than 0 forward). */
const REST = [-0.62, 0.14, 0.2, 0.14, -0.14, -0.46, -0.7];
const LIFT = [0.52, 0.26, 0.14, 0.08, 0, 0, 0];
const ROLL = [0, 0.08, 0.18, 0.36, 0.52, 0.62, 0.66];
const SWING = [0.16, 0.18, 0.2, 0.18, 0.14, 0.1, 0.06];
const TIPS = (trunk) => trunk.map((g, i) => [g, 0, -VARKARN.links[i] * U, 0, [5.3, 4.7, 4.15, 3.6, 3.1, 2.6, 2.7][i] * U]);

/**
 * The trunk: `lift` raises the whole of it forward, `roll` rolls up the end of it, `swing` takes it to his left; `wave` runs
 * down it. Each link is on a spring of its own, looser toward the end, so that what the root does reaches the tip late.
 */
function moveTrunk(m, dt, B, { lift, roll, swing, wave, at, stiff }) {
  const { trunk } = m.model.parts;
  trunk.forEach((g, i) => {
    const s = (B.links[i] ||= [{ x: REST[i], v: 0 }, { x: 0, v: 0 }]);
    const k = stiff * (1 - i * 0.07);
    const damp = 1.5 * Math.sqrt(k);
    const run = sin(at - i * 0.62);
    g.rotation.set(
      spring(s[0], REST[i] - lift * LIFT[i] - roll * ROLL[i] + wave * run * (0.4 + i * 0.16), k, damp, dt), 0,
      spring(s[1], swing * SWING[i] + wave * sin(at * 0.63 - i * 0.55 + 1) * (0.3 + i * 0.14), k, damp, dt),
    );
  });
  // It lies along the floor sooner than go through it.
  const balls = (B.tips ||= TIPS(trunk));
  for (let n = 0; n < 5; n++) {
    const deep = under(m.model.root, balls, 0.02 + sunk(m));
    if (deep < 0.004) break;
    for (let i = 1; i < 6; i++) trunk[i].rotation.x -= min(0.12, deep * 0.5);
  }
}

/* ------------------------------------------------------------ his attacks ------------------------------------------------------------ */

/* What he does with his body in a blow, in the blow's own time (0 as it lands; before that, by the share of a windup of 0.55 s).
   low, fwd (metres of the model), pitch (about his hind feet, nose down), rear (0 to 1, up on his hind legs), neck and nod (nose down),
   yaw, turn (neck and head), roll, jaw, ears (0 folded, 1 spread, below 0 laid back), up (his plates), lift, curl and swing (the trunk), paw, shake. */
const GORE = [
  [-0.55, {}],
  [-0.24, { low: 0.16, fwd: -0.22, pitch: 0.05, neck: 0.16, nod: 0.12, lift: 0.5, curl: 1, ears: -0.6, up: 0.5 }, 'out'],
  [-0.1, { low: 0.2, fwd: -0.28, pitch: 0.06, neck: 0.17, nod: 0.13, lift: 0.5, curl: 1.1, ears: -0.8, up: 0.7, shake: 0.2 }],
  [0, { low: 0.16, fwd: 0.22, pitch: 0.05, neck: 0.08, nod: 0.06, lift: 0.7, curl: 0.9, ears: -0.8, up: 0.3 }, 'in'],
  [0.13, { fwd: 0.34, pitch: -0.07, neck: -0.19, nod: -0.34, lift: 1.4, curl: 0.4, ears: 0.3, jaw: 0.4, roll: 0.05 }, 'out'],
  [0.42, { fwd: 0.2, pitch: -0.03, neck: -0.13, nod: -0.23, lift: 1, curl: 0.4, ears: 0.6, jaw: 0.3 }],
  [0.8, { low: 0.06, neck: 0.03 }, 'io'],
  [1.15, {}],
];
const TRUNK = [
  [-0.55, {}],
  [-0.26, { low: 0.14, fwd: -0.1, yaw: -0.16, turn: -0.42, lift: 1, curl: -0.2, swing: -1.2, ears: 0.5, up: 0.4 }, 'out'],
  [-0.08, { low: 0.2, fwd: -0.33, yaw: -0.22, neck: 0.07, nod: 0.13, turn: -0.56, lift: 1.1, curl: -0.4, swing: -1.7, ears: 0.6, up: 0.7 }],
  [0.02, { low: 0.16, fwd: -0.33, neck: 0.08, nod: 0.12, turn: 0.1, lift: 1.14, curl: -1.1, swing: -0.9, ears: 0.8, up: 0.4 }, 'in'],
  [0.3, { low: 0.14, fwd: -0.35, neck: 0.12, nod: 0.08, turn: 0.4, lift: 1.04, curl: -1.34, swing: 0.5, ears: 0.8, up: 0.5, roll: 0.05 }],
  [0.62, { low: 0.16, fwd: -0.33, neck: 0.04, nod: 0.12, turn: 0.42, lift: 1.02, curl: -0.76, swing: 1.6, ears: 0.6, up: 0.3 }, 'out'],
  [0.86, { low: 0.08, turn: 0.1, lift: 0.4, swing: 0.6 }],
  [1.2, {}],
];
const CHARGE = [
  [-0.55, {}],
  [-0.42, { low: 0.06, fwd: -0.1, neck: 0.12, nod: 0.02, lift: 0.8, curl: 1.5, ears: 0.8, up: 0.4, paw: 1 }, 'out'],
  [-0.15, { low: 0.1, fwd: -0.14, neck: 0.15, nod: 0.04, lift: 0.8, curl: 1.8, ears: -0.4, up: 0.8, paw: 1 }],
  [-0.05, { low: 0.26, fwd: -0.4, pitch: 0.02, neck: 0.12, nod: 0.02, lift: 0.8, curl: 1.8, ears: -1, up: 1, shake: 0.3 }, 'out'],
  [0.05, { low: 0.14, fwd: 0.2, pitch: 0.03, neck: 0.09, nod: -0.03, lift: 0.8, curl: 1.8, ears: -1, up: 0.5 }, 'in'],
  [0.5, { low: 0.12, fwd: 0.2, pitch: 0.03, neck: 0.09, nod: -0.03, lift: 0.8, curl: 1.8, ears: -1, up: 0.5 }],
  [0.68, { low: 0.24, fwd: 0.1, pitch: 0.02, neck: -0.2, nod: -0.4, lift: 1.5, curl: 0.5, ears: 0.5, jaw: 0.4, up: 0.8 }, 'out'],
  [1, { low: 0.12, neck: -0.05, nod: -0.1, lift: 0.4, up: 0.2 }],
  [1.35, {}],
];
const QUAKE = [
  [-0.55, {}],
  [-0.42, { low: 0.3, fwd: 0.06, pitch: 0.06, neck: 0.1, nod: 0.1, lift: 0.2, ears: -0.4, up: 0.3 }, 'out'],
  [-0.2, { rear: 1, neck: -0.16, nod: -0.1, lift: 2.3, curl: 0.6, jaw: 1, ears: 1, up: 1 }, 'out'],
  [-0.07, { rear: 1.05, neck: -0.2, nod: -0.16, lift: 2.5, curl: 0.8, jaw: 1, ears: 1, up: 1, shake: 0.25 }],
  [0, { low: 0.2, neck: 0.1, nod: 0.02, lift: 1.4, curl: 0.4, jaw: 0.3, ears: 0.4, up: 0.2 }, 'in'],
  [0.12, { low: 0.42, pitch: 0.05, neck: 0.15, nod: 0.12, lift: 0.8, curl: 0.6, ears: -0.7 }, 'out'],
  [0.34, { low: 0.12, pitch: -0.01, neck: 0.06, nod: 0, lift: 0.4, up: 0.5 }],
  [0.6, { low: 0.2, neck: 0.1, nod: 0.06 }],
  [1.25, {}],
];
const RAIN = [
  [-0.55, {}],
  [-0.34, { low: 0.32, neck: 0.12, nod: 0.1, lift: 0.6, curl: 1, ears: -0.6, up: 0.8, shake: 0.5 }, 'out'],
  [-0.04, { low: 0.4, neck: 0.14, nod: 0.12, lift: 0.6, curl: 1.2, ears: -0.8, up: 1, shake: 1.1 }],
  [0.12, { rear: 0.36, low: -0.06, neck: -0.16, nod: -0.36, lift: 1.9, curl: 0.4, jaw: 0.8, ears: 1, up: 0.5 }, 'out'],
  [0.36, { low: 0.34, pitch: 0.04, neck: 0.1, nod: 0.06, lift: 0.6, curl: 0.5, ears: 0, up: 0.2 }, 'in'],
  [0.7, { low: 0.08, neck: -0.05, nod: -0.12, lift: 0.7, up: 0.2, shake: 0.2 }],
  [1.5, {}],
];
const ACTS = { gore: GORE, trunk: TRUNK, charge: CHARGE, quake: QUAKE };

/** Which way round he goes with his trunk: 1 to his left, -1 to his right. The same on every screen. */
export const wayRound = (m) => (monsterDice(m, 'round', m.blow?.n || 0)() < 0.5 ? 1 : -1);
/** What he is doing, how far into it and how long it winds up: { act, name, s, wind, side } or null. */
export function blowOf(m) {
  const c = m.special;
  if (c) return { act: RAIN, name: 'spinerain', s: c.s, wind: c.wind, side: 1, whole: c.broken ? max(0, 1 - c.gone / 0.35) : 1 };
  const b = worldBlow(m);
  if (b) return ACTS[b.name] ? { act: ACTS[b.name], name: b.name, s: blowTime(m), wind: b.wind, side: wayRound(m), whole: 1 } : null;
  // Where no server runs him he keeps his own times (src/entities/varkarnAI.js).
  const st = m.state || '';
  const name = st === 'recover' ? m.atk : st.replace(/wind$/, '');
  const S = VARKARN_SKILLS[name];
  if (!S) return null;
  const wind = S.wind / (m.enraged ? VARKARN_RAGE : 1);
  return { act: ACTS[name], name, s: st === 'recover' ? S.strike + m.t : st.endsWith('wind') ? m.t - wind : m.t, wind, side: 1, whole: 1 };
}

/** How far round he has gone at `s` in his trunk's sweep, 0 to 1. */
const roundAt = (s) => ramp(-0.1, 0.62, s);

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

/* What he does with himself when there is nobody about, second by second. */
const HABITS = [
  ['dust', 0.32, [
    [0.4, {}], [1.5, { low: 0.06, neck: 0.1, nod: 0.1, lift: -0.2, curl: 0.5 }], [2.1, { low: 0.06, neck: 0.1, nod: 0.1, lift: -0.1, curl: 1.3, swing: 0.3 }],
    [3, { neck: -0.12, nod: -0.24, lift: 2.6, curl: 0.9, ears: 0.6 }], [3.4, { neck: -0.16, nod: -0.32, lift: 3.1, curl: 1.3, ears: 0.8, up: 0.5, blow: 1 }, 'out'],
    [4.1, { neck: -0.14, nod: -0.28, lift: 2.9, curl: 1.1, ears: 0.2, up: 0.3 }], [5.4, {}],
  ]],
  ['smell', 0.58, [
    [0.4, {}], [1.6, { neck: -0.1, nod: -0.16, lift: 1.7, curl: 1, ears: 0.7 }], [2.8, { neck: -0.1, nod: -0.16, turn: 0.3, lift: 1.8, curl: 0.8, swing: 0.7, ears: 0.9 }],
    [4.2, { neck: -0.1, nod: -0.16, turn: -0.3, lift: 1.8, curl: 1.1, swing: -0.7, ears: 0.9 }], [5.2, { neck: -0.06, nod: -0.1, lift: 1.2, curl: 0.8, ears: 0.4 }], [6.4, {}],
  ]],
  ['rub', 0.78, [
    [0.4, {}], [1.5, { low: 0.12, neck: 0.15, nod: 0.12, lift: 0.7, curl: 1.4, rub: 1 }], [4.6, { low: 0.12, neck: 0.15, nod: 0.12, lift: 0.7, curl: 1.4, rub: 1 }], [5.8, {}],
  ]],
  ['shake', 0.93, [
    [0.3, {}], [0.7, { low: 0.1, neck: 0.04, up: 0.2 }], [1, { low: 0.08, neck: 0.02, up: 0.6, shake: 1 }], [2, { low: 0.06, up: 0.6, shake: 0.9, ears: 0.6 }], [2.6, { up: 0.1 }], [3, {}],
  ]],
];
const EVERY = 10;

/** The lowest and the furthest of a tusk, from its root: x (outward), y, z, and how thick it is there. */
const TUSK_POINTS = [[11, -17.9, 16.4, 3.2], [14.4, -20.9, 25, 2.6], [13.2, -17.9, 33.4, 2], [7.6, -11.1, 38.4, 1.2]];

/** His pose this frame. Returns how far he has turned about himself. */
export function poseVarkarn(m, dt, { t, hk = 0, look = 0 }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.vark ||= { calm: 1, P: {}, links: [], up: [0, 1, 2, 3, 4].map(() => ({ x: 0, v: 0 })), sway: { x: 0, v: 0 }, ear: [{ x: 0, v: 0 }, { x: 0, v: 0 }], tail: [{ x: 0, v: 0 }, { x: 0.34, v: 0 }], shed: 9, jolt: 0, grow: 9 });
  const C = carriage(m, dt, { t, look, breaths: 1 + 0.5 * (B.rage || 0), every: 4.4 });
  const { pace, run, a } = C;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const hit = blowOf(m);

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
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  B.rage = (B.rage || 0) + ((m.hp < m.maxHp / 2 ? 1 : 0) - (B.rage || 0)) * soon(dt, 2);
  B.jolt = max(hk, B.jolt - dt * 2.4);
  const quick = soon(dt, hit ? 34 : 9);
  const shake = v('shake') * sin(t * 47);
  const rub = v('rub') * sin(t * 2.6);

  /* His body, tipped about his hind feet when he rears or bows. */
  const rear = v('rear');
  const tip = v('pitch') - 0.6 * rear;
  const low = v('low') + pace * (0.05 + 0.1 * min(1, abs(m.yawRate || 0))) + 0.05 * run + hk * 0.1 + rear * 0.02;
  const b = p.body;
  const [hy, hz] = [-5 * U, -26 * U];
  const rate = soon(dt, hit ? 40 : 14);
  const to = [
    -C.roll * 1.1 + v('shake') * sin(t * 47 + 1) * 0.02,
    VARKARN.body[1] * U + hy - (hy * cos(tip) - hz * sin(tip)) - low + C.rise * 0.7 + C.breath * 0.012,
    VARKARN.body[2] * U + hz - (hy * sin(tip) + hz * cos(tip)) + v('fwd') + rub * 0.03,
  ];
  b.position.x += (to[0] - b.position.x) * rate;
  b.position.y += (to[1] - b.position.y) * rate;
  b.position.z += (to[2] - b.position.z) * rate;
  ease(b, tip + C.pitch * 0.7 - hk * 0.03, v('yaw') * side + C.yaw0 * 0.8, C.roll * 0.9 + v('roll') * side + shake * 0.05, rate);

  /* His neck and head come after the turn of him, and nod to each step. */
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.16, -0.3, 0.3), 30, 7, dt);
  const turn = v('turn') * side;
  ease(p.neck, v('neck') + C.nod * 0.6 - C.pitch * 0.3 + 0.03 + 0.04 * run - hk * 0.1 + C.breath * 0.008, turn * 0.45 + sway * 0.6 + C.yaw * 0.3 - C.yaw0 * 0.5 + rub * 0.1, shake * 0.02, quick);
  ease(p.head, v('nod') + C.nod * 0.7 - C.high * 0.07 - hk * 0.16 + rub * 0.03, turn * 0.55 + sway * 0.5 + C.yaw * 0.45 + rub * 0.16, C.tilt * 0.7 - shake * 0.05 + rub * 0.14 - C.roll * 0.6, quick);
  // His tusks skim the floor. They do not go through it.
  const points = (B.points ||= TUSK_POINTS.flatMap((q) => p.tusks.map((g) => [g, g.side * q[0] * U, q[1] * U, q[2] * U, q[3] * U])));
  // (Going down fast as he sets off, he will be lower yet by the time this is seen.)
  const fell = sunk(m);
  const deeper = fell + 1.6 * clamp(fell - (B.fell ?? fell), 0, 0.15);
  B.fell = fell;
  for (let n = 0; n < 3; n++) {
    const deep = under(root, points, 0.03 + deeper);
    if (deep < 0.004) break;
    p.head.rotation.x -= min(0.2, deep * 0.62);
  }
  const chew = B.calm * max(0, sin(t * 0.7 + ownPhase(m))) * 0.12 * (0.5 + 0.5 * sin(t * 3.4));
  ease(p.jaw, 0.42 * v('jaw') + chew + 0.05 * (C.breath + 1) * C.tired + hk * 0.2, 0, 0, soon(dt, hit ? 26 : 10));

  /* His ears fan him, spread to frighten and lie back to fight. */
  p.ears.forEach((e, i) => {
    const fan = 0.18 + 0.13 * sin(t * 1.5 + i * 0.5 + ownPhase(m)) * (1 - run) + C.ears[i] * 0.2 + pace * 0.1 * sin(2 * a + i);
    const out = spring(B.ear[i], fan + v('ears') * 0.95 + 0.24 * B.rage * (1 - B.calm) - hk * 0.3 + v('shake') * 0.3 * sin(t * 31 + i * 2), hit ? 160 : 60, hit ? 15 : 8, dt);
    e.rotation.set(-0.06 * out, -e.side * clamp(out, -0.22, 1.35), e.side * 0.1 * clamp(out, 0, 1));
  });

  /* His trunk. */
  const hang = pace * (0.05 + 0.03 * run);
  moveTrunk(m, dt, B, {
    lift: v('lift') + hk * 0.5 + 0.35 * run + C.pitch * 2 + (v('neck') + v('nod')) * 0.9 + min(0, tip) * -0.6,
    roll: v('curl') + 0.25 * run + (calm ? 0.24 * sin(t * 0.6 + ownPhase(m)) : 0.22),
    swing: v('swing') * side - sway * 1.2 - C.yaw0 * 3 + C.yaw * 0.3,
    wave: 0.05 + hang + 0.03 * v('shake'),
    at: t * 1.3 + (pace > 0.05 ? a : 0),
    stiff: hit ? 520 : 70,
  });
  const tail = spring(B.tail[0], 0.22 * sin(t * 1.9 + 1) * (0.4 + 0.6 * max(0, sin(t * 0.43))) + pace * 0.14 * sin(a) + shake * 0.4, 50, 6, dt);
  const cock = spring(B.tail[1], 0.34 + 0.5 * max(run, abs(rear)) + (hit ? 0.5 * v('up') : 0) + 0.3 * hk, 60, 8, dt);
  p.tail.rotation.set(cock, 0, tail);
  p.tuft.rotation.set(-0.2 * cock + 0.1 * sin(t * 1.9), 0, tail * 1.6);

  /* His plates: they work on one another as he goes, stand when he is roused, clap to when he is struck, and grow again from his neck to his tail. */
  if (B.hp != null && m.hp > B.hp + 0.01) B.grow = B.grow > 1.4 ? 0 : B.grow;
  B.hp = m.hp;
  B.grow += dt;
  const flick = B.jolt * 0.5 * abs(sin(B.jolt * 9));
  const raised = B.up.map((s, i) => {
    const step = pace * lerp(0.1, 0.22, run) * max(0, sin(2 * a - i * 0.9));
    const wave = B.grow < 1.4 ? exp(-(((B.grow - 0.16 - i * 0.2) / 0.13) ** 2)) * 0.8 : 0;
    const want = max(v('up') + v('shake') * 0.22 * sin(t * 58 + i * 1.9), 0.3 * B.rage * (0.8 + 0.2 * C.breath), step, flick * (1 - i * 0.12), wave, 0.03 * (C.breath + 1));
    return clamp(spring(s, want, (hit ? 420 : 130) * (1 - i * 0.07), hit ? 24 : 16, dt), 0, 1.25);
  });
  carry(m.model, raised);
  // The amber burns up between them.
  const stoked = hit ? ramp(-hit.wind, -0.06, hit.s) * (1 - ramp(0.1, 0.7, hit.s)) : 0;
  const pulse = B.grow < 1.4 ? 0.5 * sin((B.grow / 1.4) * Math.PI) : 0;
  p.fire.color.setScalar(0.84 + 0.1 * sin(t * 1.4 + ownPhase(m)) + 0.3 * B.rage + 0.42 * stoked * hit?.whole + pulse || 0.84);

  /* The spines he has thrown grow back, from his shoulders to his tail. */
  if (name === 'spinerain' && !m.special.broken && hit.s >= 0.02 && B.cast !== m.special.n) {
    B.cast = m.special.n;
    B.shed = hit.s;
  }
  B.shed += dt;
  p.spines.forEach((g, i) => g.scale.setScalar(B.shed < 0.02 ? 1 : lerp(0.62, 1, ramp(0.9 + 0.16 * i, 1.6 + 0.16 * i, B.shed) + 0.12 * sin(clamp((B.shed - 1.5 - 0.16 * i) / 0.4, 0, 1) * Math.PI))));

  /* His legs. */
  let spin = 0;
  const about = name === 'trunk' && B.whole ? roundAt(hit.s) : 0;
  const going = about > 0 && about < 1;
  if (going) spin = side * about * TAU;
  W.legs.forEach((L, i) => {
    const row = i >> 1;
    const left = i & 1 ? -1 : 1;
    L.held = 0;
    let [x, y, z] = [0, 0, 0];
    let bent = 0;
    if (going) {
      // Round he goes: a set at a time stands while the rest of him turns over it, and then steps on ahead.
      const step = TAU / 10;
      const at = (about * TAU) / (2 * step) + (((row + i) & 1) ? 0.5 : 0);
      const f = at - floor(at);
      const psi = side * step * (f < 0.5 ? 0.5 - 2 * f : -0.5 + 2 * (f - 0.5));
      const [rx, rz] = [L.rest.x, L.rest.z];
      x = rx * cos(psi) + rz * sin(psi) - rx;
      z = rz * cos(psi) - rx * sin(psi) - rz;
      y = f > 0.5 ? sin((f - 0.5) * TAU) * 0.2 : 0;
      L.held = min(1, ramp(0, 0.05, about) , 1 - ramp(0.95, 1, about));
    } else if (row < 2 && rear > 0.02) {
      // Up off the floor: the forefeet drawn in and treading the air, the middle ones hanging.
      const far = (VARKARN.legs[row].hip[2] - VARKARN.legs[2].hip[2]) * U;
      L.held = ramp(0.02, 0.12, rear);
      const tread = sin(t * 7.5 + (left > 0 ? 0 : Math.PI));
      y = far * sin(0.6 * rear) + (row ? 0.1 : 0.42 + 0.12 * tread) * rear;
      z = far * (cos(0.6 * rear) - 1) + (row ? -0.02 : 0.34 + 0.12 * tread) * rear;
      bent = row ? 0.2 : 0.7;
    } else if (i === 0 && v('paw') > 0.02) {
      const s = t * 7.4;
      L.held = ramp(0.05, 0.4, v('paw'));
      y = (0.1 + max(0, cos(s)) * 0.2) * v('paw');
      z = (0.12 + sin(s) * 0.34) * v('paw');
      bent = 0.3 * max(0, cos(s));
      if (sin(s) < -0.9 && !B.scraped) m.game?.fx?.dust?.(m.x + sin(m.yaw || 0) * 1.6 + cos(m.yaw || 0) * 1.5, m.y, m.z + cos(m.yaw || 0) * 1.6 - sin(m.yaw || 0) * 1.5, 3, 1.2, DUST);
      B.scraped = sin(s) < -0.9;
    }
    poseFoot(m.model, i, x, y, z, bent);
  });

  /* The floor feels him. */
  const beat = floor((a / Math.PI) * 2);
  if (pace > 0.4 && beat !== B.beat) m.game?.fx?.dust?.(m.x + (beat & 1 ? 1 : -1) * cos(m.yaw || 0) * 1.6, m.y, m.z - (beat & 1 ? 1 : -1) * sin(m.yaw || 0) * 1.6, run > 0.5 ? 4 : 2, run > 0.5 ? 1.8 : 1.1, DUST);
  B.beat = beat;
  if (v('blow') > 0.4 && !B.blew) {
    B.blew = true;
    m.game?.fx?.dust?.(m.x - sin(m.yaw || 0) * 0.6, m.y + 7.4, m.z - cos(m.yaw || 0) * 0.6, 9, 2.4, DUST);
  } else if (v('blow') < 0.1) B.blew = false;
  return spin;
}

/* ------------------------------------------------------------ his fall ------------------------------------------------------------ */

/** The points of a piece that reach furthest each way: what it can come to rest on. */
const REACH = new Map();
const WAYS = Array.from({ length: 24 }, (_, i) => { const a = (i % 12) * (Math.PI / 6); const f = i < 12 ? 0.5 : -0.5; return [sin(a), cos(a), f]; });
function reachOf(geo) {
  if (!REACH.has(geo)) {
    const p = geo.attributes.position;
    const best = WAYS.map(() => [-Infinity, 0]);
    for (let i = 0; i < p.count; i++) WAYS.forEach(([x, y, z], k) => { const d = p.getX(i) * x + p.getY(i) * y + p.getZ(i) * z; if (d > best[k][0]) best[k] = [d, i]; });
    REACH.set(geo, [...new Set(best.map(([, i]) => i))].map((i) => [p.getX(i), p.getY(i), p.getZ(i)]));
  }
  return REACH.get(geo);
}
const restsOn = (...joints) => joints.flatMap((g) => g.children.filter((o) => o.isMesh).flatMap((o) => reachOf(o.geometry).map(([x, y, z]) => [g, x, y, z, 0])));

/** Struck down: he bellows; his forelegs go, and then the rest of them; he settles on his belly, and rolls slowly over on his side. */
export function fallVarkarn(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.vark ||= { links: [], up: [0, 1, 2, 3, 4].map(() => ({ x: 0, v: 0 })) });
  const k = soon(dt, 10);
  const cry = ramp(0, 0.24, u) * (1 - ramp(0.5, 1, u));
  const knees = ramp(0.25, 0.8, u);
  const down = ramp(0.7, 1.3, u);
  const w = clamp((u - 1.25) / 0.75, 0, 1);
  const bounce = u > 2 ? exp(-(u - 2) * 7) * sin((u - 2) * 17) * 0.05 : 0;
  const over = w * w * (2.2 - 1.2 * w) + bounce;
  const limp = ramp(1.2, 2.3, u);
  const b = p.body;
  const bow = 0.3 * knees * (1 - down) + 0.02 * down - 0.05 * cry;
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  const [hy, hz] = [-5 * U, -26 * U];
  b.rotation.set(bow, 0, side * 1.32 * over + 0.02 * sin(u * 30) * (1 - down));
  b.position.x += (side * -0.2 * over - b.position.x) * k;
  b.position.z += (VARKARN.body[2] * U + hz - (hy * sin(bow) + hz * cos(bow)) - b.position.z) * k;
  const stands = VARKARN.body[1] * U + hy - (hy * cos(bow) - hz * sin(bow)) - 0.12 * knees;
  b.position.y = 0;
  const lies = under(root, (B.rest ||= restsOn(b, ...p.plates)));
  b.position.y = max(lies, lerp(stands, lies, down));

  ease(p.neck, -0.2 * cry - 0.04 * knees * (1 - down) + 0.1 * limp, side * 0.1 * over, 0, k);
  ease(p.head, -0.34 * cry + 0.16 * limp, 0, side * -0.12 * limp, k);
  ease(p.jaw, 0.42 * cry + 0.2 * limp, 0, 0, k);
  p.ears.forEach((e) => ease(e, 0, -e.side * (0.9 * cry + 0.1), 0, k));
  moveTrunk(m, dt, B, { lift: 2 * cry + 0.6 * knees * (1 - limp) + 0.3 * limp, roll: 0.5 * cry - 0.55 * limp, swing: -side * 0.8 * over, wave: 0.1 * (1 - limp), at: u * 6, stiff: limp > 0.5 ? 60 : 160 });
  p.tail.rotation.set(0.34 + 0.5 * cry - 0.2 * limp, 0, side * -0.3 * over);
  p.tuft.rotation.set(0, 0, 0);
  // They rattle as he shakes, stand as he goes down, and fall shut for the last time.
  carry(m.model, B.up.map((s, i) => clamp(spring(s, (0.9 * cry + 0.6 * ramp(1.7, 1.95, u) * (1 - ramp(2, 2.2 + i * 0.08, u))) * (0.8 + 0.2 * sin(u * 50 + i * 2)), 240, 18, dt), 0, 1.2)));
  p.spines.forEach((g) => g.scale.setScalar(1));
  p.fire.color.setScalar(max(0.1, 1.25 * (1 - ramp(1.3, 2.4, u)) * (0.86 + 0.14 * sin(u * 26))));

  W.legs.forEach((L, i) => {
    const row = i >> 1;
    const left = i & 1 ? -1 : 1;
    // Folding under him, then out along the floor from under his side.
    const mine = row === 0 ? knees : ramp(0.7 + 0.08 * row + (i & 1) * 0.06, 1.25 + 0.08 * row, u);
    const out = ramp(1.3, 2, u);
    const upper = left === side;
    const kick = sin(u * 11 + i * 1.7) * 0.12 * (1 - ramp(1.9, 2.5, u)) * out;
    ease(L.hip, lerp((row === 0 ? 0.5 : -1.15) * mine, (row === 2 ? 0.3 : -0.3) + kick, out), 0, lerp(left * 0.3 * mine, upper ? -side * 0.16 : side * 0.05, out), soon(dt, 14));
    ease(L.knee, lerp((row === 0 ? 1.5 : 2) * mine, 0.5 + 0.16 * row - kick, out), 0, 0, soon(dt, 14));
    ease(L.foot, lerp(0.3 * mine, 0.4, out), 0, 0, soon(dt, 14));
  });
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/hollowAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, lookSm }) {
  const spin = poseVarkarn(m, dt, { t, hk, look: lookSm });
  if (/wind$/.test(m.state || '')) {
    const pulse = 0.06 + sin(t * 24) * 0.03;
    m.model.mat.emissive.setRGB(pulse, pulse * 0.45, 0.01);
  }
  return { rootY: 0, level: true, spin };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  fallVarkarn(m, dt, u, side);
  const g = m.game;
  const B = m.vark;
  const falls = (key, at, hard) => {
    if (B[key] || u < at) return;
    B[key] = true;
    try {
      shock(g, m.x, m.y, m.z, DUST, 4 + 3 * hard);
      if (hard > 0.8) scatter(g, m.x, m.y + 0.8, m.z, FX.death, 30, 7, 0.18, 1, 8, 3);
      g.shake(0.3 + 0.4 * hard);
      if (hard > 0.8) g.punch?.(0.4);
    } catch { /* node tests stub fx */ }
  };
  falls('knelt', 0.72, 0.2);
  falls('settled', 1.24, 0.5);
  falls('rolled', 2, 1);
  const k = dissolve(2.9, 0.85, FX.death, 8);
  o.scale.setScalar(bs * (1 - k * k));
}
