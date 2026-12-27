import * as THREE from 'three';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { holdOn, placeOf } from './fighterMoves.js';
import { stirDrape } from './drape.js';
import { buildKnight, plates, stance } from './knightRig.js';
import { swing } from './man.js';
import { KNIGHT_U } from './plateForm.js';
import { DAWN_BONES } from './dawnForm.js';
import { GUARD_AT, throneguardForm } from './throneguardForm.js';

/**
 * How the Throneguard of Dawnspire goes about it (his body is src/entities/throneguardForm.js, the way any man moves
 * src/entities/man.js): at attention, his heels together and his glaive in one fist, until there is something to fight; then
 * low behind it with both hands on the haft. He swings it round him, runs a man through with its point and brings it over. The
 * sun in its blade burns brighter as a blow gathers. He dies at his post: he grounds the glaive, stands up straight with his fist on
 * his heart while the light goes out of him, and falls like a tree.
 */
const { sin, abs, max, min, PI, exp } = Math;
const U = KNIGHT_U;

const CALM = stance({ lean: -0.05, twist: 0.05, turn: 0.02, crouch: 0, rx: -0.38, ry: 0, rz: 0.24, re: -0.98, rb: -1.1, ra: -0.08, rr: 0.35, lx: 0.12, ly: 0, lz: 0.2, le: -0.42, two: 0, x0: 0.02, z0: 0.02, x1: -0.02, z1: -0.02, hx: 0 });
const UP = stance({ lean: 0.2, twist: 0.5, turn: 0.34, crouch: 0.13, rx: 0.45, ry: -0.63, rz: 0.5, re: -1.8, rb: -0.35, ra: -0.34, rr: 0, lx: -0.8, lz: 0, le: -0.7, two: 1, x0: -0.06, z0: 0.26, x1: 0.08, z1: -0.24, hx: 0 }, CALM);
/** The glaive held up to the sky, the sun in it over his head. */
const LIFT = stance({ lean: -0.12, tip: -0.04, twist: 0.1, turn: 0.05, crouch: -0.005, rx: -2.5, ry: 0, rz: 0.1, re: -0.35, rb: -1.5, ra: 0, rr: 1.4, lx: -0.2, lz: 0.75, le: -0.6, two: 0, z0: 0.12, z1: -0.12, hx: -0.34 }, UP);

export const THRONEGUARD_KIND = {
  calm: CALM, up: UP,
  /** What World 1's one plain attack may be, its commonest first. */
  plain: ['sweep', 'thrust', 'smash'],
  run: { lean: 0.26, twist: 0.42, turn: 0.1, rx: 0.3, rz: 0.3, re: -1.3, rb: -0.38, crouch: 0.08 },
  habits: [
    // He knocks the butt of it on the floor, twice; he looks along the hall, one way and the other; he puts his fist to his
    // heart and bows his head to the throne.
    (C) => { const k = max(0, sin(C.into * 12.6 - 1.2)) ** 2; return { rx: -0.38 - 0.34 * k, re: -0.98 - 0.12 * k, hx: 0.05, lean: -0.05 - 0.02 * k }; },
    (C) => { const k = clamp(1.8 * sin(C.into * 6.3), -1, 1); return { hy: 0.9 * k, hx: -0.04, twist: 0.05 - 0.1 * k }; },
    (C) => ({ lx: -0.72, ly: 0.75, lz: 0.05, le: -1.92, hx: 0.34 + 0.03 * sin(C.into * 7), lean: 0.05, crouch: 0.01 }),
  ],
  blows: {
    // From far back behind his right shoulder, level, and round.
    sweep: [
      stance({ lean: 0.08, twist: 1.2, turn: 0.56, crouch: 0.15, rx: -0.15, ry: -0.45, rz: 0, re: -1.86, rb: -0.78, ra: 1.38, rr: 0.76, z0: 0.3, z1: -0.24, hx: 0 }, UP),
      stance({ lean: 0.24, twist: -0.72, turn: -0.42, crouch: 0.18, rx: -0.06, ry: -0.33, rz: 0.53, re: -1.95, rb: 0.05, ra: 0.01, rr: 1.91, z0: 0.02, z1: 0.24, hx: 0 }, UP), { swing: 0.22, late: 0.08, past: 0.14, hold: 0.28, back: 0.55 },
    ],
    // The point, from his hip, with a long step behind it.
    thrust: [
      stance({ lean: -0.04, twist: 1.0, turn: 0.6, crouch: 0.17, fwd: -0.09, rx: 0.45, ry: -0.42, rz: 0.86, re: -2.1, rb: -0.24, ra: -0.9, rr: 0.63, z0: 0.24, z1: -0.3, hx: 0.04 }, UP),
      stance({ lean: 0.42, tip: 0.1, twist: -0.42, turn: -0.1, crouch: 0.24, fwd: 0.12, rx: -0.91, ry: -0.1, rz: -0.26, re: -1.66, rb: -0.17, ra: 0.44, rr: -0.43, z0: 0.56, z1: -0.44, hx: -0.06 }, UP), { swing: 0.15, past: 0.08, hold: 0.3, back: 0.55 },
    ],
    // Over his head and down.
    smash: [
      stance({ lean: -0.24, tip: -0.08, twist: 0.4, turn: 0.16, crouch: 0.02, rx: -1.5, ry: -0.56, rz: -0.5, re: -1.69, rb: -2.86, ra: 0.71, rr: -0.48, z0: 0.24, z1: -0.2, hx: 0.05 }, UP),
      stance({ lean: 0.56, tip: 0.18, twist: -0.16, turn: -0.08, crouch: 0.22, fwd: 0.03, rx: -0.92, ry: -0.03, rz: -0.5, re: -1.12, rb: 0.21, ra: 0.21, rr: -0.46, z0: 0.46, z1: -0.34, hx: 0 }, UP), { swing: 0.2, past: 0.05, hold: 0.34, back: 0.58 },
    ],
    // The tour of his hall: he holds the sun up, and its light comes down where he looks.
    smite: [LIFT, stance({ lean: 0.1, crouch: 0.07, rx: -1.35, re: -0.7, rb: -1.3, hx: 0.04 }, LIFT), { swing: 0.18, past: 0.06, hold: 0.5, back: 0.55 }],
  },
  stagger: stance({ lean: -0.24, twist: -0.2, turn: -0.06, crouch: 0.12, rx: -0.3, ry: 0, rz: 0.5, re: -1.0, rb: -0.95, ra: 0.3, rr: 0.8, two: 0, lx: -0.5, lz: 0.75, le: -0.9, z0: 0.18, z1: -0.34, hx: 0.24 }, CALM),
  beat: { breaths: 1.4, every: 4.2 },
  each(m, dt, C, s, wind) {
    const p = m.model.parts;
    const [fb, lr] = plates(m, dt, C);
    const lean = p.hip.rotation.x + p.body.rotation.x;
    swing(m, 'cape', p.cape, dt, { x: clamp(-lean * 0.9 + max(0, fb) * 0.8 + 0.02, -0.9, 0.8), z: clamp(lr * 0.9 - (p.hip.rotation.z + p.body.rotation.z) * 0.9, -0.4, 0.4), stiff: 42, damp: 6.5 });
    // The tail of his crest hangs down his back however he holds his head, and lashes round after it.
    swing(m, 'tail', p.tail, dt, { x: min(0.75, max(0, fb) * 0.7) - (lean + p.head.rotation.x) * 0.9 + 0.04, z: clamp(lr * 1.2 - p.head.rotation.z, -0.5, 0.5), stiff: 60, damp: 4.6 });
    hang(m, dt, fb, lr);
    shine(m, dt, s, wind);
  },
  /** He grounds his glaive, stands to attention, and goes over all of a piece. */
  die(m, dt, u, side, onHit) {
    const p = m.model.parts;
    const REST = 1.2;
    const D = (m.stands ||= { from: STILL.map((k) => p[k].quaternion.clone()), hip: p.hip.position.clone(), fire: m.fire ?? 0.9, lies: bulk(p) });
    light(m, u < 0.45 ? lerp(D.fire, 1.75, u / 0.45) : lerp(1.75, 0.2, ramp(0.5, REST + 0.15, u)));
    const k = smooth(clamp(u / 0.42, 0, 1));
    // He goes over backward from his heels, faster and faster, and rocks once as he lands.
    const w = clamp((u - REST) / 0.62, 0, 1);
    const over = w * w * (1.5 - 0.5 * w) + (u > REST + 0.62 ? exp(-(u - REST - 0.62) * 9) * abs(sin((u - REST - 0.62) * 15)) * -0.035 : 0);
    const loose = ramp(REST + 0.5, REST + 0.95, u);
    const sink = ramp(0.75, REST, u) * 0.12;
    const T = {
      hip: [0, 0, 0], body: [-0.05 + 0.1 * loose, 0, 0], head: [lerp(-0.06 + sink * 1.6, 0.26, loose), side * 0.55 * loose, side * 0.12 * loose],
      armL: [lerp(-0.74, 0.12, loose), lerp(0.75, 0, loose), lerp(-0.05, -1.0, loose)], elbowL: [lerp(-1.95, -0.2, loose), 0, 0],
      armR: [lerp(-0.42, 0.1, loose), 0, lerp(0.3, 0.9, loose)], elbowR: [lerp(-0.95, -0.3, loose), 0, 0],
      legL: [0, 0, -0.03 - 0.07 * loose], kneeL: [0.02, 0, 0], footL: [0.3 * loose, -0.25 * loose, 0], legR: [0, 0, 0.03 + 0.09 * loose], kneeR: [0.02 + 0.22 * loose, 0, 0], footR: [0.3 * loose, 0.3 * loose, 0],
    };
    STILL.forEach((name, i) => {
      p[name].rotation.set(...T[name]);
      p[name].quaternion.slerpQuaternions(D.from[i], p[name].quaternion.clone(), k);
    });
    const { F, root } = { F: m.model.fighter, root: m.model.root };
    p.hip.position.lerpVectors(D.hip, F.at, k);
    root.rotation.set(-over * PI * 0.5, 0, side * 0.05 * over);
    root.position.set(0, 0, 0);
    root.position.y = under(m.obj, D.lies);
    if (over < 0.02) settleDown(m, root);
    if (u < REST + 0.12) holdOn(m, { down: 0, two: 0 });
    if (p.hand.parent !== m.obj) upright(m, k);
    // It stands a moment longer than he does.
    m.lets ||= [{ o: p.hand, at: REST + 0.1, v: [side * 0.35, 0, 0.3], spin: [0.5, 0.4, side * -1.1], lie: 'long', bounce: 0.14 }];
    fallApart(m, u, m.lets, onHit);
    hang(m, dt, 0, 0);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.42);
    // His cape is pressed flat under him, with the back of his coat, and the tail of his crest lies along it.
    const flat = ramp(0, 0.4, over);
    p.cape.rotation.x += (lerp(0.03, -0.05, over) - p.cape.rotation.x) * soon(dt, 8);
    p.cape.rotation.z += (0 - p.cape.rotation.z) * soon(dt, 6);
    p.cape.scale.z = 1 - 0.8 * flat;
    p.skirts.scale.z = 1 - 0.3 * flat;
    p.tail.rotation.x += (lerp(0.05, -0.12, over) - p.tail.rotation.x) * soon(dt, 9);
    p.tail.rotation.z += (0 - p.tail.rotation.z) * soon(dt, 6);
    for (const d of F.drapes) stirDrape(d, dt, { limbs: m.model.walk.legs, fwd: 0.12 * flat, open: 0 });
  },
};
const STILL = ['hip', 'body', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR'];

/** What he can lie on: [joint, x, y, z, radius]. */
const bulk = (p) => [
  [p.body, 0, 9 * U, -3.8 * U, 3.6 * U], [p.body, 0, 0, -3 * U, 3.4 * U], [p.hip, 0, -3 * U, -3 * U, 4 * U], [p.head, 0, 4 * U, -2.6 * U, 4.6 * U], [p.head, 0, 10 * U, -5 * U, 3 * U],
  ...[p.footL, p.footR].flatMap((g) => [[g, 0, -2.3 * U, -1.6 * U, 0.5 * U], [g, 0, -2 * U, 5.4 * U, 0.6 * U]]), ...[p.kneeL, p.kneeR].map((g) => [g, 0, -4 * U, -1 * U, 2.8 * U]),
];
/** While he stands, his feet are flat on the ground whatever they were doing when he was struck. */
function settleDown(m, root) {
  root.position.y = under(m.obj, m.stands.lies);
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _e = new THREE.Euler();
/** What he holds stands on its butt beside him, `k` of the way there, its edge `turn` round from the way he faces. */
export function upright(m, k, turn = 1) {
  const { hand } = m.model.parts;
  const F = m.model.fighter;
  placeOf(hand.parent, m.obj, _m);
  _q.setFromRotationMatrix(_m.extractRotation(_m)).invert().multiply(_r.setFromEuler(_e.set(0, turn, 0)));
  if (!m.grounds) m.grounds = { from: hand.quaternion.clone(), at: hand.position.clone() };
  hand.quaternion.slerpQuaternions(m.grounds.from, _q, k);
  // It slides through his fist until its butt is on the floor.
  hand.position.copy(F.weapon.at);
  hand.updateMatrix();
  const e = placeOf(hand.parent, m.obj, _m).elements;
  let low = Infinity;
  for (const v of F.weapon.tips) { _v.copy(v).applyMatrix4(hand.matrix); low = min(low, e[1] * _v.x + e[5] * _v.y + e[9] * _v.z + e[13]); }
  _v.set(e[1], e[5], e[9]);
  hand.position.addScaledVector(_v, ((0.012 - low) * k) / _v.lengthSq());
}
const _v = new THREE.Vector3();

/** The horsehair under the blade hangs straight down however the glaive is held, and streams after it as it is swung. */
function hang(m, dt, fb, lr) {
  const { tassel } = m.model.parts;
  const root = m.model.root;
  placeOf(tassel.parent, root, _m);
  _v.setFromMatrixPosition(_m);
  const was = (m.tasselAt ||= _v.clone());
  const v = dt > 0 ? was.clone().sub(_v).multiplyScalar(-1 / dt) : was.clone().set(0, 0, 0);
  was.copy(_v);
  // Drawn after the head of it: behind if it goes forward, and up if it comes down.
  swing(m, 'tassel', tassel, dt, { x: clamp(v.z * 0.16, -1.4, 1.4) + fb * 0.4, z: clamp(-v.x * 0.16, -1.4, 1.4) + lr * 0.8, stiff: 70, damp: 5 });
  _q.setFromRotationMatrix(_m.extractRotation(_m)).invert();
  tassel.quaternion.premultiply(_q);
}

/** The light in him, and in the sun of his glaive: it breathes as he stands, and blazes as a blow gathers. */
export function shine(m, dt, s, wind) {
  const t = m.t + (m.phase || 0);
  const up = s == null ? 0 : s < 0 ? ramp(-(wind || 0.55), -0.05, s) : 1 - ramp(0, 0.5, s);
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const to = (calm ? 0.8 : 0.96) + 0.75 * up + (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 0.25 : 0);
  m.fire = (m.fire ?? to) + (to - (m.fire ?? to)) * soon(dt, up ? 14 : 4);
  light(m, m.fire * (1 + 0.08 * sin(t * 2.1)));
}
/** `k` 1 is as it is painted. */
export function light(m, k) {
  const a = clamp(k, 0, 1.9);
  m.model.fire.color.setRGB(a ** 1.15, a ** 1.05, a ** 0.95);
}

export function buildThroneguard() {
  const model = buildKnight(throneguardForm(), {
    kind: THRONEGUARD_KIND, burns: true, bones: DAWN_BONES, held: 'glaive', at: GUARD_AT, edge: [11, 30], weapon: { grip: 0.62, span: [0.17, 0.72], out: 0.4 },
    hem: { stiff: 48, damp: 6 }, cloths: { cape: { top: -2, wide: 0.5, stiff: 32, damp: 5.2, behind: true } },
    extra: (p, hang) => {
      p.cape = hang(p.body, GUARD_AT.cape, 'cape');
      p.tail = hang(p.head, GUARD_AT.tail, 'tail');
      p.tassel = hang(p.hand, GUARD_AT.tassel, 'tassel');
    },
  });
  light({ model }, 0.88);
  hang({ model, t: 0 }, 0, 0, 0);
  return model;
}
