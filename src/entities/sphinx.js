import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { GREAT_SPHINX_RAGE, GREAT_SPHINX_SCALE, GREAT_SPHINX_SKILLS, SUN } from '../data/greatSphinx.js';
import { SPHINX, TALL, sphinxForm } from './sphinxForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { ends } from './crabLegs.js';
import { blowTime, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, monsterEvents, monsterJitter, ownPhase } from './monsterDice.js';
import { wingAt } from './skyrend.js';

/**
 * Ankharet, the Great Sphinx: how her pieces (src/entities/sphinxForm.js) hang together, and how she goes. She lies before her
 * dais as the statue on the dunes does, with her paws out before her and her head up, and gets to her feet without hurry; she
 * walks as a lioness does, from the shoulder, and the head of a queen is carried on it, level. Her blows: she sits up and one paw
 * comes down, a long way out, claws and all (pawfall); up on her haunches, one paw and then the other goes across (clawrend); down
 * on her elbows with her tail going, and she is on you (pounce); she looks up into the dark, holding something there with her eyes,
 * and looks down, and it comes (obeliskfall); she stands up on her hind legs, and the scarab at her neck lights, and she comes down
 * with both paws and both wings (sunstamp); she shuts her eyes, and opens them (sungaze); and she sits up in front of the sun and
 * beats her wings at it (the Wheel). Left alone she asks you something, washes a paw, opens her wings to the light, nods off, or
 * drums a claw while she waits for the answer. The cobra on her brow does none of that. It watches.
 *
 * Struck down, she lies down where she is, as she lay before anyone came, and looks straight ahead, and is stone, from the paws up;
 * and then sand, from the crown down.
 */
const U = 0.05;
const S = SPHINX;
const { fore: F, hind: H } = S;
const { sin, cos, max, min, abs, exp, floor } = Math;
const NEVER = { test: () => false };
const ALWAYS = { test: () => true };
const AT_IT = /wind|attack|pawfall|clawrend|pounce|obeliskfall|sunstamp|sungaze|sunwheel|recover/;
const from = (a, b, side = 1) => a.map((v, i) => (v - b[i]) * (i ? 1 : side));

/* ------------------------------------------------------------ stone, and sand ------------------------------------------------------------ */

/**
 * What she is made of can be turned to stone up to a height over the floor, and gone from another height up (both in metres of the world):
 * `till.value` is (the floor, stone below here, gone above here).
 */
const SAND_AT = `varying vec3 vWhere;
uniform vec3 uTill;
float grain(vec3 p) { return fract(sin(dot(floor(p * 8.0), vec3(12.99, 78.23, 37.72))) * 43758.55); }`;
const GOES = `float g = grain(vWhere);
  float h = vWhere.y - uTill.x;
  float wave = 0.5 * sin(vWhere.x * 1.7 + vWhere.z * 1.1) + 0.3 * sin(vWhere.z * 2.9);
  if (h + (g - 0.5) * 2.2 + wave > uTill.z) discard;`;
const TO_STONE = `float set = uTill.y - h - wave * 0.6;
  if (set > 0.0) {
    float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
    vec3 stone = mix(vec3(0.2, 0.135, 0.075), vec3(0.74, 0.56, 0.35), clamp(lum * 1.5 + 0.12, 0.0, 1.0)) * (0.86 + 0.24 * g);
    diffuseColor.rgb = mix(vec3(1.0, 0.72, 0.26), stone, smoothstep(0.0, 0.3, set));
  }`;
function crumbles(mat, till, shade = false) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTill = till;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWhere;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWhere = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const after = shade ? '#include <clipping_planes_fragment>' : '#include <color_fragment>';
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${SAND_AT}`)
      .replace(after, `${after}\n{\n  ${GOES}${shade ? '' : `\n  ${TO_STONE}`}\n}`);
  };
  mat.customProgramCacheKey = () => (shade ? 'sphinx-shade' : 'sphinx');
  return mat;
}
const WHOLE = [0, -99, 999];

/* ------------------------------------------------------------ how she hangs together ------------------------------------------------------------ */

let lies = null;
export function buildGreatSphinx() {
  const till = { value: new THREE.Vector3(...WHOLE) };
  // The light of her eyes is one thing, that of the scarab at her neck another, and the sun behind her a third.
  const [eyes, beetle, sunlight] = [0, 1, 2].map(() => crumbles(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), till));
  const mat = crumbles(toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) }), till);
  const form = sphinxForm();
  const { joint } = hangForm(form, U, mat, eyes);
  const { joint: jewel } = hangForm(form, U, mat, beetle);
  const { joint: lit } = hangForm(form, U, mat, sunlight);
  const root = new THREE.Group();
  const body = joint(root, S.body, 'body');
  const rump = joint(body, from(S.rump, S.body), 'rump');
  const scarab = jewel(body, from(S.scarab, S.body), 'scarab');
  const neck = joint(body, from(S.neck, S.body), 'neck');
  const head = joint(neck, from(S.head, S.neck), 'head');
  const jaw = joint(head, from(S.jaw, S.head), 'jaw');
  const pairOf = (id, at) => [1, -1].map((side) => Object.assign(joint(head, from(at, S.head, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const lids = pairOf('lid', S.eye);
  const lappets = pairOf('lappet', S.lappet);
  const braid = joint(head, from(S.braid, S.head), 'braid');
  const cobra = joint(head, from(S.cobra, S.head), 'cobra');
  const snake = joint(cobra, from(S.snake, S.cobra), 'snake');
  // The sun does not nod when she does.
  const sun = lit(neck, from(S.sun, S.neck), 'sun');
  const rays = lit(sun, [0, 0, 0], 'rays');
  sun.visible = false;
  const wings = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const a = joint(body, from(S.wing, S.body, side), `bone${s}`);
    const b = joint(a, [S.arm * side, 0, 0], `forearm${s}`);
    const c = joint(b, [S.forearm * side, 0, 0], `hand${s}`);
    const lots = Object.entries(S.lots).map(([id, [on, [x, y, z]]]) => Object.assign(joint([a, b, c][on], [x * side, y, z], `${id}${s}`), { lot: id, on }));
    const tip = new THREE.Object3D();
    tip.position.set(2 * side * U, 0, -56 * U);
    lots[lots.length - 1].add(tip);
    return { a, b, c, lots, side, wrist: c, tip };
  });
  const tail = [joint(rump, from(S.tail[0], S.rump), 'tailA')];
  tail.push(joint(tail[0], from(S.tail[1], S.tail[0]), 'tailB'));
  tail.push(joint(tail[1], from(S.tail[2], S.tail[1]), 'brush'));
  const legs = [F, H].flatMap((L, k) => [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(k ? rump : body, from(L.hip, k ? S.rump : S.body, side), `${k ? 'thigh' : 'arm'}${s}`);
    const knee = joint(hip, [0, -L.upper, 0], `${k ? 'shank' : 'shin'}${s}`);
    const foot = joint(knee, [0, -L.lower, 0], `${k ? 'hock' : 'paw'}${s}`);
    if (k) return { hip, knee, foot, toes: joint(foot, L.toes, `foot${s}`), bend: 1, sole: (L.pad - L.toes[1]) * U, toe: L.toes[2] * U, heel: 0, side };
    return { hip, knee, foot, claws: joint(foot, L.claws, `claws${s}`), bend: -1, sole: L.sole * U, toe: 7 * U, heel: 3 * U, side };
  }));
  const obelisk = lit(root, [0, 0, 0], 'obelisk');
  obelisk.visible = false;
  // What of her can lie on the ground.
  lies ||= Object.fromEntries(['body', 'rump', 'pawL', 'footL', 'thighL', 'armL', 'brush'].map((id) => [id, ends([form.geos[id].solid])]));
  const at = (id, node, side = 1) => lies[id].map(([x, y, z]) => [node, x * side, y, z, 0]);
  const model = {
    root, body, mat, till, tris: form.tris,
    parts: {
      body, rump, neck, head, jaw, lids, lappets, braid, cobra, snake, scarab, sun, rays, wings, tail, obelisk, eyes, beetle, sunlight,
      legs: legs.map((l) => l.hip), claws: legs.slice(0, 2).map((l) => l.claws),
      ends: [...legs.flatMap((l, i) => (i < 2 ? at('pawL', l.foot, l.side) : at('footL', l.toes, l.side))), ...at('body', body), ...at('rump', rump)],
      strikers: legs.slice(0, 2).map((l) => ({ node: l.claws, kind: 'claw' })),
      bust: head.children.find((c) => c.isMesh), bustYaw: 0.3,
    },
  };
  giveFeet(model, {
    legs, heels: false, lift: 0.17, soft: 0.02, stride: 0.72, hang: 0.5, busy: AT_IT, air: NEVER, round: 0.8, roll: 0.8,
    // Two and two when she bounds: the hind feet, and then the fore.
    beats: [[0.75, 0.25, 0, 0.5], [0.5, 0, 0, 0.5], [0.44, 0.5, 0, 0.05]], gallops: [1, 2],
  });
  model.walk.legs.forEach((L, i) => {
    const { rest: [x, z], sole, pad, toes } = i < 2 ? F : H;
    L.rest.set((i & 1 ? -x : x) * U, (sole ?? pad - toes[1]) * U, z * U);
    L.high = L.hip.position.y;
    poseFoot(model, i);
  });
  for (const w of wings) wingAt(w, SHUT, FOLDS);
  for (const l of lids) l.rotation.x = LID.open;
  for (const c of model.parts.claws) sheathe(c, 0);
  return model;
}
// Shut, they stand arched over her back, wrist upmost, and hang from there to her haunches.
const FOLDS = {
  bones: [[2.46, 0.16], [1.84, -0.12], [0.75, 0.1]], roll: 1.34,
  lie: { tert: [-0.62, 0.02], secA: [-0.72, -0.06], priA: [-0.86, -0.44], priB: [-0.8, -0.82], priC: [-0.74, -1.22] },
};
const SHUT = { open: 0, flap: 0, sweep: 0, att: 0, bow: 0, lag: 0 };
/** Her lids: turned back into her head, and down over her eyes. */
const LID = { open: -1.3, shut: 0.94 };
/** Her claws: 0 drawn back into the paw, 1 out as far as they go. */
function sheathe(c, k) {
  c.position.z = (F.claws[2] - 5.4 * (1 - k)) * U;
  c.position.y = (F.claws[1] + 1.2 * (1 - k)) * U;
  c.rotation.x = -0.3 * (1 - k);
}

/* ------------------------------------------------------------ her blows ------------------------------------------------------------ */

/* What she does with her body, in the blow's own time. low, fwd: units of the model, down and forward; rear (up on her haunches, radians), twist (to her
   left) and roll; neck, nod: her neck's and her head's own, nose down; ny, hy: to her left; tilt; jaw; shut, her lids; open, flap, sweep, att, bow, lag: her wings;
   claws; sun, how much of it is up behind her; hot, her eyes; beetle, the scarab; rears, the cobra; quiver; tail (up), lash (round to her left), wag, her
   haunches; air: her feet her own; and where those go, in metres from where they stand: L the left fore, R the right, out to her left, up and forward, and `t`
   how far they tip. */
const both = (y, z, t = -0.5, x = 0) => ({ Lx: x, Ly: y, Lz: z, Lt: t, Rx: -x, Ry: y * 0.9, Rz: z * 0.92, Rt: t });
const one = (n, x, y, z, t = 0) => ({ [`${n}x`]: x, [`${n}y`]: y, [`${n}z`]: z, [`${n}t`]: t });
const ACTS = {
  // Up on her haunches with the right paw over her head; and down with all her weight on it, out where she was looking.
  pawfall: [
    [-0.9, {}],
    [-0.62, { low: 7, fwd: -4, neck: -0.08, nod: 0.1, twist: 0.08, open: 0.2, flap: 0.2, tail: 0.2, rears: 0.5 }, 'out'],
    [-0.16, { rear: 0.52, fwd: -2, twist: 0.24, roll: 0.06, neck: 0.02, nod: 0.36, hy: -0.12, jaw: 0.3, open: 0.6, flap: 0.6, sweep: -0.2, att: -0.4, claws: 1, tail: 0.3, rears: 1, ...one('R', 0.1, 3.7, 0.5, -1.1), ...one('L', 0, 0.55, 0.3, 0.2) }, 'out'],
    [-0.07, { rear: 0.46, fwd: 2, twist: 0.2, roll: 0.05, neck: 0.1, nod: 0.36, hy: -0.1, jaw: 0.6, open: 0.6, flap: 0.7, claws: 1, tail: 0.3, rears: 1, ...one('R', 0.14, 3.4, 1.1, -0.7), ...one('L', 0, 0.3, 0.2, 0.1) }, 'in'],
    [0, { rear: -0.13, low: 9, fwd: 15, twist: -0.1, roll: -0.06, neck: 0.3, nod: 0.06, jaw: 1, open: 0.7, flap: 0, sweep: 0.2, att: -0.4, lag: 0.3, claws: 1, tail: 0.6, ...one('R', 0.42, 0, 1.82), Lz: 0.1 }, 'in'],
    [0.1, { rear: -0.15, low: 11.5, fwd: 16, twist: -0.12, roll: -0.08, neck: 0.32, nod: 0, jaw: 0.8, open: 0.6, flap: -0.1, sweep: 0.2, claws: 1, tail: 0.4, quiver: 1, ...one('R', 0.42, 0, 1.82), Lz: 0.1 }, 'out'],
    // She drags them back through the floor.
    [0.5, { low: 8, fwd: 8, twist: -0.02, neck: 0.2, nod: 0.06, jaw: 0.2, open: 0.3, flap: 0.2, claws: 1, ...one('R', 0.3, 0, 1.2) }],
    [1.0, { low: 2, open: 0.06, claws: 0.3, ...one('R', 0, 0, 0.1) }],
    [1.4, {}],
  ],
  // Up, with both of them flung wide; and across: the right, and the left after it.
  clawrend: [
    [-0.8, {}],
    [-0.56, { low: 8, fwd: -5, nod: 0.06, twist: -0.1, open: 0.2, flap: 0.3, tail: 0.3, rears: 0.6 }, 'out'],
    [-0.12, { rear: 0.62, fwd: -3, twist: -0.3, neck: 0.04, nod: 0.4, hy: 0.2, jaw: 0.7, open: 0.8, flap: 0.7, sweep: -0.3, att: -0.4, claws: 1, tail: 0.4, rears: 1, ...one('R', -0.9, 2.3, 0.7, -0.9), ...one('L', 0.7, 1.7, 0.5, -0.9) }, 'out'],
    [0, { rear: 0.36, low: 2, fwd: 8, twist: 0.2, roll: -0.1, neck: 0.14, nod: 0.2, hy: -0.1, jaw: 1, open: 0.8, flap: 0.4, sweep: 0.3, att: -0.5, claws: 1, tail: 0.3, lash: 0.6, ...one('R', 0.7, 1, 1.6, -0.2), ...one('L', 0.9, 2, 0.6, -0.9) }, 'in'],
    [0.09, { rear: 0.34, low: 2, fwd: 8, twist: 0.42, roll: -0.1, neck: 0.14, nod: 0.2, hy: -0.24, jaw: 0.9, open: 0.8, flap: 0.6, sweep: 0.1, claws: 1, tail: 0.3, lash: 0.8, ...one('R', 1.1, 0.7, 1.1, 0), ...one('L', 1, 2.1, 0.6, -0.9) }, 'out'],
    [0.24, { rear: 0.2, low: 5, fwd: 11, twist: -0.24, roll: 0.1, neck: 0.18, nod: 0.12, hy: 0.14, jaw: 1, open: 0.8, flap: 0.3, sweep: 0.3, att: -0.5, claws: 1, tail: 0.3, lash: -0.7, ...one('L', -0.7, 0.9, 1.6, -0.2), ...one('R', 0.4, 0.3, 0.7, 0) }, 'in'],
    [0.34, { rear: 0.04, low: 8, fwd: 10, twist: -0.44, roll: 0.08, neck: 0.18, nod: 0.06, hy: 0.24, jaw: 0.7, open: 0.6, flap: 0.3, claws: 1, tail: 0.2, lash: -1, ...one('L', -0.8, 0, 1.1, 0), ...one('R', 0.1, 0, 0.5, 0) }, 'out'],
    [0.7, { low: 6, fwd: 5, twist: -0.12, neck: 0.1, jaw: 0.2, open: 0.24, flap: 0.2, claws: 0.8, ...one('L', -0.3, 0, 0.5, 0), ...one('R', 0, 0, 0.3, 0) }],
    [1.2, {}],
  ],
  // Down on her elbows with her rump up; and off it, one beat of her wings, and down on whatever is there.
  pounce: [
    [-1, {}],
    [-0.6, { low: 7.5, fwd: -7, rear: -0.1, neck: 0.06, nod: -0.1, open: 0.24, flap: 0.2, tail: 0.5, claws: 0.6, rears: 0.3, Lz: 0.5, Rz: 0.4 }, 'out'],
    [-0.1, { low: 9.5, fwd: -10, rear: -0.15, neck: 0.1, nod: -0.16, open: 0.8, flap: 0.95, bow: -0.2, tail: 0.6, claws: 1, quiver: 0.7, Lz: 0.6, Rz: 0.5 }],
    [0.05, { low: -8, fwd: 6, rear: 0.36, neck: -0.06, nod: 0.1, jaw: 0.6, open: 1, flap: -0.5, bow: 0.4, lag: 0.4, tail: -0.3, claws: 1, air: 1, ...both(0.5, 1.2, -0.5) }, 'in'],
    [0.3, { low: -4, fwd: -16, rear: 0.12, neck: 0, nod: 0.06, jaw: 0.9, open: 0.96, flap: 0.8, bow: -0.3, tail: 0.1, claws: 1, air: 1, ...both(0.7, 1.4, -0.6, 0.1) }],
    [0.56, { low: 10, fwd: -12, rear: -0.14, neck: 0.24, nod: 0.02, jaw: 1, open: 0.9, flap: 0, att: -0.4, lag: 0.3, tail: 0.6, claws: 1, ...both(0, 1.1, 0, 0.2) }, 'in'],
    [0.7, { low: 13, fwd: -12, rear: -0.12, neck: 0.28, nod: 0, jaw: 0.7, open: 0.8, flap: 0.1, att: -0.3, tail: 0.3, claws: 1, quiver: 0.6, ...both(0, 1.1, 0, 0.2) }, 'out'],
    [1.1, { low: 5, fwd: 3, open: 0.26, flap: 0.3, claws: 0.6, ...both(0, 0.4, 0) }],
    [1.5, {}],
  ],
  // She sits back and finds it, up in the dark; and looks down, and there it is.
  obeliskfall: [
    [-1.25, {}],
    [-0.95, { low: 3, rear: 0.12, fwd: -4, neck: 0.1, nod: 0.1, shut: 0.6, open: 0.2, flap: 0.3, tail: 0.2 }, 'out'],
    [-0.55, { rear: 0.3, fwd: -6, neck: -0.46, nod: -0.5, jaw: 0.16, open: 0.5, flap: 0.46, att: -0.3, hot: 1, rears: 1, tail: 0.4, ...one('R', 0, 0.8, 0.5, -0.2) }],
    [-0.14, { rear: 0.36, fwd: -6, neck: -0.54, nod: -0.6, jaw: 0.4, open: 0.6, flap: 0.6, att: -0.4, hot: 1.8, rears: 1, quiver: 0.6, tail: 0.5, ...one('R', 0, 1.3, 0.7, -0.5) }],
    [0, { rear: -0.05, low: 5, fwd: 5, neck: 0.24, nod: 0.1, jaw: 0.7, open: 0.5, flap: 0, sweep: 0.2, lag: 0.2, hot: 2, tail: 0.3, claws: 0.6, ...one('R', 0, 0, 0.6, 0) }, 'in'],
    [0.3, { low: 4, fwd: 4, neck: 0.2, nod: 0.08, jaw: 0.3, open: 0.36, flap: 0.16, hot: 1, ...one('R', 0, 0, 0.6, 0) }],
    [0.8, { low: 1, neck: 0.04, open: 0.1, ...one('R', 0, 0, 0.1, 0) }],
    [1.3, {}],
  ],
  // To her full height, with her wings to the walls and the scarab alight; and both paws, and both wings.
  sunstamp: [
    [-1.25, {}],
    [-0.95, { low: 11, fwd: -3, neck: 0.1, nod: 0.1, open: 0.5, flap: -0.2, beetle: 0.6, tail: 0.3 }, 'out'],
    [-0.4, { rear: 0.8, fwd: -5, neck: -0.04, nod: 0.3, jaw: 0.4, open: 1, flap: 0.6, att: -0.9, beetle: 2, sun: 0.8, hot: 0.8, rears: 1, tail: 0.9, ...both(2, 0.6, -0.7, 0.2) }],
    [-0.1, { rear: 0.9, fwd: -6, neck: -0.1, nod: 0.3, jaw: 0.8, open: 1, flap: 0.86, att: -1, bow: -0.2, beetle: 3, sun: 1, hot: 1.4, rears: 1, quiver: 0.6, tail: 1, claws: 1, ...both(2.4, 0.7, -0.9, 0.2) }],
    [0, { rear: -0.08, low: 9, fwd: 6, neck: 0.24, nod: 0.06, jaw: 1, open: 1, flap: -0.1, sweep: 0.2, att: -0.6, bow: 0.3, lag: 0.35, beetle: 3, sun: 1, hot: 1.6, tail: 0.5, claws: 1, ...both(0, 0.6, 0, 0.1) }, 'in'],
    [0.16, { rear: -0.08, low: 12, fwd: 6, neck: 0.26, nod: 0, jaw: 0.8, open: 1, flap: -0.02, sweep: 0.2, att: -0.5, beetle: 2, sun: 0.7, hot: 1, tail: 0.3, claws: 1, quiver: 0.7, ...both(0, 0.6, 0, 0.1) }, 'out'],
    [0.7, { low: 6, fwd: 3, neck: 0.1, jaw: 0.2, open: 0.7, flap: 0.3, beetle: 0.6, claws: 0.5, ...both(0, 0.3, 0) }],
    [1.4, {}],
  ],
  // Her chin down and her eyes shut, and the light coming between the lids; and she opens them.
  sungaze: [
    [-1.35, {}],
    [-1.05, { low: 6, neck: 0.22, nod: 0.2, shut: 1, open: 0.5, flap: 0.1, sun: 0.4, hot: 0.4, Lz: 0.2, Rz: 0.1 }, 'out'],
    [-0.3, { low: 10, fwd: -3, neck: 0.42, nod: 0.36, shut: 1, open: 0.9, flap: 0.36, att: -0.5, sun: 1, hot: 2, beetle: 0.6, rears: 0.2, quiver: 0.6, tail: 0.3, claws: 1, ...both(0, 0.4, 0, 0.14) }],
    [-0.07, { low: 11, fwd: -4, neck: 0.46, nod: 0.4, shut: 1, open: 0.96, flap: 0.5, att: -0.6, sun: 1, hot: 3, beetle: 1, rears: 0.2, quiver: 1, tail: 0.3, claws: 1, ...both(0, 0.4, 0, 0.14) }],
    [0.02, { low: 5, fwd: 5, rear: 0.04, neck: 0.06, nod: 0.1, jaw: 0.9, shut: -0.3, open: 1, flap: 0.66, sweep: 0.2, att: -0.9, sun: 1.2, hot: 4, beetle: 1, rears: 1, quiver: 0.8, tail: 0.6, claws: 1, ...both(0, 0.4, 0, 0.14) }, 'in'],
    [0.8, { low: 6, fwd: 4, rear: 0.03, neck: 0.1, nod: 0.12, jaw: 0.8, shut: -0.3, open: 1, flap: 0.56, sweep: 0.1, att: -0.8, sun: 1.1, hot: 3.4, rears: 1, quiver: 1, tail: 0.5, claws: 1, ...both(0, 0.4, 0, 0.14) }],
    [1.0, { low: 5, neck: 0.24, nod: 0.24, jaw: 0.2, shut: 0.9, open: 0.7, flap: 0.3, sun: 0.6, hot: 1, ...both(0, 0.3, 0, 0.1) }],
    [1.6, {}],
  ],
  // She sits up before the sun with her wings wide; half the wheel falls as they beat, and the other half as they beat again.
  sunwheel: [
    [-1.35, {}],
    [-1, { low: 7, neck: 0.1, nod: 0.1, open: 0.6, flap: -0.2, sun: 0.5, beetle: 0.6, tail: 0.3 }, 'out'],
    [-0.3, { rear: 0.7, fwd: -4, neck: -0.1, nod: 0.06, jaw: 0.3, open: 1, flap: 0.9, sweep: -0.2, att: -0.6, bow: -0.2, sun: 1.3, hot: 1.4, beetle: 1.4, rears: 1, tail: 0.8, ...both(1.3, 0.5, -0.5, 0.2) }],
    [-0.08, { rear: 0.76, fwd: -4, neck: -0.16, nod: 0, jaw: 0.6, open: 1, flap: 1.06, sweep: -0.2, att: -0.7, bow: -0.3, sun: 1.4, hot: 2, beetle: 2, rears: 1, tail: 0.9, quiver: 0.5, ...both(1.5, 0.5, -0.6, 0.2) }],
    [0.04, { rear: 0.56, fwd: 0, neck: 0.1, nod: 0.2, jaw: 0.9, open: 1, flap: -0.24, sweep: 0.3, att: -0.7, bow: 0.4, lag: 0.4, sun: 1.5, hot: 2.4, beetle: 2, rears: 1, tail: 0.5, ...both(1, 0.6, -0.4, 0.1) }, 'in'],
    [0.5, { rear: 0.7, fwd: -3, neck: -0.08, nod: 0.08, jaw: 0.4, open: 1, flap: 0.7, sweep: -0.1, att: -0.6, bow: -0.3, sun: 1.3, hot: 1.6, beetle: 1.4, rears: 1, tail: 0.7, ...both(1.3, 0.5, -0.5, 0.2) }],
    [0.77, { rear: 0.76, fwd: -4, neck: -0.16, nod: 0, jaw: 0.7, open: 1, flap: 1.06, sweep: -0.2, att: -0.7, bow: -0.3, sun: 1.4, hot: 2, beetle: 2, rears: 1, tail: 0.9, quiver: 0.5, ...both(1.5, 0.5, -0.6, 0.2) }],
    [0.89, { rear: 0.1, low: 6, fwd: 4, neck: 0.22, nod: 0.1, jaw: 1, open: 1, flap: -0.24, sweep: 0.3, att: -0.7, bow: 0.4, lag: 0.4, sun: 1.5, hot: 2.4, beetle: 2, rears: 1, tail: 0.5, ...both(0, 0.5, 0, 0.1) }, 'in'],
    [1.3, { low: 7, fwd: 3, neck: 0.14, nod: 0.06, jaw: 0.3, open: 0.8, flap: 0.2, sun: 0.7, hot: 1, ...both(0, 0.3, 0, 0.1) }],
    [2, {}],
  ],
};
const LEFT = { ny: -1, hy: -1, twist: -1, roll: -1, tilt: -1, lash: -1, wag: -1 };
const SWAP = Object.fromEntries(['x', 'y', 'z', 't'].flatMap((a) => [[`L${a}`, `R${a}`], [`R${a}`, `L${a}`]]));
/** How long her pounce is in the air, and how high (metres of the model). */
const FLIES = 0.56;
const HIGH = 0.8;
const aloft = (s) => (s > 0 && s < FLIES ? 4 * HIGH * (s / FLIES) * (1 - s / FLIES) : 0);

/** What she is doing, how far into it and how long she winds up: { name, s, wind, whole, other, the way about } or null. */
export function blowOf(m) {
  const c = m.special;
  if (c) return { name: 'sunwheel', s: c.s, wind: c.wind, whole: c.broken ? max(0, 1 - c.gone / 0.35) : 1, other: false };
  const b = worldBlow(m);
  // Now with the one paw and now with the other; the same on every screen.
  if (b) return GREAT_SPHINX_SKILLS[b.name] ? { name: b.name, s: blowTime(m), wind: b.wind, whole: 1, other: b.n > 0 && monsterDice(m, 'paw', b.n)() < 0.5 } : null;
  // On the landing tour she keeps her own times.
  const st = m.state || '';
  const name = st === 'recover' ? m.atk : st.replace(/wind$/, '');
  const K0 = GREAT_SPHINX_SKILLS[name];
  if (!K0) return null;
  const wind = K0.wind / (m.enraged ? GREAT_SPHINX_RAGE : 1);
  return { name, s: st === 'recover' ? K0.strike + m.t : st.endsWith('wind') ? m.t - wind : m.t, wind, whole: 1, other: false };
}

/** What she does with herself when there is nobody to ask, and how much of the time between two thoughts it takes. */
const HABITS = [['asks', 0.3, 0.6], ['washes', 0.5, 0.62], ['spreads', 0.66, 0.5], ['nods', 0.84, 0.92], ['drums', 1.01, 0.56]];
const EVERY = 13;
/** How far down she lies, how far her shoulders come up through her as she does, and how far out her feet go: units. */
const LYING = { low: 25.6, blades: 8, fore: 24, hind: 17 };
const still = () => ({ x: 0, v: 0 });
const fresh = () => ({ calm: 1, does: 0, P: {}, lie: 1, low: 0, wing: { ...SHUT }, jaw: 0, hot: 0, beetle: 0, sun: 0, rears: 0, shut: 0, yaw: 0, tilt: 0, jolt: 0, rage: 0, claws: 0, hang: [still(), still(), still(), still()], cobra: [still(), still()], tail: [0, 1, 2].map(() => [still(), still()]) });

/* ------------------------------------------------------------ her pose this frame ------------------------------------------------------------ */

const LAID = { rise: 0, pitch: 0, spine: 0, roll: 0, yaw0: 0, nod: 0, tired: 0, yaw: 0, high: 0, tilt: 0, still: 1, pace: 0, run: 0, a: 0 };
/** `u`: seconds since she was struck down, for one that has been. */
export function poseSphinx(m, dt, { t, hk = 0, look = 0, u = null }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.sphinx ||= { ...fresh(), lie: /^(idle|wander)$/.test(m.state || 'idle') ? 1 : 0 });
  const down = u != null;
  // (What is stone does not breathe.)
  const lives = down ? 1 - ramp(DOWN.stone, DOWN.stone + 0.5, u) : 1;
  const C = down ? { ...LAID, breath: sin(t * 2.4) * lives } : carriage(m, dt, { t, look, breaths: 0.8, every: 4.6 });
  const { pace, run, a } = C;
  const calm = !down && /^(idle|wander)$/.test(m.state || 'idle') && !m.special;
  const rage = !down && !!m.enraged;
  const hit = down ? null : blowOf(m);
  const P = hit ? poseAt(ACTS[hit.name], hit.s, hit.wind, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered herself for it: she comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { full: hit.s < -0.4, seen: 0 });
  if (hit) {
    B.seen += dt;
    const whole = hit.whole * (B.full ? 1 : ramp(0, 0.4, B.seen));
    if (whole < 1) for (const k in P) P[k] *= whole;
  }
  B.s = hit ? hit.s : null;
  const v = hit?.other ? (k) => (/x$/.test(k) && SWAP[k] ? -(P[SWAP[k]] || 0) : (P[SWAP[k] || k] || 0) * (LEFT[k] || 1)) : (k) => P[k] || 0;

  /* She lies where she waits, and gets up without hurry; but for a hunter, or a blow, at once. */
  const wants = down ? ramp(DOWN.lies, DOWN.laid, u) : calm && !(pace > 0.05) && abs(m.yawRate || 0) < 0.12 ? 1 : 0;
  B.lie = down ? max(wants, B.lie * (1 - ramp(0, 0.2, u))) : clamp(B.lie + clamp(wants - B.lie, -dt * (hit ? 4 : calm ? 0.9 : 1.6 + 3 * pace), dt * 0.7), 0, 1);
  const lie = ramp(0, 1, B.lie);

  /* What she does while she waits. */
  const G = glance(m, t + 31, EVERY);
  let habit = 0;
  if (calm) {
    const way = HABITS.find(([, upTo]) => G.what < upTo);
    if (way[0] !== B.habit && B.does < 0.05) B.habit = way[0];
    if (way[0] === B.habit) habit = ramp(0.02, 0.1, G.into) * (1 - ramp(way[2], way[2] + 0.08, G.into)) * ramp(0.8, 1, lie);
  }
  B.does += (habit - B.does) * soon(dt, calm ? 3 : 14);
  const own = (name) => (B.habit === name && !hit && !down ? B.does : 0);
  const [asks, washes, spreads, nods, drums] = ['asks', 'washes', 'spreads', 'nods', 'drums'].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  const ready = down ? 0 : (1 - B.calm) * (hit ? 0 : 1);
  B.rage += ((rage ? 1 : 0) - B.rage) * soon(dt, 2);
  B.jolt = max(hk, B.jolt - dt * 1.8);
  // Struck down, she throws up her head and her wings, once.
  const cry = down ? ramp(0, 0.16, u) * (1 - ramp(0.55, 1.1, u)) : 0;

  const jit = monsterJitter(m, 'light', 30);
  const quiver = v('quiver') * (jit() - 0.5) * 0.03;
  const quick = soon(dt, hit ? 40 : 7);

  /* Her body: up about her hips when she sits up, and otherwise borne on all four. */
  const b = p.body;
  const back = S.body[2] - H.hip[2];
  const rear = v('rear') + cry * 0.14;
  const low = hit ? v('low') + LYING.low * lie : LYING.low * lie + ready * 1.4 + 2 * run - spreads * 1.5;
  B.low += (low + (hit ? 0 : hk * 2.2) - B.low) * soon(dt, hit ? 40 : 12);
  const pitch = C.pitch * 1.1 - rear - hk * 0.08;
  const up = (back * sin(rear) - B.low) * U + C.rise + C.breath * 0.012;
  b.position.y += (S.body[1] * U + up - b.position.y) * soon(dt, hit ? 40 : 24);
  // (She turns about her haunches.)
  b.position.x += (quiver * 1.4 - C.roll * 0.4 + 0.75 * back * U * sin(v('twist')) - b.position.x) * soon(dt, 30);
  b.position.z += ((S.body[2] + v('fwd') - back * (1 - cos(rear)) - hk * 3) * U - b.position.z) * soon(dt, hit ? 38 : 10);
  const twist = v('twist') + C.yaw0 * 1.2;
  // The weight goes from one shoulder to the other.
  const roll = C.roll * 1.6 + v('roll') + quiver;
  ease(b, pitch, twist, roll, soon(dt, hit ? 38 : 16));
  const swell = 1 + C.breath * (0.008 + 0.01 * C.tired);
  b.scale.set(swell, 1 + (swell - 1) * 0.6, 1);
  const wag = v('wag') + (hit?.name === 'pounce' && hit.s < 0 ? 0.11 * sin(t * 13) * ramp(-hit.wind * 0.7, -0.14, hit.s) : 0);
  ease(p.rump, -0.2 * C.spine + rear * 0.1, -twist * 0.8 - wag, -roll * 1.5, soon(dt, hit ? 30 : 16));

  /* Her wings. */
  const to = B.target || (B.target = { ...SHUT });
  const flail = hit ? 0 : B.jolt * (0.8 + 0.2 * sin(t * 20));
  to.open = hit ? v('open') : max(spreads, 0.04 + 0.1 * B.rage * ready, 0.5 * flail, cry, 0.1 * run * pace);
  to.flap = hit ? v('flap') : spreads * (0.62 + 0.12 * sin(t * 1.4)) + 0.05 * sin(t * 0.8 + ownPhase(m)) * lives + flail * 0.6 + ready * B.rage * 0.4 + cry * 0.8 + 0.03 * C.breath;
  to.sweep = hit ? v('sweep') : -0.1 * spreads;
  to.att = hit ? v('att') : -0.75 * spreads - 0.3 * flail - 0.6 * cry;
  to.bow = hit ? v('bow') : -0.1 * spreads;
  // (The ends of her feathers come after the rest of the wing, as the air makes them.)
  B.lag = lerp(B.lag || 0, clamp(((B.wasFlap ?? to.flap) - to.flap) * (dt > 0 ? 0.05 / dt : 0), -0.6, 0.6), soon(dt, 14));
  B.wasFlap = to.flap;
  to.lag = v('lag') + B.lag;
  for (const k in to) B.wing[k] += (to[k] - B.wing[k]) * soon(dt, hit ? 34 : flail > 0.3 || cry > 0.1 ? 14 : k === 'open' ? 4 : 8);
  for (const w of p.wings) {
    B.each ||= { ...SHUT };
    Object.assign(B.each, B.wing);
    // (Down where she lies, they open upward: the long ones are longer than she is high.)
    B.each.flap += quiver * 2 * w.side + 1.6 * lie * 4 * B.wing.open * (1 - B.wing.open);
    wingAt(w, B.each, FOLDS);
    // (Lying, she holds the long ones up off the floor.)
    if (lie > 0) w.c.rotateY(w.side * 0.28 * lie * (1 - B.wing.open));
  }

  /* Her neck and her head: held level and still while the rest goes on under it, on whoever she is after. */
  B.yaw += (C.yaw * (calm ? 1.1 : 1) * (1 - B.does * 0.85) - B.yaw) * soon(dt, 7);
  B.tilt += (C.tilt * (calm ? 1.6 : 1) * (1 - B.does) - B.tilt) * soon(dt, 6);
  // (Asking, she puts her head on one side and then on the other; it is the same question.)
  const side = asks * clamp(sin(t * 0.9) * 2.4, -1, 1);
  // Nodding off, it sinks, and comes up all at once; and it was not asleep.
  const drift = frac(t * 0.13);
  const sinks = nods * (drift < 0.86 ? ramp(0, 0.8, drift) : 1 - ramp(0.86, 0.9, drift));
  const lick = sin(t * 7) * ramp(-0.2, 0.3, sin(t * 1.3));
  const reach = pace * (1 - run) * 0.03 * sin(2 * a + 0.5);
  const neckX = v('neck') + (hit ? 0 : 0.18 * run * pace + ready * 0.12 * (1 - lie)) + reach - pitch * 0.8 - hk * 0.36 + washes * 0.3 + asks * 0.12 + sinks * 0.34 + drums * 0.06 - spreads * 0.12 - cry * 0.4 + down * 0.02 * lie;
  ease(p.neck, neckX, v('ny') + B.yaw * 0.4 - twist * 0.6 - washes * 0.2 + spreads * 0.3 * sin(t * 0.5), B.tilt * 0.3 - roll * 0.6 + side * 0.08, quick);
  const headX = v('nod') + (hit ? 0 : -0.16 * run * pace - ready * 0.05) - reach * 1.2 - C.high * 0.1 * (1 - B.does) - pitch * 0.2 + hk * 0.2 + washes * (0.3 + 0.07 * lick) + asks * 0.06 * (1 + sin(t * 1.9)) + sinks * 0.42 + drums * 0.1 - spreads * 0.14 - cry * 0.4;
  ease(p.head, headX, v('hy') + B.yaw * 0.6 - twist * 0.4 - washes * 0.26 + spreads * 0.3 * sin(t * 0.5 - 0.3) + hk * 0.16 * (m.flashDir?.x > 0 ? 1 : -1), v('tilt') + B.tilt - roll * 0.4 + side * 0.24 + drums * 0.12, quick);
  // She talks: so many words, and a wait for the answer.
  const says = asks * ramp(-0.1, 0.3, sin(t * 0.8 + 0.6)) * (0.24 + 0.24 * sin(t * 9.1) + 0.14 * sin(t * 14.7));
  const gape = hit ? v('jaw') : max(0.0, says, cry * 1.2, hk * 0.6, washes * 0.3 * (1 + lick) * 0.6, C.tired * (0.16 + 0.06 * C.breath));
  B.jaw += (gape - B.jaw) * soon(dt, hit ? 44 : 16);
  p.jaw.rotation.x = 0.44 * B.jaw;
  const wink = !down && (t * 0.17 + ownPhase(m)) % 1 < 0.018 ? 1 : 0;
  const shut = hit ? v('shut') : max(wink, hk > 0.4 ? 0.9 : 0, washes * 0.66, sinks * 1.1, nods * 0.4, drums * 0.34, down ? ramp(DOWN.shuts, DOWN.shuts + 0.4, u) : 0) - cry * 0.2 - ready * 0.1;
  B.shut += (shut - B.shut) * soon(dt, hit ? 50 : 22);
  for (const l of p.lids) l.rotation.x = lerp(LID.open, LID.shut, clamp(B.shut + 0.12, -0.2, 1));

  /* What hangs on her head hangs plumb; and the scarab from her collar, till she lies on it. */
  const nose = b.rotation.x + p.neck.rotation.x + p.head.rotation.x;
  const lean = b.rotation.z + p.neck.rotation.z + p.head.rotation.z;
  const [lx, lz, bx, sx] = B.hang;
  const plumb = spring(lx, clamp(-nose * 0.86, -0.4, 1.1) - C.rise * 0.6, 70, 8, dt);
  const aside = spring(lz, clamp(-lean * 0.8, -0.4, 0.4) - (m.yawRate || 0) * 0.06, 60, 7, dt);
  for (const l of p.lappets) l.rotation.set(plumb, 0, aside);
  p.braid.rotation.set(spring(bx, clamp(-nose * 0.7, -0.8, 0.3) + run * 0.2, 60, 7, dt), 0, aside * 0.7);
  p.scarab.rotation.set(spring(sx, -b.rotation.x - lie * 0.98 - C.rise * 1.4 + (hit ? -v('rear') * 0.1 : 0), 90, 9, dt), 0, -b.rotation.z);

  /* The cobra. It is not asleep. */
  B.rears += ((hit ? v('rears') : max(0.24, ready * 0.7, B.rage * 0.8 * (1 - B.calm), nods, hk, cry)) - B.rears) * soon(dt, hit ? 18 : 4) * (down ? lives : 1);
  const [cx, cy] = B.cobra;
  // It looks about when she does not; and at whoever she is after, before she does.
  const seeks = calm ? sin(t * 0.7 + 1) * (0.36 + 0.5 * nods) + 0.2 * sin(t * 1.9) : clamp(look * 0.5, -0.5, 0.5) + 0.12 * sin(t * 2.3);
  if (lives > 0.02 || !down) {
    p.cobra.rotation.set(spring(cx, 0.2 - 0.3 * B.rears + 0.05 * sin(t * 1.7) - nose * 0.3, 90, 8, dt), spring(cy, seeks * 0.5 - (m.yawRate || 0) * 0.06, 70, 8, dt), 0.05 * sin(t * 1.1));
    p.cobra.scale.set(1 + 0.24 * B.rears, 1 + 0.12 * B.rears, 1);
    p.snake.rotation.set(0.16 * sin(t * 1.3) - 0.2 * B.rears + clamp(-nose * 0.4, -0.3, 0.3), seeks, 0);
  }

  /* Her tail: a lioness's, round beside her as she lies. */
  const flick = ramp(0.6, 0.95, sin(t * 0.6 + ownPhase(m) * 2)) * sin(t * 4.4) * lives;
  p.tail.forEach((s, i) => {
    const [tx, ty] = B.tail[i];
    const lift = v('tail') * 0.6 + 0.12 * run + ready * 0.1 - C.rise * 1.2 + spreads * 0.1;
    const x = spring(tx, lift * [0.6, 0.7, 0.5][i] + 0.02 * sin(t * 0.8 - i * 0.7) * lives + lie * [0.06, 0.42, 0.36][i] - (i ? 0 : pitch * 0.4), 60, 8, dt);
    const lash = -v('lash') * [0.7, 0.9, 0.9][i];
    const y = spring(ty, lash + ((sin(t * 1 - i * 0.8 + ownPhase(m)) * 0.12 * lives + flick * [0, 0.12, 0.3][i] * (0.5 + 0.7 * ready)) * (hit ? 0.4 : 1) + ready * 0.16 * sin(t * 2.4 - i)) - (m.yawRate || 0) * 0.1 - twist * (i ? 0 : 0.5) + lie * [0.4, 0.8, 0.7][i], hit ? 240 : 40, hit ? 22 : 7, dt);
    s.rotation.set(x, y, 0);
  });

  /* Her feet: planted, but for those the pose has picked up. */
  const leaps = hit?.name === 'pounce';
  const flies = leaps ? aloft(hit.s) * hit.whole : 0;
  const air = v('air');
  const off = flies > 0.01 ? 1 : 0;
  B.claws += (max(hit ? v('claws') : 0, ready * 0.3, drums, cry) - B.claws) * soon(dt, 20);
  W.busy = lie > 0.01 ? ALWAYS : AT_IT;
  W.legs.forEach((L, i) => {
    if (i < 2) {
      const n = i ? 'R' : 'L';
      L.hip.position.y = L.high + LYING.blades * lie * U;
      // The paw she washes, and the one she drums with, are the right.
      const mine = i ? washes : 0;
      const wash = [0.4 * mine, (1.36 + 0.1 * lick) * mine, 0.62 * mine];
      const high = v(`${n}y`) + wash[1];
      // Four claws, one after another, and all of them again.
      const taps = i ? drums * (0.16 + 0.16 * abs(sin(t * 5.2)) * ramp(-0.5, 0, sin(t * 1.3))) : 0;
      poseFoot(m.model, i, v(`${n}x`) + wash[0] - (i ? -1 : 1) * lie * 0.06, high + 0.06 * lie, v(`${n}z`) + (LYING.fore * U) * lie + wash[2], v(`${n}t`) - 0.9 * mine - taps);
      // (Lying, each foot is where she lays it, wherever it came from.)
      L.held = leaps && off ? 1 : max(ramp(0.02, 0.2, high), ramp(0.92, 1, lie));
      L.over = 0;
      sheathe(p.claws[i], clamp(B.claws * (drums > 0.1 && !i ? 0.2 : 1), 0, 1));
    } else {
      L.lean = -0.3 * max(0, rear) - 1.02 * lie * lie - 0.02 * max(0, B.low - LYING.low * lie - 4);
      L.held = max(off, ramp(0.92, 1, lie));
      poseFoot(m.model, i, 0, air * 0.24 + 0.08 * lie, LYING.hind * U * lie - air * (0.6 + 0.1 * (i - 2)), air * 0.7);
    }
  });

  /* The light in her. */
  const buzz = monsterDice(m, 'buzz', floor(t * 12))();
  const lit = (name, more, rate = 24) => { B[name] += ((hit ? v(name) : 0) + more - B[name]) * soon(dt, rate); return B[name]; };
  const hot = lit('hot', 0);
  p.eyes.color.setScalar(max(0.2, 0.92 + 0.12 * ready + 0.24 * B.rage + 0.3 * max(0, hot) + 0.05 * buzz * hot));
  p.beetle.color.setScalar(0.5 + 0.16 * sin(t * 1.2) * lives + 0.4 * B.rage + 0.6 * max(0, lit('beetle', 0)));
  // The sun is up behind her when she is hurt, and when she calls on it.
  const rises = lit('sun', 0, 9) * 0.8 + 0.62 * B.rage * (hit ? 0.6 : 1);
  B.day = (B.day || 0) + (min(1.25, rises) - (B.day || 0)) * soon(dt, down ? 10 : 6);
  if (down) B.day *= 1 - ramp(0, 0.5, u);
  p.sun.visible = B.day > 0.03;
  if (p.sun.visible) {
    p.sun.scale.setScalar(B.day * (1 + 0.012 * sin(t * 9)));
    p.sun.rotation.set(-(b.rotation.x + p.neck.rotation.x) * 0.8, 0, t * 0.16);
    p.rays.rotation.z = -t * 0.4;
    p.rays.scale.setScalar(1 + 0.05 * sin(t * 5) + 0.05 * buzz);
    p.sunlight.color.setScalar(0.7 + 0.24 * B.day + 0.1 * buzz * B.day);
  }
  m.model.mat.color.setScalar(1);
  return { rootY: flies, hit, rage };
}
const frac = (n) => n - floor(n);

/* ------------------------------------------------------------ what comes down ------------------------------------------------------------ */

const DROPS = { shows: 0.62, falls: 0.24, from: 30, stands: 0.62, sunk: 1.3 };
/** The obelisk: a point of light far up over the mark, then the whole of it, down. It stands a moment, and the floor closes over it. */
export function placeObelisk(m, hit, t) {
  const o = m.model.parts.obelisk;
  const s = hit?.name === 'obeliskfall' && hit.whole > 0.5 ? hit.s : null;
  o.visible = s != null && s > -hit.wind * DROPS.shows && s < DROPS.sunk;
  if (!o.visible) return;
  const bs = m.obj.scale.y || GREAT_SPHINX_SCALE;
  // It comes down where she was looking, wherever she has got to since.
  const at = m.windAt || m;
  const far = GREAT_SPHINX_SKILLS.obeliskfall.off;
  const [dx, dz] = [at.x + sin(at.yaw) * far - m.x, at.z + cos(at.yaw) * far - m.z];
  const [sy, cy] = [sin(m.obj.rotation.y), cos(m.obj.rotation.y)];
  const falls = clamp(1 + s / DROPS.falls, 0, 1) ** 2;
  const sinks = clamp((s - DROPS.stands) / (DROPS.sunk - DROPS.stands), 0, 1) ** 2;
  const grows = ramp(-hit.wind * DROPS.shows, -hit.wind * 0.3, s);
  const jars = s > 0 ? exp(-s * 9) * sin(s * 60) * 0.03 : 0;
  o.position.set((dx * cy - dz * sy) / bs, (DROPS.from * (1 - falls)) / bs - 0.22 * falls - sinks * (TALL + 2) * U, (dx * sy + dz * cy) / bs - (m.model.root.position.z || 0));
  o.position.y -= m.model.root.position.y;
  o.scale.setScalar(max(0.001, grows));
  o.rotation.set(0.04 * falls + jars, at.yaw - m.obj.rotation.y + (1 - falls) * t * 1.7, -0.05 * falls + jars * 0.6);
}

/* ------------------------------------------------------------ the end of her ------------------------------------------------------------ */

/** Seconds after she is struck down: when she starts to lie down, and is down; when she shuts her eyes; when the stone starts up her, and is at her crown; when the sand starts to go, and has gone. */
export const DOWN = { lies: 0.5, laid: 1.7, stone: 1.6, shuts: 2.5, set: 3.0, blows: 3.7, gone: 5.7 };
/** How high she is as she lies, with the cobra: metres of the world. */
const CROWN = 9;
const _at = new THREE.Vector3();
export function toStone(m, dt, u) {
  const { root, parts: p, till } = m.model;
  const o = m.obj;
  m.lasts = DOWN.gone + 0.3;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  // (Her breath and her tail go by the time she has been down.)
  poseSphinx(m, dt, { t: (m.fellAt ??= m.t || 0) + u, u });
  placeObelisk(m, null, 0);
  // She lies on whatever of her is lowest.
  p.body.position.y = max(p.body.position.y, p.body.position.y + under(root, p.ends));
  // One with something on her for a hunter to find stays as she is: a statue.
  const stone = lerp(-1.4, CROWN + 2.4, ramp(DOWN.stone, DOWN.set, u));
  const goes = m.loot ? 0 : clamp((u - DOWN.blows) / (DOWN.gone - DOWN.blows), 0, 1);
  const left = goes > 0 ? lerp(CROWN + 1.6, -1.6, goes ** 0.85) : WHOLE[2];
  till.value.set(o.position.y, stone, left);
  // Her shadow goes as she does.
  if (goes > 0 && !m.model.shade) {
    m.model.shade = crumbles(new THREE.MeshDepthMaterial(), till, true);
    root.traverse((g) => { if (g.isMesh) g.customDepthMaterial = m.model.shade; });
  }
  p.eyes.color.setScalar(max(0.24, 1 - ramp(DOWN.shuts, DOWN.set, u)));
  p.beetle.color.setScalar(max(0.2, 0.6 - ramp(DOWN.stone, DOWN.set, u)));
  m.model.mat.color.setScalar(1);
  return { stone, left, goes };
}

/** The sand off her as she goes, all one way, from as high as she still is. */
export function blowsAway(m, { left, goes }) {
  const g = m.game;
  if (!g || !(goes > 0 && goes < 1)) return;
  const { root, parts: p } = m.model;
  const k = m.obj.scale.y;
  const high = left / k;
  for (const { R } of monsterEvents(m, 'sand', 150)) {
    // From somewhere along her: her head and her wings while there are any, and after that her back.
    const [node, x, , z] = p.ends[(R() * p.ends.length) | 0];
    _at.set(x + (R() - 0.5) * 0.3, 0, z + (R() - 0.5) * 0.4);
    node.localToWorld(_at);
    const y = m.obj.position.y + clamp(high * k + (R() - 0.7) * 0.8, 0.2, CROWN);
    const mid = left > 5;
    const [sy, cy] = [sin(m.obj.rotation.y), cos(m.obj.rotation.y)];
    if (mid) _at.set(m.obj.position.x + sy * 3.2 + (R() - 0.5) * 3, 0, m.obj.position.z + cy * 3.2 + (R() - 0.5) * 3);
    g.fx.emit(_at.x, y, _at.z, cy * (3 + R() * 4), 0.8 + R() * 1.6, -sy * (3 + R() * 4), SAND[(R() * 4) | 0], 0.12 + 0.14 * R(), 1 + R() * 0.8, 1.4);
  }
  root.updateMatrixWorld(true);
}
const SAND = [SUN.sand, SUN.sandDeep, SUN.sand, SUN.gold];
