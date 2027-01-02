import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../data/grandBosses.js';
import { carriage, clamp, ease, glance, lerp, ramp, soon, spring } from '../beastMoves.js';
import { specialKeys } from '../bossSpecials.js';
import { clock } from '../elfRig.js';
import { giveFeet, poseFoot } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { along } from './fighterBody.js';
import { INKBLOT, INKBLOT_U as U, inkblotForm } from './inkblotForm.js';
import { carriedOn } from './leap.js';

/**
 * The Blot: how its pieces (src/entities/grand/inkblotForm.js) hang together, and how it goes. It is never still: waves run down the back of it, and round
 * its sides, and out at its fingers. It is never quite the same shape, and is always the same on both sides; so nothing of it is ever put out to
 * the one side and not to the other, and its legs go two and two. It can stand up out of a puddle, and go back into one, whenever it likes.
 *
 *   runoff      up on end as tall as it can, and then it lets go of itself, and there is ink to the edge of the circle
 *   slurp       back on its haunches with its mouth open; and out, a tongue of itself down the lane, and in again with what it has found there
 *   splashdown  it jumps, and comes down flat, and gets up out of what is left
 *   spatter     it shakes, in and out, and what flies off it bursts where it lands
 *   tendrils    both its forefeet down as hard as it can, and five arms of it along the floor
 *   mirrorblot  (src/entities/grand/specials/inkblot.js) it lies open like a book, and is shut
 *
 * Left alone it opens all its waves and shuts them, as a moth does; or it lies down in a puddle and looks up out of it; or it puts its head down and tries
 * to lick up what it has dripped. And now and then it gets somebody from chapter four nearly right, head and shoulders and a face; and then they run.
 */
const { abs, cos, exp, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
const V = INKBLOT;
const NEVER = { test: () => false };
const AT_IT = /wind|runoff|slurp|splashdown|spatter|tendrils|mirrorblot|recover/;
const SIDES = [1, -1];
const LEAP = { boss: GRAND_BOSSES.inkblot, kit: GRAND_KITS.inkblot.kit, skill: GRAND_BOSSES.inkblot.skills.splashdown };

/* ------------------------------ what runs over it ------------------------------ */

const RUNS = new WeakSet();
/** A wave that goes through a piece of it from front to back, always: two bends of it, a quarter of the wave apart. The same on both sides of it. */
function ripples(o, { amp = 0.5, each = 9, cy = 0 } = {}) {
  const mesh = o.children.find((c) => c.isMesh);
  const g = mesh.geometry;
  if (!RUNS.has(g)) {
    RUNS.add(g);
    const p = g.getAttribute('position');
    g.morphAttributes.position = [sin, cos].map((f) => {
      const a = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i) / U, p.getY(i) / U - cy, p.getZ(i) / U];
        const r = Math.hypot(x, y) || 1;
        const w = f((z / each) * TAU + y * 0.16 + abs(x) * 0.3) * amp * U * min(1, r / 4);
        a[i * 3] = (x / r) * w;
        a[i * 3 + 1] = (y / r) * w;
      }
      return new THREE.Float32BufferAttribute(a, 3);
    });
    g.morphTargetsRelative = true;
  }
  mesh.updateMorphTargets();
  return mesh;
}

export function buildInkblot() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const form = inkblotForm();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const from = (at, base, side = 1) => [at[0] * side - base[0] * side, at[1] - base[1], at[2] - base[2]];
  const pairOf = (parent, id, at, base) => SIDES.map((side, i) => Object.assign(joint(Array.isArray(parent) ? parent[i] : parent, from(at, base, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const body = joint(root, V.body);
  body.name = 'frame';
  const hull = joint(body, [0, 0, 0], 'hull');
  const head = joint(body, from(V.head, V.body), 'head');
  const jaw = joint(head, from(V.jaw, V.head), 'jaw');
  const eyes = pairOf(head, 'eye', V.eye, V.head);
  const waves = V.crest.map((at, i) => pairOf(hull, `wave${'ABC'[i]}`, at, V.body));
  const tail = [joint(hull, from(V.tail[0], V.body), 'tailA')];
  tail.push(joint(tail[0], from(V.tail[1], V.tail[0]), 'tailB'));
  const figure = joint(hull, from(V.figure, V.body), 'figure');
  figure.visible = false;
  const pool = joint(root, [0, 0.1, 0], 'pool');
  const word = joint(root, [0, 0.2, 0], 'sorry');
  word.visible = false;
  const limbs = [['fore', 'shin', V.fore], ['mid', 'midshin', V.mid], ['hind', 'hindshin', V.hind]].map(([a, b, at]) => {
    const hips = pairOf(body, a, at[0], V.body);
    const knees = pairOf(hips, b, at[1], at[0]);
    return { hips, knees, feet: pairOf(knees, 'foot', at[2], at[1]) };
  });
  const legs = limbs.flatMap(({ hips, knees, feet }, k) => hips.map((hip, i) => ({ hip, knee: knees[i], foot: feet[i], bend: k ? -1 : 1, sole: V.sole * U, toe: 2.4 * U, heel: 1.6 * U, wide: 0.9 })));
  const model = {
    root, body, mat, tris: form.tris,
    parts: { body, hull, head, jaw, eyes, waves, tail, figure, pool, word, fire, feet: legs.map((l) => l.foot), legs: legs.map((l) => l.hip), bust: head, strikers: [{ node: head, kind: 'jaw' }, ...limbs[0].feet.map((node) => ({ node, kind: 'claw' }))] },
  };
  model.runs = [ripples(hull, { amp: 0.62 }), ripples(head, { amp: 0.34, each: 8 }), ...waves.flat().map((o) => ripples(o, { amp: 0.5, each: 8, cy: -4 }))];
  // They go two and two, the hind ones first and it runs up to the front of it.
  giveFeet(model, { legs, lift: 0.16, soft: 0.05, stride: 0.72, stay: [0.62, 0.42], beats: [0, 1, 2].map(() => [0.62, 0.62, 0.3, 0.3, 0, 0]), heels: false, roll: 0, busy: AT_IT, air: NEVER, give: 0.5, round: 0.5 });
  model.walk.aloft = 4;
  // (What it stands in stays on the floor, however far its legs let it down.)
  const { settle } = model;
  model.settle = (m, dt) => { settle(m, dt); pool.position.y = 0.006 - root.position.y; };
  model.walk.legs.forEach((L, i) => { L.rest.x = (i & 1 ? -1 : 1) * V.wide[i >> 1] * U; poseFoot(model, i); });
  return model;
}

/* ------------------------------------------------------------ what it does with itself ------------------------------------------------------------ */

/*
 * low, fwd, up in metres of the model; pitch (nose down), rear (up about its hind feet); neck and nod (down); out: how far its head is before it;
 * jaw; shut: its eyes, and less than 0 wide; flare: its waves open out to the sides; curl: and lean ahead; surge: how high they run; tall, and melt: from
 * nothing to all of it gone into a puddle; slim: it is pressed thin from both sides; tail (up); face: somebody is coming up out of its back; and each pair
 * of feet from where they stand, out from each other, up and ahead, and how far their toes are down: f the fore ones, h the hind ones.
 */
const REST = Object.fromEntries(['low', 'fwd', 'up', 'pitch', 'rear', 'neck', 'nod', 'out', 'jaw', 'shut', 'flare', 'curl', 'surge', 'tall', 'melt', 'slim', 'tail', 'face', 'laps', 'gone', 'pool', ...['f', 'h'].flatMap((f) => ['x', 'y', 'z', 't'].map((k) => f + k))].map((k) => [k, 0]));
const FLAT = { melt: 1, flare: 1.1, shut: -0.3, pool: 1 };
/** Out of a puddle and on to its feet, from `s`. */
const rises = (s) => [[s, FLAT], [s + 0.34, { ...FLAT, melt: 0.5, flare: 0.6, tall: 0.5, pool: 0.8, surge: 0.8 }, 'in'], [s + 0.6, { melt: 0, tall: 0.22, neck: -0.2, surge: 1, pool: 0.3, flare: 0.3 }, 'out'], [s + 0.9, {}]];

const RUNOFF = [
  [-1.25, {}],
  [-0.95, { low: 0.2, neck: 0.2, nod: 0.2, flare: 0.5, curl: -0.1, surge: 0.5, fz: -0.1, hz: 0.1 }, 'out'],
  [-0.4, { low: -0.1, rear: 0.62, tall: 0.7, neck: -0.1, nod: 0.3, flare: -0.5, curl: -0.2, surge: 1, jaw: 0.3, fy: 0.9, fz: 0.1, ft: 0.9, hz: 0.14, shut: 0.4 }, 'out'],
  [-0.12, { low: -0.14, rear: 0.76, tall: 1, neck: -0.2, nod: 0.2, flare: -0.7, curl: -0.3, surge: 1.4, jaw: 0.6, fy: 1.2, fz: 0.24, ft: 0.6, hz: 0.14, shut: 1 }],
  [0, { ...FLAT, melt: 0.86, shut: 1 }, 'in'],
  [0.08, FLAT, 'out'],
  ...rises(0.62),
];
const SLURP = [
  [-1.15, {}],
  [-0.8, { low: 0.1, fwd: -0.16, pitch: 0.06, neck: 0.2, nod: 0.06, jaw: 0.3, flare: 0.2, curl: -0.3, surge: 0.4, fz: 0.2, hz: -0.1 }, 'out'],
  [-0.14, { low: 0.3, fwd: -0.44, pitch: 0.02, neck: 0.16, nod: -0.24, jaw: 1, shut: -0.3, flare: 0.3, curl: -0.7, surge: 1, tail: 0.6, fz: 0.34, hz: -0.1, fx: 0.1 }],
  [0, { low: 0.34, fwd: 0.3, pitch: 0.08, neck: 0.3, nod: -0.16, out: 0.4, jaw: 1.25, shut: 0.5, flare: -0.3, curl: 0.5, surge: 0.5, fz: 0.34, fx: 0.16, hz: -0.06 }, 'in'],
  [0.22, { low: 0.36, fwd: 0.34, pitch: 0.08, neck: 0.3, nod: -0.16, out: 0.45, jaw: 1.25, shut: 0.5, curl: 0.6, surge: 0.5, fz: 0.34, fx: 0.16 }],
  [0.52, { low: 0.2, fwd: -0.3, neck: 0, nod: -0.1, jaw: 1, shut: 0.9, curl: -0.3, surge: 1.4, flare: 0.3, fz: 0.34, fx: 0.16 }, 'lin'],
  [0.66, { low: 0.1, fwd: -0.16, neck: -0.24, nod: -0.3, jaw: 0, shut: 1, surge: 1.6, tall: 0.1, fz: 0.2 }, 'out'],
  [0.86, { neck: 0.1, nod: 0.24, jaw: 0.2, shut: 0.4, surge: 0.8 }],
  [1.2, {}],
];
const DOWN = [
  [-1.35, {}],
  [-0.9, { low: 0.4, fwd: -0.2, pitch: 0.1, neck: -0.1, nod: -0.1, flare: -0.4, curl: -0.4, surge: 0.6, tall: -0.2, slim: -0.2, shut: -0.2, fz: -0.06, hz: 0.1 }, 'out'],
  [-0.56, { low: 0.5, fwd: -0.24, pitch: 0.14, neck: -0.16, flare: -0.6, curl: -0.6, surge: 1, tall: -0.3, slim: -0.24, hz: 0.14 }],
  [-0.38, { up: 0.5, rear: 0.4, tall: 0.5, slim: 0.14, neck: -0.2, flare: 0.1, curl: -0.5, surge: 0.4, tail: -0.4, gone: 0.16, fy: 0.5, fz: 0.3, ft: 0.3, hy: 0.3, hz: -0.3, ht: 1 }, 'out'],
  [-0.16, { up: 1.9, pitch: 0.34, tall: -0.1, slim: -0.2, neck: -0.1, jaw: 0.5, flare: 1.3, curl: 0.1, tail: 0.5, gone: 0.72, fy: 1, fz: 0.2, fx: 0.5, ft: -0.3, hy: 1, hz: -0.2, hx: 0.5, ht: 0.4 }, 'out'],
  [0, { ...FLAT, melt: 0.8, gone: 1, shut: 1 }, 'in'],
  [0.07, { ...FLAT, gone: 1 }, 'out'],
  ...rises(0.5).map(([t, p, e]) => [t, { ...p, gone: 1 }, e]),
];
const IN = { slim: 0.34, tall: 0.3, flare: -0.6, curl: -0.1, shut: 0.9, low: -0.04 };
const OUT = { slim: -0.26, tall: -0.18, flare: 0.8, curl: 0.2, shut: -0.2, jaw: 0.3, low: 0.16 };
const SPATTER = [
  [-1.5, {}],
  [-1.2, { low: 0.2, neck: 0.3, nod: 0.3, flare: 0.1, curl: 0.2, surge: 0.5, fx: 0.12, hx: 0.12 }, 'out'],
  [-1, { ...IN, surge: 1, fx: 0.12, hx: 0.12 }], [-0.84, { ...OUT, surge: 1, fx: 0.12, hx: 0.12 }], [-0.7, { ...IN, surge: 1.4, fx: 0.12, hx: 0.12 }], [-0.56, { ...OUT, flare: 1, surge: 1.4, fx: 0.12, hx: 0.12 }], [-0.44, { ...IN, surge: 1.6, fx: 0.12, hx: 0.12 }],
  [-0.3, { ...OUT, flare: 1.3, jaw: 0.8, surge: 2, neck: -0.3, fx: 0.16, hx: 0.16 }, 'out'],
  [0, { low: 0.24, slim: -0.1, neck: 0.4, nod: 0.3, flare: 0.4, curl: 0.5, surge: 0.4, shut: 1, fx: 0.12, hx: 0.12 }],
  [0.3, { low: 0.28, neck: 0.4, nod: 0.36, flare: 0.3, curl: 0.5, surge: 0.5, shut: 1, fx: 0.12, hx: 0.12 }],
  [0.7, { low: 0.06, neck: 0, nod: 0.1, shut: -0.2, surge: 0.8 }],
  [1.1, {}],
];
const SLAM = { low: 0.36, pitch: 0.1, neck: 0.16, nod: 0.06, flare: 1.2, curl: 0.7, shut: 1, surge: 1.4, fz: 0.3, fx: 0.3, hz: 0.1, hx: 0.1, pool: 0.5 };
const ARMS = [
  [-1.4, {}],
  [-1, { low: 0.2, fwd: -0.1, neck: 0.2, flare: -0.3, curl: -0.3, surge: 0.6, hz: 0.16 }, 'out'],
  [-0.5, { low: 0.06, rear: 0.6, neck: -0.1, nod: 0.24, jaw: 0.4, flare: 0.6, curl: -0.4, surge: 1, fy: 0.9, fz: 0.1, fx: 0.3, ft: 0.6, hz: 0.2, hx: 0.1 }, 'out'],
  [-0.13, { low: 0.02, rear: 0.8, neck: -0.24, nod: 0.2, jaw: 0.8, flare: 0.9, curl: -0.6, surge: 1.6, fy: 1.3, fz: 0.3, fx: 0.44, ft: 0.3, hz: 0.2, hx: 0.1 }],
  [0, { ...SLAM, low: 0.28 }, 'in'],
  [0.1, SLAM, 'out'],
  [0.46, { ...SLAM, surge: 1 }],
  [0.8, { low: 0.14, neck: 0.1, flare: 0.3, surge: 1.4, shut: 0.2, fz: 0.1, fx: 0.1 }],
  [1.2, {}],
];
export const MOVES = { runoff: { wind: 1.25, rows: RUNOFF }, slurp: { wind: 1.15, rows: SLURP }, splashdown: { wind: 1.35, rows: DOWN }, spatter: { wind: 1.5, rows: SPATTER }, tendrils: { wind: 1.4, rows: ARMS } };

/** The signature: it shuts itself, and opens as wide as it goes; at every pair of blots it beats once; and then it is folded down the middle. */
const OPEN = { low: 0.2, flare: 1.35, curl: 0.1, slim: -0.3, neck: 0.1, nod: -0.1, jaw: 0.3, shut: -0.3, surge: 0.8, fx: 0.2, hx: 0.2 };
const BEAT = { ...OPEN, flare: 0.5, slim: -0.12, low: 0.06, tall: 0.2, neck: -0.2, surge: 1.6 };
const SHUT = { slim: 0.72, tall: 0.5, flare: -1.15, curl: 0.2, neck: 0.1, shut: 1, surge: 0.3, fx: -0.34, hx: -0.34 };
const SPECIAL = [
  [-1.2, {}],
  [-0.8, { ...SHUT, slim: 0.5, flare: -0.9, low: 0.06 }, 'io'],
  [-0.46, { ...SHUT, slim: 0.56, low: 0.04 }],
  [-0.12, { ...OPEN, flare: 1.5 }, 'out'],
  ...[0, 1, 2, 3].flatMap((i) => [[0.02 + i * 0.2, BEAT, 'out'], [0.11 + i * 0.2, OPEN, 'in']]),
  [0.96, { ...OPEN, flare: 1.55, neck: -0.2, slim: -0.36 }, 'out'],
  [1.25, SHUT, 'in'],
  [1.42, { ...SHUT, tall: 0.6 }],
  [1.7, { low: 0.16, flare: 0.5, slim: -0.2, surge: 1.6 }, 'out'],
  [2.2, {}],
];

/* What it does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
const PUDDLE = { ...FLAT, neck: 0, shut: 0, pool: 0.8 };
const LAPS = { low: 0.2, pitch: 0.1, neck: 0.5, nod: 0.34, jaw: 0.3, out: 0.1, shut: 0.3, tail: 0.3 };
const KEEPS = { low: 0.1, neck: 0.2, nod: 0.1, shut: 0.5, surge: 0.1, flare: 0.5, curl: -0.3 };
const HABITS = [
  ['moth', [[0.3, {}], [1.4, { flare: 1.3, curl: -0.1, low: 0.1, surge: 0.4, shut: 0.4 }], [2.4, { flare: -0.7, low: 0.04, shut: 0.6 }], [3.5, { flare: 1.35, curl: -0.1, low: 0.1, surge: 0.4 }], [4.6, { flare: -0.7, shut: 0.9 }], [5.6, { flare: 1, surge: 0.8 }], [6.8, {}]]],
  ['puddle', [[0.3, {}], [1.2, { ...PUDDLE, melt: 0.4, tall: -0.2 }, 'in'], [1.9, PUDDLE, 'out'], [3.2, { ...PUDDLE, neck: -0.2, shut: -0.2 }], [4.2, { ...PUDDLE, shut: 0.9 }], [5.2, { ...PUDDLE, neck: -0.1 }], [6, { melt: 0.4, tall: 0.5, pool: 0.6, flare: 0.5, surge: 1 }, 'in'], [6.6, { tall: 0.2, neck: -0.2, surge: 1.2 }, 'out'], [7.4, {}]]],
  ['laps', [[0.3, {}], [1.2, { ...LAPS, laps: 0 }], [1.5, { ...LAPS, laps: 1 }], [4, { ...LAPS, laps: 1, fwd: 0.12 }], [4.5, { neck: -0.1, nod: -0.2, jaw: 0.5, shut: -0.2 }, 'out'], [5.4, { nod: 0.3, shut: 0.9 }], [6.6, {}]]],
  ['remembers', [[0.3, {}], [1.1, { ...KEEPS, surge: 0.7 }], [2.8, { ...KEEPS, face: 1 }, 'out'], [4.6, { ...KEEPS, face: 1, neck: 0.1, shut: 0.9 }], [5.1, { ...KEEPS, face: 0.8, surge: 0.4, shut: -0.2 }, 'in'], [6, { low: 0.26, neck: 0.5, nod: 0.4, shut: 1, surge: 1.2 }], [7.4, { low: 0.2, neck: 0.46, nod: 0.36, shut: 0.9 }], [8.6, {}]]],
];
export const INKBLOT_KIND = { habits: HABITS, beat: { every: 10 } };
const { every: EVERY } = INKBLOT_KIND.beat;

/** How far a point of the body goes as it is turned by `a` about its hind feet: [up, ahead], in units. */
const about = (a) => { const [y, z] = [V.body[1] - V.hind[0][1], V.body[2] - V.hind[0][2]]; return [y * cos(a) + z * sin(a) - y, -y * sin(a) + z * cos(a) - z]; };
const mixed = ([a, b, k]) => { const out = {}; for (const q in REST) out[q] = lerp(a?.[q] || 0, b?.[q] || 0, k); return out; };

/** Its pose this frame. */
export function goes(m, dt, info, move) {
  const { parts: p, walk: W } = m.model;
  const { ctx, atk, s, windS, enraged } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.blot ||= { calm: 1, sway: { x: 0, v: 0 }, nod: { x: 0, v: 0 }, jolt: 0, shut: 0, six: 0, flow: 0, dry: 0 });
  const C = carriage(m, dt, { t, look, breaths: 1.7, every: 3.4 });
  const { pace, run } = C;
  const calm = !atk && !m.special && /^(idle|wander)$/.test(m.state || 'idle');
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  B.jolt = max(hk, B.jolt - dt * 2.2);

  const G = glance(m, t, EVERY);
  const T = G.into * EVERY;
  if (calm) { if (T < 0.3) B.habit = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null; } else B.habit = null;
  const cast = m.special && !m.special.broken ? specialKeys(m, SPECIAL) : null;
  const at = move || cast;
  const P = move ? along(move.rows, REST, s, windS, move.wind) : cast ? mixed(cast) : B.habit ? along(B.habit[1], REST, T, 1, 1) : REST;
  const own = at ? 1 : ramp(0.6, 1, C.still);
  const v = (k) => P[k] * own;
  m.habit = !at && own > 0.5 && B.habit && T > 0.3 && T < B.habit[1].at(-1)[0] ? B.habit[0] : null;
  const rate = soon(dt, at ? 52 : 12);
  const melt = clamp(v('melt'), 0, 1);

  /* The waves that run through it. */
  B.flow += dt * (2.1 + 1.6 * run + 0.9 * enraged + 2.4 * B.jolt + 1.4 * min(2, abs(v('surge'))));
  const flow = B.flow;
  const high = 0.7 + 0.4 * v('surge') + 0.5 * B.jolt + 0.2 * enraged + 0.3 * pace;
  for (const o of m.model.runs) { o.morphTargetInfluences[0] = high * cos(flow * 1.7); o.morphTargetInfluences[1] = high * sin(flow * 1.7); }

  /* The whole of it, on its feet, or tipped up over its hind ones, or on the floor. */
  const rear = v('rear');
  const [ry, rz] = about(rear);
  const b = p.body;
  const bob = pace * 0.05 * sin(W.phase * TAU * 2);
  const stands = (V.body[1] + ry + 5 * v('tall') * (1 - melt)) * U - v('low') - pace * 0.05 - hk * 0.08 + bob + C.breath * 0.02;
  const ahead = atk === 'splashdown' && s > -0.56 ? carriedOn(m, LEAP, v('gone'), s) / (m.baseScale || 1.9) : 0;
  b.position.x = 0;
  b.position.y += (lerp(stands, 4.6 * U, melt ** 0.5) + v('up') - b.position.y) * rate;
  b.position.z += ((V.body[2] + rz) * U + v('fwd') + ahead - b.position.z) * (ahead ? 1 : rate);
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.16, -0.3, 0.3), 30, 7, dt);
  const tip = (v('pitch') - rear + 0.06 * run * pace + 0.05 * pace * cos(W.phase * TAU * 2) - hk * 0.1) * (1 - melt);
  ease(b, tip, 0, 0, rate);

  /* Its shape: what it loses one way it gains another. */
  const [tall, slim] = [v('tall'), v('slim')];
  const breathe = 0.02 * C.breath + 0.03 * B.jolt * sin(t * 30);
  const wide = (1 - 0.14 * tall) * (1 - 0.62 * slim) * (1 + 0.62 * melt) * (1 - breathe);
  const up = (1 + 0.34 * tall) * (1 + 0.1 * max(0, slim)) * (1 - 0.74 * melt) * (1 + breathe);
  const long = (1 - 0.1 * tall) * (1 + 0.3 * melt) * (1 + 0.03 * sin(flow * 0.9));
  p.hull.scale.set(wide, up, long);
  p.head.scale.set(lerp(1, 0.5 + 0.5 * wide, 0.8) * (1 + 0.1 * melt), 1 - 0.34 * melt, 1);

  /* Head down: it is sorry. */
  const hunt = 1 - B.calm;
  const nod = spring(B.nod, 0.05 * sin(W.phase * TAU * 2 + 1) * pace, 60, 8, dt);
  const ahd = (at ? 0 : 1) * (1 - melt);
  p.head.position.set(0, (V.head[1] - V.body[1] + 3.4 * melt + 4 * tall * (1 - melt)) * U, (V.head[2] - V.body[2]) * U * lerp(1, 1.16, melt) + v('out'));
  ease(p.head, v('neck') + v('nod') + (0.12 - 0.1 * C.high + 0.03 * C.breath - 0.06 * hunt) * (at ? 0.3 : 1) * (1 - melt) - tip * 0.75 + nod - hk * 0.3 - 0.12 * melt, (C.yaw * 0.5 + sway) * ahd, 0, soon(dt, at ? 48 : 9));
  const laps = v('laps') * max(0, sin(t * 5.4));
  p.jaw.rotation.x += (0.62 * v('jaw') + 0.16 * laps + 0.1 * hunt * (at ? 0 : 1) + 0.06 * C.breath * hunt + hk * 0.4 - p.jaw.rotation.x) * soon(dt, at ? 44 : 12);
  // The two holes shut, and open again, both at once; and they are wide when it is beside itself.
  const blink = max(0, 1 - abs(((t + 0.4 * sin(floor(t / 4.1) * 7)) % 4.1) - 1.7) / 0.11);
  B.shut += (clamp(v('shut') + 0.2 * (1 - hunt) - 0.16 * enraged + hk, -0.4, 1) - B.shut) * soon(dt, 16);
  const open = max(0.05, 1 - max(B.shut, blink));
  p.eyes.forEach((e) => { e.scale.set(1 + 0.1 * (1 - open), open * 1, 1); e.rotation.z = e.side * (-0.1 - 0.16 * (1 - open) + 0.3 * enraged * hunt); e.visible = melt < 0.97 || open > 0.1; });
  p.fire.color.setScalar(1 + 0.1 * sin(t * 1.3));

  /* The waves on it: they come up one after another from the tail, and lean and break, and go down. */
  p.waves.forEach((two, i) => {
    const w = sin(flow - i * -1.5);
    const swell = 1 + (0.1 + 0.05 * v('surge')) * w;
    for (const o of two) {
      const open = v('flare') * (0.62 + 0.1 * i) + 0.1 * sin(flow * 0.7 + i) + 0.12 * run * pace + 0.2 * B.jolt;
      ease(o, v('curl') * 0.5 + 0.14 * cos(flow - i * -1.5) - 0.1 * run * pace + 0.16 * B.jolt, 0, -o.side * (open + 0.9 * melt), soon(dt, at ? 46 : 10));
      o.scale.set(lerp(1, 0.9, melt), swell * (1 + 0.16 * tall) * lerp(1, 0.8, melt), swell * lerp(1, 0.9, melt));
      // (On its side, in a puddle, it lies on the floor.)
      o.position.y = (V.crest[i][1] - V.body[1]) * U * lerp(1, 0.2, melt);
    }
  });
  const lift = 0.5 * v('tail') + 0.1 * sin(flow * 0.8) + 0.3 * run * pace + rear * 0.6;
  p.tail.forEach((g, i) => ease(g, (lift - 0.1) * (i ? 0.9 : 0.6) + 0.1 * sin(flow - 1 - i), -sway * 0.8, 0, soon(dt, 14)));

  /* Somebody it remembers: up out of its back; and they run. */
  const face = v('face');
  const keeps = B.habit?.[0] === 'remembers' && T < 4.62 ? 1 : 0;
  p.figure.visible = face > 0.04;
  B.dry += ((keeps ? 0 : 1) - B.dry) * soon(dt, 5);
  p.figure.scale.set(1.3 + 0.5 * B.dry * (1 - face), max(0.03, 1.3 * face), 1.3 + 0.3 * B.dry * (1 - face));
  p.figure.position.y = (V.figure[1] - V.body[1] - 3 * (1 - face)) * U;
  p.figure.rotation.x = 0.1 * sin(t * 1.1) + 0.3 * (1 - face);

  /* What it stands in. */
  const spread = max(v('pool') * 1.1, melt * 1.3, 0.52 * C.still * (at ? 0.5 : 1)) + 0.02 * sin(flow);
  const k = p.pool.scale.x + (max(0.001, spread) - p.pool.scale.x) * soon(dt, at ? 30 : 4);
  p.pool.scale.set(k, 0.7, k * 1.16);
  p.pool.visible = k > 0.06;
  p.pool.position.z = b.position.z * melt;

  /* Its legs: four, or six. */
  W.busy = AT_IT;
  B.six += ((at || !calm || C.still < 0.8 ? 1 : 0) - B.six) * soon(dt, 5);
  const gone = ramp(0.16, 0.7, melt);
  W.legs.forEach((L, i) => {
    const row = i >> 1;
    const f = row === 2 ? 'h' : 'f';
    const side = i & 1 ? -1 : 1;
    const share = row === 1 ? 0.5 : 1;
    const air = at ? max(ramp(0.05, 0.3, max(v('up'), v(`${f}y`) * share)), gone) : melt > 0.1 ? 1 : 0;
    L.held = row === 1 && B.six < 0.9 ? 1 : air;
    // (One of the middle ones comes out of it thin, and thickens: it is as long as it will be from the first.)
    const thick = row === 1 ? lerp(0.04, 1, B.six) : 1;
    L.hip.scale.set(max(0.02, (1 - gone) * thick), max(0.02, 1 - gone), max(0.02, (1 - gone) * thick));
    L.hip.visible = gone < 0.98 && (row !== 1 || B.six > 0.06);
    poseFoot(m.model, i, side * v(`${f}x`) * share, v(`${f}y`) * share + v('up') + (row === 1 ? 0.16 * (1 - B.six) : 0), v(`${f}z`) * share + ahead, v(`${f}t`) * share);
  });
  return {};
}

/* ------------------------------------------------------------ its end ------------------------------------------------------------ */

/** When: it lets go of itself, somebody comes up out of it, and is right, and goes; it writes its word; and it has dried. */
export const DONE = { falls: 0.5, face: 0.8, right: 1.5, runs: 2.3, word: 2.7, gone: 4.3 };

export function goesDown(m, dt, u, { sfx, safe }) {
  const { root, parts: p } = m.model;
  const B = (m.blot ||= { flow: 0 });
  const k = soon(dt, 14);
  const cry = ramp(0, 0.18, u) * (1 - ramp(0.4, 0.6, u));
  const melt = ramp(0.24, DONE.falls, u);
  const face = ramp(DONE.face, DONE.right, u) * (1 - ramp(DONE.runs, DONE.runs + 0.5, u));
  const sinks = ramp(DONE.runs, DONE.word + 0.5, u);
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  B.flow += dt * (3 * (1 - sinks) + 0.3);
  const wave = (1 + cry) * (1 - 0.8 * sinks);
  for (const o of m.model.runs) { o.morphTargetInfluences[0] = wave * cos(B.flow * 1.7); o.morphTargetInfluences[1] = wave * sin(B.flow * 1.7); }
  const b = p.body;
  b.position.x = 0;
  b.position.y += (lerp((V.body[1] + 4 * cry) * U, 4.4 * U, melt) - 4 * U * sinks - b.position.y) * k;
  b.position.z += (0 - b.position.z) * k;
  ease(b, -0.24 * cry, 0, 0, k);
  const left = 1 - 0.9 * sinks;
  p.hull.scale.set((1 - 0.1 * cry) * (1 + 0.7 * melt) * left, max(0.02, (1 + 0.3 * cry) * (1 - 0.78 * melt) * left), (1 + 0.36 * melt) * left);
  p.hull.visible = p.head.visible = sinks < 0.99;
  p.head.position.set(0, (1 + 4 * cry) * U * (1 - melt) - 2 * U * melt - 3 * U * sinks, 18 * U * (1 + 0.16 * melt));
  p.head.scale.set(1, max(0.02, (1 - 0.4 * melt) * (1 - 0.94 * sinks)), 1);
  ease(p.head, -0.5 * cry - 0.16 * melt * (1 - face) - 0.5 * face * (1 - sinks), 0, 0, k);
  p.jaw.rotation.x += (0.8 * cry - p.jaw.rotation.x) * k;
  // The holes stay longest, and look back at who it has made.
  const shut = ramp(DONE.runs + 0.3, DONE.word + 0.4, u);
  p.eyes.forEach((e) => { e.scale.set(1, max(0.03, (1 + 0.1 * cry) * (1 - shut)), 1); e.visible = shut < 0.98; });
  p.fire.color.setScalar(max(0.05, 1 - shut));
  p.waves.forEach((two, i) => { for (const o of two) { ease(o, 0.1 * cos(B.flow - i), 0, -o.side * (0.3 * cry + 1.5 * melt), k); o.scale.setScalar(max(0.02, (1 + 0.2 * cry) * (1 - 0.6 * melt) * (1 - 0.9 * sinks))); o.position.y = (V.crest[i][1] - V.body[1]) * U * (1 - 0.8 * melt); } });
  p.tail.forEach((g, i) => { ease(g, 0.4 * cry - 0.1 * melt * i, 0, 0, k); });
  p.figure.visible = face > 0.03;
  // (The body it stands on is flat by then: it is as tall as it would be.)
  p.figure.scale.set(1.5 / p.hull.scale.x, max(0.03, face * 1.5) / max(0.05, p.hull.scale.y), 1.5 / p.hull.scale.z);
  p.figure.position.set(0, (4 - 3 * (1 - face)) * U, 3 * U);
  p.figure.rotation.x = 0.2 * (1 - face);
  // It dries, and what there is left of it is a word.
  const dries = ramp(DONE.word, DONE.word + 0.7, u);
  const pool = lerp(0.5, 1.5, ramp(0.3, 1.1, u)) * (1 - dries);
  p.word.visible = dries > 0.02;
  p.word.scale.set(1.1, 1, 1.1 * max(0.02, dries));
  p.pool.visible = pool > 0.03;
  p.pool.scale.set(max(0.01, pool), 0.7, max(0.01, pool) * 1.1);
  p.pool.position.set(0, 0, 0);
  m.model.walk.legs.forEach((L, i) => { L.held = 1; L.hip.scale.setScalar(max(0.02, 1 - melt)); L.hip.visible = melt < 0.96; poseFoot(m.model, i, (i & 1 ? -1 : 1) * 0.3 * melt, 0.02, 0, 0); });

  const beat = (key, at, f) => { if (B[key] || u < at) return; B[key] = true; safe(f); };
  const g = m.game;
  beat('let', DONE.falls - 0.06, () => { for (let i = 0; i < 10; i++) { const a = (i + 0.5) * (TAU / 10); g.vfx.sparks(m.x + sin(a) * 2, m.y + 0.4, m.z + cos(a) * 2, [0x28345e, 0x0c0e1a], 6, 4.5, 0.14, 0.9, 11, 4, 0.3); } sfx(g, 62, 0.9, 'sine', 0.24, -30); g.shake(0.4); });
  beat('comes', DONE.face, () => sfx(g, 330, 0.9, 'sine', 0.06, 110));
  beat('right', DONE.right, () => { g.vfx.glow(m.x, m.y + 2, m.z, 0xe8e0c8, 2.4, 0.8); sfx(g, 660, 1, 'triangle', 0.07, 0); });
  beat('runs', DONE.runs, () => sfx(g, 440, 0.9, 'sine', 0.07, -300));
  beat('dries', DONE.word + 0.5, () => sfx(g, 90, 0.7, 'sine', 0.08, -40));
  return exp(-u);
}
