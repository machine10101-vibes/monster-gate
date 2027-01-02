import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../data/grandBosses.js';
import { carriage, clamp, ease, glance, lerp, ramp, soon, spring, under } from '../beastMoves.js';
import { specialKeys } from '../bossSpecials.js';
import { clock } from '../elfRig.js';
import { placeOf } from '../fighterMoves.js';
import { giveFeet, poseFoot, settleFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { HORSE, HORSE_U as U, dapplegrinForm } from './dapplegrinForm.js';
import { along } from './fighterBody.js';
import { carriedOn } from './leap.js';

/**
 * Dapplegrin, the Runaway: how his pieces (src/entities/grand/dapplegrinForm.js) hang together, and how he goes. He has got off, and he has brought the pole with
 * him: it stands in him, and its foot goes along the floor under him wherever he goes, and the top of the roundabout goes round over his head.
 *
 *   hindkick      he turns round, as if he were going; and it is both his hind feet
 *   fullgallop    he sits back on himself and is off, the length of the hall, and sits down to stop
 *   polevault     up the pole, and over with it, and down on you on all four
 *   splinterspray he winds himself up to the one side and shakes himself to the other, and what comes off him is sharp
 *   calliope      his head goes down for breath, and up; and that is the organ
 *   roundabout    off his feet and round, an eighth at a time (src/entities/grand/specials/dapplegrin.js)
 *
 * Left alone he goes up and down, and up and down; shudders at flies there are not; and looks round at the pole, and pulls, and it comes too. At the end
 * he goes up it once more, not so high, and comes down it to the bottom; and the roof over him goes round slower, and stops, and the lights go out.
 */
const { abs, cos, exp, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
const V = HORSE;
const NEVER = { test: () => false };
/** When his legs are at something other than going somewhere: his gallop is a gallop. */
const AT_IT = /wind|hindkick|polevault|splinterspray|calliope|roundabout|recover/;
const SIDES = [1, -1];
const wrap = (a) => Math.atan2(sin(a), cos(a));
const VAULT = { boss: GRAND_BOSSES.dapplegrin, kit: GRAND_KITS.dapplegrin.kit, skill: GRAND_BOSSES.dapplegrin.skills.polevault };
const SCALE = GRAND_BOSSES.dapplegrin.scale;

export function buildDapplegrin() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const form = dapplegrinForm();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const from = (at, base, side = 1, other = 1) => [at[0] * side - base[0] * other, at[1] - base[1], at[2] - base[2]];
  const pairOf = (parent, id, at, base, mine = true) => SIDES.map((side, i) => Object.assign(joint(Array.isArray(parent) ? parent[i] : parent, from(at, base, side, Array.isArray(parent) ? side : 1), mine ? `${id}${side > 0 ? 'L' : 'R'}` : id), { side }));
  const body = joint(root, V.body, 'body');
  const rump = joint(body, from(V.rump, V.body), 'rump');
  const neck = joint(body, from(V.neck, V.body), 'neck');
  const head = joint(neck, from(V.head, V.neck), 'head');
  const jaw = joint(head, from(V.jaw, V.head), 'jaw');
  const ears = pairOf(head, 'ear', V.ear, V.head);
  const eyes = pairOf(head, 'eye', V.eye, V.head);
  const arms = pairOf(body, 'arm', V.arm, V.body);
  const fores = pairOf(arms, 'fore', V.fore, V.arm);
  const hooves = pairOf(fores, 'hoof', V.hoof, V.fore, false);
  const thighs = pairOf(rump, 'thigh', V.thigh, V.rump);
  const shanks = pairOf(thighs, 'shank', V.shank, V.thigh);
  const hocks = pairOf(shanks, 'hock', V.hock, V.shank);
  const toes = pairOf(hocks, 'hoof', V.toes, V.hock, false);
  const tail = V.tail.reduce((all, at, i) => [...all, joint(i ? all[i - 1] : rump, from(at, i ? V.tail[i - 1] : V.rump), `tail${i}`)], []);
  const pole = joint(root, [0, 0, V.body[2]], 'rod');
  const tube = joint(pole, [0, 0, 0], 'pole');
  const roof = joint(tube, [0, V.pole.roof, 0], 'roof');
  const lights = [0, 1, 2].map((i) => joint(roof, [0, 0, 0], `lights${i}`));
  const legs = [
    ...arms.map((hip, i) => ({ hip, knee: fores[i], foot: hooves[i], bend: 1, sole: V.hoof[1] * U, toe: 3 * U, heel: 2 * U, wide: 0.5 })),
    ...thighs.map((hip, i) => ({ hip, knee: shanks[i], foot: hocks[i], toes: toes[i], bend: 1, sole: V.hock[1] * U, toe: (V.toes[2] - V.hock[2]) * U, heel: 0, wide: 0.5 })),
  ];
  const model = { root, body, mat, tris: form.tris, parts: { body, rump, neck, head, jaw, ears, eyeballs: eyes, tail, pole, tube, roof, lights, fire, hooves, toes, eyes: head, legs: legs.map((l) => l.hip), strikers: [{ node: head, kind: 'blade' }, ...[...hooves, ...toes].map((node) => ({ node, kind: 'claw' }))] } };
  giveFeet(model, { legs, lift: 0.24, soft: 0.03, stride: 0.9, stay: [0.6, 0.36], heels: false, roll: 0.8, busy: AT_IT, air: NEVER, give: 1.3, round: 0.8 });
  model.walk.legs.forEach((L, i) => poseFoot(model, i));
  model.settle = (m, dt) => { settleFeet(m, dt); hangs(model); };
  ears.forEach((e) => { e.rotation.x = -0.5; });
  hangs(model);
  return model;
}

const _a = new THREE.Matrix4();
const _b = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const NEAR = [[0, 39.2, 31], [0, 38, 24]].map(([x, y, z]) => [x * U, (y - V.head[1]) * U, (z - V.head[2]) * U]);
/** His chin and his tail do not go in the floor; and the pole goes through him wherever he is, and stands on it. */
function hangs({ root, parts: { body, neck, head, tail, pole, tube }, lean = 0, tip = 0, lift = 0 }) {
  for (let i = 0; i < 3; i++) {
    placeOf(head, root, _a);
    const sunk = 0.02 - root.position.y - min(...NEAR.map((q) => _w.set(...q).applyMatrix4(_a).y));
    if (sunk <= 0) break;
    neck.rotation.x -= min(0.4, sunk * 0.7);
  }
  for (let i = 0; i < 5; i++) {
    _w.set(0, (V.tailEnd[1] - V.tail[2][1] - 2) * U, 0).applyMatrix4(placeOf(tail[2], root, _b));
    const sunk = 0.03 - root.position.y - _w.y;
    if (sunk <= 0) break;
    tail[0].rotation.x += min(0.5, sunk * 1.1);
  }
  pole.rotation.set(lean, 0, tip);
  _v.set(0, 1, 0).applyEuler(_e.set(lean, 0, tip));
  pole.position.copy(body.position).addScaledVector(_v, -(body.position.y + root.position.y) / max(0.2, _v.y));
  tube.position.y = lift;
}

/* ------------------------------------------------------------ what he does with himself ------------------------------------------------------------ */

/*
 * low, fwd in metres of the model; pitch (nose down), rear (up about his haunches), buck (up about his shoulders), twist and roll of the body;
 * neck and nod (down), turn (to his left), tilt; jaw; ears (laid back); tail (up) and wag; rattle: he shakes; up: how far he is up the pole, `lift` how far that is drawn out, `vault` how far it
 * leans, and `gone` how much of a leap is behind him; mad: how his eyes roll; lit, and how fast the roof goes (`runs`); spin: how far round he has gone; and each foot
 * from where it stands, out to his left, up and ahead, and how far its toe is down: l and r the forefeet, k and j the hind ones.
 */
const FEET = ['l', 'r', 'k', 'j'];
const REST = Object.fromEntries(['low', 'fwd', 'pitch', 'rear', 'buck', 'twist', 'roll', 'neck', 'nod', 'turn', 'tilt', 'jaw', 'ears', 'tail', 'wag', 'rattle', 'up', 'lift', 'vault', 'gone', 'mad', 'lit', 'runs', 'spin', ...FEET.flatMap((f) => ['x', 'y', 'z', 't'].map((k) => f + k))].map((k) => [k, 0]));

/** Off his feet, as they carved him: his knees up before him and his hind feet out behind. */
const LEAPS = { ly: 0.5, lz: 0.5, lt: 1, ry: 0.2, rz: 0.66, rt: 0.5, ky: 0.24, kz: -0.4, kt: 0.9, jy: 0.1, jz: -0.16, jt: 0.7 };
const ROUND = PI;
const KICK = [
  [-1.05, {}],
  [-0.84, { low: 0.06, turn: 0.9, tilt: -0.1, twist: 0.1, neck: -0.1, ears: 0.4, mad: 0.6 }, 'out'],
  [-0.36, { low: 0.1, spin: ROUND, turn: 0.5, neck: 0.1, ears: 1, tail: 0.7, mad: 1 }],
  [-0.12, { low: 0.26, spin: ROUND, pitch: 0.08, neck: 0.5, nod: 0.3, turn: 0.2, ears: 1, jaw: 0.3, tail: 0.3, mad: 1, kz: 0.4, jz: 0.5, lz: 0.12, rz: 0.06 }],
  [0, { low: 0.16, fwd: -0.34, spin: ROUND, buck: 0.56, neck: 0.7, nod: 0.1, ears: 1, jaw: 0.9, tail: 1.3, mad: 1, ky: 1.24, kz: -0.96, kt: 0.7, jy: 1.1, jz: -1.08, jt: 0.7, lz: -0.2, rz: -0.28, lit: 1 }, 'in'],
  [0.12, { low: 0.16, fwd: -0.36, spin: ROUND, buck: 0.6, neck: 0.74, nod: 0.1, ears: 1, jaw: 0.9, tail: 1.3, mad: 1, ky: 1.34, kz: -1, kt: 0.7, jy: 1.2, jz: -1.1, jt: 0.7, lz: -0.2, rz: -0.28, lit: 1 }, 'out'],
  [0.34, { low: 0.16, spin: ROUND, neck: 0.1, ears: 0.6, jaw: 0.3, tail: 0.5, kz: 0.1, jz: 0.16 }, 'in'],
  [0.95, { low: 0.06, spin: TAU, turn: -0.3, ears: 0.3 }],
  [1.2, { spin: TAU }],
];
const ARCHED = { neck: -0.16, nod: 0.9, ears: 0.8, mad: 0.5 };
const GALLOP = [
  [-1.25, {}],
  [-1, { ...ARCHED, low: 0.02, tail: 0.4, ry: 0.56, rz: 0.4, rt: 0.9 }, 'out'],
  [-0.82, { ...ARCHED, low: 0.06, tail: 0.3, ry: 0.06, rz: -0.26, rt: 0.4 }, 'in'],
  [-0.64, { ...ARCHED, low: 0.02, tail: 0.6, ly: 0.56, lz: 0.4, lt: 0.9 }, 'out'],
  [-0.46, { ...ARCHED, low: 0.06, tail: 0.5, ly: 0.06, lz: -0.26, lt: 0.4 }, 'in'],
  [-0.14, { low: 0.26, fwd: -0.5, rear: 0.2, neck: 0, nod: 0.5, ears: 1, tail: 0.9, mad: 1, jaw: 0.3, kz: 0.1, jz: 0.16, lz: -0.2, rz: -0.14, lit: 0.6, runs: 1 }, 'out'],
  [0, { low: 0.04, fwd: 0.3, rear: 0.1, neck: 0.4, nod: -0.24, ears: 1.2, tail: 1.2, mad: 1, jaw: 0.8, lit: 1, runs: 1.5 }, 'in'],
  [0.5, { low: 0.02, fwd: 0.2, neck: 0.5, nod: -0.3, ears: 1.2, tail: 1.2, mad: 1, jaw: 1, lit: 1, runs: 1.5 }],
  [0.7, { low: 0.3, fwd: -0.3, rear: 0.24, neck: -0.24, nod: 0.3, ears: 0.6, jaw: 0.7, tail: 0.3, lz: 0.5, rz: 0.34, kz: 0.5, jz: 0.42 }, 'out'],
  [0.96, { low: 0.14, fwd: -0.1, nod: 0.3, rattle: 0.3, lz: 0.2, rz: 0.12, kz: 0.2, jz: 0.16 }],
  [1.4, {}],
];
const LAND = { lx: 0.14, rx: -0.14, kx: 0.14, jx: -0.14, lz: 0.2, rz: 0.14, kz: -0.06, jz: -0.1 };
const UPPOLE = [
  [-1.35, {}],
  [-1.04, { low: 0.36, neck: 0.1, nod: 0.5, ears: 0.6, tail: 0.3, mad: 0.5 }, 'out'],
  [-0.94, { low: 0.4, neck: 0.1, nod: 0.5, ears: 0.6, tail: 0.3, mad: 0.5 }],
  [-0.62, { ...LEAPS, up: 1, neck: -0.1, nod: 0.5, ears: 1, tail: 0.9, jaw: 0.5, mad: 1, lit: 0.5, runs: 1 }, 'out'],
  [-0.44, { ...LEAPS, up: 1.1, vault: 0.28, gone: 0.16, neck: 0, nod: 0.5, ears: 1, tail: 1, jaw: 0.6, mad: 1, lit: 0.8, runs: 1 }],
  [-0.18, { ...LEAPS, up: 0.96, vault: 0.74, gone: 0.52, pitch: 0.14, neck: 0.3, nod: 0.3, ears: 1, tail: 1.2, jaw: 1, mad: 1, lit: 1, runs: 1.5 }],
  [0, { ...LAND, low: 0.14, gone: 1, neck: 0.3, nod: 0.2, ears: 1, jaw: 1, tail: 0.6, mad: 1, lit: 1, runs: 1.5 }, 'in'],
  [0.09, { ...LAND, low: 0.5, gone: 1, pitch: 0.06, neck: 0.44, nod: 0.3, ears: 0.8, jaw: 0.6, tail: 0.2, rattle: 0.8, mad: 1, lit: 1 }, 'out'],
  [0.4, { ...LAND, low: 0.26, gone: 1, neck: 0.3, nod: 0.2, rattle: 0.3, mad: 0.4 }],
  [0.8, { low: 0.06, gone: 1, neck: -0.1, ears: 0.2 }],
  [1.3, { gone: 1 }],
];
const STRADDLES = { lx: 0.2, rx: -0.2, kx: 0.2, jx: -0.2, lz: 0.2, rz: 0.1, kz: -0.1, jz: -0.16 };
const SHAKES = [
  [-1.2, {}],
  [-0.72, { ...STRADDLES, low: 0.24, twist: -0.3, roll: 0.1, neck: 0.5, nod: 0.2, turn: -1.3, tilt: 0.3, ears: 0.8, tail: 0.3, wag: 0.8, rattle: 0.15, mad: 1 }, 'out'],
  [-0.12, { ...STRADDLES, low: 0.3, twist: -0.4, roll: 0.14, neck: 0.56, nod: 0.24, turn: -1.5, tilt: 0.4, ears: 1, tail: 0.4, wag: 1, rattle: 0.5, mad: 1, lit: 0.4 }],
  [0.08, { ...STRADDLES, low: 0.06, twist: 0.3, roll: -0.12, neck: -0.05, nod: -0.1, turn: 1.1, tilt: -0.4, ears: 0.2, jaw: 1, tail: 1, wag: -1, rattle: 1.7, mad: 1, lit: 1 }, 'out'],
  [0.34, { ...STRADDLES, low: 0.1, twist: -0.12, neck: 0, turn: -0.4, tilt: 0.3, jaw: 0.7, tail: 0.8, wag: 0.6, rattle: 1.3, mad: 1 }],
  [0.6, { ...STRADDLES, low: 0.1, neck: 0.1, rattle: 0.5, jaw: 0.3 }],
  [1.1, {}],
];
const PLAYS = [
  [-1.4, {}],
  [-0.9, { ...STRADDLES, low: 0.2, pitch: 0.06, neck: 0.66, nod: 0.5, ears: 0.6, tail: 0.1, lit: -0.3 }, 'out'],
  [-0.16, { ...STRADDLES, low: 0.34, pitch: 0.1, neck: 0.8, nod: 0.66, ears: 1, tail: -0.1, rattle: 0.2, lit: -0.5, runs: 0.4 }],
  [0.02, { ...STRADDLES, low: -0.06, pitch: -0.14, neck: -0.5, nod: -0.86, lift: 0.55, ears: -0.2, jaw: 1.2, tail: 1.1, mad: 0.4, lit: 1.3, runs: 2 }, 'in'],
  [0.5, { ...STRADDLES, low: -0.04, pitch: -0.14, neck: -0.46, nod: -0.8, lift: 0.5, ears: -0.2, jaw: 1.1, tail: 1, rattle: 0.3, lit: 1.2, runs: 2 }],
  [0.8, { low: 0.08, neck: 0.2, nod: 0.3, ears: 0.4, jaw: 0.3 }],
  [1.2, {}],
];
export const MOVES = { hindkick: { wind: 1.05, rows: KICK }, fullgallop: { wind: 1.25, rows: GALLOP }, polevault: { wind: 1.35, rows: UPPOLE }, splinterspray: { wind: 1.2, rows: SHAKES }, calliope: { wind: 1.4, rows: PLAYS } };
/** And the music changes: round he goes, from the first eighth to the last of them, and up and down with every second one. */
const RIDES = (up, more = {}) => ({ ...LEAPS, up, neck: 0.14, nod: 0.2, ears: 0.8, jaw: 0.8, tail: 1.1, mad: 1, lit: 1.2, runs: 2, ...more });
const TURN = [0.1, 0.1 + 0.18 * 8];
const at = (k) => TURN[0] + (TURN[1] - TURN[0]) * k;
export const RIDE = [
  [-1.2, {}],
  [-0.9, { low: 0.3, nod: 0.6, neck: -0.1, ears: 0.6, lit: -0.4 }, 'out'],
  [-0.5, { ...LEAPS, up: 0.66, neck: -0.3, nod: 0.7, ears: 0.6, jaw: 0.3, tail: 0.8, lit: 0.8, runs: 1.5 }, 'out'],
  [-0.06, { ...LEAPS, up: 0.8, spin: -0.3, neck: -0.3, nod: 0.7, ears: 0.9, jaw: 0.5, tail: 0.9, lit: 1, runs: 1.5 }],
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [at(i / 8), RIDES(i % 2 ? 0.86 : 0.34, { spin: (i / 8) * TAU, pitch: i % 2 ? -0.08 : 0.1 }), 'lin']),
  [1.72, { ...LAND, low: 0.3, spin: TAU, neck: 0.2, rattle: 0.5, jaw: 0.5, lit: 0.6 }, 'in'],
  [2.1, { low: 0.1, spin: TAU, neck: -0.1 }],
  [2.7, { spin: TAU }],
];

/* What he does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
const UPS = (up, more) => ({ ...LEAPS, up, neck: -0.1, nod: 0.44, jaw: 0.1, tail: 0.5, lit: 0.5, runs: 0.8, ...more });
const HABITS = [
  ['rides', [[0.4, {}], [1, { low: 0.1, nod: 0.3 }, 'out'], [2, UPS(0.6)], [3, UPS(0.2)], [4, UPS(0.64)], [5, UPS(0.2)], [6, UPS(0.64)], [7, UPS(0.16)], [7.5, { low: 0.08, nod: 0.2 }, 'in'], [8.4, {}]]],
  ['flies', [[0.3, {}], [0.9, { turn: 0.5, ears: -0.3 }, 'out'], [1.2, { rattle: 0.8, turn: 0.5, wag: 1, tail: 0.5 }], [1.5, { wag: -1, tail: 0.6 }], [2.4, { ry: 0.4, rt: 0.4, turn: -0.2 }, 'out'], [2.56, { low: 0.04, turn: -0.2 }, 'in'], [3.4, { turn: -0.8, neck: 0.1, mad: 1 }], [3.8, { rattle: 1, turn: -0.8, wag: 1, tail: 0.6, mad: 1 }], [4.1, { wag: -1, turn: -0.8, tail: 0.6 }], [5, { ky: 0.4, kt: 0.5 }, 'out'], [5.16, { low: 0.04 }, 'in'], [6.2, {}]]],
  ['pole', [[0.3, {}], [1.2, { turn: 1.5, tilt: -0.2, twist: 0.12, neck: -0.2, nod: 0.3, mad: 0.4 }], [2.4, { turn: 1.6, tilt: -0.3, twist: 0.12, neck: -0.16, nod: 0.36, mad: 0.6 }], [3.2, { fwd: 0.1, low: 0.1, neck: 0.3, ears: 0.7 }], [3.8, { ...STRADDLES, fwd: 0.46, low: 0.2, neck: 0.5, nod: -0.1, ears: 1, mad: 1, jaw: 0.4, vault: -0.2, rattle: 0.3 }, 'out'], [4.6, { ...STRADDLES, fwd: 0.5, low: 0.22, neck: 0.56, nod: -0.1, ears: 1, mad: 1, jaw: 0.5, vault: -0.24, rattle: 0.5 }], [4.9, { fwd: 0.1, low: 0.06, neck: -0.1, vault: 0.06 }, 'out'], [6, { turn: 1.4, neck: 0.1, nod: 0.3 }], [7, { neck: 0.3, nod: 0.3 }], [8.4, {}]]],
];
export const DAPPLEGRIN_KIND = { habits: HABITS, beat: { every: 10 } };
const { every: EVERY } = DAPPLEGRIN_KIND.beat;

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
  const B = (m.horse ||= { calm: 1, sway: { x: 0, v: 0 }, tail: [{ x: 0, v: 0 }, { x: 0, v: 0 }], jolt: 0, lit: 0.8, turns: 0, chase: 0 });
  const C = carriage(m, dt, { t, look, breaths: 1.7, every: 3.4 });
  const { pace, run, a } = C;
  const cast = m.special && !m.special.broken ? specialKeys(m, RIDE) : null;
  const calm = !atk && !m.special && /^(idle|wander)$/.test(m.state || 'idle');
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  B.jolt = max(hk, B.jolt - dt * 2.6);

  const G = glance(m, t, EVERY);
  const T = G.into * EVERY;
  if (calm) { if (T < 0.3) B.habit = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null; } else B.habit = null;
  let P = REST;
  if (cast) { const [from, to] = [{ ...REST, ...cast[0] }, { ...REST, ...cast[1] }]; for (const q in from) from[q] += (to[q] - from[q]) * cast[2]; P = from; } else if (move) P = along(move.rows, REST, s, windS, move.wind); else if (B.habit) P = along(B.habit[1], REST, T, 1, 1);
  const busy = !!(move || cast);
  const own = busy ? 1 : ramp(0.6, 1, C.still);
  const v = (k) => P[k] * own;
  m.habit = !busy && own > 0.5 && B.habit && T > 0.3 && T < B.habit[1].at(-1)[0] ? B.habit[0] : null;
  const quick = soon(dt, busy ? 48 : 10);
  const rattle = v('rattle') * sin(t * 37);
  const tremble = 0.4 * B.jolt * sin(t * 44);

  /* His body, on its feet, or tipped about the ones it is on, or up the pole. At a walk he goes up and down as he always did. */
  const [rear, buck] = [v('rear'), v('buck')];
  const [ry, rz] = about(V.thigh, -rear);
  const [by, bz] = about(V.arm, buck);
  const bob = 0.05 * pace * (1 - run) * (busy ? 0 : 1);
  const low = v('low') + 0.02 + pace * 0.03 + 0.1 * run * (busy ? 0 : 1) + hk * 0.07;
  const up = v('up');
  const ahead = atk === 'polevault' && s > -0.5 ? carriedOn(m, VAULT, v('gone'), s) / (m.baseScale || SCALE) : 0;
  B.ahead = ahead;
  const b = p.body;
  const rate = soon(dt, busy ? 56 : 16);
  b.position.x += (-C.roll * 0.8 + rattle * 0.03 - b.position.x) * rate;
  b.position.y += ((V.body[1] + ry + by) * U - low + up + C.rise * 1.5 + bob * sin(a) + C.breath * 0.01 - b.position.y) * rate;
  b.position.z = (V.body[2] + rz + bz) * U + v('fwd') + ahead;
  const tip = v('pitch') - rear + buck + C.pitch * 1.1 - hk * 0.06;
  ease(b, tip, v('twist') + C.yaw0 * 0.8, C.roll * 0.8 + v('roll') + rattle * 0.07 + tremble * 0.05, rate);
  ease(p.rump, -0.26 * C.spine + 0.1 * rear - 0.16 * buck - v('pitch') * 0.2, -C.yaw0 * 1.2 - v('twist') * 0.7, -C.roll * 0.9 - rattle * 0.05, rate);

  /* The pole. It leans as he does, but not so much. */
  const leans = m.model;
  const k = soon(dt, busy ? 40 : 12);
  leans.lean = lerp(leans.lean || 0, v('vault') + 0.16 * clamp(tip, -0.7, 0.7) + 0.05 * run * pace, busy ? 1 : k);
  leans.tip = lerp(leans.tip || 0, b.rotation.z * 0.4 - 0.05 * clamp(m.yawRate || 0, -1, 1), k);

  leans.lift = lerp(leans.lift || 0, v('lift') + 0.9 * max(0, up - 0.06), busy ? 1 : k);

  /* His neck and his head: carved up, and that is how he carries it; he drops it when he means it. */
  const hunt = calm ? 0 : 1;
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.2, -0.36, 0.36), 34, 8, dt);
  const down = busy ? 0 : 0.14 * hunt + 0.22 * run - 0.1 * C.high * (1 - hunt);
  const sees = (busy ? 0 : 1) * (1 - 0.7 * min(1, abs(v('turn'))));
  ease(p.neck, v('neck') + down + C.nod * 1.1 - tip * 0.5 - 0.2 * up + C.breath * 0.014 - hk * 0.26, v('turn') * 0.62 + (C.yaw * 0.45 + sway) * sees - C.yaw0 * 0.6 + tremble * 0.1, v('tilt') * 0.3 - rattle * 0.06 + tremble * 0.12, quick);
  ease(p.head, v('nod') + 0.12 * hunt * (busy ? 0 : 1) - down * 0.4 + C.nod * 0.9 - tip * 0.3 - hk * 0.34, v('turn') * 0.5 + (C.yaw * 0.55 + sway * 0.6) * sees + tremble * 0.16, v('tilt') * 0.8 + C.tilt * 0.9 * sees - rattle * 0.12 - C.roll * 0.4, quick);
  p.jaw.rotation.x += (0.42 * v('jaw') + C.tired * 0.1 * (1 + C.breath) + hk * 0.3 + 0.08 * hunt + 0.03 * hunt * sin(t * 13) - p.jaw.rotation.x) * soon(dt, busy ? 44 : 12);
  p.ears.forEach((e, i) => { const back = v('ears') + 0.5 * hunt * (busy ? 0 : 1) + 0.4 * run + hk * 0.5; ease(e, 0.5 * C.ears[i] - 0.55 * back, e.side * 0.5 * C.ears[i], e.side * -0.24 * back - rattle * 0.2, soon(dt, 20)); });
  // His eyes go round on their own, and neither minds the other.
  const mad = 0.18 + 0.2 * hunt + 0.5 * v('mad') + 0.3 * enraged;
  p.eyeballs.forEach((e, i) => { const q = t * (i ? 3.1 : 2.3) + i * 2; e.rotation.set(0, mad * sin(q) * (0.6 + 0.4 * sin(t * 0.7 + i)), mad * 0.9 * sin(q * 1.37 + 1)); });

  /* His tail: it was carved streaming, and it streams. */
  const lift = spring(B.tail[0], 0.06 + 0.6 * v('tail') + 0.7 * run * pace + 0.16 * pace + rear * 0.9 - buck * 0.3 + 0.3 * hk + 0.2 * up, 60, 8, dt);
  const wag = spring(B.tail[1], sin(t * 1.5) * 0.14 * (1 - min(1, abs(v('wag')))) + pace * 0.16 * sin(a) - sway + v('wag') * 0.8, 70, 7, dt);
  p.tail.forEach((g, i) => ease(g, lift * [0.9, 0.5, 0.2][i] + 0.06 * sin(a * 2 - i) * pace, 0, wag * [0.7, 0.6, 0.6][i] + 0.04 * sin(t * 2 - i), soon(dt, 26)));

  /* The roof goes round, always; and the lights round that. */
  B.turns += dt * (0.5 + 2.6 * v('runs') + 0.9 * run + 0.9 * enraged);
  B.chase += dt * (2.4 + 5 * v('runs') + 3 * enraged);
  p.roof.rotation.set(0.05 * sin(t * 1.3) + 0.1 * B.jolt, B.turns, 0.05 * cos(t * 1.1) + 0.03 * rattle);
  B.lit += (0.78 + 0.28 * v('lit') + 0.14 * enraged - B.lit) * soon(dt, 12);
  p.fire.color.setScalar(max(0.1, B.lit) * (1 + 0.05 * sin(t * 19) * sin(t * 7)));
  p.lights.forEach((g, i) => { g.visible = v('lit') > 0.9 || floor(B.chase) % 3 !== i; });

  /* His legs. */
  W.busy = AT_IT;
  const spin = v('spin');
  const off = ramp(0.02, 0.1, up);
  const goal = TAU - 0.3;
  const turning = atk === 'hindkick' ? max(ramp(0.1, 0.5, spin) * (1 - ramp(ROUND - 0.4, ROUND - 0.02, spin)), ramp(ROUND + 0.05, ROUND + 0.5, spin) * (1 - ramp(goal, TAU, spin))) : 0;
  W.legs.forEach((L, i) => {
    const f = FEET[i];
    let [x, y, z, tipped] = [v(`${f}x`), v(`${f}y`) + up, v(`${f}z`) + ahead, v(`${f}t`)];
    L.held = busy || off > 0 ? max(off, ramp(0.1, 0.4, tipped), turning, cast ? ramp(0.02, 0.2, abs(wrap(spin))) : 0, ramp(0.02, 0.1, ahead)) : 0;
    if (up > 0) { const q = sin(t * 4 + i * 1.7) * 0.05 * min(1, up * 2); y += q; z -= q; }
    // Round he goes in little steps, his forefeet to the one side and his hind feet to the other.
    if (turning) { const q = sin(spin * 3 + [0, PI, PI, 0][i]); y += 0.2 * turning * max(0, q); x += 0.14 * turning * (i < 2 ? 1 : -1) * cos(spin * 3 + [0, PI, PI, 0][i]); }
    poseFoot(m.model, i, x, y, z, tipped);
  });
  hangs(m.model);
  return { spin: wrap(spin) };
}

/* ------------------------------------------------------------ his end ------------------------------------------------------------ */

/** When: up it for the last time; down it; his knees; his chin; the lights, a third of them at a time; the roof; and the whole of it. */
export const DONE = { up: [0.2, 0.62], drop: [0.62, 0.9], again: [1.05, 1.4], folds: [1.5, 2.2], chin: [2.2, 2.7], lights: [1.5, 2.1, 2.9], roof: [2.6, 3], stops: 3.3, gone: 4.2 };

/** How each of his legs lies, from the top of it down. */
const LAID = [[-1.35, 2.7, 0.3], [-1.56, 0.04, 0.16], [-1.05, 1.87, -2.1, 0.3], [-1.1, 1.9, -2.1, 0.3]];

export function runsDown(m, dt, u, { sfx, safe }) {
  const { root, parts: p } = m.model;
  const B = (m.horse ||= { turns: 0 });
  const D = DONE;
  const side = m.deadSide || 1;
  const k = soon(dt, 18);
  const cry = ramp(0, 0.16, u) * (1 - ramp(0.5, 0.9, u));
  const up = 0.62 * ramp(...D.up, u) * (1 - ramp(...D.drop, u) ** 2) + 0.24 * ramp(...D.again, u) * (1 - ramp(D.folds[0], D.folds[0] + 0.3, u));
  const jar = u > D.drop[1] ? exp(-(u - D.drop[1]) * 8) * sin((u - D.drop[1]) * 30) : 0;
  const folds = ramp(...D.folds, u);
  const chin = ramp(...D.chin, u);
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  const b = p.body;
  b.position.x += (0 - b.position.x) * k;
  b.position.z += (V.body[2] * U - b.position.z) * k;
  ease(b, 0.04 * folds - 0.1 * cry, 0, side * 0.07 * folds + 0.03 * jar, k);
  ease(p.rump, 0, 0, 0, k);
  const stands = V.body[1] * U + up - 0.12 * ramp(D.drop[1] - 0.04, D.drop[1] + 0.06, u) * (1 - ramp(D.drop[1] + 0.1, D.again[0] + 0.2, u));
  b.position.y = 0;
  const lies = under(root, (B.keel ||= [[0, 23, -1], [0, 23.4, 6], [7, 27, 0], [-7, 27, 0]].map(([x, y, z]) => [b, x * U, (y - V.body[1]) * U, (z - V.body[2]) * U, 0])));
  b.position.y = lerp(stands, lies, folds) + 0.03 * jar;
  ease(p.neck, -0.3 * cry + 0.2 * folds * (1 - chin) + 1.02 * chin, side * 0.34 * chin, side * 0.12 * chin, k);
  ease(p.head, 0.5 * cry + 0.3 * folds * (1 - chin) - 0.5 * chin, side * 0.2 * chin, side * 0.2 * chin, k);
  p.jaw.rotation.x += (0.5 * cry + 0.05 - p.jaw.rotation.x) * k;
  p.ears.forEach((e) => ease(e, -0.5 - 0.3 * folds, 0, e.side * -0.2, k));
  p.eyeballs.forEach((e) => ease(e, 0, 0, e.side * -0.3 * chin, soon(dt, 4)));
  p.tail.forEach((g, i) => ease(g, [0.5, 0.5, 0.3][i] * folds + 0.3 * cry, 0, side * 0.2 * folds, k));
  m.model.lean = lerp(m.model.lean || 0, 0.07 * chin, k);
  m.model.tip = lerp(m.model.tip || 0, side * -0.05 * chin, k);
  m.model.lift = lerp(m.model.lift || 0, 0.9 * max(0, up - 0.06), k);
  const loose = ramp(0.02, 0.12, up);
  m.model.walk.legs.forEach((L, i) => {
    const f = FEET[i];
    const q = ramp(D.folds[0] + 0.06 * i, D.folds[1], u);
    L.held = max(loose, ramp(0, 0.1, q));
    poseFoot(m.model, i, 0, LEAPS[`${f}y`] * loose + up, LEAPS[`${f}z`] * loose, LEAPS[`${f}t`] * loose);
    // One foreleg under him and the other out before him; and his hind ones folded.
    LAID[i].forEach((r, j) => [L.hip, L.knee, L.foot, L.toes][j].quaternion.slerp(_q.setFromEuler(_e.set(r, 0, j ? 0 : (i & 1 ? -0.22 : 0.22), 'ZXY')), q));
  });
  // The roof over him, slower and slower; and a third of its lights at a time.
  B.turns += dt * 2.2 * (1 - ramp(0.6, D.stops, u));
  // And it comes down the pole, and stops over him like an umbrella.
  const down = ramp(...D.roof, u) ** 2;
  p.roof.position.y = lerp(V.pole.roof, V.pole.shut, down - 0.06 * sin(PI * ramp(D.roof[1], D.roof[1] + 0.2, u))) * U;
  p.roof.rotation.set(0.12 * chin, B.turns, 0.07 * chin * side);
  p.lights.forEach((g, i) => { g.visible = u < D.lights[i]; });
  p.fire.color.setScalar(max(0.06, 0.95 * (1 - ramp(2.4, 3.2, u))));
  hangs(m.model);

  const beat = (key, when, f) => { if (B[key] || u < when) return; B[key] = true; safe(f); };
  const g = m.game;
  beat('landed', D.drop[1], () => { g.fx.dust(m.x, m.y, m.z, 14, 2.6, 0xa09a90); sfx(g, 70, 0.4, 'square', 0.16, -30); g.shake(0.4); });
  beat('down', D.folds[1], () => { for (let i = 0; i < 8; i++) g.fx.dust(m.x + sin(i * 0.785) * 2.4, m.y, m.z + cos(i * 0.785) * 2.4, 4, 1.8, 0xa09a90); sfx(g, 48, 0.7, 'square', 0.18, -14); g.shake(0.4); });
  beat('shut', D.roof[1], () => { sfx(g, 150, 0.3, 'square', 0.14, -60); sfx(g, 900, 0.5, 'triangle', 0.06, -200); g.shake(0.3); });
  // The waltz, and every bar of it lower than the last.
  [0.1, 0.3, 0.5, 0.95, 1.2, 1.45, 1.9, 2.3, 2.75].forEach((when, i) => beat(`note${i}`, when, () => sfx(g, [392, 494, 494, 370, 440, 440, 294, 330, 262][i] * (1 - 0.03 * i), 0.3 + 0.05 * i, 'triangle', 0.1, -6 * i)));
}
