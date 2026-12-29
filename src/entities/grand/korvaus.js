import * as THREE from 'three';
import { carriage, clamp, ease, glance, lerp, ramp, soon, spring, under } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { placeOf } from '../fighterMoves.js';
import { giveFeet, poseFoot, settleFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { looseChain, swingChain } from '../looseChain.js';
import { along } from './fighterBody.js';
import { KORVAUS, KORVAUS_U as U, korvausForm } from './korvausForm.js';

/**
 * Korvaus, the Brass Bull: how his pieces (src/entities/grand/korvausForm.js) hang together, and how he goes. He is an engine on four legs. The
 * flywheels in his flanks turn with him, and the cylinder over each drives it by a rod and a crank, one side a quarter behind the other; a ram
 * works behind every leg; the needle between his horns says how hard the fire is driven, and climbs before every blow; the flaps clap on his
 * chimneys. The whistles on his back jump as they go off. His yoke lies on his neck with a yard of chain at either end.
 *
 *   gore       down and to his right with his head, and through whoever is there and up, and up again
 *   bullrush   he scrapes the floor twice, sinks, and goes, and comes to a stand on all four with his head up
 *   stamp      up on his haunches, boxing the air, and down
 *   boiler     braced on all four; the whistles go off one by one, the needle goes round into the red, and it comes out of his mouth
 *   backkick   he looks round to see who it is, and lets them have both hind hooves
 *
 * Left alone he leans into the yoke and pushes at a wheel that is not there; looks round at the one in his own side, which does go round; plays
 * five notes to let the pressure down; and switches at flies nine hundred years dead. At the end he goes down on his knees, and then on his
 * belly, as cattle do; the fire goes out, and the wheel comes off its axle and rolls away without him.
 */
const { sin, cos, abs, max, floor, exp, PI, sqrt, asin, acos, atan2 } = Math;
const TAU = PI * 2;
/** The flywheel's rim, and how far its crank pin stands out of it: what it lies on. */
const R = 8.6 * U;
const THICK = 3.5 * U;
const V = KORVAUS;
const NEVER = { test: () => false };
/** When his legs are at something other than going somewhere: his rush is a run. */
const AT_IT = /wind|gore|stamp|boiler|backkick|recover/;
const SIDES = [1, -1];
const wrap = (a) => atan2(sin(a), cos(a));

export function buildKorvaus() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const form = korvausForm();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const from = (at, base, side = 1) => [at[0] * side - (base[0] || 0), at[1] - base[1], at[2] - base[2]];
  const flip = ([x, y, z], side) => [x * side, y, z];
  /** A pair of joints, his left and his right, hung from the same thing or from a pair. */
  const pairOf = (parent, id, at, base) => SIDES.map((side, i) => Object.assign(joint([parent].flat()[i] || parent, from(at, Array.isArray(parent) ? flip(base, side) : base, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const body = joint(root, V.body, 'hull');
  const rump = joint(body, from(V.rump, V.body), 'rump');
  const neck = joint(body, from(V.neck, V.body), 'neck');
  const yoke = joint(neck, [0, 0, 0], 'yoke');
  const head = joint(neck, from(V.head, V.neck), 'head');
  const jaw = joint(head, from(V.jaw, V.head), 'jaw');
  const ring = joint(head, from(V.ring, V.head), 'ring');
  const ears = pairOf(head, 'ear', V.ear, V.head);
  const horns = pairOf(head, 'horn', V.horn, V.head);
  const dial = joint(head, from(V.dial, V.head), 'dial');
  dial.rotation.x = -0.84;
  const needle = joint(dial, [0, 0, V.needle], 'needle');
  const blades = pairOf(body, 'blade', V.blade, V.body);
  const arms = pairOf(body, 'arm', V.arm, V.body);
  const fores = pairOf(arms, 'fore', V.fore, V.arm);
  const hooves = pairOf(fores, 'hoof', V.hoof, V.fore);
  const thighs = pairOf(rump, 'thigh', V.thigh, V.rump);
  const shanks = pairOf(thighs, 'shank', V.shank, V.thigh);
  const hocks = pairOf(shanks, 'hock', V.hock, V.shank);
  const toes = pairOf(hocks, 'toes', V.toes, V.hock);
  const fly = pairOf(body, 'fly', V.fly, V.body);
  const rods = pairOf(body, 'rod', V.fly, V.body);
  const cross = pairOf(body, 'cross', [V.slide, V.fly[1], V.fly[2]], V.body);
  const stacks = pairOf(body, 'stack', V.stack, V.body);
  const lids = stacks.map((s, i) => joint(s, from(V.lid, flip(V.stack, SIDES[i]), SIDES[i]), 'lid'));
  const pipes = V.pipes.map(([y, z, f]) => Object.assign(joint(body, from([0, y, z], V.body), 'pipe'), { f }));
  const tail = V.tail.map((at, i) => [at, i]).reduce((all, [at, i]) => [...all, joint(i ? all[i - 1] : rump, from(at, i ? V.tail[i - 1] : V.rump), `tail${'ABC'[i]}`)], []);
  tail.push(joint(tail[2], from(V.tuft, V.tail[2]), 'tuft'));
  // Four links are left on one side of it, and two on the other.
  const chains = [4, 2].map((n, k) => {
    const all = [];
    for (let i = 0; i < n; i++) all.push(joint(i ? all[i - 1] : yoke, i ? [0, -V.link, 0] : from(V.chain, V.neck, SIDES[k]), i & 1 ? 'linkB' : 'linkA'));
    return all;
  });
  const rams = [
    ...arms.map((g, i) => [g, V.arm, fores[i], V.fore, V.rams.fore, SIDES[i]]),
    ...shanks.map((h, i) => [rump, V.rump, h, V.shank, V.rams.hind, SIDES[i]]),
  ].map(([g, gAt, h, hAt, [a, b], side]) => ({
    barrel: joint(g, from(a, g === rump ? gAt : flip(gAt, side), side), 'barrel'), bar: joint(h, from(b, flip(hAt, side), side), 'bar'),
  }));
  const legs = [
    ...arms.map((hip, i) => ({ hip, knee: fores[i], foot: hooves[i], bend: 1, sole: V.pad * U, toe: 7.4 * U, heel: 4.2 * U, wide: 0.7 })),
    ...thighs.map((hip, i) => ({ hip, knee: shanks[i], foot: hocks[i], toes: toes[i], bend: 1, sole: V.hock[1] * U, toe: (V.toes[2] - V.hock[2]) * U, heel: 0, wide: 0.7 })),
  ];
  const model = {
    root, body, mat, tris: form.tris,
    parts: {
      body, rump, neck, yoke, head, jaw, ring, ears, horns, dial, needle, blades, fly, rods, cross, stacks, lids, pipes, tail, chains, rams, fire, eyes: head,
      legs: legs.map((l) => l.hip), strikers: [...horns.map((node) => ({ node, kind: 'blade' })), ...[...hooves, ...hocks].map((node) => ({ node, kind: 'claw' }))],
    },
  };
  giveFeet(model, { legs, lift: 0.15, soft: 0.02, stride: 0.84, stay: [0.68, 0.42], heels: false, roll: 0.8, busy: AT_IT, air: NEVER, give: 1.2, round: 0.75 });
  model.walk.legs.forEach((L, i) => poseFoot(model, i));
  model.settle = settle;
  drive(model, 0.6);
  rest(model);
  hangs(model);
  return model;
}

/* ------------------------------------------------------------ his works ------------------------------------------------------------ */

const _a = new THREE.Matrix4();
const _b = new THREE.Matrix4();
const _v = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);

/** Both flywheels at `turn`, one a quarter behind the other, with what they drive. */
function drive({ parts: p }, turn, off = -1) {
  SIDES.forEach((side, i) => {
    const a = turn + (i ? PI / 2 : 0);
    const [y, z] = [cos(a) * V.crank, sin(a) * V.crank];
    if (i !== off) p.fly[i].rotation.x = a;
    p.rods[i].position.set(V.slide * side * U, (V.fly[1] + y - V.body[1]) * U, (V.fly[2] + z - V.body[2]) * U);
    p.rods[i].rotation.x = asin(-z / V.rod);
    p.cross[i].position.y = (V.fly[1] + y + sqrt(V.rod ** 2 - z * z) - V.body[1]) * U;
  });
}
/** Turns `g` until its length lies along the line to `h`. */
function toward(root, g, h, length) {
  placeOf(h, root, _a);
  placeOf(g.parent, root, _b).invert();
  _v.setFromMatrixPosition(_a).applyMatrix4(_b).sub(g.position).normalize();
  g.quaternion.setFromUnitVectors(length, _v);
}
/** The rams go with the legs, wherever those are. */
function rest(model) {
  for (const { barrel, bar } of model.parts.rams) {
    toward(model.root, barrel, bar, DOWN);
    toward(model.root, bar, barrel, UP);
  }
}
/** The ring in his nose hangs down, however he holds his head, and swings; but where that is nearer to the floor than it is long it lies there, out before his nose. */
const HOOP = 8.6 * U;
const [_x, _y, _z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const _headQ = new THREE.Quaternion();
function hangs({ root, parts: { head, ring }, swing = 0 }) {
  placeOf(head, root, _a);
  _headQ.setFromRotationMatrix(_b.extractRotation(_a));
  const above = _v.copy(ring.position).applyMatrix4(_a).y + root.position.y - 0.03;
  _z.setFromMatrixColumn(_a, 2).setY(0).normalize();
  _x.crossVectors(UP, _z);
  const out = max(swing, acos(clamp(above / HOOP, 0, 1)));
  _y.copy(UP).multiplyScalar(cos(out)).addScaledVector(_z, -sin(out));
  ring.quaternion.setFromRotationMatrix(_b.makeBasis(_x, _y, _z.crossVectors(_x, _y))).premultiply(_headQ.invert());
}
/** And his tail trails out behind him rather than through the floor. */
const TUFT = -13 * U;
function trails({ root, parts: { tail } }) {
  const top = _y.setFromMatrixPosition(placeOf(tail[0], root, _a));
  const end = _x.set(0, TUFT, 0).applyMatrix4(placeOf(tail[3], root, _b)).sub(top);
  const h = top.y + root.position.y - 0.04;
  if (h + end.y >= 0) return;
  const long = Math.hypot(end.y, end.z);
  tail[0].rotation.x += max(0, acos(clamp(h / long, -1, 1)) - atan2(-end.z, -end.y));
}
function settle(m, dt) {
  settleFeet(m, dt);
  rest(m.model);
  hangs(m.model);
  trails(m.model);
}
/** How far the needle is round: at rest a quarter up, at 1 well into the red. */
const NEEDLE = (heat) => -lerp(-2.1, 2, clamp(heat, 0, 1.12));

/* ------------------------------------------------------------ what he does with himself ------------------------------------------------------------ */

/*
 * low, fwd in metres of the model; pitch (nose down), rear (up about his haunches), buck (up about his shoulders), twist and roll of the body;
 * neck and nod (down), turn (to his left), tilt; jaw, ears (laid back), tail (up); heat; shake; and each foot from where it stands, out to his
 * left, up and ahead, and how far its toe is down: l and r the forefeet, k and j the hind ones. pop is how far his whistles have come up.
 */
const FEET = ['l', 'r', 'k', 'j'];
const REST = Object.fromEntries(['low', 'fwd', 'pitch', 'rear', 'buck', 'twist', 'roll', 'neck', 'nod', 'turn', 'tilt', 'jaw', 'ears', 'tail', 'heat', 'shake', 'pop', 'push', 'swat', ...FEET.flatMap((f) => ['x', 'y', 'z', 't'].map((k) => f + k))].map((k) => [k, 0]));

const GORE = [
  [-0.8, {}],
  [-0.44, { low: 0.1, fwd: -0.2, pitch: 0.05, twist: -0.1, neck: 0.36, nod: 0.3, turn: -0.4, tilt: 0.34, ears: 0.6, tail: 0.4, heat: 0.4, lz: 0.1, rz: -0.12 }, 'out'],
  [-0.13, { low: 0.17, fwd: -0.32, pitch: 0.08, twist: -0.15, neck: 0.48, nod: 0.36, turn: -0.52, tilt: 0.42, ears: 1, tail: 0.7, heat: 0.62, lz: 0.1, rz: -0.12 }],
  [0, { low: 0.1, fwd: 0.5, pitch: 0.07, neck: 0.52, nod: 0, turn: 0, tilt: 0, ears: 1, tail: 0.5, heat: 0.7, lz: 0.62, rz: 0.4, kz: 0.3, jz: 0.46 }, 'in'],
  [0.12, { fwd: 0.64, pitch: -0.13, twist: 0.12, roll: -0.05, neck: -0.42, nod: -0.5, turn: 0.34, tilt: -0.4, jaw: 0.4, ears: 0.6, tail: 1, heat: 0.4, lz: 0.62, rz: 0.4, kz: 0.3, jz: 0.46 }, 'out'],
  [0.24, { low: 0.06, fwd: 0.6, pitch: -0.02, neck: -0.12, nod: -0.16, turn: 0.1, tilt: 0.1, jaw: 0.3, tail: 0.6, heat: 0.3, lz: 0.62, rz: 0.4, kz: 0.3, jz: 0.46 }, 'io'],
  [0.36, { fwd: 0.58, pitch: -0.1, twist: 0.06, neck: -0.34, nod: -0.4, turn: -0.14, tilt: 0.3, jaw: 0.3, tail: 0.8, heat: 0.3, lz: 0.62, rz: 0.4, kz: 0.3, jz: 0.46 }, 'out'],
  [0.62, { fwd: 0.3, pitch: -0.02, neck: -0.06, nod: -0.06, heat: 0.2, lz: 0.4, rz: 0.24, kz: 0.2, jz: 0.24 }],
  [0.95, {}],
];
const HORNS = { neck: 0.56, nod: 0.16, ears: 1 };
const RUSH = [
  [-1.1, {}],
  [-0.92, { low: 0.08, fwd: -0.1, pitch: 0.04, neck: 0.4, nod: 0.16, ears: 0.5, tail: 0.6, heat: 0.35, ry: 0.42, rz: 0.36, rt: 0.5 }, 'out'],
  [-0.76, { low: 0.12, fwd: -0.14, pitch: 0.05, neck: 0.5, nod: 0.2, ears: 0.8, tail: 0.5, heat: 0.5, ry: 0.18, rz: -0.36, rt: 0.5 }, 'in'],
  [-0.6, { low: 0.1, fwd: -0.12, pitch: 0.05, neck: 0.42, nod: 0.16, ears: 0.8, tail: 0.8, heat: 0.65, ry: 0.42, rz: 0.36, rt: 0.5 }, 'out'],
  [-0.44, { low: 0.14, fwd: -0.18, pitch: 0.06, neck: 0.54, nod: 0.2, ears: 1, tail: 0.8, heat: 0.8, ry: 0.18, rz: -0.36, rt: 0.5 }, 'in'],
  [-0.13, { ...HORNS, low: 0.28, fwd: -0.4, pitch: 0.02, tail: 1, heat: 1, shake: 0.3, lz: 0.16, kz: 0.1 }, 'out'],
  [0, { ...HORNS, low: 0.16, fwd: 0.4, pitch: 0.05, tail: 1.2, heat: 1, lz: 0.3, rz: 0.5, kz: -0.3, jz: -0.1 }, 'in'],
  [0.46, { ...HORNS, low: 0.12, fwd: 0.3, pitch: 0.05, tail: 1.2, heat: 1 }],
  [0.62, { low: 0.34, fwd: -0.24, pitch: -0.08, neck: -0.12, nod: -0.24, jaw: 0.4, tail: 0.4, heat: 0.6, lz: 0.44, rz: 0.36, kz: 0.42, jz: 0.36 }, 'out'],
  [0.86, { low: 0.16, fwd: -0.1, neck: 0.1, nod: 0.1, heat: 0.4, shake: 0.3, lz: 0.2, rz: 0.16, kz: 0.2, jz: 0.16 }],
  [1.25, {}],
];
const STAMP = [
  [-1.1, {}],
  [-0.84, { low: 0.24, fwd: -0.14, pitch: 0.08, neck: 0.36, nod: 0.24, ears: 0.6, tail: 0.9, heat: 0.4, kz: 0.24, jz: 0.16 }, 'out'],
  [-0.46, { low: 0.16, rear: 0.74, neck: -0.06, nod: 0.36, jaw: 0.3, ears: 0.4, tail: 0.8, heat: 0.7, kz: 0.34, jz: 0.22, kx: 0.06, jx: -0.06, ly: 1.7, lz: 0.2, lt: 1.2, ry: 1.36, rz: 0.12, rt: 1.3 }, 'out'],
  [-0.28, { low: 0.12, rear: 0.86, neck: -0.12, nod: 0.36, jaw: 0.5, ears: 0.6, tail: 1, heat: 0.85, kz: 0.34, jz: 0.22, kx: 0.06, jx: -0.06, ly: 1.5, lz: 0.02, lt: 1.4, ry: 2, rz: 0.36, rt: 0.8 }],
  [-0.12, { low: 0.1, rear: 0.9, neck: -0.14, nod: 0.3, jaw: 0.6, ears: 1, tail: 1, heat: 0.9, kz: 0.34, jz: 0.22, kx: 0.06, jx: -0.06, ly: 1.96, lz: 0.4, lt: 0.7, ry: 1.9, rz: 0.36, rt: 0.7 }],
  [0, { low: 0.26, pitch: 0.12, neck: 0.3, nod: 0.04, jaw: 0.2, ears: 1, tail: 0.6, heat: 0.6, kz: 0.34, jz: 0.22, lz: 0.3, rz: 0.24 }, 'in'],
  [0.1, { low: 0.46, pitch: 0.1, neck: 0.14, nod: -0.12, ears: 0.6, tail: 0.2, heat: 0.4, kz: 0.34, jz: 0.22, lz: 0.3, rz: 0.24 }, 'out'],
  [0.32, { low: 0.16, pitch: 0.02, neck: 0.2, nod: 0.1, heat: 0.3, kz: 0.3, jz: 0.2, lz: 0.26, rz: 0.2 }],
  [0.6, { low: 0.12, neck: 0.16, nod: 0.06, heat: 0.2, kz: 0.14, jz: 0.1, lz: 0.12, rz: 0.1 }],
  [1.05, {}],
];
const WIDE = { lx: 0.2, rx: -0.2, kx: 0.18, jx: -0.18, lz: 0.26, rz: 0.2, kz: -0.12, jz: -0.2 };
const BOILER = [
  [-1.15, {}],
  [-0.8, { ...WIDE, low: 0.14, fwd: -0.12, neck: -0.1, nod: 0.2, ears: 0.6, tail: 0.3, heat: 0.66, pop: 0.3 }, 'out'],
  [-0.14, { ...WIDE, low: 0.2, fwd: -0.4, pitch: -0.12, neck: -0.42, nod: 0.44, ears: 1, tail: 0.6, heat: 1.12, shake: 1, pop: 1 }],
  [0, { ...WIDE, low: 0.36, fwd: 0.3, pitch: 0.06, neck: 0.5, nod: -0.5, jaw: 1, ears: 1, tail: 1, heat: 1, shake: 0.8, pop: 0.6 }, 'in'],
  [0.24, { ...WIDE, low: 0.36, fwd: 0.12, pitch: 0.05, neck: 0.5, nod: -0.5, jaw: 1, ears: 1, tail: 0.8, heat: 0.7, shake: 0.8 }, 'out'],
  [0.8, { ...WIDE, low: 0.32, fwd: 0.02, pitch: 0.04, neck: 0.5, nod: -0.42, jaw: 0.8, ears: 0.6, heat: 0.16, shake: 0.4 }],
  [1.1, { low: 0.16, neck: 0.3, nod: 0.1, jaw: 0.2 }],
  [1.5, {}],
];
const KICK = [
  [-0.75, {}],
  [-0.4, { low: 0.08, fwd: 0.08, twist: -0.12, neck: 0.04, nod: 0.1, turn: -1.24, tilt: 0.12, ears: 0.8, tail: 0.6, heat: 0.4, lz: 0.2, rz: 0.12 }, 'out'],
  [-0.13, { low: 0.16, fwd: 0.22, buck: 0.16, twist: -0.1, neck: 0.12, nod: 0.12, turn: -1.1, tilt: 0.12, ears: 1, tail: 0.9, heat: 0.55, lz: 0.2, rz: 0.12, ky: 0.34, kz: 0.4, kt: 0.4, jy: 0.26, jz: 0.34, jt: 0.4 }],
  [0, { low: 0.06, fwd: 0.02, buck: 0.5, neck: 0.12, nod: 0.12, turn: -0.4, ears: 1, tail: 1.6, heat: 0.6, lz: 0.2, rz: 0.12, ky: 1.66, kz: -1.56, kt: 1.5, jy: 1.5, jz: -1.46, jt: 1.5 }, 'in'],
  [0.1, { low: 0.04, buck: 0.56, neck: 0.14, nod: 0.14, turn: -0.2, ears: 0.8, tail: 1.7, heat: 0.5, lz: 0.2, rz: 0.12, ky: 1.84, kz: -1.62, kt: 1.6, jy: 1.7, jz: -1.54, jt: 1.6 }, 'out'],
  [0.36, { low: 0.2, fwd: 0.04, pitch: -0.03, neck: 0.1, tail: 0.4, heat: 0.2, lz: 0.2, rz: 0.12, kz: 0.1, jz: 0.02 }, 'in'],
  [0.56, { low: 0.08, lz: 0.1, rz: 0.06 }],
  [0.9, {}],
];
export const MOVES = { gore: { wind: 0.8, rows: GORE }, bullrush: { wind: 1.1, rows: RUSH }, stamp: { wind: 1.1, rows: STAMP }, boiler: { wind: 1.15, rows: BOILER }, backkick: { wind: 0.75, rows: KICK } };

/** Which of his whistles are going, in the last of the boiler's windup and while he lets the pressure down: 0 to 1 for the `i`th. */
const piped = (s, i, wind) => ramp(0.12 + i * 0.15, 0.2 + i * 0.15, 1 + s / wind) * (1 - ramp(0, 0.5, s));
export const NOTES = { from: 2, each: 0.5, order: [4, 2, 3, 1, 0] };
export const note = (T, i) => { const u = (T - NOTES.from) / NOTES.each - NOTES.order.indexOf(i); return ramp(0, 0.12, u) * (1 - ramp(0.7, 1, u)); };

/* What he does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
const LEANS = { low: 0.16, fwd: 0.34, pitch: 0.09, neck: 0.42, nod: 0.12, ears: 0.6, tail: 0.3, heat: 0.7, push: 1 };
const HABITS = [
  ['wheel', [
    [0.3, {}], [1.3, LEANS], [4.8, { ...LEANS, fwd: 0.4, low: 0.2, heat: 0.95 }], [5.2, { low: 0.22, fwd: 0.5, pitch: 0.12, neck: 0.5, nod: 0.2, heat: 0.8 }, 'in'],
    [5.9, { low: 0.06, neck: 0.3, nod: 0.24, jaw: 0.3, heat: 0.2 }], [7.4, {}],
  ]],
  ['looks', [
    [0.3, {}], [1.2, { neck: 0.04, nod: 0.06, turn: 1.3, tilt: -0.14, twist: 0.06 }], [3.6, { neck: 0.04, nod: 0.14, turn: 1.36, tilt: -0.24, twist: 0.06, heat: 0.3 }],
    [4, { neck: -0.1, nod: -0.16, turn: 1.1, jaw: 0.3, heat: 0.6 }, 'out'], [5.2, {}],
  ]],
  ['notes', [
    [0.3, {}], [1.8, { low: 0.05, neck: -0.08, nod: 0.04, heat: 0.95, shake: 0.4 }], [4.5, { neck: -0.12, nod: -0.14, ears: -0.4, heat: 0.12 }], [5.8, {}],
  ]],
  ['flies', [
    [0.3, {}], [0.8, { swat: 1, ears: 0.3 }], [2.2, { swat: 1, neck: 0.1, turn: -0.9, nod: 0.06 }], [2.7, { swat: 1, neck: 0.12, ky: 0.36, kz: 0.1, kt: 0.5 }], [2.86, { swat: 1, neck: 0.12, low: 0.03 }, 'in'], [3.4, { shake: 0.6 }], [4, {}],
  ]],
];
export const KORVAUS_KIND = { habits: HABITS, beat: { every: 11 } };
const { every: EVERY } = KORVAUS_KIND.beat;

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
  const B = (m.korvaus ||= { calm: 1, turn: 0, heat: { x: 0.2, v: 0 }, lid: [{ x: 0, v: 0 }, { x: 0, v: 0 }], tail: [{ x: 0, v: 0 }, { x: 0, v: 0 }], ring: { x: 0, v: 0 }, sway: { x: 0, v: 0 }, blades: [0, 0], pops: V.pipes.map(() => ({ x: 0, v: 0 })), jolt: 0 });
  const C = carriage(m, dt, { t, look, breaths: 1.5, every: 3.8 });
  const { pace, run, a } = C;
  const calm = !atk && /^(idle|wander)$/.test(m.state || 'idle');
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  B.jolt = max(hk, B.jolt - dt * 2.6);

  /* An attack, or one of his habits: both are runs of poses. */
  const G = glance(m, t, EVERY);
  const T = G.into * EVERY;
  if (calm) {
    if (T < 0.3) B.habit = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null;
  } else B.habit = null;
  const P = move ? along(move.rows, REST, s, windS, move.wind) : B.habit ? along(B.habit[1], REST, T, 1, 1) : REST;
  const own = move ? 1 : ramp(0.6, 1, C.still);
  const v = (k) => P[k] * own;
  m.habit = !move && own > 0.5 && B.habit && T > 0.3 && T < B.habit[1].at(-1)[0] ? B.habit[0] : null;
  const quick = soon(dt, move ? 48 : 10);
  const shake = v('shake') * sin(t * 53);
  const tremble = 0.4 * B.jolt * sin(t * 44);

  /* His body, on its feet or tipped about the ones it is on. */
  const [rear, buck] = [v('rear'), v('buck')];
  const [ry, rz] = about(V.thigh, -rear);
  const [by, bz] = about(V.arm, buck);
  const low = v('low') + 0.03 + pace * (0.03 + 0.04 * run) + hk * 0.07;
  const b = p.body;
  const rate = soon(dt, move ? 52 : 16);
  b.position.x += (-C.roll * 0.9 + shake * 0.016 - b.position.x) * rate;
  b.position.y += ((V.body[1] + ry + by) * U - low + C.rise * 0.8 + C.breath * 0.01 - b.position.y) * rate;
  b.position.z += ((V.body[2] + rz + bz) * U + v('fwd') + v('push') * 0.05 * sin(t * 8.4) - b.position.z) * rate;
  const tip = v('pitch') - rear + buck + C.pitch * 0.8 - hk * 0.05;
  ease(b, tip, v('twist') + C.yaw0 * 0.8, C.roll * 0.8 + v('roll') + shake * 0.014 + tremble * 0.05, rate);
  ease(p.rump, -0.3 * C.spine + 0.14 * rear - 0.1 * buck - v('pitch') * 0.3, -C.yaw0 * 1.5 - v('twist') * 0.8 + v('push') * 0.05 * sin(t * 4.2), -C.roll * 1.1 + v('push') * 0.05 * sin(t * 4.2), rate);

  /* His neck and head: low when he means it, and level whatever his back is doing. */
  const hunt = calm ? 0 : 1;
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.2, -0.36, 0.36), 34, 8, dt);
  const down = move ? 0 : 0.05 + 0.18 * hunt + 0.14 * run - 0.1 * C.high * (1 - hunt) + 0.1 * enraged;
  const ahead = (move ? 0 : 1) * (1 - abs(v('turn')) * 0.7);
  ease(p.neck, v('neck') + down + C.nod * 0.6 - tip * 0.55 + C.breath * 0.01 - hk * 0.24, v('turn') * 0.5 + (C.yaw * 0.45 + sway) * ahead - C.yaw0 * 0.6 + tremble * 0.1, v('tilt') * 0.3 + tremble * 0.12, quick);
  ease(p.head, v('nod') + down * 0.5 + C.nod * 0.5 - tip * 0.35 - hk * 0.3, v('turn') * 0.62 + (C.yaw * 0.5 + sway * 0.6) * ahead - C.yaw0 * 0.3 + tremble * 0.16, v('tilt') * 0.8 + C.tilt * 0.7 * ahead + shake * 0.03 - C.roll * 0.5, quick);
  const pant = C.tired * 0.12 * (1 + C.breath);
  p.jaw.rotation.x += (0.62 * v('jaw') + pant + hk * 0.3 + 0.05 * hunt - p.jaw.rotation.x) * soon(dt, move ? 44 : 12);
  p.ears.forEach((e, i) => {
    const back = v('ears') * 0.8 + 0.35 * hunt * (move ? 0 : 1) + 0.4 * run + hk * 0.5;
    const flick = C.ears[i] + v('swat') * 0.7 * max(0, sin(t * 7 + i * 2)) ** 3;
    ease(e, 0.5 * flick, e.side * (0.62 * back + 0.5 * flick), e.side * (0.12 * C.high - 0.4 * back - 0.16 + 0.1 * sin(2 * a) * pace), soon(dt, 20));
  });
  const nose = b.rotation.x + p.neck.rotation.x + p.head.rotation.x;
  m.model.swing = clamp(spring(B.ring, nose, 90, 5, dt) - nose, -0.9, 1.2);

  /* Its fire. */
  const heat = spring(B.heat, (move || v('heat') > 0.02 ? 0.18 + v('heat') * 0.86 : 0.24 + 0.24 * run + 0.06 * sin(t * 0.8)) + 0.2 * enraged * (1 - v('heat')) + hk * 0.3, 60, 9, dt);
  p.needle.rotation.z = NEEDLE(heat + (0.012 + 0.03 * max(0, heat - 0.5)) * sin(t * 31));
  const lit = 0.72 + 0.26 * clamp(heat, 0, 1.1) + (0.05 + 0.05 * heat) * sin(t * 17) * sin(t * 6.1);
  p.fire.color.setRGB(lit, lit * (0.92 + 0.08 * heat), lit * (0.8 + 0.26 * heat));

  /* The flywheels turn with him over the floor, faster as he is driven; alone he comes back to the time everybody has. */
  const labour = v('push');
  const over = (info.spd || 0) / (R * (m.baseScale || 1));
  B.turn += dt * ((0.7 + over * 0.9 + (move ? 7 * v('heat') : 0) + 2 * enraged) * (1 - labour * 0.94) - 6 * B.jolt + labour * 1.4 * cos(t * 8.4));
  if (calm) B.turn += wrap(t * 0.7 - B.turn) * soon(dt, 1.6) * C.still * (1 - labour);
  drive(m.model, B.turn);
  const puff = max(0, sin(B.turn * 2));
  p.lids.forEach((g, i) => {
    const open = spring(B.lid[i], 0.34 + 0.5 * heat * (i ? puff : 1 - puff) + 0.6 * max(0, heat - 0.6) + 0.5 * v('pop') + B.jolt * 0.6, 240, 14, dt);
    g.rotation.x = -0.78 - clamp(open, 0, 1.25);
  });
  p.stacks.forEach((g, i) => { g.rotation.z = (0.012 + 0.03 * v('shake')) * sin(t * 37 + i); });
  p.pipes.forEach((g, i) => {
    const goes = move && atk === 'boiler' ? piped(s, i, windS) : m.habit === 'notes' ? note(T, i) : 0;
    const up = spring(B.pops[i], goes * (0.8 + 0.2 * sin(t * 61 + i)) + 0.24 * B.jolt * (i & 1), 320, 17, dt);
    g.position.y = (V.pipes[i][0] - V.body[1] + max(-0.6, up * 2.2)) * U;
    g.rotation.z = 0.07 * sin(t * 57 + i * 2) * goes;
    g.scale.set(0.72 + 0.3 * g.f, g.f * (1 + 0.06 * goes), 0.72 + 0.3 * g.f);
    // The first of them is what shears off when he is half gone: there is a stub left, and that is bent.
    if (i === 0 && enraged) {
      g.scale.y = 0.3;
      g.rotation.z = 0.5;
    }
  });
  B.notes = m.habit === 'notes' ? T : null;

  /* His tail: it hangs, streams behind him at a run, and switches at what is not there. */
  const lift = spring(B.tail[0], 0.06 + 0.9 * v('tail') + 0.8 * run + rear * 1.25 - v('pitch') * 0.6 - buck * 0.6 + 0.2 * hk, 60, 8, dt);
  const wag = spring(B.tail[1], sin(t * 1.3) * 0.12 + pace * 0.16 * sin(a) - sway + v('swat') * 0.75 * sin(t * 5.4) + (move ? 0.2 * sin(t * 9) : 0), 60, 7, dt);
  p.tail.forEach((g, i) => ease(g, lift * [0.9, 0.34, 0.1, -0.1][i] - 0.05 * i + 0.06 * sin(a * 2 - i) * pace, 0, wag * [0.8, 0.7, 0.6, 0.4][i] + 0.05 * sin(t * 2.2 - i) * (1 + 3 * v('swat')), soon(dt, 26)));

  /* His legs. */
  W.busy = labour > 0.05 || (!move && B.habit?.[0] === 'flies' && v('ky') > 0.02) ? { test: () => true } : AT_IT;
  W.legs.forEach((L, i) => {
    const f = FEET[i];
    let [x, y, z, tipped] = [v(`${f}x`), v(`${f}y`), v(`${f}z`), v(`${f}t`)];
    // A foot with its toe down is in the air, or scraping: it is the pose's, and takes no steps of its own.
    L.held = move ? ramp(0.1, 0.4, tipped) : 0;
    if (labour > 0.05) {
      // He treads and treads, and his hooves slip back.
      const u = ((t * 4.2) / TAU + [0, 0.5, 0.5, 0][i]) % 1;
      const up = u < 0.4 ? sin((u / 0.4) * PI) : 0;
      L.held = ramp(0.05, 0.3, labour);
      y += up * 0.34 * labour;
      z += labour * (u < 0.4 ? lerp(-0.34, 0.14, u / 0.4) : lerp(0.14, -0.34, (u - 0.4) / 0.6)) + 0.06;
      tipped += up * 0.4 * labour;
    }
    poseFoot(m.model, i, x, y, z, tipped);
  });
  // The plate over a shoulder goes with the leg under it.
  p.blades.forEach((g, i) => {
    B.blades[i] += (clamp(W.legs[i].hip.rotation.x * 0.3, -0.3, 0.3) - B.blades[i]) * soon(dt, 20);
    g.rotation.x = B.blades[i];
  });
  swings(m, dt, B);
  return {};
}

/** What is left of the chains he pulled with. */
function swings(m, dt, B) {
  if (!m.obj || !(dt > 0)) return;
  const size = m.obj.scale.y;
  B.chains ||= m.model.parts.chains.map((all) => looseChain(all, V.link * U, { drag: 1.8, thick: 0.1 * size }));
  m.model.root.updateMatrix();
  m.obj.updateMatrix();
  for (const c of B.chains) swingChain(c, dt, { size, floor: m.y });
}

/* ------------------------------------------------------------ his end ------------------------------------------------------------ */

/** When: the knees, the belly, the fire, the wheel off its axle, when it goes over, when it lies still; and the whole of it. */
export const DONE = { knees: 0.5, belly: 1.15, out: 2, off: 1.75, over: 3.1, flat: 3.9, gone: 4.1 };
const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);

/** Where the wheel of his `side` is, `u` seconds in, once it is off: it drops to the floor, rolls out ahead in a long bend, and goes over like a coin. */
function rolled(u, side, from) {
  const w = u - DONE.off;
  const out = ramp(0, 0.24, w);
  const drop = clamp(w / 0.26, 0, 1);
  const fallen = lerp(from[1], R, drop * drop) + (w > 0.26 ? abs(sin((w - 0.26) * 11)) * 0.16 * exp(-(w - 0.26) * 5) : 0);
  const go = clamp((w - 0.2) / (DONE.flat - DONE.off - 0.2), 0, 1);
  const far = 2.5 * (1 - (1 - go) ** 1.8);
  const bend = 0.5 * far;
  const lean = u < DONE.over ? 0.16 * ramp(0.2, 0.9, w) : lerp(0.16, PI / 2, ramp(DONE.over, DONE.flat - 0.24, u) ** 1.6) + 0.12 * exp(-(u - DONE.over) * 3) * sin((u - DONE.over) * 19) * ramp(DONE.over, DONE.over + 0.2, u);
  const heading = side * bend * 0.7;
  return {
    at: [from[0] + side * (0.42 * out + 0.32 * bend * bend + 0.1 * far), max(R * abs(cos(lean)) + THICK * sin(lean), fallen * cos(lean)), from[2] + far * cos(heading * 0.5)],
    lean, heading, spin: far / R,
  };
}

export function goesDown(m, dt, u, { sfx, bodyPoint, safe }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.korvaus ||= {});
  const side = m.deadSide || 1;
  const k = soon(dt, 14);
  const cry = ramp(0, 0.2, u) * (1 - ramp(0.4, 0.8, u));
  const knees = ramp(0.1, DONE.knees, u);
  const belly = ramp(DONE.knees + 0.1, DONE.belly, u);
  const limp = ramp(1.1, 2.2, u);
  const jar = u > DONE.belly ? exp(-(u - DONE.belly) * 6) * sin((u - DONE.belly) * 26) : 0;
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  const b = p.body;
  const bow = 0.34 * knees * (1 - belly) - 0.06 * cry;
  const [ry, rz] = about(V.thigh, bow);
  b.position.x += (side * -0.05 * limp - b.position.x) * k;
  b.position.z += ((V.body[2] + rz) * U + 0.1 * knees - b.position.z) * k;
  ease(b, bow, 0, side * (0.09 * belly + 0.05 * jar) + 0.02 * sin(u * 40) * (1 - belly), k);
  ease(p.rump, 0.04 * belly, side * 0.08 * belly, side * 0.1 * belly, k);
  // He comes to rest on the pan of him and the keel of his breast, wherever those are.
  const stands = (V.body[1] + ry) * U - 0.1 * knees;
  b.position.y = 0;
  const lies = under(root, (B.keel ||= [[b, 0, (20.7 - V.body[1]) * U, (12 - V.body[2]) * U, 0], [b, 0, (18.9 - V.body[1]) * U, (-6 - V.body[2]) * U, 0], ...SIDES.map((x) => [b, x * 9 * U, (24 - V.body[1]) * U, (10 - V.body[2]) * U, 0]), [p.rump, 0, (24.6 - V.rump[1]) * U, (-20 - V.rump[2]) * U, 0]]));
  b.position.y = max(lies, lerp(stands, lies, belly)) + max(0, jar) * 0.05;

  const lay = ramp(1.2, 2, u);
  ease(p.neck, -0.44 * cry + 0.2 * knees * (1 - belly) - bow * 0.5 + 0.12 * lay, side * 0.34 * lay, side * 0.12 * lay, k);
  ease(p.head, -0.5 * cry + 0.1 * limp - 0.12 * lay, side * 0.3 * lay, side * -0.3 * lay, k);
  p.jaw.rotation.x += (0.5 * cry + 0.24 * limp - p.jaw.rotation.x) * k;
  p.ears.forEach((e) => ease(e, 0, e.side * 0.4 * cry, e.side * (-0.5 * limp - 0.16), k));
  p.tail.forEach((g, i) => ease(g, lerp([0.3, 0.1, 0, 0][i], [0.5, 0.42, 0.4, 0.3][i], belly) - 0.3 * cry * (i ? 0 : 1), side * 0.16 * limp, side * 0.12 * limp, k));

  /* The fire goes out of him, the needle falls, and the last whistle runs down. */
  const heat = u < 0.3 ? 1 : max(0, 1 - (u - 0.3) / (DONE.out - 0.3));
  p.needle.rotation.z += (NEEDLE(heat * 1.05 + 0.02 * heat * sin(u * 60)) - p.needle.rotation.z) * k;
  const lit = max(0.1, 0.1 + 0.95 * heat ** 0.8 * (0.86 + 0.14 * sin(u * 23)));
  p.fire.color.setRGB(lit, lit * 0.84, lit * 0.7);
  p.lids.forEach((g, i) => { g.rotation.x += (-0.78 - 1.1 * heat * (0.5 + 0.5 * sin(u * 21 + i * PI)) - g.rotation.x) * k; });
  p.stacks.forEach((g) => { g.rotation.z *= 1 - k; });
  p.pipes.forEach((g, i) => { g.position.y = (V.pipes[i][0] - V.body[1] + 2 * heat * (u > 0.3 + i * 0.2 ? max(0, 1 - (u - 0.3 - i * 0.2) / 0.5) : 0)) * U; });

  /* His forelegs fold under him, and then his hind ones. */
  W.legs.forEach((L, i) => {
    const fore = i < 2;
    const x = (i & 1 ? -1 : 1) * 0.08 * belly;
    const mine = fore ? knees : belly;
    // The one under, sole up; the other flat along the floor from the hock.
    if (fore) poseFoot(m.model, i, x, 0.16 * sin(PI * mine) + 0.03 * mine, lerp(-0.42 * mine, 0.16, belly), 2.7 * mine);
    else poseFoot(m.model, i, x + (i & 1 ? -1 : 1) * 0.12 * belly, 0.07 * mine, 0.7 * mine, -1.05 * mine);
  });
  p.blades.forEach((g, i) => { g.rotation.x += (clamp(W.legs[i].hip.rotation.x * 0.12, -0.2, 0.2) - g.rotation.x) * k; });

  /* The wheels run away with nothing to turn, and then the one on the side he leans from comes off, and goes. */
  const off = side > 0 ? 1 : 0;
  B.turn = (B.turn || 0) + dt * (1 + 13 * cry + 9 * ramp(0.4, 1, u)) * (1 - ramp(1.6, 3, u));
  const free = u >= DONE.off;
  drive(m.model, B.turn, free ? off : -1);
  if (free) {
    const g = p.fly[off];
    if (!B.hub) {
      _p.setFromMatrixPosition(placeOf(g, root, _m));
      B.hub = [_p.x, _p.y, _p.z];
      B.spun = g.rotation.x;
    }
    const way = SIDES[off];
    const Q = rolled(u, way, B.hub);
    // Upright its axle lies across him; it goes over away from him.
    _q.setFromEuler(_e.set(0, Q.heading, way * -Q.lean, 'YZX')).multiply(TURN.setFromAxisAngle(ACROSS, B.spun + Q.spin));
    _m.compose(_p.set(...Q.at), _q, _s);
    _m.premultiply(placeOf(g.parent, root, _b).invert()).decompose(g.position, g.quaternion, g.scale);
  }
  rest(m.model);
  m.model.swing = 0.12 * sin(u * 9) * exp(-u);
  hangs(m.model);
  trails(m.model);
  swings(m, dt, B);

  const beat = (key, at, f) => {
    if (B[key] || u < at) return;
    B[key] = true;
    safe(f);
  };
  const g = m.game;
  beat('knelt', DONE.knees, () => {
    const q = bodyPoint(m, 2.2, 0);
    g.fx.dust(q.x, m.y, q.z, 10, 2.4, 0xb8a070);
    sfx(g, 62, 0.4, 'square', 0.15, -28);
    g.shake(0.3);
  });
  beat('down', DONE.belly, () => {
    for (let i = 0; i < 8; i++) g.fx.dust(m.x + sin(i * 0.785) * 3, m.y, m.z + cos(i * 0.785) * 3, 4, 2, 0xb8a070);
    sfx(g, 38, 0.9, 'square', 0.22, -12);
    g.shake(0.6);
  });
  beat('last', DONE.belly + 0.15, () => sfx(g, 1240, 1.7, 'triangle', 0.09, -900));
  beat('dropped', DONE.off + 0.26, () => {
    sfx(g, 210, 0.5, 'triangle', 0.14, -40);
    g.shake(0.2);
  });
  beat('lies', DONE.flat - 0.2, () => {
    sfx(g, 330, 0.9, 'triangle', 0.12, -30);
    g.shake(0.15);
  });
}
const ACROSS = new THREE.Vector3(1, 0, 0);
const TURN = new THREE.Quaternion();
