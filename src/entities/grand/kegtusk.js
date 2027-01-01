import * as THREE from 'three';
import { carriage, clamp, ease, glance, ramp, soon, spring, under } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { placeOf } from '../fighterMoves.js';
import { giveFeet, poseFoot, settleFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { along } from './fighterBody.js';
import { KEGTUSK, KEGTUSK_U as U, kegtuskForm } from './kegtuskForm.js';
import { letFall } from './letFall.js';

/**
 * Kegtusk, the Powder Boar: how his pieces (src/entities/grand/kegtuskForm.js) hang together, and how he goes. He goes like a cart that is late:
 * his head low before him, his little feet going under all that, and the kegs knocking on his back. He never forgets what is tied to his tail.
 *
 *   tuskhook    down and to his right with his head, and through whoever is there and up
 *   powderrush  he scrapes the floor twice, puts his head down, and goes; there is no turning him, and he comes to a stand on all four
 *   kegspill    he shakes until the ropes give, and five of them roll off him; and he puts his head down and shuts his eyes
 *   fusespin    he sees the wick, and goes round after it, and the kegs go round with him
 *   stampfire   up on his haunches, and down
 *
 * Left alone he turns the floor over with his nose; looks round at the wick, and tries to walk away from it; goes to sleep on his feet, and
 * wakes; and shakes himself, and stands very still until he is sure that nothing is going to happen. At the end he goes down on his knees and
 * lies down, and the wick goes out; and it is the first time that it has, and he shuts his eyes.
 */
const { abs, cos, exp, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
const V = KEGTUSK;
const NEVER = { test: () => false };
/** When his legs are at something other than going somewhere: his rush is a run. */
const AT_IT = /wind|tuskhook|kegspill|fusespin|stampfire|recover/;
const SIDES = [1, -1];
const wrap = (a) => Math.atan2(sin(a), cos(a));

export function buildKegtusk() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const form = kegtuskForm();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const from = (at, base, side = 1, other = 1) => [at[0] * side - base[0] * other, at[1] - base[1], at[2] - base[2]];
  const pairOf = (parent, id, at, base) => SIDES.map((side, i) => Object.assign(joint(Array.isArray(parent) ? parent[i] : parent, from(at, base, side, side), /^(keg|lid)$/.test(id) ? id : `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const body = joint(root, V.body, 'body');
  const rump = joint(body, from(V.rump, V.body), 'rump');
  const neck = joint(body, from(V.neck, V.body), 'neck');
  const head = joint(neck, from(V.head, V.neck), 'head');
  const jaw = joint(head, from(V.jaw, V.head), 'jaw');
  const ring = joint(head, from(V.ring, V.head), 'ring');
  const ears = pairOf(head, 'ear', V.ear, V.head);
  const lids = pairOf(head, 'lid', V.lid, V.head);
  const arms = pairOf(body, 'arm', V.arm, V.body);
  const fores = pairOf(arms, 'fore', V.fore, V.arm);
  const hooves = pairOf(fores, 'hoof', V.hoof, V.fore);
  const thighs = pairOf(rump, 'thigh', V.thigh, V.rump);
  const shanks = pairOf(thighs, 'shank', V.shank, V.thigh);
  const hocks = pairOf(shanks, 'hock', V.hock, V.shank);
  const toes = pairOf(hocks, 'toes', V.toes, V.hock);
  // (Left, right; the lower pair, the upper pair, and the pair behind.)
  const kegs = V.kegs.flatMap((at) => pairOf(body, 'keg', at, V.body).map((g) => Object.assign(g, { lies: [0, at[3] * g.side, at[4] * g.side], at: g.position.clone() })));
  const tail = V.tail.reduce((all, at, i) => [...all, joint(i ? all[i - 1] : rump, from(at, i ? V.tail[i - 1] : V.rump), `tail${'ABC'[i]}`)], []);
  const wick = joint(tail[2], from(V.wick, V.tail[2]), 'wick');
  tail.push(wick);
  const end = joint(wick, [0, 6.6 - V.wick[1], 0.4]);
  const legs = [
    ...arms.map((hip, i) => ({ hip, knee: fores[i], foot: hooves[i], bend: 1, sole: V.pad * U, toe: 4.6 * U, heel: 2.4 * U, wide: 0.7 })),
    ...thighs.map((hip, i) => ({ hip, knee: shanks[i], foot: hocks[i], toes: toes[i], bend: 1, sole: V.hock[1] * U, toe: (V.toes[2] - V.hock[2]) * U, heel: 0, wide: 0.7 })),
  ];
  const model = {
    root, body, mat, tris: form.tris,
    parts: { body, rump, neck, head, jaw, ring, ears, lids, kegs, tail, wick, end, fire, hooves, toes, eyes: head, legs: legs.map((l) => l.hip), strikers: [{ node: head, kind: 'blade' }, ...hooves.map((node) => ({ node, kind: 'claw' }))] },
  };
  giveFeet(model, { legs, lift: 0.13, soft: 0.03, stride: 0.8, stay: [0.66, 0.42], heels: false, roll: 0.8, busy: AT_IT, air: NEVER, give: 0.6, round: 0.8 });
  model.walk.legs.forEach((L, i) => poseFoot(model, i));
  model.settle = (m, dt) => { settleFeet(m, dt); hangs(model); };
  kegs.forEach((g) => g.rotation.set(...g.lies));
  lids.forEach((g) => { g.rotation.x = -0.3; });
  hangs(model);
  return model;
}

const _a = new THREE.Matrix4();
const _b = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
/** What of his head is nearest the floor: the bend of each tusk, and his chin. */
const NEAR = [[8.8, 11.4, 41.6], [-8.8, 11.4, 41.6], [0, 12.4, 41]].map(([x, y, z]) => [x * U, (y - V.head[1]) * U, (z - V.head[2]) * U]);
/** He does not put them in it. The ring in his nose hangs down however he holds his head, and lies before it where the floor is nearer than it is long; and his tail does not go through the floor. */
function hangs({ root, parts: { neck, head, ring, tail, wick }, swing = 0 }) {
  for (let i = 0; i < 3; i++) {
    placeOf(head, root, _a);
    const sunk = 0.02 - root.position.y - min(...NEAR.map((q) => _w.set(...q).applyMatrix4(_a).y));
    if (sunk <= 0) break;
    neck.rotation.x -= min(0.4, sunk * 0.8);
  }
  placeOf(head, root, _a);
  const pitch = Math.atan2(_a.elements[6], _a.elements[10]);
  const high = _v.copy(ring.position).applyMatrix4(_a).y + root.position.y - 0.05;
  ring.rotation.x = -pitch - max(swing, Math.acos(clamp(high / (7.8 * U), 0, 1)));
  for (let i = 0; i < 5; i++) {
    _w.set(0, -8 * U, 0).applyMatrix4(placeOf(wick, root, _b));
    const sunk = 0.03 - _w.y - root.position.y;
    if (sunk <= 0) break;
    tail[0].rotation.x += min(0.5, sunk * 1.1);
  }
}

/* ------------------------------------------------------------ what he does with himself ------------------------------------------------------------ */

/*
 * low, fwd in metres of the model; pitch (nose down), rear (up about his haunches), buck (up about his shoulders), twist and roll of the body;
 * neck and nod (down), turn (to his left), tilt; jaw; ears (laid back; less than 0, up); shut: his eyes; tail (up) and wag (to his left); rattle:
 * he shakes, and all that is on him; off: how far his kegs are out on their ropes; spin: how far round he has gone; and each foot from where it
 * stands, out to his left, up and ahead, and how far its toe is down: l and r the forefeet, k and j the hind ones.
 */
const FEET = ['l', 'r', 'k', 'j'];
const REST = Object.fromEntries(['low', 'fwd', 'pitch', 'rear', 'buck', 'twist', 'roll', 'neck', 'nod', 'turn', 'tilt', 'jaw', 'ears', 'shut', 'tail', 'wag', 'rattle', 'off', 'spin', 'root', ...FEET.flatMap((f) => ['x', 'y', 'z', 't'].map((k) => f + k))].map((k) => [k, 0]));

const GONE = { lz: 0.5, rz: 0.3, kz: 0.24, jz: 0.36 };
const HOOK = [
  [-1.05, {}],
  [-0.6, { low: 0.1, fwd: -0.24, pitch: 0.06, twist: -0.16, neck: 0.24, nod: 0.2, turn: -0.5, tilt: 0.3, ears: 0.6, tail: 0.5, lz: 0.1, rz: -0.14 }, 'out'],
  [-0.14, { low: 0.18, fwd: -0.36, pitch: 0.1, twist: -0.24, roll: 0.06, neck: 0.3, nod: 0.24, turn: -0.66, tilt: 0.46, ears: 1, shut: 0.3, tail: 0.8, lz: 0.1, rz: -0.14 }],
  [0, { ...GONE, low: 0.1, fwd: 0.44, pitch: 0.06, neck: 0.26, nod: 0.04, tilt: 0.1, ears: 1, tail: 0.5 }, 'in'],
  [0.12, { ...GONE, fwd: 0.56, pitch: -0.16, twist: 0.2, roll: -0.07, neck: -0.44, nod: -0.5, turn: 0.46, tilt: -0.5, jaw: 0.7, ears: 0.4, tail: 1, off: 0.5 }, 'out'],
  [0.3, { ...GONE, fwd: 0.5, pitch: -0.08, twist: 0.1, neck: -0.3, nod: -0.3, turn: 0.3, tilt: -0.3, jaw: 0.5, tail: 0.6 }],
  [0.6, { fwd: 0.24, neck: 0.04, lz: 0.3, rz: 0.2, kz: 0.1, jz: 0.16 }],
  [1, {}],
];
const LOW = { neck: 0.16, nod: 0.06, ears: 1, shut: 0.3 };
const RUSH = [
  [-1.25, {}],
  [-1, { low: 0.08, fwd: -0.1, neck: 0.2, nod: 0.1, ears: 0.5, tail: 0.5, ry: 0.3, rz: 0.3, rt: 0.5 }, 'out'],
  [-0.84, { low: 0.12, fwd: -0.14, pitch: 0.04, neck: 0.3, nod: 0.14, ears: 0.8, tail: 0.5, ry: 0.1, rz: -0.34, rt: 0.5 }, 'in'],
  [-0.68, { low: 0.1, fwd: -0.12, neck: 0.22, nod: 0.1, ears: 0.8, tail: 0.8, ry: 0.32, rz: 0.3, rt: 0.5 }, 'out'],
  [-0.5, { low: 0.14, fwd: -0.18, pitch: 0.05, neck: 0.32, nod: 0.14, ears: 1, tail: 0.8, ry: 0.1, rz: -0.34, rt: 0.5 }, 'in'],
  [-0.14, { ...LOW, low: 0.24, fwd: -0.42, pitch: 0.04, tail: 1.1, rattle: 0.3, lz: 0.14, kz: 0.1 }, 'out'],
  [0, { ...LOW, low: 0.14, fwd: 0.36, pitch: 0.05, tail: 1.2, lz: 0.3, rz: 0.44, kz: -0.3, jz: -0.1 }, 'in'],
  [0.5, { ...LOW, low: 0.1, fwd: 0.24, pitch: 0.04, tail: 1.2, rattle: 0.3 }],
  [0.68, { low: 0.2, fwd: -0.24, pitch: -0.08, neck: -0.2, nod: -0.24, jaw: 0.8, ears: -0.6, tail: 0.4, off: 0.7, lz: 0.32, rz: 0.24, kz: 0.34, jz: 0.28 }, 'out'],
  [0.94, { low: 0.14, fwd: -0.1, neck: 0.06, rattle: 0.5, lz: 0.2, rz: 0.16, kz: 0.2, jz: 0.16 }],
  [1.4, {}],
];
const WIDE = { lx: 0.14, rx: -0.14, kx: 0.14, jx: -0.14, lz: 0.16, rz: 0.1, kz: -0.1, jz: -0.14 };
const COWERS = { ...WIDE, low: 0.36, pitch: 0.12, neck: 0.32, nod: 0.46, ears: 1.2, shut: 1, tail: -0.1 };
const SPILL = [
  [-1.5, {}],
  [-1.24, { ...WIDE, low: 0.14, neck: 0.1, nod: 0.06, turn: 0.5, ears: -0.5, tail: 0.4 }, 'out'],
  [-1.04, { ...WIDE, low: 0.2, neck: 0.2, nod: 0.1, rattle: 0.8, ears: 0.4, off: 0.1 }],
  [-0.62, { ...WIDE, low: 0.16, pitch: -0.05, neck: -0.05, rattle: 1.7, ears: 0.6, shut: 0.5, jaw: 0.5, tail: 0.9, off: 0.3 }],
  [-0.44, { ...WIDE, low: -0.02, pitch: -0.12, neck: -0.3, nod: -0.2, rattle: 0.9, jaw: 0.9, ears: -0.4, tail: 1.2, off: 0.4 }, 'out'],
  [-0.16, { ...COWERS, low: 0.3 }, 'in'],
  [0, COWERS],
  [0.12, { ...COWERS, low: 0.42, rattle: 0.5 }, 'out'],
  [0.6, COWERS],
  [0.84, { ...WIDE, low: 0.14, neck: 0, nod: -0.08, ears: -1, shut: -0.3, turn: 0.4 }, 'out'],
  [1.2, { low: 0.06, turn: -0.4, ears: -0.6 }],
  [1.5, {}],
];
const AFTER = { turn: 1.1, tilt: -0.2, twist: 0.2, wag: 0.9, jaw: 0.5 };
const ROUND = [
  [-1.25, {}],
  [-0.9, { low: 0.04, neck: -0.05, turn: 1.2, tilt: -0.1, twist: 0.1, ears: -1, shut: -0.4, tail: 0.5, wag: 0.4 }, 'out'],
  [-0.6, { ...AFTER, low: 0.06, spin: 0.12, ears: -0.6, shut: -0.4, tail: 0.7 }],
  [-0.16, { ...AFTER, low: 0.12, spin: 0.9, roll: -0.05, ears: 0.6, tail: 0.9, off: 0.2 }, 'in'],
  [0, { ...AFTER, low: 0.1, spin: 2.2, roll: -0.12, ears: 1, tail: 1, off: 1 }, 'lin'],
  [0.5, { ...AFTER, low: 0.1, spin: 9.6, roll: -0.14, ears: 1, tail: 1, off: 1 }, 'lin'],
  [0.78, { low: 0.18, spin: TAU * 2, roll: 0.06, turn: 0.3, neck: 0.1, jaw: 0.6, tail: 0.4, off: 0.3, lx: 0.16, rx: -0.16 }, 'out'],
  [1.02, { low: 0.1, spin: TAU * 2, roll: -0.05, turn: -0.3, tilt: 0.3, neck: 0.14, nod: 0.1, jaw: 0.4, lx: 0.1, rx: -0.1 }],
  [1.5, { spin: TAU * 2 }],
];
const BACK = { kz: 0.26, jz: 0.18, kx: 0.06, jx: -0.06 };
const STAMP = [
  [-1.35, {}],
  [-1, { low: 0.2, fwd: -0.14, pitch: 0.1, neck: 0.24, nod: 0.16, ears: 0.6, tail: 0.8, kz: 0.2, jz: 0.12 }, 'out'],
  [-0.5, { ...BACK, low: 0.08, rear: 0.72, neck: 0, nod: 0.2, jaw: 0.5, ears: 0.4, tail: 0.9, ly: 0.96, lz: 0.2, lt: 1, ry: 0.76, rz: 0.1, rt: 1.1 }, 'out'],
  [-0.14, { ...BACK, low: 0.02, rear: 0.92, neck: -0.06, nod: 0.16, jaw: 0.9, ears: 1, shut: 0.6, tail: 1.1, ly: 1.24, lz: 0.34, lt: 0.7, ry: 1.16, rz: 0.3, rt: 0.8, off: 0.3 }],
  [0, { ...BACK, low: 0.24, pitch: 0.12, neck: 0.06, nod: 0, ears: 1, shut: 1, tail: 0.5, lz: 0.22, rz: 0.16 }, 'in'],
  [0.1, { ...BACK, low: 0.36, pitch: 0.1, neck: 0.1, nod: 0.06, ears: 0.8, shut: 1, tail: 0.2, off: 0.8, rattle: 0.6, lz: 0.22, rz: 0.16 }, 'out'],
  [0.4, { ...BACK, low: 0.2, pitch: 0.05, neck: 0.16, nod: 0.1, ears: 0.6, shut: 0.5, rattle: 0.3, lz: 0.2, rz: 0.14 }],
  [0.8, { low: 0.1, neck: 0.1, ears: -0.4, kz: 0.1, jz: 0.06, lz: 0.08, rz: 0.06 }],
  [1.3, {}],
];
export const MOVES = { tuskhook: { wind: 1.05, rows: HOOK }, powderrush: { wind: 1.25, rows: RUSH }, kegspill: { wind: 1.5, rows: SPILL }, fusespin: { wind: 1.25, rows: ROUND }, stampfire: { wind: 1.35, rows: STAMP } };

/** His kegs as they come off him, by the order of the marks for them: which of the six it is, when he loses it, and when there is another in the ropes. */
export const SPILLS = { order: [5, 4, 1, 0, 2], from: -0.66, each: 0.045, back: [1, 1.34] };
export const lostAt = (k) => SPILLS.from + SPILLS.each * k;

/* What he does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
const ROOTS = { low: 0.16, pitch: 0.12, neck: 0.3, nod: 0.12, ears: 0.3, tail: 0.2, root: 1 };
const NODS = { low: 0.07, neck: 0.3, nod: 0.3, shut: 1, ears: 0.5, tail: -0.1 };
const STILL = { low: 0.08, neck: -0.1, nod: -0.06, ears: -1.1, shut: -0.5, tail: 0.5, lx: 0.1, rx: -0.1 };
const HABITS = [
  ['roots', [[0.3, {}], [1.2, ROOTS], [4.2, { ...ROOTS, fwd: 0.1 }], [4.6, { low: 0.06, neck: -0.1, nod: -0.24, jaw: 0.5, ears: -0.5 }, 'out'], [5.8, {}]]],
  ['wick', [[0.3, {}], [1, { turn: 1.2, tilt: -0.1, twist: 0.08, ears: -0.8, shut: -0.4, tail: 0.3, wag: 0.3 }, 'out'], [2.2, { turn: 1.25, tilt: -0.2, twist: 0.1, ears: -0.8, shut: -0.4, tail: 0.5, wag: 0.6 }], [2.9, { turn: 0.3, fwd: 0.16, low: 0.08, tail: -0.2, ears: 0.5 }], [3.6, { turn: -1.1, tilt: 0.1, twist: -0.1, ears: -0.6, shut: -0.3, tail: 0.4, wag: -0.5 }, 'out'], [4.6, { turn: -1.15, tilt: 0.2, twist: -0.1, ears: -0.4, tail: 0.4, wag: -0.5 }], [5.6, { neck: 0.2, nod: 0.24, shut: 0.7, low: 0.05, ears: 0.6 }], [7, {}]]],
  ['dozes', [[0.4, {}], [2.4, { ...NODS, neck: 0.2, nod: 0.16, shut: 0.7 }], [3.4, { ...NODS, neck: 0.14, nod: 0.1, shut: 0.5 }], [5.6, NODS], [7.2, { ...NODS, neck: 0.33, nod: 0.34 }], [7.36, { ...STILL, low: -0.02 }, 'out'], [8.4, STILL], [9.6, {}]]],
  ['shakes', [[0.3, {}], [0.7, { low: 0.1, neck: 0.1, lx: 0.1, rx: -0.1 }], [1.3, { low: 0.1, rattle: 1, shut: 0.8, lx: 0.1, rx: -0.1, off: 0.2 }], [1.9, { low: 0.06, rattle: 0.7, shut: 0.6, lx: 0.1, rx: -0.1, off: 0.1 }], [2, STILL, 'out'], [4.4, { ...STILL, turn: 0.3 }], [5.2, { neck: 0.14, nod: 0.16, shut: 0.5 }], [6.2, {}]]],
];
export const KEGTUSK_KIND = { habits: HABITS, beat: { every: 11 } };
const { every: EVERY } = KEGTUSK_KIND.beat;

/** How far a point of the body goes as it is turned by `a` about another: [up, ahead], in units. */
const about = ([, py, pz], a) => {
  const [y, z] = [V.body[1] - py, V.body[2] - pz];
  return [py + y * cos(a) - z * sin(a) - V.body[1], pz + y * sin(a) + z * cos(a) - V.body[2]];
};

/** His pose this frame. */
export function goes(m, dt, info, move) {
  const { parts: p, walk: W } = m.model;
  const { ctx, atk, s, windS, enraged } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.boar ||= { calm: 1, sway: { x: 0, v: 0 }, tail: [{ x: 0, v: 0 }, { x: 0, v: 0 }], ring: { x: 0, v: 0 }, kegs: p.kegs.map(() => ({ x: 0, v: 0 })), jolt: 0, shut: 0.3 });
  const C = carriage(m, dt, { t, look, breaths: 1.9, every: 3.1 });
  const { pace, run, a } = C;
  const calm = !atk && /^(idle|wander)$/.test(m.state || 'idle');
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  B.jolt = max(hk, B.jolt - dt * 2.6);

  const G = glance(m, t, EVERY);
  const T = G.into * EVERY;
  if (calm) { if (T < 0.3) B.habit = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null; } else B.habit = null;
  const P = move ? along(move.rows, REST, s, windS, move.wind) : B.habit ? along(B.habit[1], REST, T, 1, 1) : REST;
  const own = move ? 1 : ramp(0.6, 1, C.still);
  const v = (k) => P[k] * own;
  m.habit = !move && own > 0.5 && B.habit && T > 0.3 && T < B.habit[1].at(-1)[0] ? B.habit[0] : null;
  const quick = soon(dt, move ? 48 : 10);
  const rattle = v('rattle') * sin(t * 31);
  const tremble = 0.4 * B.jolt * sin(t * 44);

  /* His body, on its feet or tipped about the ones it is on. */
  const [rear, buck] = [v('rear'), v('buck')];
  const [ry, rz] = about(V.thigh, -rear);
  const [by, bz] = about(V.arm, buck);
  const low = v('low') + 0.03 + pace * (0.03 + 0.03 * run) + hk * 0.07;
  const b = p.body;
  const rate = soon(dt, move ? 52 : 16);
  b.position.x += (-C.roll * 1.1 + rattle * 0.03 - b.position.x) * rate;
  b.position.y += ((V.body[1] + ry + by) * U - low + C.rise + C.breath * 0.012 - b.position.y) * rate;
  b.position.z += ((V.body[2] + rz + bz) * U + v('fwd') - b.position.z) * rate;
  const tip = v('pitch') - rear + buck + C.pitch * 0.9 - hk * 0.06;
  ease(b, tip, v('twist') + C.yaw0, C.roll * 1.1 + v('roll') + rattle * 0.085 + tremble * 0.05, rate);
  ease(p.rump, -0.3 * C.spine + 0.12 * rear - v('pitch') * 0.3, -C.yaw0 * 1.6 - v('twist') * 0.8, -C.roll * 1.2 - rattle * 0.06, rate);

  /* His neck and head: low, and lower when he means it. */
  const hunt = calm ? 0 : 1;
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.2, -0.36, 0.36), 34, 8, dt);
  const down = move ? 0 : 0.04 + 0.1 * hunt + 0.08 * run - 0.1 * C.high * (1 - hunt);
  const ahead = (move ? 0 : 1) * (1 - abs(v('turn')) * 0.7) * (1 - 0.8 * max(0, v('shut')));
  const digs = v('root');
  ease(p.neck, v('neck') + down + C.nod * 0.7 - tip * 0.5 + C.breath * 0.014 - hk * 0.24 + 0.05 * digs * sin(t * 5.2), v('turn') * 0.5 + (C.yaw * 0.45 + sway) * ahead - C.yaw0 * 0.6 + tremble * 0.1 + 0.16 * digs * sin(t * 1.9), v('tilt') * 0.3 - rattle * 0.05 + tremble * 0.12, quick);
  ease(p.head, v('nod') + down * 0.5 + C.nod * 0.6 - tip * 0.35 - hk * 0.3 + 0.09 * digs * sin(t * 5.2 + 0.8), v('turn') * 0.62 + (C.yaw * 0.55 + sway * 0.6) * ahead - C.yaw0 * 0.3 + tremble * 0.16, v('tilt') * 0.8 + C.tilt * 0.7 * ahead - rattle * 0.1 - C.roll * 0.5, quick);
  p.jaw.rotation.x += (0.5 * v('jaw') + C.tired * 0.12 * (1 + C.breath) + hk * 0.34 + 0.05 * hunt + 0.05 * digs * (1 + sin(t * 10)) - p.jaw.rotation.x) * soon(dt, move ? 44 : 12);
  p.ears.forEach((e, i) => {
    const back = v('ears') * 0.7 + 0.25 * hunt * (move ? 0 : 1) + 0.4 * run + hk * 0.5;
    ease(e, 0.4 * C.ears[i] - 0.3 * min(0, back), e.side * (0.5 * back + 0.5 * C.ears[i]), e.side * (-0.5 * back - 0.1 + 0.1 * sin(2 * a) * pace) - rattle * 0.3, soon(dt, 20));
  });
  // He blinks, and not both at once; tired when there is nobody about, and wide when there is.
  const blink = max(0, 1 - abs(((t + 0.3 * sin(floor(t / 3.7) * 9)) % 3.7) - 1.5) / 0.1);
  B.shut += (clamp(v('shut') + 0.24 * (1 - hunt) - 0.26 * hunt + hk, -0.6, 1) - B.shut) * soon(dt, 14);
  p.lids.forEach((g, i) => { g.rotation.x = -0.3 + 1.2 * max(B.shut, i ? blink : max(0, 1 - abs(((t - 0.06 + 0.3 * sin(floor(t / 3.7) * 9)) % 3.7) - 1.5) / 0.1)); });
  const nose = b.rotation.x + p.neck.rotation.x + p.head.rotation.x;
  m.model.swing = clamp(spring(B.ring, nose, 90, 5, dt) - nose, -0.2, 1.1);

  /* What is on his back knocks about there, and stands out from him on its ropes as he goes round. */
  const knock = pace * (0.5 + 0.9 * run) + 1.4 * abs(v('rattle')) + 2 * B.jolt;
  p.kegs.forEach((g, i) => {
    const jump = max(0, spring(B.kegs[i], knock * 0.5 * (1 + sin(a * 2 + i * 1.7)) * (0.6 + 0.4 * sin(t * (23 + i * 3))), 260, 13, dt));
    const k = SPILLS.order.indexOf(i);
    const there = atk === 'kegspill' && k >= 0 && s > lostAt(k) ? ramp(SPILLS.back[0] + k * 0.05, SPILLS.back[1] + k * 0.05, s) : 1;
    const out = v('off') * 2.6 + jump * 0.8 - (1 - there) * 7;
    g.visible = there > 0.02;
    g.scale.setScalar(max(0.02, there));
    g.position.copy(g.at);
    g.position.x += g.side * out * 0.8 * U;
    g.position.y += (out * 0.5 + 0.5 * jump) * U;
    g.rotation.set(0.1 * jump * sin(t * 19 + i), g.lies[1] + 0.05 * jump * sin(t * 17 + i * 2), g.lies[2] + 0.12 * jump * sin(t * 21 + i * 3) + 0.1 * v('off') * g.side);
  });

  /* His tail, and the wick in it: it is always alight, and burns no shorter. */
  const spin = v('spin');
  const lift = spring(B.tail[0], 0.14 + 0.85 * v('tail') + 0.7 * run + rear * 1.1 - v('pitch') * 0.6 + 0.3 * hk, 60, 8, dt);
  const wag = spring(B.tail[1], sin(t * 1.7) * 0.16 * (1 - abs(v('wag'))) + pace * 0.2 * sin(a) - sway + v('wag') * 0.9 + (move ? 0.16 * sin(t * 9) : 0), 60, 7, dt);
  p.tail.forEach((g, i) => ease(g, lift * [0.9, 0.36, 0.14, -0.1][i] + 0.06 * sin(a * 2 - i) * pace, 0, wag * [0.8, 0.6, 0.5, 0.4][i] + 0.05 * sin(t * 2.2 - i), soon(dt, 26)));
  const lit = 0.8 + 0.25 * sin(t * 19) * sin(t * 7.3) + 0.25 * enraged + 0.3 * (atk ? 1 : 0);
  p.fire.color.setRGB(lit, lit * 0.94, lit * 0.86);

  /* His legs. */
  W.busy = AT_IT;
  const turning = atk === 'fusespin' ? ramp(0.1, 0.5, spin) * (1 - ramp(TAU * 2 - 0.5, TAU * 2, spin)) : 0;
  W.legs.forEach((L, i) => {
    const f = FEET[i];
    let [x, y, z, tipped] = [v(`${f}x`), v(`${f}y`), v(`${f}z`), v(`${f}t`)];
    L.held = move ? max(ramp(0.1, 0.4, tipped), turning) : 0;
    // Round and round he goes in little steps, his forefeet to the one side and his hind feet to the other.
    if (turning) { const u = sin(spin * 2.5 + [0, PI, PI, 0][i]); y += 0.14 * turning * max(0, u); x += 0.13 * turning * (i < 2 ? 1 : -1) * cos(spin * 2.5 + [0, PI, PI, 0][i]); }
    poseFoot(m.model, i, x, y, z, tipped);
  });
  return { spin: wrap(spin) };
}

/* ------------------------------------------------------------ his end ------------------------------------------------------------ */

/** When: the knees, the belly, one of them rolls off, the wick, his eyes; and the whole of it. */
export const DONE = { knees: 0.5, belly: 1.2, rolls: 1.35, out: 2.5, shut: 2.7, gone: 3.9 };

export function goesDown(m, dt, u, { sfx, safe, bodyPoint }) {
  const { root, parts: p } = m.model;
  const B = (m.boar ||= {});
  const side = m.deadSide || 1;
  const k = soon(dt, 14);
  const cry = ramp(0, 0.2, u) * (1 - ramp(0.4, 0.8, u));
  const knees = ramp(0.1, DONE.knees, u);
  const belly = ramp(DONE.knees + 0.14, DONE.belly, u);
  const lay = ramp(1.2, 2.1, u);
  const jar = u > DONE.belly ? exp(-(u - DONE.belly) * 6) * sin((u - DONE.belly) * 24) : 0;
  const breath = 0.016 * sin(u * 3.4) * (1 - ramp(2.8, 3.4, u));
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  const b = p.body;
  const bow = 0.3 * knees * (1 - belly) - 0.06 * cry;
  const [ry, rz] = about(V.thigh, bow);
  b.position.x += (side * 0.04 * lay - b.position.x) * k;
  b.position.z += ((V.body[2] + rz) * U + 0.1 * knees - b.position.z) * k;
  ease(b, bow, 0, side * (-0.1 * belly + 0.04 * jar) + 0.02 * sin(u * 40) * (1 - belly), k);
  ease(p.rump, 0.02 * belly, side * 0.08 * belly, side * -0.1 * belly, k);
  const stands = (V.body[1] + ry) * U - 0.1 * knees;
  b.position.y = 0;
  const lies = under(root, (B.keel ||= [...[[0, 13.4, 2], [9, 17, 8], [-9, 17, 8], [0, 13.6, -7]].map(([x, y, z]) => [b, x * U, (y - V.body[1]) * U, (z - V.body[2]) * U, 0]), ...[9, -9].map((x) => [p.rump, x * U, (17 - V.rump[1]) * U, (-17 - V.rump[2]) * U, 0])]));
  b.position.y = max(lies, stands + (lies - stands) * belly) + max(0, jar) * 0.04 + breath * belly;
  ease(p.neck, -0.4 * cry + 0.14 * knees * (1 - belly) - bow * 0.5 + 0.2 * lay - breath, side * 0.3 * lay, side * 0.1 * lay, k);
  ease(p.head, -0.4 * cry + 0.06 * lay, side * 0.26 * lay, side * 0.24 * lay, k);
  p.jaw.rotation.x += (0.5 * cry + 0.06 * lay - p.jaw.rotation.x) * k;
  p.ears.forEach((e) => ease(e, 0, e.side * 0.3 * cry, e.side * (-0.5 * lay - 0.1), k));
  const shut = max(0.5 * cry, ramp(DONE.shut, DONE.shut + 0.5, u));
  p.lids.forEach((g) => { g.rotation.x += (-0.3 + 0.24 * lay * (1 - shut) + 1.2 * shut - g.rotation.x) * k; });
  p.tail.forEach((g, i) => ease(g, [0.2, 0.24, 0.3, 0.3][i] * belly + 0.3 * cry * (i ? 0 : 1), 0, side * 0.24 * lay, k));
  // It burns down to the hair, and he watches it, and it goes out.
  const lit = u < DONE.out ? 0.9 + 0.3 * sin(u * 31) * sin(u * 13) : max(0.03, 0.8 * exp(-(u - DONE.out) * 9));
  p.fire.color.setRGB(lit, lit * 0.8, lit * 0.6);
  m.model.walk.legs.forEach((L, i) => {
    const x = (i & 1 ? -1 : 1) * 0.1 * belly;
    const mine = i < 2 ? knees : belly;
    if (i < 2) poseFoot(m.model, i, x, 0.1 * sin(PI * mine) + 0.05 * mine, -0.3 * mine * (1 - belly) + 0.3 * belly, 2.2 * mine * (1 - belly) + 0.2 * belly);
    else poseFoot(m.model, i, x, 0.05 * mine, 0.42 * mine, -0.9 * mine);
  });
  // One of them comes off after all, and rolls; and nothing happens.
  const off = p.kegs[side > 0 ? 0 : 1];
  p.kegs.forEach((g) => { if (g !== off || u < DONE.rolls) { g.visible = true; g.scale.setScalar(1); g.position.lerp(g.at, k); ease(g, ...g.lies, k); } });
  letFall(m, 'keg', off, u, { from: DONE.rolls, long: 1, to: [side * 2.5, V.keg[0] * U, 0.5], turn: [0, 0.3 * side, side * -7], rock: 0.1 });
  m.model.swing = 0.1 * sin(u * 9) * exp(-u);
  hangs(m.model);

  const beat = (key, at, f) => { if (B[key] || u < at) return; B[key] = true; safe(f); };
  const g = m.game;
  beat('knelt', DONE.knees, () => { const q = bodyPoint(m, 2, 0); g.fx.dust(q.x, m.y, q.z, 10, 2.4, 0x8a8078); sfx(g, 64, 0.4, 'square', 0.14, -28); g.shake(0.3); });
  beat('down', DONE.belly, () => { for (let i = 0; i < 8; i++) g.fx.dust(m.x + sin(i * 0.785) * 2.8, m.y, m.z + cos(i * 0.785) * 2.8, 4, 2, 0x8a8078); sfx(g, 42, 0.8, 'square', 0.2, -12); g.shake(0.5); });
  beat('rolled', DONE.rolls + 0.9, () => { sfx(g, 120, 0.24, 'square', 0.1, -50); });
  beat('wickOut', DONE.out, () => { p.end.getWorldPosition(_v); for (let i = 0; i < 4; i++) g.vfx.puff(_v.x, _v.y, _v.z, 0.1 * sin(i * 2), 0.7 + 0.2 * i, 0.1 * cos(i * 2), 0xc8c0b8, 0.3, 1.3, { grow: 2.4, alpha: 0.5 }); sfx(g, 1800, 0.5, 'triangle', 0.04, -1500); });
  beat('sighs', DONE.shut + 0.1, () => sfx(g, 130, 1, 'sine', 0.1, -50));
}
