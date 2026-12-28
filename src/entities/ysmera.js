import { BoxGeometry, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Sphere, Vector3 } from 'three';
import { GREAT_BOSSES } from '../data/greatBosses.js';
import { GREAT_KITS } from '../data/greatKits.js';
import { clamp, ease, glance, lerp, poseAt, ramp, smooth, soon, spring } from './beastMoves.js';
import { placeOf } from './fighterMoves.js';
import { hangForm } from './formRig.js';
import { aFoot, groundAt, legTo, strides } from './manyLegs.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { EYES, faceZ, SNARE, WEB, YS, YS_U, ysmeraForm } from './ysmeraForm.js';

/**
 * Ysmera, the Loom-Mother: how her pieces (src/entities/ysmeraForm.js) are put together, and how she goes. She walks on eight points, and
 * each of them stays where it was put until it is lifted. The two in front are scythes, and the two behind can reach her loom. Her blows are the
 * shared area boss's (src/entities/areaBossAI.js), told here as poses in time:
 *
 *   fangstrike    up, with her face open; and down on you with what was behind it
 *   legscythe     both scythes out as wide as they go; and across each other
 *   skitter       right down on the floor; and she is where you were
 *   webcannon     all the back of her goes under, and points at you
 *   threadsnare   six threads are laid in the floor already; she hooks them, and stands up
 *   broodburst    her eggs are full; she sits down hard, and it is the floor that opens
 *   loomsong      badly enough hurt, she plays it
 *
 * Left alone she is at her row, and takes it out again; or has a thread between her hands, and looks along it; or draws one of her scythes through
 * her teeth; or puts them both to the floor, and listens. When she is struck down she has just the time to finish it.
 */
const { sin, cos, max, min, abs, exp, floor, hypot, acos, PI } = Math;
const TAU = PI * 2;
const U = YS_U;
const { scale: BIG, skills: SK } = GREAT_BOSSES.ysmera;
/** So many metres of the floor, in her own units. */
const units = (n) => n / (BIG * U);
const fract = (v) => v - floor(v);

const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _inv = new Matrix4();
const _q = new Quaternion();
const _e = new Euler();
const [_v, _w, _t, _s, _d, _a, _b, _c, _p] = Array.from({ length: 9 }, () => new Vector3());
const ONE = new Vector3(1, 1, 1);
const UPRIGHT = new Vector3(0, 1, 0);
const nothing = new Matrix4().makeScale(1e-4, 1e-4, 1e-4);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
/** Where a place (x, y, z) on one of her pieces is, from the middle of her. */
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));
const shares = (o) => { for (const n of o) n.instanceMatrix.needsUpdate = true; };
const puts = (list, i, mat) => { for (const o of list) o.setMatrixAt(i, mat); };

/* ------------------------------------------------------------ putting her together ------------------------------------------------------------ */

export const LEGS = 8;
export const MITES = 14;
const LINES = 6;
const LENGTHS = 5;
const EIGHTHS = 8;
const FAN = 5;
const STRINGS = 3;
const BITS = 6;
/** Which thread is which. */
const TIED = { hands: 0, spun: 1, pick: 2, song: 3 };
const STRANDS = TIED.song + FAN * STRINGS * BITS;
const LEG = Array.from({ length: LEGS }, (_, i) => { const s = i % 2 ? -1 : 1; const n = i >> 1; const [x, z] = YS.feet[n]; const [a, b, c] = YS.hips[n]; return { s, n, x: x * s, z, hip: [a * s, b, c], set: (n + (s > 0 ? 0 : 1)) % 2 }; });
const BONES = [YS.femur, YS.tibia, YS.claw];
const SCYTHE = [YS.femur, YS.tibia, YS.blade];
const PALM = [YS.palm.upper, YS.palm.fore, YS.palm.hand];
const { y: UP, half: WIDE, front: FRONT, row: ROW, back: BACK } = YS.cloth;

function sown(root, o, shades) {
  o.instanceMatrix.setUsage(DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new Sphere(new Vector3(0, 1.4, 0), 4);
  o.userData.sharedGeo = true;
  o.castShadow = shades;
  for (let i = 0; i < o.count; i++) o.setMatrixAt(i, nothing);
  root.add(o);
  return o;
}
/** Many of one piece, drawn at once: what of it is painted, and what of it is alight. */
const many = (root, form, piece, mat, fire, n) => ['solid', 'glow'].filter((k) => form.geos[piece][k]).map((k) => sown(root, new InstancedMesh(form.geos[piece][k], k === 'glow' ? fire : mat, n), k === 'solid'));
const threadShape = (() => { let g = null; return () => { if (!g) { g = new BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); } return g; }; })();
const alight = () => new MeshBasicMaterial({ vertexColors: true, toneMapped: false });

export function buildYsmera() {
  const form = ysmeraForm();
  const fire = alight();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const wear = (g, solid, glow) => { g.traverse((o) => { if (!o.isMesh) return; if (solid && o.material === mat) o.material = solid; if (glow && o.material === fire) o.material = glow; }); return g; };
  const order = (g) => { g.rotation.order = 'YXZ'; return g; };
  const [woven, bright, seen] = [mat.clone(), alight(), alight()];
  const root = order(joint({ add() {} }, [0, 0, 0], null));
  const body = order(joint(root, YS.body, 'thorax'));
  const head = order(joint(body, YS.head, 'head'));
  const sides = [1, -1];
  const masks = sides.map((s) => order(joint(head, [YS.hinge[0] * s, YS.hinge[1], YS.hinge[2]], s > 0 ? 'maskL' : 'maskR')));
  const fangs = sides.map((s) => joint(head, [YS.fang[0] * s, YS.fang[1], YS.fang[2]], s > 0 ? 'fangL' : 'fangR'));
  const belly = order(joint(body, YS.belly, 'belly'));
  const loom = joint(belly, YS.loom, 'loom');
  wear(joint(loom, [0, 0, 0], 'cloth'), woven, bright);
  const row = wear(joint(loom, [-WIDE, UP, ROW], 'row'), woven, bright);
  const shuttle = wear(joint(loom, [-WIDE, UP + 1.2, ROW + 0.8], 'shuttle'), null, bright);
  const train = [wear(joint(loom, [0, UP - 0.4, BACK], 'train0'), woven, bright)];
  train.push(wear(joint(train[0], [0, -YS.train, 0], 'train1'), woven, bright));
  const blades = sides.map(() => joint(root, [0, 0, 0], 'blade'));
  const glob = joint(root, [0, 20, 0], 'glob');
  const legs = [['femur', LEGS], ['tibia', LEGS], ['claw', LEGS]].map(([k, n]) => many(root, form, k, mat, fire, n));
  const palms = ['palmA', 'palmB', 'hand'].map((k) => many(head, form, k, mat, fire, 2));
  const model = {
    root, body, head, mat, fire, woven, bright, seen, tris: form.tris, legs, palms,
    eyes: sown(head, new InstancedMesh(form.geos.eye.glow, seen, EYES.length * 2), false),
    eggs: many(belly, form, 'egg', mat, fire, YS.eggs.length * 2), mites: many(root, form, 'mite', mat, fire, MITES),
    web: many(root, form, 'web', mat, fire, EIGHTHS), snares: many(root, form, 'snare', mat, fire, LINES * LENGTHS),
    thread: sown(root, new InstancedMesh(threadShape(), new MeshBasicMaterial({ color: 0xd8c8ff, toneMapped: false }), STRANDS), false),
    parts: {
      body, head, masks, fangs, belly, loom, row, shuttle, train, blades, glob,
      strikers: [...blades.map((node) => ({ node, kind: 'blade' })), ...fangs.map((node) => ({ node, kind: 'claw' }))],
      bust: head,
    },
  };
  for (const o of [glob, ...model.mites, ...model.web, ...model.snares]) o.visible = false;
  model.settle = settle;
  // A picture of her is taken as she is built.
  const still = { model, obj: root, still: true, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 20; i++) { poseYsmera(still, 0.1, { t: 0 }); settle(still, 0.1); }
  for (const o of [...legs.flat(), ...palms.flat(), ...model.eggs, model.eyes, model.thread]) o.computeBoundingBox();
  return model;
}

/* ------------------------------------------------------------ how she carries herself ------------------------------------------------------------ */

/* What she does with herself, in units and radians: low, fwd, side, pitch (nose down), roll; hp, hy, hr (her head); open (her face), bite (her fangs, forward); tail
   (the back of her, up), by (and to her left); full (her eggs, and what she spins with). And how far each of these is where it is sent: A her scythes, at (±Ax, Ay,
   Az) from the middle of her; H her hands, at (±Hx, Hy, Hz) from her head; Z her hindmost legs, on her loom. */
const ACTS = {
  fangstrike: [
    [-0.55, {}],
    [-0.36, { low: 5, fwd: -6, pitch: 0.06, open: 0.2, bite: 0.2, A: 1, Ax: 22, Ay: 30, Az: 44 }, 'out'],
    [-0.12, { low: -11, fwd: -7, pitch: -0.6, hp: 0.34, open: 0.9, bite: 0.8, tail: 0.24, A: 1, Ax: 24, Ay: 76, Az: 34, H: 1, Hx: 11, Hy: -2, Hz: 17 }, 'out'],
    [-0.06, { low: -12, fwd: -8, pitch: -0.64, hp: 0.36, open: 1, bite: 1, tail: 0.26, A: 1, Ax: 25, Ay: 78, Az: 32, H: 1, Hx: 12, Hy: -1, Hz: 17 }],
    [0, { low: 5.6, fwd: 15, pitch: 0.29, hp: 0.24, open: 1, bite: 0.5, tail: 0.3, A: 1, Ax: 19, Ay: 0.4, Az: 66, H: 1, Hx: 9, Hy: -11, Hz: 15 }, 'in'],
    [0.06, { low: 6.4, fwd: 16, pitch: 0.3, hp: 0.27, open: 1, bite: 0.4, tail: 0.34, A: 1, Ax: 19, Ay: 0.4, Az: 66, H: 1, Hx: 9, Hy: -11, Hz: 15 }, 'out'],
    [0.42, { low: 7, fwd: 14, pitch: 0.29, hp: 0.27, open: 0.9, bite: 0.4, tail: 0.24, worry: 1, A: 1, Ax: 19, Ay: 0.4, Az: 66, H: 1, Hx: 9, Hy: -11, Hz: 15 }],
    [0.7, { low: 1, fwd: -2, pitch: -0.08, open: 0.4, bite: 0.4 }, 'out'],
    [1.15, {}],
  ],
  legscythe: [
    [-0.55, {}],
    [-0.3, { low: -4, fwd: -5, pitch: -0.12, open: 0.2, A: 1, Ax: 44, Ay: 58, Az: 24 }, 'out'],
    [-0.1, { low: -5, fwd: -8, pitch: -0.18, hp: 0.1, open: 0.5, bite: 0.4, A: 1, Ax: 56, Ay: 46, Az: 8 }],
    [0, { low: 6, fwd: 9, pitch: 0.12, open: 0.8, bite: 0.8, A: 1, Ax: 34, Ay: 7, Az: 52 }, 'in'],
    [0.08, { low: 7, fwd: 11, pitch: 0.16, open: 0.8, bite: 0.8, over: 1, A: 1, Ax: -20, Ay: 8, Az: 52 }, 'lin'],
    [0.4, { low: 6, fwd: 9, pitch: 0.14, open: 0.6, bite: 0.6, over: 1, A: 1, Ax: -24, Ay: 9, Az: 48 }, 'out'],
    [0.66, { low: 0, fwd: 1, open: 0.2, A: 1, Ax: 26, Ay: 30, Az: 50 }],
    [1.1, {}],
  ],
  skitter: [
    [-0.55, {}],
    [-0.3, { low: 9, fwd: -9, pitch: 0.02, tail: 0.1, open: 0.3, A: 1, Ax: 20, Ay: 26, Az: 40 }, 'out'],
    [-0.06, { low: 14, fwd: -13, pitch: -0.05, hp: -0.1, tail: 0.16, open: 0.8, bite: 0.7, A: 1, Ax: 17, Ay: 22, Az: 38, quiver: 1 }],
    [0.05, { low: 11, fwd: 10, pitch: 0.06, hp: -0.12, tail: 0.1, open: 1, bite: 1, A: 1, Ax: 15, Ay: 14, Az: 66, H: 1, Hx: 9, Hy: -6, Hz: 17 }, 'out'],
    [0.46, { low: 11, fwd: 12, pitch: 0.06, hp: -0.12, tail: 0.1, open: 1, bite: 1, A: 1, Ax: 15, Ay: 12, Az: 68, H: 1, Hx: 9, Hy: -6, Hz: 17 }],
    [0.6, { low: 7, fwd: 15, pitch: 0.2, tail: 0.5, open: 0.6, bite: 0.4 }, 'out'],
    [0.8, { low: 1, fwd: -3, pitch: -0.07, tail: -0.06, open: 0.2 }],
    [1.15, {}],
  ],
  webcannon: [
    [-0.55, {}],
    [-0.36, { low: -20, fwd: -2, pitch: -0.24, hp: 0.3, tail: -0.9, full: 0.6, A: 1, Ax: 32, Ay: 3, Az: 52, open: 0.1 }, 'out'],
    [-0.24, { low: -23, fwd: 2, pitch: -0.34, hp: 0.42, tail: -2.1, full: 1.4, A: 1, Ax: 34, Ay: 0.4, Az: 54, open: 0.2, quiver: 0.5 }],
    [-0.19, { low: -23, fwd: 3, pitch: -0.34, hp: 0.42, tail: -2.14, full: 1.5, A: 1, Ax: 34, Ay: 0.4, Az: 54, open: 0.2, quiver: 1 }],
    [-0.14, { low: -18, fwd: -9, pitch: -0.4, hp: 0.36, tail: -1.9, full: -0.2, A: 1, Ax: 34, Ay: 0.4, Az: 54, open: 0.7 }, 'out'],
    [0.1, { low: -20, fwd: -3, pitch: -0.34, hp: 0.4, tail: -2, full: 0.1, A: 1, Ax: 34, Ay: 0.4, Az: 54, open: 0.4 }],
    [0.45, { low: -13, fwd: 0, pitch: -0.2, hp: 0.2, tail: -1 }],
    [1.1, {}],
  ],
  threadsnare: [
    [-0.55, {}],
    [-0.34, { low: 5, fwd: 3, pitch: 0.1, hp: 0.1, A: 1, Ax: 27, Ay: 0.4, Az: 54 }, 'out'],
    [-0.1, { low: 7.5, fwd: 4, pitch: 0.13, hp: 0.12, tail: 0.1, quiver: 0.8, open: 0.3, A: 1, Ax: 25, Ay: 0.4, Az: 50 }],
    [0, { low: -11, fwd: -5, pitch: -0.26, hp: 0.1, tail: 0.1, open: 0.9, bite: 0.6, A: 1, Ax: 36, Ay: 70, Az: 34, H: 1, Hx: 14, Hy: 1, Hz: 13 }, 'in'],
    [0.08, { low: -13, fwd: -7, pitch: -0.3, hp: 0.1, tail: 0.12, open: 1, bite: 0.7, A: 1, Ax: 39, Ay: 76, Az: 28, H: 1, Hx: 15, Hy: 2, Hz: 12 }, 'out'],
    [0.6, { low: -11, fwd: -6, pitch: -0.26, hp: 0.1, tail: 0.1, open: 0.8, bite: 0.5, quiver: 0.5, A: 1, Ax: 37, Ay: 72, Az: 30, H: 1, Hx: 14, Hy: 1, Hz: 13 }],
    [0.9, { low: 1, open: 0.2, A: 1, Ax: 28, Ay: 20, Az: 48 }],
    [1.35, {}],
  ],
  broodburst: [
    [-0.55, {}],
    [-0.3, { low: -7, pitch: -0.04, tail: 0.36, full: 0.7, open: 0.2, H: 1, Hx: 9, Hy: -3, Hz: 16 }, 'out'],
    [-0.08, { low: -12, pitch: 0.06, tail: 0.6, full: 1.3, open: 0.5, quiver: 0.8, H: 1, Hx: 10, Hy: 1, Hz: 16 }],
    [0, { low: 11.5, pitch: -0.08, tail: -0.1, full: 0.4, open: 1, bite: 0.5, A: 1, Ax: 33, Ay: 34, Az: 52, H: 1, Hx: 15, Hy: -4, Hz: 14 }, 'in'],
    [0.07, { low: 12.5, pitch: -0.09, tail: -0.11, full: -0.4, open: 1, bite: 0.5, A: 1, Ax: 36, Ay: 40, Az: 50, H: 1, Hx: 15, Hy: -3, Hz: 14 }, 'out'],
    [0.6, { low: 11, pitch: -0.08, tail: -0.07, full: -0.7, open: 0.8, bite: 0.4, A: 1, Ax: 35, Ay: 42, Az: 48, H: 1, Hx: 14, Hy: -3, Hz: 14 }],
    [0.95, { low: 4, full: -0.6, open: 0.2 }],
    [1.4, { }],
  ],
  loomsong: [
    [-0.55, {}],
    [-0.4, { low: 5, pitch: 0.04, tail: 0.2, Z: 1, open: 0.1 }, 'out'],
    [-0.1, { low: -7, fwd: -3, pitch: -0.12, hp: -0.06, tail: 0.62, Z: 1, open: 0.5, H: 1, Hx: 12, Hy: -1, Hz: 15 }],
    [0, { low: -9, fwd: 2, pitch: -0.12, hp: -0.1, tail: 0.7, Z: 1, open: 1, bite: 0.6, play: 1, A: 1, Ax: 44, Ay: 56, Az: 30, H: 1, Hx: 17, Hy: 2, Hz: 12 }, 'in'],
    [0.9, { low: -9, fwd: 2, pitch: -0.14, hp: -0.1, tail: 0.72, Z: 1, open: 1, bite: 0.6, play: 1, A: 1, Ax: 47, Ay: 60, Az: 26, H: 1, Hx: 17, Hy: 3, Hz: 12 }],
    [1.2, { low: -2, tail: 0.2, Z: 0.4, open: 0.4 }],
    [1.6, {}],
  ],
};

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

const EVERY = 14;
/** What she does then, by its number; at 0 she only waits. */
export const [WEAVES, MEASURES, WHETS, LISTENS] = [1, 2, 3, 4];
/** How far out the row is when she is at it, by how far into that she is: nearly all the way, and she takes it out again. */
export const rowAt = (into) => lerp(lerp(0.16, 0.9, ramp(0.16, 0.5, into)), 0.16, ramp(0.6, 0.9, into));

const bodyOf = (m) => (m.weaver ||= {
  now: 0, does: 0, habit: 0, calm: 1, rage: 0, P: {}, S: {}, whole: true, seen: 0, row: 0.16, glow: 0.9, woven: 0, laid: {}, trod: 0, shake: { x: 0, v: 0 }, by: { x: 0, v: 0 }, hang: { x: 0, v: 0 }, aside: { x: 0, v: 0 }, nose: { x: 0, v: 0 },
  feet: LEG.map(aFoot), act: null, s: null, eyes: 1,
});
const raise = (B, i, x, y, z, w) => { const L = B.feet[i]; if (w > L.want) { L.want = w; at(L.to, x, y, z); } };

/** Her pose this frame. `act` the blow she is about, `s` seconds from its landing, `wind` how long she winds up. */
export function poseYsmera(m, dt, { t, hk = 0, look = 0, act = null, s = null, wind = 0.55, rage = false }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  // World 1's clock, if that is what drives her (src/entities/monsterDice.js clockPhase): she sways alike for whoever looks.
  B.now = m.lookPhase == null ? B.now + dt : t + (m.phase || 0);
  const T = B.now;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const keys = act && s != null ? ACTS[act] : null;
  const P = keys ? poseAt(keys, s, wind, B.P) : B.P;
  if (!keys) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered herself for it: she comes into it by degrees.
  if (keys && (B.s == null || s < B.s - 0.3 || act !== B.act)) Object.assign(B, { whole: s < -0.3 * wind, seen: 0 });
  if (keys && !B.whole) { B.seen += dt; const k = ramp(0, 0.4, B.seen); for (const n in P) P[n] *= k; }
  Object.assign(B, { act: keys ? act : null, s: keys ? s : null, wind });
  const add = (from, by) => { for (const k in from) P[k] = (P[k] || 0) + from[k] * by; };

  /* What she does while she waits. */
  const size = m.baseScale || 1;
  const [vx, vz] = [(m.avx || 0) / size, (m.avz || 0) / size];
  const yaw = m.yaw || 0;
  const ahead = vx * sin(yaw) + vz * cos(yaw);
  const pace = ramp(0.06, 0.7, hypot(vx, vz));
  const yawing = clamp(m.yawRate || 0, -3, 3);
  const still = (1 - pace) * (1 - ramp(0.3, 0.9, abs(yawing)));
  const G = glance(m, t + 5, EVERY);
  let habit = 0;
  if (calm && !m.still) {
    const way = floor(G.what * 0.999 * 5);
    if (way !== B.habit && B.does < 0.02) B.habit = way;
    habit = way && way === B.habit ? ramp(0.03, 0.12, G.into) * (1 - ramp(0.88, 0.96, G.into)) * still : 0;
  }
  B.does += (habit - B.does) * soon(dt, calm ? 6 : 14);
  const own = (n) => (B.habit === n && !keys ? B.does : 0);
  const [weaves, measures, whets, listens] = [WEAVES, MEASURES, WHETS, LISTENS].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, calm ? 1.6 : 6);
  B.rage += ((rage ? 1 : 0) - B.rage) * soon(dt, 2);
  if (!keys) add({ low: 3.4, tail: -0.03 }, B.calm);
  add({ low: 3, pitch: 0.05, tail: 0.05 }, weaves);
  add({ low: 1.6, pitch: -0.02, hp: 0.2, H: 1, Hx: 4.4 + 2.6 * ramp(0.3, 0.46, G.into), Hy: 1 + sin(T * 1.7) * 0.4, Hz: 18 }, measures);
  add({ low: 2.4, pitch: 0.02, hp: 0.1, open: 0.42, bite: 0.5 }, whets);
  add({ low: 7, fwd: 3, pitch: 0.08, hp: -0.12, tail: 0.06, bite: 0.5, H: 1, Hx: 8, Hy: -5, Hz: 15 }, listens);
  // Struck, she has her scythes before her face, and gives.
  if (hk > 0.01) add({ low: 2.4, fwd: -5.4, pitch: -0.13, hp: 0.26, open: 0.5, A: 0.9, Ax: 9, Ay: 48, Az: 45 }, hk);
  const v = (k) => P[k] || 0;
  // Once she is badly enough hurt it does not shut again.
  const open = clamp(max(v('open'), B.rage * (0.3 + 0.06 * sin(T * 6.1) + 0.05 * sin(T * 17))), 0, 1);

  /* Her body, slung between her knees. The feet that are up let it down on that side. */
  const fast = soon(dt, keys ? 44 : 9);
  const lifts = [0, 0];
  for (const [i, L] of B.feet.entries()) if (L.u < 1) lifts[LEG[i].set] += sin(L.u * PI) / 4;
  const breath = sin(T * (1.1 + 0.9 * (1 - B.calm))) * (1 - 0.8 * listens);
  const shiver = (v('quiver') * sin(T * 53) + v('worry') * 2.4 * sin(T * 31)) * 0.012;
  const nose = spring(B.nose, clamp(ahead * 0.05, -0.05, 0.08), 40, 7, dt);
  const by = spring(B.by, clamp(-yawing * 0.16, -0.4, 0.4), 34, 6, dt);
  const b = p.body;
  const [bx, by0, bz] = YS.body;
  const low = v('low') - 0.5 * breath - 0.9 * (lifts[0] + lifts[1]) + 1.6 * pace * (keys ? 0 : 1);
  b.position.x += ((bx + v('side') + 0.8 * sin(T * 0.7) * still * B.calm) * U - b.position.x) * fast;
  b.position.y += ((by0 - low) * U - b.position.y) * soon(dt, keys ? 44 : 14);
  b.position.z += ((bz + v('fwd')) * U - b.position.z) * fast;
  ease(b, v('pitch') + nose + shiver, 0.22 * clamp(yawing * 0.12, -0.3, 0.3) + v('worry') * 0.06 * sin(T * 23), v('roll') + 0.035 * (lifts[0] - lifts[1]) + 0.012 * sin(T * 0.9) * still, fast);

  /* Her head, that looks where you are. Her face does not move; it is only shut, or it is not. */
  const h = p.head;
  const glances = calm ? G.yaw * 0.5 * (1 - B.does) : clamp(look, -0.8, 0.8);
  ease(h, v('hp') - (keys ? 0 : v('pitch') * 0.7) + (calm ? 0.08 * G.high * still * (1 - B.does) : 0) + 0.02 * breath + v('worry') * 0.08 * sin(T * 37),
    (glances + 0.62 * weaves * ramp(0.1, 0.2, G.into)) * (keys ? 0.4 : 1) + 0.16 * whets * sin(T * 2.2),
    (calm ? G.tilt * 0.2 * (1 - B.does) : 0.05 * sin(T * 1.9)) + 0.3 * measures * sin(T * 0.9) + 0.34 * listens * (sin(T * 0.5) > 0 ? 1 : -1) + 0.2 * hk, soon(dt, keys ? 40 : 5));
  p.masks.forEach((g, i) => {
    const s1 = i ? -1 : 1;
    const o = soon(dt, 30);
    g.rotation.y += (s1 * 1.42 * open - g.rotation.y) * o;
    g.rotation.z += (-s1 * 0.2 * open - g.rotation.z) * o;
    g.position.x += ((YS.hinge[0] + 1.6 * open) * s1 * U - g.position.x) * o;
    const chew = whets * (0.5 + 0.5 * sin(T * 9 + i * PI)) + (calm ? 0.12 : 0.3) * max(0, sin(T * 3.1 + i * 2));
    ease(p.fangs[i], -0.12 - 0.86 * v('bite') - 0.2 * chew - 0.2 * open, 0, s1 * (0.16 * open + 0.08 * chew), soon(dt, keys ? 40 : 12));
  });

  /* The rest of her, that comes after; and her loom on it. */
  ease(p.belly, v('tail') + 0.02 * breath - nose * 0.6 + shiver * 2, by + 0.05 * sin(T * 0.6) * still, -0.5 * b.rotation.z + by * 0.2, soon(dt, keys ? 30 : 7));
  const full = spring(B.shake, v('full'), 260, 14, dt);
  p.belly.scale.setScalar(1 + 0.012 * breath + 0.05 * clamp(full, -0.4, 1.5));
  weavesOn(m, dt, { G, weaves, keys, play: v('play') });
  hangs(m, dt, ahead, yawing);
  eggs(m, T, full);

  /* What lies on what: her hands on the thread; and which of her feet are not for standing on. */
  for (const L of B.feet) L.want = 0;
  if (v('A') > 0.02) {
    const w = v('A');
    const [x, y, z] = [v('Ax') / w, v('Ay') / w, v('Az') / w];
    for (const i of [0, 1]) raise(B, i, (i ? -1 : 1) * x + 0.6 * sin(T * 31 + i * 2) * v('quiver'), y + (i ? 0 : 5 * v('over')) + (y > 20 ? 1.2 * sin(T * 4.6 + i * 1.7) : 0), z, min(1, w));
  }
  if (whets > 0.01) { const k = 0.5 - 0.5 * cos(G.into * TAU * 5); on(m, h, _t, lerp(18, 3, k), -4 + 1.5 * k, 13); raise(B, 1, _t.x / U, _t.y / U, _t.z / U, whets); }
  if (listens > 0.01) for (const i of [0, 1]) { const tap = max(0, sin(T * 2.6 + i * 2.4)) ** 9 * ramp(0.2, 0.3, G.into); raise(B, i, (i ? -1 : 1) * 17, 0.3 + 6 * tap, 64, listens); }
  const plays = max(min(1, v('Z')), weaves);
  if (plays > 0.01) {
    for (const i of [6, 7]) {
      const s1 = LEG[i].s;
      const beat = v('play') > 0.3 ? sin(T * 19 + i * PI) : sin(T * 5 + i * PI);
      // At her weaving they beat the thread down; at her playing they go from one side of it to the other.
      if (v('Z') > weaves) on(m, p.loom, _t, s1 * (5.4 + 4.4 * beat), UP + 1.2 + 1.4 * abs(beat), lerp(ROW, FRONT, 0.5)); else on(m, p.loom, _t, s1 * 7.4, UP + 1 + 2.4 * max(0, beat), ROW + 3.4 - 1.6 * max(0, -beat));
      raise(B, i, _t.x / U, _t.y / U, _t.z / U, plays);
    }
  }
  for (const L of B.feet) L.up += (L.want - L.up) * soon(dt, keys ? 34 : 9);
  hands(m, dt, { T, H: clamp(v('H'), 0, 1), v, whets, open });
  eyes(m, dt, { T, open, listens, measures, keys, hk });
  lights(m, dt, { T, hot: keys && s < 0 ? clamp(1 + s / wind, 0, 1) : 0, hit: keys && s >= 0 ? exp(-s * 5) : 0, hk });
}

/** The row; the shuttle at the end of it. */
function weavesOn(m, dt, { G, weaves, keys, play }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = B.now;
  const goes = B.rage > 0.5 || play > 0.1 ? 0.5 + 0.4 * sin(T * (4.4 + 6 * play)) : keys ? B.row : 0.16 + 0.05 * sin(T * 0.8);
  B.row += (lerp(goes, rowAt(G.into), weaves) - B.row) * soon(dt, 7);
  setRow(p, B.row, T);
}
function setRow(p, k, T) {
  p.row.scale.x = max(0.001, k);
  p.shuttle.position.x = (-WIDE + 2 * WIDE * k) * U;
  p.shuttle.position.y = (UP + 1.2 + 0.2 * sin(T * 3)) * U;
}

/** Her train: down, whichever way up she is; and along the floor behind her, if there is not the room. */
function hangs(m, dt, ahead, yawing) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const lean = p.body.rotation.x + p.belly.rotation.x;
  const back = spring(B.hang, clamp(0.06 + ahead * 0.3, -0.3, 0.8), 26, 3.4, dt);
  const side = spring(B.aside, clamp(yawing * 0.16, -0.5, 0.5), 24, 3, dt);
  const high = on(m, p.loom, _v, 0, UP, BACK).y / U;
  const room = clamp((high - 2) / (YS.train * 2 + 4), 0.03, 1);
  const way = max(back, acos(room));
  // (It has the end of her to go over first.)
  const [one, two] = [max(min(way * 0.9, 1.5), 0.52 + lean), min(way * 1.16 + 0.04 * sin(B.now * 1.3), 1.56)];
  p.train[0].rotation.set(one - lean, 0, side * 0.5 - p.belly.rotation.z);
  p.train[1].rotation.set(two - one, 0, side * 0.6);
}

/** Her eggs, that have something in them that turns over. */
function eggs(m, T, full, out = 1) {
  YS.eggs.forEach(([x, y, z], n) => [1, -1].forEach((s, k) => {
    const i = n * 2 + k;
    const size = out * clamp(1 + 0.05 * sin(T * 1.9 + i * 1.7) + 0.34 * full, 0.4, 1.7);
    puts(m.model.eggs, i, _o.compose(at(_v, x * s, y, z), _q.setFromEuler(_e.set(0.14 * sin(T * 1.3 + i), i, 0.2 * s + 0.1 * sin(T * 1.1 + i * 2))), _s.set(size, size * (0.94 + 0.08 * sin(T * 2.3 + i)), size)));
  }));
  shares(m.model.eggs);
}

/** The two short arms at her mouth: she always has a thread between them. */
function hands(m, dt, { T, H, v, whets, open }) {
  const { palms } = m.model;
  const B = bodyOf(m);
  B.hands ||= [new Vector3(), new Vector3()];
  for (const i of [0, 1]) {
    const s = i ? -1 : 1;
    const w = T * 2.1 + i * PI;
    at(_t, s * (5.6 + 1.2 * sin(w)) + s * 3 * open, -11.4 + 1.3 * cos(w), 14.6 + 0.9 * sin(w * 0.5));
    if (H > 0.01) { const k = v('H') || 1; at(_v, (s * v('Hx')) / k + 0.3 * sin(w), v('Hy') / k + 0.3 * cos(w), v('Hz') / k); _t.lerp(_v, H); }
    if (whets > 0.01) { at(_v, s * 9, -5, 14); _t.lerp(_v, whets); }
    if (B.hands[i].lengthSq() < 1e-9) B.hands[i].copy(_t); else B.hands[i].lerp(_t, soon(dt, 16));
    palmTo(m, i, s, B.hands[i]);
  }
  shares(palms.flat());
}
/** One of those arms, to `where` from her head. Its elbow is down; or, with her chin near the floor, out to the side: and it does not go into the floor. */
function palmTo(m, i, s, where) {
  const { palms, root, parts: { head } } = m.model;
  const from = placeOf(head, root, _n);
  const high = _w.copy(where).applyMatrix4(from).y / U;
  if (high < 4) { _w.y = 4 * U; where.copy(_w.applyMatrix4(_m.copy(from).invert())); }
  at(_a, YS.palm.hip[0] * s, YS.palm.hip[1], YS.palm.hip[2]);
  const near = 1 - ramp(9, 19, _w.copy(_a).applyMatrix4(from).y / U);
  legTo(_a, where, PALM, U, s, (n, place, turned) => puts(palms[n], i, _o.compose(place, turned, ONE)), { arch: -2.2, pole: _p.set(-s * near, 1 - 0.8 * near, 0).normalize() });
}

/** Her eight eyes, that do not shut together. `gone(i)`: how far one of them has gone out. */
function eyes(m, dt, { T, open, listens = 0, measures = 0, keys, hk = 0 }, gone = null) {
  const { eyes: list, parts: p } = m.model;
  const B = bodyOf(m);
  const wide = keys ? 1.12 : lerp(1, 0.5, B.calm * (1 - measures)) + 0.2 * B.rage;
  B.eyes += (max(wide + 0.2 * open + 0.2 * hk, 0.4) * (1 - 0.6 * listens) - B.eyes) * soon(dt, 10);
  p.masks.forEach((g, k) => {
    g.updateMatrix();
    EYES.forEach(([x, y, r], n) => {
      const i = n + k * EYES.length;
      const f = fract(T * 0.19 + i * 0.377);
      const lid = gone ? 1 - gone(i) : f < 0.035 ? abs(1 - f / 0.0175) : 1;
      const s = k ? -1 : 1;
      at(_v, (x - YS.hinge[0]) * s, y - YS.hinge[1], faceZ(x, y) - YS.hinge[2] - 0.5);
      const size = r * 1.04;
      list.setMatrixAt(i, _o.compose(_v, _q.identity(), _s.set(size * (n ? 1 : 1.34), max(0.02, size * (n ? 1 : 0.94) * min(1.2, B.eyes) * lid), size)).premultiply(g.matrix));
    });
  });
  shares([list]);
}

/** What is alight in her: the seams of her, and what she has woven. */
function lights(m, dt, { T, hot, hit, hk }) {
  const { fire, bright, seen } = m.model;
  const B = bodyOf(m);
  const beat = 0.5 + 0.5 * sin(T * (1.1 + 1.6 * B.rage));
  const lit = 0.72 + 0.12 * beat + 0.1 * (1 - B.calm) + 0.2 * hot + 0.4 * hit + 0.3 * hk + 0.12 * B.rage;
  B.glow += (lit - B.glow) * soon(dt, 16);
  fire.color.setScalar(B.glow);
  bright.color.setScalar(B.glow + 0.1 + 0.1 * B.rage);
  seen.color.setScalar(clamp(0.9 + 0.2 * hot + 0.14 * B.rage, 0, 1.2));
  B.woven += (0.1 * B.rage * (0.6 + 0.4 * beat) + 0.16 * hit * B.rage - B.woven) * soon(dt, 8);
}

/* ------------------------------------------------------------ her feet, and what is on the floor ------------------------------------------------------------ */

/** Once everything else about her is known, and where she is. */
function settle(m, dt) {
  const { root, mat, woven } = m.model;
  const B = bodyOf(m);
  const rush = B.act === 'skitter' && B.s > -0.05;
  B.trod += strides(m, dt, B.feet, LEG, { unit: U, reach: rush ? 16 : 13, short: 4, high: rush ? 5 : 8, secs: rush ? [0.05, 0.1] : [0.1, 0.24], loose: (L) => L.up > 0.6 });
  root.updateWorldMatrix(true, false);
  _inv.copy(root.matrixWorld).invert();
  B.feet.forEach((L, i) => {
    if (L.up > 0.002) L.now.lerp(L.to, smooth(clamp(L.up, 0, 1)));
    limb(m, i, L.now, i > 5 ? clamp(L.up, 0, 1) : 0);
  });
  shares(m.model.legs.flat());
  spits(m, dt);
  snares(m, dt);
  brood(m, dt);
  sings(m);
  threads(m);
  m.model.thread.instanceMatrix.needsUpdate = true;
  woven.emissive.copy(mat.emissive);
  woven.emissive.r += B.woven * 0.7;
  woven.emissive.g += B.woven * 0.3;
  woven.emissive.b += B.woven;
}
/** One of her legs from her side to `foot`. */
function limb(m, i, foot, loom = 0) {
  const { legs, parts: { body, blades } } = m.model;
  const G = LEG[i];
  at(_a, ...G.hip).applyQuaternion(body.quaternion).add(body.position);
  legTo(_a, foot, i < 2 ? SCYTHE : BONES, U, G.s, (n, where, turned) => {
    if (n < 2 || i > 1) { puts(legs[n], i, _o.compose(where, turned, ONE)); return; }
    blades[i].position.copy(where);
    blades[i].quaternion.copy(turned);
    puts(legs[2], i, nothing);
  }, loom > 0 ? { most: lerp(2.2, 1.7, loom), pole: _p.set(G.s * loom, 1 - 0.5 * loom, -0.4 * loom) } : undefined);
}

/** Seen from her, where a place on the floor of the world is, `high` units over it. */
function fromFloor(m, x, z, high, out) {
  out.set(x, groundAt(m, x, z) + high * U * (m.baseScale || 1), z);
  return out.applyMatrix4(_inv);
}
/** Which way that is, from her. */
const wayOf = (m, yaw) => yaw - (m.obj?.rotation.y ?? 0) - m.model.root.rotation.y;
/**
 * What one of her blows has left on the floor: from when she begins it to `till` seconds after it, whatever she has gone on to. Where it is, and `s` as it is now;
 * or nothing.
 */
function laid(m, dt, blow, till) {
  const B = bodyOf(m);
  if (B.act === blow) {
    const was = B.laid[blow];
    if (!was || B.s < was.s - 0.3) { const w = m.windAt || m; B.laid[blow] = { x: w.x, z: w.z, yaw: w.yaw, s: B.s }; }
    const w = m.windAt;
    if (w && B.s < 0) Object.assign(B.laid[blow], { x: w.x, z: w.z, yaw: w.yaw });
    B.laid[blow].s = B.s;
  } else if (B.laid[blow]) {
    // (One that was broken off before it came down is not there.)
    if (B.laid[blow].s < 0) B.laid[blow] = null; else B.laid[blow].s += dt;
  }
  if (B.laid[blow]?.s > till) B.laid[blow] = null;
  return B.laid[blow];
}

/** A thread from `a` to `b`, `wide` units thick. */
function strand(m, i, a, b, wide) {
  const { thread } = m.model;
  _d.subVectors(b, a);
  const long = _d.length();
  if (!(wide > 0.01) || long < 1e-4) { thread.setMatrixAt(i, nothing); return; }
  _q.setFromUnitVectors(UPRIGHT, _d.divideScalar(long));
  thread.setMatrixAt(i, _o.compose(a, _q, _s.set(wide * U, long, wide * U)));
}
const none = (m, i, n = 1) => { for (let j = i; j < i + n; j++) m.model.thread.setMatrixAt(j, nothing); };

/** What goes out of the back of her, and what it is when it lands. */
export const SPAT = { from: 0.33, opens: 0.14, sinks: [1.5, 2.2] };
function spits(m, dt) {
  const { parts: p, web } = m.model;
  const B = bodyOf(m);
  const L = laid(m, dt, 'webcannon', SPAT.sinks[1]);
  const s = L ? L.s : null;
  const from = -SPAT.from * (B.wind || 1);
  const flies = s != null && s > from && s < 0 && B.whole;
  p.glob.visible = flies;
  const down = s != null && s >= 0;
  for (const o of web) o.visible = down;
  none(m, TIED.spun);
  if (!L) return;
  const spot = GREAT_KITS.ysmera.blastAt('webcannon', L.x, L.z, L.yaw);
  if (flies) {
    const f = 1 - s / from;
    on(m, p.belly, _a, ...YS.spin);
    fromFloor(m, spot.x, spot.z, 8, _b);
    p.glob.position.lerpVectors(_a, _b, f);
    p.glob.position.y += sin(f * PI) * 16 * U;
    p.glob.rotation.set(f * 9, f * 5, 0);
    p.glob.scale.setScalar(0.7 + 0.9 * f);
    strand(m, TIED.spun, _a, p.glob.position, 0.6 * (1 - f));
  }
  if (!down) return;
  const goes = ramp(0, SPAT.opens, s) * (1 + 0.14 * exp(-s * 7) * sin(s * 34));
  const sinks = 1 - ramp(...SPAT.sinks, s);
  const r = (units(SK.webcannon.r) / WEB) * goes * (0.7 + 0.3 * sinks);
  fromFloor(m, spot.x, spot.z, 0.2, _v);
  const way = wayOf(m, L.yaw);
  for (let i = 0; i < EIGHTHS; i++) puts(web, i, _o.compose(_v, _q.setFromAxisAngle(UPRIGHT, way + (i * TAU) / EIGHTHS), _s.set(max(1e-3, r), max(1e-3, sinks * (1 + 1.2 * exp(-s * 6))), max(1e-3, r))));
  shares(web);
}

/** The six threads that she has laid in the floor. */
export const SNARED = { sinks: [0.62, 1.05] };
function snares(m, dt) {
  const { snares: list } = m.model;
  const B = bodyOf(m);
  const L = laid(m, dt, 'threadsnare', SNARED.sinks[1]);
  for (const o of list) o.visible = !!L;
  if (!L) return;
  const k = L.s < 0 ? clamp(1 + L.s / (B.wind || 1), 0, 1) : 1;
  const long = units(SK.threadsnare.l) / (SNARE * LENGTHS);
  const wide = units(SK.threadsnare.w) / 17.6;
  // They can be seen, in the floor, from her out; and they come up all at once.
  const jumps = L.s < 0 ? 0 : ramp(0, 0.05, L.s) * (1 - ramp(...SNARED.sinks, L.s));
  GREAT_KITS.ysmera.lines('threadsnare', L.yaw).forEach((yaw, n) => {
    const way = wayOf(m, yaw);
    for (let j = 0; j < LENGTHS; j++) {
      const i = n * LENGTHS + j;
      const seen = L.s < 0 ? ramp(0.08 + 0.12 * j, 0.2 + 0.12 * j, k) : jumps;
      if (seen < 0.01) { puts(list, i, nothing); continue; }
      const far = (j + 0.5) * SNARE * long;
      const hum = jumps * sin(L.s * 58 + j * 1.9 + n) * exp(-L.s * 3);
      fromFloor(m, L.x + sin(yaw) * far * U * BIG, L.z + cos(yaw) * far * U * BIG, 0.1 + jumps * (5 + 2.4 * hum), _v);
      puts(list, i, _o.compose(_v, _q.setFromAxisAngle(UPRIGHT, way), _s.set(wide * (L.s < 0 ? 0.4 + 0.6 * k : 0.4 + 0.6 * jumps) * min(1, seen * 2), 0.16 + 2 * jumps, long * 1.02)));
    }
  });
  shares(list);
}

/** What was in the floor, all round her, and comes up out of it when she sits; and goes in again. */
export const HATCH = { up: 0.07, lands: 0.36, goes: [0.95, 1.2] };
const [IN, OUT] = [units(SK.broodburst.r0), units(SK.broodburst.r)];
function brood(m, dt) {
  const { mites } = m.model;
  const L = laid(m, dt, 'broodburst', HATCH.goes[1]);
  const out = !!L && L.s > -HATCH.up;
  for (const o of mites) o.visible = out;
  if (!out) return;
  const s = L.s;
  for (let i = 0; i < MITES; i++) {
    const R = monsterDice(m, 'mite', i);
    const r = lerp(IN + 5, OUT - 6, fract(i * 0.618 + 0.2));
    const turns = i % 2 ? 1 : -1;
    const runs = max(0, s - HATCH.lands);
    const a = (i / MITES) * TAU + 0.3 * R() + turns * runs * 0.9;
    const hop = clamp((s + HATCH.up) / (HATCH.lands + HATCH.up), 0, 1);
    const sinks = ramp(HATCH.goes[0], HATCH.goes[1], s + 0.12 * R());
    const size = (1.25 + 0.5 * R()) * ramp(-HATCH.up, 0.04, s);
    fromFloor(m, L.x + sin(L.yaw + a) * r * U * BIG, L.z + cos(L.yaw + a) * r * U * BIG, 13 * sin(hop * PI) - 7 * sinks, _v);
    const way = wayOf(m, L.yaw) + a + (hop < 1 ? turns * (1 - hop) * 4 + (turns * PI) / 2 : (turns * PI) / 2);
    puts(mites, i, _o.compose(_v, _q.setFromEuler(_e.set(-0.7 * cos(hop * PI) * (hop < 1 ? 1 : 0), way, 0.12 * sin(s * 41 + i), 'YXZ')), _s.set(size, max(0.01, size * (1 - sinks)), size)));
  }
  shares(mites);
}

/** Five times three strings, from her loom over her head and out to the end of the hall, and what goes down them. */
export const SUNG = { out: 0.12, off: 0.86 };
function sings(m) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const s = B.act === 'loomsong' ? B.s : null;
  const k = s == null ? 0 : s < 0 ? 0 : ramp(0, SUNG.out, s);
  const goes = s == null ? 0 : 1 - ramp(SUNG.off, SUNG.off + 0.16, s);
  if (!(k * goes > 0.01)) { none(m, TIED.song, FAN * STRINGS * BITS); return; }
  const w = m.windAt || m;
  const l = units(SK.loomsong.l);
  let i = TIED.song;
  GREAT_KITS.ysmera.lines('loomsong', w.yaw).forEach((yaw, n) => {
    for (let j = 0; j < STRINGS; j++) {
      const aside = (j - 1) * SK.loomsong.w * 0.4;
      on(m, p.loom, _a, (n - 2) * 3.8 + (j - 1) * 1.1, UP, FRONT);
      fromFloor(m, w.x + sin(yaw) * l * U * BIG + cos(yaw) * aside, w.z + cos(yaw) * l * U * BIG - sin(yaw) * aside, 1, _b);
      _w.copy(_a);
      for (let q = 1; q <= BITS; q++) {
        const f = (q / BITS) * k;
        _c.lerpVectors(_a, _b, f);
        // (It stands where it is made fast, and hums between.)
        _c.y += sin(f * PI) * (-6 + 3.4 * sin(s * 67 + j * 2 + n) * exp(-s * 1.6)) * U;
        strand(m, i++, _w, _c, (0.7 + 0.5 * max(0, sin(s * 26 - q * 1.6 + n))) * goes);
        _w.copy(_c);
      }
    }
  });
}

/** What she has between her hands; and what goes from the shuttle to where the row began. */
function threads(m) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const reach = YS.palm.hand - 0.6;
  [_a, _b].forEach((v, i) => { m.model.palms[2][0].getMatrixAt(i, _m); at(v, reach, -0.4, 0).applyMatrix4(_m).applyMatrix4(placeOf(p.head, m.model.root, _n)); });
  strand(m, TIED.hands, _a, _b, 0.34);
  on(m, p.shuttle, _a, 0, 0.4, 0);
  on(m, p.loom, _b, WIDE, UP + 1.8, ROW + 2.6);
  strand(m, TIED.pick, _a, _b, 0.3 * (B.row < 0.97 ? 1 : 0));
}

/* ------------------------------------------------------------ her end ------------------------------------------------------------ */

/**
 * Seconds after she is struck down: she cries out; her legs give; she is on the floor. The two behind go up on her loom, and the shuttle goes across; and that is all of it.
 * Her face shuts, and her eyes go, one by one; and she is folded up, as they are.
 */
export const DONE = { cries: 0.5, gives: [0.3, 0.92], reaches: [0.98, 1.4], weaves: [1.4, 2.2], shuts: [2.2, 2.6], blinks: [2.5, 3.2], folds: [2.4, 3.2], dims: [3.2, 3.8], gone: 3.9 };
/** What of her can be on the floor: on which of her pieces, and where on it, and how far that is from the skin. */
const RESTS = [['body', 0, -3.4, 4, 2.8], ['body', 0, -3.4, -4, 2.8], ['belly', 0, -1, -14, 7], ['belly', 0, -0.6, -24, 7.6], ['belly', 0, 0, -33, 4.8], ['head', 0, -7, 6, 4], ['head', 2, -11, 11, 1.5], ['head', -2, -11, 11, 1.5]];
export function finishes(m, dt, u, side) {
  const { root, parts: p, mat, fire, bright, seen, woven, thread } = m.model;
  const B = bodyOf(m);
  const T = (B.now += dt);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.updateWorldMatrix(true, false);
  _inv.copy(root.matrixWorld).invert();
  const D = (B.end ||= { row: B.row, feet: B.feet.map((L) => L.now.clone()), hands: (B.hands || [_v, _v]).map((h) => h.clone()) });
  const k = soon(dt, 18);
  const cry = ramp(0, 0.28, u) * (1 - ramp(0.36, 0.8, u));
  const down = ramp(...DONE.gives, u);
  const jolt = u > DONE.gives[1] ? exp(-(u - DONE.gives[1]) * 8) * sin((u - DONE.gives[1]) * 26) : 0;
  const up = ramp(...DONE.reaches, u) * (1 - ramp(DONE.folds[0], DONE.folds[0] + 0.4, u));
  const row = lerp(D.row, 1, clamp((u - DONE.weaves[0]) / (DONE.weaves[1] - DONE.weaves[0]), 0, 1));
  const shuts = ramp(...DONE.shuts, u);
  const folds = ramp(...DONE.folds, u);
  const open = max(cry, 0.55 * (1 - ramp(0.9, 1.3, u))) * (1 - shuts) + 0.28 * ramp(1, 1.4, u) * (1 - shuts);
  const b = p.body;
  // First the one side of her goes, and then the other.
  ease(b, -0.5 * cry - 0.04 * down, 0, side * 0.2 * sin(down * PI) + 0.03 * jolt, k);
  ease(p.head, 0.2 * cry + 0.05 * down + 0.16 * folds, side * 0.5 * ramp(1, 1.5, u) * (1 - shuts), 0.3 * cry * sin(u * 30) + side * 0.16 * folds, k);
  ease(p.belly, 0.2 * cry + 0.05 * down, side * 0.1 * down * (1 - folds), 0, k);
  p.belly.scale.setScalar(1);
  p.masks.forEach((g, i) => {
    const s = i ? -1 : 1;
    g.rotation.y += (s * 1.42 * open - g.rotation.y) * k;
    g.rotation.z += (-s * 0.2 * open - g.rotation.z) * k;
    g.position.x += ((YS.hinge[0] + 1.6 * open) * s * U - g.position.x) * k;
    ease(p.fangs[i], -0.12 - 1.1 * max(cry, down), 0, s * (0.16 * open + 0.3 * down * (1 - 0.6 * folds)), k);
  });
  b.position.x += (0 - b.position.x) * k;
  b.position.z += ((YS.body[2] - 5 * cry) * U - b.position.z) * k;
  // On the floor, by whatever of her is lowest.
  const high = (YS.body[1] + 9 * cry) * U;
  b.position.y = 0;
  let lies = 0;
  for (const [n, x, y, z, r] of RESTS) lies = max(lies, r * U + 0.01 - on(m, p[n], _v, x, y, z).y);
  b.position.y = max(lies, lerp(high, lies, down) + 0.03 * jolt);

  /* The row. */
  B.row = row;
  setRow(p, row, T);
  const told = ramp(DONE.weaves[1] - 0.1, DONE.weaves[1] + 0.2, u);
  const dims = ramp(...DONE.dims, u);
  hangs(m, dt, 0, 0);
  eggs(m, T, -0.6 * down - 0.6 * folds, 1 - 0.5 * folds);
  eyes(m, dt, { T, open, keys: !folds }, (i) => ramp(0, 0.12, u - lerp(DONE.blinks[0], DONE.blinks[1] - 0.12, ((i * 3) % 8) / 7)));

  /* Her legs. */
  B.feet.forEach((L, i) => {
    const G = LEG[i];
    const late = 0.05 * ((i * 5) % 8);
    const slides = ramp(0.24 + late * 0.6, 0.8 + late * 0.4, u);
    const draws = ramp(DONE.folds[0] + late, DONE.folds[1] - 0.35 + late, u);
    const still = 1 - ramp(0.9, 1.8, u);
    at(_t, G.x * lerp(1.42, 0.3, draws), 0.3, lerp(G.z * 1.3, G.z * 0.4 - 3, draws));
    L.now.copy(D.feet[i]).setY(D.feet[i].y * (1 - slides)).lerp(_t, slides);
    L.now.y += (6 * sin(draws * PI) + max(0, 2.4 * still * sin(u * 23 + i * 2.1)) * down) * U;
    if (i < 2 && cry > 0.01) { at(_v, G.s * 40, 74 + 4 * sin(u * 31 + i), 22); L.now.lerp(_v, cry); }
    if (i > 5 && up > 0.01) { const beat = sin(u * 16 + i * PI); on(m, p.loom, _v, G.s * 7.4, UP + 1 + 2 * max(0, beat), ROW + 3); L.now.lerp(_v, up); }
    limb(m, i, L.now, i > 5 ? 0.2 * up : 0);
  });
  for (const i of [0, 1]) {
    const s = i ? -1 : 1;
    // Her hands come together, under her chin.
    at(_t, s * lerp(13, 1.6, max(down, shuts)), lerp(2, -9.4, down), lerp(12, 14, down));
    B.hands[i].copy(D.hands[i]).lerp(_t, ramp(0, 0.3, u));
    palmTo(m, i, s, B.hands[i]);
  }
  shares([...m.model.legs.flat(), ...m.model.palms.flat()]);
  none(m, 0, STRANDS);
  threads(m);
  if (folds > 0.02) none(m, TIED.hands);
  thread.instanceMatrix.needsUpdate = true;
  for (const o of [p.glob, ...m.model.web, ...m.model.snares, ...m.model.mites]) o.visible = false;
  fire.color.setScalar(max(0.05, (0.85 + 0.4 * cry) * (1 - ramp(0.8, 2.2, u) * 0.7) * (1 - dims)));
  bright.color.setScalar(max(0.06, (0.9 + 0.3 * told) * (1 - 0.94 * dims)));
  seen.color.setScalar(1 - 0.3 * down);
  const glow = 0.34 * told * (1 - dims);
  mat.emissive.setRGB(0, 0, 0);
  woven.emissive.setRGB(glow * 0.7, glow * 0.34, glow);
  return { cried: u > 0.04, fell: u >= DONE.gives[1] - 0.04, row, told: told > 0.5, shut: shuts > 0.9, out: u >= DONE.blinks[1] };
}

/* ------------------------------------------------------------ what the game calls (src/entities/greatBossAI.js) ------------------------------------------------------------ */

export const ysmeraPose = () => (p, { dt, t, ctx, atk, s, windS, enraged }, m) => {
  poseYsmera(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, act: atk, s: atk ? s : null, wind: windS, rage: !!enraged });
  return { level: true };
};
export function dead(m, dt, c, { safe, sfx, fl }, scale, pal) {
  const o = m.obj;
  const g = m.game;
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  if (!m.weaver) poseYsmera(m, dt, { t: 0 });
  const { cried, fell, row, told, shut, out } = finishes(m, dt, c.u, c.side || 1);
  const once = (name, when, act) => {
    if (!when || fl[name]) return;
    fl[name] = true;
    safe(act);
  };
  once('cried', cried, () => { sfx(g, 620, 1, 'sawtooth', 0.08, -420); sfx(g, 96, 0.9, 'sawtooth', 0.1, -40); g.shake(0.5); });
  once('fell', fell, () => { g.fx.dust(m.x, m.y, m.z, 24, 4.4, pal.dust); g.shake(0.8); sfx(g, 56, 0.8, 'triangle', 0.2, -24); sfx(g, 180, 0.3, 'square', 0.06, -120); });
  for (let i = 2; i <= 9; i++) once(`pick${i}`, fell && row >= i / 10 && c.u > DONE.weaves[0], () => sfx(g, 300 + i * 44, 0.12, 'triangle', 0.06, 30));
  once('told', told, () => { sfx(g, 520, 1.6, 'sine', 0.09, 0); sfx(g, 780, 1.6, 'sine', 0.06, 0); sfx(g, 1040, 1.4, 'sine', 0.04, 0); g.vfx.ring(m.x, m.y + 0.3, m.z, { r0: 1, r1: 8, life: 1.2, color: 0xc8b0ff, thick: 0.12 }); });
  once('shut', shut, () => sfx(g, 240, 0.12, 'square', 0.06, -130));
  once('bossFell', out, () => { sfx(g, 130, 1.4, 'sine', 0.08, -70); g.vfx.ring(m.x, m.y + 0.2, m.z, { r0: 1, r1: 10, life: 1.2, color: 0x8a5cd0, thick: 0.12 }); });
  if (cried && !fell) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'cry', 24)) g.fx.emit(m.x + (R() - 0.5) * scale * 2, m.y + (1.4 + R()) * scale, m.z + (R() - 0.5) * scale * 2, (R() - 0.5) * 4, 1 + 3 * R(), (R() - 0.5) * 4, pal.glow[floor(R() * 3)], 0.14, 0.7, -9);
    });
  }
}
