import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../data/grandBosses.js';
import { carriage, clamp, ease, glance, lerp, ramp, soon, spring, under } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { placeOf } from '../fighterMoves.js';
import { giveFeet, poseFoot, settleFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { hangQuills } from '../quills.js';
import { along } from './fighterBody.js';
import { carriedOn, landsAt } from './leap.js';
import { MANE, REGULON, REGULON_U as U, regulonForm } from './regulonForm.js';

/**
 * Regulon, the Clockwork Lion: how his pieces (src/entities/grand/regulonForm.js) hang together, and how he goes. He is a cat, wound up: his
 * shoulder blades ride up under his weight, he creeps when he hunts and bunches before he springs; and the key in his back turns all the while, the
 * wheels in his flanks with it, and his tail, which is a pendulum, keeps the time. Before every blow the key winds itself back, and in the blow it runs.
 *
 *   maul        up on his haunches with his arms wide, and both paws together on whoever is there, and raked back
 *   pounce      down, and his hindquarters working; and then he is at the other end of the hall
 *   ninthroar   he sits back and breathes in, the hours light on his breast one after another, up to the ninth: and there it is
 *   manequills  he rolls himself up like a hedgehog, stands, and shakes himself like a dog
 *   sunmouth    every claw in the floor and his jaw off its catch, and there is the sun behind it
 *
 * Left alone he tries for the tenth hour, and all that comes of it is a noise from the spring; scratches under his collar; has a loose wheel out of
 * his mouth to play with; and stretches, and yawns daylight. At the end he sits down as he was made to; the key stops; and the hand on his breast,
 * that has stood at the ninth since the spring broke, goes on. It strikes ten. He puts his head down on his paws.
 */
const { sin, cos, abs, max, min, floor, exp, PI, acos, atan2, hypot, tanh } = Math;
const TAU = PI * 2;
const V = REGULON;
const NEVER = { test: () => false };
const ALWAYS = { test: () => true };
/** When his legs are at something other than going somewhere. */
const AT_IT = /wind|maul|pounce|ninthroar|manequills|sunmouth|recover/;
const SIDES = [1, -1];
const wrap = (a) => atan2(sin(a), cos(a));

/** What of him comes to the floor when he lies down: his belly, the under side of his rump, and his chin. */
const KEEL = (p) => [[p.body, 0, -11 * U, 4 * U, U], [p.body, 0, -10 * U, -6 * U, U], [p.rump, 0, -9 * U, -10 * U, U], [p.jaw, 0, -4 * U, 8 * U, U]];

export function buildRegulon() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const form = regulonForm();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const from = (at, base, side = 1) => [at[0] * side - (base[0] || 0), at[1] - base[1], at[2] - base[2]];
  const flip = ([x, y, z], side) => [x * side, y, z];
  /** A pair of joints, his left and his right, hung from the same thing or from a pair. */
  const pairOf = (parent, id, at, base) => SIDES.map((side, i) => Object.assign(joint([parent].flat()[i] || parent, from(at, Array.isArray(parent) ? flip(base, side) : base, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const body = joint(root, V.body, 'trunk');
  const rump = joint(body, from(V.rump, V.body), 'rump');
  const neck = joint(body, from(V.neck, V.body), 'neck');
  const head = joint(neck, from(V.head, V.neck), 'head');
  const jaw = joint(head, from(V.jaw, V.head), 'jaw');
  const lids = joint(head, from(V.lid, V.head), 'lids');
  const ears = pairOf(head, 'ear', V.ear, V.head);
  const key = joint(body, from(V.key, V.body), 'key');
  const coil = joint(rump, from(V.coil, V.rump), 'coil');
  const dial = joint(body, from(V.dial, V.body), 'dial');
  const hour = joint(dial, from(V.hands, V.dial), 'hour');
  const minute = joint(dial, from([0, V.hands[1], V.hands[2] + 0.7], V.dial), 'minute');
  hour.rotation.z = NINE;
  const blades = pairOf(body, 'blade', V.blade, V.body);
  const arms = pairOf(blades, 'arm', V.arm, V.blade);
  const fores = pairOf(arms, 'fore', V.fore, V.arm);
  const paws = pairOf(fores, 'paw', V.paw, V.fore);
  const claws = pairOf(paws, 'claws', V.claws, V.paw);
  const thighs = pairOf(rump, 'thigh', V.thigh, V.rump);
  const shanks = pairOf(thighs, 'shank', V.shank, V.thigh);
  const hocks = pairOf(shanks, 'hock', V.hock, V.shank);
  const toes = pairOf(hocks, 'toes', V.toes, V.hock);
  const tail = V.tail.reduce((all, at, i) => [...all, joint(i ? all[i - 1] : rump, from(at, i ? V.tail[i - 1] : V.rump), ['tailA', 'tailB', 'tailC', 'bob'][i])], []);
  // Each of them turns the next: the other way, and by as many teeth.
  const train = SIDES.flatMap((side) => V.train.map(([y, z, , n], i) => Object.assign(joint(body, from([side * 7.2, y, z], V.body), `gear${i}`), { by: (i & 1 ? -1 : 1) * (V.train[0][3] / n) })));
  const toy = joint(root, [0, 4.8, 36], 'toy');
  toy.rotation.order = 'YXZ';
  toy.visible = false;
  const hours = lamps(dial);
  const mane = maneOf(root, form, mat, { head, neck });

  const legs = [
    ...arms.map((hip, i) => ({ hip, knee: fores[i], foot: paws[i], bend: -1, sole: V.sole * U, toe: 6 * U, heel: 1.4 * U, wide: 1.15 })),
    ...thighs.map((hip, i) => ({ hip, knee: shanks[i], foot: hocks[i], toes: toes[i], bend: 1, sole: V.hock[1] * U, toe: (V.toes[2] - V.hock[2]) * U, heel: 0, wide: 0.8 })),
  ];
  const parts = {
    body, rump, neck, head, jaw, lids, ears, key, coil, dial, hour, minute, hours, blades, claws, tail, train, toy, mane, fire, eyes: head, bust: head, bustRoom: 1.05,
    legs: legs.map((l) => l.hip), strikers: [...paws, ...hocks].map((node) => ({ node, kind: 'claw' })),
  };
  parts.keel = KEEL(parts);
  const model = { root, body, mat, tris: form.tris, parts };
  giveFeet(model, { legs, lift: 0.16, soft: 0.02, stride: 0.76, heels: false, roll: 0.8, busy: AT_IT, air: NEVER });
  model.walk.legs.forEach((L, i) => poseFoot(model, i));
  model.settle = (m, dt) => {
    settleFeet(m, dt);
    hangs(model, m.regulon?.swung || 0);
    mane.draw();
  };
  jaw.rotation.x = SHUT;
  hangs(model);
  shows(model, 0);
  mane.draw();
  return model;
}
/** His jaw as it is carved is not quite shut. */
const SHUT = -0.13;
/** Where the hands stand: at the ninth hour, and at the tenth. */
const NINE = PI / 2;
const TEN = PI / 3;

/** A light at every hour of his dial, of which as many show as he has got to. */
function lamps(dial) {
  const geo = new THREE.BoxGeometry(1.5 * U, 1.5 * U, 0.8 * U);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffc040, toneMapped: false }), 12);
  const q = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    const a = ((i + 1) / 12) * TAU;
    q.position.set(sin(a) * 6 * U, (V.hands[1] - V.dial[1] + cos(a) * 6) * U, 1.9 * U);
    q.rotation.z = PI / 4 - a;
    q.updateMatrix();
    mesh.setMatrixAt(i, q.matrix);
  }
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (V.hands[1] - V.dial[1]) * U, 0), 8 * U);
  mesh.count = 0;
  mesh.visible = false;
  dial.add(mesh);
  return mesh;
}
function shows({ parts: { hours } }, n) {
  hours.count = clamp(floor(n + 0.02), 0, 12);
  hours.visible = hours.count > 0;
}

/** His mane, quill by quill: each knows how far round it is (`w`, 0 over his brow), which row it is in, and how large it is. */
function maneOf(root, form, mat, on) {
  const basis = new THREE.Matrix4();
  const [x, y, z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const all = { gold: [], copper: [] };
  MANE.forEach((R, row) => {
    for (let i = 0; i < R.n; i++) {
      const w = ((i + R.turn) / R.n) * TAU;
      const [s, c] = [sin(w), cos(w)];
      const lean = R.lean + 0.05 * ((i * 7) % 3);
      // Out from the ring and back; its flat to the front, and the point of it curling over behind.
      z.set(-s * cos(lean), -c * cos(lean), sin(lean));
      x.set(-s * sin(lean), -c * sin(lean), -cos(lean));
      y.crossVectors(z, x);
      const chin = ramp(2, 2.9, w > PI ? TAU - w : w);
      const size = R.size * (1 - 0.5 * chin) * (0.92 + 0.08 * ((i * 5) % 3));
      const at = [R.at[0] + s * R.out[0], R.at[1] + c * R.out[1], R.at[2]].map((v, k) => (v - V[R.on][k]) * U);
      all[R.gold ? 'gold' : 'copper'].push({ joint: on[R.on], at, size, lie: new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(x, y, z)), w, row, full: size, chin, k: ((i * 5 + row * 3) % 8) / 8 });
    }
  });
  const kinds = Object.entries(all).map(([id, list]) => hangQuills(root, form.geos[id].solid, mat, list, 80 * U));
  return { quills: kinds.flatMap((k) => k.quills), meshes: kinds.map((k) => k.mesh), draw: () => kinds.forEach((k) => k.draw()) };
}

/* ------------------------------------------------------------ what hangs on him ------------------------------------------------------------ */

const _a = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const DIAL = 15 * U;
const BOB = [0, (V.bob[1] - 6.4 - V.tail[3][1]) * U, 0];
/** The clock hangs down from his collar, never into his breast, and lies out before it on the floor when there is no room; and his tail does not go through the floor. */
function hangs({ root, parts: { dial, body, tail } }, swung = 0) {
  placeOf(body, root, _a);
  const tip = atan2(_a.elements[6], _a.elements[5]);
  const above = _v.copy(dial.position).applyMatrix4(_a).y + root.position.y - 0.02;
  const out = max(tip + swung, tip + acos(clamp(above / DIAL, 0, 1)) - 0.02, 0);
  dial.rotation.x = -min(out, 1.7);
  const top = _w.setFromMatrixPosition(placeOf(tail[0], root, _a));
  const end = _v.set(...BOB).applyMatrix4(placeOf(tail[3], root, _a)).sub(top);
  const h = top.y + root.position.y - 0.03;
  if (h + end.y >= 0) return;
  const long = hypot(end.y, end.z);
  tail[0].rotation.x += max(0, acos(clamp(h / long, -1, 1)) - atan2(-end.z, -end.y));
}

/* ------------------------------------------------------------ what he does with himself ------------------------------------------------------------ */

/*
 * low, fwd in metres of the model; pitch (nose down), rear (up about his haunches), buck (up about his shoulders), twist and roll of the body; arch
 * (his back humped); neck and nod (down), turn (to his left), tilt; jaw, ears (laid back), lids (shut), tail (up), wag; mane (above 0 it stands out
 * round him, below it lies along his neck); shed (how much of it has gone); shake (himself, like a dog); crank (how fast the key goes, in radians a
 * second); hour (how many are lit); glow; claws (out); lean (his heels down); coil (how far his spring is out); hold (his forepaws are the pose's);
 * and each foot from where it stands, out to his left, up and ahead, and how far its toe is down: l and r the forefeet, k and j the hind ones.
 */
const FEET = ['l', 'r', 'k', 'j'];
const REST = Object.fromEntries([
  'low', 'fwd', 'pitch', 'rear', 'buck', 'twist', 'roll', 'arch', 'neck', 'nod', 'turn', 'tilt', 'jaw', 'ears', 'lids', 'tail', 'wag', 'mane', 'shed', 'shake', 'crank', 'hour', 'glow', 'claws', 'lean', 'coil', 'hold', 'heel',
  ...FEET.flatMap((f) => ['x', 'y', 'z', 't'].map((k) => f + k)),
].map((k) => [k, 0]));

const HAUNCH = { low: 0.3, lean: 0.5, kz: 0.26, jz: 0.16, kx: 0.08, jx: -0.08 };
const MAUL = [
  [-0.7, {}],
  [-0.4, { ...HAUNCH, rear: 0.7, fwd: -0.06, neck: 0.04, nod: 0.1, jaw: 0.5, ears: 0.6, tail: 0.5, mane: 0.6, crank: -9, claws: 1, hold: 1, lx: 0.5, ly: 1.7, lz: 0.4, lt: -0.7, rx: -0.4, ry: 1.4, rz: 0.36, rt: -0.6 }, 'out'],
  [-0.13, { ...HAUNCH, rear: 0.86, fwd: -0.1, twist: 0.04, neck: 0, nod: 0.16, jaw: 0.8, ears: 1, tail: 0.6, mane: 0.9, crank: -4, claws: 1, hold: 1, lx: 0.84, ly: 2.06, lz: 0.34, lt: -1, rx: -0.8, ry: 1.96, rz: 0.34, rt: -1 }],
  [0, { low: 0.24, rear: 0.1, fwd: 0.66, neck: 0.16, nod: 0, jaw: 1, ears: 1, tail: 0.9, mane: 0.7, crank: 26, claws: 1, hold: 1, lx: -0.29, ly: 0.3, lz: 1.36, lt: 0.2, rx: 0.29, ry: 0.26, rz: 1.3, rt: 0.2, kz: 0.36, jz: 0.2 }, 'in'],
  [0.08, { low: 0.34, fwd: 0.66, pitch: 0.08, neck: 0.2, nod: 0.06, jaw: 0.9, ears: 1, tail: 0.8, mane: 0.6, crank: 18, claws: 1, hold: 1, lx: -0.24, ly: 0, lz: 1.26, rx: 0.24, rz: 1.2, kz: 0.36, jz: 0.2 }],
  [0.27, { low: 0.4, fwd: 0.4, pitch: 0.12, neck: 0.22, nod: 0.1, jaw: 0.6, ears: 0.8, tail: 0.6, mane: 0.4, crank: 6, claws: 1, lx: 0.06, lz: 0.5, rx: -0.06, rz: 0.4, kz: 0.36, jz: 0.2 }, 'out'],
  [0.52, { low: 0.2, fwd: 0.2, neck: 0.1, jaw: 0.2, claws: 0.4, lz: 0.3, rz: 0.2, kz: 0.2, jz: 0.1 }],
  [0.9, {}],
];
const BUNCH = { low: 0.72, fwd: -0.3, pitch: 0.05, neck: 0.36, nod: -0.36, ears: 1, tail: 0.14, mane: -0.8, lean: 0.75, lz: 0.42, rz: 0.36, kz: 0.12, jz: 0.04 };
/** When he leaves the floor. */
const OFF = -0.35;
const POUNCE = [
  [-0.95, {}],
  [-0.66, { ...BUNCH, crank: -8 }, 'out'],
  [-0.42, { ...BUNCH, low: 0.8, fwd: -0.4, wag: 1, mane: -1, crank: -8, claws: 0.6 }],
  [OFF, { ...BUNCH, low: 0.62, fwd: -0.2, mane: -1, crank: 4, claws: 1 }, 'in'],
  [-0.24, { rear: 0.4, fwd: 0.12, arch: -0.3, neck: 0, nod: 0.1, jaw: 0.5, ears: 1, tail: 0.5, mane: -0.4, crank: 30, claws: 1, hold: 1, heel: 1, lx: 0.06, ly: 0.5, lz: 0.6, lt: -0.5, rx: -0.06, ry: 0.6, rz: 0.66, rt: -0.5, ky: 0.14, kz: -0.66, kt: 1.1, jy: 0.16, jz: -0.76, jt: 1.1 }, 'out'],
  [-0.1, { rear: 0.06, fwd: 0.24, arch: -0.34, neck: 0.06, nod: 0, jaw: 0.9, ears: 1, tail: 0.8, mane: 0.6, crank: 30, claws: 1, hold: 1, heel: 1, lx: 0.12, ly: 0.7, lz: 1.06, lt: -0.7, rx: -0.12, ry: 0.76, rz: 1.12, rt: -0.7, ky: 0.36, kz: -0.7, kt: 1.4, jy: 0.4, jz: -0.8, jt: 1.4 }],
  [0, { low: 0.36, buck: 0.36, fwd: 0.2, neck: 0.12, nod: 0.06, jaw: 1, ears: 1, tail: 1, mane: 1.2, crank: 20, claws: 1, heel: 1, lx: 0.1, lz: 0.62, rx: -0.1, rz: 0.56, ky: 0.5, kz: -0.16, kt: 1.1, jy: 0.56, jz: -0.24, jt: 1.1 }, 'in'],
  [0.13, { low: 0.66, pitch: 0.06, fwd: 0.06, arch: 0.4, neck: 0.16, nod: 0, jaw: 0.9, ears: 1, tail: 0.6, mane: 0.9, crank: 8, claws: 1, lean: 0.5, lx: 0.1, lz: 0.6, rx: -0.1, rz: 0.54, kz: 0.36, jz: 0.24 }, 'out'],
  [0.5, { low: 0.4, neck: 0.1, jaw: 0.4, mane: 0.3, claws: 0.6, lz: 0.4, rz: 0.36, kz: 0.24, jz: 0.16 }],
  [0.95, {}],
];
/** Upright on his haunches with his forefeet together, as he was made to sit. */
const SAT = { low: 0.96, rear: 0.62, lean: 1.05, lx: -0.14, rx: 0.14, lz: -0.2, rz: -0.2, kz: 0.24, jz: 0.24, kx: 0.1, jx: -0.1 };
const ROARS = { low: 0.2, rear: 0.12, fwd: 0.24, lz: 0.42, rz: 0.24, lx: 0.12, rx: -0.12, kz: 0.1, jz: -0.1, kx: 0.08, jx: -0.08 };
const NINTHROAR = [
  [-1.25, {}],
  [-0.84, { ...SAT, low: 0.8, rear: 0.5, neck: -0.12, nod: 0.36, jaw: 0.1, ears: 0.3, lids: 0.5, tail: 0.1, mane: -0.6, crank: -9, hour: 2 }, 'io'],
  [-0.14, { ...SAT, fwd: -0.12, neck: -0.4, nod: 0.56, jaw: 0.2, ears: 0.6, lids: 1, tail: 0.2, mane: -1.1, crank: -14, hour: 9, glow: 0.6, coil: 0.5 }],
  [0, { ...ROARS, neck: 0.1, nod: -0.24, jaw: 1.34, ears: 1, tail: 0.9, mane: 1.7, crank: 34, hour: 9, glow: 1, claws: 1, coil: 1 }, 'in'],
  [0.68, { ...ROARS, low: 0.28, neck: 0.06, nod: -0.2, jaw: 1.2, ears: 1, tail: 0.8, mane: 1.4, crank: 22, hour: 9, glow: 0.8, claws: 1, coil: 0.6 }],
  [0.95, { ...ROARS, low: 0.3, neck: 0.2, nod: 0.1, jaw: 0.3, mane: 0.2, hour: 0, claws: 0.4 }],
  [1.4, {}],
];
const BALLED = { low: 0.72, fwd: -0.1, arch: 0.5, neck: 0.92, nod: 0.9, ears: 1, lids: 1, tail: -0.1, lean: 0.9, lx: -0.06, rx: 0.06, lz: 0.34, rz: 0.3, kz: 0.32, jz: 0.24 };
const STOOD = { lx: 0.24, rx: -0.24, kx: 0.16, jx: -0.16, lz: 0.1, jz: -0.1 };
const MANEQUILLS = [
  [-1.15, {}],
  [-0.62, { ...BALLED, mane: 0.4, crank: -8 }, 'io'],
  [-0.13, { ...BALLED, low: 0.76, neck: 0.98, nod: 0.94, mane: 0.9, shake: 0.12, crank: -12, coil: 0.4 }],
  [0, { ...STOOD, low: 0.04, neck: -0.04, nod: 0.1, jaw: 0.4, ears: 0.6, lids: 1, tail: 0.9, mane: 1.5, shake: 1, crank: 30, coil: 1 }, 'in'],
  [0.06, { ...STOOD, low: 0.06, neck: 0, nod: 0.12, jaw: 0.4, ears: 0.6, lids: 1, tail: 0.9, mane: 1.4, shed: 1, shake: 1, crank: 30, coil: 1 }],
  [0.52, { ...STOOD, low: 0.12, neck: 0.08, nod: 0.12, jaw: 0.2, lids: 0.8, tail: 0.5, mane: 0.6, shed: 1, shake: 0.4, crank: 12, coil: 0.4 }],
  [0.8, { low: 0.08, neck: 0.06, mane: 0.4, shed: 0.9 }],
  [1.3, {}],
];
const DUG = { lx: 0.24, rx: -0.24, kx: 0.14, jx: -0.14, lz: 0.5, rz: 0.42, kz: -0.1, jz: -0.2, claws: 1 };
const SUNMOUTH = [
  [-1.15, {}],
  [-0.72, { ...DUG, low: 0.4, fwd: -0.24, neck: -0.1, nod: 0.3, jaw: 0.16, ears: 0.7, lids: 0.4, tail: 0.2, mane: -0.3, crank: -10, glow: 0.4 }, 'out'],
  [-0.14, { ...DUG, low: 0.5, fwd: -0.46, rear: 0.12, neck: -0.34, nod: 0.24, jaw: 0.66, ears: 1, tail: 0.4, mane: 0.9, crank: -14, glow: 1, coil: 0.4 }],
  [0, { ...DUG, low: 0.6, fwd: 0.36, pitch: 0.06, neck: 0.36, nod: -0.26, jaw: 1.24, ears: 1, tail: 0.9, mane: 1.3, crank: 34, glow: 1.4, coil: 0.8 }, 'in'],
  [0.7, { ...DUG, low: 0.56, fwd: 0.2, pitch: 0.05, neck: 0.34, nod: -0.22, jaw: 1.14, ears: 1, tail: 0.7, mane: 1.1, crank: 22, glow: 1, coil: 0.5 }],
  [0.95, { ...DUG, low: 0.36, neck: 0.2, nod: 0, jaw: 0.4, mane: 0.3 }],
  [1.4, {}],
];
export const MOVES = { maul: { wind: 0.7, rows: MAUL }, pounce: { wind: 0.95, rows: POUNCE }, ninthroar: { wind: 1.25, rows: NINTHROAR }, manequills: { wind: 1.15, rows: MANEQUILLS }, sunmouth: { wind: 1.15, rows: SUNMOUTH } };

/* What he does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
/** When his spring goes, in place of the tenth hour. */
export const BOING = 3.6;
const LAIN = { low: 0.86, lean: 1, lz: 0.86, rz: 0.8, kz: 0.34, jz: 0.26, kx: 0.1, jx: -0.1 };
/** What becomes of the wheel he plays with: [when, how far to his left it has rolled, in units]; when it leaves his mouth, and when he has it again. */
export const TOY = { out: 1.3, down: 1.54, rolls: [[1.9, 0], [2.4, -9], [2.8, -9], [3.4, 9], [3.8, 9], [4.3, 0]], back: 5, in: 5.3 };
const HABITS = [
  ['tenth', [
    [0.3, {}], [1.3, { ...SAT, neck: -0.12, nod: 0.3, hour: 0, mane: -0.2 }], [2.1, { ...SAT, neck: -0.2, nod: 0.36, mane: -0.5, hour: 5, crank: -6 }], [3.2, { ...SAT, neck: -0.44, nod: 0.6, lids: 0.9, mane: -1, hour: 9, crank: -10 }],
    [BOING, { ...SAT, neck: 0, nod: -0.34, jaw: 1.1, ears: 0.6, mane: 1.3, hour: 9, coil: 0 }, 'in'], [BOING + 0.7, { ...SAT, neck: 0, nod: -0.3, jaw: 1, ears: 0.2, mane: 1, hour: 9, coil: 1.6, crank: 14 }],
    [BOING + 1.2, { ...SAT, neck: 0.1, nod: 0.16, jaw: 0, ears: -0.6, mane: 0, hour: 0, turn: 0.5 }, 'out'], [BOING + 1.8, { ...SAT, neck: 0.12, nod: 0.1, ears: -0.4, turn: 1.3, tilt: -0.2, twist: 0.1, mane: -0.4 }],
    [BOING + 3, { ...SAT, neck: 0.12, nod: 0.12, ears: 0.6, turn: 1.34, tilt: -0.24, twist: 0.1, mane: -0.7 }], [BOING + 4.4, {}],
  ]],
  ['scratches', [
    [0.3, {}], [1.4, { ...SAT, neck: 0.1 }], [1.9, { ...SAT, low: 0.94, roll: -0.16, twist: 0.12, neck: 0.62, nod: 0.2, turn: 0.8, tilt: 0.7, lids: 0.6, ears: 0.4, heel: 1, ky: 0.98, kz: 1.22, kx: 0.1, kt: 0.5 }],
    [4.3, { ...SAT, low: 0.94, roll: -0.16, twist: 0.12, neck: 0.66, nod: 0.24, turn: 0.84, tilt: 0.76, lids: 0.9, ears: 0.4, heel: 1, ky: 0.98, kz: 1.22, kx: 0.1, kt: 0.5 }], [4.9, { ...SAT, neck: 0.04 }, 'out'], [5.4, { ...SAT, shake: 0.5, lids: 1, mane: 0.6 }], [5.9, { ...SAT }], [7.2, {}],
  ]],
  ['toy', [
    [0.3, {}], [1.1, { ...LAIN, neck: 0.5, nod: 0.2 }], [1.35, { ...LAIN, neck: 0.56, nod: 0.26, jaw: 0.8 }], [1.7, { ...LAIN, neck: 0.36, nod: 0.26, ears: -0.5, ly: 0.44, lx: 0.16 }],
    [1.9, { ...LAIN, neck: 0.36, nod: 0.3, ears: -0.5, lx: -0.16, ly: 0.12, lt: 0.2 }, 'in'], [2.4, { ...LAIN, neck: 0.36, nod: 0.3, turn: -0.5, tilt: -0.2, ears: -0.5, rx: -0.2, ry: 0.4 }],
    [2.75, { ...LAIN, neck: 0.36, nod: 0.3, turn: -0.5, tilt: -0.2, ears: -0.5, rx: -0.34, ry: 0.44, wag: 0.4 }], [2.9, { ...LAIN, neck: 0.36, nod: 0.3, turn: -0.3, ears: -0.5, rx: 0.1, ry: 0.12, rt: 0.2 }, 'in'],
    [3.4, { ...LAIN, neck: 0.36, nod: 0.3, turn: 0.5, tilt: 0.2, ears: -0.5, lx: 0.2, ly: 0.4 }], [3.75, { ...LAIN, neck: 0.36, nod: 0.3, turn: 0.5, tilt: 0.2, ears: -0.5, lx: 0.34, ly: 0.44, wag: 0.4 }],
    [3.9, { ...LAIN, neck: 0.36, nod: 0.3, turn: 0.2, lx: -0.1, ly: 0.12, lt: 0.2 }, 'in'], [4.4, { ...LAIN, neck: 0.4, nod: 0.3 }], [4.9, { ...LAIN, neck: 0.62, nod: 0.34, jaw: 0.8 }], [5.3, { ...LAIN, neck: 0.56, nod: 0.3, jaw: 0.3 }], [5.6, { ...LAIN, neck: 0.1, nod: -0.1, lids: 0.6 }], [6.8, {}],
  ]],
  ['stretches', [
    [0.3, {}], [0.6, { low: 0.06, buck: 0.06, fwd: -0.04, neck: 0.1, nod: 0.1, lz: 0.62, rz: 0.56 }, 'snap'], [1.5, { low: 0.06, buck: 0.46, fwd: -0.3, arch: -0.3, neck: -0.3, nod: 0.1, ears: 0.6, tail: 1.2, claws: 1, lz: 0.62, rz: 0.56 }, 'io'],
    [2.4, { low: 0.08, buck: 0.52, fwd: -0.36, arch: -0.34, neck: -0.5, nod: 0, jaw: 1.2, ears: 1, lids: 1, tail: 1.4, claws: 1, lz: 0.62, rz: 0.56, glow: 1, mane: 0.7 }], [3.5, { low: 0.08, buck: 0.52, fwd: -0.36, arch: -0.34, neck: -0.44, nod: 0, jaw: 1.1, ears: 1, lids: 1, tail: 1.4, claws: 1, lz: 0.62, rz: 0.56, glow: 1, mane: 0.8 }],
    [4.1, { low: 0.1, fwd: 0.2, arch: -0.1, neck: 0.06, jaw: 0, lids: 0.7, tail: 0.5 }], [4.9, { low: 0.16, fwd: 0.36, arch: -0.2, neck: -0.1, lids: 0.5, tail: 0.9 }], [6.2, {}],
  ]],
];
export const REGULON_KIND = { habits: HABITS, beat: { every: 12 } };
const { every: EVERY } = REGULON_KIND.beat;

/** How far a point of the body goes as it is turned by `a` about another: [up, ahead], in units. */
const about = ([, py, pz], a) => {
  const [y, z] = [V.body[1] - py, V.body[2] - pz];
  return [py + y * cos(a) - z * sin(a) - V.body[1], pz + y * sin(a) + z * cos(a) - V.body[2]];
};

const LEAP = { boss: GRAND_BOSSES.clockworklion, kit: GRAND_KITS.clockworklion, skill: GRAND_BOSSES.clockworklion.skills.pounce };
/** How much of the way he has come `s` seconds from the landing, and how high he is, in metres of the model. */
const across = (s) => clamp((s - OFF) / -OFF, 0, 1);
export const high = (s) => 4 * 0.86 * across(s) * (1 - across(s));
/** Where he will come down. */
export const lands = (m) => landsAt(m, LEAP);

const still = () => ({ x: 0, v: 0 });
const fresh = () => ({ calm: 1, turn: 0, key: 0, jolt: 0, z: V.body[2] * U, y: V.body[1] * U, sway: still(), coil: still(), lift: still(), wag: still(), mane: still(), back: still(), whirl: still(), blades: [still(), still()] });

/** His pose this frame. */
export function goes(m, dt, info, move) {
  const { parts: p, walk: W } = m.model;
  const { ctx, atk, s, enraged, windS, spd = 0 } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.regulon ||= fresh());
  const C = carriage(m, dt, { t, look, breaths: 1.6, every: 3.6 });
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
  B.T = m.habit ? T : null;
  const quick = soon(dt, move ? 50 : 11);
  const tremble = 0.4 * B.jolt * sin(t * 46);
  // He shakes himself from the nose back, as a dog does.
  const shook = (lag) => v('shake') * sin(t * 41 - lag);
  const wriggle = v('wag') * sin(t * 26);
  const roar = atk === 'ninthroar' && s >= 0 && s < 0.7 ? s / 0.075 : null;
  const beatOf = roar == null ? 0 : exp(-2.4 * (roar % 1));

  /* His body, on its feet or tipped about the ones it is on; and on its way across the hall. */
  const go = atk === 'pounce' && s > OFF ? carriedOn(m, LEAP, across(s), s) / (LEAP.boss.scale * U) : 0;
  const hop = atk === 'pounce' ? high(s) : 0;
  const [rear, buck] = [v('rear'), v('buck')];
  const [ry, rz] = about(V.thigh, -rear);
  const [by, bz] = about(V.arm, buck);
  const creep = (1 - B.calm) * (move ? 0 : 1) * (1 - ramp(2.4, 5.4, spd)) * 0.17;
  const low = v('low') + creep + 0.02 + pace * (0.02 + 0.03 * run) + hk * 0.06;
  const b = p.body;
  const rate = soon(dt, move ? 54 : 16);
  b.position.x += (-C.roll * 0.7 - b.position.x) * rate;
  B.y += ((V.body[1] + ry + by) * U - low + C.rise * 0.9 + C.breath * 0.008 - B.y) * rate;
  B.z += ((V.body[2] + rz + bz) * U + v('fwd') - B.z) * rate;
  b.position.y = B.y + hop;
  b.position.z = B.z + go * U;
  const arch = v('arch') + 0.5 * C.spine;
  const tip = v('pitch') - rear + buck + C.pitch * 0.8 - hk * 0.06;
  ease(b, tip + arch * 0.4, v('twist') + C.yaw0 * 0.9, C.roll * 0.7 + v('roll') + 0.1 * shook(0.7) + tremble * 0.05, rate);
  ease(p.rump, -arch * 0.8 + 0.12 * rear, -C.yaw0 * 1.6 - v('twist') * 0.8 + 0.12 * wriggle, -C.roll * 1 + 0.12 * shook(1.5) + 0.05 * wriggle, rate);
  const lift = under(m.model.root, p.keel, 0.02);
  if (lift > 0 && !hop) b.position.y += lift;

  /* His head: carried level and still while the rest of him moves, low as he hunts. */
  const hunt = calm ? 0 : 1;
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.22, -0.4, 0.4), 34, 8, dt);
  const down = move ? 0 : 0.03 + (0.2 + 1.1 * creep) * hunt * (1 - 0.5 * run) - 0.1 * C.high * (1 - hunt) * (m.habit ? 0 : 1);
  const ahead = (move ? 0 : m.habit ? 0.15 : 1);
  const nose = tip + arch * 0.4;
  const watch = m.habit === 'toy' ? clamp(rolled(T) * 0.05, -0.5, 0.5) * ramp(1.7, 2, T) * (1 - ramp(4.2, 4.6, T)) : 0;
  ease(p.neck, v('neck') + down + C.nod * 0.5 - nose * 0.6 + C.breath * 0.012 - hk * 0.2, v('turn') * 0.5 + (C.yaw * 0.45 + sway) * ahead - C.yaw0 * 0.6 + tremble * 0.1 + watch * 0.4, v('tilt') * 0.4 + 0.12 * shook(0.3) + tremble * 0.12, quick);
  ease(p.head, v('nod') - down * 0.6 + C.nod * 0.4 - nose * 0.36 - hk * 0.3 - 0.06 * beatOf, v('turn') * 0.62 + (C.yaw * 0.5 + sway * 0.6) * ahead - C.yaw0 * 0.3 + tremble * 0.16 + watch * 0.6 + (roar == null ? 0 : 0.16 * sin(roar * 0.7)), v('tilt') * 0.7 + C.tilt * 0.8 * ahead + 0.3 * shook(0) - C.roll * 0.4, quick);
  const pant = C.tired * 0.12 * (1 + C.breath);
  p.jaw.rotation.x += (0.78 * v('jaw') + SHUT + pant + hk * 0.3 + 0.05 * hunt + 0.07 * beatOf - p.jaw.rotation.x) * soon(dt, move ? 46 : 12);
  p.ears.forEach((e, i) => {
    const back = v('ears') * 0.7 + 0.3 * hunt * (move ? 0 : 1) + 0.3 * run + hk * 0.5;
    ease(e, -0.6 * back + 0.3 * C.ears[i], e.side * (0.4 * back + 0.5 * C.ears[i]), -e.side * (0.3 * back - 0.06 * C.high), soon(dt, 20));
  });
  // He blinks, one lid after the other as near as makes no difference; and narrows them at whoever he is after.
  const wink = (t * 0.27 + 0.13 * sin(t * 0.41)) % 1;
  const blink = wink < 0.045 ? sin((wink / 0.045) * PI) : 0;
  const shut = max(v('lids'), blink, hk, 0.16 + 0.16 * (1 - B.calm) * (move ? 0 : 1));
  p.lids.rotation.x += (lerp(-0.9, 0.86, shut) - p.lids.rotation.x) * soon(dt, 34);

  /* The works. The key turns, and the train with it, and the wheel in the window goes round for every so many teeth of it. */
  const spin = 0.5 + 0.7 * pace + 1.6 * enraged + v('crank') * 0.42;
  B.key += dt * spin * (1 - B.jolt * 0.9);
  if (calm) B.key += wrap(t * 0.5 - B.key) * soon(dt, 1.4) * C.still * (m.habit === 'tenth' ? 0 : 1);
  // It goes by clicks when it is being wound.
  const wound = v('crank') < -1 ? floor(B.key * 5) / 5 : B.key;
  p.key.rotation.y += wrap(wound - p.key.rotation.y) * soon(dt, 40);
  p.key.rotation.z = 0.02 * sin(t * 37) * min(1, abs(v('crank')) / 20);
  for (const g of p.train) g.rotation.x = B.key * 1.7 * g.by;
  const out = v('coil') + 0.5 * enraged + 0.3 * B.jolt;
  const pull = spring(B.coil, out, 300, 5, dt);
  p.coil.scale.set(1, 1 + 0.36 * clamp(pull, -0.8, 2.4), 1);
  p.coil.rotation.set(-0.12 * pull + 0.05 * sin(t * 5.3) + 0.1 * shook(2), 0, 0.09 * sin(t * 6.7) * (0.4 + pace + abs(B.coil.v) * 0.06) - 0.2 * C.roll);
  // The hand would like to go on.
  const strain = m.habit === 'tenth' ? ramp(1.8, 3.2, T) * (1 - ramp(BOING, BOING + 0.1, T)) : 0;
  p.minute.rotation.z = -(0.05 * strain + 0.02) * (1 + sin(t * (7 + 24 * strain))) - 0.1 * B.jolt * sin(t * 50);
  p.hour.rotation.z = NINE;
  shows(m.model, v('hour'));
  B.swung = clamp(0.03 * sin(2 * a) * pace + 0.16 * v('shake') * sin(t * 39), 0, 0.6);
  p.dial.rotation.z = 0.1 * shook(1) - C.roll * 0.8 - v('roll');
  const glow = v('glow');
  const lit = 0.8 + 0.12 * enraged + 0.3 * glow + 0.05 * sin(t * 3.1) + (0.03 + 0.08 * glow) * sin(t * 23) + 0.3 * B.jolt;
  p.fire.color.setRGB(lit, lit * (0.94 + 0.06 * glow), lit * (0.86 + 0.24 * glow));

  /* The mane: the rows behind go after the rows before, a breath goes round it, and it is flung about when he shakes himself. */
  const up = v('mane') + 0.34 * run + 0.16 * hunt * (move ? 0 : 1) + 0.3 * enraged + 0.7 * B.jolt + 0.4 * beatOf;
  const front = spring(B.mane, up, 420, 24, dt);
  const behind = spring(B.back, up, 230, 19, dt);
  const fling = spring(B.whirl, p.head.rotation.z * 0.8 + p.head.rotation.y * 0.3, 160, 9, dt) - p.head.rotation.z * 0.8 - p.head.rotation.y * 0.3;
  const shed = v('shed');
  const [hx, hy] = [p.head.rotation.x, p.head.rotation.y];
  const itch = m.habit === 'scratches' ? ramp(1.8, 2.1, T) * (1 - ramp(4.2, 4.5, T)) : 0;
  for (const q of p.mane.quills) {
    const open = lerp(front, behind, q.row / 4);
    const breath = 0.05 * sin(t * 1.6 + q.w * 2 + q.row * 0.7) + 0.05 * pace * sin(2 * a - q.row * 0.8 - 0.6 * cos(q.w));
    const caught = itch * (q.w > 1.2 && q.w < 2.9 ? 0.34 * abs(sin(t * 21 + q.w * 3)) : 0);
    // Where he turns his head away from them, those on his neck come after it, so that there is no parting.
    const after = q.row < 2 ? 0 : (0.72 - 0.2 * (q.row - 2)) * (max(0, -sin(q.w) * hy) + max(0, cos(q.w) * hx));
    q.turn.y = after + clamp(open, -1.3, 1.8) * (0.5 + 0.07 * q.row) * (1 - 0.5 * q.chin) + breath + caught + 0.05 * v('shake') * sin(t * 61 + q.k * 9);
    q.turn.x = clamp(fling, -0.7, 0.7) * (0.5 + 0.14 * q.row);
    // One has gone, and the next comes up out of the same place; not all of them at once.
    const left = 1 - clamp(shed * 1.5 - q.k * 0.5, 0, 1);
    q.size = q.full * max(0.02, left);
  }

  /* His tail keeps time: a beat each way to the second, with a stop at either end; and streams out behind him when he runs. */
  const tick = tanh(sin(t * PI) * 2.6);
  const high0 = spring(B.lift, 0.9 * v('tail') + 0.7 * run + 0.5 * rear + 0.3 * enraged, 56, 8, dt);
  const wag = spring(B.wag, tick * (0.2 + 0.1 * B.calm) * (1 - 0.5 * run) + 0.6 * wriggle - sway, 70, 9, dt);
  p.tail.forEach((g, i) => {
    if (i === 3) return;
    ease(g, high0 * [0.62, 0.5, 0.42][i] - (i ? 0 : nose * 0.8) + 0.05 * sin(2 * a - i) * pace, wag * [0.3, 0.3, 0.3][i], wag * [0, 0.16, 0.3][i], soon(dt, 26));
  });
  // The bob itself hangs plumb, whatever the rest of him does.
  const leant = b.rotation.x + p.rump.rotation.x + p.tail[0].rotation.x + p.tail[1].rotation.x + p.tail[2].rotation.x;
  ease(p.tail[3], -leant * (1 - 0.6 * run) + 0.5 * run, 0, wag * 1.5, soon(dt, 30));

  /* His shoulder blades: up when the leg under them bears it, and swung with the leg. */
  p.blades.forEach((g, i) => {
    const L = W.legs[i];
    const w = (W.phase + (W.run < 0.5 ? W.beats[0][i] : W.beats[1][i])) % 1;
    const stay = lerp(W.stay[0], W.stay[1], W.run);
    const reach = w < 1 - stay ? lerp(-1, 1, w / (1 - stay)) : lerp(1, -1, (w - 1 + stay) / stay);
    const f = FEET[i];
    const raised = min(1, v(`${f}y`) * 1.2);
    const bear = pace * (L.u < 1 ? -0.5 : 0.7) + 5 * ramp(0.4, 0.86, v('low')) * (1 - min(1, rear * 1.4)) + 4 * creep - raised * 0.5;
    g.position.y = (V.blade[1] - V.body[1] + spring(B.blades[i], bear, 210, 21, dt)) * U;
    ease(g, -0.18 * reach * pace - raised * 0.24 - v(`${f}z`) * 0.16, 0, 0, soon(dt, move ? 40 : 24));
  });

  /* His legs. */
  W.busy = m.habit ? ALWAYS : AT_IT;
  // While World 1 brings him after, his feet are where he has them, and do not run.
  const off = hop > 0 || go > 0.01;
  W.legs.forEach((L, i) => {
    const f = FEET[i];
    let [x, y, z, toe] = [v(`${f}x`), v(`${f}y`), v(`${f}z`), v(`${f}t`)];
    L.held = off ? 1 : i < 2 ? v('hold') : ramp(0.1, 0.5, y) * v('heel');
    L.lean = i < 2 ? 0 : -v('lean') - 1.5 * creep;
    // A leg that reaches forward and up is bent as if that were down: its knee does not turn over as it goes past the level.
    L.tilt = i === 2 && m.habit === 'scratches' ? 1.2 * ramp(0.05, 0.6, y) : 0;
    if (i === 2 && itch) {
      y += 0.07 * itch * sin(t * 42);
      z += 0.06 * itch * cos(t * 42);
      toe += 0.3 * itch * sin(t * 42);
    }
    poseFoot(m.model, i, x, y + hop, z + go * U, toe);
  });
  p.claws.forEach((g) => {
    const k = clamp(v('claws') + 0.3 * (1 - B.calm) * (move ? 0 : 1), 0, 1);
    g.position.z += ((V.claws[2] - V.paw[2] - 3.4 * (1 - k)) * U - g.position.z) * soon(dt, 26);
  });

  playsWith(m, T);
  return {};
}

/** How far to his left the wheel has rolled by then, in units. */
function rolled(T) {
  const K = TOY.rolls;
  if (T <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (T < K[i][0]) return lerp(K[i - 1][1], K[i][1], 1 - (1 - (T - K[i - 1][0]) / (K[i][0] - K[i - 1][0])) ** 2);
  return K.at(-1)[1];
}
/** The wheel he has out of his mouth, and back into it. */
function playsWith(m, T) {
  const { toy, jaw } = m.model.parts;
  toy.visible = m.habit === 'toy' && T > TOY.out && T < TOY.in;
  if (!toy.visible) return void toy.position.set(0, 4.8 * U, 36 * U);
  const mouth = _v.set(0, -1 * U, 8 * U).applyMatrix4(placeOf(jaw, m.model.root, _a));
  const x = rolled(T);
  const out = ramp(TOY.out, TOY.down, T) * (1 - ramp(TOY.back - 0.2, TOY.back + 0.1, T));
  const fell = clamp((T - TOY.out) / (TOY.down - TOY.out), 0, 1);
  const bounce = T > TOY.down ? 3 * exp(-(T - TOY.down) * 7) * abs(sin((T - TOY.down) * 13)) : 0;
  toy.position.set(lerp(mouth.x, x * U, out), lerp(mouth.y, (4.8 + bounce) * U, T < TOY.down ? fell * fell : out), lerp(mouth.z, 40 * U, out));
  toy.rotation.set(-x / 4.8, PI / 2, 0);
}

/** In the hall: the middle of his mouth, how far ahead of it (in units) `out` is; the end of his spring; and the clock on his breast. */
function place(node, x, y, z, to) {
  node.updateWorldMatrix(true, false);
  return node.localToWorld(to.set(x * U, y * U, z * U));
}
export const mouthIn = (m, out = 0, to = new THREE.Vector3()) => place(m.model.parts.head, 0, -5.4, 13 + out, to);
export const coilIn = (m, to = new THREE.Vector3()) => place(m.model.parts.coil, 7, 14, -3, to);
export const dialIn = (m, to = new THREE.Vector3()) => place(m.model.parts.dial, 0, V.hands[1] - V.dial[1], 3, to);

/* ------------------------------------------------------------ his end ------------------------------------------------------------ */

/** When: he has sat down, the key has stopped, the hand has got to the tenth, his chin is on his paws, his eyes are shut and the light is out; and the whole of it. */
export const DONE = { sits: 0.7, stops: 1.5, ten: 2.15, lies: 3.1, shut: 3.7, out: 4.1, gone: 4.5 };
const [LOW, LIES] = [{ ...REST, ...SAT }, { ...REST, ...LAIN, low: 0.98, lz: 0.94, rz: 0.88, lx: -0.1, rx: 0.1 }];
export function goesDown(m, dt, u, { sfx, safe }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.regulon ||= fresh());
  const side = m.deadSide || 1;
  const k = soon(dt, 13);
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  const cry = ramp(0, 0.16, u) * (1 - ramp(0.4, 0.7, u));
  const sit = ramp(0.1, DONE.sits, u);
  const lie = ramp(DONE.ten + 0.1, DONE.lies, u);
  const v = (q) => lerp(lerp(0, LOW[q], sit), LIES[q], lie);
  const jar = u > DONE.sits ? exp(-(u - DONE.sits) * 6) * sin((u - DONE.sits) * 24) : 0;

  const b = p.body;
  const [ry, rz] = about(V.thigh, -v('rear'));
  b.position.x += (0 - b.position.x) * k;
  B.y += ((V.body[1] + ry) * U - v('low') + jar * 0.03 - B.y) * k;
  B.z += ((V.body[2] + rz) * U + v('fwd') - B.z) * k;
  b.position.y = B.y;
  b.position.z += (B.z - b.position.z) * k;
  ease(b, -v('rear') - 0.12 * cry * (1 - sit) + 0.02 * jar, 0, side * 0.06 * lie, k);
  ease(p.rump, 0.12 * v('rear'), side * 0.14 * lie, side * 0.08 * lie, k);
  // He looks down at his own breast when it begins to strike; and then along his paws.
  const heard = ramp(DONE.stops, DONE.ten - 0.2, u) * (1 - lie);
  const nose = b.rotation.x;
  ease(p.neck, -nose * 0.6 - 0.3 * cry + 0.06 * heard + 0.78 * lie, side * 0.12 * lie, side * 0.06 * lie, k);
  ease(p.head, -nose * 0.36 - 0.24 * cry + 0.34 * heard - 0.6 * lie, side * 0.16 * lie, side * 0.14 * lie, k);
  p.jaw.rotation.x += (0.8 * cry + SHUT - p.jaw.rotation.x) * k;
  p.ears.forEach((e, i) => ease(e, 0.16 * heard - 0.5 * cry + 0.24 * lie, e.side * 0.3 * cry, -e.side * (0.3 * lie + 0.2 * cry) + (i ? 0.02 : 0), k));
  const lids = max(0.2, 0.5 * ramp(DONE.lies, DONE.lies + 0.2, u), ramp(DONE.shut - 0.5, DONE.shut, u));
  p.lids.rotation.x += (lerp(-0.9, 0.95, lids) - p.lids.rotation.x) * soon(dt, 16);
  b.position.y += max(0, under(root, p.keel, 0.01));

  /* The key runs down, and stops; and the hand goes on. */
  B.key += dt * 9 * (1 - ramp(0.1, DONE.stops, u)) ** 1.6;
  p.key.rotation.y = B.key;
  for (const g of p.train) g.rotation.x = B.key * 1.7 * g.by;
  const pull = spring(B.coil, 1.4 * cry + 0.2 * sit, 260, 4, dt);
  p.coil.scale.set(1, 1 + 0.36 * clamp(pull, -0.8, 2.4), 1);
  ease(p.coil, 0.5 * lie, 0, -0.5 * lie + 0.1 * sin(u * 30) * (1 - sit), k);
  const goesOn = ramp(DONE.stops + 0.1, DONE.ten, u);
  p.minute.rotation.z = -TAU * goesOn;
  p.hour.rotation.z = lerp(NINE, TEN, goesOn);
  const struck = u < DONE.ten ? 0 : u < DONE.lies ? 10 : 10 * (1 - ramp(DONE.lies, DONE.shut, u));
  shows(m.model, struck);
  p.dial.rotation.z += (0 - p.dial.rotation.z) * k;
  const warm = (1 + 0.3 * cry) * lerp(1, 0.72, ramp(0.6, DONE.stops, u)) + 0.3 * exp(-(((u - DONE.ten) / 0.16) ** 2));
  const lit = warm * (1 - 0.94 * ramp(DONE.shut - 0.1, DONE.out, u));
  p.fire.color.setRGB(lit, lit * 0.93, lit * 0.84);

  /* His mane stands, and is laid down; his tail beats twice more, less each time. */
  const open = spring(B.mane, 1.3 * cry - 0.3 * sit * (1 - lie) - 0.9 * lie, 200, 18, dt);
  for (const q of p.mane.quills) {
    q.turn.y += (open * (0.42 + 0.06 * q.row) * (1 - 0.5 * q.chin) + (q.w > 1.2 && q.w < 5.1 ? 0.16 * lie : 0) - q.turn.y) * soon(dt, 18 - q.row * 2);
    q.turn.x += (-0.12 * lie * sin(q.w) - q.turn.x) * k;
    q.size += (q.full - q.size) * k;
  }
  const beats = 0.3 * sin(u * PI * 1.4) * (1 - ramp(0.8, DONE.stops + 0.4, u));
  p.tail.forEach((g, i) => i < 3 && ease(g, [0.5 * v('rear'), -0.04, -0.1][i] + (i ? 0.16 * lie : 0), beats * 0.3 + side * [0.3, 0.42, 0.46][i] * lie, 0, k));
  const leant = b.rotation.x + p.rump.rotation.x + p.tail[0].rotation.x + p.tail[1].rotation.x + p.tail[2].rotation.x;
  ease(p.tail[3], lerp(-leant, 1.42 - leant, lie), 0, beats * 1.5 * (1 - lie), k);

  p.blades.forEach((g) => {
    g.position.y += ((V.blade[1] - V.body[1] + 6 * lie) * U - g.position.y) * k;
    ease(g, 0, 0, 0, k);
  });
  W.legs.forEach((L, i) => {
    const f = FEET[i];
    L.lean = i < 2 ? 0 : -v('lean');
    poseFoot(m.model, i, v(`${f}x`), max(0, sin(PI * clamp((lie - 0.1 * i) * 1.3, 0, 1))) * (i < 2 ? 0.12 : 0), v(`${f}z`), 0);
  });
  for (const g of p.claws) g.position.z += ((V.claws[2] - V.paw[2] - 3.4) * U - g.position.z) * k;
  p.toy.visible = false;
  hangs(m.model);
  p.mane.draw();

  const beat = (id, at, f) => {
    if (B[id] || u < at) return;
    B[id] = true;
    safe(f);
  };
  const g = m.game;
  beat('cried', 0.05, () => sfx(g, 190, 0.6, 'sawtooth', 0.12, -90));
  beat('sat', DONE.sits, () => {
    for (let i = 0; i < 7; i++) g.fx.dust(m.x + sin(i * 0.9) * 2, m.y, m.z + cos(i * 0.9) * 2, 3, 1.8, 0xb8a070);
    sfx(g, 60, 0.6, 'square', 0.16, -20);
    g.shake(0.3);
  });
  beat('ran down', DONE.stops, () => sfx(g, 880, 0.1, 'square', 0.05, -400));
  // The tenth hour.
  beat('struck', DONE.ten, () => {
    const q = p.dial.getWorldPosition(new THREE.Vector3());
    g.vfx.ring(q.x, q.y, q.z, { color: 0xffe4a0, r0: 0.4, r1: 4.6, life: 0.9, thick: 0.18 });
    [523, 659, 784].forEach((n, i) => sfx(g, n, 1.6 + i * 0.2, 'triangle', 0.07, -4));
  });
  beat('lay down', DONE.lies, () => {
    for (let i = 0; i < 6; i++) g.fx.dust(m.x + sin(i * 1.05) * 3, m.y, m.z + cos(i * 1.05) * 3, 3, 1.6, 0xb8a070);
    sfx(g, 48, 0.8, 'square', 0.16, -12);
    g.shake(0.3);
  });
  beat('out', DONE.out, () => sfx(g, 1046, 1.2, 'sine', 0.04, -60));
}
