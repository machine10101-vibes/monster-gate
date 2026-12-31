import * as THREE from 'three';
import { GREAT_KITS } from '../data/greatKits.js';
import { KHEZ, khezzikForm } from './khezzikForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, monsterEvents, ownPhase } from './monsterDice.js';

/**
 * Khezzik, the Amber Sting: how his pieces (src/entities/khezzikForm.js) hang together, and how he goes. He is very old and very
 * patient. His blows are the shared area boss's (src/entities/areaBossAI.js), told here as poses in time:
 *
 *   stinglance  right down on his elbows with his tail drawn up behind him; and over his head and into the floor, and he pumps
 *   clawclamp   up and open, as wide as he goes; and both shut on what is in front of him, and grind
 *   tailwheel   his tail let down flat along the floor behind him, and once round, every foot stepping
 *   amberspit   his throat fills; five gobs go up over the hall, and set where they come down
 *   sandburst   up on the ends of all eight legs; and all of him down at once
 *
 * With nobody to ask he does not move, but for this: he holds a bead of amber up to the light; or lets a drop fall from his sting on to
 * the lump on his back, which is how it came to be so big; or scratches four strokes in the floor and one across them; or draws
 * everything in and goes out, like a lamp, for a while. When he is dead it runs out of all his cracks, and comes up round him, and sets.
 */
const U = 0.05;
const TAU = Math.PI * 2;
const { sin, cos, max, min, PI, atan2, hypot, abs, floor, exp } = Math;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
const NEVER = { test: () => false };
const AT_IT = /wind$|lance|clamp|wheel|spit|burst|recover/;

/* ------------------------------------------------------------ putting him together ------------------------------------------------------------ */

const GOBS = 5;
const STROKES = 5;
const SCRATCHED = new THREE.MeshBasicMaterial({ color: 0x1c1009 });
let stroke = null;
const many = (root, geo, mat, n, shown = false) => {
  const o = new THREE.InstancedMesh(geo, mat, n);
  o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 3);
  // (They are no part of how big he is.)
  o.boundingBox = new THREE.Box3(new THREE.Vector3(-0.2, 0.02, -0.2), new THREE.Vector3(0.2, 0.2, 0.2));
  o.userData.sharedGeo = true;
  o.visible = shown;
  root.add(o);
  return o;
};
/** Amber that can be seen into. No light falls on it: what light there is comes out of it. */
const clearly = (opacity) => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity, depthWrite: false });

export function buildKhezzik() {
  const form = khezzikForm();
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const rift = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const spat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const clear = clearly(0.56);
  const poured = clearly(0.54);
  const { mat, joint } = hangForm(form, U, undefined, fire);
  /** One of the pieces that can be seen into. */
  const glass = (parent, at, id, own = clear) => {
    const g = joint(parent, at, id);
    for (const o of g.children) Object.assign(o, { material: own, castShadow: false, renderOrder: 2 });
    return g;
  };
  const root = new THREE.Group();
  const body = joint(root, KHEZ.body, 'body');
  const back = joint(body, KHEZ.back, 'back');
  const lump = glass(back, [0, 0, 0], 'lump');
  const cracks = joint(back, [0, 0, 0], 'cracks');
  for (const o of cracks.children) o.material = rift;
  const hind = joint(back, KHEZ.hind, 'hind');
  glass(hind, [0, 0, 0], 'lamp');
  const tail = [];
  let from = hind;
  let p = KHEZ.tail;
  KHEZ.links.forEach((long, i) => {
    tail.push(from = joint(from, p, `tail${i}`));
    p = [0, 0, -long];
  });
  const sting = joint(from, p, 'sting');
  const bulb = glass(sting, [0, 0, 0], 'bulb');
  tail.push(sting);
  const at = ([x, y, z], side) => [x * side, y, z];
  const fangs = [1, -1].map((side) => joint(body, at(KHEZ.mouth, side), side > 0 ? 'fangL' : 'fangR'));
  const arms = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const upper = joint(body, at(KHEZ.arm, side), `upper${s}`);
    const fore = joint(upper, [0, 0, KHEZ.upper], `fore${s}`);
    const hand = joint(fore, [0, 0, KHEZ.fore], `hand${s}`);
    const thumb = joint(hand, at(KHEZ.thumb, side), `thumb${s}`);
    for (const g of [upper, fore, hand]) g.rotation.order = 'YXZ';
    return { upper, fore, hand, thumb, side };
  });
  const legs = KHEZ.legs.flatMap((l, i) => [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    // The hip turns to face the foot; the leg bends in the one plane beyond it.
    const coxa = joint(body, at(l.hip, side));
    coxa.rotation.y = side * l.out;
    const hip = joint(coxa, [0, 0, 0], `femur${s}${i}`);
    const knee = joint(hip, [0, -l.upper, 0], `shin${s}${i}`);
    const foot = joint(knee, [0, 0.3 - l.lower, 0]);
    return { coxa, hip, knee, foot, bend: 1, wide: 1.5, sole: 0.3 * U, toe: 0.3 * U, heel: 0.3 * U, rest: [side * (l.hip[0] + sin(l.out) * l.stand), l.hip[2] + cos(l.out) * l.stand] };
  }));
  // What is not always there: what he spits, the bead he has by him, what he scratches, and what comes up round him at the end.
  const gobs = many(root, form.geos.gob.glow, spat, GOBS);
  stroke ||= new THREE.BoxGeometry(1, 1, 1);
  const marks = many(root, stroke, SCRATCHED, STROKES);
  const bead = joint(root, [0, 8, 0], 'gob');
  for (const o of bead.children) o.material = spat;
  const pool = glass(root, [0, 0, 0], 'pool', poured);
  // (It is drawn after what is clear inside it.)
  for (const o of pool.children) o.renderOrder = 3;
  bead.visible = pool.visible = cracks.visible = false;
  const model = {
    root, body, mat, fire, rift, spat, clear, poured, tris: form.tris,
    parts: {
      body, back, lump, cracks, hind, tail, sting, bulb, fangs, arms, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), gobs, marks, bead, pool,
      strikers: [{ node: sting, kind: 'tail' }, ...arms.map((a) => ({ node: a.thumb, kind: 'claw' }))],
      // His portrait is of his face, not of all he reaches over.
      bust: body.children.find((o) => o.isMesh),
    },
  };
  giveFeet(model, { legs, lift: 0.3, soft: 0.02, stride: 0.82, stay: [0.7, 0.62], heels: false, roll: 0, round: 0.55, busy: AT_IT, air: NEVER });
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, 0.3 * U, legs[i].rest[1] * U);
    poseFoot(model, i);
  });
  arms.forEach((a) => setArm(a, HUNT));
  tail.forEach((s, i) => s.rotation.set(TAIL.hunt[i], 0, 0));
  glows(model, 0.9, 0);
  return model;
}
/** How bright all that is amber in him is, and how far he has cracked. */
function glows(model, lit, split) {
  model.fire.color.setScalar(lit);
  model.clear.color.setScalar(0.24 + 0.76 * lit);
  model.parts.cracks.visible = split > 0.02;
  model.rift.color.setScalar(split * (0.5 + 0.6 * lit));
}

/* ------------------------------------------------------------ how he carries himself ------------------------------------------------------------ */

/* His tail, joint by joint, lifted: as he waits, as he hunts, drawn right back, over his head, and flat along the floor; and as a drop
   is to fall from it on to his back. And how each is turned aside, where it is. */
const TAIL = {
  rest: [0.56, 0.62, 0.66, 0.7, 0.62, 0.5],
  hunt: [0.86, 0.6, 0.54, 0.52, 0.5, 0.56],
  cock: [0.72, 0.08, 0.1, 0.5, 1.16, 1.06],
  lash: [1.43, 0.74, 0.75, 0.75, 0.1, 0],
  flat: [-0.2, 0, 0.04, 0.05, 0.05, -0.04],
  drip: [0.44, 0.44, 0.51, 0.53, 0.84, 0.79],
  curl: [-0.1, 0, 0.05, 0.05, 0.04, 0],
};
const ASIDE = { flat: [0.34, 0.44, 0.5, 0.52, 0.5, 0.36], curl: [0.86, 0.9, 0.66, 0.4, 0.4, 0.42], rest: [0.12, 0.12, 0.1, 0.06, 0.04, 0] };
/* And his arms: o the shoulder turned out, b the elbow bent in, w the wrist bent in, u the whole of it pitched down, h the hand tipped up, r the hand rolled, g the pincer open. */
const REST = { o: 1.16, b: 1.36, w: 0.62, u: 0.02, r: 0, g: 0.16 };
const HUNT = { o: 1.06, b: 1.06, w: 0.36, u: -0.24, r: 0, g: 0.46 };
function setArm({ upper, fore, hand, thumb, side }, a) {
  upper.rotation.set(a.u, side * a.o, 0);
  fore.rotation.set(-a.u * 0.3, -side * a.b, 0);
  hand.rotation.set(-a.u * 0.6, -side * a.w, side * a.r);
  thumb.rotation.y = -side * a.g;
}

/* What he does with himself, in units and radians: low, fwd, pitch (nose down), twist (to the left), roll; cock, lash, flat, drip (his tail); quiver, pump; jaw;
   hot (how he shines); wide (his feet further out, or drawn in); and his arms, over how he carries them as he hunts: S the one, N the other. */
const both = (a) => Object.fromEntries(Object.entries(a).flatMap(([k, v]) => [[`S${k}`, v], [`N${k}`, v]]));
const ACTS = {
  stinglance: [
    [-0.55, {}],
    [-0.32, { low: 4, fwd: -5, pitch: -0.05, cock: 0.8, jaw: 0.4, hot: 0.3, ...both({ o: 0.3, b: -0.1, u: 0.1, g: 0.3 }) }, 'out'],
    [-0.08, { low: 6, fwd: -8, pitch: -0.1, cock: 1.04, quiver: 1, jaw: 0.6, hot: 1, wide: 0.6, ...both({ o: 0.44, b: 0, u: 0.16, g: 0.4 }) }],
    [0, { low: 0.6, fwd: 14, pitch: 0.34, lash: 1, jaw: 1, hot: 1.5, wide: 0.6, ...both({ o: 0.6, b: -0.3, u: -0.14, g: 0.3 }) }, 'in'],
    [0.08, { low: 0.8, fwd: 15, pitch: 0.36, lash: 1, pump: 1, jaw: 1, hot: 1.5, wide: 0.6, ...both({ o: 0.6, b: -0.3, u: -0.14, g: 0.2 }) }, 'out'],
    [0.46, { low: 1, fwd: 14, pitch: 0.34, lash: 1, pump: 1, jaw: 0.6, hot: 0.9, wide: 0.6, ...both({ o: 0.56, b: -0.2, u: -0.12, g: 0.2 }) }],
    [0.66, { low: 3, fwd: -3, pitch: -0.08, cock: 0.6, jaw: 0.3, ...both({ o: 0.2, g: 0.2 }) }, 'out'],
    [1.15, {}],
  ],
  clawclamp: [
    [-0.55, {}],
    [-0.32, { pitch: -0.2, low: -2, fwd: -5, cock: 0.3, jaw: 0.5, ...both({ o: 0.3, b: -0.4, w: -0.3, u: -0.4, g: 0.3 }) }, 'out'],
    [-0.09, { pitch: -0.28, low: -3.4, fwd: -8, cock: 0.4, jaw: 0.9, hot: 0.5, quiver: 0.6, ...both({ o: 0.36, b: -0.6, w: -0.5, u: -0.6, g: 0.44 }) }],
    [0, { pitch: 0.1, low: 3, fwd: 8, cock: 0.1, jaw: 1, hot: 0.6, ...both({ o: -0.44, b: -0.3, w: 0.16, u: 0.36, g: 0.2 }) }, 'in'],
    [0.05, { pitch: 0.13, low: 3.8, fwd: 9, cock: 0.1, jaw: 0.4, hot: 0.6, ...both({ o: -0.5, b: -0.3, w: 0.2, u: 0.38, g: -0.4 }) }, 'lin'],
    [0.46, { pitch: 0.1, low: 3.6, fwd: 7, cock: 0.3, jaw: 0.6, grind: 1, ...both({ o: -0.44, b: -0.2, w: 0.2, u: 0.36, g: -0.4 }) }],
    [0.7, { low: 1, fwd: 0, jaw: 0.2, ...both({ o: 0.1, b: 0, g: 0.3 }) }, 'out'],
    [1.15, {}],
  ],
  tailwheel: [
    [-0.55, {}],
    [-0.3, { low: 3, twist: -0.24, flat: 0.96, pitch: 0.04, jaw: 0.3, ...both({ o: 0.06, b: 0.5, w: 0.3, u: 0.12, g: -0.3 }) }, 'out'],
    [-0.2, { low: 4.4, fwd: 10, twist: -0.44, flat: 1, pitch: 0.02, jaw: 0.4, hot: 0.6, quiver: 0.4, ...both({ o: 0.06, b: 0.6, w: 0.36, u: 0.16, g: -0.3 }) }],
    [0, { low: 4, fwd: 6, flat: 1, pitch: 0, roll: -0.08, jaw: 1, hot: 1.2, ...both({ o: 0.06, b: 0.6, w: 0.36, u: 0.12, g: -0.3 }) }, 'in'],
    [0.5, { low: 4, flat: 1, pitch: 0, roll: -0.08, jaw: 0.8, hot: 1, ...both({ o: 0.06, b: 0.6, w: 0.36, u: 0.12, g: -0.3 }) }],
    [0.84, { low: 4.6, flat: 0.9, twist: 0.12, jaw: 0.3, hot: 0.3, ...both({ o: 0.1, b: 0.3, w: 0.1, u: 0.1 }) }, 'out'],
    [1.5, {}],
  ],
  amberspit: [
    [-0.55, {}],
    [-0.42, { low: 3, fwd: -4, pitch: 0.06, jaw: 0.3, hot: 0.6, cock: 0.2, ...both({ o: 0.1, b: 0.2, u: 0.1, g: -0.1 }) }, 'out'],
    [-0.24, { low: -4, fwd: -7, pitch: -0.44, jaw: 0.8, hot: 1.7, cock: 0.36, quiver: 0.7, ...both({ o: 0.44, b: -0.3, u: -0.3, g: 0.3 }) }],
    [-0.17, { low: 0, fwd: 6, pitch: -0.14, jaw: 1.2, hot: 2, cock: 0.1, ...both({ o: 0.6, b: -0.5, u: 0.1, g: 0.44 }) }, 'in'],
    [-0.07, { low: 0.6, fwd: 4, pitch: -0.2, jaw: 1.2, hot: 1.2, cock: 0.2, retch: 1, ...both({ o: 0.6, b: -0.5, u: 0, g: 0.44 }) }],
    [0.2, { low: 1.6, fwd: 1, pitch: 0.06, jaw: 0.6, hot: 0.2, ...both({ o: 0.36, b: -0.2, u: 0.04, g: 0.2 }) }],
    [1, {}],
  ],
  sandburst: [
    [-0.55, {}],
    [-0.3, { low: -7.6, pitch: -0.06, cock: 0.5, jaw: 0.3, wide: -0.5, ...both({ o: 0.16, b: -0.1, u: -0.4, g: 0.3 }) }, 'out'],
    [-0.08, { low: -11.4, pitch: -0.1, cock: 0.8, jaw: 0.8, hot: 0.8, quiver: 0.7, wide: -1, ...both({ o: 0.3, b: -0.3, u: -0.62, g: 0.4 }) }],
    [0, { low: 8.4, pitch: 0.03, jaw: 1, hot: 1.4, wide: 0.6, lash: 0.12, ...both({ o: 0.4, b: -0.3, u: 0.34, g: 0 }) }, 'in'],
    [0.07, { low: 8.8, pitch: 0.03, jaw: 0.8, hot: 1.4, wide: 0.7, lash: 0.16, ...both({ o: 0.42, b: -0.3, u: 0.3, g: 0 }) }, 'out'],
    [0.5, { low: 8, jaw: 0.3, hot: 0.4, wide: 0.5, ...both({ o: 0.34, b: -0.2, u: 0.3 }) }],
    [0.86, { low: 2, ...both({ o: 0.1 }) }],
    [1.4, {}],
  ],
};

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

const EVERY = 13;
/** Low, with his belly nearly on the floor and his claws laid down before him. */
const WAITS = { low: 4.6 };
const BEAD = { low: -2, pitch: -0.12, roll: 0.05, jaw: 0.2, So: 0.25, Sb: 0.6, Sw: -0.25, Su: 0.56, Sh: 0.35, Sg: 0.14, No: 0.06 };
const DRIP = { low: 1, pitch: 0.03, drip: 1, hot: 0.3 };
const TALLY = { low: -1.5, pitch: 0.06, So: 0.8, Sb: 0.42, Sw: -0.02, Su: -0.19, Sg: -0.14, Nb: 0.1 };
const SETS = { low: 1.8, wide: -0.6, jaw: 0, hot: -1.7, ...both({ o: -0.12, b: 0.34, w: 0.2, u: 0, g: -0.2 }) };
const HABITS = [BEAD, DRIP, TALLY, SETS];
/** When the drops fall, by how far through it he is. */
const FALLS = [0.3, 0.42, 0.54];
const DROPS = 0.024;
/** The four strokes and the one across, in units on the floor before him: from x, z to x, z. */
const TALLIES = [...[0, 1, 2, 3].map((i) => [17 - i * 3.8, 53, 16.4 - i * 3.8, 43]), [20, 45.4, 1.6, 50.6]];
/** The end of a claw, from its wrist. */
const NAIL = [1.4, 0, 28.8];
/** How an arm is bent, seen from over it, for the end of its claw to be `x` out and `z` ahead of its shoulder, its wrist bent by `w`: [o, b]. */
function reaches(x, z, w) {
  const [side, on] = [NAIL[2] * sin(w), KHEZ.fore + NAIL[2] * cos(w)];
  const long = hypot(side, on);
  const d = clamp(hypot(x, z), abs(long - KHEZ.upper) + 0.1, long + KHEZ.upper - 0.1);
  const bent = (near, far) => Math.acos(clamp((near * near + d * d - far * far) / (2 * near * d), -1, 1));
  const out = bent(KHEZ.upper, long);
  return [atan2(x, z) + out, out + bent(long, KHEZ.upper) - atan2(side, on)];
}

const floorAt = (m, x, z) => {
  const y = m.game?.world?.heightAt?.(x, z);
  return Number.isFinite(y) ? clamp(y, m.y - 2, m.y + 2) : m.y || 0;
};
/** Where a joint's own point is, in the space of `root`; what it hangs from is brought up to date on the way. */
function placeOf(node, root, at, out) {
  out.set(...at).multiplyScalar(U);
  for (let g = node; g && g !== root; g = g.parent) {
    g.updateMatrix();
    out.applyMatrix4(g.matrix);
  }
  return out;
}
/** A place on the floor of the world, for something that hangs on his root: into `out`. `high` metres of the world over it. */
function fromWorld(m, x, z, high, out) {
  const o = m.obj;
  const { root } = m.model;
  const k = o.scale.x || 1;
  const yaw = o.rotation.y + root.rotation.y;
  const [dx, dz] = [(x - o.position.x) / k, (z - o.position.z) / k];
  return out.set(dx * cos(yaw) - dz * sin(yaw), (floorAt(m, x, z) - o.position.y + high) / k - root.position.y, dx * sin(yaw) + dz * cos(yaw));
}

/* ------------------------------------------------------------ every frame ------------------------------------------------------------ */

/** Once round: how far, `s` seconds from the landing. He is at it before it lands: `from` as the keys are written, for a windup of 0.55. */
const WHEEL = { from: -0.2, to: 0.52 };
const turned = (s, wind) => TAU * ramp((WHEEL.from * wind) / 0.55, WHEEL.to, s);
/** How many times round each foot steps. */
const STEPS = 8;
/** His pose this frame, and how far round he has turned in it. `act` the blow he is about, `s` seconds from its landing, `wind` how long he winds up. */
export function poseKhezzik(m, dt, { t, hk = 0, look = 0, act = null, s = null, wind = 0.55, rage = false }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.khez ||= { calm: 1, does: 0, lit: 0.8, split: 0, spin: 0, sway: { x: 0, v: 0 }, lag: { x: 0, v: 0 }, P: {}, tally: null });
  const C = carriage(m, dt, { t, look, breaths: 0.9, every: 5 });
  const { pace, run, a } = C;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const keys = act && s != null ? ACTS[act] : null;
  const P = keys ? poseAt(keys, s, wind, B.P) : B.P;
  if (!keys) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered himself for it: he comes into it by degrees.
  if (keys && (B.s == null || s < B.s - 0.3)) Object.assign(B, { whole: s < -0.3 * wind, seen: 0, side: monsterDice(m, 'side')() < 0.5 ? 1 : -1 });
  B.s = keys ? s : null;
  let whole = 1;
  if (keys && !B.whole) {
    B.seen += dt;
    whole = ramp(0, 0.4, B.seen);
    for (const k in P) P[k] *= whole;
  }
  const side = keys ? B.side : 1;

  /* What he does while he waits. */
  const G = glance(m, t + 5, EVERY);
  let habit = 0;
  if (calm) {
    const way = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null;
    if (way !== B.habit && B.does < 0.02) B.habit = way;
    const till = way === SETS ? 0.84 : 0.72;
    habit = way && way === B.habit ? ramp(0.02, 0.12, G.into) * (1 - ramp(till, till + 0.1, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, calm ? 6 : 14);
  const own = B.does > 0.004 && B.habit && !keys ? B.habit : null;
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, calm ? 2 : 6);
  const add = (from, by) => { for (const k in from) P[k] = (P[k] || 0) + from[k] * by; };
  if (own) add(own, B.does);
  if (!keys) add(WAITS, B.calm * (1 - pace));
  // Struck, he shuts his claws before his face and gives at the knees.
  if (hk > 0.01) add({ low: 1.8, fwd: -2.4, pitch: -0.05, ...both({ b: 0.3, w: 0.2, g: -0.3 }) }, hk);
  const v = (k) => P[k] || 0;
  const [bead, drip, tally, sets] = HABITS.map((h) => (own === h ? B.does : 0));
  const fast = soon(dt, keys ? 46 : 12);
  const shiver = v('quiver') * sin(t * 51) * 0.012 + v('grind') * sin(t * 27) * 0.016;

  /* His body, slung between his knees; his plates go one after another. */
  const spin = keys && act === 'tailwheel' ? turned(s, wind) * side : 0;
  root.rotation.y = spin;
  const b = p.body;
  const pitch = v('pitch') + C.pitch * 0.5 + 0.02 * run + shiver;
  const twist = v('twist') * side + C.yaw0 * 1.1 + v('grind') * 0.05 * sin(t * 13);
  const breath = C.breath * (1 - sets);
  const heave = keys && act === 'amberspit' ? v('retch') * abs(sin(t * 19)) * 1.4 : 0;
  b.position.x += (-C.roll * 0.4 - b.position.x) * soon(dt, 20);
  b.position.y += ((KHEZ.body[1] - v('low') - 1 * run) * U + C.rise * 0.6 + breath * 0.008 - b.position.y) * soon(dt, keys ? 44 : 16);
  b.position.z += ((v('fwd') + heave) * U - b.position.z) * soon(dt, keys ? 42 : 12);
  ease(b, pitch, twist, v('roll') * side + C.roll * 0.9, soon(dt, keys ? 42 : 18));
  const sway = spring(B.sway, clamp((m.yawRate || 0) * -0.1, -0.34, 0.34) - twist * 0.6, 44, 8, dt);
  const jolt = spring(B.lag, -C.rise * 2 + pitch * 0.4, 90, 9, dt);
  const up = max(0, -pitch);
  ease(p.back, up * 0.6 + breath * 0.012 - max(0, pitch) * 0.3, sway * 0.4 + C.yaw0 * -1, 0, soon(dt, 20));
  ease(p.hind, up * 0.3 + breath * 0.016 - max(0, pitch) * 0.2, sway * 0.5 + C.yaw0 * -1, 0, soon(dt, 18));

  /* His tail: each joint after the one before it, so that a whip runs out to the end. */
  const [cock, lash, flat, over] = [v('cock'), v('lash'), v('flat'), v('drip')];
  const loose = (1 - clamp(lash, 0, 1)) * (1 - flat) * (1 - sets);
  p.tail.forEach((g, i) => {
    let x = lerp(TAIL.hunt[i], TAIL.rest[i], B.calm);
    x = lerp(lerp(lerp(lerp(x, TAIL.cock[i], cock), TAIL.lash[i], lash), TAIL.flat[i], flat), TAIL.drip[i], over);
    const drift = sin(t * (calm ? 0.7 : 1.7) - i * 0.6 + ownPhase(m)) * loose * (calm ? 0.022 : 0.04);
    const y = (ASIDE.rest[i] * B.calm * (1 - over) + sin(t * 0.6 - i * 0.5) * 0.034 * loose) * (1 - flat) - ASIDE.flat[i] * flat * side * (1 + 0.1 * sin(i - (s || 0) * 9)) + sway * 0.42 + shiver * 1.6 * (i + 1) + sin(a - i * 0.7) * 0.05 * pace;
    const pump = v('pump') * max(0, sin(t * 17)) * (i === 5 ? 0.1 : 0.02);
    // At full stretch the amber between one of them and the next is drawn out.
    if (i) g.position.z = -KHEZ.links[i - 1] * U * (1 + 0.12 * clamp(lash, 0, 1.1));
    // (Flat, the barb is turned over to lead the way round.)
    ease(g, x + drift + jolt * 0.5 - hk * 0.08 * i + pump - pitch * 0.12 * (1 - clamp(lash + flat, 0, 1)), y, i === 5 ? -1.25 * flat * side : 0, soon(dt, keys ? 58 - i * 5 : 13 - i));
  });
  // It goes in as far as the barb is long, and no further, however low he has come.
  if (lash > 0.5) {
    for (let i = 0; i < 2; i++) {
      const [base, tip] = [placeOf(p.tail[0], root, [0, 0, 0], _w), placeOf(p.sting, root, KHEZ.point, _v)];
      const deep = (W.drop || 0) / (m.baseScale || 1) - 3 * U - tip.y;
      if (deep > 0) p.tail[0].rotation.x -= clamp(deep / max(0.4, tip.z - base.z), 0, 0.5) * ramp(0.5, 0.9, lash);
    }
  }
  // The bulb is squeezed as he pumps.
  p.bulb.scale.setScalar(1 + v('pump') * sin(t * 17) * 0.06 + v('quiver') * 0.04 * sin(t * 31));

  /* His arms. */
  p.arms.forEach((arm, i) => {
    const { upper, fore, hand, thumb, side: mine } = arm;
    const who = mine === side ? 'S' : 'N';
    const d = (k) => lerp(HUNT[k], REST[k], B.calm) + v(`${who}${k}`);
    const turn = i * 1.7;
    const beat = sin(t * 1.3 + turn) * (1 - sets);
    const shuffle = sin(a + turn * 1.85) * 0.07 * pace;
    let [o, el, w, u, r, g] = [d('o') + shuffle, d('b'), d('w'), d('u') + beat * 0.02 * (1 - 0.6 * B.calm), 0, d('g')];
    if (who === 'S') {
      // He turns the bead one way and the other, and brings it nearer.
      r += bead * (0.95 + 0.5 * sin(t * 0.9));
      el += bead * 0.12 * sin(t * 0.45);
      if (tally) {
        const [tx, , tz] = strokeNow(G.into);
        const [out, bent] = reaches(tx - KHEZ.arm[0], tz - KHEZ.arm[2], w);
        o = lerp(o, out, tally);
        el = lerp(el, bent, tally);
      }
    }
    const grind = v('grind') * sin(t * 27 + i * PI);
    ease(upper, u - pitch * (keys ? 0.4 : 0.8), mine * o, 0, fast);
    ease(fore, -u * 0.3, -mine * el, 0, fast);
    ease(hand, keys ? -u * 0.5 - pitch * 0.5 : -u * 0.6 - pitch * 0.2 - v(`${who}h`) + (who === 'S' ? B.nail || 0 : 0), -mine * (w + grind * 0.06), mine * r + grind * 0.1, fast);
    if (tally && who === 'S') {
      // He bears on it, or has it off the floor.
      const nail = placeOf(hand, root, NAIL, _v);
      const to = (W.drop || 0) / (m.baseScale || 1) + (strokeNow(G.into)[3] ? 0.2 : 3) * U;
      B.nail = (B.nail || 0) + clamp((nail.y - to) / (NAIL[2] * U), -0.4, 0.4) * soon(dt, 14);
    } else if (who === 'S') B.nail = (B.nail || 0) * (1 - soon(dt, 8));
    // They open and shut on nothing as he comes on: once, and a while later once again.
    const click = calm || keys ? 0 : -0.4 * ramp(0.9, 0.98, sin(t * 2.3 + turn * 1.3));
    thumb.rotation.y += (-mine * clamp(g + click, 0.02, 0.98) - thumb.rotation.y) * (keys && s > -0.02 ? soon(dt, 70) : fast);
  });
  const chew = calm ? 0.1 + 0.3 * bead : 0.3 + 0.4 * v('jaw');
  p.fangs.forEach((f, i) => ease(f, -0.3 * v('jaw') + 0.16 * chew * sin(t * 7 + i * PI) * (1 - sets), (i ? -1 : 1) * (0.34 * v('jaw') + 0.1 * chew * (0.5 + 0.5 * sin(t * 5 + i * 2))), 0, fast));

  /* His legs: the hips turned to face the feet, wherever those are. Going round, one four of them stands while the other steps. */
  const o = m.obj;
  const k = o ? o.scale.y || 1 : 1;
  const yaw = o ? o.rotation.y : 0;
  b.updateMatrix();
  _inv.copy(b.matrix).invert();
  const going = abs(spin) > 1e-3 && abs(spin) < TAU - 1e-3;
  const wide = 1 + 0.12 * v('wide');
  W.legs.forEach((L, i) => {
    const hip = p.hips[i];
    let [x, y, z] = [L.rest.x * wide, 0, L.rest.z * wide];
    let to = null;
    L.held = 0;
    if (going) {
      const step = TAU / STEPS;
      const phi = abs(spin) / step + ((((i >> 1) + i) & 1) ? 0.5 : 0);
      const f = phi - floor(phi);
      const lifts = f > 0.5 ? (f - 0.5) * 2 : 0;
      const off = (f < 0.5 ? 0.25 - f : -0.25 + 0.5 * (lifts * lifts * (3 - 2 * lifts))) * step * Math.sign(spin) * ramp(0, 0.4, abs(spin)) * (1 - ramp(TAU - 0.4, TAU, abs(spin)));
      [x, z] = [x * cos(off) + z * sin(off), z * cos(off) - x * sin(off)];
      y = sin(lifts * PI) * 3 * U + (W.drop || 0) / k;
      L.held = 1;
    } else if (L.set && o) {
      const [dx, dz] = [(L.x - o.position.x) / k, (L.z - o.position.z) / k];
      to = [dx * cos(yaw) - dz * sin(yaw), dx * sin(yaw) + dz * cos(yaw)];
    }
    _v.set(to ? to[0] : x, L.rest.y, to ? to[1] : z).applyMatrix4(_inv).sub(hip.position);
    hip.rotation.y = atan2(_v.x, _v.z);
    poseFoot(m.model, i, x - L.rest.x, y, z - L.rest.z);
  });

  /* What shines. */
  const beat = 0.5 + 0.5 * sin(t * (calm ? 0.9 : 2.2) + ownPhase(m));
  B.rage = (B.rage || 0) + ((rage ? 1 : 0) - (B.rage || 0)) * soon(dt, 2);
  const flick = B.rage * 0.14 * (monsterDice(m, 'flick', floor(t * 14))() - 0.5);
  const lit = max(0.16, 0.66 + 0.16 * beat * (1 - sets) + 0.16 * (1 - B.calm) + 0.24 * B.rage + 0.4 * v('hot') + flick + hk * 0.4);
  B.lit += (lit - B.lit) * soon(dt, 20);
  B.split += ((rage ? 1 : 0) - B.split) * soon(dt, 5);
  glows(m.model, B.lit + (B.drop || 0) * 0.5, B.split);

  /* What he has by him. */
  spits(m, act, s, wind, whole, t);
  hoards(m, G, { bead, drip }, dt, t);
  scratches(m, G, tally, dt);
  return spin;
}

/** Which stroke he is at, and where in it: x, 0, z from where he starts, in units; and whether he is bearing on it, 0 or 1. */
const TALLY_AT = [0.16, 0.64];
function strokeNow(into) {
  const at = clamp((into - TALLY_AT[0]) / (TALLY_AT[1] - TALLY_AT[0]), 0, 0.9999) * STROKES;
  const n = floor(at);
  const f = at - n;
  const [x0, z0, x1, z1] = TALLIES[n];
  const next = TALLIES[min(STROKES - 1, n + 1)];
  const draws = ramp(0.08, 0.6, f);
  const lifts = ramp(0.66, 1, f);
  return [lerp(lerp(x0, x1, draws), next[0], lifts), n, lerp(lerp(z0, z1, draws), next[1], lifts), f < 0.62 && into > TALLY_AT[0] && into < TALLY_AT[1] ? 1 : 0, draws];
}
/** The strokes are where the end of his claw has been. They stay till he has something else to do. */
function scratches(m, G, tally, dt) {
  const { root, parts: p } = m.model;
  const B = m.khez;
  const o = p.marks;
  const obj = m.obj;
  if (tally > 0.9 && obj) {
    const [, n, , press, drawn] = strokeNow(G.into);
    const T = (B.tally && B.tally.age < 1 && B.tally.n <= n ? B.tally : (B.tally = { lines: [], n, age: 0 }));
    T.n = n;
    T.age = 0;
    if (press && drawn > 0.02) {
      placeOf(p.arms[0].hand, root, NAIL, _w).applyMatrix4(_m.compose(obj.position, _q.setFromAxisAngle(UP, obj.rotation.y), obj.scale));
      const L = (T.lines[n] ||= [_w.x, _w.z, _w.x, _w.z]);
      L[2] = _w.x;
      L[3] = _w.z;
    }
  } else if (B.tally) B.tally.age += dt;
  const T = B.tally;
  const left = T ? 1 - ramp(7, 9, T.age) : 0;
  o.visible = left > 0.01 && T.lines.some(Boolean);
  if (!o.visible) {
    if (T && left <= 0.01) B.tally = null;
    return;
  }
  const k = obj.scale.x || 1;
  for (let i = 0; i < STROKES; i++) {
    const [ax, az, bx, bz] = T.lines[i] || [obj.position.x, obj.position.z, obj.position.x, obj.position.z];
    const long = hypot(bx - ax, bz - az);
    fromWorld(m, (ax + bx) / 2, (az + bz) / 2, 0.012, _v);
    _q.setFromAxisAngle(UP, atan2(bx - ax, bz - az) - obj.rotation.y - root.rotation.y);
    o.setMatrixAt(i, _m.compose(_v, _q, _s.set(long > 0.03 ? (0.1 * left) / k : 1e-5, 0.02 / k, max(1e-5, long / k))));
  }
  o.instanceMatrix.needsUpdate = true;
}

/** The bead in his claw; and the drop at the end of his sting, and it falling. */
function hoards(m, G, { bead, drip }, dt, t) {
  const { root, parts: p } = m.model;
  const B = m.khez;
  const o = p.bead;
  B.drop = max(0, (B.drop || 0) - dt * 1.6);
  let size = 0;
  if (bead > 0.3) {
    size = ramp(0.3, 0.9, bead) * 1.2;
    placeOf(p.arms[0].hand, root, [0.9, 0.4, 21], o.position);
    o.rotation.set(0.3, t * 0.4, 0);
  } else if (drip > 0.5) {
    const next = FALLS.find((f) => G.into < f + DROPS);
    if (next != null) {
      const from = placeOf(p.sting, root, KHEZ.point, o.position);
      const falls = clamp((G.into - next) / DROPS, 0, 1);
      const to = placeOf(p.back, root, [0, 18.6, -9.8], _w);
      size = 0.62 * ramp(next - 0.1, next - 0.01, G.into);
      from.lerp(to, falls * falls);
      o.rotation.set(0, 0, 0);
      if (falls >= 0.8) B.drop = 1;
    }
  }
  o.visible = size > 0.02;
  if (o.visible) o.scale.set(size, size * (drip ? 1.25 : 1), size);
}

/** The five gobs, from his mouth to where each of them is to land; and there they set, and lie for a while. */
const FLIGHT = { from: 0.42, apart: 0.035, sets: 1.1, gone: 1.7 };
function spits(m, act, s, wind, whole, t) {
  const { root, parts: p } = m.model;
  const o = p.gobs;
  o.visible = act === 'amberspit' && s > -FLIGHT.from * wind && s < FLIGHT.gone && whole > 0.5 && !!m.obj;
  if (!o.visible) return;
  const at = m.windAt || m;
  const spots = GREAT_KITS.khezzik.spots('amberspit', at.x, at.z, at.yaw);
  placeOf(p.body, root, KHEZ.spit, _w);
  const sinks = 1 - ramp(FLIGHT.sets, FLIGHT.gone, s);
  spots.forEach((spot, i) => {
    const from = -(FLIGHT.from - i * FLIGHT.apart) * wind;
    const f = clamp((s - from) / -from, 0, 1);
    fromWorld(m, spot.x, spot.z, 0, _v);
    const floorY = _v.y;
    _v.lerpVectors(_w, _v, f);
    if (f < 1) _v.y += sin(f * PI) * (1.5 + 0.12 * i);
    // Down, it spreads, and stands up again a little as it sets.
    const spread = f < 1 ? 0 : 1 - 0.22 * exp(-s * 6) * cos(s * 22);
    const size = s < from ? 0 : f < 1 ? 1.1 + 0.3 * f : 1;
    if (f >= 1) _v.y = floorY + 0.012;
    _q.setFromAxisAngle(UP, i * 1.9 + (f < 1 ? t * 5 : 0));
    o.setMatrixAt(i, _m.compose(_v, _q, _s.set(max(1e-4, (size + 2.1 * spread) * sinks), max(1e-4, (size - 0.34 * spread) * sinks), max(1e-4, (size + 2.1 * spread) * sinks))));
  });
  m.model.spat.color.setScalar(s < 0 ? 1 : lerp(1, 0.42, ramp(0.1, 0.9, s)));
  o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ his end ------------------------------------------------------------ */

/** Seconds after he is struck down: his legs go; he is on the floor; his tail has come round him; the amber is up round him, and has closed, and set; and he goes. */
export const DONE = { buckles: 0.24, down: 0.86, round: 1.6, pours: [1.1, 2], closes: [1.3, 2.3], set: 2.6, gone: 3.5 };
/** He throws up his tail, and his legs give, and he settles as he does of a night, with his tail round him; and it comes up and closes over him. */
export function setsInAmber(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const k = soon(dt, 20);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const cry = ramp(0, 0.14, u) * (1 - ramp(0.3, 0.7, u));
  const down = ramp(DONE.buckles, DONE.down, u);
  const lands = u > DONE.down ? exp(-(u - DONE.down) * 8) * sin((u - DONE.down) * 24) : 0;
  const round = ramp(0.5, DONE.round, u);
  const still = 1 - ramp(1, 2, u);
  const b = p.body;
  b.position.x += (0 - b.position.x) * k;
  b.position.z += ((-2 * cry + 1 * down) * U - b.position.z) * k;
  // First the one side of him goes, and then the other.
  ease(b, -0.24 * cry + 0.05 * sin(down * PI), 0, side * (0.2 * sin(ramp(DONE.buckles, DONE.down, u) * PI)), k);
  ease(p.back, 0.1 * cry, 0, 0, k);
  ease(p.hind, 0.1 * cry, side * 0.12 * round, 0, k);
  p.tail.forEach((g, i) => {
    const x = lerp(lerp(TAIL.hunt[i], TAIL.cock[i], cry), TAIL.curl[i], round) + sin(u * 21 - i) * 0.05 * still * (1 - round);
    ease(g, x, side * ASIDE.curl[i] * round, 0, soon(dt, 22 - i * 2));
  });
  p.bulb.scale.setScalar(1);
  p.arms.forEach(({ upper, fore, hand, thumb, side: mine }, i) => {
    ease(upper, lerp(-0.5 * cry, 0.1, down), mine * (1.16 + 0.3 * cry), 0, k);
    ease(fore, 0, -mine * lerp(0.7, 1.72, down), 0, k);
    ease(hand, 0, -mine * lerp(0.3, 0.9, down), 0, k);
    thumb.rotation.y += (-mine * (0.1 + 0.6 * cry + 0.24 * still * abs(sin(u * 13 + i * 2)) * (1 - down * 0.7)) - thumb.rotation.y) * k;
  });
  p.fangs.forEach((f, i) => ease(f, -0.3 * cry, (i ? -1 : 1) * 0.3 * cry, 0, k));
  // On the floor by whatever of him is lowest.
  b.position.y = -10 * U;
  b.updateMatrix();
  const lies = under(root, ends(m.model), 0.01) - 10 * U;
  const high = (KHEZ.body[1] + 3 * cry) * U;
  b.position.y = max(lies, lerp(high, lies, down) + lands * 0.05);
  b.updateMatrix();
  _inv.copy(b.matrix).invert();
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    const row = i >> 1;
    // They slide out from under him, and then he draws them in, each in its own time.
    const slides = ramp(0.2 + 0.05 * ((i * 5) % 8), 0.7, u);
    const draws = ramp(0.8 + 0.05 * ((i * 3) % 8), 1.5, u);
    const far = lerp(1 + 0.24 * slides, 0.7, draws);
    const kick = still * sin(u * (15 + i) + i * 2.3) * 0.04;
    const [x, z] = [L.rest.x * far + kick, L.rest.z * lerp(far, 0.8, draws) + (row === 3 ? 0.1 : 0) * draws];
    const lift = max(0, sin(ramp(0.8 + 0.05 * ((i * 3) % 8), 1.5, u) * PI)) * 0.08 + abs(kick);
    L.held = 0;
    _v.set(x, L.rest.y, z).applyMatrix4(_inv).sub(p.hips[i].position);
    p.hips[i].rotation.y = lerp(p.hips[i].rotation.y, atan2(_v.x, _v.z), k);
    poseFoot(m.model, i, x - L.rest.x, lift, z - L.rest.z);
  });
  // It runs out of him, bright; and comes up; and sets, and darkens. The last of it to go out is the end of his tail.
  const pours = ramp(...DONE.pours, u);
  const closes = ramp(...DONE.closes, u);
  p.pool.visible = u > DONE.pours[0];
  p.pool.scale.set(lerp(0.3, 1, pours) * (1 + 0.01 * sin(u * 9) * (1 - closes)), max(0.03, closes), lerp(0.3, 1, pours));
  const hot = 1 - ramp(DONE.closes[1], DONE.gone, u);
  m.model.poured.color.setScalar(0.8 + 0.5 * hot);
  p.gobs.visible = p.bead.visible = p.marks.visible = false;
  glows(m.model, lerp(1.5, 0.12, ramp(0.9, DONE.set, u)), (m.khez?.split || 0) * (1 - ramp(0.6, 1.4, u)));
  return { pours, closes };
}
/** What of him can touch the floor: [joint, x, y, z, radius] in metres. */
const ends = (model) => (model.ends ||= [
  ...[-1, 1].flatMap((s) => [[model.body, s * 5 * U, -0.6 * U, 8 * U, 4.4 * U], [model.body, s * 6 * U, -0.6 * U, -1 * U, 4.4 * U]]),
  [model.parts.back, 0, -0.4 * U, -8 * U, 4.4 * U], [model.parts.hind, 0, -0.4 * U, -5 * U, 4.4 * U],
  ...model.parts.tail.slice(0, 5).map((g, i) => [g, 0, 0, -KHEZ.links[i] * 0.7 * U, (5.4 - i * 0.3) * U]), [model.parts.sting, 0, 0, -7 * U, 5 * U],
]);

/* ------------------------------------------------------------ what the game calls (src/entities/greatBossAI.js) ------------------------------------------------------------ */

export function pose(p, { dt, t, ctx, atk, s, windS, enraged }, m) {
  return { level: true, spin: poseKhezzik(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, act: atk, s: atk ? s : null, wind: windS, rage: !!enraged }) };
}

export function dead(m, dt, c, { safe, sfx, fl }, scale, pal) {
  const o = m.obj;
  const g = m.game;
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  m.model.mat.emissive.setRGB(0, 0, 0);
  const { pours, closes } = setsInAmber(m, dt, c.u, c.side || 1);
  const once = (name, when, act) => {
    if (c.u < when || fl[name]) return;
    fl[name] = true;
    safe(act);
  };
  once('bossKnees', DONE.down, () => { for (let i = 0; i < 6; i++) g.fx.dust(m.x + sin(i) * 2.6, m.y, m.z + cos(i) * 2.6, 4, 2, pal.dust); g.shake(0.5); sfx(g, 52, 0.5, 'square', 0.18, -20); });
  once('bossFell', DONE.set, () => { g.vfx.ring(m.x, m.y + 0.2, m.z, { r0: 2, r1: 5.4, life: 0.6, color: pal.tele, thick: 0.2 }); sfx(g, 620, 0.9, 'triangle', 0.12, -260); g.punch?.(0.2); });
  if (pours > 0 && closes < 1) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'pours', 40)) {
        const a = R() * TAU;
        const r = (0.9 + R() * 0.5) * scale * lerp(0.4, 1.1, pours);
        g.fx.emit(m.x + cos(a) * r, m.y + 0.1 + R() * 0.4, m.z + sin(a) * r, 0, 0.8 + R() * 1.4, 0, pal.glow[floor(R() * 3)], 0.1, 0.6, -1);
      }
    });
  }
}
