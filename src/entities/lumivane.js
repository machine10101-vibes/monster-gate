import * as THREE from 'three';
import { LUMI, lumivaneForm } from './lumivaneForm.js';
import { hangForm } from './formRig.js';
import { giveFeet } from './footfall.js';
import { crabLegs, plant } from './crabLegs.js';
import { after, bendy, ripple, rippling } from './adrift.js';
import { placeOf } from './fighterMoves.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon } from './beastMoves.js';
import { monsterDice, monsterEvents } from './monsterDice.js';

/**
 * Lumivane, the Gloammoth: how her pieces (src/entities/lumivaneForm.js) hang together, and how she goes. With nobody there she sits on
 * the floor before her lamp with her wings laid open; for a hunter she takes it up in her fore feet and is in the air with it, upright,
 * and all four moons are to be seen. Her blows are the shared area boss's (src/entities/areaBossAI.js), told here as poses in time:
 *
 *   dustveil      her wings shut over her back; and she shakes them open, and all that is in them comes out
 *   moonbeam      back, and the lamp held out before her, and her wings behind it like the dish behind a lamp; and one long beam
 *   scaleshower   two great strokes, up; and seven scales off her wings come down round her, turning, as big as doors
 *   gustwings     up on end, her wings behind her; and both of them at once at whoever is there
 *   lanternburst  she wraps herself round the lamp until nothing of it shows; and opens
 *
 * She does not mean any harm. Left alone she knocks at the glass with her head, gently; or tries it with her tongue; or draws a feeler
 * through her foot; or shivers until she is warm. When she is hurt badly enough the lamp goes out, and she puts in it what light she has
 * herself. Struck down she comes down as a leaf does, and goes the last of the way to the lamp on her feet; it goes out, and the moons on
 * her go out, one after another; and then the small ones come, all of them, and settle on her until she is white.
 */
const U = 0.05;
const TAU = Math.PI * 2;
const { sin, cos, max, min, PI, abs, floor } = Math;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _x = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _n = new THREE.Matrix4();
const NEVER = { test: () => false };

/* ------------------------------------------------------------ putting her together ------------------------------------------------------------ */

export const DUST = 60;
const SCALES = 7;
/** The small ones: some of them are always about the light; the rest come at the end. */
export const WEE = 44;
const ABOUT = 5;
const RAYS = 3;
/** How high the end of a leg is off the floor. */
const ANKLE = 2.8;
/** How far off the floor she keeps herself, over how high she stands on it. */
const ALOFT = 18;
const many = (root, geo, mat, n, box = 0.2) => {
  const o = new THREE.InstancedMesh(geo, mat, n);
  o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 3);
  // (They are no part of how big she is.)
  o.boundingBox = new THREE.Box3(new THREE.Vector3(-box, 0.6, -box), new THREE.Vector3(box, 0.6 + box, box));
  o.userData.sharedGeo = true;
  root.add(o);
  return o;
};
/** Light with nothing in it: what is behind it is seen through it. */
const lightOf = (opacity) => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });

/** How a wing gives, in units of itself (the right one is the left one's mirror): up at the end of it, more and more; its hinder edge up, the further out the more; and what hangs down behind. */
const [LONG, BACK] = LUMI.span;
const gives = (long) => [
  (x, y, z, out) => { const t = abs(x) / long; out[1] = t * t * long; },
  (x, y, z, out) => { out[1] = -z * min(1, abs(x) / long) ** 1.4; },
];
const FORE_BENDS = gives(LONG);
const trails = (z) => max(0, (-z - 18) / (LUMI.tails - 18));
const HIND_BENDS = [
  ...gives(BACK),
  (x, y, z, out) => { const t = trails(z); out[1] = -(t ** 1.5) * 34; out[2] = 0.34 * t * t * 34; },
  ...rippling((x, y, z, out) => { const t = trails(z); out[1] = t * 5; out[0] = Math.sign(x) * t * 1.6; return t * 6; }),
];

export function buildLumivane() {
  const form = lumivaneForm();
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const flame = fire.clone();
  const pale = fire.clone();
  const air = lightOf(0.34);
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const lit = (g, own) => { g.traverse((o) => { if (o.isMesh && o.material === fire) o.material = own; }); return own; };
  const root = new THREE.Group();
  const body = joint(root, LUMI.body, 'body');
  body.rotation.order = 'YXZ';
  const at = ([x, y, z], side) => [x * side, y, z];
  const ruff = joint(body, LUMI.ruff, 'ruff');
  const head = joint(body, LUMI.head, 'head');
  const coil = joint(head, LUMI.tongue, 'coil');
  const straw = joint(head, LUMI.tongue, 'straw');
  const feelers = [1, -1].map((side) => {
    const g = joint(head, at(LUMI.feeler, side), side > 0 ? 'feelerL' : 'feelerR');
    g.rotation.order = 'YXZ';
    return g;
  });
  const tail = [];
  let from = body;
  let p = LUMI.waist;
  LUMI.links.forEach((long, i) => {
    tail.push(from = joint(from, p, `tail${i}`));
    p = [0, 0, -long];
  });
  // Each wing has a light of its own: they do not go out together.
  const wings = ['wing', 'hind'].flatMap((kind) => [1, -1].map((side) => {
    const g = joint(body, at(LUMI[kind], side), `${kind}${side > 0 ? 'L' : 'R'}`);
    const hind = kind === 'hind';
    const cloths = [];
    g.traverse((o) => { if (o.isMesh) cloths.push(bendy(o, U, hind ? HIND_BENDS : FORE_BENDS)); });
    return { g, kind, side, hind, cloths, moon: lit(g, fire.clone()) };
  }));
  const legs = crabLegs(joint, body, { body: LUMI.body, legs: LUMI.legs.map((l) => ({ ...l, on: 'body', lower: l.lower - ANKLE })) });
  for (const l of legs) l.toe.position.y = -(ANKLE - 0.2) * U;
  const lamp = joint(root, [0, 0.3, SITS.lamp], 'lamp');
  lit(lamp, flame);
  // What is not always there.
  const dust = many(root, form.geos.dust.glow, fire, DUST);
  const scales = many(root, form.geos.scale.glow, fire, SCALES);
  const wee = ['weeL', 'weeR'].map((k) => many(root, form.geos[k].glow, pale, WEE));
  const beam = joint(root, [0, 12, 0], 'beam');
  const heart = joint(root, [0, 12, 0], 'beam');
  const halo = joint(root, [0, 1, 0], 'halo');
  const gale = many(root, form.geos.gale.glow, air, RAYS);
  for (const g of [beam, halo]) lit(g, air);
  for (const o of [dust, scales, ...wee, beam, heart, halo, gale]) o.visible = false;
  const model = {
    root, body, head, mat, fire, tris: form.tris,
    parts: {
      body, ruff, head, coil, straw, feelers, tail, wings, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), toes: legs.map((l) => l.toe), lamp, flame, dust, scales, wee, pale, beam, heart, halo, gale, air,
      strikers: wings.slice(0, 2).map((w) => ({ node: w.g, kind: 'blade' })),
      bust: head,
    },
  };
  giveFeet(model, {
    legs: legs.map((l) => ({ hip: l.hip, knee: l.knee, foot: l.foot, bend: 1, wide: 1.3, sole: ANKLE * U, toe: 0.08, heel: 0.03 })),
    lift: 0.14, soft: 0.02, stride: 0.6, stay: [0.68, 0.58], heels: false, roll: 0, round: 0.5, busy: NEVER, air: { test: () => (model.aloft || 0) > 0.3 },
  });
  model.walk.legs.forEach((leg, i) => {
    leg.rest.set(legs[i].rest[0] * U, ANKLE * U, legs[i].rest[1] * U);
    plant(model, i);
  });
  tail.forEach((g, i) => { g.rotation.x = STANDS[i]; });
  feelers.forEach((g, i) => { g.rotation.set(-0.3, 0, (i ? 1 : -1) * 0.1); });
  straw.scale.setScalar(1e-3);
  straw.visible = false;
  wings.forEach((w) => spread(w, { ...SITS, droop: 0.3 }));
  return model;
}

/* ------------------------------------------------------------ how she carries herself ------------------------------------------------------------ */

/** Her tail, joint by joint, as she stands, and as she hangs upright from her wings (below 0 it is bent down under her). */
const STANDS = [0.04, -0.06, -0.06, -0.04];
const HANGS = [-0.34, -0.12, -0.1, -0.06];
const SHARE = [0.3, 0.26, 0.24, 0.2];
/** How she sits: her wings laid open and a little down, as a roof is; and how far before her the lamp is, in units. */
const SITS = { flap: -0.13, sweep: 0.12, twist: 0.02, tip: -0.06, lag: 0, droop: 0.4, lamp: 31 };
/** Where she has the lamp in the air, from the middle of her: before her breast; held out; hugged. And as she walks. */
const HOLDS = { carry: [0, -13, 13.5], out: [0, -8, 24], hug: [0, -13, 8.6], walk: [0, -14, 21] };

/* What she does with herself, in units and radians: up, fwd; pitch (nose down); curl (her tail under her), nod; hold (how much of her wings' own beat is put by), and then flap (up, for each of them), sweep
   (back), tip (the ends of them bent up), lag; offer (the lamp held out), hug (held to her); shake; ruff; hot (how bright it burns), moon (and they). */
const ACTS = {
  dustveil: [
    [-0.55, {}],
    [-0.32, { up: 5, pitch: 0.1, curl: 0.3, nod: 0.2, hold: 1, flap: 1.15, sweep: 0.1, tip: 0.1, hug: 0.6, ruff: 0.5, moon: 0.3 }, 'out'],
    [-0.09, { up: 8, pitch: 0.14, curl: 0.5, nod: 0.3, hold: 1, flap: 1.36, sweep: 0.16, tip: 0.06, shake: 0.5, hug: 1, ruff: 1, moon: 0.7 }],
    [0, { up: 1, pitch: 0.2, curl: -0.1, nod: -0.2, hold: 1, flap: -0.02, sweep: -0.1, tip: -0.24, shake: 1, hug: 0.6, ruff: 1.2, moon: 1 }, 'in'],
    [0.46, { up: 3, pitch: 0.12, nod: -0.1, hold: 1, flap: 0.12, sweep: -0.06, shake: 1, hug: 0.5, ruff: 1, moon: 0.8 }],
    [1.15, {}],
  ],
  moonbeam: [
    [-0.55, {}],
    [-0.34, { up: 5, fwd: -5, pitch: 0.06, curl: 0.2, nod: 0.1, hold: 1, flap: 0.3, sweep: -0.1, tip: 0.1, offer: 0.6, ruff: 0.4, hot: 0.5, moon: 0.5 }, 'out'],
    [-0.08, { up: 6, fwd: -8, pitch: -0.04, curl: 0.4, nod: 0.24, hold: 1, flap: 0.44, sweep: -0.2, tip: 0.16, lag: 0.1, offer: 1, ruff: 0.7, hot: 1, moon: 1 }],
    [0, { up: 5, fwd: -10, pitch: -0.1, curl: 0.5, nod: 0.1, hold: 1, flap: 0.6, sweep: -0.26, tip: 0.26, lag: 0.16, offer: 1, shake: 0.2, ruff: 1, hot: 2, moon: 1.4 }, 'in'],
    [0.5, { up: 5, fwd: -10, pitch: -0.08, curl: 0.4, nod: 0.1, hold: 1, flap: 0.54, sweep: -0.24, tip: 0.2, lag: 0.12, offer: 1, shake: 0.2, ruff: 0.8, hot: 1.7, moon: 1.2 }],
    [1.1, {}],
  ],
  scaleshower: [
    [-0.55, {}],
    [-0.46, { up: -3, hold: 1, flap: 1.1, tip: -0.2, nod: -0.2, hug: 0.3, moon: 0.2 }, 'out'],
    [-0.35, { up: 6, hold: 1, flap: -0.5, tip: 0.34, nod: -0.3, hug: 0.4, ruff: 0.4, moon: 0.5 }, 'in'],
    [-0.23, { up: 4, hold: 1, flap: 1.2, tip: -0.24, nod: -0.4, hug: 0.4, ruff: 0.6, moon: 0.7 }],
    [-0.11, { up: 13, hold: 1, flap: -0.6, tip: 0.4, pitch: -0.1, nod: -0.5, hug: 0.4, ruff: 1, shake: 0.4, moon: 1.2 }, 'in'],
    [0, { up: 12, hold: 1, flap: 0.3, tip: -0.14, nod: 0.3, hug: 0.3, ruff: 0.8, moon: 1.2 }],
    [0.3, { up: 9, hold: 0.7, flap: 0.2, nod: 0.2, ruff: 0.5, moon: 0.7 }],
    [1, {}],
  ],
  gustwings: [
    [-0.55, {}],
    [-0.3, { up: 6, fwd: -6, pitch: -0.24, curl: 0.4, nod: 0.2, hold: 1, flap: 0.9, sweep: 0.2, tip: 0.1, hug: 0.6, ruff: -0.3 }, 'out'],
    [-0.1, { up: 8, fwd: -10, pitch: -0.4, curl: 0.7, nod: 0.3, hold: 1, flap: 1.3, sweep: 0.3, tip: 0.2, lag: 0.2, hug: 1, ruff: -0.5, moon: 0.4 }],
    [0, { up: 5, fwd: 8, pitch: -0.5, curl: 0.5, nod: 0.6, hold: 1, flap: -0.74, sweep: -0.2, tip: 0.5, lag: -0.3, hug: 1, ruff: 1, moon: 0.6 }, 'in'],
    [0.12, { up: 4, fwd: 10, pitch: -0.46, curl: 0.3, nod: 0.6, hold: 1, flap: -1, sweep: -0.24, tip: -0.2, hug: 1, ruff: 0.9, moon: 0.4 }, 'out'],
    [0.42, { up: 3, fwd: 4, pitch: -0.2, nod: 0.3, hold: 0.8, flap: 0.3, hug: 0.4, ruff: 0.3 }],
    [0.95, {}],
  ],
  lanternburst: [
    [-0.55, {}],
    [-0.34, { up: 4, pitch: 0.04, curl: 0.8, nod: 0.7, hold: 1, flap: -0.66, sweep: -0.2, tip: -0.3, hug: 1, ruff: -0.3, hot: 0.4 }, 'out'],
    [-0.08, { up: 7, pitch: 0.1, curl: 1.3, nod: 1, hold: 1, flap: -1.16, sweep: -0.26, tip: -0.5, hug: 1, shake: 0.3, ruff: -0.4, hot: 1.2 }],
    [0, { up: 11, pitch: -0.2, curl: -0.2, nod: -0.5, hold: 1, flap: 0.5, sweep: 0, tip: 0.3, offer: 0.6, ruff: 1.2, hot: 2.4, moon: 1.4 }, 'in'],
    [0.36, { up: 9, pitch: -0.14, nod: -0.4, hold: 1, flap: 0.4, tip: 0.1, offer: 0.5, ruff: 0.9, hot: 1.6, moon: 1 }],
    [1.05, {}],
  ],
};

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

const EVERY = 12;
const KNOCKS = 1;
const TASTES = 2;
const COMBS = 3;
const SHIVERS = 4;
/** When her head is against the glass, by how far through it she is; when her tongue is out; and when she shivers, and then shows them all. */
export const RAPS = [0.26, 0.36, 0.56, 0.64];
const SIP = [0.16, 0.3, 0.66, 0.78];
const WARM = [0.1, 0.56, 0.62, 0.8];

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

/** Puts a wing: `flap` up, `sweep` back, `twist` its front edge down; `tip` the end of it bent up, `lag` its hinder edge; `droop` how its tail hangs, and that is all it does with nothing under it. */
function spread({ g, side, hind, cloths }, { flap, sweep, twist, tip, lag, droop = 0, wave = 0, w = 0 }) {
  g.rotation.set(twist, side * sweep, side * flap, 'ZYX');
  for (const c of cloths) {
    const to = c.morphTargetInfluences;
    to[0] = tip;
    to[1] = lag;
    if (hind) {
      to[2] = droop;
      ripple(c, 3, wave, w);
    }
  }
}
/** Where the point (x, z) of a wing is, bent as it is now, in units of the joint it hangs on: into `out`. */
function onWing({ side, hind, cloths }, x, z, out) {
  const to = cloths[0].morphTargetInfluences;
  const at = [x, 0, z];
  const go = [0, 0, 0];
  (hind ? HIND_BENDS : FORE_BENDS).forEach((bend, i) => {
    go[0] = go[1] = go[2] = 0;
    bend(x, 0, z, go);
    for (let j = 0; j < 3; j++) at[j] += go[j] * (to[i] || 0);
  });
  return out.set(at[0] * side, at[1], at[2]);
}
/** What of a wing would be the first through the floor: along the front of it and the back, and the end of its tail. */
const LOWEST = [[[50, 11], [46, -4], [36, -9], [24, 12], [22, -8]], [[30, -9], [24, -22], [14, -26], [22, -34], [17, -36], [27, -46], [19, -45], [25, -51.6], [21, -50.6]]];
/** How far the lowest of it is off the floor, in units. (`b` her body, as it is this frame.) */
function clearOf(wing, b, floorY) {
  wing.g.updateMatrix();
  _n.multiplyMatrices(b.matrix, wing.g.matrix);
  let low = 99;
  for (const [x, z] of LOWEST[wing.hind ? 1 : 0]) low = min(low, onWing(wing, x, z, _v).multiplyScalar(U).applyMatrix4(_n).y / U - floorY);
  return low;
}

/** A wing that would be in the floor bends its tail up, and then is held up, as far as either will help; what is still wanting is given back: how far off it is. */
const SPARE = 0.7;
function stops(wing, b, floorY) {
  const { hind, now: at } = wing;
  let over = clearOf(wing, b, floorY);
  for (let k = 0; hind && k < 8 && over < SPARE; k++) {
    at.droop -= 0.08;
    spread(wing, at);
    const next = clearOf(wing, b, floorY);
    if (next < over + 0.05) break;
    over = next;
  }
  const from = at.flap;
  for (let k = 0; k < 6 && over < SPARE && at.flap < from + 0.5; k++) {
    at.flap += clamp((SPARE + 0.1 - over) / (hind ? 26 : 44), 0.004, 0.2);
    spread(wing, at);
    over = clearOf(wing, b, floorY);
  }
  return over;
}

/* ------------------------------------------------------------ every frame ------------------------------------------------------------ */

/** Where her feet hang, from the middle of her, when there is nothing under them. Left; front to back. */
const DANGLE = [[5, -14, 6], [7.6, -17, 0], [6, -19, -4]];

/** Her pose this frame. `act` the blow she is about, `s` seconds from its landing, `wind` how long she winds up; `rage` whether the lamp has gone out. */
export function poseLumivane(m, dt, { t, hk = 0, look = 0, act = null, s = null, wind = 0.55, rage = false, skills = null }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.lumi ||= { does: 0, calm: 1, air: null, P: {}, rage: 0, on: {}, whole: true, seen: 0, now: 0, beat: 0, held: null, rock: 0, warm: 0, at: [0, 0, 0] });
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const C = carriage(m, dt, { t, look, breaths: 1.2, every: 4.2, spring: 0.4 });
  const { pace, run } = C;
  if (B.air == null) B.air = calm ? 0 : 1;
  B.now += dt;
  const { now } = B;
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
  B.s = keys ? s : null;
  const v = (k) => P[k] || 0;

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
  const [knocks, tastes, combs, shivers] = [KNOCKS, TASTES, COMBS, SHIVERS].map(own);
  B.into = G.into;
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, calm ? 1.8 : 7);
  B.rage += ((rage ? 1 : 0) - B.rage) * soon(dt, 3);
  const quick = soon(dt, keys ? 34 : 9);

  /* On the floor, or off it. */
  B.air = calm ? max(0, B.air - dt * 0.9) : min(1, B.air + dt * 2.2);
  const air = ramp(0, 1, B.air);
  m.model.aloft = B.air;
  const turnBy = clamp(m.yawRate || 0, -3, 3);
  const shake = v('shake') * sin(now * 83) * 0.35;

  /* The stroke of her wings: slow, all the way, and it carries her up and lets her down again. */
  const goes = run * pace;
  B.beat += dt * TAU * (1.25 + 0.75 * goes + 0.3 * B.rage);
  const own1 = air * (1 - v('hold'));
  const stroke = sin(B.beat);
  const lifts = cos(B.beat);
  // She does not go straight, either.
  const drift = [sin(now * 0.9) * 2.6 + sin(now * 2.1 + 1) * 1, sin(now * 1.3 + 2) * 1.4].map((d) => d * air * (keys ? 0.3 : 1));

  /* Her body. */
  root.rotation.y = 0;
  const b = p.body;
  const raps = knocks ? RAPS.reduce((n, at) => max(n, 1 - ramp(0, 0.04, abs(G.into - at))), 0) : 0;
  const high = LUMI.body[1] + (ALOFT + v('up') - 2.4 * stroke * own1 + drift[1]) * air + (C.rise / U) * 0.5 * (1 - air) + 0.3 * C.breath - 1.2 * (knocks + tastes) + 0.8 * shivers;
  const pitch = lerp(C.pitch * 0.4, -0.52 + 0.42 * goes * (keys ? 0 : 1) + 0.06 * lifts * own1, air) + v('pitch') - 0.2 * hk + 0.1 * tastes + 0.08 * knocks;
  const fwd = v('fwd') - 5 * hk + knocks * (10.4 * raps - 2) + 4 * tastes;
  b.position.x += ((drift[0] + shake) * U - b.position.x) * quick;
  b.position.y += ((high + 2 * hk * air) * U - b.position.y) * quick;
  b.position.z += (fwd * U - b.position.z) * quick;
  ease(b, pitch, C.yaw0 * 0.5 * (1 - air) + 0.05 * drift[0] * air * 0.3, (-0.12 * turnBy - 0.03 * drift[0]) * air + C.roll * 0.5 * (1 - air), quick);

  /* Her tail: it hangs from her, and she bends it under. */
  const swing = after(B.on, 'tail', clamp(-turnBy * 0.14 - 0.02 * drift[0], -0.5, 0.5), 30, 5, dt);
  const jolt = after(B.on, 'jolt', -0.12 * hk + 0.05 * lifts * own1, 50, 6, dt);
  p.tail.forEach((g, i) => {
    ease(g, lerp(STANDS[i], HANGS[i] + (i ? 0 : 0.2 * goes), air) - SHARE[i] * (v('curl') + 0.2 * shivers) + jolt * (0.6 + 0.3 * i) + 0.02 * sin(now * 1.4 - i * 0.8), swing * (0.6 + 0.24 * i) + sin(C.a - i * 0.8) * 0.04 * pace * (1 - air), 0, soon(dt, keys ? 26 - i * 3 : 9 - i));
    const [x, y, z] = i ? [0, 0, -LUMI.links[i - 1]] : LUMI.waist;
    g.position.set(x * U, y * U, (z - (i ? 0.3 + 0.3 * C.breath : 0)) * U);
  });

  /* Her head: on the light, whatever the rest of her is about; or on whoever is there. */
  const nod = v('nod') - pitch * 0.8 + 0.12 * air - C.high * 0.16 * B.calm + 0.1 * tastes + 0.24 * knocks + 0.18 * raps * knocks - 0.3 * hk + 0.3 * combs;
  const turn = (calm ? C.yaw * 0.7 : clamp(look, -0.7, 0.7)) * (1 - max(knocks, tastes, combs * 0.7));
  ease(p.head, nod, turn, C.tilt * B.calm + 0.26 * combs, soon(dt, keys ? 40 : knocks ? 18 : 8));
  ease(p.ruff, clamp(0.16 * v('ruff') + 0.1 * (1 - B.calm) + 0.3 * hk, -0.3, 0.4) + 0.02 * sin(now * 31) * max(shivers, v('shake')), 0, 0, soon(dt, 14));
  const stands = 1 + 0.12 * clamp(v('ruff') + 0.6 * hk + 0.3 * shivers, -0.6, 1.3);
  p.ruff.scale.x += (stands - p.ruff.scale.x) * soon(dt, 14);
  p.ruff.scale.y = p.ruff.scale.x;
  p.feelers.forEach((g, i) => {
    const side = i ? -1 : 1;
    const wave = sin(now * 1.3 + i * 2.2) * 0.07 + C.ears[i] * 0.2;
    const blown = 0.3 * goes * air + 0.1 * lifts * own1 - 0.3 * v('ruff') * 0.4;
    const mine = i ? 0 : combs;
    // To the light, both of them, whenever she is near it.
    ease(g, lerp(-0.34 + wave - blown + 0.5 * (knocks + tastes) + jolt, 1.2 + 0.1 * sin(now * 2.2), mine), side * 0.16 * (1 - mine), side * lerp(-0.1 + 0.05 * sin(now * 0.9 + i), 0.3, mine), soon(dt, 10));
  });
  const sips = tastes * ramp(SIP[0], SIP[1], G.into) * (1 - ramp(SIP[2], SIP[3], G.into));
  p.coil.scale.setScalar(1 - 0.8 * sips);
  p.coil.rotation.x = -sips * 5;
  p.straw.visible = sips > 0.02;
  b.updateMatrix();

  /* The lamp: on the floor before her; or with her. */
  const low = ((W.drop || 0) / (m.baseScale || 1)) / U;
  const takes = calm ? (pace > 0.08 ? 1 : 0) : 1;
  B.held = B.held == null ? takes : B.held + clamp(takes - B.held, -dt * 2, dt * 2.6);
  const held = ramp(0, 1, B.held);
  const byWalk = HOLDS.walk;
  const place = [0, 1, 2].map((k) => {
    const carried = lerp(byWalk[k], HOLDS.carry[k], air);
    return carried + (HOLDS.out[k] - carried) * v('offer') + (HOLDS.hug[k] - carried) * v('hug') * (1 - v('offer'));
  });
  const [bx, by, bz] = [b.position.x / U, b.position.y / U, b.position.z / U];
  const sways = after(B.on, 'lamp', clamp(-0.06 * drift[0] - turnBy * 0.1, -0.4, 0.4), 40, 4, dt);
  const rocks = after(B.on, 'rock', raps * 0.16, 200, 9, dt);
  const to = [lerp(0, bx + place[0], held), lerp(low + 0.3, max(low + 0.3, by + place[1]), held) + 3 * sin(held * PI) * (calm ? 0 : 1), lerp(SITS.lamp, bz + place[2], held)];
  const kept = soon(dt, held < 1 ? 24 : 40);
  p.lamp.visible = true;
  to.forEach((n, k) => { B.at[k] = B.lampSet ? B.at[k] + (n - B.at[k]) * kept : n; });
  B.lampSet = true;
  p.lamp.position.set(B.at[0] * U, B.at[1] * U, B.at[2] * U);
  // (It rocks on the far edge of its foot, and a thing that is tipped is still on the floor.)
  p.lamp.position.y += (1 - held) * abs(sin(rocks)) * 5.2 * U;
  p.lamp.rotation.set(rocks * (1 - held) + 0.1 * goes * held, 0, sways * held);
  _x.copy(p.lamp.position).add(_w.set(0, LUMI.lamp.light * U, 0));

  /* Her wings. */
  const shiver = max(shivers * ramp(WARM[0], WARM[0] + 0.06, G.into) * (1 - ramp(WARM[1], WARM[2], G.into)), 0);
  const shows = shivers * ramp(WARM[2], WARM[2] + 0.07, G.into) * (1 - ramp(WARM[3] - 0.04, WARM[3] + 0.04, G.into));
  const slow = sin(now * 0.7);
  let short = 99;
  p.wings.forEach((w, i) => {
    const { hind, side } = w;
    const late = hind ? 0.42 : 0;
    const f = sin(B.beat - late);
    const g = cos(B.beat - late);
    const lift = hind ? -0.07 : 0;
    // As she sits; as she beats; and as she holds them for what she is about.
    const sit = { flap: SITS.flap + lift * 0.6 + 0.05 * slow + 0.9 * shows + 0.2 * hk + 0.05 * shiver * sin(now * 47 + i), sweep: SITS.sweep * (hind ? 0.5 : 1) + 0.03 * shiver * cos(now * 47), twist: 0.02, tip: SITS.tip - 0.03 * slow, lag: 0 };
    const fly = { flap: 0.24 + 0.66 * f + lift, sweep: (hind ? 0.04 : 0.02) + 0.12 * g + 0.2 * goes, twist: 0.1 + 0.26 * g, tip: -0.3 * g, lag: -0.16 * g };
    const hold = { flap: v('flap') + lift * (1 + 0.5 * v('flap')) + 0.05 * v('shake') * sin(now * 71 + i * 1.3), sweep: v('sweep') * (hind ? 0.6 : 1) + 0.05 * v('shake') * cos(now * 71 + i), twist: 0.04 * v('shake') * sin(now * 63 + i), tip: v('tip'), lag: v('lag') };
    const now1 = (w.now ||= { ...sit });
    for (const k in sit) {
      const n = lerp(sit[k], lerp(fly[k], hold[k], min(1, v('hold'))), air);
      now1[k] += (n - now1[k]) * soon(dt, keys ? 38 : air > 0.5 ? 26 : 12);
    }
    const flies = max(air, 0);
    now1.droop = after(B.on, `droop${i}`, hind ? lerp(0.46, 0.5 - 0.36 * goes - 0.2 * lifts * own1, flies) : 0, 26, 5, dt);
    now1.wave = hind ? lerp(0.12, 0.5 + 0.4 * goes, flies) + 0.3 * shiver + 0.4 * v('shake') : 0;
    now1.w = -now * (2.4 + 2.4 * flies) + side;
    spread(w, now1);
    // However low she is, a wing does not go through the floor: its tail lies along it, and the rest of it stops short.
    short = min(short, stops(w, b, low));
  });
  // And if that is not enough, she is higher; and for the end of her tail.
  placeOf(p.tail[3], root, _n);
  short = min(short, _v.set(0, -2, -12.6).multiplyScalar(U).applyMatrix4(_n).y / U - low);
  if (short < SPARE) {
    b.position.y += (SPARE - short) * U;
    b.updateMatrix();
  }

  /* Her legs: under her on the floor; or hanging; and the first pair has the lamp. */
  const trail = after(B.on, 'legs', clamp(-0.8 * goes + 0.05 * lifts * own1, -1, 1), 30, 5, dt);
  const slung = after(B.on, 'slung', clamp(turnBy * 0.2 - 0.05 * drift[0], -1, 1), 26, 5, dt);
  W.legs.forEach((leg, i) => {
    const [n, side] = [i >> 1, i & 1 ? -1 : 1];
    const [dx, dy, dz] = DANGLE[n];
    leg.held = 0;
    let up = air;
    // (Straight down from her, and not along her: she is upright.)
    _v.set(side * dx + slung * 3 + bx + 0.5 * sin(now * 1.7 + i), by + dy + 0.6 * cos(now * 1.5 + i * 1.4), bz + dz + trail * 8 + (n - 1) * 1.6 + 0.6 * sin(now * 1.2 + i * 2)).multiplyScalar(U);
    const grips = n ? 0 : held;
    const cleans = !n && side > 0 && !grips ? combs : 0;
    if (grips > 0) {
      const [gx, gy] = LUMI.lamp.grip;
      _w.set(side * gx, gy, -1).multiplyScalar(U).applyQuaternion(p.lamp.quaternion).add(p.lamp.position);
      _v.copy(_w);
      up = max(grips, 0);
    } else if (cleans > 0) {
      const k = 0.5 + 0.5 * cos(now * 2.2);
      placeOf(p.feelers[0], root, _n);
      _v.set(3 * k * U, lerp(4, 17, k) * U, 0.6 * U).applyMatrix4(_n);
      up = cleans;
    }
    if (up > 0.001) {
      const { rest } = leg;
      leg.held = air > 0.3 ? 0 : up;
      const lift = min(1, up * (1 + 0.3 * (1 - up)));
      plant(m.model, i, (_v.x - rest.x) * lift, max(low * U, _v.y - rest.y) * lift, (_v.z - rest.z) * lift);
      if (air > 0.001) p.toes[i].rotation.x = 0.9 * air * (grips ? -0.4 : 1);
    } else plant(m.model, i);
  });

  /* What burns. The lamp gutters, as a lamp does; and when she is roused it has gone out, and it is her own light in it. */
  const gutter = 0.94 + 0.05 * sin(now * 11) + 0.04 * sin(now * 17.3 + 1) - 0.4 * raps;
  const out = ramp(0.1, 0.5, B.rage) * (1 - ramp(0.5, 0.98, B.rage));
  const oil = (gutter * (0.86 + 0.5 * v('hot') + 0.2 * sips)) * (1 - ramp(0.1, 0.5, B.rage));
  const her = ramp(0.5, 0.98, B.rage) * (0.7 + 0.12 * sin(now * 5) + 0.6 * v('hot'));
  if (sips > 0.02) {
    // Straight to the light, wherever her head is; and up and down the glass.
    placeOf(p.head, root, _n).invert();
    _v.copy(_x).setZ(_x.z - 3.6 * U).setY(_x.y + 1.6 * U * sin(now * 1.9)).applyMatrix4(_n).sub(p.straw.position);
    p.straw.quaternion.setFromUnitVectors(_w.set(0, 0, 1), _s.copy(_v).normalize());
    p.straw.scale.z = max(1e-3, (sips * _v.length()) / (LUMI.straw * U));
  }
  p.flame.color.setRGB(0.05 + oil + 0.34 * her, 0.04 + oil + 0.76 * her, 0.04 + oil + 2.6 * her);
  const moons = 0.72 + 0.08 * sin(now * 1.1) + 0.14 * (1 - B.calm) + 0.4 * B.rage + 0.5 * v('moon') + 0.4 * hk + 0.3 * shows - 0.5 * out;
  p.wings.forEach((w, i) => {
    w.lit = (w.lit ?? moons) + (moons - (w.lit ?? moons)) * soon(dt, 14 - i * 2);
    w.moon.color.setScalar(w.lit);
  });
  m.model.fire.color.setScalar(0.92 + 0.2 * v('moon'));

  /* And what there is about her. */
  dusts(m, act, s, wind, whole, skills, { shiver, now });
  showers(m, act, s, wind, whole, skills?.scaleshower);
  shines(m, act, s, whole, skills?.moonbeam);
  bursts(m, act, s, whole, skills?.lanternburst);
  blows(m, act, s, whole, skills?.gustwings);
  about(m, now, B.rage, B.calm);
}

const NOTHING = new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4);
/** The dust of her wings: out of them all at once, on every side, as far as the mark; before them down the wind; or a little, as she shivers. */
function dusts(m, act, s, wind, whole, skills, { shiver, now }) {
  const o = m.model.parts.dust;
  const veil = act === 'dustveil' && whole > 0.5 && s > -0.34 * (wind / 0.55) && s < 1.5 ? skills?.dustveil : null;
  const gust = act === 'gustwings' && whole > 0.5 && s > -0.04 && s < 0.9 ? skills?.gustwings : null;
  o.visible = !!m.obj && (!!veil || !!gust || shiver > 0.02);
  if (!o.visible) return;
  const at = m.windAt || m;
  const yaw = at.yaw ?? m.yaw;
  const R = monsterDice(m, 'dust');
  for (let i = 0; i < DUST; i++) {
    const [r1, r2, r3, r4] = [R(), R(), R(), R()];
    let size = 0;
    if (veil) {
      // Shaken loose; and then out, fast, and slower; and then it only falls.
      const h = max(0, s);
      const goes = 1 - Math.exp(-h * (4 + 3 * r3));
      const a = r1 * TAU + 0.3 * goes;
      const r = lerp(1 + 2 * r2, veil.r * (0.28 + 0.7 * Math.sqrt(r2)), goes);
      const top = 2.6 + 2.6 * r3;
      const y = max(0.18, top + 1.2 * r4 * sin(min(1, h * 2) * PI) - (0.5 + 1.8 * r4) * h * h * 1.4 - (s < 0 ? 0 : 0.8 * h));
      fromWorld(m, at.x + sin(a) * r, at.z + cos(a) * r, y, _v);
      size = (1 + 1.1 * r4) * ramp(-0.3, 0, s) * (1 - ramp(0.8, 1.5, s + 0.3 * r2));
    } else if (gust) {
      const h = max(0, s);
      const goes = 1 - Math.exp(-h * (4.4 + 3 * r3));
      const across = (r1 - 0.5) * gust.w * lerp(0.7, 1, goes);
      const ahead = lerp(1.5, gust.l * (0.4 + 0.6 * r2), goes);
      fromWorld(m, at.x + sin(yaw) * ahead + cos(yaw) * across, at.z + cos(yaw) * ahead - sin(yaw) * across, 0.5 + 2.6 * r4 * (1 - 0.6 * goes) + 0.3 * sin(h * 9 + r3 * 9), _v);
      size = (0.8 + r4) * (1 - ramp(0.4, 0.9, h));
    } else {
      // Down off them, and out before it is on the floor.
      const f = (now * (0.24 + 0.16 * r3) + r4) % 1;
      const k = m.obj.scale.x || 1;
      const a = r1 * TAU;
      fromWorld(m, m.x + sin(a) * (0.6 + 2 * r2) * k, m.z + cos(a) * (0.4 + 1.2 * r2) * k - 0.2, lerp(0.86, 0.1, f) * k, _v);
      size = 0.9 * shiver * sin(f * PI);
    }
    _q.setFromEuler(_e.set((s ?? now) * (3 + 4 * r3) + r1 * 9, r2 * TAU + now * 2, r4 * 6));
    o.setMatrixAt(i, _m.compose(_v, _q, _s.setScalar(max(1e-4, size))));
  }
  o.instanceMatrix.needsUpdate = true;
}

/** Seven scales, off her wings and up at the second stroke, and round and round and down, each on its own mark. */
const FALL = { from: -0.24, gone: [0.12, 0.5] };
function showers(m, act, s, wind, whole, skill) {
  const o = m.model.parts.scales;
  const k = wind / 0.55;
  o.visible = act === 'scaleshower' && !!m.obj && whole > 0.5 && !!skill && s > FALL.from * k && s < FALL.gone[1];
  if (!o.visible) return;
  const at = m.windAt || m;
  const yaw = at.yaw ?? m.yaw;
  const R = monsterDice(m, 'scale');
  const big = m.obj.scale.x || 1;
  for (let i = 0; i < SCALES; i++) {
    const [r1, r2] = [R(), R()];
    const a = yaw + (i * TAU) / skill.n;
    const f = clamp((s - FALL.from * k) / (-FALL.from * k), 0, 1);
    // As a leaf comes down: to and fro, less and less, and flat on the floor at the end of it.
    const w = f * (9 + 2 * r1) + r2 * TAU;
    const free = (1 - f) * 1.4;
    const r = lerp(1.6, skill.out, ramp(0, 0.6, f));
    fromWorld(m, at.x + sin(a) * r + sin(w) * free, at.z + cos(a) * r + cos(w) * free, lerp(6.4 + 1.6 * r1, 0.1, f ** 1.5) + 2.2 * sin(ramp(0, 0.5, f) * PI) + 0.02, _v);
    const tip = (1 - ramp(0.7, 1, f)) * 0.8;
    _q.setFromEuler(_e.set(tip * sin(w), a - (m.obj.rotation.y || 0) + w * (1 - ramp(0.8, 1, f)) * 0.3, tip * cos(w), 'YXZ'));
    // (`r` of the mark is as long as half of it.)
    const size = ((2 * skill.r) / (20 * U * big)) * ramp(0, 0.2, f) * (0.72 + 0.28 * ramp(-0.05, 0.05, s)) * (1 - ramp(...FALL.gone, s));
    // Tipped, the low side of it is still over the floor.
    const reach = 10 * U * size * max(abs(sin(tip * sin(w))), 0.7 * abs(sin(tip * cos(w))));
    const least = fromWorld(m, at.x, at.z, 0.12, _w).y + reach;
    _v.y = max(_v.y, least);
    o.setMatrixAt(i, _m.compose(_v, _q, _s.set(size, max(size, 1e-4), size).addScalar(1e-4)));
  }
  o.instanceMatrix.needsUpdate = true;
}

/** The beam: from the lamp to the end of the mark; as wide as the mark is where it ends. */
const SHINES = { from: -0.02, full: 0.05, dims: [0.5, 0.74] };
function shines(m, act, s, whole, skill) {
  const { beam, heart, air } = m.model.parts;
  const on = act === 'moonbeam' && !!m.obj && whole > 0.5 && !!skill && s > SHINES.from && s < SHINES.dims[1];
  beam.visible = heart.visible = on;
  if (!on) return;
  const at = m.windAt || m;
  const yaw = at.yaw ?? m.yaw;
  const big = m.obj.scale.x || 1;
  fromWorld(m, at.x + sin(yaw) * skill.l, at.z + cos(yaw) * skill.l, 1.6, _v).sub(_x);
  const long = _v.length();
  const goes = ramp(SHINES.from, SHINES.full, s);
  const wide = (1 - ramp(...SHINES.dims, s)) * (1 + 0.05 * sin(s * 70));
  _q.setFromUnitVectors(_w.set(0, 0, 1), _v.normalize());
  for (const [g, w] of [[beam, skill.w / 2 / (4.9 * U * big)], [heart, 0.36]]) {
    g.position.copy(_x);
    g.quaternion.copy(_q);
    g.scale.set(max(1e-4, w * wide), max(1e-4, w * wide * 0.62), max(1e-4, (long / (40 * U)) * goes));
  }
  heart.scale.x *= 0.7;
  heart.scale.y = heart.scale.x;
  air.color.setScalar(1.1);
}

/** A hoop of light, along the floor, from where it begins to where it stops. */
export const FLARE = { over: 0.42, dims: [0.2, 0.55] };
function bursts(m, act, s, whole, skill) {
  const { halo, air } = m.model.parts;
  halo.visible = act === 'lanternburst' && !!m.obj && whole > 0.5 && !!skill && s >= 0 && s < FLARE.dims[1];
  if (!halo.visible) return;
  const at = m.windAt || m;
  const k = 1 - (1 - clamp(s / FLARE.over, 0, 1)) ** 2;
  const r = lerp(skill.r0, skill.r - 0.4, k) / (20 * U * (m.obj.scale.x || 1));
  fromWorld(m, at.x, at.z, 0.06, halo.position);
  halo.scale.set(r, 4.6 * (1 - ramp(...FLARE.dims, s)) + 1e-4, r);
  halo.rotation.y = s * 0.8;
  air.color.setScalar(1.1 * (1 - 0.5 * ramp(...FLARE.dims, s)));
}

/** The wind of her wings: three fronts of it, one behind another. */
function blows(m, act, s, whole, skill) {
  const { gale: o, air } = m.model.parts;
  o.visible = act === 'gustwings' && !!m.obj && whole > 0.5 && !!skill && s > -0.03 && s < 0.66;
  if (!o.visible) return;
  const at = m.windAt || m;
  const yaw = at.yaw ?? m.yaw;
  const big = m.obj.scale.x || 1;
  for (let i = 0; i < RAYS; i++) {
    const f = clamp((s + 0.03 - i * 0.09) / 0.42, 0, 1);
    const far = lerp(1.6, skill.l - 0.3 - i * 0.7, 1 - (1 - f) ** 2);
    // As wide as the mark by the time that it is across it.
    const wide = lerp(0.4, 1, ramp(0, 0.7, f)) * (skill.w / 2 - 0.2) / (18.6 * U * big);
    const deep = wide * 0.5;
    const back = far - 20 * U * big * deep;
    fromWorld(m, at.x + sin(yaw) * back, at.z + cos(yaw) * back, 0.08, _v);
    _q.setFromEuler(_e.set(0, yaw - (m.obj.rotation.y || 0), 0));
    const high = sin(f * PI) * (1.2 - 0.2 * i);
    o.setMatrixAt(i, f > 0 && f < 1 ? _m.compose(_v, _q, _s.set(wide, max(1e-4, high), max(1e-4, deep))) : NOTHING);
  }
  o.instanceMatrix.needsUpdate = true;
  air.color.setScalar(0.9);
}

/** One of the small ones at `_v`, facing `yaw`, its wings `open` 0 (shut over its back) to 1. */
function small(m, i, yaw, open, size, tip = 0, roll = 0) {
  const lift = (1 - open) * 1.4;
  [1, -1].forEach((side, k) => {
    _q.setFromEuler(_e.set(tip, yaw, roll, 'YXZ')).multiply(_r.setFromEuler(_e.set(0, 0, side * lift)));
    m.model.parts.wee[k].setMatrixAt(i, _m.compose(_v, _q, _s.setScalar(max(1e-4, size))));
  });
}
/** A few of them, always, round and round the lamp; and when that is out, round her. */
function about(m, now, rage, calm) {
  const { wee } = m.model.parts;
  for (const o of wee) o.visible = !!m.obj;
  if (!m.obj) return;
  const R = monsterDice(m, 'wee');
  for (let i = 0; i < WEE; i++) {
    if (i >= ABOUT) { for (const o of wee) o.setMatrixAt(i, NOTHING); continue; }
    const [r1, r2, r3, r4] = [R(), R(), R(), R()];
    const way = (r3 > 0.5 ? 1 : -1) * now * (1.1 + 0.8 * r2) + r1 * TAU;
    const r = lerp(0.42 + 0.22 * r2, 0.8 + 0.3 * r2, rage) * (1 + 0.24 * sin(now * (1.7 + r4) + r1 * 9));
    _v.set(_x.x + sin(way) * r, max(0.08, _x.y + 0.16 + 0.3 * (r4 - 0.3) + 0.12 * sin(now * (2.3 + r3) + r2 * 9)), _x.z + cos(way) * r);
    small(m, i, way + (r3 > 0.5 ? PI / 2 : -PI / 2), 0.5 + 0.5 * sin(now * (21 + 5 * r2) + r1 * 9), 0.3 + 0.08 * r4, -0.3, (r3 > 0.5 ? -1 : 1) * 0.4);
  }
  for (const o of wee) o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ her end ------------------------------------------------------------ */

/** Seconds after she is struck down: the lamp is on the floor; and she is; she has got to it; it goes out; the moons on her, one by one; the small ones come; and she goes. */
export const DONE = { drops: [0.2, 0.62], down: 1.5, creeps: [1.65, 2.5], out: 2.75, moons: [2.95, 3.15, 3.35, 3.55], come: [3, 4.7], gone: 5.4 };
/** Where the lamp ends up, on its side, and which way it lies. */
const ROLLED = { x: 5, z: 25, lies: 1.36 };
export function settles(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.lumi ||= { on: {}, at: [0, 0, SITS.lamp], now: 0 });
  const k = soon(dt, 14);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  B.now = (B.now || 0) + dt;
  const b = p.body;
  const from = (B.from ??= { y: b.position.y / U, z: b.position.z / U, lamp: [...B.at], up: B.at[1] > 1 });
  const flying = from.y > 24;
  const cry = ramp(0, 0.14, u) * (1 - ramp(0.4, 0.8, u));
  // As a leaf: over to the one side, and over to the other, and each time lower.
  const falls = clamp((u - 0.16) / (DONE.down - 0.16), 0, 1);
  const w = falls * PI * 2.4;
  const free = (1 - falls) * (flying ? 1 : 0.2);
  const creep = ramp(...DONE.creeps, u);
  const limp = ramp(2.5, 3.1, u);
  const y = lerp(from.y + 3 * cry, 11.4, falls ** 1.2) - abs(sin(w)) * 4 * free * falls + 0.7 * sin(creep * PI * 3) * (creep < 1 ? 1 : 0) - 0.6 * limp;
  b.position.x += (side * sin(w) * 11 * free * U - b.position.x) * k;
  b.position.z += (lerp(lerp(from.z, -3, falls), 3.4, creep) * U - b.position.z) * k;
  b.position.y = max(10.8, y) * U;
  ease(b, lerp(-0.5 * cry - 0.3 * free, 0.03, falls) + 0.05 * creep, side * 0.16 * creep, side * (0.42 * cos(w) * free * falls), k);
  b.updateMatrix();
  // She looks at it all the way; and then her head is down beside it.
  ease(p.head, -0.5 * cry + 0.3 * free - 0.16 * creep * (1 - limp) + 0.34 * limp, side * lerp(0.1, 0.3, creep) * (1 - 0.4 * limp), side * 0.24 * limp, soon(dt, 7));
  ease(p.ruff, 0.2 * cry - 0.12 * limp, 0, 0, k);
  p.ruff.scale.x = p.ruff.scale.y = 1 + 0.12 * cry * (1 - falls) - 0.07 * falls;
  p.coil.scale.setScalar(1);
  p.coil.rotation.x = 0;
  p.straw.visible = false;
  p.feelers.forEach((g, i) => ease(g, lerp(-0.4 - 0.4 * cry, lerp(0.2, 0.86, limp), creep), (i ? -1 : 1) * 0.1, (i ? 1 : -1) * lerp(0.1, 0.26, limp), soon(dt, 5)));
  p.tail.forEach((g, i) => {
    ease(g, lerp(-0.14, [0, 0.03, 0.02, 0.02][i], falls) + 0.1 * cry, side * 0.12 * limp + side * 0.12 * sin(w - i * 0.6) * free, 0, soon(dt, 10 - i));
    const [x, py, z] = i ? [0, 0, -LUMI.links[i - 1]] : LUMI.waist;
    g.position.set(x * U, py * U, z * U);
  });

  /* The lamp comes down before her, and over, and is still alight. */
  const drop = clamp((u - DONE.drops[0]) / (DONE.drops[1] - DONE.drops[0]), 0, 1);
  const roll = ramp(DONE.drops[1] - 0.1, DONE.drops[1] + 0.5, u);
  const hit = max(0, u - DONE.drops[1]);
  const hop = hit > 0 && from.up ? abs(sin(hit * 11)) * 2.4 * Math.exp(-hit * 5) : 0;
  const lies = side * ROLLED.lies * roll;
  // (On its side it lies on the edge of its foot and the lip of its roof.)
  const rests = lerp(0.3, 5.5, abs(sin(lies)));
  B.at = [lerp(from.lamp[0], side * ROLLED.x, max(drop * 0.5, roll)), max(rests, lerp(from.lamp[1], rests, drop * drop)) + hop, lerp(from.lamp[2], ROLLED.z, max(drop, roll))];
  p.lamp.position.set(B.at[0] * U, B.at[1] * U, B.at[2] * U);
  _q.setFromEuler(_e.set(0, side * 0.5 * roll, -lies, 'YXZ'));
  p.lamp.quaternion.slerp(_q, soon(dt, 18));
  const oil = u < DONE.out ? (0.7 + 0.24 * sin(u * 13) * sin(u * 5.1)) * (1 - 0.6 * ramp(2, DONE.out, u)) + 0.5 * ramp(DONE.out - 0.2, DONE.out - 0.1, u) : 0;
  const ember = u < DONE.out ? 1 : 0.05 + 0.3 * Math.exp(-(u - DONE.out) * 3);
  p.flame.color.setRGB(max(oil, 0.06 * ember), max(oil * 0.96, 0.02 * ember), max(oil * 0.9, 0.02 * ember));

  /* Her wings, less and less; and then they lie as they fell. */
  const beats = ramp(0, 0.2, u) * (1 - ramp(1, 1.7, u)) * (flying ? 1 : 0.3);
  let dark = 0;
  let short = 99;
  p.wings.forEach((wing, i) => {
    const { hind, side: mine } = wing;
    const tries = creep > 0 && creep < 1 ? 0.12 * abs(sin(creep * PI * 3)) : 0;
    const end = { flap: lerp(0.3, hind ? -0.1 : -0.07, falls) + 0.5 * beats * sin(u * 10 - (hind ? 0.5 : 0) + (mine > 0 ? 0 : 0.6)) + tries, sweep: lerp(0.1, hind ? 0.1 : 0.2, falls), twist: 0.02, tip: lerp(0.3 * cry + 0.3 * free, -0.05, falls), lag: 0 };
    const now1 = (wing.now ||= { ...SITS });
    for (const n in end) now1[n] += (end[n] - now1[n]) * soon(dt, 12);
    now1.droop = lerp(0.3, 0.3, falls);
    now1.wave = 0.5 * free;
    now1.w = -u * 8 + mine;
    spread(wing, now1);
    short = min(short, stops(wing, b, 0));
    // One after another, across her.
    const when = DONE.moons[[0, 2, 1, 3][i]];
    if (u >= when) dark++;
    wing.moon.color.setScalar(max(0.06, (0.8 + 0.5 * cry) * (1 - ramp(when - 0.12, when, u)) + 0.3 * (ramp(when - 0.16, when - 0.1, u) - ramp(when - 0.1, when - 0.04, u))));
  });
  if (short < SPARE) {
    b.position.y += (SPARE - short) * U;
    b.updateMatrix();
  }
  m.model.fire.color.setScalar(max(0.1, 0.9 * (1 - ramp(DONE.moons[0], DONE.moons[3], u))));

  W.legs.forEach((leg, i) => {
    const [n, mine] = [i >> 1, i & 1 ? -1 : 1];
    leg.held = 0;
    const [dx, dy, dz] = DANGLE[n];
    const lands = ramp(0.7, 1, falls);
    const step = creep > 0 && creep < 1 ? max(0, sin(creep * PI * 6 + i * 2.1)) * 1.6 : 0;
    _v.set(mine * dx, dy + 2 * free, dz).multiplyScalar(U).applyMatrix4(b.matrix);
    // Down, and wide; her near fore foot goes out, to the glass, and stays there.
    const wide = 1 + 0.06 * creep;
    let [fx, fy, fz] = [leg.rest.x * wide, step * U + leg.rest.y, leg.rest.z * 0.94 + 5 * U * creep];
    if (!n && mine === side) {
      const reach = ramp(0.5, 1, creep);
      _w.set(side * (ROLLED.x + 1), 0, ROLLED.z - 7).multiplyScalar(U);
      [fx, fy, fz] = [lerp(fx, _w.x, reach), fy + sin(reach * PI) * 3 * U, lerp(fz, _w.z, reach)];
    }
    plant(m.model, i, lerp(_v.x, fx, lands) - leg.rest.x, max(0, lerp(_v.y, fy, lands) - leg.rest.y), lerp(_v.z, fz, lands) - leg.rest.z);
    p.toes[i].rotation.x = 0.9 * (1 - lands) * ramp(0, 3 * U, leg.foot ? lerp(_v.y, fy, lands) - leg.rest.y : 0);
  });
  for (const o of [p.dust, p.scales, p.beam, p.heart, p.halo, p.gale]) o.visible = false;
  const come = gathers(m, u, side);
  // Until she is white.
  m.model.mat.emissive.setRGB(0.05, 0.055, 0.08).multiplyScalar(come / WEE);
  return { dropped: u >= DONE.drops[1], down: u >= DONE.down, out: u >= DONE.out, dark, come };
}

/** Where the small ones settle: which wing, and where on it; or on her back (-1), or her head (-2). */
const SEATS = [[0, 28, 5], [1, 28, 5], [2, 17, -10], [3, 17, -10], [-1, 0, 0], [-2, 0, 3], [0, 14, 4], [1, 14, 4], [0, 40, 9], [1, 40, 9], [-1, -2, -5], [2, 9, -8], [3, 9, -8], [0, 21, -2], [1, 21, -2], [-3, 0, -3], [0, 36, -2], [1, 36, -2], [2, 24, -16],
  [3, 24, -16], [0, 33, 12], [1, 33, 12], [-1, 2.4, 3], [2, 14, -18], [3, 14, -18], [0, 8, 0], [1, 8, 0], [0, 44, 2], [1, 44, 2], [2, 23, -5], [3, 23, -5], [0, 20, 9], [1, 20, 9], [-3, 0.6, -9], [2, 20, -28], [3, 20, -28], [0, 28, -6], [1, 28, -6], [2, 6, -14], [3, 6, -14], [2, 23, -40], [3, 23, -40], [0, 41, -5], [1, 41, -5]];
/** They come, from wherever they were, and there is no end of them; each finds a place and shuts its wings, and opens them. How many are down. */
function gathers(m, u, side) {
  const { root, parts: p } = m.model;
  const { wee } = p;
  for (const o of wee) o.visible = true;
  const R = monsterDice(m, 'gather');
  let down = 0;
  const spots = { '-1': [p.body, 7.4], '-2': [p.head, 5.4], '-3': [p.tail[1], 6.4] };
  SEATS.forEach(([on, x, z], i) => {
    const [r1, r2, r3, r4] = [R(), R(), R(), R()];
    const from = i < ABOUT ? 0 : lerp(DONE.come[0], DONE.come[1] - 1.1, (i - ABOUT) / (WEE - ABOUT - 1));
    const over = i < ABOUT ? DONE.come[0] + 0.7 : 1.1;
    const f = clamp((u - from) / over, 0, 1);
    if (f >= 1) down++;
    // Where it is going to sit.
    if (on >= 0) {
      const wing = p.wings[on];
      placeOf(wing.g, root, _n);
      onWing(wing, x, z, _w).setY(_w.y + 0.9).multiplyScalar(U).applyMatrix4(_n);
    } else {
      const [g, high] = spots[on];
      placeOf(g, root, _n);
      _w.set(x, high - 0.06 * x * x, z).multiplyScalar(U).applyMatrix4(_n);
    }
    const near = ramp(0, 1, f);
    const free = 1 - near;
    const w = u * (3 + 1.6 * r3) * (r1 > 0.5 ? 1 : -1) + r2 * TAU;
    // Those that were there already are about the lamp till then.
    _x.copy(p.lamp.position);
    const base = i < ABOUT ? [_x.x, _x.y + 0.3, _x.z] : [sin(r2 * TAU) * 2.6, 2.2 + 1.4 * r4, cos(r2 * TAU) * 2.6];
    const ring = i < ABOUT ? 0.5 : 0.5 * r3 + 0.2;
    _v.set(lerp(base[0], _w.x, near) + sin(w) * ring * free, lerp(base[1], _w.y, near ** 1.4) + 0.16 * sin(w * 1.7) * free, lerp(base[2], _w.z, near) + cos(w) * ring * free);
    const flutter = 0.5 + 0.5 * sin(u * (22 + 4 * r1) + i);
    // Down, they open and shut, slowly, not together.
    const sits = 0.72 + 0.28 * sin(u * (1.4 + r4) + r2 * 9);
    small(m, i, lerp(w, r2 * TAU, near), lerp(flutter, sits, ramp(0.94, 1, f)), lerp(0.34, 0.66 + 0.16 * r4, i < ABOUT ? near : ramp(0, 0.4, f)) * (i < ABOUT ? 1 : ramp(0, 0.1, f)), 0, 0);
  });
  for (const o of wee) o.instanceMatrix.needsUpdate = true;
  return down;
}

/* ------------------------------------------------------------ what the game calls (src/entities/greatBossAI.js) ------------------------------------------------------------ */

export const lumivanePose = (skills) => (p, { dt, t, ctx, atk, s, windS, enraged }, m) => {
  poseLumivane(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, act: atk, s: atk ? s : null, wind: windS, rage: !!enraged, skills });
  return { level: true };
};

export function dead(m, dt, c, { safe, sfx, fl }, scale, pal) {
  const o = m.obj;
  const g = m.game;
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  const { dropped, down, out, dark, come } = settles(m, dt, c.u, c.side || 1);
  const once = (name, when, act) => {
    if (!when || fl[name]) return;
    fl[name] = true;
    safe(act);
  };
  once('lampFell', dropped, () => { g.fx.dust(m.x, m.y, m.z, 5, 1.4, pal.dust); sfx(g, 640, 0.5, 'triangle', 0.09, -120); sfx(g, 1480, 0.24, 'sine', 0.04, -200); });
  once('bossKnees', down, () => { g.fx.dust(m.x, m.y, m.z, 14, 4, pal.dust); g.shake(0.24); sfx(g, 130, 0.7, 'sine', 0.13, -50); });
  once('lampOut', out, () => sfx(g, 420, 0.9, 'sine', 0.07, -340));
  for (let i = 1; i <= 4; i++) once(`moon${i}`, dark >= i, () => sfx(g, [784, 659, 523, 392][i - 1], 0.9, 'sine', 0.05, -20));
  once('bossFell', come >= WEE, () => { g.vfx.ring(m.x, m.y + 0.2, m.z, { r0: 1, r1: 6, life: 1, color: 0xe6e8f6, thick: 0.12 }); sfx(g, 523, 1.6, 'sine', 0.06, 130); });
  if (c.u > 0.1 && c.u < DONE.down) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'fall', 30)) g.fx.emit(m.x + (R() - 0.5) * scale * 3, m.y + (0.4 + R() * 1.2) * scale, m.z + (R() - 0.5) * scale * 2, (R() - 0.5) * 1.4, 0.3, (R() - 0.5) * 1.4, pal.glow[floor(R() * 3)], 0.11, 1.2, -1.6);
    });
  }
}
