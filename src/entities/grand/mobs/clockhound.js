import { MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { clamp, ease, lerp, ramp, smooth, soon, spring } from '../../beastMoves.js';
import { fallApart } from '../../boneFall.js';
import { poseFoot } from '../../footfall.js';
import { monsterEvents } from '../../monsterDice.js';
import { lowest } from '../../onFloor.js';
import { buildWolf, poseWolf } from '../../wolfRig.js';
import { CLOCK, clockhoundForm } from '../clockhoundForm.js';
import { makeCritter } from '../critter.js';
import { LOOKS, edge, scatter, tone } from '../looks.js';

/**
 * The Clockwork Hound of the Starfall Orrery (src/data/grandBestiary.js): how the wolves' rig (src/entities/wolfRig.js) goes under a dog that is an
 * engine (its pieces are in src/entities/grand/clockhoundForm.js), and what it has that no wolf has: a waist that is a spring, a neck that is another,
 * a drum with its mainspring in it, and a key. Its tail is a pendulum, and it looks about it by ticks. It has three ways of going for a hunter:
 *
 *   pounce   its waist drawn shut as it goes down, and flung open as it springs
 *   bite     a step in, and what it has hold of is turned, by quarters, as a key is
 *   snap     all four feet set, its neck drawn in; and its head goes off like a shot, on its spring, and is wound in again by clicks
 *
 * Left alone it runs down, and with the last of what is in it gets its head round to its own key and winds itself; or stops dead and points; or sits,
 * and its head goes right round with the hours; or lies as a fire-dog does. Struck, it is jolted shut like a telescope. Struck down it goes stiff,
 * falls over like a toy, and runs on where it lies until there is nothing left in the spring.
 */
const { sin, cos, abs, max, min, floor, exp, round, PI } = Math;
const TAU = PI * 2;
const U = 0.05;
const L = LOOKS.brass;
const fract = (v) => v - floor(v);
const SPARKS = [0xffffff, L.hi, L.hue];

/* ------------------------------------------------------------ its blows ------------------------------------------------------------ */

/*
 * What the numbers mean is in src/entities/wolfRig.js; `wa` is how far its waist is stretched (below 0, drawn shut) and `out` its neck, both by how
 * many times as long as they are at rest; `quarter` how far its head is turned over about the line of its nose.
 */
const POUNCE = [
  [-0.55, { low: 0.2 }],
  [-0.34, { low: 0.9, fwd: -0.24, arch: 0.3, neck: 0.24, head: -0.2, jaw: 0.2, wa: -0.46, out: -0.2 }, 'out'],
  [-0.26, { low: 1, fwd: -0.3, arch: 0.36, neck: 0.2, head: -0.2, jaw: 0.4, wa: -0.6, out: -0.28 }],
  [-0.15, { rear: 0.42, fwd: 0.02, arch: -0.3, neck: 0, head: 0, jaw: 0.8, tail: 0.5, wa: 0.7, out: 0.1, Lx: 0.05, Ly: 0.5, Lz: 0.5, Lt: -0.5, Rx: -0.05, Ry: 0.44, Rz: 0.44, Rt: -0.5, Hz: -0.55, Hy: 0.1, Ht: 0.9 }, 'out'],
  [-0.04, { rear: 0.24, fwd: 0.3, arch: -0.24, neck: 0.16, head: -0.14, jaw: 1, tail: 0.7, wa: 0.6, out: 0.2, Lx: 0.06, Ly: 0.56, Lz: 0.72, Lt: -0.4, Rx: -0.06, Ry: 0.5, Rz: 0.66, Rt: -0.4, Hz: -0.4, Hy: 0.16, Ht: 0.7 }],
  [0.04, { rear: 0.04, low: 0.4, fwd: 0.44, arch: 0, neck: 0.44, head: -0.34, jaw: 0.3, tail: 0.5, wa: 0.1, out: 0.3, Lx: 0.06, Ly: 0.1, Lz: 0.6, Rx: -0.06, Ry: 0.08, Rz: 0.56, Hz: 0.1 }, 'in'],
  [0.12, { low: 0.95, fwd: 0.42, neck: 0.6, head: -0.4, arch: 0.24, wa: -0.4, Lx: 0.06, Lz: 0.52, Rx: -0.06, Rz: 0.48, Hz: 0.2 }, 'out'],
  [0.32, { low: 0.8, fwd: 0.26, neck: 0.5, head: -0.34, arch: 0.2, wa: -0.1, Lx: 0.04, Lz: 0.36, Rx: -0.04, Rz: 0.3, Hz: 0.1 }],
  [0.52, { low: 0.4, fwd: 0, neck: 0.1, jaw: 0.4, arch: 0.06 }, 'out'],
  [0.9, {}],
];
const QUARTER = PI / 2;
const BITE = [
  [-0.55, {}],
  [-0.24, { low: 0.3, fwd: -0.28, neck: -0.34, head: 0.3, jaw: 0.6, arch: 0.2, wa: -0.36, out: -0.24, tail: 0.3 }, 'out'],
  [-0.1, { low: 0.36, fwd: -0.32, neck: -0.42, head: 0.34, jaw: 1, arch: 0.24, wa: -0.44, out: -0.3, tail: 0.4 }],
  [-0.02, { low: 0.3, fwd: 0.3, neck: 0.3, head: -0.3, jaw: 0.9, arch: -0.14, wa: 0.3, out: 0.3, Rz: 0.22, Ry: 0.08 }, 'in'],
  [0.03, { low: 0.36, fwd: 0.42, neck: 0.5, head: -0.4, arch: -0.16, wa: 0.36, out: 0.34, Rz: 0.34 }, 'lin'],
  // Over by half a quarter, and it holds; and by the rest of it, and it holds.
  [0.1, { low: 0.4, fwd: 0.4, neck: 0.5, head: -0.4, wa: 0.2, out: 0.24, Rz: 0.34 }],
  [0.15, { low: 0.42, fwd: 0.38, neck: 0.5, head: -0.38, quarter: QUARTER * 0.56, wa: 0.1, out: 0.2, Rz: 0.34 }, 'out'],
  [0.23, { low: 0.42, fwd: 0.36, neck: 0.5, head: -0.38, quarter: QUARTER * 0.5, wa: 0.1, out: 0.2, Rz: 0.34 }],
  [0.28, { low: 0.46, fwd: 0.32, neck: 0.46, head: -0.34, quarter: QUARTER * 1.06, wa: 0.06, out: 0.1, Rz: 0.32 }, 'out'],
  [0.42, { low: 0.4, fwd: 0.2, neck: 0.3, head: -0.2, quarter: QUARTER, jaw: 0.1, Rz: 0.2 }],
  [0.54, { low: 0.2, fwd: 0, neck: -0.06, head: 0, jaw: 0.4, Rz: 0.06 }, 'out'],
  [0.9, {}],
];
const DOWN = { neck: 0.56, head: -0.5 };
const SNAP = [
  [-0.55, {}],
  [-0.32, { low: 0.4, fwd: -0.16, neck: 0.5, head: -0.5, jaw: 0.3, arch: 0.24, wa: -0.3, out: -0.3, tail: 0.4, Lx: 0.07, Lz: 0.16, Rx: -0.07, Rz: 0.1, Hz: -0.12 }, 'out'],
  [-0.09, { low: 0.5, fwd: -0.26, neck: 0.72, head: -0.68, jaw: 0.6, arch: 0.3, wa: -0.42, out: -0.4, tail: 0.6, Lx: 0.08, Lz: 0.2, Rx: -0.08, Rz: 0.14, Hz: -0.14 }],
  [-0.03, { ...DOWN, low: 0.36, fwd: 0.04, jaw: 1, wa: 0.1, out: 0.7, tail: 0.6, Lx: 0.08, Lz: 0.2, Rx: -0.08, Rz: 0.14, Hz: -0.14 }, 'in'],
  [0.02, { ...DOWN, low: 0.34, fwd: 0.1, wa: 0.16, out: 1.45, tail: 0.6, Lx: 0.08, Lz: 0.2, Rx: -0.08, Rz: 0.14, Hz: -0.14 }, 'lin'],
  // Out at the end of it, and in again: a click, and a click, and a click.
  [0.14, { ...DOWN, low: 0.36, fwd: 0.08, wa: 0.1, out: 1.36, tail: 0.5, Lx: 0.08, Lz: 0.2, Rx: -0.08, Rz: 0.14, Hz: -0.14 }],
  [0.17, { neck: 0.54, head: -0.48, low: 0.36, fwd: 0.06, out: 1, tail: 0.5, Lx: 0.08, Lz: 0.2, Rx: -0.08, Rz: 0.14, Hz: -0.14 }, 'out'],
  [0.24, { neck: 0.54, head: -0.48, low: 0.36, fwd: 0.06, out: 1, tail: 0.4, Lx: 0.08, Lz: 0.2, Rx: -0.08, Rz: 0.14, Hz: -0.14 }],
  [0.27, { neck: 0.48, head: -0.42, low: 0.34, fwd: 0.04, out: 0.64, tail: 0.4, Lx: 0.08, Lz: 0.2, Rx: -0.08, Rz: 0.14, Hz: -0.14 }, 'out'],
  [0.35, { neck: 0.48, head: -0.42, low: 0.34, fwd: 0.04, out: 0.64, tail: 0.3, Lx: 0.08, Lz: 0.2, Rx: -0.08, Rz: 0.14, Hz: -0.14 }],
  [0.38, { neck: 0.32, head: -0.28, low: 0.26, fwd: 0.02, out: 0.3, tail: 0.2, Lx: 0.06, Lz: 0.14, Rx: -0.06, Rz: 0.1, Hz: -0.1 }, 'out'],
  [0.47, { neck: 0.32, head: -0.28, low: 0.26, fwd: 0.02, out: 0.3, Lx: 0.06, Lz: 0.14, Rx: -0.06, Rz: 0.1, Hz: -0.1 }],
  [0.52, { neck: 0.1, head: -0.04, low: 0.14, out: -0.08, jaw: 0.3, Lx: 0.03, Lz: 0.06, Rx: -0.03, Rz: 0.04, Hz: -0.04 }, 'out'],
  [0.9, {}],
];

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** It runs down, and stops; its head comes round to its key; and it turns that, a fifth of the way round at a time. */
const WOUND = { slows: [0.05, 0.24], round: [0.31, 0.41], turns: [0.42, 0.7], back: [0.71, 0.79], n: 5, grip: 0.56 };
const spent = (u) => ramp(...WOUND.slows, u) * (1 - 0.7 * ramp(...WOUND.round, u)) * (1 - ramp(WOUND.turns[0], WOUND.turns[1] - 0.06, u));
/** { on: how far round its head is, way: how far through the stroke it holds the key, turned: strokes so far, holds }. */
function winding(u) {
  const x = clamp((u - WOUND.turns[0]) / (WOUND.turns[1] - WOUND.turns[0]), 0, 1) * WOUND.n;
  const [n, f] = [min(WOUND.n - 1, floor(x)), x >= WOUND.n ? 1 : fract(x)];
  const holds = f < WOUND.grip;
  return { on: within(...WOUND.round, ...WOUND.back)(u), way: holds ? smooth(f / WOUND.grip) : 1 - smooth((f - WOUND.grip) / (1 - WOUND.grip)), turned: n + (holds ? smooth(f / WOUND.grip) : 1), holds: holds && x > 0 };
}
const WINDS = { low: (u) => 0.42 * spent(u), neck: (u) => 0.62 * spent(u), head: (u) => 0.34 * spent(u), spent, shake: (u) => 0.7 * within(0.8, 0.82, 0.86, 0.89)(u) };
/** Dead still, with a foot up. */
const POINTS = { foot: 1, still: 1, low: 0.1, fwd: 0.05, neck: 0.5, head: -0.44, out: 0.16, tail: 2.3, Ly: 0.42, Lz: 0.12, Lt: 0.9 };
/** The hours: twelve of them, and it is where it was. */
const HOURS = { from: 0.18, to: 0.66 };
const hour = (u) => clamp((u - HOURS.from) / (HOURS.to - HOURS.from), 0, 1) * 12;
const SITS = { sit: 1, neck: -0.08, head: 0.1, jaw: (u) => 0.5 * within(0.68, 0.69, 0.71, 0.73)(u) };
const LIES = { lie: 1, neck: -0.1, head: 0.06, Lz: 0.5, Rz: 0.54 };
const RATTLES = { low: 0.12, neck: 0.12, head: 0.06, shake: 1 };

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

const UP = new Vector3(0, 1, 0);
const TOP = CLOCK.head.map((v, i) => v - CLOCK.bend[i]);
const [ALONG, ABOVE] = [CLOCK.bend, TOP].map((v) => new Vector3(...v).normalize());
const HANG = [-0.98, -0.42, -0.16];
/** How its tail lies as it sits, and as it lies down. */
const TAILS = { sit: [0.18, 0.2, 0.14], lie: [-0.62, 0.36, 0.2] };

function more(joint, model) {
  const p = model.parts;
  p.drum = joint(p.body, CLOCK.drum, 'drum');
  p.key = joint(p.body, CLOCK.key, 'key');
  p.waist = joint(p.loin, [0, 0, 0], 'waist');
  // Its neck bends in the middle, and its head turns on the top of it.
  p.bend = joint(p.neck, CLOCK.bend, null);
  p.swivel = joint(p.bend, TOP, null);
  p.swivel.add(p.head);
  p.head.position.set(0, 0, 0);
  p.coils = [[p.neck, ALONG, CLOCK.bend], [p.bend, ABOVE, TOP]].map(([on, way, to]) => {
    const g = joint(on, [0, 0, 0], 'coil');
    g.quaternion.setFromUnitVectors(UP, way);
    g.userData.long = Math.hypot(...to) / CLOCK.coil;
    return g;
  });
  p.lames = [['lameA', p.neck, CLOCK.bend, 0.4], ['lameB', p.neck, CLOCK.bend, 0.92], ['lameC', p.bend, TOP, 0.42], ['lameD', p.bend, TOP, 0.9]].map(([id, on, to, at], i) => {
    const g = joint(on, to.map((v) => v * at), id);
    if (i > 1) g.rotation.x = ABOVE.angleTo(ALONG);
    return g;
  });
  p.cogs = [1, -1].flatMap((side, i) => [[p.blades[i], CLOCK.cogF, 'cogF'], [model.walk.legs[2 + i].hip, CLOCK.cogK, 'cogK']].map(([on, [x, y, z], id]) => {
    const g = joint(on, [x * side, y, z], id);
    g.rotation.order = 'YXZ';
    g.rotation.y = side > 0 ? 0 : PI;
    return g;
  }));
  const planted = model.settle;
  model.settle = (m, dt) => { planted(m, dt); gears(model); };
}
/** The wheels at its joints go round as the joints are bent, and further. */
function gears({ parts: p, walk: { legs } }) {
  p.cogs.forEach((g, i) => { const side = i < 2 ? 1 : -1; g.rotation.x = -side * (i % 2 ? legs[2 + (i >> 1)].knee.rotation.x * 1.6 : legs[i >> 1].hip.rotation.x * -2.2); });
}
/** Its waist and its neck, by how many times longer or shorter than they are at rest. */
function springs(p, wa, out) {
  p.waist.scale.z = 1 + wa;
  p.rump.position.z = (CLOCK.rump[2] - CLOCK.waist * wa) * U;
  const e = 1 + out;
  p.bend.position.set(0, CLOCK.bend[1] * U * e, CLOCK.bend[2] * U * e);
  p.swivel.position.set(0, TOP[1] * U * e, TOP[2] * U * e);
  for (const c of p.coils) c.scale.y = c.userData.long * e;
  p.lames.forEach((g, i) => { const [to, at] = [i < 2 ? CLOCK.bend : TOP, [0.4, 0.92, 0.42, 0.9][i]]; g.position.set(0, to[1] * at * U * e, to[2] * at * U * e); });
}

/** Its neck, the bend in it, its head (x, y, z each) and how far out it is, with its teeth on its key: at the one end of a stroke, and at the other. */
const REACH = [
  { neck: [0.34, 0.48, -0.12], bend: [-0.61, 2.23, -0.14], head: [-0.21, 0.72, 0.25], out: 0.75 },
  { neck: [0.01, 0.98, -0.58], bend: [-0.3, 1.47, 0.14], head: [-0.31, 1.97, -0.3], out: 0.75 },
];
/** Turns a joint `k` of the way to `much` of the angles that are `way` between those two. */
function goTo(joint, k, way, name, much = 1) {
  const [a, b] = [REACH[0][name], REACH[1][name]];
  const r = joint.rotation;
  const [x, y, z] = a.map((v, i) => lerp(v, b[i], way) * much);
  r.set(lerp(r.x, x, k), lerp(r.y, y, k), lerp(r.z, z, k));
}

const TICKS = 2;
const TOOTH = TAU / 14;
/** So many ticks, each over in a moment. */
const stepped = (x, quick = 3.4) => floor(x) + smooth(clamp(fract(x) * quick, 0, 1));
const worksOf = (m) => (m.works ||= { now: 0, ticks: 0, key: 0, at: null, hk: 0, lit: 1, look: 0, round: 0, calm: 1, wa: { x: 0, v: 0 }, out: { x: 0, v: 0 }, nose: { x: 0, v: 0 } });
const _q = new Quaternion();

/** What it does besides what a wolf does (src/entities/wolfRig.js calls it once that is done). */
function act(m, { C, hit, P, t, dt, run, calm, own, into, dist }) {
  const { parts: p, flame } = m.model;
  const F = worksOf(m);
  const v = (k) => P[k] || 0;
  // World 1's clock, if that is what drives it: it ticks alike for whoever looks.
  F.now = m.lookPhase == null ? F.now + dt : t + (m.phase || 0);
  F.calm += ((calm ? 1 : 0) - F.calm) * soon(dt, 6);
  const s = hit ? hit.s : null;
  const coil = hit && s < 0 ? clamp(1 + s / m.blow.wind, 0, 1) : 0;
  const lets = hit ? ramp(-0.12, -0.04, s) * (1 - ramp(0.1, 0.4, s)) : 0;
  const winds = own === WINDS ? winding(into) : null;
  const does = winds ? clamp(m.wolf.does * 1.1, 0, 1) : 0;
  const [spentK, still] = [own ? v('spent') : 0, own ? v('still') : 0];

  /* The key and the drum: by a tooth twice in a second, round and round as it runs, wound tight and let go in a blow. */
  F.ticks = F.now * TICKS;
  F.key += dt * ((1 - F.calm) * 1.4 + 5 * run + 16 * coil * (1 - lets) - 44 * lets - 30 * F.hk);
  const turned = stepped(F.ticks) * TOOTH + (winds ? (winds.turned * TAU) / WOUND.n : 0);
  // Stopped, it stays as it was, and goes on from there.
  if (max(still, spentK) > 0.5 && F.at !== null) F.key = F.at - turned;
  F.at = turned + F.key;
  p.key.rotation.y = F.at;
  p.drum.rotation.x = -0.4 * p.key.rotation.y;

  /* Its springs. */
  const gallop = 0.34 * C.spine * run * C.gallop;
  const wa = spring(F.wa, v('wa') - gallop + 0.02 * C.breath * (1 - still) - 0.16 * spentK - 0.1 * v('sit') + 0.2 * (own ? v('shake') : 0) * sin(F.now * 31) - 0.3 * F.hk, hit ? 900 : 420, hit ? 30 : 14, dt);
  const out = spring(F.out, v('out') - 0.12 * spentK + (winds ? REACH[0].out * winds.on * does : 0) + 0.04 * gallop - 0.42 * F.hk, hit ? 2600 : F.hk ? 1400 : 260, hit ? 70 : F.hk ? 40 : 12, dt);
  springs(p, clamp(wa, -0.66, 1.1), clamp(out, -0.46, 1.9));

  /* Its head, looking about it by ticks; turned right over in a bite; and right round with the hours. */
  const sees = C.yaw * (1 - m.wolf.does);
  F.look += (round(sees / 0.17) * 0.17 - F.look) * soon(dt, 38);
  let turn = (F.look - sees) * 0.9 * F.calm;
  if (own === SITS && m.wolf.does > 0.5) F.round = -stepped(hour(into), 4.4) * (TAU / 12);
  else {
    // Wherever it had got to, it goes home the short way.
    if (F.round < -PI) F.round += TAU;
    F.round -= F.round * soon(dt, 9);
  }
  turn += F.round;
  p.swivel.quaternion.setFromAxisAngle(ABOVE, turn);
  const over = spring(F.nose, v('quarter') + 0.34 * F.hk * sin(m.t * 46), 1500, 46, dt);
  p.head.rotation.z = lerp(p.head.rotation.z, over, clamp(abs(over) * 3, 0, 1));
  if (!winds) p.bend.rotation.set(p.bend.rotation.x * (1 - soon(dt, 14)), p.bend.rotation.y * (1 - soon(dt, 14)), p.bend.rotation.z * (1 - soon(dt, 14)));
  else {
    const k = smooth(winds.on) * does;
    goTo(p.neck, k, winds.way, 'neck');
    goTo(p.bend, max(k, soon(dt, 14)), winds.way, 'bend', k);
    goTo(p.head, k, winds.way, 'head');
    p.jaw.rotation.x = lerp(p.jaw.rotation.x, winds.holds ? 0.16 : 0.5, k);
  }

  /* Its tail beats the half second, but for when it lies on the floor. */
  const [sits, lies] = [own ? v('sit') : 0, own ? v('lie') : 0];
  const beat = 0.3 * sin(F.ticks * PI) * F.calm * (1 - run) * (1 - still) * (1 - spentK) * (1 - max(sits, lies));
  const r = p.tail[0].rotation;
  r.y = lerp(r.y, beat, F.calm * (1 - max(sits, lies)));
  if (sits + lies > 0.02) p.tail.forEach((g, i) => { g.rotation.x = lerp(g.rotation.x, (TAILS.sit[i] * sits + TAILS.lie[i] * lies) / (sits + lies), max(sits, lies)); });

  /* What light there is in it. */
  const tick = exp(-7 * fract(F.ticks)) * F.calm;
  const want = 0.92 + 0.1 * tick + 0.4 * coil + 0.4 * lets + 0.1 * (1 - F.calm) - 0.78 * spentK - 0.7 * F.hk * (sin(m.t * 90) > 0 ? 1 : 0.3);
  F.lit += (want - F.lit) * soon(dt, F.hk ? 60 : 14);
  flame.color.setScalar(max(0.08, F.lit));
  sounds(m, F, { winds, into, own, dist });
}
/** The clicks of its key, and of its neck as it goes round the hours. */
function sounds(m, F, { winds, into, own, dist }) {
  const near = clamp(1.1 - (dist || 0) / 16, 0, 1);
  const at = winds ? `k${floor(winds.turned * 5)}` : own === SITS ? `h${floor(hour(into))}` : null;
  if (at === F.heard) return;
  const first = F.heard == null;
  F.heard = at;
  if (!at || first || !near) return;
  const strikes = at === 'h12';
  try { tone(m.game, strikes ? 1320 : winds ? 1500 : 1900, strikes ? 0.8 : 0.03, strikes ? 'sine' : 'square', (strikes ? 0.06 : 0.025) * near, 0); } catch { /* node tests stub fx */ }
}

/* ------------------------------------------------------------ its end ------------------------------------------------------------ */

/** When, in seconds: its key flies out, it is down, its neck lets go, it has run down, its light is out; and then it is so much brass. */
export const DONE = { key: 0.2, down: 0.64, sprung: 1.2, stops: 2.05, out: 2.4, gone: 2.75, dust: 0.6 };
const BEATS = [0.5, 0.4, 0, 0.9];

/** It lies where it fell, over on `side`, `u` seconds after it was struck down. */
export function runsDown(m, dt, u, side) {
  const { root, parts: p, flame, mat } = m.model;
  const F = worksOf(m);
  const E = (F.end ||= { low: 0, droop: 0 });
  const k = soon(dt, 22);
  const stiff = ramp(0, 0.09, u);
  const w = clamp((u - 0.16) / (DONE.down - 0.16), 0, 1);
  const over = w * w * (2.2 - 1.2 * w) + (u > DONE.down ? exp(-(u - DONE.down) * 9) * sin((u - DONE.down) * 27) * 0.06 : 0);
  // What there was in the spring, and what there is left of it.
  const runs = clamp((u - 0.12) / (DONE.stops - 0.12), 0, 1);
  const left = (1 - runs) ** 0.7;
  const a = TAU * 4.6 * (1 - (1 - runs) ** 2);
  const goes = left * ramp(0.16, 0.4, u);
  const spine = goes * cos(a - 0.62 * TAU);
  const b = p.body;
  b.position.x += (0 - b.position.x) * k;
  b.position.y += ((CLOCK.chest[1] + 1.6 * stiff * (1 - over)) * U - b.position.y) * k;
  b.position.z += (CLOCK.chest[2] * U - b.position.z) * k;
  b.scale.set(1, 1, 1);
  ease(b, -0.1 * stiff * (1 - w) + 0.16 * spine, 0, 0, k);
  ease(p.loin, -0.26 * spine, 0, 0, k);
  ease(p.rump, -0.26 * spine, 0, 0, k);
  p.blades.forEach((g) => ease(g, 0, 0, 0, k));
  // Its neck is drawn in as it is struck; and later on what held it lets go.
  const sprung = ramp(DONE.sprung, DONE.sprung + 0.03, u);
  const wa = spring(F.wa, 0.3 * spine + 0.24 * sprung, 420, 9, dt);
  const out = spring(F.out, lerp(-0.34 * stiff, 1, sprung), sprung ? 230 : 500, sprung ? 8 : 30, dt);
  springs(p, clamp(wa, -0.6, 1), clamp(out, -0.46, 2.2));
  // Its legs are straight, and they go on running.
  m.model.walk.legs.forEach((leg, i) => {
    leg.lean = 0;
    const q = a + BEATS[i] * TAU;
    const near = (i & 1 ? 1 : -1) * side;
    poseFoot(m.model, i, 0, (0.03 + 0.34 * goes * max(0, cos(q)) + 0.02 * near) * stiff, (i < 2 ? 0.1 : -0.12) * stiff + 0.62 * goes * sin(q), (i < 2 ? 0.3 : 0.5) * stiff);
    for (const j of [leg.hip, leg.knee, leg.foot]) { const from = (leg.was ||= new Map()).get(j); if (from) j.quaternion.copy(from.slerp(j.quaternion, k)); else leg.was.set(j, j.quaternion.clone()); }
  });
  gears(m.model);
  ease(p.neck, 0.1 * stiff + 0.5 * sprung + 0.12 * goes * sin(a), 0, side * E.droop, k);
  ease(p.bend, 0.1 * sprung, 0, side * E.droop * 0.5, k);
  ease(p.head, -0.2 * stiff + 0.16 * sprung + 0.3 * sprung * exp(-(u - DONE.sprung) * 3) * sin((u - DONE.sprung) * 21), 0, side * (0.3 * sprung - E.droop), k);
  p.swivel.quaternion.slerp(_q.identity(), k);
  p.jaw.rotation.x += (0.1 + 0.6 * stiff * (1 - w) + 0.3 * goes * max(0, sin(a)) + 0.3 * sprung - p.jaw.rotation.x) * k;
  p.ears.forEach((g, i) => ease(g, -0.7 + 0.5 * runs, 0, (i ? 1 : -1) * 0.2, k));
  p.hackles.forEach((g, i) => { g.position.y += (((i ? CLOCK.mane : CLOCK.hackle)[1] - 1.4 * runs) * U - g.position.y) * k; });
  p.tail.forEach((g, i) => ease(g, [-0.2, 0.04, 0.04][i] * (1 - over) - 0.05 * over, side * [0.05, 0.1, 0.12][i] * over + 0.2 * goes * sin(a - i), 0, k));
  p.drum.rotation.x += dt * 26 * left;

  /* Over it goes, and lies on what is lowest of it; its head is let down till it is on the floor too. */
  const roll = side * (PI / 2) * over;
  root.rotation.set(0, 0, roll);
  const heads = [p.head, p.jaw, ...p.ears];
  const frame = [p.body, p.rump, ...p.blades, ...p.cogs, ...p.tail, ...m.model.walk.legs.flatMap((g) => [g.hip, g.knee, g.foot, g.toes].filter(Boolean))];
  const low = lowest(root, frame, roll);
  if (over > 0.9) E.droop = clamp(E.droop + (lowest(root, heads, roll) - low) * 1.6 * soon(dt, 12), -0.3, 0.7);
  root.position.set(0, max(-low, -lowest(root, heads, roll)) + 0.1 * sin(clamp(u / 0.3, 0, 1) * PI), 0);

  /* Its key comes out of it. */
  if (u >= DONE.key || m.boneFall) fallApart(m, u, [{ o: p.key, at: DONE.key, v: [-side * 2.1, 3.7, -0.9], spin: [1.5, 26, -side * 2], lie: 'flat', big: true, bounce: 0.42 }], (q, hard) => { try { tone(m.game, 1700, 0.12, 'triangle', min(0.06, 0.012 * hard), -200); } catch { /* node tests stub fx */ } });
  else p.key.rotation.y -= dt * 40;

  const blinks = u > DONE.stops ? (sin(u * 60) > 0.2 ? 1 : 0.4) : 1;
  flame.color.setScalar(max(0.04, (0.3 + 0.8 * left + 0.4 * (1 - runs)) * blinks * (1 - ramp(DONE.out - 0.2, DONE.out, u))));
  mat.emissive.setRGB(0, 0, 0);
}

function dead(m, dt, { u, side, bs, dissolve, fl }) {
  const o = m.obj;
  const g = m.game;
  o.scale.setScalar(bs);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  runsDown(m, dt, u, side || 1);
  const once = (name, when, does) => {
    if (u < when || fl[name]) return;
    fl[name] = true;
    try { does(); } catch { /* node tests stub fx */ }
  };
  once('houndHit', 0.02, () => { tone(g, 900, 0.3, 'square', 0.05, -600); scatter(g, m.x, m.y + 1.7, m.z, SPARKS, 16, 4.6, 0.06, 0.6, 9, 3); });
  once('houndDown', DONE.down - 0.04, () => { g.fx.dust(m.x, m.y, m.z, 9, 2.2, L.dust); scatter(g, m.x, m.y + 0.3, m.z, L.chips, 12, 3.6, 0.07, 0.8, 9, 3); tone(g, 220, 0.3, 'square', 0.08, -150); });
  once('houndSprung', DONE.sprung, () => { tone(g, 180, 0.5, 'triangle', 0.09, 240); });
  // Slower, and slower.
  for (let i = 0; i < 11; i++) once(`houndTick${i}`, DONE.down + (DONE.stops - DONE.down) * (i / 11) ** 0.6, () => tone(g, i % 2 ? 1300 : 1700, 0.025, 'square', 0.05 - 0.002 * i, 0));
  m.lasts = DONE.gone + DONE.dust + 0.3;
  const gone = dissolve(DONE.gone, DONE.dust, [L.hue, ...L.chips], 5);
  o.scale.setScalar(bs * (1 - min(1, gone * gone)));
}

/* ------------------------------------------------------------ what the game calls ------------------------------------------------------------ */

export const CLOCKHOUND = {
  form: clockhoundForm, frame: CLOCK, gait: { lift: 0.15, soft: 0.02, stride: 1, roll: 0.8 },
  ways: [POUNCE, BITE, SNAP], local: [BITE, POUNCE], names: [/bite/, /pounce/], late: 0.3, fly: { way: POUNCE, from: -0.26, to: 0.03, high: 0.4 },
  habits: [[0.26, WINDS, 0.9, 0.05], [0.2, POINTS, 0.62, 0.05], [0.22, SITS, 0.76, 0.1], [0.14, LIES, 0.76, 0.16], [0.06], [0.12, RATTLES, 0.2, 0.05]],
  hang: HANG, low: 6, stalk: 0.34, shiver: 34, worry: 34, voice: 1, act, more,
  fire: () => new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};

export default makeCritter('clockhound', {
  look: L,
  build: () => buildWolf(CLOCKHOUND),
  height: 2.1,
  flare: [0.3, 0.2, 0.06],
  third: 'snap',
  pose(p, i, m) {
    worksOf(m).hk = i.hk || 0;
    return { rootY: poseWolf(m, i.dt, { t: i.t, hk: i.hk, look: i.look, spd: i.spd, dist: i.dist }) };
  },
  dead,
  live(m, i) {
    if (i.at === null || i.at > 0) return;
    // Sparks off its key as it is wound up.
    const q = i.point(0.2, 1.75);
    for (const { R } of monsterEvents(m, 'wound', 6 + 26 * clamp(1 + i.at / i.wind, 0, 1))) m.game.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 2.4, 0.8 + 1.8 * R(), (R() - 0.5) * 2.4, SPARKS[(R() * 3) | 0], 0.045, 0.4, 7);
  },
  land: {
    bite(m, { g, point }) {
      const q = point(1.9, 1.1);
      scatter(g, q.x, q.y, q.z, SPARKS, 9, 3.6, 0.06, 0.45, 8, 2);
    },
    pounce(m, { g, yaw, point }) {
      const q = point(1.6, 0.4);
      for (const s of [-1, 1]) edge(g, L, q.x + cos(yaw) * s * 0.2, q.y + 0.2, q.z - sin(yaw) * s * 0.2, yaw + s * 0.3, 1.6, { sweep: s * 1.3, thick: 0.4, life: 0.2 });
      scatter(g, q.x, q.y, q.z, L.chips, 10, 4, 0.08, 0.6, 8, 2.4);
      g.fx.dust(q.x, m.y, q.z, 6, 1.6, L.dust);
    },
    snap(m, { g, point }) {
      const q = point(2.7, 0.9);
      scatter(g, q.x, q.y, q.z, SPARKS, 16, 4.4, 0.06, 0.5, 8, 2.4);
    },
  },
  tones: { wind: [880, 0.4, 'square', 0.03, 500], bite: [1700, 0.05, 'square', 0.06, -900], pounce: [420, 0.12, 'square', 0.07, -240], snap: [320, 0.26, 'triangle', 0.09, 700], fall: [300, 0.5, 'triangle', 0.08, -220] },
});
