import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { VESS, vesskirForm } from './vesskirForm.js';
import { hangForm } from './formRig.js';
import { giveFeet } from './footfall.js';
import { crabLegs, plant } from './crabLegs.js';
import { after, bendy, ripple, rippling } from './adrift.js';
import { placeOf } from './fighterMoves.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring } from './beastMoves.js';
import { monsterDice, monsterEvents, ownPhase } from './monsterDice.js';

/**
 * Vess-Kir, the Hornet Matriarch: how her pieces (src/entities/vesskirForm.js) hang together, and how she goes. With nobody there she
 * stands on the floor on six legs with her wings folded; for a hunter she is in the air, and then her wings do not stop. Her blows are
 * the shared area boss's (src/entities/areaBossAI.js), told here as poses in time:
 *
 *   diveskewer    up and back, and her tail bent right round under her; and down the length of the hall behind the point of it
 *   wingdrone     up, with her wings as wide as they go, until the floor shakes, and every loose page in the room is going round her
 *   venomrain     her tail up over her own back, and what is in it goes up; and comes down in six places
 *   barbvolley    her head back; and her head down, and the five points of her crown are out of it. They grow again
 *   combdrop      up to the ceiling, and a pull; and the ceiling
 *
 * She makes paper, and somebody has been dictating to her. With nobody to ask she listens, and writes it down on the floor with her sting;
 * or she takes a page and reads it, and eats it; or she draws a feeler through her foot; or she fans the hall. When she is dead her wings
 * stop, and it is quiet, and all her pages come down on her, one after another. There is nothing on the last one.
 */
const U = 0.05;
const TAU = Math.PI * 2;
const { sin, cos, max, min, PI, abs, floor, hypot } = Math;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _n = new THREE.Matrix4();
const NEVER = { test: () => false };

/* ------------------------------------------------------------ putting her together ------------------------------------------------------------ */

export const PAGES = 34;
const WORDS = 24;
const DROPS = 6;
const COMBS = 7;
/** How many times over each wing is drawn: where it is, and where it was a moment before that. */
const SEEN = 3;
/** How high the end of a leg is off the floor: what stands under it is upright whatever the leg does. */
const ANKLE = 3.4;
/** How far off the floor she keeps herself, over how high she stands on it. */
const ALOFT = 9;
const many = (root, geo, mat, n, box = 0.2) => {
  const o = new THREE.InstancedMesh(geo, mat, n);
  o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 3);
  // (They are no part of how big she is.)
  o.boundingBox = new THREE.Box3(new THREE.Vector3(-box, 1, -box), new THREE.Vector3(box, 1 + box, box));
  o.userData.sharedGeo = true;
  root.add(o);
  return o;
};
const WINGS = toonMaterial({ vertexColors: true, transparent: true, opacity: 0.46, depthWrite: false });
/** How her train bends: down, more and more as it goes; to her left; and in a ripple. */
const L = VESS.strip;
const TRAINS = [
  (x, y, z, out) => { const t = max(0, -z / L); out[1] = -(t ** 1.7) * L; out[2] = 0.5 * t * t * L; },
  (x, y, z, out) => { out[0] = (z / L) ** 2 * L; },
  ...rippling((x, y, z, out) => { const t = clamp(-z / L, 0, 1); out[1] = t * 3; out[0] = t * x * 0.1; return t * 9; }),
];

export function buildVesskir() {
  const form = vesskirForm();
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const body = joint(root, VESS.body, 'body');
  body.rotation.order = 'YXZ';
  const at = ([x, y, z], side) => [x * side, y, z];
  const ruff = joint(body, VESS.ruff, 'ruff');
  const head = joint(body, VESS.head, 'head');
  const crown = joint(head, VESS.crown, 'crown');
  const jaws = [1, -1].map((side) => joint(head, at(VESS.jaw, side), side > 0 ? 'jawL' : 'jawR'));
  const feelers = [1, -1].map((side) => {
    const base = joint(head, at(VESS.feeler, side), side > 0 ? 'scapeL' : 'scapeR');
    base.rotation.order = 'YXZ';
    return { base, whip: joint(base, [0, 0, VESS.scape], side > 0 ? 'whipL' : 'whipR'), side };
  });
  const tail = [];
  let from = body;
  let p = VESS.waist;
  VESS.links.forEach((long, i) => {
    tail.push(from = joint(from, p, `tail${i}`));
    p = [0, 0, -long];
  });
  const sting = joint(from, p, 'sting');
  const trains = [1, -1].map((side) => {
    const g = joint(body, at(VESS.train, side), side > 0 ? 'trainL' : 'trainR');
    g.rotation.order = 'YXZ';
    g.traverse((o) => { if (o.isMesh) g.userData.cloth = bendy(o, U, TRAINS); });
    return g;
  });
  const legs = crabLegs(joint, body, { body: VESS.body, legs: VESS.legs.map((l) => ({ ...l, on: 'body', lower: l.lower - ANKLE })) });
  for (const l of legs) l.toe.position.y = -(ANKLE - 0.2) * U;
  const wings = ['wing', 'hind'].flatMap((kind) => [1, -1].map((side) => ({ o: many(body, form.geos[`${kind}${side > 0 ? 'L' : 'R'}`].solid, WINGS, SEEN), at: at(VESS[kind], side), kind, side })));
  // What is not always there, or not always on her.
  const barbs = ['solid', 'glow'].map((k) => many(root, form.geos.barb[k], k === 'glow' ? fire : mat, VESS.barbs.length));
  const pages = many(root, form.geos.page.solid, mat, PAGES);
  const blank = joint(root, [0, 8, 0], 'blank');
  const words = many(root, form.geos.word.glow, fire, WORDS);
  const drops = many(root, form.geos.drop.glow, fire, DROPS);
  const combs = many(root, form.geos.comb.solid, mat, COMBS);
  for (const o of [pages, blank, words, drops, combs]) o.visible = false;
  const model = {
    root, body, head, mat, fire, tris: form.tris,
    parts: {
      body, ruff, head, crown, jaws, feelers, tail, sting, trains, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), toes: legs.map((l) => l.toe), wings, barbs, pages, blank, words, drops, combs,
      strikers: [{ node: sting, kind: 'tail' }, ...legs.slice(0, 2).map((l) => ({ node: l.knee, kind: 'blade' }))],
      bust: head,
    },
  };
  giveFeet(model, {
    legs: legs.map((l) => ({ hip: l.hip, knee: l.knee, foot: l.foot, bend: 1, wide: 1.5, sole: ANKLE * U, toe: 0.1, heel: 0.04 })),
    lift: 0.2, soft: 0.02, stride: 0.7, stay: [0.66, 0.56], heels: false, roll: 0, round: 0.5, busy: NEVER, air: { test: () => (model.aloft || 0) > 0.3 },
  });
  model.walk.legs.forEach((leg, i) => {
    leg.rest.set(legs[i].rest[0] * U, ANKLE * U, legs[i].rest[1] * U);
    plant(model, i);
  });
  tail.forEach((g, i) => { g.rotation.x = STANDS[i]; });
  sting.scale.z = SHEATHED;
  feelers.forEach(({ base, whip, side }) => { base.rotation.set(-0.9, side * 0.6, 0); whip.rotation.x = 1.1; });
  trains.forEach((g, i) => { g.userData.cloth.morphTargetInfluences[0] = 0.62; g.rotation.y = i ? 0.1 : -0.1; });
  ruff.rotation.x = -0.1;
  spreads(wings, { open: 0, beat: 0, t: 0 });
  crowned(model, null, 0);
  return model;
}

/* ------------------------------------------------------------ how she carries herself ------------------------------------------------------------ */

/** Her tail, joint by joint, as she stands and as she hangs from her wings (below 0 it is bent down under her). */
const STANDS = [0.02, -0.08, -0.08, -0.08, -0.06];
const HANGS = [-0.36, -0.14, -0.14, -0.12, -0.1];
/** How a bend of the whole of it is shared out; and how much of her sting is out when she has no use for it. */
const SHARE = [0.16, 0.2, 0.22, 0.22, 0.2];
const SHEATHED = 0.5;
/** How thick it is under each joint of it, in units. */
const ROUND = [0, 0, 8.6, 8, 6.2];

/* What she does with herself, in units and radians: up, fwd; pitch (nose down), roll; curl (her tail round under her, all of it together), lift (and up over her); sting (how far out); nod, jaw;
   beat (how hard her wings go), back (swept), wide (stretched); ruff (her collar thrown forward); reach (her fore feet up), tuck (all of them in); shake; hot (what burns on her). */
const ACTS = {
  diveskewer: [
    [-0.55, {}],
    [-0.32, { up: 12, fwd: -9, pitch: -0.34, curl: 1.5, sting: 0.4, nod: 0.3, jaw: 0.6, beat: 0.3, ruff: 0.6, tuck: 0.7, hot: 0.4 }, 'out'],
    [-0.09, { up: 17, fwd: -15, pitch: -0.24, curl: 2.5, sting: 1, nod: 0.3, jaw: 1, beat: 0.5, ruff: 1, tuck: 1, hot: 1 }],
    [0, { up: -8, fwd: 10, pitch: -0.66, curl: 2.62, sting: 1, nod: 0.6, jaw: 1, beat: 0.2, back: 0.8, ruff: -0.6, tuck: 1, hot: 1 }, 'in'],
    [0.3, { up: -7, fwd: 8, pitch: -0.6, curl: 2.6, sting: 1, nod: 0.6, jaw: 0.8, beat: 0.2, back: 0.8, ruff: -0.6, tuck: 1, hot: 1 }],
    [0.62, { up: 6, fwd: -2, pitch: 0.1, curl: 1.1, sting: 0.5, jaw: 0.3, beat: 0.3, ruff: 0.3, tuck: 0.4, hot: 0.3 }, 'out'],
    [1.15, {}],
  ],
  wingdrone: [
    [-0.55, {}],
    [-0.34, { up: 5, fwd: -3, pitch: -0.26, curl: 0.6, nod: -0.2, jaw: 0.4, beat: 0.4, wide: 0.6, ruff: 0.7, tuck: 0.3, shake: 0.4, hot: 0.4 }, 'out'],
    [-0.08, { up: 10, fwd: -4, pitch: -0.46, curl: 1, nod: -0.3, jaw: 1, beat: 0.7, wide: 1, ruff: 1, tuck: 0.5, shake: 1, hot: 1 }],
    [0, { up: 5, fwd: 0, pitch: -0.14, curl: 0.5, nod: 0.1, jaw: 1, beat: 1, wide: 1, ruff: 1.2, shake: 1, hot: 1 }, 'in'],
    [0.5, { up: 6, fwd: 0, pitch: -0.2, curl: 0.5, nod: 0, jaw: 0.8, beat: 0.8, wide: 0.9, ruff: 1, shake: 0.8, hot: 0.8 }],
    [1.2, {}],
  ],
  venomrain: [
    [-0.55, {}],
    [-0.36, { up: 3, fwd: 3, pitch: 0.24, lift: 2.1, sting: 0.4, nod: -0.24, jaw: 0.4, beat: 0.2, back: -0.2, ruff: -0.3, hot: 0.6 }, 'out'],
    [-0.26, { up: -1, fwd: 5, pitch: 0.34, lift: 2.6, sting: 1, nod: -0.34, jaw: 1, beat: 0.3, back: -0.3, ruff: -0.6, hot: 1 }, 'in'],
    [-0.08, { up: 2, fwd: 3, pitch: 0.26, lift: 2.4, sting: 0.8, nod: -0.4, jaw: 0.7, beat: 0.3, back: -0.2, ruff: -0.4, hot: 1 }],
    [0.12, { up: 1, fwd: 2, pitch: 0.2, lift: 2, sting: 0.6, nod: 0, jaw: 0.5, beat: 0.2, hot: 0.8 }],
    [0.9, {}, 'out'],
  ],
  barbvolley: [
    [-0.55, {}],
    [-0.3, { up: 4, fwd: -7, pitch: -0.3, curl: 0.5, nod: -0.7, jaw: 0.3, beat: 0.2, ruff: -0.4, tuck: 0.4, hot: 0.4 }, 'out'],
    [-0.08, { up: 5, fwd: -10, pitch: -0.36, curl: 0.6, nod: -0.9, jaw: 0.6, beat: 0.4, ruff: -0.5, tuck: 0.5, hot: 1 }],
    [0, { up: 1, fwd: 7, pitch: 0.4, nod: 0.8, jaw: 1, beat: 0.4, back: 0.3, ruff: 1, tuck: 0.3, hot: 1 }, 'in'],
    [0.14, { up: 1, fwd: 8, pitch: 0.42, nod: 0.86, jaw: 1, beat: 0.3, back: 0.3, ruff: 1, tuck: 0.3, hot: 0.8 }, 'out'],
    [0.5, { up: 1, fwd: 2, pitch: 0.12, nod: 0.3, jaw: 0.4, ruff: 0.4, hot: 0.3 }],
    [1.1, {}],
  ],
  combdrop: [
    [-0.55, {}],
    [-0.32, { up: 13, fwd: 2, pitch: -0.5, curl: 0.5, nod: -0.6, jaw: 0.8, beat: 0.4, ruff: -0.5, reach: 1, hot: 0.4 }, 'out'],
    [-0.2, { up: 15, fwd: 3, pitch: -0.56, curl: 0.4, nod: -0.7, jaw: 1, beat: 0.6, ruff: -0.6, reach: 1, shake: 0.6, hot: 0.8 }],
    [-0.1, { up: 5, fwd: 0, pitch: 0.1, curl: 0.4, nod: 0.3, jaw: 0.3, beat: 0.4, ruff: 0.4, reach: 0.3, tuck: 0.4, hot: 1 }, 'in'],
    [0, { up: 3, fwd: -3, pitch: 0.16, curl: 0.3, nod: 0.3, jaw: 0.6, beat: 0.4, ruff: 0.8, tuck: 0.4, hot: 1 }],
    [0.5, { up: 2, fwd: -2, pitch: 0.1, nod: 0.2, jaw: 0.4, ruff: 0.5, hot: 0.3 }],
    [1, {}],
  ],
};

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

const EVERY = 12;
const WASHES = 1;
const READS = 2;
const LISTENS = 3;
const FANS = 4;
/** What she does, by how far through it she is: when she has the page, reads down it, and eats it; and when she listens, and writes. */
const PAGE = { has: 0.12, reads: [0.18, 0.5], eats: [0.54, 0.76] };
const TOLD = { hears: 0.2, writes: [0.24, 0.8], lines: 3 };
/** Her tail bent under her with the point of it on the floor. */
const PEN = 2.85;
/** Where the lines she writes begin, how long they are, and how far apart, in units. */
const SHEET = { x: 8, z: 15, gap: 3.6 };
/** Where the point of her sting has got to, `k` 0 to 1 through the writing: into `out`, on the floor; and whether it is down. */
function pen(k, out) {
  const n = min(TOLD.lines - 1e-6, k * TOLD.lines);
  const line = floor(n);
  const f = n - line;
  // Along the line, and back for the next one.
  const along = f < 0.84 ? f / 0.84 : 1 - ramp(0.84, 1, f);
  out.set(lerp(SHEET.x, -SHEET.x, along), 0, SHEET.z - SHEET.gap * (line + ramp(0.84, 1, f)));
  return f < 0.84 ? 1 : 0;
}

const floorAt = (m, x, z) => {
  const y = m.game?.world?.heightAt?.(x, z);
  return Number.isFinite(y) ? clamp(y, m.y - 2, m.y + 2) : m.y || 0;
};
/** A place in the world, for something that hangs on her root: into `out`. `high` metres of the world over the floor there. */
function fromWorld(m, x, z, high, out) {
  const o = m.obj;
  const { root } = m.model;
  const k = o.scale.x || 1;
  const yaw = o.rotation.y + root.rotation.y;
  const [dx, dz] = [(x - o.position.x) / k, (z - o.position.z) / k];
  return out.set(dx * cos(yaw) - dz * sin(yaw) - root.position.x, (floorAt(m, x, z) - o.position.y + high) / k - root.position.y, dx * sin(yaw) + dz * cos(yaw) - root.position.z);
}

/* ------------------------------------------------------------ her wings ------------------------------------------------------------ */

/**
 * Her four wings: `open` 0 (folded lengthwise, down her back) to 1; `beat` how far they go, at the time `t`; `back` swept, `wide` stretched. Each
 * is drawn where it is and where it was just before: at this rate that is what there is to be seen of a wing.
 */
const RATE = 54;
export function spreads(wings, { open, beat, t, back = 0, wide = 0, fast = 1, body = null }) {
  const o = clamp(open, 0, 1);
  body?.updateMatrix();
  for (const { o: mesh, at, kind, side } of wings) {
    const hind = kind === 'hind';
    for (let i = 0; i < SEEN; i++) {
      const w = t * RATE * fast - i * 0.62 - (hind ? 0.5 : 0);
      const flap = lerp(hind ? -0.1 : -0.02, 0.34 + 0.1 * wide, o) + 0.8 * beat * sin(w);
      const sweep = lerp(hind ? 1.4 : 1.5, (hind ? 0.46 : 0.02) + 0.7 * back - 0.16 * wide + 0.12 * beat * cos(w), o);
      const twist = lerp(hind ? 0.3 : 0.62, 0.1 - 0.5 * beat * cos(w), o);
      const long = VESS.span[hind ? 1 : 0];
      const turned = (up) => _q.setFromEuler(_e.set(twist, side * sweep, side * (flap + up), 'ZYX'));
      turned(0);
      if (body) {
        // However low she is, a wing does not go through the floor: it stops short of it.
        const low = [-12, 2].reduce((n, z) => min(n, _w.set(long * 0.94 * side, 0, z).applyQuaternion(_q).add(_v.set(...at)).multiplyScalar(U).applyMatrix4(body.matrix).y / U), 9);
        if (low < 1.4) turned(clamp((1.4 - low) / long, 0, 1) * 1.15);
      }
      // Those that are only where it was go in under it as it comes to rest.
      const seen = i ? ramp(0.02, 0.2, beat * o) : 1;
      _s.set(seen, 1, lerp(0.52, 1, o) * seen).addScalar(1e-4);
      mesh.setMatrixAt(i, _m.compose(_v.set(...at).multiplyScalar(U), _q, _s));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}

/* ------------------------------------------------------------ her crown ------------------------------------------------------------ */

/** How long after they are thrown the points of her crown begin to grow again, and are as they were; and when those on the floor go. */
export const BARBS = { over: 0.24, grow: [0.8, 1.7], gone: [1.1, 1.5], reach: 15.2 };
/** The five of them: on her head, `shot` seconds after she threw them, or where they went (null: she has them). */
function crowned(model, m, shot) {
  const { root, parts: p } = model;
  placeOf(p.crown, root, _n);
  const at = m?.vess?.threw;
  VESS.barbs.forEach(([x, y, z, out, long], i) => {
    const grown = at ? ramp(...BARBS.grow, shot) : 1;
    const flies = at && shot < BARBS.gone[1];
    // (One is shown in the floor, or on her head: the one on her head is only coming.)
    if (flies) {
      // They go out across her front in the order they stand on her head.
      const j = [2, 3, 1, 4, 0][i];
      const yaw = at.yaw + (j - 2) * at.spread;
      const f = clamp(shot / BARBS.over, 0, 1);
      const far = lerp(2.6, BARBS.reach - 1.2 * abs(j - 2) * 0.5, f);
      const size = long * 1.3;
      const stuck = 15 * U * size * (m.obj.scale.x || 1) * -cos(2.2) - 0.3;
      fromWorld(m, at.x + sin(yaw) * far, at.z + cos(yaw) * far, lerp(at.high, stuck, f * f), _v);
      // Point first; and standing in the floor at a slant, shaking.
      const lean = lerp(1.5, 2.2, f) + (f >= 1 ? 0.14 * Math.exp(-(shot - BARBS.over) * 7) * sin(shot * 60) : 0);
      _q.setFromEuler(_e.set(lean, yaw - (m.obj?.rotation.y || 0) - root.rotation.y, 0, 'YXZ'));
      _m.compose(_v, _q, _s.setScalar(max(1e-4, size * (1 - ramp(...BARBS.gone, shot)))));
    } else {
      _q.setFromEuler(_e.set(-0.16 - 0.1 * abs(x) * 0.2, 0, -out, 'XYZ'));
      _m.compose(_v.set(x, y, z).multiplyScalar(U), _q, _s.setScalar(max(1e-4, long * grown))).premultiply(_n);
    }
    for (const o of p.barbs) o.setMatrixAt(i, _m);
  });
  for (const o of p.barbs) o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ every frame ------------------------------------------------------------ */

/** Where her feet hang, from the middle of her, when there is nothing under them; and drawn in. Left; front to back. */
const DANGLE = [[6, -15, 9], [9, -17, -3], [7, -17, -17]];
const TUCKED = [[4, -9, 7], [6, -10, -1], [5, -9, -9]];
const HANDS = [6, 17, 17];

/**
 * Her pose this frame. `act` the blow she is about, `s` seconds from its landing, `wind` how long she winds up; `rage` whether the drone has risen.
 */
export function poseVesskir(m, dt, { t, hk = 0, look = 0, act = null, s = null, wind = 0.55, rage = false, skills = null }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.vess ||= { does: 0, calm: 1, air: null, lit: 0.9, P: {}, rage: 0, on: {}, whole: true, seen: 0, dart: { x: 0, v: 0 } });
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const C = carriage(m, dt, { t, look, breaths: 1.6, every: 3.4, spring: 0.5 });
  const { pace, run } = C;
  if (B.air == null) B.air = calm ? 0 : 1;
  const keys = act && s != null ? ACTS[act] : null;
  const P = keys ? poseAt(keys, s, wind, B.P) : B.P;
  if (!keys) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered herself for it: she comes into it by degrees.
  if (keys && (B.s == null || s < B.s - 0.3)) Object.assign(B, { whole: s < -0.3 * wind, seen: 0 });
  let whole = 1;
  if (keys && !B.whole) {
    B.seen += dt;
    whole = ramp(0, 0.4, B.seen);
    for (const k in P) P[k] *= whole;
  }
  // The points of her crown, as they leave it. (`t` begins again with whatever she does next; they are in the floor for longer than that.)
  B.now = (B.now || 0) + dt;
  if (keys && act === 'barbvolley' && s >= 0 && (B.s == null || B.s < 0) && s < 0.3) {
    const at = m.windAt || m;
    B.threw = { x: at.x, z: at.z, yaw: at.yaw ?? m.yaw, spread: skills?.barbvolley?.spread || 0.3, high: 1.95 * (m.baseScale || 1), t: B.now - s };
  }
  B.s = keys ? s : null;
  const shot = B.threw ? B.now - B.threw.t : null;
  if (shot != null && (shot > BARBS.grow[1] || shot < 0)) B.threw = null;

  /* What she does while she waits. */
  const G = glance(m, t + 5, EVERY);
  let habit = 0;
  if (calm) {
    const way = floor(G.what * 0.999 * 5);
    if (way !== B.habit && B.does < 0.02) B.habit = way;
    habit = way && way === B.habit ? ramp(0.02, 0.1, G.into) * (1 - ramp(0.84, 0.93, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, calm ? 6 : 14);
  const own = (n) => (B.habit === n && !keys ? B.does : 0);
  const [washes, reads, listens, fans] = [WASHES, READS, LISTENS, FANS].map(own);
  B.into = G.into;
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, calm ? 1.8 : 7);
  B.rage += ((rage ? 1 : 0) - B.rage) * soon(dt, 2.4);
  const v = (k) => P[k] || 0;
  const quick = soon(dt, keys ? 40 : 10);

  /* On the floor, or off it. */
  B.air = calm ? max(0, B.air - dt * 1.5) : min(1, B.air + dt * 3.4);
  const air = ramp(0, 1, B.air);
  m.model.aloft = B.air;
  const hung = air * (1 - 0.7 * (keys ? 1 : 0));
  // She stands in the air as a hornet does: still, and then all at once a little to one side.
  const step = floor(t * 1.3 + ownPhase(m));
  const R = monsterDice(m, 'dart', step);
  const dart = spring(B.dart, (R() - 0.5) * 9 * hung, 90, 11, dt);
  const darts = clamp(B.dart.v / 40, -1, 1);
  const bob = (sin(t * 2.7) * 1.1 + sin(t * 4.3 + 1) * 0.5) * hung;
  const turnBy = clamp(m.yawRate || 0, -3, 3);
  const shake = v('shake') * sin(t * 97) * 0.35;

  /* Her tail: bent under her, or up over her, and how much of the sting is out. */
  const writes = listens * ramp(TOLD.hears - 0.06, TOLD.writes[0], G.into) * (1 - ramp(TOLD.writes[1], TOLD.writes[1] + 0.05, G.into));
  const curl = v('curl') + 0.12 * fans;
  // It goes under her end first, and comes out again end last: it is a great deal longer than she stands high.
  const under = (i) => ramp(0.12 * (4 - i), 0.52 + 0.12 * (4 - i), writes);
  const pump = sin(t * (2.4 + 2 * B.rage)) * (0.6 + 0.6 * run);
  const drag = after(B.on, 'tail', clamp(-turnBy * 0.16, -0.5, 0.5), 38, 6, dt);
  const jolt = after(B.on, 'jolt', -0.1 * hk + 0.08 * darts, 60, 7, dt);
  p.tail.forEach((g, i) => {
    const hangs = lerp(STANDS[i], HANGS[i] + (i ? 0 : 0.3 * run * pace), air) * (1 - min(1, under(i) + v('lift') * 0.5 + (keys ? curl * 0.4 : 0)));
    ease(g, hangs - SHARE[i] * lerp(curl, PEN, under(i)) + SHARE[i] * v('lift') + jolt * 0.5 + sin(t * 2.1 - i * 0.7) * 0.02 * (1 - writes), drag * (0.6 + 0.2 * i) + sin(C.a - i * 0.8) * 0.04 * pace * (1 - air), 0, soon(dt, keys ? 34 - i * 3 : 10 - i));
    // In and out, as she breathes: and then what is between one ring and the next shows.
    const [x, y, z] = i ? [0, 0, -VESS.links[i - 1]] : VESS.waist;
    g.position.set(x * U, y * U, (z - (i > 1 ? 0.5 + 0.34 * pump + 0.6 * v('hot') : 0)) * U);
  });
  // (And as it goes under her, or comes out again, the sting is drawn in.)
  const out = lerp(SHEATHED + 0.5 * v('sting'), 0.62, writes) * (1 - 0.8 * min(1, 5 * writes * (1 - writes)));
  p.sting.scale.z += (out - p.sting.scale.z) * (listens ? soon(dt, 24) : quick);
  p.sting.rotation.x += ((keys ? 0.1 * v('lift') - 0.08 * v('curl') : 0) - p.sting.rotation.x) * quick;

  /* Her body. */
  root.rotation.y = 0;
  const b = p.body;
  const high = VESS.body[1] + (ALOFT + bob + v('up')) * air + (C.rise / U) * 0.5 * (1 - air) - 2 * reads - 1.4 * washes + 0.3 * C.breath + 2 * fans;
  const pitch = v('pitch') + (0.34 * run * pace - 0.08) * air * (keys ? 0 : 1) + C.pitch * 0.4 * (1 - air) - 0.22 * hk + 0.06 * reads + 0.05 * fans;
  let [bx, by, bz] = [dart * 0.7 + shake, high + 2 * hk * air, v('fwd') - 5 * hk];
  if (writes > 0.01) {
    // She puts the point of it where the next word goes, and the rest of her is wherever that leaves it.
    const { x, y, z } = b.position;
    const arrived = ramp(0.7, 1, writes);
    b.rotation.set(0.02, 0, 0);
    b.position.set(0, 0, 0);
    placeOf(p.sting, root, _n);
    _v.set(0, 0, -VESS.sting * U).applyMatrix4(_n).divideScalar(U);
    B.down = pen(clamp((G.into - TOLD.writes[0]) / (TOLD.writes[1] - TOLD.writes[0]), 0, 1), _w);
    b.position.set(x, y, z);
    [bx, by, bz] = [lerp(bx, _w.x - _v.x, writes), lerp(by, clamp(_w.y - _v.y + 0.8 + (1 - B.down) * 2, 20, 36), arrived), lerp(bz, clamp(_w.z - _v.z, -4, 8), arrived)];
  }
  const slide = writes > 0.5 ? soon(dt, 40) : quick;
  b.position.x += (bx * U - b.position.x) * slide;
  b.position.y += (by * U - b.position.y) * slide;
  b.position.z += (bz * U - b.position.z) * slide;
  ease(b, lerp(pitch, 0.02, writes), C.yaw0 * 0.6 * (1 - air), (-0.1 * turnBy - 0.16 * darts) * air + C.roll * 0.6 * (1 - air) + v('roll'), slide);
  // Whatever she does with her tail, it does not go through the floor: the rest of her goes up instead.
  let low = 9;
  placeOf(p.sting, root, _n);
  for (const f of [0.1, 0.5, 1]) low = min(low, _v.set(0, 0, -VESS.sting * f * U).applyMatrix4(_n).y - (1 - f) * 2.4 * U);
  ROUND.forEach((r, i) => { if (r) low = min(low, placeOf(p.tail[i], root, _n).elements[13] - r * U); });
  if (low < 0.3 * U) b.position.y += 0.3 * U - low;

  /* Her head: where she looks, level, however the rest of her is. */
  const hears = listens * (1 - 0.6 * writes);
  const line = writes * sin(clamp((G.into - TOLD.writes[0]) / (TOLD.writes[1] - TOLD.writes[0]), 0, 1) * TAU * TOLD.lines) * 0.2;
  const reading = reads * ramp(PAGE.has, PAGE.reads[0], G.into);
  const row = clamp((G.into - PAGE.reads[0]) / (PAGE.reads[1] - PAGE.reads[0]), 0, 1);
  const scan = reading * (1 - ramp(PAGE.reads[1], PAGE.eats[0], G.into));
  const eats = reads * ramp(PAGE.eats[0], PAGE.eats[0] + 0.03, G.into) * (1 - ramp(PAGE.eats[1], PAGE.eats[1] + 0.03, G.into));
  const nod = v('nod') - pitch * 0.75 * (keys ? 0.4 : 1) + 0.5 * writes + 0.16 * hears * -1 + (0.3 + 0.16 * row) * scan + 0.34 * eats + 0.4 * washes + 0.12 * air * (keys ? 0 : 1) - C.high * 0.24 * B.calm * (1 - listens) - 0.3 * hk;
  const turn = (calm ? C.yaw * 1.1 : clamp(look, -0.7, 0.7)) * (1 - max(writes, scan, washes * 0.6)) + 0.14 * scan * sin(row * TAU * 5) + line;
  ease(p.head, nod, turn, (0.42 * hears + C.tilt * 1.2 * B.calm + 0.3 * washes) * (1 - scan), soon(dt, keys ? 44 : 9));
  const chew = max(eats, 0.5 * (1 - B.calm) * ramp(0.6, 1, sin(t * 0.9)));
  p.jaws.forEach((g, i) => ease(g, 0, (i ? -1 : 1) * -0.05, (i ? -1 : 1) * (0.7 * v('jaw') + 0.42 * chew * (0.5 + 0.5 * sin(t * 13)) + 0.06 + 0.3 * hk), soon(dt, 22)));
  p.feelers.forEach(({ base, whip, side }, i) => {
    // Never still; and while she is told something, quite still, and up.
    const busy = 1 - 0.95 * hears;
    const wave = (sin(t * 2.6 + i * 1.9) * 0.16 + C.ears[i] * 0.4) * busy;
    const taps = scan * (0.5 + 0.5 * sin(t * 9 + i * PI)) * 0.3;
    const drawn = washes && side > 0 ? washes : 0;
    ease(base, lerp(-0.9 + wave - 0.4 * hears + 0.34 * scan + 0.5 * v('back') + 0.4 * run * air + jolt, 0.2, drawn), side * lerp(0.6 + 0.12 * sin(t * 1.3 + i) - 0.36 * scan, 0.1, drawn), 0, soon(dt, 13));
    ease(whip, lerp(1.1 + wave * 1.2 - 0.9 * hears + 0.36 * scan + taps - 0.7 * run * air - 0.6 * v('back'), 1.15, drawn), 0, 0, soon(dt, 10));
  });
  ease(p.crown, 0, 0, 0, quick);
  // Her collar: up, when she means it; flat behind her, at speed.
  const collar = after(B.on, 'ruff', clamp(0.34 * v('ruff') + 0.12 * (1 - B.calm) - 0.3 * run * air + 0.1 * B.rage + 0.3 * hk, -0.5, 0.6), 120, 9, dt);
  p.ruff.rotation.x = -0.1 + collar + 0.03 * sin(t * 41) * v('beat') + 0.02 * fans * sin(t * 40);

  /* Her wings. */
  B.open = (B.open ?? air) + (max(air, fans, 0.24 * hk) - (B.open ?? air)) * soon(dt, 9);
  B.beat = (B.beat || 0) + (max(air * (0.72 + 0.28 * v('beat')), 0.5 * fans) - (B.beat || 0)) * soon(dt, 12);
  spreads(p.wings, { open: B.open, beat: B.beat, body: b, t, back: v('back') + 0.3 * run * air * (keys ? 0 : 1), wide: v('wide') });

  /* Her train: it hangs, it streams, and on the floor it lies along the floor. */
  p.trains.forEach((g, i) => {
    const cloth = g.userData.cloth;
    const w = cloth.morphTargetInfluences;
    const goes = (run * pace + 1.4 * (act === 'diveskewer' && keys && s > -0.05 && s < 0.5 ? 1 : 0)) * air;
    const blown = v('beat') * 0.24 + 0.2 * v('shake') + 0.24 * fans;
    const lies = (b.position.y + VESS.train[1] * U * cos(b.rotation.x) - VESS.train[2] * U * sin(b.rotation.x)) / U - 1.6;
    const hangs = lerp(0.62, 0.95, air) - 0.5 * goes - 0.5 * blown + 0.3 * pitch;
    w[0] = after(B.on, `hang${i}`, clamp(hangs, 0.04, max(0.05, lies / L)), 30, 6, dt);
    w[0] = min(w[0], max(0.02, lies / L));
    w[1] = after(B.on, `side${i}`, clamp(-turnBy * 0.14 - 0.3 * darts, -0.5, 0.5), 22, 5, dt);
    ripple(cloth, 2, (0.24 + 0.5 * goes + 0.8 * blown) * lerp(0.3, 1, air + fans), -t * (4 + 9 * blown + 6 * goes) + i * 1.7);
    ease(g, 0.06 * goes - pitch, (i ? 1 : -1) * (0.1 + 0.1 * blown), 0, soon(dt, 9));
  });

  /* Her legs: under her on the floor, or hanging, and then they come after her. */
  b.updateMatrix();
  const swing = after(B.on, 'legs', clamp(-0.9 * run * pace * (keys ? 0 : 1) - (keys && act === 'diveskewer' && s > 0 ? 0.6 : 0), -1, 1), 34, 5, dt);
  const slung = after(B.on, 'slung', clamp(turnBy * 0.2 - 0.6 * darts, -1, 1), 30, 5, dt);
  W.legs.forEach((leg, i) => {
    const [n, side] = [i >> 1, i & 1 ? -1 : 1];
    const tuck = v('tuck');
    const [dx, dy, dz] = [0, 1, 2].map((k) => lerp(DANGLE[n][k], TUCKED[n][k], tuck));
    const hangs = [side * dx + slung * 4 + sin(t * 2.2 + i * 1.3) * 0.7, dy + cos(t * 1.9 + i) * 0.8, dz + swing * 9 + sin(t * 1.6 + i * 2) * 0.8];
    let up = air;
    leg.held = 0;
    if (!n && v('reach') > 0.01) HANDS.forEach((to, k) => { hangs[k] = lerp(hangs[k], k ? to : side * to, v('reach')); });
    _v.set(...hangs).multiplyScalar(U).applyMatrix4(b.matrix);
    // What she has in her fore feet; and the one she draws a feeler through.
    const holds = n ? 0 : reads * ramp(0.06, PAGE.has, G.into) * (1 - ramp(PAGE.eats[1], PAGE.eats[1] + 0.06, G.into));
    const cleans = !n && side > 0 ? washes : 0;
    if (holds > 0) {
      _w.set(side * 5, lerp(-4.4, -1.4, eats), lerp(20.4, 18, eats)).multiplyScalar(U).applyMatrix4(b.matrix);
      _v.lerp(_w, 1);
      up = holds;
    } else if (cleans > 0) {
      const f = 0.5 + 0.5 * cos(t * 2.4);
      placeOf(p.feelers[0].whip, root, _n);
      _w.set(0, -0.6 * U, lerp(3, 18, 1 - f) * U).applyMatrix4(_n);
      _v.copy(_w);
      up = cleans;
    }
    if (up > 0.001) {
      const { rest } = leg;
      leg.held = air > 0.3 ? 0 : up;
      const lift = up * (1 + 0.3 * (1 - up));
      plant(m.model, i, (_v.x - rest.x) * min(1, lift), max(0, _v.y - rest.y) * min(1, lift), (_v.z - rest.z) * min(1, lift));
      if (air > 0.001) p.toes[i].rotation.x = 0.8 * air;
    } else plant(m.model, i);
  });

  /* What burns on her. */
  const lit = 0.86 + 0.06 * sin(t * 2) + 0.12 * (1 - B.calm) + 0.2 * B.rage + 0.3 * v('hot') + 0.3 * hk + 0.12 * writes;
  B.lit += (lit - B.lit) * soon(dt, 16);
  m.model.fire.color.setScalar(B.lit);

  /* And what there is about her. */
  crowned(m.model, m, B.threw ? shot : null);
  drips(m, act, s, wind, whole, skills?.venomrain);
  falls(m, act, s, wind, whole, skills?.combdrop);
  whirls(m, t, { drone: act === 'wingdrone' ? whole : 0, s, wind, ring: skills?.wingdrone, reads, eats, into: G.into, b });
  says(m, writes, listens, G.into);
  p.blank.visible = false;
}

/** What she throws up over her back: away, out of the light, and down on the six places. */
const RAIN = { up: [-0.3, -0.12], down: 0.2 };
function drips(m, act, s, wind, whole, skill) {
  const o = m.model.parts.drops;
  const k = wind / 0.55;
  o.visible = act === 'venomrain' && !!m.obj && whole > 0.5 && !!skill && s > RAIN.up[0] * k && s < 0.3;
  if (!o.visible) return;
  const at = m.windAt || m;
  const yaw = at.yaw ?? m.yaw;
  const rises = clamp((s / k - RAIN.up[0]) / (RAIN.up[1] - RAIN.up[0]), 0, 1);
  if (rises < 1) {
    placeOf(m.model.parts.sting, m.model.root, _n);
    _w.set(0, 0, -VESS.sting * U).applyMatrix4(_n);
  }
  for (let i = 0; i < DROPS; i++) {
    const a = yaw + (i * TAU) / skill.n;
    const size = 2.4;
    if (rises < 1) {
      const u = clamp(rises * 1.5 - i * 0.08, 0, 1);
      _v.set(_w.x + sin((i * TAU) / DROPS) * u * 0.9, _w.y + u * 5.4, _w.z + cos((i * TAU) / DROPS) * u * 0.9);
      _m.compose(_v, _q.identity(), _s.set(size * 0.7, size, size * 0.7).multiplyScalar(u > 0 ? 1 - ramp(0.8, 1, u) : 0).addScalar(1e-4));
    } else {
      const f = clamp((s + RAIN.down) / RAIN.down, 0, 1);
      const spent = clamp(s / 0.3, 0, 1);
      const flat = ramp(0, 0.5, spent);
      fromWorld(m, at.x + sin(a) * skill.out, at.z + cos(a) * skill.out, lerp(13, 1.8 * U * (m.obj.scale.x || 1) * size * (1.3 - 1.2 * flat) + 0.02, f * f), _v);
      _m.compose(_v, _q.identity(), _s.set(size * (1 + 1.8 * flat), size * (1.3 - 1.2 * flat), size * (1 + 1.8 * flat)).multiplyScalar(f > 0 ? 1 - ramp(0.5, 1, spent) : 0).addScalar(1e-4));
    }
    o.setMatrixAt(i, _m);
  }
  o.instanceMatrix.needsUpdate = true;
}

/** The ceiling: one piece in the middle of the mark and six round it, down together, and apart as they land. */
export const COMB_AT = { from: 0.3, high: 13, gone: [0.95, 1.4], out: 26 };
function falls(m, act, s, wind, whole, skill) {
  const o = m.model.parts.combs;
  o.visible = act === 'combdrop' && !!m.obj && whole > 0.5 && !!skill && s > -COMB_AT.from && s < COMB_AT.gone[1];
  if (!o.visible) return;
  const at = m.windAt || m;
  const yaw = at.yaw ?? m.yaw;
  const k = m.obj.scale.x || 1;
  const R = monsterDice(m, 'comb');
  const f = clamp((s + COMB_AT.from) / COMB_AT.from, 0, 1);
  for (let i = 0; i < COMBS; i++) {
    const [r1, r2, r3] = [R(), R(), R()];
    const a = yaw + (i * TAU) / 6 + 0.2;
    const hit = max(0, s);
    const apart = ramp(0, 0.24, hit);
    const r = i ? COMB_AT.out * U * k * (0.94 + 0.16 * apart) : 0;
    // A bounce, and not much of one: it is only paper, but there is a great deal of it.
    const hop = hit > 0 && hit < 0.36 ? sin((hit / 0.36) * PI) * (0.3 + 0.5 * r1) : 0;
    const [tx, tz] = [(r1 - 0.5) * 0.66 * apart, (r2 - 0.5) * 0.66 * apart];
    // (Tipped, one side of it is still on the floor.)
    const on = (COMB_LIES * 0.98 + 13 * max(abs(sin(tx)), abs(sin(tz)))) * U * k;
    fromWorld(m, at.x + sin(yaw) * skill.off + sin(a) * r, at.z + cos(yaw) * skill.off + cos(a) * r, lerp(COMB_AT.high + 1.5 * r2, 0, f * f) + hop + on, _v);
    _q.setFromEuler(_e.set(tx, r3 * 0.5 - (m.obj.rotation.y || 0) + a, tz, 'YXZ'));
    const size = 1 - ramp(COMB_AT.gone[0] + 0.1 * r1, COMB_AT.gone[1], s);
    _m.compose(_v, _q, _s.set(size, size, size).addScalar(1e-4));
    o.setMatrixAt(i, _m);
  }
  o.instanceMatrix.needsUpdate = true;
}
/** How far under where it is held the bottom of a piece of comb is, in units. */
const COMB_LIES = 9.4;

/** Her pages: one in her fore feet, to be read; and all of them round her, when she makes the wind for it, or a few when the drone has risen. */
function whirls(m, t, { drone, s, wind, ring, reads, eats, into, b }) {
  const o = m.model.parts.pages;
  const B = m.vess;
  const has = reads > 0.2 && into > 0.08 && into < PAGE.eats[1];
  const gale = drone && ring ? drone * ramp(-0.95 * wind, -0.3 * wind, s) * (1 - ramp(0.6, 1.1, s)) : 0;
  const few = 0.9 * B.rage * (1 - B.calm);
  o.visible = !!m.obj && (has || gale > 0.01 || few > 0.01);
  if (!o.visible) return;
  const k = m.obj.scale.x || 1;
  const at = m.windAt || m;
  const R = monsterDice(m, 'pages');
  for (let i = 0; i < PAGES; i++) {
    const [r1, r2, r3, r4] = [R(), R(), R(), R()];
    let size = 1e-4;
    if (!i && has) {
      // She begins at the top of it, and does not stop until it is gone.
      const left = 1 - ramp(PAGE.eats[0] + 0.02, PAGE.eats[1], into);
      _v.set(0, lerp(-2.6, 0, eats), lerp(21, 18.4, eats) + 3 * (1 - left)).multiplyScalar(U).applyMatrix4(b.matrix);
      _q.setFromEuler(_e.set(-0.75, 0, 0)).premultiply(b.quaternion);
      const come = ramp(0.08, PAGE.has + 0.02, into);
      o.setMatrixAt(i, _m.compose(_v, _q, _s.set(1.9 * come, 1, 1.9 * come * max(0.02, left)).addScalar(1e-4)));
      continue;
    }
    if (gale > 0.01) {
      const way = r1 * TAU + (s * (2.4 + r2 * 2.2) + r3 * 2);
      const r = lerp(ring.r0 + 0.5, ring.r - 0.6, r2);
      size = 1.7 * ramp(0.1 * r1, 0.4 + 0.3 * r1, gale);
      const up = 0.7 * size + 2.8 * r4 * (0.6 + 0.4 * sin(s * 7 + r3 * 9)) * ramp(0, 0.8, gale);
      fromWorld(m, at.x + sin(way) * r, at.z + cos(way) * r, up, _v);
      _q.setFromEuler(_e.set(s * (4 + 5 * r3) + r1 * 9, way, sin(s * 6 + r4 * 9) * 1.1));
    } else if (few > 0.01 && i <= 9) {
      const way = r1 * TAU + t * (0.8 + 0.5 * r2);
      const r = (0.95 + 0.6 * r2) * k;
      fromWorld(m, m.x + sin(way) * r, m.z + cos(way) * r, (0.3 + 2 * r3 + 0.24 * sin(t * 1.3 + r4 * 9)) * k, _v);
      _q.setFromEuler(_e.set(sin(t * 1.7 + r4 * 9) * 0.9, way, sin(t * 2.1 + r3 * 9) * 0.8));
      size = few;
    }
    o.setMatrixAt(i, _m.compose(_v, _q, _s.setScalar(max(1e-4, size))));
  }
  o.instanceMatrix.needsUpdate = true;
}

/** What she has written so far. It dries, and is gone. */
function says(m, writes, listens, into) {
  const o = m.model.parts.words;
  const k = (into - TOLD.writes[0]) / (TOLD.writes[1] - TOLD.writes[0]);
  o.visible = listens > 0.05 && k > 0;
  if (!o.visible) return;
  const low = (m.model.walk.drop || 0) / (m.baseScale || 1);
  const each = WORDS / TOLD.lines;
  const R = monsterDice(m, 'words');
  for (let i = 0; i < WORDS; i++) {
    const when = (floor(i / each) + 0.84 * (((i % each) + 0.7) / each)) / TOLD.lines;
    const [r1, r2] = [R(), R()];
    pen(when, _v);
    _v.multiplyScalar(U).setY(low + 0.004);
    const size = ramp(when, when + 0.01, k) * (1 - ramp(0.86, 0.93, into));
    _q.setFromEuler(_e.set(0, (r1 - 0.5) * 0.24, 0));
    o.setMatrixAt(i, _m.compose(_v, _q, _s.set(size * (0.45 + 0.4 * r2), size, size).addScalar(1e-4)));
  }
  o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ her end ------------------------------------------------------------ */

/** Seconds after she is struck down: she is on the floor; her wings stop; her crown is off; her pages come down; the last of them; and she goes. */
export const DONE = { down: 0.7, stops: 1.35, crown: [1.3, 2], pages: [1.35, 3.05], last: [2.75, 3.6], gone: 4.3 };
/** Her tail as it lies, bent round to one side of her. */
const LAID = { x: [-0.02, 0.06, 0.02, 0, 0], y: 0.36 };
export function stops(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.vess ||= { on: {}, lit: 0.9 });
  const k = soon(dt, 16);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const start = (B.from ??= p.body.position.y / U);
  const cry = ramp(0, 0.16, u) * (1 - ramp(0.4, 0.8, u));
  const falling = clamp((u - 0.12) / (DONE.down - 0.12), 0, 1);
  const down = falling * falling;
  const hit = max(0, u - DONE.down);
  const limp = ramp(0.9, 2, u);
  const still = 1 - ramp(1, DONE.stops + 0.2, u);
  const b = p.body;
  // Down like a stone, and up off the floor again, once, and not far.
  const y = lerp(start + 3 * cry, 9.2, down) + (hit > 0 ? 2.6 * Math.exp(-hit * 4) * abs(sin(hit * 9)) : 0);
  b.position.x += (0 - b.position.x) * k;
  b.position.z += ((-3 * down) * U - b.position.z) * k;
  b.position.y = y * U;
  ease(b, -0.3 * cry + 0.04 * limp, 0, side * (0.3 * sin(falling * PI) + 0.1 * limp), k);
  ease(p.head, -0.5 * cry + lerp(0, 0.1, limp), side * 0.42 * limp, side * 0.14 * limp, k);
  p.jaws.forEach((g, i) => ease(g, 0, 0, (i ? -1 : 1) * (0.7 * cry + 0.16 * limp), k));
  p.feelers.forEach(({ base, whip, side: mine }, i) => {
    ease(base, lerp(-1.1, 0.12, limp) + 0.2 * still * sin(u * 19 + i), mine * lerp(0.6, 0.9, limp), 0, soon(dt, 8));
    ease(whip, lerp(0.8, 0.12, limp), 0, 0, soon(dt, 7));
  });
  ease(p.ruff, lerp(-0.1 + 0.4 * cry, -0.5, limp), 0, side * 0.1 * limp, soon(dt, 7));
  p.tail.forEach((g, i) => {
    ease(g, lerp(-0.14 + 0.2 * cry, LAID.x[i], ramp(0.24, 0.66, u)) + 0.05 * still * sin(u * 23 - i), side * LAID.y * limp * (0.7 + 0.12 * i), 0, soon(dt, 12 - i));
    const [x, py, z] = i ? [0, 0, -VESS.links[i - 1]] : VESS.waist;
    g.position.set(x * U, py * U, z * U);
  });
  p.sting.scale.z += (lerp(1, 0.7, limp) - p.sting.scale.z) * k;
  p.sting.rotation.x += (0 - p.sting.rotation.x) * k;
  // They have never stopped: they go on when she does not, and less, and then once more by themselves; and then they do.
  const last = ramp(1.02, 1.08, u) * (1 - ramp(1.16, DONE.stops, u));
  const beat = 0.8 * (1 - ramp(0.1, 0.95, u)) + 0.34 * last;
  spreads(p.wings, { body: b, open: 1 - 0.62 * ramp(0.8, 1.7, u), beat, t: u, back: 0.3 * limp, fast: 1 - 0.4 * ramp(0.3, 1.2, u) });
  p.trains.forEach((g, i) => {
    const w = g.userData.cloth.morphTargetInfluences;
    const lies = max(0.02, (b.position.y / U + VESS.train[1] - lerp(4.6, 1.4, ramp(DONE.down, 1.5, u))) / L);
    w[0] = min(w[0] + (lies - w[0]) * soon(dt, 5), lies);
    w[1] += (side * 0.1 - w[1]) * soon(dt, 4);
    ripple(g.userData.cloth, 2, 0.5 * (1 - ramp(0.5, 1.4, u)), -u * 9 + i);
    ease(g, 0, (i ? 1 : -1) * 0.16, 0, k);
    g.rotation.x = -b.rotation.x;
  });
  W.legs.forEach((leg, i) => {
    const [n, mine] = [i >> 1, i & 1 ? -1 : 1];
    leg.held = 0;
    const drawn = ramp(0.9 + 0.07 * ((i * 5) % 6), 1.8, u);
    const kick = still * ramp(0.6, 0.8, u) * sin(u * (15 + i) + i * 2.1);
    const wide = lerp(1, lerp(1.06, 0.62, drawn), ramp(0.3, 0.7, u));
    _v.set(mine * DANGLE[n][0], DANGLE[n][1], DANGLE[n][2]).multiplyScalar(U).applyMatrix4(b.matrix);
    const lands = ramp(0.35, DONE.down, u);
    plant(m.model, i, lerp(_v.x - leg.rest.x, leg.rest.x * (wide - 1), lands), max(0, lerp(_v.y - leg.rest.y, 0, lands)) + max(0, kick) * 0.12, lerp(_v.z - leg.rest.z, leg.rest.z * (wide * 0.9 - 1), lands));
    p.toes[i].rotation.x = 0.8 * (1 - lands);
  });
  /* Her crown slides off, and goes a little way by itself. */
  const off = ramp(...DONE.crown, u);
  const [cx, cy, cz] = VESS.crown;
  if (off > 0) {
    p.head.updateMatrix();
    _n.multiplyMatrices(b.matrix, p.head.matrix);
    _v.set(cx, cy, cz).multiplyScalar(U).applyMatrix4(_n);
    const hop = sin(min(1, off * 1.6) * PI) * 3;
    _w.set(side * 15 * U, 3.8 * U, 25 * U);
    _v.set(lerp(_v.x, _w.x, off), lerp(_v.y, _w.y, ramp(0.1, 0.75, off)) + hop * U, lerp(_v.z, _w.z, off));
    _q.copy(b.quaternion).multiply(p.head.quaternion).slerp(_r.setFromEuler(_e.set(0.1, side * 2.4 * off, side * -0.24, 'YXZ')), off);
    _m.compose(_v, _q, _s.setScalar(1)).premultiply(_n.invert()).decompose(p.crown.position, p.crown.quaternion, _s);
  } else p.crown.position.set(cx * U, cy * U, cz * U);
  B.threw = null;
  crowned(m.model, m, null);
  for (const o of [p.drops, p.combs, p.words]) o.visible = false;
  const fell = settles(m, u, side);
  m.model.fire.color.setScalar(lerp(1.3, 0.34, ramp(0.8, 2.4, u)));
  return { fell, quiet: u >= DONE.stops, last: u >= DONE.last[1] };
}
/** Where on her, or on the floor beside her, something that comes straight down on (x, z) stops, in metres of the model. */
function topOf(m, x, z) {
  const { root, parts: p } = m.model;
  let y = 0;
  const round = (g, at, r) => {
    placeOf(g, root, _n);
    _w.set(...at).multiplyScalar(U).applyMatrix4(_n);
    const d = hypot(x - _w.x, z - _w.z);
    if (d < r * U) y = max(y, _w.y + Math.sqrt((r * U) ** 2 - d * d));
  };
  round(p.body, [0, 0.6, 0], 8.6);
  round(p.head, [0, 2, 1.6], 7);
  [6.6, 8.4, 8, 6.2].forEach((r, i) => round(p.tail[i + 1], [0, 0, -VESS.links[i + 1] / 2], r));
  return y;
}
/** Her pages come down on her, each in its turn, from one side to the other as paper does. How many of them are down. */
function settles(m, u, side) {
  const { pages: o, blank } = m.model.parts;
  o.visible = u > DONE.pages[0];
  blank.visible = u > DONE.last[0];
  if (!o.visible) return 0;
  const R = monsterDice(m, 'last');
  let fell = 0;
  const { body, head, tail } = m.model.parts;
  const lies = [head, body, tail[2], tail[3], tail[4]].map((g) => { const { elements: e } = placeOf(g, m.model.root, _n); return [e[12], e[14]]; });
  const lay = (f, x, z, r1, r2, high) => {
    const swings = (1 - f) * (0.5 + 0.5 * r1);
    const w = f * (7 + 3 * r2) + r1 * TAU;
    const y = topOf(m, x, z) + 0.035;
    _v.set(x + sin(w) * swings * 0.7, lerp(y + high, y, f), z + cos(w) * swings * 0.4);
    _q.setFromEuler(_e.set(lerp(cos(w) * 0.7, 0.12 * (r2 - 0.5), ramp(0.7, 1, f)), r2 * TAU, lerp(sin(w) * 0.8, 0.12 * (r1 - 0.5), ramp(0.7, 1, f)), 'YXZ'));
  };
  for (let i = 0; i < PAGES; i++) {
    const [r1, r2, r3, r4] = [R(), R(), R(), R()];
    const from = lerp(DONE.pages[0], DONE.pages[1] - 0.95, i / (PAGES - 1));
    const f = clamp((u - from) / 0.95, 0, 1);
    if (f >= 1) fell++;
    // Most of them on her: down the length of her, and a little to either side.
    const on = lies[i % lies.length];
    const [out, way] = [0.5 * r4 ** 0.7, r3 * TAU];
    lay(f, on[0] + sin(way) * out, on[1] + cos(way) * out, r1, r2, 3.4);
    o.setMatrixAt(i, _m.compose(_v, _q, _s.setScalar(max(1e-4, 1.25 * ramp(0, 0.12, f)))));
  }
  o.instanceMatrix.needsUpdate = true;
  const f = clamp((u - DONE.last[0]) / (DONE.last[1] - DONE.last[0]), 0, 1);
  lay(f, 0, 0.02, 0.4, 0.02, 2.6);
  blank.position.copy(_v).setY(_v.y + 0.03);
  blank.quaternion.copy(_q);
  blank.scale.setScalar(max(1e-4, 1.7 * ramp(0, 0.12, f)));
  return fell;
}

/* ------------------------------------------------------------ what the game calls (src/entities/greatBossAI.js) ------------------------------------------------------------ */

export const vesskirPose = (skills) => (p, { dt, t, ctx, atk, s, windS, enraged }, m) => {
  poseVesskir(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, act: atk, s: atk ? s : null, wind: windS, rage: !!enraged, skills });
  return { level: true };
};

export function dead(m, dt, c, { safe, sfx, fl }, scale, pal) {
  const o = m.obj;
  const g = m.game;
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  m.model.mat.emissive.setRGB(0, 0, 0);
  const { fell, quiet, last } = stops(m, dt, c.u, c.side || 1);
  const once = (name, when, act) => {
    if (!when || fl[name]) return;
    fl[name] = true;
    safe(act);
  };
  once('bossKnees', c.u >= DONE.down, () => { g.fx.dust(m.x, m.y, m.z, 14, 3, pal.dust); g.shake(0.5); sfx(g, 110, 0.6, 'triangle', 0.16, -60); });
  once('quiet', quiet, () => sfx(g, 190, 1.4, 'sine', 0.06, -150));
  for (let i = 1; i <= 5; i++) once(`page${i}`, fell >= i * 6, () => sfx(g, 900 + i * 40, 0.12, 'triangle', 0.02, -300));
  once('bossFell', last, () => { g.vfx.ring(m.x, m.y + 0.2, m.z, { r0: 1, r1: 5, life: 0.9, color: 0xe8dcc0, thick: 0.12 }); sfx(g, 520, 1.2, 'sine', 0.07, 90); });
  if (c.u > 0.1 && c.u < DONE.down) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'fall', 26)) g.fx.emit(m.x + (R() - 0.5) * scale, m.y + (0.6 + R() * 1.4) * scale, m.z + (R() - 0.5) * scale, (R() - 0.5) * 2, 0.4, (R() - 0.5) * 2, pal.glow[floor(R() * 3)], 0.12, 0.8, -4);
    });
  }
}
