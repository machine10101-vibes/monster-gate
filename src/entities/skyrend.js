import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { SKY, SKYREND_RAGE, SKYREND_SKILLS } from '../data/skyrend.js';
import { SKYREND, skyrendForm } from './skyrendForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { ends } from './crabLegs.js';
import { blowTime, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, monsterJitter, ownPhase } from './monsterDice.js';
import { scatter, shock } from './impactFx.js';
import { FX, clearLeap, clearMarks, drifts, landFx, raging, rakeCut, updateMarks } from './skyrendAI.js';

/**
 * Skyrend, the Tempest Gryphon: how its pieces (src/entities/skyrendForm.js) hang together, and how it goes. It walks as a
 * lion does, slow and from the shoulder, and carries its head as an eagle does, level and still. Its wings are shut one lot of
 * feathers under another, and open from the shoulder out. Its blows: up on its haunches, it rakes with one foot and the other,
 * twice (four times when it is angry), and wheels, and its tail comes round (rake); it bunches itself like a cat, and one beat of
 * its wings throws it up and it comes down talons first (pounce); it rears with its wings back, and beats the air at you with
 * the flat of them, twice (gale); it throws its beak to the sky, its crest standing, and stamps, and the lightning comes (storm);
 * it brings its wings together over its back (clap); it stands up on its hind legs with its wings wide, and brings the sky
 * down with both its feet (tempest); and it throws the feathers out of its wings (Feather Volley). Left alone it puts a wing in
 * order, spreads them both and looks along them, screams at the sky, lies down, or stands every feather on end and shakes. Struck
 * down, it goes up once more with its wings open; its forelegs give, and it comes down on its side, with one wing over it.
 */
const U = 0.05;
/** How much bigger than its model it is drawn. */
export const SKYREND_SCALE = 2;
const S = SKYREND;
const { fore: F, hind: H } = S;
const { sin, cos, max, min, PI, abs, asin, exp, floor } = Math;
const NEVER = { test: () => false };
const ALWAYS = { test: () => true };
const AT_IT = /wind|attack|rake|pounce|gale|storm|clap|tempest|feathervolley|recover/;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion();
const from = (a, b, side = 1) => a.map((v, i) => (v - b[i]) * (i ? 1 : side));

/* ------------------------------------------------------------ how it hangs together ------------------------------------------------------------ */

let lies = null;
export function buildSkyrend() {
  // The light of the storm in it is one thing, and that of its eyes another; its crest heats by itself.
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const eyes = fire.clone();
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const copper = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const form = skyrendForm();
  const { joint } = hangForm(form, U, mat, fire);
  const { joint: seen } = hangForm(form, U, mat, eyes);
  const { joint: rods } = hangForm(form, U, copper, fire);
  const root = new THREE.Group();
  const body = joint(root, S.body, 'body');
  const rump = joint(body, from(S.rump, S.body), 'rump');
  const ruff = joint(body, from(S.ruff, S.body), 'ruff');
  const neck = joint(body, from(S.neck, S.body), 'neck');
  const mane = joint(neck, from(S.mane, S.neck), 'mane');
  const head = seen(neck, from(S.head, S.neck), 'head');
  const jaw = joint(head, from(S.jaw, S.head), 'jaw');
  const pairOf = (id, at, on, of, with_ = joint) => [1, -1].map((side) => Object.assign(with_(on, from(at, of, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const lids = pairOf('lid', S.eye, head, S.head);
  const crest = pairOf('crest', S.crest, head, S.head, rods);
  const crestTip = new THREE.Object3D();
  crestTip.position.set(U, 22 * U, -9 * U);
  crest[0].add(crestTip);
  const wings = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const a = joint(body, from(S.wing, S.body, side), `bone${s}`);
    const b = joint(a, [S.arm * side, 0, 0], `forearm${s}`);
    const c = joint(b, [S.forearm * side, 0, 0], `hand${s}`);
    const lots = Object.entries(S.lots).map(([id, [on, [x, y, z]]]) => Object.assign(joint([a, b, c][on], [x * side, y, z], `${id}${s}`), { lot: id, on }));
    const tip = new THREE.Object3D();
    tip.position.set(2 * side * U, 0, -48 * U);
    lots[lots.length - 1].add(tip);
    return { a, b, c, lots, side, wrist: c, tip };
  });
  const tail = [joint(rump, from(S.tail[0], S.rump), 'tailA')];
  tail.push(joint(tail[0], from(S.tail[1], S.tail[0]), 'tailB'));
  tail.push(joint(tail[1], from(S.tail[2], S.tail[1]), 'puff'));
  const legs = [F, H].flatMap((L, k) => [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(k ? rump : body, from(L.hip, k ? S.rump : S.body, side), `${k ? 'thigh' : 'arm'}${s}`);
    const knee = joint(hip, [0, -L.upper, 0], `${k ? 'shank' : 'shin'}${s}`);
    const foot = joint(knee, [0, -L.lower, 0], `${k ? 'hock' : 'foot'}${s}`);
    if (k) return { hip, knee, foot, toes: joint(foot, L.toes, `paw${s}`), bend: 1, sole: (L.pad - L.toes[1]) * U, toe: L.toes[2] * U, heel: 0, side };
    return { hip, knee, foot, talons: joint(foot, L.talons, `talons${s}`), bend: -1, sole: L.sole * U, toe: 10 * U, heel: 4 * U, side };
  }));
  // What of it can lie on the ground.
  lies ||= Object.fromEntries(['body', 'rump', 'head', 'puff', 'talonsL', 'priBL', 'priCL', 'secBL', 'tertL'].map((id) => [id, ends([form.geos[id].solid])]));
  const at = (id, node, side = 1) => lies[id].map(([x, y, z]) => [node, x * side, y, z, 0]);
  const model = {
    root, body, mat, tris: form.tris,
    parts: {
      body, rump, ruff, neck, mane, head, jaw, lids, crest, crestTip, wings, tail, fire, eyes, copper, legs: legs.map((l) => l.hip), talons: legs.slice(0, 2).map((l) => l.talons), paws: legs.slice(2).map((l) => l.toes),
      ends: [...legs.flatMap((l, i) => (i < 2 ? at('talonsL', l.talons, l.side) : [[l.foot, 0, -10 * U, 5 * U, 4 * U]])), ...at('body', body), ...at('rump', rump), ...at('head', head), ...at('puff', tail[2])],
      strikers: legs.slice(0, 2).map((l) => ({ node: l.talons, kind: 'claw' })),
    },
  };
  model.parts.plumes = wings.map((w) => ['priBL', 'priCL', 'secBL', 'tertL'].flatMap((id) => at(id, w.lots.find((l) => `${l.lot}L` === id), w.side)));
  giveFeet(model, {
    legs, heels: false, lift: 0.2, soft: 0.03, stride: 0.74, hang: 0.4, busy: AT_IT, air: NEVER, round: 0.9, roll: 0.8,
    // Two and two when it bounds: the hind feet, and then the fore.
    beats: [[0.75, 0.25, 0, 0.5], [0.5, 0, 0, 0.5], [0.44, 0.5, 0, 0.05]], gallops: [1, 2],
  });
  model.walk.legs.forEach((L, i) => {
    const { rest: [x, z], sole, pad, toes } = i < 2 ? F : H;
    L.rest.set((i & 1 ? -x : x) * U, (sole ?? pad - toes[1]) * U, z * U);
    poseFoot(model, i);
  });
  for (const w of wings) wingAt(w, SHUT);
  for (const l of lids) l.rotation.x = LID.open;
  raise(crest, 0.5);
  model.stand = model.walk.legs.map((L) => [L.hip, L.knee, L.foot, L.toes].map((j) => j?.rotation.x || 0));
  return model;
}

/* How each lot of feathers lies, and each bone of the wing, by the way it points: 0 straight back (the bones: straight out), in radians; shut, and open. */
const BONES = [[1.8, 0.16], [-1.24, -0.12], [1.76, 0.1]];
const LIE = { tert: [-0.2, 0.02], secA: [-0.12, -0.06], secB: [0.02, -0.17], priA: [0.04, -0.44], priB: [0.09, -0.82], priC: [0.14, -1.22] };
const FOLDS = { bones: BONES, lie: LIE, roll: 1.2 };
const SHUT = { open: 0, flap: 0, sweep: 0, att: 0, bow: 0, lag: 0 };
/**
 * A wing: `open` 0 shut along its side to 1 stretched out; held `flap` up from the level, swung `sweep` forward, its front edge
 * turned down by `att` (less than 0, up: the flat of it to whoever is before it), its hand bent `bow` up from its arm, and the ends of its
 * feathers `lag` behind it. `folds` is how it lies shut, for a wing that does not lie as this one does: its bones, its feathers, and `roll`,
 * how far its flat is turned down from the level.
 */
export function wingAt(w, { open, flap, sweep, att, bow, lag }, { bones, lie, roll } = FOLDS) {
  const s = w.side;
  const lifts = ramp(0, 0.62, open);
  const [a, b, c] = bones.map(([shut, wide]) => lerp(shut, wide, open));
  w.a.quaternion.setFromAxisAngle(Y, -s * lerp(0.07, sweep, lifts));
  w.a.quaternion.multiply(_q.setFromAxisAngle(Z, s * lerp(flap * 0.2 - roll, flap, lifts)));
  w.a.quaternion.multiply(_q.setFromAxisAngle(X, att * lifts));
  w.a.quaternion.multiply(_q.setFromAxisAngle(Y, s * a));
  w.b.quaternion.setFromAxisAngle(Z, s * bow * 0.6 * lifts).multiply(_q.setFromAxisAngle(Y, s * (b - a)));
  w.c.quaternion.setFromAxisAngle(Z, s * bow * lifts).multiply(_q.setFromAxisAngle(Y, s * (c - b)));
  for (const l of w.lots) {
    const [shut, wide] = lie[l.lot];
    l.quaternion.setFromAxisAngle(Y, s * (lerp(shut, wide, open) - [a, b, c][l.on])).multiply(_q.setFromAxisAngle(X, lag * lifts * (l.on === 2 ? 1 : 0.5)));
  }
}
/** Its crest: 0 laid back along its neck and shut, 1 standing, in a fan, and more. */
function raise(crest, k, shake = 0) {
  for (const c of crest) c.rotation.set(lerp(-1.24, 0.06, k), 0, c.side * lerp(0.3, -0.06, k) + shake);
}

/* ------------------------------------------------------------ its blows ------------------------------------------------------------ */

/* What it does with its body, in the blow's own time. low, fwd: units of the model, down and forward; rear (up on its hind legs, radians), twist (to its
   left) and roll; neck, nod: its neck's and its head's own, nose down; ny, hy: to its left; jaw; open, flap, sweep, att, bow: its wings; crest; mane, on
   end; hot, the storm in it; quiver; tail (up), lash (round to its left); wag: its haunches; air: its feet its own; and where they go, in metres from where they stand: L the left fore, R
   the right, out to its left, up and forward, `t` how far they tip, and `g` how hard they grip (less than 0, spread). */
const both = (y, z, t = -0.7, g = -0.5, x = 0) => ({ Lx: x, Ly: y, Lz: z, Lt: t, Lg: g, Rx: -x, Ry: y * 0.86, Rz: z * 0.9, Rt: t, Rg: g });
/** One foot and then the other, `n - 1` cuts of them; and then it wheels, and its tail comes round. */
function rake(n) {
  const gap = SKYREND_SKILLS.rake.strike / n;
  const UPHELD = { x: 0.5, y: 2.2, z: 0.75, t: -1, g: -0.6 };
  const ACROSS = { x: -0.36, y: 0.86, z: 1.4, t: -0.2, g: 0.5 };
  const DOWN = { x: -0.3, y: 0, z: 0.7, t: 0, g: 0 };
  const foot = (side, o, way = side === 'L' ? 1 : -1) => ({ [`${side}x`]: o.x * way, [`${side}y`]: o.y, [`${side}z`]: o.z, [`${side}t`]: o.t, [`${side}g`]: o.g });
  const rows = [
    [-0.55, {}],
    [-0.34, { low: 6, fwd: -5, neck: -0.2, nod: 0.24, open: 0.3, flap: 0.3, crest: 0.6, tail: 0.3 }, 'out'],
    [-0.09, { rear: 0.52, fwd: -3, twist: 0.22, neck: -0.12, nod: 0.5, hy: -0.16, jaw: 0.9, open: 0.8, flap: 0.8, sweep: -0.2, att: -0.5, crest: 1, mane: 0.6, tail: 0.3, ...foot('L', UPHELD), ...foot('R', { ...UPHELD, x: 0.1, y: 0.9, z: 0.5 }) }, 'out'],
  ];
  for (let k = 0; k < n - 1; k++) {
    const [hits, waits, way] = k % 2 ? ['R', 'L', -1] : ['L', 'R', 1];
    const last = k === n - 2;
    const body = { rear: last ? 0.16 : 0.3, fwd: 3, roll: way * -0.1, neck: 0.16, nod: 0.2, jaw: 0.8, open: 0.8, flap: 0.36, sweep: 0.2, att: -0.5, crest: 0.8, mane: 0.4 };
    rows.push([k * gap, { ...body, twist: way * -0.24, hy: way * 0.2, ...foot(hits, ACROSS), ...foot(waits, { ...UPHELD, y: 1.7, z: 0.3 }) }, 'in']);
    rows.push([(k + 0.55) * gap, { ...body, rear: last ? 0.02 : 0.34, twist: way * -0.34, hy: way * 0.26, flap: 0.7, ...foot(hits, last ? DOWN : { ...DOWN, y: 0.7, z: 0.4 }), ...foot(waits, last ? { ...DOWN, z: 0.2, x: 0 } : { ...UPHELD, z: 0.45 }) }, 'out']);
  }
  const t = (n - 1) * gap;
  return [
    ...rows,
    [t, { low: 5, fwd: 2, twist: -0.4, roll: -0.05, neck: 0.1, ny: 0.3, hy: 0.4, jaw: 0.6, open: 0.6, flap: 0.5, crest: 0.6, tail: 0.24, lash: 0.9, wag: 0.4, Lz: 0.2, Rz: 0.3 }, 'in'],
    [t + 0.12, { low: 6, fwd: 1, twist: -0.5, roll: -0.06, neck: 0.1, ny: 0.36, hy: 0.46, jaw: 0.4, open: 0.5, flap: 0.4, crest: 0.5, tail: 0.1, lash: 1.25, wag: 0.5, Lz: 0.1, Rz: 0.2 }, 'out'],
    [t + 0.36, { low: 3, twist: -0.12, open: 0.24, flap: 0.2, lash: 0.2, crest: 0.4 }],
    [t + 0.8, {}],
  ];
}
const FEET_OUT = both(0.5, 1.1, -0.9, -0.8, 0.1);
const ACTS = {
  rake: rake(3),
  fury: rake(5),
  pounce: [
    [-0.55, {}],
    [-0.3, { low: 9, fwd: -6, neck: 0.16, nod: -0.14, open: 0.4, flap: 0.2, tail: 0.36, crest: 0.3 }, 'out'],
    [-0.07, { low: 12, fwd: -9, neck: 0.22, nod: -0.2, open: 0.8, flap: 0.95, bow: -0.2, tail: 0.5, crest: 0.2, quiver: 0.8 }],
    [0.05, { low: -7, fwd: 2, rear: 0.5, neck: -0.2, nod: 0.24, jaw: 0.7, open: 1, flap: -0.5, bow: 0.4, lag: 0.4, tail: -0.5, crest: 0.8, air: 1, ...both(0.4, 0.3, -0.6, 0.6) }, 'in'],
    [0.24, { rear: 0.1, neck: 0.1, nod: 0.1, jaw: 0.9, open: 0.9, flap: 0.95, bow: -0.3, tail: 0.1, crest: 0.7, air: 1, ...both(0.7, 0.5, -0.7, -0.2) }],
    [0.5, { rear: 0.36, neck: 0.1, nod: 0.3, jaw: 1, open: 1, flap: 0.6, sweep: 0.1, att: -0.9, tail: 0.4, crest: 1, air: 1, mane: 0.6, ...FEET_OUT }],
    [0.63, { low: 13, fwd: 5, neck: 0.34, nod: -0.06, jaw: 1, open: 0.96, flap: -0.12, att: -0.5, lag: 0.3, tail: 0.5, crest: 0.8, hot: 1, ...both(0, 0.6, 0, 0.2) }, 'in'],
    [0.78, { low: 15, fwd: 5, neck: 0.36, nod: -0.06, jaw: 0.7, open: 0.9, flap: 0.1, att: -0.3, tail: 0.3, crest: 0.6, ...both(0, 0.6, 0, 0.2) }, 'out'],
    [1.1, { low: 5, open: 0.3, flap: 0.3, ...both(0, 0.2, 0, 0) }],
    [1.5, {}],
  ],
  gale: [
    [-0.55, {}],
    [-0.38, { low: 9, fwd: 3, neck: 0.2, nod: -0.1, open: 0.7, flap: -0.2, tail: 0.2 }, 'out'],
    [-0.1, { rear: 0.5, fwd: -5, neck: -0.24, nod: 0.44, jaw: 0.4, open: 1, flap: 0.96, sweep: -0.5, att: -0.3, bow: -0.24, crest: 1, tail: 0.5, mane: 0.5, ...both(0.95, 0.3, -0.5, 0.3) }, 'out'],
    [0.03, { rear: 0.1, low: 4, fwd: 4, neck: 0.3, nod: -0.06, jaw: 1.1, open: 1, flap: 0.02, sweep: 0.66, att: -1.14, bow: 0.4, lag: 0.34, crest: 0.6, tail: 0.6, ...both(0, 0.3, 0, 0) }, 'in'],
    [0.16, { low: 7, fwd: 5, neck: 0.36, nod: -0.1, jaw: 1, open: 1, flap: -0.2, sweep: 0.86, att: -1.1, bow: 0.2, lag: 0.1, crest: 0.5, tail: 0.5, ...both(0, 0.3, 0, 0) }, 'out'],
    [0.36, { rear: 0.14, fwd: 0, neck: 0, nod: 0.2, jaw: 0.6, open: 0.96, flap: 0.86, sweep: -0.3, att: -0.4, bow: -0.3, crest: 0.8, tail: 0.3, ...both(0, 0.26, 0, 0) }],
    [0.5, { low: 7, fwd: 5, neck: 0.32, nod: -0.06, jaw: 1, open: 1, flap: -0.06, sweep: 0.7, att: -1.1, bow: 0.36, lag: 0.3, crest: 0.5, tail: 0.5, ...both(0, 0.3, 0, 0) }, 'in'],
    [0.7, { low: 6, fwd: 4, neck: 0.26, jaw: 0.7, open: 0.96, flap: -0.16, sweep: 0.6, att: -0.9, crest: 0.4, tail: 0.3, ...both(0, 0.24, 0, 0) }],
    [1.1, { low: 2, open: 0.4, flap: 0.4 }],
    [1.6, {}],
  ],
  storm: [
    [-0.55, {}],
    [-0.4, { low: 6, neck: 0.2, nod: 0.24, open: 0.2, crest: 0.2, hot: 0.4 }, 'out'],
    [-0.2, { rear: 0.1, neck: -0.42, nod: -0.4, jaw: 0.6, open: 0.7, flap: 0.5, att: -0.4, crest: 1.1, mane: 0.7, hot: 1.4, quiver: 0.5, tail: 0.4, Ly: 0.4, Lz: 0.2, Lt: -0.2, Lg: 0.1 }],
    [-0.05, { rear: 0.18, neck: -0.5, nod: -0.5, jaw: 1, open: 0.86, flap: 0.7, att: -0.5, crest: 1.2, mane: 1, hot: 2, quiver: 1, tail: 0.6, Ly: 0.9, Lz: 0.36, Lt: -0.3, Lg: 0.2 }],
    [0.03, { rear: -0.03, low: 5, fwd: 3, neck: 0.36, nod: 0.02, jaw: 1.1, open: 1, flap: 0.16, sweep: 0.2, att: -0.8, crest: 1.1, mane: 0.8, hot: 3, tail: 0.5, Lz: 0.4 }, 'in'],
    [0.4, { low: 5, fwd: 3, neck: 0.3, nod: 0, jaw: 0.9, open: 0.94, flap: 0.24, sweep: 0.2, att: -0.7, crest: 1, mane: 0.6, hot: 1.4, tail: 0.4, Lz: 0.4 }],
    [0.8, { low: 2, open: 0.3, flap: 0.3, crest: 0.6, Lz: 0.14 }],
    [1.3, {}],
  ],
  clap: [
    [-0.55, {}],
    [-0.36, { low: 10, neck: 0.26, nod: 0.1, open: 0.8, flap: -0.24, crest: 0.4, tail: 0.2 }, 'out'],
    [-0.1, { low: 3, rear: 0.1, neck: -0.3, nod: -0.3, jaw: 0.7, open: 1, flap: 0.94, sweep: -0.2, bow: -0.3, crest: 1, mane: 0.6, hot: 1.2, tail: 0.6, quiver: 0.6 }],
    [0, { low: -2, rear: 0.14, neck: -0.42, nod: -0.4, jaw: 1.2, open: 1, flap: 1.7, sweep: 0.06, bow: 0.1, lag: -0.1, crest: 1.2, mane: 1, hot: 2.6, tail: 0.8 }, 'in'],
    [0.09, { low: 1, rear: 0.1, neck: -0.36, nod: -0.34, jaw: 1.2, open: 1, flap: 1.56, sweep: 0.06, bow: 0, crest: 1.1, mane: 0.8, hot: 2, tail: 0.6, quiver: 1 }],
    [0.32, { low: 8, fwd: 3, neck: 0.16, nod: 0, jaw: 1, open: 1, flap: 0.02, sweep: 0.1, att: -0.3, bow: 0.3, lag: 0.3, crest: 0.8, mane: 0.4, hot: 0.6, tail: 0.3 }],
    [0.7, { low: 3, open: 0.4, flap: 0.3, crest: 0.5 }],
    [1.2, {}],
  ],
  tempest: [
    [-0.55, {}],
    [-0.42, { low: 12, neck: 0.24, nod: 0.1, open: 0.5, flap: -0.1, crest: 0.6, hot: 0.4, tail: 0.4 }, 'out'],
    [-0.2, { rear: 0.88, fwd: -4, neck: -0.3, nod: 0.1, jaw: 0.8, open: 1, flap: 0.6, att: -0.9, crest: 1.2, mane: 0.8, hot: 1.6, quiver: 0.4, tail: 1.1, ...both(1.9, 0.8, -0.9, -0.5, 0.2) }],
    [-0.06, { rear: 0.98, fwd: -5, neck: -0.36, nod: 0.04, jaw: 1.1, open: 1, flap: 0.78, att: -1, crest: 1.3, mane: 1, hot: 2.4, quiver: 1, tail: 1.2, ...both(2.2, 0.9, -1, -0.6, 0.2) }],
    [0.02, { rear: -0.05, low: 8, fwd: 6, neck: 0.34, nod: 0.04, jaw: 1.2, open: 1, flap: -0.12, sweep: 0.2, att: -0.7, bow: 0.3, lag: 0.3, crest: 1, mane: 0.7, hot: 3, tail: 0.6, ...both(0, 0.6, 0, 0.2) }, 'in'],
    [0.2, { low: 11, fwd: 6, neck: 0.34, nod: 0, jaw: 1, open: 1, flap: 0, sweep: 0.2, att: -0.6, crest: 1, mane: 0.6, hot: 2, tail: 0.4, quiver: 0.5, ...both(0, 0.6, 0, 0.2) }],
    [0.6, { low: 8, fwd: 4, neck: 0.2, jaw: 0.7, open: 0.8, flap: 0.3, crest: 0.8, hot: 1, ...both(0, 0.5, 0, 0) }],
    [1, { low: 2, open: 0.3, flap: 0.3, crest: 0.5, ...both(0, 0.16, 0, 0) }],
    [1.5, {}],
  ],
  feathervolley: [
    [-0.55, {}],
    [-0.38, { low: 9, neck: 0.16, open: 0.6, flap: -0.1, crest: 0.5 }, 'out'],
    [-0.1, { rear: 0.54, fwd: -4, neck: -0.2, nod: 0.42, jaw: 0.7, open: 1, flap: 1.16, sweep: -0.3, bow: -0.3, crest: 1, mane: 0.6, hot: 1.4, tail: 0.4, quiver: 0.6, ...both(1.1, 0.4, -0.6, 0.2) }, 'out'],
    [0.03, { rear: 0.34, fwd: 2, neck: 0.14, nod: 0.16, jaw: 1, open: 1, flap: 0.12, sweep: 0.8, att: -1, bow: 0.5, lag: 0.5, crest: 0.8, hot: 2, tail: 0.6, ...both(0.8, 0.5, -0.5, 0) }, 'in'],
    [0.16, { rear: 0.4, fwd: 0, neck: 0, nod: 0.3, jaw: 0.9, open: 0.96, flap: 1.02, sweep: -0.1, bow: -0.3, crest: 0.9, hot: 1.4, tail: 0.4, ...both(0.9, 0.4, -0.5, 0) }],
    [0.28, { rear: 0.2, fwd: 3, neck: 0.18, nod: 0.12, jaw: 1, open: 1, flap: 0.06, sweep: 0.84, att: -1, bow: 0.5, lag: 0.5, crest: 0.8, hot: 2, tail: 0.6, ...both(0.4, 0.4, -0.3, 0) }, 'in'],
    [0.42, { rear: 0.2, neck: 0, nod: 0.24, jaw: 0.9, open: 0.96, flap: 1, sweep: -0.1, bow: -0.3, crest: 0.9, hot: 1.2, tail: 0.3, ...both(0.3, 0.3, -0.3, 0) }],
    [0.54, { low: 7, fwd: 5, neck: 0.3, nod: 0, jaw: 1, open: 1, flap: -0.1, sweep: 0.8, att: -1, bow: 0.4, lag: 0.4, crest: 0.6, hot: 1.6, tail: 0.5, ...both(0, 0.3, 0, 0) }, 'in'],
    [0.9, { low: 5, fwd: 3, neck: 0.16, jaw: 0.6, open: 0.8, flap: 0.1, sweep: 0.3, att: -0.4, crest: 0.6, ...both(0, 0.24, 0, 0) }],
    [1.6, {}],
  ],
};
/** How far before its ankle its talons reach, in metres of the model. */
const TALON = 1.16;
/** How long its pounce is in the air, and how high (metres of the model). */
const FLIES = 0.63;
const HIGH = 2.4;
const aloft = (s) => (s > 0 && s < FLIES ? 4 * HIGH * (s / FLIES) * (1 - s / FLIES) : 0);

/** What it is doing, how far into it and how long it winds up: { name, s, wind, whole } or null. */
export function blowOf(m) {
  const c = m.special;
  if (c) return { name: 'feathervolley', s: c.s, wind: c.wind, whole: c.broken ? max(0, 1 - c.gone / 0.35) : 1 };
  const b = worldBlow(m);
  if (b) return SKYREND_SKILLS[b.name] ? { name: b.name, s: blowTime(m), wind: b.wind, whole: 1 } : null;
  // On the landing tour it keeps its own times (src/entities/skyrendAI.js).
  const st = m.state || '';
  const name = st === 'recover' ? m.atk : st.replace(/wind$/, '');
  const K0 = SKYREND_SKILLS[name];
  if (!K0) return null;
  const wind = K0.wind / (m.enraged ? SKYREND_RAGE : 1);
  return { name, s: st === 'recover' ? K0.strike + m.t : st.endsWith('wind') ? m.t - wind : m.t, wind, whole: 1 };
}

/** Its lids: turned back into its head, and down over its eyes. */
const LID = { open: -1.2, shut: 0.96 };
/** What it does with itself when there is nobody about, and how much of the time between two thoughts it takes. */
const HABITS = [['preens', 0.22, 0.7], ['spreads', 0.42, 0.56], ['screams', 0.58, 0.36], ['lies', 0.84, 0.9], ['rouses', 1.01, 0.26]];
const EVERY = 14;
const still = () => ({ x: 0, v: 0 });
const fresh = () => ({ calm: 1, does: 0, P: {}, low: 0, wing: { ...SHUT }, jaw: 0, crest: 0.4, mane: 0, hot: 0, shut: 0, yaw: 0, tilt: 0, jolt: 0, rage: 0, grip: [0, 0], ruff: [still(), still(), still(), still()], tail: [0, 1, 2].map(() => [still(), still()]) });

/* ------------------------------------------------------------ its pose this frame ------------------------------------------------------------ */

export function poseSkyrend(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.gryphon ||= fresh());
  const C = carriage(m, dt, { t, look, breaths: 0.9, every: 4.2 });
  const { pace, run, a } = C;
  const calm = /^(idle|wander)$/.test(m.state || 'idle') && !m.special;
  const rage = raging(m);
  const hit = blowOf(m);
  const P = hit ? poseAt(ACTS[hit.name === 'rake' && rage ? 'fury' : hit.name], hit.s, hit.wind, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { full: hit.s < -0.4, seen: 0 });
  if (hit) {
    B.seen += dt;
    const whole = hit.whole * (B.full ? 1 : ramp(0, 0.4, B.seen));
    if (whole < 1) for (const k in P) P[k] *= whole;
  }
  B.s = hit ? hit.s : null;
  const v = (k) => P[k] || 0;

  /* Its habits. */
  const G = glance(m, t + 54, EVERY);
  let habit = 0;
  if (calm) {
    const way = HABITS.find(([, upTo]) => G.what < upTo);
    if (way[0] !== B.habit && B.does < 0.05) B.habit = way[0];
    if (way[0] === B.habit) habit = ramp(0.02, 0.1, G.into) * (1 - ramp(way[2], way[2] + 0.08, G.into)) * ramp(0.7, 1, C.still);
  }
  B.does += (habit - B.does) * soon(dt, calm ? 3.4 : 14);
  const own = (name) => (B.habit === name && !hit ? B.does : 0);
  const [preens, spreads, screams, lying, rouses] = ['preens', 'spreads', 'screams', 'lies', 'rouses'].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  const ready = (1 - B.calm) * (hit ? 0 : 1);
  B.rage += ((rage ? 1 : 0) - B.rage) * soon(dt, 2);
  B.jolt = max(hk, B.jolt - dt * 1.8);

  const jit = monsterJitter(m, 'static', 30);
  const quiver = v('quiver') * (jit() - 0.5) * 0.03;
  // Rousing, the shake starts at its head and runs out at its tail.
  const shiver = (lag) => rouses * sin(t * 21 - lag) * ramp(0.2, 0.9, rouses);
  const quick = soon(dt, hit ? 40 : 8);

  /* Its body: up about its hips when it rears, and otherwise borne on all four. */
  const b = p.body;
  const back = S.body[2] - H.hip[2];
  const rear = v('rear') + screams * 0.06;
  const want = hit ? v('low') : lying * 21.4 + ready * 0.9 + 3 * run + preens * 2 + rouses * 2 - spreads * 1;
  // (Startled, it is up in a moment.)
  B.low += (want + (hit ? 0 : hk * 2.4) - B.low) * soon(dt, hit ? 40 : calm ? 2.6 : 9);
  const pitch = C.pitch * 1.2 - rear - hk * 0.1;
  const up = (back * sin(rear) - B.low) * U + C.rise + C.breath * 0.012;
  b.position.y += (S.body[1] * U + up - b.position.y) * soon(dt, hit ? 40 : 24);
  // (It turns about its haunches.)
  b.position.x += (quiver * 1.4 - C.roll * 0.4 + shiver(1) * 0.02 + 0.75 * back * U * sin(v('twist')) - b.position.x) * soon(dt, 30);
  b.position.z += ((S.body[2] + v('fwd') - back * (1 - cos(rear)) - hk * 4 + lying * 2) * U - b.position.z) * soon(dt, hit ? 38 : 10);
  const twist = v('twist') + C.yaw0 * 1.3 + preens * 0.1;
  // The weight goes from one shoulder to the other.
  const roll = C.roll * 1.5 + v('roll') + shiver(1) * 0.05 + quiver;
  ease(b, pitch, twist, roll, soon(dt, hit ? 38 : 16));
  const swell = 1 + C.breath * (0.008 + 0.01 * C.tired) + 0.03 * max(v('mane'), rouses);
  b.scale.set(swell, 1 + (swell - 1) * 0.6, 1);
  const wag = v('wag') + (hit?.name === 'pounce' && hit.s < 0 ? 0.13 * sin(t * 15) * ramp(-hit.wind * 0.6, -0.1, hit.s) : 0);
  ease(p.rump, -0.2 * C.spine + rear * 0.12 + B.low * 0.002, -twist * 0.8 - wag, -roll * 1.5 + shiver(2) * 0.08, soon(dt, hit ? 30 : 16));

  /* Its wings. */
  const to = B.target || (B.target = { ...SHUT });
  const beats = spreads * sin(t * 3.4);
  const flail = hit ? 0 : B.jolt * (0.8 + 0.2 * sin(t * 22));
  to.open = hit ? v('open') : max(0.98 * spreads, 0.2 * preens, 0.24 * rouses, 0.05 + 0.1 * B.rage * ready, 0.62 * flail, 0.3 * screams, 0.12 * run * pace);
  to.flap = hit ? v('flap') : spreads * (0.36 + 0.24 * beats) + 0.06 * sin(t * 0.9 + ownPhase(m)) + screams * 0.5 + flail * 0.6 + ready * B.rage * 0.4 + shiver(1.4) * 0.5 - lying * 0.12 + 0.03 * C.breath;
  to.sweep = hit ? v('sweep') : spreads * 0.1;
  to.att = hit ? v('att') : -0.3 * spreads - 0.3 * screams - 0.3 * flail;
  to.bow = hit ? v('bow') : -0.24 * spreads * cos(t * 3.4);
  // (The ends of its feathers come after the rest of the wing, as the air makes them.)
  B.lag = lerp(B.lag || 0, clamp(((B.wasFlap ?? to.flap) - to.flap) * (dt > 0 ? 0.05 / dt : 0), -0.6, 0.6), soon(dt, 14));
  B.wasFlap = to.flap;
  to.lag = v('lag') + B.lag;
  for (const k in to) B.wing[k] += (to[k] - B.wing[k]) * soon(dt, hit ? 34 : flail > 0.3 ? 16 : k === 'open' ? 5 : 9);
  for (const w of p.wings) {
    // It puts one wing in order at a time.
    const mine = preens > 0.01 ? (w.side > 0 ? 1 : 1 - preens) : 1;
    B.each ||= { ...SHUT };
    for (const k in B.wing) B.each[k] = B.wing[k] * (k === 'open' || k === 'flap' ? mine : 1);
    B.each.flap += quiver * 2 * w.side + preens * (w.side > 0 ? 0.7 : 0);
    wingAt(w, B.each);
  }

  /* Its neck and its head: an eagle's, held level and still while the rest goes on under it, on whoever it is after. */
  B.yaw += (C.yaw * (calm ? 1.4 : 1) * (1 - B.does * 0.9) - B.yaw) * soon(dt, 9);
  B.tilt += (C.tilt * (calm ? 3 : 1) * (1 - B.does) - B.tilt) * soon(dt, 8);
  const nib = sin(t * 9) * ramp(-0.3, 0.3, sin(t * 1.7));
  const reach = pace * (1 - run) * 0.035 * sin(2 * a + 0.5);
  const cry = screams * ramp(0.4, 0.9, screams);
  const neckX = v('neck') + (hit ? 0 : -0.04 + 0.34 * run * pace + ready * 0.1) + reach - pitch * 0.8 - hk * 0.44 + preens * 0.26 + spreads * -0.1 - cry * 0.42 + lying * -0.06;
  ease(p.neck, neckX, v('ny') + B.yaw * 0.42 - twist * 0.6 + preens * 0.95 + spreads * 0.5 * sin(t * 0.8), B.tilt * 0.3 - roll * 0.6 + shiver(0.6) * 0.08, quick);
  const headX = v('nod') + (hit ? 0 : 0.08 - 0.34 * run * pace - ready * 0.06) - reach * 1.2 - C.high * 0.16 * (1 - B.does) - pitch * 0.2 + hk * 0.36 + preens * (0.34 + 0.05 * nib) + spreads * 0.1 - cry * 0.4 + lying * 0.04;
  ease(p.head, headX, v('hy') + B.yaw * 0.62 - twist * 0.4 + preens * (1.05 + 0.03 * nib) + spreads * 0.5 * sin(t * 0.8 - 0.3) + hk * 0.16 * (m.flashDir?.x > 0 ? 1 : -1), B.tilt - roll * 0.4 + shiver(0) * 0.24 - preens * 0.2, quick);
  const pants = C.tired * (0.16 + 0.06 * C.breath);
  const gape = hit ? v('jaw') : max(0.03, cry * (0.9 + 0.1 * sin(t * 30)), hk * 0.8, preens * 0.12 * (1 + nib), pants, ready * 0.1 * (1 + sin(t * 1.3)));
  B.jaw += (gape - B.jaw) * soon(dt, hit ? 44 : 14);
  p.jaw.rotation.x = 0.5 * B.jaw;
  const wink = (t * 0.21 + ownPhase(m)) % 1 < 0.02 ? 1 : 0;
  const shut = max(wink, hk > 0.4 ? 1 : 0, preens * 0.5, ramp(0.8, 1, lying) * (0.3 + 0.5 * ramp(-0.2, 0.6, sin(t * 0.7))));
  B.shut += (shut - B.shut) * soon(dt, 26);
  for (const l of p.lids) l.rotation.x = lerp(LID.open + ready * 0.16, LID.shut, B.shut);

  /* Its crest stands before the lightning does; its mane goes with the wind, and after its neck. */
  const stands = hit ? v('crest') : max(0.3 + 0.14 * C.high * C.still, ready * 0.6, 0.86 * B.rage * (1 - B.calm), cry * 1.1, rouses * 0.9) - lying * 0.24 - hk * 0.7;
  B.crest += (stands - B.crest) * soon(dt, hit ? 26 : 5);
  raise(p.crest, B.crest, quiver + shiver(0) * 0.1);
  const wind = 1 + 0.9 * B.rage;
  B.mane += (max(v('mane'), rouses, 0.3 * B.rage) - B.mane) * soon(dt, hit ? 24 : 6);
  const [mx, my, rx, ry] = B.ruff;
  p.mane.rotation.set(spring(mx, 0.05 * wind * sin(t * 1.9) - C.rise * 1.6 - (hit ? v('neck') * 0.16 : 0) + run * 0.12, 60, 7, dt), spring(my, 0.05 * wind * sin(t * 1.3 + 1) - (m.yawRate || 0) * 0.08, 50, 7, dt), shiver(0.4) * 0.16);
  p.mane.scale.setScalar(1 + 0.12 * B.mane + 0.012 * sin(t * 2.3));
  p.ruff.rotation.set(spring(rx, 0.04 * wind * sin(t * 1.7 - 0.8) - C.rise * 1.2 + run * 0.06, 60, 7, dt), spring(ry, 0.03 * wind * sin(t * 1.1) - (m.yawRate || 0) * 0.05, 50, 7, dt), shiver(0.8) * 0.12);
  p.ruff.scale.setScalar(1 + 0.08 * B.mane + 0.01 * sin(t * 2.1 - 0.7));

  /* Its tail: a lion's. */
  const flick = ramp(0.6, 0.95, sin(t * 0.7 + ownPhase(m) * 2)) * sin(t * 5);
  p.tail.forEach((s, i) => {
    const [sx, sy] = B.tail[i];
    const lift = v('tail') * 0.6 + 0.16 * run + ready * 0.1 - C.rise * 1.4 + spreads * 0.2 - lying * [0, 0.1, -0.04][i];
    const x = spring(sx, lift * [0.6, 0.7, 0.5][i] + 0.03 * sin(t * 0.9 - i * 0.7), 60, 8, dt);
    const lash = -v('lash') * [0.7, 0.9, 0.9][i];
    const y = spring(sy, lash + (sin(t * 1.1 - i * 0.8 + ownPhase(m)) * 0.14 + flick * [0, 0.12, 0.3][i] * (0.4 + 0.6 * ready)) * (hit ? 0.4 : 1) - (m.yawRate || 0) * 0.1 - twist * (i ? 0 : 0.5) + lying * [0.3, 0.6, 0.5][i], hit ? 240 : 40, hit ? 22 : 7, dt);
    s.rotation.set(x, y, shiver(3 + i) * 0.2);
  });

  /* Its feet: planted, but for those the pose has picked up. */
  const flies = hit?.name === 'pounce' ? aloft(hit.s) * hit.whole : 0;
  const air = v('air');
  const leaps = hit?.name === 'pounce';
  const off = flies > 0.01 ? 1 : 0;
  W.busy = lying > 0.05 ? ALWAYS : AT_IT;
  W.legs.forEach((L, i) => {
    if (i < 2) {
      const n = i ? 'R' : 'L';
      const high = v(`${n}y`);
      poseFoot(m.model, i, v(`${n}x`), high, v(`${n}z`) + lying * 0.1, v(`${n}t`));
      L.held = leaps ? off : ramp(0.02, 0.2, high);
      B.grip[i] += ((L.u < 1 && !hit ? L.curl || 0 : 0) + v(`${n}g`) * L.held - B.grip[i]) * soon(dt, 26);
      // They close only as far as there is room under them.
      const tip = v(`${n}t`) * L.held;
      const room = asin(clamp((L.held > 0.01 ? high * L.held : max(0, L.y - m.y) / (m.obj?.scale.y || SKYREND_SCALE)) / TALON, 0, 1));
      p.talons[i].rotation.x = min(max(-0.5, B.grip[i]) * 0.95, room - tip);
    } else {
      L.lean = -0.026 * max(0, B.low - 3) - 0.3 * max(0, rear);
      L.held = off;
      // In the air they trail; and it sits back on them to lie down.
      poseFoot(m.model, i, 0, air * 0.24, lying * 0.9 - air * (0.5 + 0.1 * (i - 2)), air * 0.7);
    }
  });

  /* The storm in it. */
  const buzz = monsterDice(m, 'buzz', floor(t * 14))();
  const hot = hit ? v('hot') + 0.4 * ramp(-hit.wind, -0.1, hit.s) * (1 - ramp(0.05, 0.4, hit.s)) : cry * 0.5;
  B.hot += (hot - B.hot) * soon(dt, 26);
  p.fire.color.setScalar(max(0.16, 0.5 + 0.24 * buzz * buzz + 0.14 * ready + 0.36 * B.rage + B.hot * 0.5 - lying * 0.16));
  p.eyes.color.setScalar(lerp(0.96, 1.16, max(ready, B.rage)) + max(0, B.hot) * 0.08);
  const em = m.model.mat.emissive;
  const glow = clamp(B.hot * 0.36 + B.rage * (0.2 + 0.08 * sin(t * 6)), 0, 1.1);
  // (It heats as copper does: red, and orange, and then nearly white.)
  p.copper.emissive.setRGB(max(em.r, glow * 0.9), max(em.g, glow ** 1.7 * 0.5), max(em.b, glow ** 4 * 0.24));
  m.model.mat.color.setScalar(1);
  p.copper.color.setScalar(1);
  return { rootY: flies, hit, rage };
}

/* ------------------------------------------------------------ struck down ------------------------------------------------------------ */

/** When its forelegs give, and when it is down: seconds after it is struck down. */
export const FELL = { kneels: 0.7, lands: 1.5 };
/** Up on its hind legs with its wings open; one beat at nothing; its forelegs go, and it comes down on its side. */
export function fallSkyrend(m, dt, u, side) {
  const { root, parts: p, walk: W, mat } = m.model;
  const B = (m.gryphon ||= fresh());
  const k = soon(dt, 11);
  const rears = ramp(0, 0.3, u) * (1 - ramp(0.42, 0.8, u));
  const front = ramp(0.5, 0.95, u) ** 1.3;
  const over = ramp(0.8, FELL.lands, u) ** 1.7;
  const live = 1 - ramp(1.1, 2.2, u);
  const limp = ramp(1.2, 2.3, u);
  const jolt = u > FELL.lands ? exp(-(u - FELL.lands) * 6) * abs(sin((u - FELL.lands) * 12)) : 0;
  const shakes = sin(u * 27) * live;
  const b = p.body;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  b.scale.set(1, 1, 1);
  const back = S.body[2] - H.hip[2];
  const rear = 0.42 * rears;
  ease(b, -rear + 0.2 * front * (1 - over), side * 0.12 * over, side * (1.42 * over - 0.05 * jolt) + 0.02 * shakes, soon(dt, 20));
  ease(p.rump, 0.06 * limp, side * -0.12 * limp, side * 0.06 * over, k);
  ease(p.neck, lerp(-0.5 * rears + 0.1 * front, 0.34, limp) + 0.04 * shakes, side * (-0.2 * over - 0.14 * limp), side * 0.1 * over, k);
  ease(p.head, lerp(-0.4 * rears, 0.24, limp) + 0.06 * shakes, side * -0.2 * limp, side * 0.16 * limp, k);
  B.jaw += ((u < 0.9 ? 1.1 : 0.45) - B.jaw) * k;
  p.jaw.rotation.x = 0.5 * B.jaw;
  B.shut += (ramp(1.6, 2.1, u) - B.shut) * soon(dt, 12);
  for (const l of p.lids) l.rotation.x = lerp(LID.open, LID.shut, B.shut);
  B.crest += (lerp(1.1, 0.12, ramp(0.7, 1.9, u)) - B.crest) * k;
  raise(p.crest, B.crest);
  p.mane.scale.setScalar(1);
  p.ruff.scale.setScalar(1);
  ease(p.mane, 0.1 * sin(u * 9) * live, side * -0.16 * limp, 0, k);
  ease(p.ruff, 0.06 * sin(u * 8) * live, 0, 0, k);
  // One beat of its wings, and then they come down as they will: the upper one over it, the lower along the ground.
  const beat = sin(ramp(0.1, 0.9, u) * PI * 2 + 0.5);
  p.wings.forEach((w, i) => {
    const top = w.side === side;
    const E = ((B.falls ||= [{ ...B.wing }, { ...B.wing }])[i]);
    const to = {
      open: top ? lerp(1, 0.84, limp) : lerp(1, 0.02, ramp(0.7, 1.2, u)),
      flap: top ? lerp(0.5 + 0.7 * beat, -1.02, ramp(0.9, 2.1, u) ** 1.4) - 0.1 * jolt : (0.5 + 0.7 * beat) * (1 - over),
      sweep: top ? -0.24 * limp : 0, att: -0.4 * (1 - over), bow: -0.4 * cos(ramp(0.1, 0.9, u) * PI * 2 + 0.5) * (1 - over) - (top ? 0.24 * limp : 0), lag: 0,
    };
    for (const n in to) E[n] += (to[n] - E[n]) * soon(dt, n === 'open' ? 8 : 12);
    wingAt(w, E);
  });
  p.tail.forEach((s, i) => ease(s, lerp(0.3 * rears, [0.06, -0.02, -0.1][i], limp) + 0.05 * shakes, side * [0.06, 0.12, 0.2][i] * limp, 0, soon(dt, 7)));
  W.legs.forEach((L, i) => {
    const kick = sin(u * 17 + i * 1.9) * live * over * 0.34;
    const fore = i < 2;
    const down = front * (1 - over);
    const [hip, knee, foot, toes] = m.model.stand[i].map((r) => r * (1 - over));
    const low = (i & 1 ? -1 : 1) === side ? 0 : 1;
    ease(L.hip, (fore ? -0.44 + 0.34 * low : -0.44 - 0.3 * low) * limp + kick - (fore ? 1 * rears + 0.7 * down : 0.24 * down - 0.4 * rears) + hip, 0, side * 0.16 * low * limp, k);
    ease(L.knee, (fore ? -0.6 - 0.2 * low : 0.8 + 0.24 * low) * limp + kick * 0.4 + (fore ? -0.6 * down - 0.6 * rears : 0.5 * down) + knee, 0, 0, k);
    ease(L.foot, (fore ? 0.6 : -0.44) * limp + (fore ? 0.6 * down + 0.5 * rears : -0.2 * down) + foot, 0, 0, k);
    if (L.toes) ease(L.toes, 0.5 * limp + toes, 0, 0, k);
    else p.talons[i].rotation.x += (lerp(-0.3 * rears, 0.76, limp) - p.talons[i].rotation.x) * k;
  });
  // It lies on whatever of it is lowest.
  b.position.x += (0 - b.position.x) * k;
  b.position.z += ((S.body[2] - back * (1 - cos(rear)) + 5 * front) * U - b.position.z) * k;
  b.position.y = 0;
  const lying = under(root, p.ends);
  b.position.y = max(lying, lerp((S.body[1] + back * sin(rear)) * U, lying, max(front * 0.36, over)) + 0.05 * jolt);
  // The storm goes out of it: a light that is going out jumps before it goes.
  const left = 1 - ramp(0.9, 2.2, u);
  p.fire.color.setScalar(max(0.05, left * (monsterDice(m, 'gutter', floor(u * 20))() > 0.35 ? 1.3 : 0.4)));
  p.eyes.color.setScalar(max(0.1, 1 - ramp(1.3, 2, u)));
  p.copper.emissive.setScalar(0);
  mat.color.setScalar(1);
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/aerieAI.js) ------------------------------ */

export function animate(m, dt, { t, hk = 0, lookSm = 0 }) {
  const { rootY, hit, rage } = poseSkyrend(m, dt, { t, hk, look: lookSm });
  const g = m.game;
  const name = hit && !m.special ? hit.name : null;
  if (m.leapSlot && name !== 'pounce') clearLeap(m);
  if (m.marks) {
    if (name !== 'storm' && name !== 'tempest') clearMarks(m);
    else if (hit.s < 0) updateMarks(m, dt);
  }
  if (name === 'rake' && hit.s >= 0 && g) {
    const n = rage ? 5 : 3;
    while ((m.cuts || 0) < n && hit.s >= ((m.cuts || 0) * SKYREND_SKILLS.rake.strike) / n) {
      try {
        rakeCut(m, m.cuts || 0, m.cuts === n - 1);
      } catch { /* node tests stub fx */ }
      m.cuts = (m.cuts || 0) + 1;
    }
  }
  if (name === 'pounce' && hit.s >= FLIES && !m.landed) {
    m.landed = true;
    clearLeap(m);
    if (g) landFx(m);
  }
  drifts(m, dt, name, hit ? hit.s : 0, hit ? hit.wind : 1, rage);
  if (hit && hit.s < 0) {
    const pulse = 0.04 + sin(t * 24) * 0.02 + clamp(1 + hit.s / max(0.1, hit.wind), 0, 1) * 0.05;
    m.model.mat.emissive.setRGB(pulse * 0.35, pulse * 0.6, pulse);
  }
  return { rootY };
}

export function dead(m, dt, c) {
  const { u, side, bs, dissolve } = c;
  const o = m.obj;
  clearLeap(m);
  clearMarks(m);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  fallSkyrend(m, dt, u, side);
  const fl = c.fl || {};
  if (!fl.land && u > FELL.lands) {
    fl.land = true;
    try {
      const g = m.game;
      shock(g, m.x, m.y, m.z, 0xd8d4c6, 8);
      scatter(g, m.x, m.y + 3, m.z, [SKY.white, SKY.slate, SKY.slateHi, SKY.cloudHi, SKY.boltHi], 60, 6, 0.16, 1.6, 2, 3);
      for (let i = 0; i < 4; i++) {
        const w = (i / 4) * PI * 2;
        g.vfx.bolt({ x: m.x, y: m.y + 3, z: m.z }, { x: m.x + cos(w) * 7, y: m.y + 0.2, z: m.z + sin(w) * 7 }, { color: 0xb8e4ff, width: 0.2, jag: 0.5, branches: 1, life: 0.3 });
      }
      g.shake(0.65);
      g.punch?.(0.4);
    } catch { /* node tests stub fx */ }
  }
  const k = dissolve(2.6, 1.0, FX.death, 8);
  o.scale.setScalar(bs * (1 - k * k));
}
