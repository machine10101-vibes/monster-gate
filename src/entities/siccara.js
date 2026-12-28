import * as THREE from 'three';
import { SICC, siccaraForm } from './siccaraForm.js';
import { hangForm } from './formRig.js';
import { giveFeet } from './footfall.js';
import { crabLegs, plant, stoodAt } from './crabLegs.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, monsterEvents, ownPhase } from './monsterDice.js';

/**
 * Siccara, the Pale Reaper: how her pieces (src/entities/siccaraForm.js) hang together, and how she goes. She rocks as she walks, as a
 * flower does in a wind, and there is no wind; and her head does not move at all. Her blows are the shared area boss's
 * (src/entities/areaBossAI.js), told here as poses in time:
 *
 *   scythefall    up on her hind legs with all of her open; and both of them down, a long way in front of her
 *   crossreap     her arms as wide as they go; and flat across each other, the one over the other
 *   blinkcut      shut, as tight as a bud; and there are only petals; and she is standing at the far end of them with her arms out behind her
 *   windblades    every petal swept back; and all of them forward at once
 *   reapingdance  her petals out round her like a skirt, and both blades, and once round
 *
 * With nobody to ask she rocks; or she draws an arm through her jaws to clean it; or a moth comes to the flower; or she shuts altogether, and
 * there are more orchids round her than there were. When she is dead her petals come off her one by one, and lie round her the way they grew.
 */
const U = 0.05;
const TAU = Math.PI * 2;
const { sin, cos, max, min, PI, abs, floor } = Math;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _n = new THREE.Matrix4();
const NEVER = { test: () => false };
const AT_IT = /wind$|scythefall|crossreap|blinkcut|windblades|reapingdance|recover/;

/* ------------------------------------------------------------ putting her together ------------------------------------------------------------ */

/** How many petals come off her at once, and how many orchids there are when she has been shut for a while: one more than were planted. */
const SHED = 26;
const PLANTED = 6;
const many = (root, geo, mat, n) => {
  const o = new THREE.InstancedMesh(geo, mat, n);
  o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 3);
  // (They are no part of how big she is.)
  o.boundingBox = new THREE.Box3(new THREE.Vector3(-0.2, 0.02, -0.2), new THREE.Vector3(0.2, 0.2, 0.2));
  o.userData.sharedGeo = true;
  o.visible = false;
  root.add(o);
  return o;
};
/** How high the end of a leg is off the floor: what stands under it is upright whatever the leg does. */
const ANKLE = 3.4;

export function buildSiccara() {
  const form = siccaraForm();
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const body = joint(root, SICC.body, 'body');
  const chest = joint(body, SICC.chest, 'chest');
  const lip = joint(chest, SICC.lip, 'lip');
  const head = joint(chest, SICC.head, 'head');
  for (const g of [body, chest]) g.rotation.order = 'YXZ';
  const at = ([x, y, z], side) => [x * side, y, z];
  const spots = [1, -1].map((side) => joint(head, at(SICC.eye, side), 'spot'));
  const jaws = [1, -1].map((side) => joint(head, at(SICC.jaw, side), side > 0 ? 'jawL' : 'jawR'));
  const feelers = [1, -1].map((side) => {
    const base = joint(head, at(SICC.feeler, side), side > 0 ? 'feelerL' : 'feelerR');
    return { base, tip: joint(base, [0, 0.4, 13], side > 0 ? 'tipL' : 'tipR'), side };
  });
  const tail = [];
  let from = body;
  let p = SICC.tail;
  SICC.links.forEach((long, i) => {
    tail.push(from = joint(from, p, `tail${i}`));
    p = [0, 0, -long];
  });
  const petals = PETALS.map(([kind, side]) => {
    const P = SICC.petals[kind];
    return { g: joint(body, at(P.at, side), kind === 'back' ? 'back' : `${kind}${side > 0 ? 'L' : 'R'}`), kind, side, lag: { x: 0, v: 0 }, ways: WAYS[kind][side > 0 ? 0 : 1] };
  });
  const arms = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const upper = joint(chest, at(SICC.arm, side), `upper${s}`);
    const fore = joint(upper, [0, 0, SICC.upper], `fore${s}`);
    const blade = joint(fore, [0, 0, SICC.fore], `blade${s}`);
    upper.rotation.order = 'YXZ';
    return { upper, fore, blade, side };
  });
  const legs = crabLegs(joint, body, { body: SICC.body, legs: SICC.legs.map((l) => ({ ...l, on: 'body', lower: l.lower - ANKLE })) });
  for (const l of legs) l.toe.position.y = -(ANKLE + 0.26) * U;
  // What is not always there: the petals she leaves, the moth that has come to the flower, and the orchids.
  const shed = many(root, form.geos.shed.solid, mat, SHED);
  const orchids = ['solid', 'glow'].map((k) => many(root, form.geos.orchid[k], k === 'glow' ? fire : mat, PLANTED + 1));
  const moth = joint(root, [0, 8, 0]);
  const wings = [1, -1].map((side) => {
    const g = joint(moth, [0, 0, 0], 'moth');
    g.scale.x = side;
    return g;
  });
  moth.visible = false;
  const model = {
    root, body, head, mat, fire, tris: form.tris,
    parts: {
      body, chest, lip, head, spots, jaws, feelers, tail, petals, arms, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), toes: legs.map((l) => l.toe), shed, orchids, moth, wings,
      strikers: arms.map((a) => ({ node: a.blade, kind: 'blade' })),
      bust: head,
    },
  };
  giveFeet(model, {
    legs: legs.map((l) => ({ hip: l.hip, knee: l.knee, foot: l.foot, bend: 1, wide: 1.5, sole: ANKLE * U, toe: 0.1, heel: 0.04 })),
    lift: 0.24, soft: 0.02, stride: 0.72, stay: [0.68, 0.56], heels: false, roll: 0, round: 0.62, busy: AT_IT, air: NEVER,
  });
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, ANKLE * U, legs[i].rest[1] * U);
    plant(model, i);
  });
  arms.forEach((a) => setArm(a, HUNT));
  petals.forEach((f) => f.g.quaternion.copy(f.ways.shut).slerp(f.ways.open, 0.4));
  tail.forEach((g, i) => { g.rotation.x = TAIL[i]; });
  feelers.forEach(({ base, tip, side }) => { base.rotation.set(-1.0, side * 0.4, 0); tip.rotation.x = 0.5; });
  spots.forEach((g, i) => looksTo(g, i ? -1 : 1, 0, 0));
  return model;
}
/** The dark spot in an eye, on the side of it that is towards what she looks at: `yaw` to her left and `high` up, in radians. */
function looksTo(g, side, yaw, high) {
  const [x, y, z] = SICC.eye;
  _v.set(sin(yaw) * cos(high), sin(high), cos(yaw) * cos(high));
  g.position.set((x * side + _v.x * SICC.spot) * U, (y + _v.y * SICC.spot * 1.2) * U, (z + _v.z * SICC.spot) * U);
  g.quaternion.setFromUnitVectors(_z.set(0, 0, 1), _v);
}

/* ------------------------------------------------------------ how she carries herself ------------------------------------------------------------ */

const PETALS = [['back', 1], ['wingL', 1], ['wingR', -1], ['sideL', 1], ['sideR', -1], ['underL', 1], ['underR', -1]].map(([k, s]) => [k.replace(/[LR]$/, ''), s]);
/** The turn that lays a petal along `d` with its inside towards `n`. */
function laid(d, n) {
  _z.set(...d).normalize().negate();
  _y.set(...n);
  _x.crossVectors(_y, _z).normalize();
  _y.crossVectors(_z, _x);
  return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
/**
 * How each petal lies, [which way it runs, which way its inside looks], hers to the left: shut, so that all of them together are a bud with
 * a stalk standing in it, and tight, when she means it; open, flat round her as she faces you; swept back; thrown forward; and out round her as she turns.
 */
const LIES = {
  back: { tight: [[0, 1, 0.02], [0, -0.02, 1]], shut: [[0, 0.9, -0.42], [0, 0.42, 0.9]], open: [[0, 1, -0.16], [0, 0.16, 1]], swept: [[0, 0.46, -0.9], [0, 0.9, 0.46]], blown: [[0, 0.94, 0.4], [0, -0.4, 0.94]], skirt: [[0, 0.24, -1], [0, 1, 0.24]] },
  wing: { tight: [[0.02, 0.98, 0.2], [-0.98, 0.02, 0.1]], shut: [[0.2, 0.8, -0.62], [-0.86, 0.3, 0.36]], open: [[0.84, 0.56, -0.1], [-0.02, 0.2, 1]], swept: [[0.42, 0.24, -0.9], [0.1, 0.96, 0.3]], blown: [[0.8, 0.5, 0.46], [-0.5, 0, 0.88]], skirt: [[0.96, 0.2, -0.32], [-0.1, 1, 0.1]] },
  side: { tight: [[0.5, 0.82, 0.3], [-0.62, 0.5, -0.4]], shut: [[0.24, -0.02, -1], [-0.9, 0.3, -0.2]], open: [[0.92, -0.38, -0.1], [0, 0.1, 1]], swept: [[0.3, -0.12, -0.96], [0.2, 0.96, 0]], blown: [[0.84, -0.3, 0.5], [-0.5, 0.1, 0.86]], skirt: [[0.8, 0.1, 0.62], [-0.06, 1, -0.06]] },
  under: { tight: [[0.2, 0.97, -0.12], [-0.62, 0.24, 0.74]], shut: [[0.12, 0.72, -0.7], [-0.3, 0.6, 0.72]], open: [[0.46, 0.88, -0.34], [0, 0.34, 0.94]], swept: [[0.18, 0.3, -0.96], [0, 0.96, 0.3]], blown: [[0.5, 0.86, 0.2], [-0.1, -0.2, 0.98]], skirt: [[0.52, 0.3, -0.84], [0, 1, 0.3]] },
};
const WAYS = Object.fromEntries(Object.entries(LIES).map(([kind, ways]) => [kind, [1, -1].map((s) => Object.fromEntries(Object.entries(ways).map(([name, [d, n]]) => [name, laid([d[0] * s, d[1], d[2]], [n[0] * s, n[1], n[2]])])))]));
/** What goes back from her waist, joint by joint, lifted. */
const TAIL = [0.06, 0.12, 0.2, 0.26];
/* Her arms: o the shoulder turned out, u the whole of it pitched down, r rolled so that the edge is turned in; f the elbow (below 0 it is bent up), b the blade (0 is straight on, and past 2.7 it is shut). */
const PRAY = { o: 0.1, u: 0.86, r: 0, f: -2, b: 2.74 };
const HUNT = { o: 0.3, u: 0.62, r: 0, f: -1.72, b: 2.3 };
function setArm({ upper, fore, blade, side }, a) {
  upper.rotation.set(a.u, side * a.o, -side * a.r);
  fore.rotation.x = a.f;
  blade.rotation.x = a.b;
}

/* What she does with herself, in units and radians: low, fwd, pitch (nose down), bow (her breast after it), twist (to her left), roll; tail; open, swept, blown, skirt and shut (her petals); lip; jaw;
   hot (her eyes); wide (her feet further out); and her arms, not over how she carries them but as they are: S the one, N the other, by how much of it: `arms`. */
const both = (a) => Object.fromEntries(Object.entries(a).flatMap(([k, v]) => [[`S${k}`, v], [`N${k}`, v]]));
const ACTS = {
  scythefall: [
    [-0.55, {}],
    [-0.3, { low: -4, fwd: -4, pitch: -0.26, bow: -0.16, open: 1, lip: 1, tail: 0.1, jaw: 0.6, hot: 0.4, arms: 1, ...both({ o: 0.75, u: -0.75, r: 0.1, f: -0.9, b: 1.5 }) }, 'out'],
    [-0.08, { low: -6, fwd: -7, pitch: -0.34, bow: -0.24, open: 1.05, lip: 1.2, tail: 0.14, jaw: 1, hot: 1, arms: 1, ...both({ o: 0.4, u: -1.35, r: 0.1, f: -0.75, b: 1.2 }) }],
    [-0.024, { low: 6, fwd: 10, pitch: 0.16, bow: 0.62, open: 0.5, swept: 0.6, lip: 0.6, tail: 0.1, jaw: 1, hot: 1, wide: 0.6, arms: 1, ...both({ o: 0.2, u: 0.44, r: 0, f: -1.77, b: 1.87 }) }, 'in'],
    [0.07, { low: 7, fwd: 11, pitch: 0.18, bow: 0.68, open: 0.5, swept: 0.7, lip: 0.6, tail: 0.1, jaw: 0.8, hot: 1, wide: 0.6, arms: 1, ...both({ o: 0.18, u: 0.63, r: 0, f: -2.1, b: 1.93 }) }, 'out'],
    [0.42, { low: 6, fwd: 8, pitch: 0.14, bow: 0.56, open: 0.6, swept: 0.3, lip: 0.5, tail: 0.1, jaw: 0.6, hot: 0.4, wide: 0.6, arms: 1, ...both({ o: 0.25, u: 0.92, r: 0, f: -2.2, b: 1.9 }) }],
    [0.72, { low: 1, fwd: -2, bow: -0.1, open: 0.5, arms: 1, ...both({ ...HUNT, o: 0.44 }) }, 'out'],
    [1.15, {}],
  ],
  crossreap: [
    [-0.55, {}],
    [-0.3, { low: 3, fwd: -3, pitch: -0.06, bow: -0.06, open: 0.9, swept: 0.3, lip: 0.6, jaw: 0.5, hot: 0.4, wide: 0.5, arms: 1, ...both({ o: 1.4, u: -0.1, r: 1.5, f: -0.5, b: 0.9 }) }, 'out'],
    [-0.09, { low: 5, fwd: -6, pitch: -0.08, bow: -0.1, open: 1, swept: 0.4, lip: 1, jaw: 1, hot: 0.8, wide: 0.6, arms: 1, ...both({ o: 1.7, u: 0, r: 1.5, f: -0.5, b: 0.5 }) }],
    [0, { low: 6, fwd: 7, pitch: 0.06, bow: 0.3, open: 0.5, swept: 0.5, lip: 0.6, jaw: 1, hot: 0.8, wide: 0.6, arms: 1, ...both({ o: 0.3, u: 0.3, r: 1.5, f: 0, b: 0.6 }) }, 'in'],
    [0.09, { low: 6, fwd: 8, pitch: 0.06, bow: 0.34, open: 0.5, swept: 0.6, lip: 0.6, jaw: 0.6, hot: 0.8, wide: 0.6, arms: 1, ...both({ o: -0.1, u: 0.3, r: 1.5, f: 0.3, b: 1.2 }) }, 'out'],
    [0.42, { low: 5, fwd: 6, pitch: 0.04, bow: 0.26, open: 0.6, swept: 0.2, lip: 0.4, jaw: 0.4, hot: 0.4, wide: 0.5, arms: 1, ...both({ o: 0, u: 0.34, r: 1.4, f: 0.3, b: 1.4 }) }],
    [0.72, { low: 1, open: 0.4, arms: 1, ...both({ ...HUNT, o: 0.4 }) }, 'out'],
    [1.15, {}],
  ],
  blinkcut: [
    [-0.55, {}],
    [-0.32, { low: 4, fwd: -3, pitch: 0.02, bow: 0.16, shut: 1, lip: -1, tail: -0.1, hot: -0.4, arms: 1, ...both(PRAY) }, 'out'],
    [-0.09, { low: 8, fwd: -4, pitch: 0.06, bow: 0.3, shut: 1, lip: -1, tail: -0.2, hot: 0.6, arms: 1, ...both(PRAY) }],
    [-0.005, { low: 8, fwd: -4, pitch: 0.06, bow: 0.3, shut: 1, lip: -1, tail: -0.2, hot: 0.6, arms: 1, ...both(PRAY) }],
    [0, { low: 8, fwd: 6, pitch: 0.1, bow: 0.42, open: 0.4, swept: 1, lip: 0.6, jaw: 0.6, hot: 1, wide: 0.8, arms: 1, So: 1.7, Su: 0.2, Sr: 0.4, Sf: -0.2, Sb: 0.3, No: 2, Nu: 0.1, Nr: 0.4, Nf: -0.2, Nb: 0.2 }, 'in'],
    [0.1, { low: 9, fwd: 8, pitch: 0.12, bow: 0.46, open: 0.5, swept: 1, lip: 0.6, jaw: 0.6, hot: 1, wide: 0.8, arms: 1, So: 2, Su: 0.2, Sr: 0.4, Sf: -0.2, Sb: 0.3, No: 2.3, Nu: 0.1, Nr: 0.4, Nf: -0.2, Nb: 0.2 }, 'out'],
    [0.46, { low: 6, fwd: 4, pitch: 0.06, bow: 0.3, open: 0.8, swept: 0.3, lip: 0.6, jaw: 0.3, hot: 0.4, wide: 0.6, arms: 1, So: 1.8, Su: 0.2, Sr: 0.3, Sf: -0.6, Sb: 0.9, No: 2, Nu: 0.1, Nr: 0.3, Nf: -0.6, Nb: 0.9 }],
    [0.8, { low: 1, open: 0.5, arms: 1, ...both({ ...HUNT, o: 0.5 }) }, 'out'],
    [1.2, {}],
  ],
  windblades: [
    [-0.55, {}],
    [-0.32, { low: 2, fwd: -4, pitch: -0.08, bow: -0.18, swept: 0.9, open: 0.4, lip: 0.5, jaw: 0.3, hot: 0.4, wide: 0.4, arms: 1, ...both({ o: 0.7, u: 0.7, r: 0, f: -1.9, b: 2.5 }) }, 'out'],
    [-0.09, { low: 3, fwd: -8, pitch: -0.12, bow: -0.3, swept: 1.06, open: 0.4, lip: 1, jaw: 0.7, hot: 1, wide: 0.6, arms: 1, ...both({ o: 1, u: 0.6, r: 0, f: -1.9, b: 2.4 }) }],
    [0, { low: 3, fwd: 9, pitch: 0.12, bow: 0.3, blown: 1, open: 1, lip: 1, jaw: 1, hot: 1, wide: 0.6, arms: 1, ...both({ o: 0.5, u: 0.58, r: 1.3, f: -1.4, b: 1.06 }) }, 'in'],
    [0.12, { low: 3, fwd: 10, pitch: 0.12, bow: 0.32, blown: 1.1, open: 1, lip: 1, jaw: 0.6, hot: 1, wide: 0.6, arms: 1, ...both({ o: 0.87, u: 0.54, r: 1.1, f: -1.18, b: 1.15 }) }, 'out'],
    [0.5, { low: 2, fwd: 3, bow: 0.1, blown: 0.3, open: 1, lip: 0.6, jaw: 0.3, hot: 0.4, wide: 0.3, arms: 1, ...both({ o: 0.7, u: 0.8, r: 0, f: -1.5, b: 2 }) }],
    [1.1, {}],
  ],
  reapingdance: [
    [-0.55, {}],
    [-0.3, { low: 3, pitch: -0.04, bow: 0, twist: -0.5, skirt: 0.5, open: 0.6, lip: 0.6, jaw: 0.4, hot: 0.4, wide: -0.3, arms: 1, So: 1.2, Su: 0.3, Sr: -1.4, Sf: -0.6, Sb: 1, No: 1, Nu: 0.3, Nr: 1.4, Nf: -0.4, Nb: 1 }, 'out'],
    [-0.19, { low: 4, pitch: -0.02, bow: 0.06, twist: -0.7, skirt: 0.8, open: 0.6, lip: 0.8, jaw: 0.6, hot: 0.8, wide: -0.4, arms: 1, So: 1.4, Su: 0.3, Sr: -1.5, Sf: -0.3, Sb: 0.6, No: 1.2, Nu: 0.3, Nr: 1.5, Nf: -0.2, Nb: 0.6 }],
    [0, { low: 4, pitch: 0, bow: 0.1, twist: 0.2, skirt: 1, lip: 1, jaw: 1, hot: 1, wide: -0.4, arms: 1, So: 1.57, Su: 0.36, Sr: -1.5, Sf: 0, Sb: 0.1, No: 1.57, Nu: 0.36, Nr: 1.5, Nf: 0, Nb: 0.1 }, 'in'],
    [0.5, { low: 4, pitch: 0, bow: 0.1, twist: 0.2, skirt: 1, lip: 1, jaw: 0.8, hot: 0.8, wide: -0.4, arms: 1, So: 1.57, Su: 0.36, Sr: -1.5, Sf: 0, Sb: 0.1, No: 1.57, Nu: 0.36, Nr: 1.5, Nf: 0, Nb: 0.1 }],
    [0.84, { low: 3, twist: 0.3, skirt: 0.4, open: 0.8, lip: 0.4, hot: 0.3, arms: 1, ...both({ ...HUNT, o: 0.6 }) }, 'out'],
    [1.4, {}],
  ],
};

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

const EVERY = 13;
const SWAYS = { sway: 1 };
/** The arm she draws through her jaws, from near its elbow to its wrist. */
const WIPED = { o: 0.15, u: 1.28, r: -0.92, f: -2.6, b: 2.5 };
const WASHES = { bow: 0.08, jaw: 0.3, arms: 1, ...both(PRAY), So: -0.24, Su: 0.62, Sr: -0.59, Sf: -2.54, Sb: 2.5 };
const MOTH = { open: 0.5, lip: 0.8, sway: 0.4 };
const BUD = { low: 3.4, shut: 1, lip: -1, bow: 0.1, hot: -0.5, tail: -0.1, arms: 1, ...both({ ...PRAY, o: 0.04 }) };
const HABITS = [SWAYS, WASHES, MOTH, BUD];
/** Where the moth is taken, in units, by how far through it she is; and how long that is. */
const SNATCH = { at: 0.5, for: 0.012, spot: [2, 52, 47] };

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
/** A place on the floor of the world, for something that hangs on her root: into `out`. `high` metres of the world over it. */
function fromWorld(m, x, z, high, out) {
  const o = m.obj;
  const { root } = m.model;
  const k = o.scale.x || 1;
  const yaw = o.rotation.y + root.rotation.y;
  const [dx, dz] = [(x - o.position.x) / k, (z - o.position.z) / k];
  return out.set(dx * cos(yaw) - dz * sin(yaw) - root.position.x, (floorAt(m, x, z) - o.position.y + high) / k - root.position.y, dx * sin(yaw) + dz * cos(yaw) - root.position.z);
}

/* ------------------------------------------------------------ every frame ------------------------------------------------------------ */

/** Once round: how far, `s` seconds from the landing. She is at it before it lands: `from` as the keys are written, for a windup of 0.55. */
const WHEEL = { from: -0.19, to: 0.5 };
const turned = (s, wind) => TAU * ramp((WHEEL.from * wind) / 0.55, WHEEL.to, s);
/** How many times round each foot steps. */
const STEPS = 6;
/** How long before it lands she is no longer where she was, as the keys are written. */
const AWAY = 0.09;

/**
 * Her pose this frame, and how far round she has turned in it. `act` the blow she is about, `s` seconds from its landing, `wind` how long she winds
 * up; `leap` where the blink has put her, from where the monster is: { x, z } metres of the model.
 */
export function poseSiccara(m, dt, { t, hk = 0, look = 0, act = null, s = null, wind = 0.55, rage = false, leap = null }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.sicc ||= { calm: 1, does: 0, lit: 0.8, sway: { x: 0, v: 0 }, lag: { x: 0, v: 0 }, P: {}, rage: 0 });
  const C = carriage(m, dt, { t, look, breaths: 0.8, every: 4.4, spring: 0.6 });
  const { pace, run, a } = C;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const keys = act && s != null ? ACTS[act] : null;
  const P = keys ? poseAt(keys, s, wind, B.P) : B.P;
  if (!keys) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered herself for it: she comes into it by degrees.
  if (keys && (B.s == null || s < B.s - 0.3)) Object.assign(B, { whole: s < -0.3 * wind, seen: 0, side: monsterDice(m, 'side')() < 0.5 ? 1 : -1, was: null });
  B.s = keys ? s : null;
  let whole = 1;
  if (keys && !B.whole) {
    B.seen += dt;
    whole = ramp(0, 0.4, B.seen);
    P.arms = (P.arms || 0) * whole;
    for (const k in P) if (!/^[SN]/.test(k) && k !== 'arms') P[k] *= whole;
  }
  const side = keys ? B.side : 1;

  /* What she does while she waits. */
  const G = glance(m, t + 5, EVERY);
  let habit = 0;
  if (calm) {
    const way = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null;
    if (way !== B.habit && B.does < 0.02) B.habit = way;
    const till = way === BUD ? 0.82 : 0.72;
    habit = way && way === B.habit ? ramp(0.02, 0.12, G.into) * (1 - ramp(till, till + 0.1, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, calm ? 6 : 14);
  const own = B.does > 0.004 && B.habit && !keys ? B.habit : null;
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, calm ? 1.6 : 6);
  B.rage += ((rage ? 1 : 0) - B.rage) * soon(dt, 2.4);
  if (own) for (const k in own) P[k] = /^[SN]/.test(k) ? own[k] : own[k] * B.does;
  const v = (k) => P[k] || 0;
  const [sways, washes, waits, buds] = HABITS.map((h) => (own === h ? B.does : 0));
  const fast = soon(dt, keys ? 46 : 11);
  // As a flower goes in a wind, whether or not there is any. Nothing sways once she is at it.
  const free = keys ? 0.15 : 1 - buds;
  const rock = (sin(t * 1.15 + ownPhase(m)) + 0.4 * sin(t * 2.7)) * free * (0.5 + 0.9 * v('sway')) * (1 - 0.5 * pace);
  const fro = (sin(t * 0.83 + 1) + 0.3 * sin(t * 3.1)) * free * (0.4 + 0.5 * v('sway')) + sin(2 * a) * 1.1 * pace * (1 - 0.6 * run);

  /* Where she is. Between the one place and the other she is nowhere. */
  const blinks = keys && act === 'blinkcut';
  const [lx, lz] = leap && blinks ? [leap.x, leap.z] : [0, 0];
  p.body.position.x += lx - (B.lx || 0);
  p.body.position.z += lz - (B.lz || 0);
  Object.assign(B, { lx, lz });
  const away = blinks && whole > 0.5 && s < 0 && s > (-AWAY * wind) / 0.55;
  p.body.visible = !away;

  /* Her body, and the stalk of her. */
  const spin = keys && act === 'reapingdance' ? turned(s, wind) * side : 0;
  root.rotation.y = spin;
  const b = p.body;
  const pitch = v('pitch') + C.pitch * 0.4 + 0.07 * run * pace - 0.09 * hk;
  const bow = v('bow') + 0.27 * run * pace + C.breath * 0.012 - 0.24 * hk;
  const twist = v('twist') * side;
  const quick = soon(dt, keys ? 44 : 12);
  b.position.x += (lx + (rock * 0.9 + hk * 0.6) * U - b.position.x) * quick;
  b.position.y += ((SICC.body[1] - v('low') - 1.4 * run - 1.4 * hk) * U + C.rise * 0.5 + C.breath * 0.006 - b.position.y) * quick;
  b.position.z += (lz + (v('fwd') + fro * 0.8 - 2.2 * hk) * U - b.position.z) * quick;
  ease(b, pitch + fro * 0.012, twist * 0.4 + C.yaw0 * 0.8, rock * -0.03 + C.roll * 0.7 + v('roll') * side, soon(dt, keys ? 42 : 16));
  const turnBy = spring(B.sway, clamp((m.yawRate || 0) * 0.12, -0.36, 0.36), 40, 8, dt);
  const jolt = spring(B.lag, -C.rise * 2 + pitch * 0.4 + bow * 0.2, 80, 8, dt);
  ease(p.chest, bow + fro * 0.024, twist * 0.6 + turnBy * 0.5 + look * 0.24 * (1 - B.calm), rock * -0.05 - C.roll * 0.4, quick);

  /* Her head is where she looks, and level, whatever the rest of her does. */
  const nod = 0.1 + 0.24 * washes + 0.12 * v('jaw') * (keys ? 1 : 0) - C.high * 0.1 * B.calm;
  B.yaw = (B.yaw || 0) + ((calm ? C.yaw * 1.3 : clamp(look, -1.1, 1.1)) * (1 - 0.8 * buds) - (B.yaw || 0)) * soon(dt, calm ? 14 : 9);
  B.nod = (B.nod || 0) + (nod + bow * 0.24 - (B.nod || 0)) * fast;
  _q.identity();
  for (let g = p.chest; g !== root; g = g.parent) _q.premultiply(g.quaternion);
  p.head.quaternion.copy(_q.invert()).multiply(_r.setFromEuler(_e.set(B.nod, B.yaw + twist * 0.4, C.tilt * 1.6 * B.calm, 'YXZ')));
  // What she watches is not always what her head is turned to.
  const [gy, gh] = calm ? [clamp(G.yaw * 0.9 - B.yaw * 0.5, -0.9, 0.9), G.high * 0.5] : [clamp(look - B.yaw, -0.6, 0.6), -0.2];
  B.gy = (B.gy || 0) + (gy - (B.gy || 0)) * soon(dt, 9);
  B.gh = (B.gh || 0) + (gh - (B.gh || 0)) * soon(dt, 9);
  p.spots.forEach((g, i) => looksTo(g, i ? -1 : 1, B.gy, B.gh));
  const eats = waits * ramp(SNATCH.at + 0.05, SNATCH.at + 0.07, G.into) * (1 - ramp(0.68, 0.72, G.into));
  const chew = max(washes, eats);
  p.jaws.forEach((g, i) => ease(g, 0, 0, (i ? -1 : 1) * (0.5 * max(0, v('jaw')) + 0.3 * chew * (0.5 + 0.5 * sin(t * 15 + i * 1.4)) + 0.04), fast));
  p.feelers.forEach(({ base, tip, side: mine }, i) => {
    const f = C.ears[i];
    const wave = sin(t * 1.7 + i * 2.2) * 0.12 + f * 0.24;
    ease(base, -1.02 + wave + 0.5 * v('swept') + 0.3 * run + jolt * 0.6 - 0.2 * max(0, v('open')) + 0.6 * hk, mine * (0.42 + 0.14 * sin(t * 1.1 + i) + 0.3 * v('lip')), 0, soon(dt, 14));
    ease(tip, 0.5 + wave * 1.4 + jolt * 1.2 - 0.6 * v('swept'), mine * 0.2, 0, soon(dt, 9));
  });
  ease(p.lip, -0.24 * (1 + v('lip')) - 0.1 * B.rage + rock * 0.03 + jolt * 0.5, 0, rock * 0.05, soon(dt, 10));

  /* What goes back from her. */
  p.tail.forEach((g, i) => ease(g, TAIL[i] + v('tail') + sin(t * 0.9 - i * 0.7) * 0.03 * free + jolt * 0.4 - pitch * 0.3 * (i ? 0 : 1), turnBy * -0.5 + sin(a - i * 0.8) * 0.05 * pace, 0, soon(dt, keys ? 22 - i * 3 : 9 - i)));

  /* Her petals: how far she is open, and then whatever else is being done with them. */
  const opened = clamp((keys ? v('open') : lerp(0.34, 0.2, B.calm) + v('open')) + (keys ? 0 : 0.5 * B.rage * (1 - B.calm)) + 0.5 * hk - v('shut'), 0, 1.1);
  const streams = v('swept') + (keys ? 0 : 0.5 * run * pace);
  const tight = keys ? v('shut') : max(v('shut'), 0.5 * B.calm * (1 - v('open')) * (1 - pace));
  p.petals.forEach((f, i) => {
    const { g, ways } = f;
    _q.copy(ways.shut).slerp(ways.open, opened);
    if (tight > 0.001) _q.slerp(ways.tight, min(1, tight));
    if (v('skirt') > 0.001) _q.slerp(ways.skirt, min(1, v('skirt')));
    if (streams > 0.001) _q.slerp(ways.swept, min(1.1, streams));
    if (v('blown') > 0.001) _q.slerp(ways.blown, min(1.1, v('blown')));
    // Each of them gives a little, on its own, and streams behind her as she runs.
    const give = spring(f.lag, jolt * 1.2 + 0.16 * run * pace, 60 - i * 3, 7, dt) + sin(t * 1.4 + i * 1.7) * 0.03 * (1 - 0.6 * v('shut')) + (keys ? sin(t * 23 + i * 2.1) * 0.02 * max(v('swept'), v('blown')) : 0);
    _q.multiply(_r.setFromEuler(_e.set(-give, 0, sin(t * 1.1 + i * 2.3) * 0.04, 'XYZ')));
    // (They come after one another, the topmost first.)
    g.quaternion.slerp(_q, soon(dt, keys ? 40 - i * 2 : 8 - i * 0.5));
  });

  /* Her arms. */
  const snatch = waits * ramp(SNATCH.at, SNATCH.at + SNATCH.for, G.into) * (1 - ramp(SNATCH.at + 0.02, SNATCH.at + 0.045, G.into));
  p.arms.forEach((arm, i) => {
    const { upper, fore, blade, side: mine } = arm;
    const who = mine === side ? 'S' : 'N';
    const by = clamp(v('arms'), 0, 1);
    const d = (k) => lerp(lerp(HUNT[k], PRAY[k], B.calm), v(`${who}${k}`), by);
    const beat = sin(t * 1.3 + i * 1.7) * 0.02 * (1 - by);
    let [o, u, r, f, bl] = [d('o') + sin(a + i * PI) * 0.05 * pace, d('u') + beat + 0.3 * hk, d('r'), d('f') - 0.3 * hk, d('b') + 0.3 * hk];
    if (who === 'S') {
      const draw = washes * (0.5 + 0.5 * sin(t * 1.6));
      if (draw > 0) [o, u, r, f, bl] = [[o, WIPED.o], [u, WIPED.u], [r, WIPED.r], [f, WIPED.f], [bl, WIPED.b]].map(([x, y]) => lerp(x, y, draw));
      if (snatch > 0) [o, u, r, f, bl] = [[o, 0.06], [u, 0.05], [r, 0], [f, -0.3], [bl, 0.5]].map(([x, y]) => lerp(x, y, snatch));
      if (eats > 0) [o, u, f] = [lerp(o, -0.1, eats), lerp(u, 0.62, eats), lerp(f, -1.72, eats)];
    }
    // She folds and unfolds them as she waits for the moment.
    bl -= (1 - B.calm) * (1 - by) * 0.3 * ramp(0.7, 1, sin(t * 1.9 + i * 2.6));
    const k = snatch > 0 ? soon(dt, 60) : fast;
    ease(upper, u, mine * o, -mine * r, k);
    ease(fore, f, 0, 0, k);
    ease(blade, min(2.86, bl), 0, 0, k);
  });

  /* Her legs: the hips turned to face the feet, wherever those are. */
  const o = m.obj;
  const k = o ? o.scale.y || 1 : 1;
  const yaw = o ? o.rotation.y : 0;
  const going = abs(spin) > 1e-3 && abs(spin) < TAU - 1e-3;
  const wide = 1 + 0.16 * v('wide');
  const held = blinks && s > (-AWAY * wind) / 0.55 && (abs(lx) + abs(lz) > 0.02 || s < 0.02);
  W.legs.forEach((L, i) => {
    let [x, y, z] = [L.rest.x * wide, 0, L.rest.z * wide];
    let to = null;
    L.held = held ? 1 : 0;
    if (held) [x, z] = [x + lx, z + lz];
    if (going) {
      const step = TAU / STEPS;
      const phi = abs(spin) / step + (i === 0 || i === 3 ? 0.5 : 0);
      const f = phi - floor(phi);
      const lifts = f > 0.5 ? (f - 0.5) * 2 : 0;
      const off = (f < 0.5 ? 0.25 - f : -0.25 + 0.5 * (lifts * lifts * (3 - 2 * lifts))) * step * Math.sign(spin) * ramp(0, 0.4, abs(spin)) * (1 - ramp(TAU - 0.4, TAU, abs(spin)));
      [x, z] = [x * cos(off) + z * sin(off), z * cos(off) - x * sin(off)];
      y = sin(lifts * PI) * 4 * U + (W.drop || 0) / k;
      L.held = 1;
    } else if (L.set && o && !held) {
      to = stoodAt(m, L, yaw);
    }
    plant(m.model, i, x - L.rest.x, y, z - L.rest.z, to);
  });

  /* Her eyes. */
  const flick = B.rage * 0.1 * (monsterDice(m, 'flick', floor(t * 14))() - 0.5);
  const lit = max(0.3, 0.84 + 0.05 * sin(t * 1.3) + 0.16 * (1 - B.calm) + 0.2 * B.rage + 0.3 * v('hot') + flick + hk * 0.3);
  B.lit += (lit - B.lit) * soon(dt, 16);
  m.model.fire.color.setScalar(B.lit);

  /* What there is about her. */
  sheds(m, act, s, wind, whole, leap);
  comes(m, G, waits, snatch, eats, t);
  grows(m, G, buds, dt);
  return spin;
}

/** The petals she is, between the one place and the other: thick where she was, and then all down the way she has gone, and then they come down. */
const DRIFT = { from: 0.24, gone: 1.15 };
function sheds(m, act, s, wind, whole, leap) {
  const o = m.model.parts.shed;
  const B = m.sicc;
  const start = (-DRIFT.from * wind) / 0.55;
  o.visible = act === 'blinkcut' && s > start && s < DRIFT.gone && whole > 0.5 && !!m.obj;
  if (!o.visible) return;
  const at = m.windAt || m;
  const obj = m.obj;
  const k = obj.scale.x || 1;
  // Where she has come out: kept, for once she is there the monster is too.
  if (leap && s >= 0 && !B.was) B.was = [m.x + (leap.x * cos(m.yaw) + leap.z * sin(m.yaw)) * k, m.z + (leap.z * cos(m.yaw) - leap.x * sin(m.yaw)) * k];
  const [tx, tz] = B.was || [at.x, at.z];
  const R = monsterDice(m, 'petals');
  const goes = ramp((-AWAY * wind) / 0.55, 0.06, s);
  for (let i = 0; i < SHED; i++) {
    const [r1, r2, r3, r4] = [R(), R(), R(), R()];
    const along = i / (SHED - 1);
    const round = r1 * TAU + (s - start) * (2.4 + 2 * r2) * (1 - goes);
    const out = (0.5 + r3 * 0.9) * k * (1 - 0.4 * goes);
    const x = lerp(at.x, lerp(at.x, tx, along), goes) + sin(round) * out;
    const z = lerp(at.z, lerp(at.z, tz, along), goes) + cos(round) * out;
    // They turn over as they come down, and swing from side to side.
    const falls = max(0, s - 0.05);
    const up = max(0.05, (0.3 + r4 * 2.2) * k - falls * falls * (3 + 2.4 * r2) - falls * 1.2);
    const lies = up <= 0.051 ? 1 : 0;
    fromWorld(m, x + sin(falls * 5 + r1 * 9) * 0.3 * (1 - lies), z, up, _v);
    _q.setFromEuler(_e.set(lies ? 0 : r2 * TAU + s * 5, r1 * TAU, lies ? 0 : sin(s * 6 + r3 * 9) * 0.9));
    const size = ramp(start + 0.12 * r4 * wind, start + (0.12 * r4 + 0.16) * wind, s) * (1 - ramp(DRIFT.gone - 0.3, DRIFT.gone, s)) * (0.8 + 0.6 * r3);
    o.setMatrixAt(i, _m.compose(_v, _q, _s.setScalar(max(1e-4, size))));
  }
  o.instanceMatrix.needsUpdate = true;
}

/** The moth that comes to the flower; and where it is then. */
function comes(m, G, waits, snatch, eats, t) {
  const { root, parts: p } = m.model;
  const o = p.moth;
  o.visible = waits > 0.2 && G.into < 0.66;
  if (!o.visible) return;
  const near = ramp(0.08, SNATCH.at - 0.04, G.into);
  const [x, y, z] = SNATCH.spot;
  if (G.into < SNATCH.at + SNATCH.for) {
    const w = t * 1.9;
    o.position.set((x + sin(w) * lerp(24, 3, near) + 30 * (1 - near)) * U, (y + sin(w * 2.3) * lerp(9, 1.6, near) + 12 * (1 - near)) * U, (z + cos(w * 0.8) * lerp(16, 2, near) + 14 * (1 - near)) * U);
    o.rotation.set(-0.4, w + PI / 2 + (1 - near), 0);
  } else {
    // She has it; and then there is only the one wing left to go in.
    const from = placeOf(p.arms[0].blade, root, [0, -1, 16], _w);
    const mouth = placeOf(p.head, root, [0, -2.6, 8.4], _v);
    o.position.lerpVectors(from, mouth, ramp(SNATCH.at + 0.03, SNATCH.at + 0.05, G.into));
    o.rotation.set(-1.2, 0.4, 0);
  }
  const beat = G.into < SNATCH.at + SNATCH.for ? sin(t * 31) * 0.9 : 0.5 + 0.2 * sin(t * 40) * (1 - eats);
  p.wings.forEach((g, i) => { g.rotation.z = (i ? -1 : 1) * beat; });
  o.scale.setScalar(ramp(0.2, 0.5, waits) * (1 - ramp(SNATCH.at + 0.08, 0.65, G.into)) + 1e-4);
}

/** Round her while she is shut: six, and one that nobody planted. They go as she opens. */
const BED = Array.from({ length: PLANTED + 1 }, (_, i) => ({ a: 0.5 + i * 2.39996 * 1.07, r: 21 + (i * 7.7) % 13, at: 0.14 + i * 0.035, size: 0.66 + ((i * 0.37) % 0.3) }));
function grows(m, G, buds, dt) {
  const B = m.sicc;
  B.bed = B.bed || BED.map(() => 0);
  let any = false;
  const o = m.model.parts.orchids;
  BED.forEach(({ a, r, at, size }, i) => {
    const to = buds > 0.5 && G.into > at ? 1 : 0;
    B.bed[i] += (to - B.bed[i]) * soon(dt, to ? 3.2 : 5);
    const u = B.bed[i];
    if (u > 0.01) any = true;
    _v.set(sin(a) * r * U, ((m.model.walk.drop || 0) / (m.baseScale || 1)), cos(a) * r * U);
    // They face out, and nod as she does.
    _q.setFromEuler(_e.set(0.1 * sin((m.sicc.sway.x || 0) + i), a, 0, 'YXZ'));
    for (const g of o) g.setMatrixAt(i, _m.compose(_v, _q, _s.set(max(1e-4, u * size), max(1e-4, u * size * (0.6 + 0.4 * u)), max(1e-4, u * size))));
  });
  for (const g of o) {
    g.visible = any;
    g.instanceMatrix.needsUpdate = true;
  }
}

/* ------------------------------------------------------------ her end ------------------------------------------------------------ */

/** Seconds after she is struck down: she is open, all of her; her legs fold; her petals leave her, one after another; the last is down; there is one flower more; and she goes. */
export const DONE = { opens: 0.3, folds: 1, falls: [0.5, 0.17], down: 2.35, flower: [1.9, 2.7], gone: 3.4 };
/** Where each petal lies when it has come down: which way round her, from straight ahead to her left, so that they are the flower they were. */
const RING = [PI, 2.24, -2.24, 0.45, -0.45, 1.35, -1.35];
/** Her arms at the end of it: the one shut, and the other let go of. */
const SPENT = { o: 1.09, u: 0.5, r: -0.35, f: -2.07, b: 2.86 };
const STRAYS = { o: 1.06, u: 0.9, r: 0.12, f: -2.07, b: 0.5 };
export function wilts(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const k = soon(dt, 18);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  p.body.visible = true;
  const cry = ramp(0, DONE.opens, u) * (1 - ramp(0.4, 0.9, u));
  const down = ramp(DONE.opens, DONE.folds, u);
  const limp = ramp(0.8, 1.8, u);
  const still = 1 - ramp(1.4, 2.4, u);
  const b = p.body;
  b.position.x += (0 - b.position.x) * k;
  b.position.z += ((-4 * cry) * U - b.position.z) * k;
  b.position.y += (lerp(SICC.body[1] + 3 * cry, 5.2, down) * U - b.position.y) * k;
  ease(b, -0.24 * cry, 0, side * 0.1 * sin(down * PI), k);
  ease(p.chest, lerp(-0.3 * cry, 1.3, limp) + 0.04 * sin(u * 17) * still * down, side * 0.2 * limp, side * 0.12 * limp, k);
  p.head.quaternion.slerp(_q.setFromEuler(_e.set(-0.4 * cry - 0.7 * limp, side * 0.3 * limp, side * 0.24 * limp, 'YXZ')), k);
  p.jaws.forEach((g, i) => ease(g, 0, 0, (i ? -1 : 1) * (0.6 * cry + 0.1 * limp), k));
  p.feelers.forEach(({ base, tip, side: mine }, i) => {
    ease(base, lerp(-1.3 * cry - 0.6 * (1 - cry), 0.2, limp), mine * (0.4 + 0.3 * limp), 0, soon(dt, 9));
    ease(tip, lerp(0.4, 0.7, limp) + 0.2 * sin(u * 11 + i) * still, mine * 0.2, 0, soon(dt, 8));
  });
  ease(p.lip, -0.5 * cry + 0.1 * limp, 0, 0, k);
  p.tail.forEach((g, i) => ease(g, TAIL[i] + 0.12 * cry - 0.12 * limp * (i ? 1 : 0.4), side * 0.16 * limp, 0, soon(dt, 12 - i)));
  // Her arms go out, and come in again, shut, and sink; and then they lie before her on the floor.
  p.arms.forEach((arm) => {
    const mine = arm.side;
    const d = (key, out) => lerp(lerp(lerp(HUNT[key], out, cry), PRAY[key], ramp(0.5, 1, u)), (mine === side ? SPENT : STRAYS)[key], ramp(0.9, 1.7, u));
    ease(arm.upper, d('u', -0.5), mine * d('o', 1.1), -mine * d('r', 0.2), k);
    ease(arm.fore, d('f', -0.8), 0, 0, k);
    ease(arm.blade, d('b', 1), 0, 0, k);
  });
  // On the floor by whatever of her is lowest.
  b.updateMatrix();
  b.position.y += max(0, under(root, ends(m.model), 0.01)) * down;
  b.updateMatrix();
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    const kick = still * down * sin(u * (13 + i) + i * 2.1) * 0.03;
    const slides = ramp(0.35 + 0.08 * ((i * 3) % 4), 1.1, u);
    L.held = 0;
    plant(m.model, i, L.rest.x * 0.66 * slides + kick, abs(kick), L.rest.z * 0.6 * slides + mine * kick);
  });
  /* Her petals: open; and each lets go in its turn, and swings down, and lies with its inside up where it grew. */
  _n.copy(b.matrix).invert();
  let fell = 0;
  p.petals.forEach((f, i) => {
    const { g, ways } = f;
    const [x, y, z] = SICC.petals[f.kind].at;
    const n = (i * 3 + (side > 0 ? 0 : 2)) % 7;
    const goes = ramp(DONE.falls[0] + n * DONE.falls[1], DONE.falls[0] + n * DONE.falls[1] + 0.8, u);
    if (goes >= 1) fell++;
    _q.copy(ways.shut).slerp(ways.open, lerp(0.4, 1.05, ramp(0, DONE.opens, u)));
    if (goes <= 0) {
      g.position.set(x * f.side * U, y * U, z * U);
      g.quaternion.slerp(_q, soon(dt, 16));
      return;
    }
    // From where it is on her, to its foot at the middle of the ring and the rest of it out over the floor.
    _q.premultiply(b.quaternion);
    _v.set(x * f.side * U, y * U, z * U).applyMatrix4(b.matrix);
    const way = RING[i];
    const lies = 0.05 + (i % 3) * 0.012;
    _w.set(sin(way) * 9 * U, lies + (sin(goes * PI) * 0.16), cos(way) * 9 * U);
    _r.setFromEuler(_e.set(0.05, way + PI, 0, 'YXZ'));
    const swing = sin(goes * PI * 3 + i) * (1 - goes) * 0.7;
    _v.lerp(_w, goes);
    _v.x += cos(way) * swing * 0.5;
    _v.z += -sin(way) * swing * 0.5;
    _q.slerp(_r, goes).multiply(_r.setFromEuler(_e.set(0, 0, swing, 'XYZ')));
    _m.compose(_v, _q, _s.setScalar(1)).premultiply(_n).decompose(g.position, g.quaternion, _s);
    g.scale.setScalar(1);
  });
  // And there is one flower more.
  const up = ramp(...DONE.flower, u);
  for (const o of p.orchids) {
    o.visible = up > 0.01;
    for (let i = 0; i <= PLANTED; i++) {
      const size = i ? 1e-4 : max(1e-4, up * 1.2);
      _v.set(side * 12 * U, 0.03, 56 * U);
      _q.setFromEuler(_e.set(0, side * 0.5, 0));
      o.setMatrixAt(i, _m.compose(_v, _q, _s.set(size, size * (0.5 + 0.5 * up), size)));
    }
    o.instanceMatrix.needsUpdate = true;
  }
  p.shed.visible = p.moth.visible = false;
  m.model.fire.color.setScalar(lerp(1.3, 0.5, ramp(0.6, 2, u)));
  return { fell, up };
}
/** What of her can touch the floor: [joint, x, y, z, radius] in metres. */
const ends = (model) => (model.ends ||= [
  [model.body, 0, 0, 4 * U, 4.4 * U], [model.body, 0, 0, -5 * U, 4.6 * U], ...model.parts.tail.map((g, i) => [g, 0, 0, -SICC.links[i] * 0.7 * U, (4.4 - i * 0.8) * U]),
  ...model.parts.arms.flatMap((a) => [[a.upper, 0, 0, SICC.upper * U, 2.2 * U], [a.blade, 0, -4 * U, SICC.blade * U, 0.6 * U], [a.blade, 0, 3 * U, SICC.blade * 0.5 * U, 3 * U]]), [model.parts.head, 0, -2 * U, 4 * U, 1.6 * U],
]);

/* ------------------------------------------------------------ what the game calls (src/entities/greatBossAI.js) ------------------------------------------------------------ */

export function pose(p, { dt, t, ctx, atk, s, windS, enraged }, m) {
  return { level: true, spin: poseSiccara(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, act: atk, s: atk ? s : null, wind: windS, rage: !!enraged, leap: m.leap }) };
}

export function dead(m, dt, c, { safe, sfx, fl }, scale, pal) {
  const o = m.obj;
  const g = m.game;
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  m.model.mat.emissive.setRGB(0, 0, 0);
  const { fell, up } = wilts(m, dt, c.u, c.side || 1);
  const once = (name, when, act) => {
    if (!when || fl[name]) return;
    fl[name] = true;
    safe(act);
  };
  once('bossKnees', c.u >= DONE.folds, () => { g.fx.dust(m.x, m.y, m.z, 8, 2, pal.dust); g.shake(0.3); sfx(g, 180, 0.6, 'triangle', 0.12, -90); });
  for (let i = 1; i <= 7; i++) once(`petal${i}`, fell >= i, () => sfx(g, 520 - i * 34, 0.5, 'sine', 0.05, -60));
  once('bossFell', up > 0.5, () => { g.vfx.ring(m.x, m.y + 0.2, m.z, { r0: 1, r1: 5, life: 0.8, color: pal.tele, thick: 0.14 }); sfx(g, 740, 1.1, 'sine', 0.08, 120); });
  if (c.u > 0.4 && c.u < DONE.down) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'fall', 22)) {
        const a = R() * TAU;
        const r = R() * 1.1 * scale;
        g.fx.emit(m.x + cos(a) * r, m.y + (0.8 + R() * 2) * scale, m.z + sin(a) * r, (R() - 0.5) * 0.8, 0.2, (R() - 0.5) * 0.8, pal.glow[floor(R() * 3)], 0.11, 1.2, -1.2);
      }
    });
  }
}
