import * as THREE from 'three';
import { GRAND_BOSSES } from '../../data/grandBosses.js';
import { carriage, clamp, ease, glance, lerp, ramp, soon, spring, under } from '../beastMoves.js';
import { specialKeys } from '../bossSpecials.js';
import { litFrom } from '../dragonBody.js';
import { clock } from '../elfRig.js';
import { placeOf } from '../fighterMoves.js';
import { giveFeet, poseFoot } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { SEER, SEER_U as U, pennyseerForm } from './pennyseerForm.js';
import { along } from './fighterBody.js';

/**
 * Madame Ninepence, the Penny Seer: how her pieces (src/entities/grand/pennyseerForm.js) hang together, and how she goes about it. The cabinet does the walking
 * and the blows; she is inside it, and what she does with her hands is what it is about to do.
 *
 *   clawwaltz     it gets up on one foot and goes round, with the other three flung out; and she has her arms up, for there is somebody dancing with her
 *   cutthedeck    five cards up before her face; and they come out through the glass
 *   crystalgaze   down on its front claws, and she looks in the ball, and then up, along a line of light
 *   coinstorm     it shakes itself till it rattles, and jumps, and pays out
 *   outoforder    the lights go; her head goes down; the sign turns over. And then it all comes on at once
 *   threecards    she lays three on the floor, and turns them up, near to far (src/entities/grand/specials/pennyseer.js)
 *
 * Left alone her hands go over the ball and never quite touch it. She deals one, and looks at it, and at you, and puts it away; she runs down, and the cabinet
 * kicks itself, and she goes on. At the end the legs go, and the lights, a third at a time; and she touches the ball. And a card comes out of the slot.
 */
const { abs, cos, exp, floor, max, min, PI, round, sin, sqrt } = Math;
const TAU = PI * 2;
const V = SEER;
/** How much of her own light there is on her. */
const LAMP = 0.5;
const NEVER = { test: () => false };
/** When its legs are at something other than going somewhere. */
const AT_IT = /wind|clawwaltz|cutthedeck|crystalgaze|coinstorm|outoforder|threecards|recover/;
const SIDES = [1, -1];
const wrap = (a) => Math.atan2(sin(a), cos(a));
/** Where the edges of it are that come down first, for lying on the floor. */
const BASE = SIDES.flatMap((s) => SIDES.map((e) => [s * 12.6, 21.5 - V.box[1], e * 10.2]));

/** Three panes of it, and where the light lies along them. */
let panes = null;
function glass() {
  if (!panes) {
    const { x, z, lo, hi } = V.glass;
    const quads = (list) => { const at = []; for (const [a, b, c, d] of list) at.push(...a, ...b, ...c, ...a, ...c, ...d); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at.map((v, i) => (v - V.box[i % 3]) * U), 3)); g.computeVertexNormals(); return g; };
    const front = (u0, u1, v0, v1, skew) => [[u0, v0, z], [u1, v0, z], [u1 + skew, v1, z], [u0 + skew, v1, z]];
    const side = (s, u0, u1, v0, v1, skew) => [[s * x, v0, -s * u0], [s * x, v0, -s * u1], [s * x, v1, -s * (u1 + skew)], [s * x, v1, -s * (u0 + skew)]];
    const clear = (opacity) => new THREE.MeshBasicMaterial({ color: 0xd8f0ff, transparent: true, opacity, depthWrite: false });
    panes = [[quads([front(-11, 11, lo, hi - 1, 0), side(1, -8.6, 8.6, lo, hi - 1, 0), side(-1, -8.6, 8.6, lo, hi - 1, 0)]), clear(0.07)], [quads([front(-10.6, -7, lo + 4, hi - 5, 5), front(-5.8, -4.8, lo + 4, hi - 5, 5), front(5.4, 6.8, lo + 1, lo + 9, 2.4), side(1, -7, -4, lo + 4, hi - 5, 4), side(-1, -7, -4, lo + 4, hi - 5, 4)]), clear(0.16)]];
  }
  return panes.map(([geo, mat]) => { const o = new THREE.Mesh(geo, mat); o.userData.sharedGeo = true; return o; });
}

export function buildPennyseer() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const orb = fire.clone();
  const form = pennyseerForm();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  // (She is lit from in there, by the lamps, and goes dark when they do.)
  const lamp = litFrom('r', 'r', [-1, -0.5], LAMP);
  const within = hangForm(form, U, lamp, orb).joint;
  const from = (at, base, side = 1) => [at[0] * side - base[0], at[1] - base[1], at[2] - base[2]];
  const root = new THREE.Group();
  const body = joint(root, V.box, 'box');
  const awning = joint(body, [0, 0, 0], 'awning');
  const lights = [0, 1, 2].map((i) => joint(body, [0, 0, 0], `lights${i}`));
  const sign = joint(body, from(V.sign, V.box), 'sign');
  body.add(...glass());
  const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([side, end]) => {
    const coxa = joint(body, [V.hip[0] * side, V.hip[1] - V.box[1], V.hip[2] * end], null);
    const hip = joint(coxa, [0, 0, 0], 'upper');
    const knee = joint(hip, V.knee, 'lower');
    return { side, end, coxa, hip, knee, foot: joint(knee, V.ankle, 'claw') };
  });
  legs.forEach((l) => { l.coxa.rotation.y = splay(l); });
  const table = within(body, from(V.bust, V.box), 'table');
  const ball = within(body, from(V.ball, V.box), 'ball');
  const bust = within(body, from(V.bust, V.box), 'bust');
  const head = within(bust, from(V.head, V.bust), 'head');
  head.scale.setScalar(1.12);
  const eyes = within(head, [0, 4.35, 2.55], 'eyes');
  const lids = within(head, [0, 4.35, 2.55], 'lids');
  lids.visible = false;
  const arms = SIDES.map((side) => { const g = within(bust, from(V.shoulder, V.bust, side), side > 0 ? 'armL' : 'armR'); g.rotation.order = 'XYZ'; return g; });
  const fores = arms.map((g) => within(g, [0, -V.arm, 0], 'fore'));
  const hands = fores.map((g, i) => within(g, [0, -V.fore, 0], i ? 'handR' : 'handL'));
  const fan = within(hands[1], [0, -2.2, 0], 'fan');
  fan.rotation.set(0, PI / 2, PI);
  fan.visible = false;
  const card = joint(body, from(V.slot, V.box), 'card');
  card.visible = false;
  const model = { root, body, mat, tris: form.tris, parts: { body, awning, lights, sign, table, ball, bust, head, eyeballs: eyes, lids, arms, fores, hands, fan, card, fire, orb, lamp, eyes: head, coxae: legs.map((l) => l.coxa), claws: legs.map((l) => l.foot), legs: legs.map((l) => l.hip), strikers: legs.map((l) => ({ node: l.foot, kind: 'claw' })) } };
  giveFeet(model, { legs: legs.map(({ hip, knee, foot, coxa }) => ({ hip, knee, foot, swivel: coxa, bend: 1, sole: V.sole * U, toe: 0.03, heel: 0.03, wide: 0.5 })), lift: 0.34, soft: 0.02, stride: 0.9, stay: [0.64, 0.4], heels: false, roll: 0.2, busy: AT_IT, air: NEVER, give: 0.5, round: 0.8 });
  legs.forEach((l, i) => stand(model, i));
  hands.forEach((h, i) => reach(model, i, HOVER, 0));
  return model;
}
const splay = ({ side, end }) => side * (end > 0 ? V.splay : PI - V.splay);

const _v = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _n = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _s = new THREE.Quaternion();
const _e = new THREE.Euler();

/** Puts the `i`th claw at (x, y, z) from where it stands, its leg turned to it, and flat as it was however the leg is; `tip` is how far it is turned up. */
function stand(model, i, x = 0, y = 0, z = 0, tip = 0) {
  const L = model.walk.legs[i];
  const { root, body } = model;
  body.updateMatrix();
  _v.set(L.rest.x + x, L.rest.y + y, L.rest.z + z).applyMatrix4(_m.copy(body.matrix).invert()).sub(L.swivel.position);
  const way = splay({ side: i & 1 ? -1 : 1, end: i < 2 ? 1 : -1 });
  L.swivel.rotation.y = way + clamp(wrap(Math.atan2(_v.x, _v.z) - way), -1.1, 1.1) * ramp(0.02, 0.1, Math.hypot(_v.x, _v.z));
  poseFoot(model, i, x, y, z, 0);
  _q.setFromRotationMatrix(_m.extractRotation(placeOf(L.knee, root, _m)));
  L.foot.quaternion.copy(_q.invert()).multiply(_r.setFromEuler(_e.set(-tip, L.swivel.rotation.y, 0, 'YXZ'))).multiply(_r.setFromEuler(_e.set(0, -L.swivel.rotation.y, 0)));
}

/** A wrist over the ball, out to its own side; and how the hand lies there, and how it does held up. */
const HOVER = [5.3, 12.7, 7];
const LIES = [[[-0.8, -0.2, 0.56], [-0.2, -1, 0]], [[0.12, 1, 0.1], [0, 0, 1]]].map((two) => SIDES.map((s) => {
  const f = new THREE.Vector3(two[0][0] * s, two[0][1], two[0][2]).normalize();
  const x = new THREE.Vector3(two[1][0] * s, two[1][1], two[1][2]).projectOnPlane(f).normalize().multiplyScalar(-s);
  const y = f.negate();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
}));
/** Puts a hand at [out, up, ahead] of the middle of her, in units, lying (`up` 0) or held up, its palm before it (1). Her elbow goes down and a little out. */
function reach({ parts: p }, i, [x, y, z], up, roll = 0) {
  const s = SIDES[i];
  const [A, B] = [V.arm * U, V.fore * U];
  _v.set(x * s, y, z).multiplyScalar(U).sub(p.arms[i].position);
  const far = clamp(_v.length(), 0.3 * A, (A + B) * 0.995);
  _v.normalize();
  const along = (A * A + far * far - B * B) / (2 * far);
  _b.set(s * 0.5, -1, -0.34).projectOnPlane(_v).normalize();
  _a.copy(_v).multiplyScalar(along).addScaledVector(_b, sqrt(max(0, A * A - along * along)));
  // (The bend of it is about this.)
  _n.crossVectors(_v, _b).normalize();
  bone(_q, _b.copy(_a).negate().normalize(), _n);
  bone(_r, _b.copy(_a).addScaledVector(_v, -far).normalize(), _n);
  p.arms[i].quaternion.copy(_q);
  p.fores[i].quaternion.copy(_q).invert().multiply(_r);
  _s.copy(LIES[0][i]).slerp(LIES[1][i], up);
  if (roll) _s.multiply(_q.setFromEuler(_e.set(0, roll * s, 0)));
  p.hands[i].quaternion.copy(_r).invert().multiply(_s);
}
const _z = new THREE.Vector3();
const _bm = new THREE.Matrix4();
const bone = (q, y, x) => q.setFromRotationMatrix(_bm.makeBasis(x, y, _z.crossVectors(x, y)));

/* ------------------------------------------------------------ what she does with herself ------------------------------------------------------------ */

/*
 * The cabinet: low, fwd in metres of the model; pitch (nose down), roll, twist; spin: how far round it has gone; one: how far it is up on its one foot; each claw
 * from where it stands, out, up and ahead: a and b the front ones, c and d the back. rattle; flip: the sign; lit, the bulbs, and orb, the ball.
 * The lady: lean (to the glass), sway, turn of her body; nod (down), look (to her left), tilt; shut: her eyes; her hands from over the ball, in units, out, up and
 * ahead, `p` held up, palm to you: l and r; circle: how much they go round and round; fan: whether there are cards in the right one.
 */
const FEET = ['a', 'b', 'c', 'd'];
const REST = { ...Object.fromEntries(['low', 'fwd', 'pitch', 'roll', 'twist', 'spin', 'one', 'rattle', 'flip', 'lean', 'sway', 'turn', 'nod', 'look', 'tilt', 'shut', 'fan', ...FEET.flatMap((f) => ['x', 'y', 'z'].map((k) => f + k)), ...['l', 'r'].flatMap((f) => ['x', 'y', 'z', 'p'].map((k) => f + k))].map((k) => [k, 0])), lit: 0.9, orb: 0.8, circle: 1 };
const both = (x, y, z, p = 0) => ({ lx: x, ly: y, lz: z, lp: p, rx: x, ry: y, rz: z, rp: p, circle: 0 });
/** One hand on his shoulder and the other in his. */
const DANCES = { lx: 1.6, ly: 5.4, lz: 1.4, lp: 0.8, rx: -2.2, ry: 4.4, rz: -0.6, rp: 0.2, circle: 0 };
const WALTZ = [
  [-1.2, {}],
  [-0.84, { low: 0.1, twist: -0.24, roll: 0.05, ...DANCES, tilt: 0.3, look: 0.4 }, 'out'],
  [-0.4, { low: -0.03, one: 1, spin: -0.5, roll: 0.12, ...DANCES, tilt: 0.34, look: 0.4, nod: -0.1, lit: 1.1, by: 0.34, cy: 0.3, dy: 0.34 }, 'out'],
  [-0.12, { low: 0, one: 1, spin: -0.9, roll: 0.16, pitch: 0.05, ...DANCES, tilt: 0.34, look: 0.4, nod: -0.1, lit: 1.2, by: 0.4, cy: 0.34, dy: 0.4, bx: 0.06, cx: 0.06, dx: 0.06 }],
  [0, { low: 0, one: 1, spin: 0.9, roll: 0.2, ...DANCES, tilt: -0.3, look: 0.3, nod: -0.16, lit: 1.3, by: 0.3, cy: 0.26, dy: 0.3, bx: 0.28, cx: 0.28, dx: 0.28 }, 'in'],
  [0.56, { low: 0, one: 1, spin: 2 * TAU - 0.9, roll: 0.16, ...DANCES, tilt: -0.3, look: 0.3, nod: -0.16, lit: 1.3, by: 0.24, cy: 0.22, dy: 0.24, bx: 0.26, cx: 0.26, dx: 0.26 }, 'lin'],
  [0.84, { low: 0.12, spin: 2 * TAU, ...DANCES, nod: 0.2, rattle: 0.3 }, 'out'],
  [1.3, { spin: 2 * TAU }],
];
const PICKS = { fan: 1, rx: -4.4, ry: 2.2, rz: 1.4, rp: 1 };
const CUTS = [
  [-1.15, {}],
  [-0.84, { turn: -0.3, look: -0.3, nod: 0.3, lx: -2, ly: 0.4, lz: 1, rx: -2.4, ry: 0.6, rz: 1, circle: 0 }, 'out'],
  [-0.8, { turn: -0.3, look: -0.3, nod: 0.3, lx: -2, ly: 0.4, lz: 1, rx: -2.4, ry: 0.6, rz: 1, fan: 1, circle: 0 }],
  [-0.5, { ...PICKS, twist: -0.3, pitch: -0.1, fwd: -0.1, low: 0.04, turn: -0.3, nod: 0.16, look: 0.4, lx: 0.4, ly: 3.4, lz: -1, lp: 0.9, circle: 0, ay: 0.14, az: -0.08, orb: 1 }, 'out'],
  [-0.1, { ...PICKS, twist: -0.44, pitch: -0.15, fwd: -0.14, low: 0.06, turn: -0.36, nod: 0.22, look: 0.5, lx: 0.4, ly: 3.8, lz: -1, lp: 1, circle: 0, ay: 0.3, az: -0.04, orb: 1.1 }],
  [-0.02, { ...PICKS, twist: -0.1, pitch: 0.02, turn: 0, circle: 0, ay: 0.2, az: 0.1 }, 'in'],
  [0.02, { twist: 0.12, pitch: 0.12, fwd: 0.14, low: 0.1, turn: 0.2, nod: -0.1, ...both(3, 2.4, 1.6, 0.5), az: 0.16, lit: 1.3, orb: 1.3 }, 'out'],
  [0.18, { twist: 0.42, pitch: 0.16, fwd: 0.16, low: 0.12, turn: 0.4, nod: -0.16, ...both(4.4, 1.4, 1.4, 0.3), az: 0.16, lit: 1.3, orb: 1.3 }, 'out'],
  [0.5, { twist: 0.3, pitch: 0.06, fwd: 0.08, turn: 0.3, ...both(3, 0.6, 1, 0.1), az: 0.1 }],
  [1, {}],
];
const KNEELS = { pitch: 0.2, low: 0.2, fwd: 0.08, az: 0.06, bz: 0.06 };
const GAZES = [
  [-1.2, {}],
  [-0.76, { ...KNEELS, lean: 0.16, nod: 0.5, ...both(0.7, -1.6, 1.4), orb: 1.3, lit: 0.6, shut: 1 }, 'out'],
  [-0.14, { ...KNEELS, pitch: 0.24, low: 0.24, lean: 0.2, nod: 0.6, ...both(1, -2.4, 1.6), orb: 1.9, lit: 0.35, rattle: 0.14 }],
  [0, { pitch: -0.1, low: 0.03, fwd: -0.16, nod: -0.3, lean: -0.06, ...both(3.4, 3.6, 0.6, 1), orb: 2.6, lit: 1.2 }, 'in'],
  [0.42, { pitch: -0.08, low: 0.03, fwd: -0.24, nod: -0.26, lean: -0.06, ...both(3.6, 3.8, 0.6, 1), orb: 2.4, lit: 1.1, rattle: 0.3 }],
  [0.7, { pitch: 0.06, low: 0.04, fwd: -0.06, nod: 0.2, ...both(1, 1, 0.4, 0.2), orb: 0.9 }],
  [1.15, {}],
];
const PRESSED = both(1.6, 6.4, 0.9, 1);
const PAYS = [
  [-1.5, {}],
  [-1.2, { ...PRESSED, roll: 0.1, low: 0.06, by: 0.16, rattle: 0.3, nod: -0.16 }, 'out'],
  [-0.94, { ...PRESSED, roll: -0.12, low: 0.08, ay: 0.18, rattle: 0.5, nod: -0.16 }],
  [-0.68, { ...PRESSED, roll: 0.14, low: 0.1, by: 0.2, rattle: 0.8, nod: -0.16, lit: 1.1 }],
  [-0.46, { ...PRESSED, roll: -0.14, low: 0.14, ay: 0.2, rattle: 1, nod: -0.16, lit: 1.1 }],
  [-0.16, { ...PRESSED, ly: 4, ry: 4, low: 0.36, rattle: 1.2, nod: 0.2, lit: 1.2 }, 'out'],
  [0.02, { ...PRESSED, ly: 7.4, ry: 7.4, low: -0.34, nod: -0.34, lit: 1.4, orb: 1.3, ay: 0.3, by: 0.3, cy: 0.3, dy: 0.3 }, 'out'],
  [0.14, { ...PRESSED, ly: 7.4, ry: 7.4, low: -0.38, nod: -0.34, lit: 1.4, orb: 1.3, ay: 0.34, by: 0.34, cy: 0.34, dy: 0.34 }],
  [0.3, { ...PRESSED, low: 0.3, nod: 0.2, rattle: 1, lit: 1.3 }, 'in'],
  [0.6, { ...PRESSED, ly: 5, ry: 5, low: 0.06, rattle: 0.5 }],
  [1.1, {}],
];
const SLUMPS = { nod: 0.7, lean: 0.14, shut: 1, lx: 2.6, ly: -2.2, lz: -1, rx: 2.6, ry: -2.2, rz: -1, circle: 0 };
const SPREAD = { ax: 0.08, bx: 0.08, cx: 0.08, dx: 0.08, az: 0.06, bz: 0.06, cz: -0.06, dz: -0.06 };
const STOPS = [
  [-1.35, {}],
  [-1, { low: 0.1, nod: 0.24, lit: 0.5, orb: 0.5, circle: 0.3, rattle: 0.3 }],
  [-0.86, { low: 0.12, nod: 0.2, lit: 0.85, orb: 0.7, circle: 0.3 }],
  [-0.6, { ...SLUMPS, ...SPREAD, low: 0.28, lit: 0.12, orb: 0.14, flip: 0.1 }, 'in'],
  [-0.34, { ...SLUMPS, ...SPREAD, low: 0.42, roll: 0.04, lit: 0.06, orb: 0.06, flip: 1 }],
  [-0.08, { ...SLUMPS, ...SPREAD, low: 0.4, roll: 0.04, lit: 0.04, orb: 0.04, flip: 1 }],
  [0, { ...SPREAD, low: 0.5, nod: -0.5, lit: 1.9, orb: 2.6, flip: 1, ...both(2.6, 4.8, 3, 1), lean: 0.12, rattle: 1 }, 'in'],
  [0.4, { ...SPREAD, low: 0.44, nod: -0.4, lit: 1.7, orb: 2.2, flip: 1, ...both(2.8, 5, 3, 1), lean: 0.12, rattle: 0.7 }],
  [0.76, { low: 0.2, nod: 0.1, lit: 0.9, flip: 1, circle: 0.3 }],
  [1.1, { low: 0.05, flip: 0 }, 'out'],
  [1.4, {}],
];
export const MOVES = { clawwaltz: { wind: 1.2, rows: WALTZ }, cutthedeck: { wind: 1.15, rows: CUTS }, crystalgaze: { wind: 1.2, rows: GAZES }, coinstorm: { wind: 1.5, rows: PAYS }, outoforder: { wind: 1.35, rows: STOPS } };
/** She lays them, with both her hands; and turns them up, with the one: near, and further, and far. */
const TURNS = (i) => [
  [0.15 + i * 0.6 - 0.28, { rx: -3.4, ry: 1.4 + i, rz: 1 + 0.3 * i, rp: 0, lx: 2, ly: 3 + i, lz: -0.6, lp: 1, circle: 0, look: 0.2, nod: 0.24 - 0.2 * i, twist: 0.12, pitch: 0.06, low: 0.1, orb: 1.1, by: 0.16 }, 'out'],
  [0.15 + i * 0.6, { rx: 3.4, ry: 2.6 + i, rz: 1.2 + 0.3 * i, rp: 1, lx: 2, ly: 3 + i, lz: -0.6, lp: 1, circle: 0, look: -0.2, nod: 0.06 - 0.16 * i, twist: -0.16, pitch: -0.04, low: 0.03, orb: 2, lit: 1.3, rattle: 0.5, az: 0 }, 'in'],
];
export const READS = [
  [-1.25, {}],
  [-0.86, { low: 0.16, nod: 0.5, ...both(-1, 0.6, 0.6), orb: 1.4, shut: 1 }, 'out'],
  [-0.4, { low: -0.06, pitch: -0.1, nod: -0.3, ...both(1.6, 6, 1.4, 1), orb: 1.8, lit: 1.2, ay: 0.2 }, 'out'],
  [-0.24, { low: 0.16, pitch: 0.12, nod: 0.3, ...both(2.6, 0.4, 2.2), orb: 1.4, rattle: 0.4 }, 'in'],
  ...[0, 1, 2].flatMap(TURNS),
  [1.9, { ...both(3.4, 4.6, 1, 1), nod: -0.2, pitch: -0.06, orb: 1.8, lit: 1.3 }, 'out'],
  [2.7, {}],
];

/* What she does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all: and that is her hands, going round. */
const SHOWS = { fan: 1, rx: -3, ry: 1.2, rz: 0.6, rp: 1, lx: 0.6, ly: 1.4, lz: 0, circle: 0 };
const HABITS = [
  ['deals', [[0.3, {}], [1, { lx: -2, ly: 0.2, rx: -2.4, ry: 0.4, circle: 0, nod: 0.3 }], [1.04, { lx: -2, ly: 0.2, rx: -2.4, ry: 0.4, circle: 0, nod: 0.3, fan: 1 }], [1.7, { ...SHOWS, nod: 0.3, look: -0.3 }], [3, { ...SHOWS, nod: 0.34, look: -0.3, tilt: 0.1 }], [3.5, { ...SHOWS, nod: -0.04, look: 0.1 }, 'out'], [4.8, { ...SHOWS, nod: -0.04, look: 0.1, tilt: -0.12 }], [5.6, { ...SHOWS, rx: 2.4, ry: -3.6, rz: -5, nod: 0.1 }], [5.64, { rx: 2.4, ry: -3.6, rz: -5, circle: 0 }], [6.8, { orb: 1.1 }], [7.6, {}]]],
  ['runs down', [[0.3, {}], [1.2, { circle: 0.5, lit: 0.6, orb: 0.5 }], [1.8, { circle: 0, lx: 1, ly: 2, rx: -0.6, ry: 0.2, nod: 0.3, tilt: 0.3, lit: 0.3, orb: 0.3, shut: 1 }], [3.6, { circle: 0, lx: 1, ly: 1.6, rx: -0.6, ry: -0.2, nod: 0.44, tilt: 0.34, lit: 0.24, orb: 0.24, shut: 1 }], [4, { circle: 0, lx: 1, ly: 1.6, rx: -0.6, ry: -0.2, nod: 0.44, tilt: 0.34, lit: 0.24, orb: 0.24, shut: 1, ax: 0.1, ay: 0.3, az: -0.1, roll: -0.05 }, 'out'], [4.14, { circle: 0, lx: 1, ly: 2, rx: -0.6, nod: -0.1, tilt: -0.1, lit: 1.2, orb: 1.2, ax: -0.06, ay: 0.16, az: -0.24, roll: 0.07, rattle: 1 }, 'in'], [4.6, { nod: -0.1, ax: 0, ay: 0.04, rattle: 0.3, lit: 1.1 }], [5.4, {}]]],
  ['polishes', [[0.3, {}], [1.2, { ...both(0.2, 0.2, 1.6), lx: 1, nod: 0.5, lean: 0.14, orb: 1 }], [2.6, { lx: -0.6, ly: 0.6, lz: 1, rx: 1, ry: -1, rz: 2, circle: 0, nod: 0.56, lean: 0.16, orb: 1.5, tilt: 0.14 }], [3.8, { lx: 1, ly: -1, lz: 2, rx: -0.6, ry: 0.6, rz: 1, circle: 0, nod: 0.56, lean: 0.16, orb: 1.1, tilt: -0.14 }], [4.6, { ...both(1.4, 3, 0.6, 0.7), nod: -0.16, look: 0.4, orb: 1.3 }], [6, { ...both(1.4, 3, 0.6, 0.7), nod: -0.1, look: -0.5, orb: 1 }], [7, {}]]],
];
export const PENNYSEER_KIND = { habits: HABITS, beat: { every: 9 } };
const { every: EVERY } = PENNYSEER_KIND.beat;
const SCALE = GRAND_BOSSES.pennyseer.scale;

/** Her own part of it: `v` is what she does, `see` where she looks. */
function lady(m, dt, t, v, { yaw = 0, tilt = 0, hk = 0, sway = 0, breath = 0, quick = 1 }) {
  const { parts: p } = m.model;
  const jar = v('rattle') * sin(t * 39);
  ease(p.bust, v('lean') + 0.014 * breath - hk * 0.1, v('turn') + yaw * 0.2 + 0.04 * sin(t * 0.9), v('sway') - sway * 0.5 + 0.02 * sin(t * 0.7) + jar * 0.02, quick);
  // (She is clockwork: her head goes a little way, and stops, and goes on.)
  const B = m.seer;
  const wants = v('look') + yaw * 0.7;
  B.looks += clamp(round(wants / 0.09) * 0.09 - B.looks, -dt * 5, dt * 5);
  ease(p.head, v('nod') - v('lean') * 0.4 + 0.02 * sin(t * 1.3) - hk * 0.3, B.looks, v('tilt') + tilt * 0.6 - sway * 0.6 + jar * 0.05 + 0.03 * sin(t * 0.8), quick);
  p.eyeballs.rotation.set(0.1 * sin(t * 0.6), clamp((wants - B.looks) * 2 + 0.34 * sin(t * 0.83) * max(0, sin(t * 0.31)), -0.4, 0.4), 0);
  const blink = (t % 3.7) < 0.11 || (t % 11.3) < 0.1;
  p.lids.visible = v('shut') > 0.5 || blink;
  p.fan.visible = v('fan') > 0.5;
  const c = v('circle');
  SIDES.forEach((s, i) => {
    const f = i ? 'r' : 'l';
    const a = t * 1.5 + (i ? PI : 0);
    const k = B.hand[i];
    const goal = [HOVER[0] + v(`${f}x`) + c * 0.9 * sin(a) * s, HOVER[1] + v(`${f}y`) + c * 0.5 * (1 + sin(a * 2 + 0.6)) + hk * 1.4, HOVER[2] + v(`${f}z`) + c * 1.3 * cos(a)];
    goal.forEach((g, n) => { k[n] += (g - k[n]) * quick; });
    k[3] += (v(`${f}p`) - k[3]) * quick;
    k[4] += ((i && p.fan.visible ? 0.1 : 0) - k[4]) * quick;
    reach(m.model, i, k, clamp(k[3], 0, 1), k[4]);
  });
}
const begins = () => ({ calm: 1, jolt: 0, chase: 0, lit: 0.9, orb: 0.8, looks: 0, rock: { x: 0, v: 0 }, tip: { x: 0, v: 0 }, hand: SIDES.map(() => [...HOVER, 0, 0]) });

/** Its pose this frame, and hers. */
export function goes(m, dt, info, move) {
  const { parts: p, walk: W } = m.model;
  const { ctx, atk, s, windS, enraged } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.seer ||= begins());
  const C = carriage(m, dt, { t, look, breaths: 1.3, every: 3.6 });
  const { pace, a } = C;
  const cast = m.special && !m.special.broken ? specialKeys(m, READS) : null;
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
  const v = (k) => REST[k] + (P[k] - REST[k]) * own;
  m.habit = !busy && own > 0.5 && B.habit && T > 0.3 && T < B.habit[1].at(-1)[0] ? B.habit[0] : null;
  const quick = soon(dt, busy ? 50 : 10);
  const rattle = v('rattle') * sin(t * 41);
  const tremble = 0.5 * B.jolt * sin(t * 46);

  /* It is a tall thing on four legs, and it rocks: a beat behind what it is doing. */
  const rock = spring(B.rock, 0.05 * pace * sin(a) + clamp((m.yawRate || 0) * 0.05, -0.08, 0.08), 60, 7, dt);
  const tip = spring(B.tip, -0.05 * pace - 0.1 * hk, 50, 6, dt);
  const one = v('one');
  const spin = v('spin');
  const b = p.body;
  const rate = soon(dt, busy ? 56 : 14);
  // (On its one foot it leans the one way, as it was in the hall when it got up.)
  const [ls, lc] = [sin(spin * 0.5), cos(spin * 0.5)];
  const roll = v('roll') * (1 - one) + rock + C.roll * 0.5 + rattle * 0.03 + tremble * 0.03 + one * v('roll') * lc;
  const pitch = v('pitch') + tip + C.pitch * 0.6 + 0.012 * sin(t * 1.1) * C.still + one * v('roll') * ls;
  b.position.x += (rattle * 0.02 - b.position.x) * rate;
  b.position.y += (V.box[1] * U - v('low') - 0.02 - 0.03 * hk + C.rise * 0.8 + 0.008 * sin(t * 1.3) - b.position.y) * rate;
  b.position.z += (v('fwd') - hk * 0.06 - b.position.z) * soon(dt, busy ? 70 : 14);
  ease(b, pitch, v('twist') + C.yaw0 * 0.5, roll, rate);

  /* The sign goes over, and swings when it is knocked; and the lights. */
  p.sign.rotation.x = PI * v('flip') + 0.24 * (rock + tip) + 0.14 * rattle + 0.3 * B.jolt * sin(t * 20);
  p.awning.rotation.set(0.01 * rattle, 0, 0.012 * tremble);
  B.chase += dt * (2 + 3 * (busy ? 1 : 0) + 2.4 * enraged);
  B.lit += (v('lit') * (1 + 0.12 * enraged) - B.lit) * soon(dt, busy ? 30 : 9);
  B.orb += (v('orb') * (1 + 0.2 * enraged) * (1 + 0.1 * sin(t * 2.1)) - B.orb) * soon(dt, busy ? 30 : 7);
  p.fire.color.setScalar(max(0.03, B.lit * (1 + 0.04 * sin(t * 23) * sin(t * 5))));
  p.orb.color.setScalar(max(0.03, B.orb));
  p.lamp.userData.glow.value = LAMP * min(1.5, 0.75 * B.lit + 0.3 * B.orb);
  p.lamp.emissive.copy(m.model.mat.emissive);
  p.lights.forEach((g, i) => { g.visible = v('lit') > 1.15 || v('lit') < 0.5 || floor(B.chase) % 3 !== i; });

  lady(m, dt, t, v, { yaw: busy ? 0 : C.yaw, tilt: busy ? 0 : C.tilt, hk, sway: rock, breath: C.breath, quick });

  /* Its legs: the one it is up on goes under the middle of it. */
  W.busy = AT_IT;
  W.legs.forEach((L, i) => {
    const f = FEET[i];
    const e = i < 2 ? 1 : -1;
    let [x, y, z] = [v(`${f}x`) * (i & 1 ? -1 : 1), v(`${f}y`), v(`${f}z`)];
    L.held = busy || abs(y) > 0.001 ? max(ramp(0.02, 0.1, y), ramp(0, 0.1, one), cast ? 0 : ramp(0.02, 0.1, abs(x))) : 0;
    if (one > 0) { if (i === 0) { x -= L.rest.x * one; z -= L.rest.z * one; y += 0.1 * sin(PI * one); } else z += v(`${f}x`) * one * e; }
    stand(m.model, i, x, y, z, y > 0.02 ? 0.5 * ramp(0.02, 0.3, y) : 0);
  });
  return { spin: wrap(spin) };
}

/* ------------------------------------------------------------ her end ------------------------------------------------------------ */

/** When: the claws go, the two on the one side and then the others; the lights, a third at a time; the sign; her hand on the ball, and how long that is lit; the click, and the card; and the whole of it. */
export const DONE = { side: [0.25, 0.75], other: [0.95, 1.35], lights: [0.5, 1.1, 1.7], sign: [1.5, 1.9], touch: [2, 2.6], dark: [3, 3.5], card: [3.55, 3.8], gone: 4.6 };
const FALLS = BASE.map(([x, y, z]) => [x * U, y * U, z * U]);

export function paysOut(m, dt, u, { sfx, safe }) {
  const { root, parts: p } = m.model;
  const B = (m.seer ||= begins());
  const D = DONE;
  const side = m.deadSide || 1;
  const t = clock(m);
  const k = soon(dt, 20);
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  const [one, two] = [ramp(...D.side, u) ** 2, ramp(...D.other, u) ** 2];
  const jar = [D.side[1], D.other[1]].reduce((sum, at) => sum + (u > at ? exp(-(u - at) * 7) * sin((u - at) * 34) : 0), 0);
  const b = p.body;
  b.position.x += (side * 0.05 * one - b.position.x) * k;
  b.position.z += (0 - b.position.z) * k;
  // Down on the one side first, and it does not get quite level again.
  ease(b, 0.05 * two + 0.02 * jar, 0, -side * (0.3 * one - 0.24 * two) + 0.04 * jar, soon(dt, 40));
  b.position.y = 0;
  const lies = under(root, (B.keel ||= FALLS.map((q) => [b, ...q, 0])));
  const high = lerp(V.box[1] * U, lies + 0.3, one * (1 - two));
  b.position.y = lerp(high, lies, two);
  m.model.walk.legs.forEach((L, i) => {
    const mine = (i & 1 ? -1 : 1) === side ? one : two;
    L.held = 1;
    stand(m.model, i, (i & 1 ? -1 : 1) * 0.1 * mine, 0, (i < 2 ? 1 : -1) * 0.08 * mine);
    // Out from under it, every way.
    [-1.1, -0.45].forEach((r, j) => [L.hip, L.knee][j].quaternion.slerp(_q.setFromEuler(_e.set(r, 0, 0)), ramp(0.5, 1, mine)));
    _q.setFromRotationMatrix(_m.extractRotation(placeOf(L.knee, root, _m)));
    L.foot.quaternion.slerp(_q.invert(), 1);
  });
  // Her hands go round, slower; and stop; and one of them comes down.
  const slow = 1 - ramp(0.2, 1.6, u);
  const touch = ramp(...D.touch, u);
  const limp = ramp(1.2, 1.8, u);
  const P = { ...REST, circle: slow, rattle: abs(jar), nod: 0.34 * limp + 0.16 * touch, tilt: side * 0.16 * limp, lean: 0.06 * limp, shut: u > 2.9 ? 1 : 0, lx: 1.2 * limp, ly: -2 * limp, lz: -2.4 * limp, rx: -2.6 * touch, ry: -1.05 * touch, rz: -0.6 * touch };
  lady(m, dt, t, (q) => P[q], { quick: soon(dt, 12) });
  const glow = ramp(D.touch[1] - 0.1, D.touch[1] + 0.2, u) * (1 - ramp(...D.dark, u));
  p.orb.color.setScalar(max(0.05, 0.7 * (1 - ramp(0.4, 1.8, u)) + 1.5 * glow));
  p.fire.color.setScalar(max(0.04, (0.9 - 0.3 * (sin(u * 47) > 0.4 ? 1 : 0)) * (1 - ramp(1.6, 1.8, u))));
  p.lights.forEach((g, i) => { g.visible = u < D.lights[i]; });
  const over = ramp(...D.sign, u);
  p.sign.rotation.x = PI * over + (u > D.sign[1] ? 0.4 * exp(-(u - D.sign[1]) * 4) * sin((u - D.sign[1]) * 14) : 0) + 0.2 * jar;
  p.lamp.userData.glow.value = LAMP * (0.9 * (1 - ramp(0.5, 1.8, u)) + 0.9 * glow);
  p.lamp.emissive.setScalar(0);
  const out = ramp(...D.card, u);
  p.card.visible = out > 0;
  // It stands in the slot, face up, as far as the picture on it.
  p.card.rotation.set(-PI / 2 + 0.16 * out, 0, 0);
  p.card.position.z = (V.slot[2] - 3.2 + 4.4 * out) * U;

  const beat = (key, when, f) => { if (B[key] || u < when) return; B[key] = true; safe(f); };
  const g = m.game;
  const r = SCALE * 0.5;
  for (const [key, when, s] of [['fell', D.side[1], side], ['down', D.other[1], -side]]) beat(key, when, () => { for (let i = 0; i < 5; i++) g.fx.dust(m.x + cos(m.yaw) * s * r + (i - 2) * 0.3, m.y, m.z - sin(m.yaw) * s * r, 4, 1.8, 0x8a7c70); sfx(g, 60, 0.5, 'square', 0.18, -26); sfx(g, 1900, 0.2, 'triangle', 0.06, -500); g.shake(0.5); });
  D.lights.forEach((when, i) => beat(`out${i}`, when, () => sfx(g, 1500 - 300 * i, 0.07, 'square', 0.06, -700)));
  beat('sign', D.sign[1], () => sfx(g, 320, 0.1, 'square', 0.1, -120));
  beat('touch', D.touch[1], () => [523, 659, 784, 1047].forEach((hz, i) => sfx(g, hz, 0.9 - 0.1 * i, 'sine', 0.07, 0)));
  beat('click', D.card[0], () => sfx(g, 1100, 0.05, 'square', 0.12, -600));
}
