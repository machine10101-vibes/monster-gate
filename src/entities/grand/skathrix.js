import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS, GRAND_KITS_BY_DEN } from '../../data/grandBosses.js';
import { carriage, clamp, ease, glance, lerp, ramp, soon, spring, under } from '../beastMoves.js';
import { crabLegs, ends, holdUp, plant, stoodAt } from '../crabLegs.js';
import { clock } from '../elfRig.js';
import { placeOf } from '../fighterMoves.js';
import { giveFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { monsterJitter, ownPhase } from '../monsterDice.js';
import { along } from './fighterBody.js';
import { SKATHRIX, SKATHRIX_U as U, drawing, drawn, penAt, skathrixForm } from './skathrixForm.js';

/**
 * Skathrix, the Midnight Sting: how its pieces (src/entities/grand/skathrixForm.js) hang together, and how it goes. It walks on the points of its
 * dividers, four and four, low between its knees, with its shears up and half open and its tail over its back; the star at the end of that lights
 * what is under it. There is a light behind every star of it, from the brow to the last link, and before it strikes they go out one after
 * another towards the tail, and what was in them is in the last.
 *
 *   sting       back on its legs, the tail wound up behind it like a spring; and over its own head and down, a long way out
 *   pincers     the shears as wide as they go; and shut across each other in front of it, open, and shut again
 *   venomfan    nose down and the tail straight up like a mast, the star swelling; it whips across, and lets go three times as it goes
 *   underfloor  down through the floor head first, tail last, with only the star of it showing; where the star stops it comes up
 *   tailsweep   flat on the floor with the tail laid out along it; and all the way round
 *
 * Left alone it draws the Scorpion on the floor with the point of its sting, looks up at the one in the ceiling and down again, and is not
 * satisfied; whets one shear on the other; gets up on its hind legs to look at the sky, and its own stars answer one after another; and has its
 * star down in front of its spyglasses and sees to it. At the end the lights go out of it from the brow back, the tail holds the star up as
 * high as it will go, and the star lets go of the cage and goes on up without it.
 */
const { sin, cos, abs, max, min, floor, exp, hypot, PI, atan2, round } = Math;
const TAU = PI * 2;
const V = SKATHRIX;
const NEVER = { test: () => false };
const AT_IT = /wind|sting|pincers|venomfan|underfloor|tailsweep|recover/;
const SIDES = [1, -1];
const wrap = (a) => a - round(a / TAU) * TAU;

let lies = null;
export function buildSkathrix() {
  const light = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const form = skathrixForm();
  // A light for its brow, one for its back, for its hind end, for each link of the tail, for the sting; and the star's own.
  const lamps = Array.from({ length: 10 }, light);
  const { mat, joint: first } = hangForm(form, U, undefined, lamps[0]);
  const on = lamps.map((l, i) => (i ? hangForm(form, U, mat, l).joint : first));
  const [joint, inBack, inHind] = on;
  const root = new THREE.Group();
  const from = (at, base, side = 1) => [at[0] * side - base[0], at[1] - base[1], at[2] - base[2]];
  const body = joint(root, V.body, 'head');
  const finder = joint(body, from(V.finder, V.body), 'finder');
  const glasses = joint(body, from(V.glasses, V.body), 'glasses');
  const fangs = SIDES.map((side) => Object.assign(joint(body, from(V.fang, V.body, side), side > 0 ? 'fangL' : 'fangR'), { side }));
  const back = inBack(body, from(V.back, V.body), 'back');
  const hind = inHind(back, from(V.hind, V.back), 'hind');
  const tail = [];
  let [at, p] = [hind, from(V.tail, V.hind)];
  V.links.forEach((long, i) => {
    tail.push(at = on[3 + i](at, p, `tail${i}`));
    p = [0, 0, -long];
  });
  const cage = on[8](at, p, 'cage');
  const star = on[9](cage, V.star, 'star');
  const arms = SIDES.map((side) => {
    const n = side > 0 ? 'L' : 'R';
    const arm = joint(body, from(V.shoulder, V.body, side), `arm${n}`);
    const fore = joint(arm, [0, 0, V.arm], `fore${n}`);
    const hand = inBack(fore, [0, 0, V.fore], `hand${n}`);
    // The two blades pass one another on one screw: each is the other's mirror image.
    const blades = SIDES.map((s) => Object.assign(joint(hand, [0, 0.7 * s * side, V.pivot], s > 0 ? 'shearL' : 'shearR'), { side: s }));
    return { arm, fore, hand, blades, side, n };
  });
  for (const g of [body, glasses, ...tail, cage, ...arms.flatMap((A) => [A.arm, A.fore, A.hand])]) g.rotation.order = 'YXZ';
  const legs = crabLegs((parent, where, id) => joint(parent, where, id?.replace(/[LR]\d$/, '')), body, { ...V, chest: V.body });
  const ink = new THREE.Mesh(drawing(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, depthWrite: false }));
  ink.name = 'ink';
  ink.visible = false;
  root.add(ink);
  const model = {
    root, body, mat, tris: form.tris,
    parts: {
      body, finder, glasses, fangs, back, hind, tail, cage, star, arms, ink, lamps, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), toes: legs.map((l) => l.toe),
      strikers: [{ node: cage, kind: 'tail' }, ...arms.flatMap((A) => A.blades.map((node) => ({ node, kind: 'claw' })))],
    },
  };
  // What could touch the floor: the ends of its shell, of each shear, and of its tail.
  lies ||= Object.fromEntries([['head', 26, 0.1], ['back', 16, 0.1], ['hind', 16, 0.1], ['handL', 20], ['handR', 20], ['shearL', 16], ['shearR', 16]].map(([id, ...how]) => [id, ends([form.geos[id].solid], ...how)]));
  const touch = (node, id) => lies[id].map((q) => [node, ...q, 0]);
  Object.assign(model.parts, {
    keel: [...touch(body, 'head'), ...touch(back, 'back'), ...touch(hind, 'hind')],
    fists: arms.map((A) => [...touch(A.hand, `hand${A.n}`), ...A.blades.flatMap((b) => touch(b, b.side > 0 ? 'shearL' : 'shearR'))]),
    // Its portrait is of its face: the moon, the spyglasses and what is under them.
    bust: glasses, bustRoom: 1.7,
  });
  giveFeet(model, {
    legs: legs.map((l) => ({ hip: l.hip, knee: l.knee, foot: l.foot, bend: 1, wide: 1.5, sole: V.sole * U, toe: 0.02, heel: 0.02 })),
    lift: 0.5, soft: 0.02, stride: 0.86, stay: [0.66, 0.56], heels: false, roll: 0, busy: AT_IT, air: NEVER, aside: true, round: 0.5, tread,
  });
  // Reared up, its hind feet are straight out from its hips; the bend of a leg is reckoned from halfway down, so that it is never in doubt which way is up.
  for (const L of model.walk.legs) L.tilt = 0.8;
  const { settle } = model;
  // However low its legs let it, its shell does not go into the ground: unless it has gone there itself.
  model.settle = (m, dt) => {
    settle(m, dt);
    if (!m.dead && !(m.skathrix?.sunk > 0.5)) body.position.y += under(root, model.parts.keel, 0.3 * U - root.position.y);
  };
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, V.sole * U, legs[i].rest[1] * U);
    plant(model, i);
  });
  arms.forEach((A) => holds(A, (k) => REST[A.n + k]));
  [...tail, cage].forEach((g, i) => { g.rotation.x = REST[`c${i}`]; });
  return model;
}

/** Its points click on the stone. */
function tread(m, L, W) {
  try {
    if (W.speed > 0.6 && W.run > 0.4) m.game?.fx?.dust?.(L.x, L.y, L.z, 1, 0.5, 0x6c78a0);
  } catch { /* node tests stub fx */ }
}

/* ------------------------------------------------------------ what it does with itself ------------------------------------------------------------ */

/*
 * Of the body, in units: low, fwd; pitch (nose down), yaw, roll; quiver; sink (how far under the floor it is); spin (all of it, about where it stands);
 * tuck (feet drawn in); run (the points of its feet going). Of the tail: c0 to c5 how far each joint of it is bent up and over, q0 to q4 to the side
 * (above 0 to its right, as it lies out behind); aim: how much of that is given over to having its point at (ax, ay, az), in units from where it
 * stands. Of either claw, with L or R before them: o the arm out from straight ahead, u up; i the forearm in, f up; t the hand in, h up, r rolled over inward;
 * G how far the shears are open. eu, ey: its spyglasses up, and to its left; stare: turned on the point of its own sting. fill: how much of its light has
 * gone out of it into the star, and swell: how big that is.
 */
const both = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => [[`L${k}`, v], [`R${k}`, v]]));
const tail = (...t) => Object.fromEntries(t.map((v, k) => [`c${k}`, v]));
const bend = (...q) => Object.fromEntries(q.map((v, k) => [`q${k}`, v]));
const REST = {
  low: 0, fwd: 0, pitch: 0, yaw: 0, roll: 0, quiver: 0, sink: 0, spin: 0, tuck: 0, run: 0, aim: 0, ax: 0, ay: 0, az: 60, eu: 0, ey: 0, stare: 0, fill: 0, swell: 0, jaw: 0, ...bend(0, 0, 0, 0, 0), ...tail(0.92, 0.5, 0.52, 0.56, 0.6, 0.42),
  Lo: 1.02, Lu: 0.3, Li: 1.12, Lf: 0, Lt: 0.34, Lh: -0.2, Lr: 0, LG: 0.42, Ro: 0.94, Ru: 0.36, Ri: 1.02, Rf: 0, Rt: 0.32, Rh: -0.24, Rr: 0, RG: 0.3,
};

const SPRUNG = tail(0.34, 0.3, 0.92, 1.16, 1.2, 0.9);
const FLUNG = { ...both({ o: 1.2, u: 0.3, i: 0.5, t: 0.24, h: -0.06, G: 0.5 }), aim: 1, ax: 0, az: 72, ...tail(2.1, 0.3, 0.3, 0.34, 0.36, 0.52) };
const STING = [
  [-0.9, {}],
  [-0.5, { low: 2, fwd: -5, pitch: -0.08, fill: 0.5, swell: 0.2, ...tail(0.6, 0.42, 0.74, 0.92, 1, 0.72), ...both({ o: 1.2, u: 0.2, i: 0.8, t: 0.3, G: 0.7 }) }, 'io'],
  [-0.12, { low: 3.6, fwd: -9, pitch: -0.17, fill: 1, swell: 0.4, quiver: 0.7, ...SPRUNG, ...both({ o: 1.3, u: 0.24, i: 0.7, t: 0.3, G: 0.95 }) }],
  [0, { ...FLUNG, low: 0, fwd: 12, pitch: 0.17, ay: -2, swell: 0.6 }, 'in'],
  [0.08, { ...FLUNG, low: 1, fwd: 13, pitch: 0.2, ay: -4, swell: 0.1 }, 'out'],
  [0.2, { ...FLUNG, low: 0.4, fwd: 12, pitch: 0.18, ay: -2, swell: 0.4 }], [0.3, { ...FLUNG, low: 1, fwd: 13, pitch: 0.2, ay: -4, swell: 0 }, 'in'],
  [0.42, { ...FLUNG, low: 0.4, fwd: 11, pitch: 0.17, ay: -1 }],
  [0.66, { fwd: 4, pitch: 0.02, ...tail(1.3, 0.4, 0.5, 0.6, 0.6, 0.5) }, 'io'],
  [1, {}],
];
const APART = both({ o: 1.62, u: 0.2, i: 0.16, t: -0.1, h: -0.1, G: 1.3 });
const ACROSS = { Lo: 0.5, Lu: 0.02, Li: 0.62, Lt: 0.62, Lh: 0, Ro: 0.5, Ru: 0.18, Ri: 0.62, Rt: 0.62, Rh: -0.06 };
const AGAIN = { Lo: 0.6, Lu: 0.06, Li: 0.5, Lt: 0.4, Lh: 0, Ro: 0.6, Ru: 0.2, Ri: 0.5, Rt: 0.4, Rh: -0.06 };
const PINCERS = [
  [-0.75, {}],
  [-0.4, { low: 1.6, fwd: -4, pitch: -0.05, fill: 0.4, ...both({ o: 1.4, u: 0.26, i: 0.5, t: 0, G: 0.9 }), ...tail(0.7, 0.36, 0.42, 0.46, 0.5, 0.4) }, 'out'],
  [-0.12, { low: 2.6, fwd: -8, pitch: -0.09, fill: 0.6, quiver: 0.6, ...APART, ...tail(0.56, 0.32, 0.4, 0.44, 0.46, 0.4) }],
  [0, { ...ACROSS, LG: 0, RG: 0, low: 1.4, fwd: 8, pitch: 0.07, ...tail(1.1, 0.56, 0.56, 0.56, 0.56, 0.4) }, 'in'],
  [0.1, { ...ACROSS, LG: 0, RG: 0, low: 1.8, fwd: 9, pitch: 0.08, ...tail(1.16, 0.6, 0.56, 0.56, 0.56, 0.4) }],
  [0.21, { ...AGAIN, LG: 0.9, RG: 0.9, low: 1, fwd: 7, pitch: 0.04 }, 'out'],
  [0.3, { ...ACROSS, LG: 0, RG: 0, low: 1.8, fwd: 10, pitch: 0.09, ...tail(1.1, 0.56, 0.56, 0.56, 0.56, 0.4) }, 'in'],
  [0.5, { ...ACROSS, LG: 0.06, RG: 0.06, low: 1.4, fwd: 8, pitch: 0.06 }],
  [0.98, {}],
];
const MAST = { ...both({ o: 0.86, u: -0.02, i: 1.5, t: 0.7, h: 0, G: 0 }), Ro: 0.8, Ru: 0.06, eu: 0.5 };
/** Its point out ahead of it at the height of its mast, `x` to its left. */
const LASH = (ax) => ({ ...MAST, aim: 1, ax, ay: 50, az: 42, ...tail(1.5, 0.6, 0.5, 0.3, 0.3, -0.2), low: 2, fwd: 4, pitch: 0.12 });
const VENOMFAN = [
  [-1.1, {}],
  [-0.62, { ...MAST, low: 3, fwd: 1, pitch: 0.12, fill: 0.6, swell: 0.4, ...tail(1.4, 0.08, 0.04, 0.02, 0.02, 0.1) }, 'io'],
  [-0.14, { ...MAST, low: 4, fwd: -2, pitch: 0.16, fill: 1, swell: 1, quiver: 0.5, ...tail(1.24, -0.04, -0.06, -0.08, -0.1, -0.1), ...bend(0.42, 0.12, 0.12, 0.1) }],
  [0.02, { ...LASH(-30), swell: 1 }, 'in'], [0.1, { ...LASH(0), swell: 0.7 }, 'lin'], [0.18, { ...LASH(30), swell: 0.4 }, 'lin'],
  [0.34, { ...LASH(46), ay: 44, swell: 0 }, 'out'],
  [0.7, { ...MAST, low: 1, ...tail(1.1, 0.5, 0.5, 0.5, 0.5, 0.3), ...bend(-0.4, -0.1) }, 'io'],
  [1.25, {}],
];
/** When it is gone but for the star, when the star has got there; and how deep it is then. */
export const [GONE, THERE] = [-0.72, -0.26];
const DEEP = 88;
const UPRIGHT = tail(1.57, 0, 0, 0, 0, 0);
const POINTED = both({ o: 0.5, u: -0.5, i: 0.6, t: 0.2, h: 0, G: 0.1 });
const UNDERFLOOR = [
  [-1.25, {}],
  [-1.04, { ...POINTED, low: -3, fwd: -4, pitch: -0.06, fill: 0.3, ...tail(1.3, 0.2, 0.12, 0.1, 0.1, 0.1) }, 'out'],
  [-0.88, { ...POINTED, sink: 26, fwd: 6, pitch: 0.66, tuck: 0.3, fill: 0.7, ...tail(0.9, 0, 0, 0, 0, 0) }, 'in'],
  [GONE, { ...POINTED, sink: DEEP, pitch: 0.2, tuck: 0.5, fill: 1, swell: 0.7, ...tail(1.37, 0, 0, 0, 0, 0) }, 'lin'],
  [THERE, { ...POINTED, sink: DEEP, fwd: 30, tuck: 0.5, fill: 1, swell: 1, ...UPRIGHT }],
  [-0.13, { sink: DEEP + 34, fwd: 12, pitch: -0.5, tuck: 0.5, fill: 1, swell: 0.5, ...both({ o: 0.4, u: 0.9, i: 0.4, t: 0.2, G: 0.4 }), ...tail(0.4, 0, 0, 0, 0, 0) }, 'in'],
  [0, { sink: -12, pitch: -0.62, tuck: 0.34, ...both({ o: 0.7, u: 0.86, i: 0.2, t: 0, h: 0.1, G: 1.2 }), ...tail(0.06, 0.1, 0.16, 0.2, 0.2, 0.1) }, 'lin'],
  [0.12, { sink: -17, pitch: -0.34, tuck: 0.2, ...both({ o: 1, u: 0.7, i: 0.2, t: 0, h: 0.1, G: 1.2 }), ...tail(0.5, 0.3, 0.3, 0.3, 0.3, 0.2) }, 'out'],
  [0.32, { sink: 0, low: 6, pitch: 0.08, ...both({ o: 1.4, u: 0.04, i: 0.4, t: 0.1, h: 0, G: 0.6 }), ...tail(1.1, 0.5, 0.5, 0.56, 0.6, 0.4) }, 'in'],
  [0.6, { low: -1, pitch: -0.02, ...both({ o: 1.2, u: 0.2, i: 0.7, t: 0.2, G: 0.5 }) }, 'out'],
  [1.2, {}],
];
const DOWN = { low: 7, ...both({ o: 0.9, u: 0.02, i: 1.6, t: 0.8, h: 0, G: 0 }) };
const LAID = { ...tail(-0.1, 0.02, 0.03, 0.03, 0.02, 0) };
const TAILSWEEP = [
  [-1, {}],
  [-0.5, { ...DOWN, low: 5, fill: 0.6, swell: 0.2, yaw: 0.14, ...tail(0.1, 0, 0.02, 0.04, 0.06, 0.1), ...bend(-0.4, -0.16, -0.16, -0.14) }, 'io'],
  [-0.14, { ...DOWN, spin: -0.42, yaw: 0.2, fill: 1, swell: 0.4, quiver: 0.4, ...LAID, fwd: 8, ...bend(-0.72, -0.34, -0.36, -0.36, -0.36) }, 'io'],
  [0, { ...DOWN, spin: 1.5, roll: 0.05, run: 1, swell: 0.6, ...LAID, fwd: 10, ...bend(-0.46, -0.24, -0.26, -0.28, -0.3) }, 'in'],
  [0.2, { ...DOWN, spin: 4.5, roll: 0.05, run: 1, swell: 0.4, ...LAID, fwd: 10, ...bend(-0.4, -0.24, -0.26, -0.28, -0.3) }, 'lin'],
  [0.38, { ...DOWN, spin: TAU, run: 0.4, ...LAID, fwd: 6, ...bend(0.3, 0.26, 0.28, 0.3, 0.3) }, 'out'],
  [0.6, { ...DOWN, low: 3, spin: TAU, ...tail(0.4, 0.26, 0.3, 0.32, 0.34, 0.2), ...bend(0.1, 0.06, 0.04) }, 'io'],
  [1.15, { spin: TAU }],
];
export const MOVES = { sting: { wind: 0.9, rows: STING }, pincers: { wind: 0.75, rows: PINCERS }, venomfan: { wind: 1.1, rows: VENOMFAN }, underfloor: { wind: 1.25, rows: UNDERFLOOR }, tailsweep: { wind: 1, rows: TAILSWEEP } };

/* What it does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
const ASIDE = both({ o: 1.3, u: 0.1, i: 0.7, t: 0.2, h: -0.1, G: 0.2 });
const PEN = { ...ASIDE, low: 1, fwd: 3, pitch: 0.06, aim: 1, stare: 1, ...tail(2, 0.4, 0.4, 0.4, 0.4, 0.7) };
/** When it has its pen on the floor, when it has done, and when what it drew is gone. */
export const INK = { from: 1.3, to: 6.6, out: [9.4, 10.4] };
const LEFT = { Lo: 0.7, Lu: 0.2, Li: 1.3, Lt: 0.56, Lh: -0.12, LG: 0.1 };
/** The right shear laid to the left one, `k` of the way out along it. */
const STROKE = (k) => ({ ...LEFT, Ro: lerp(0.5, 0.92, k), Ru: 0.36, Ri: lerp(1.42, 1.16, k), Rt: lerp(0.4, 0.3, k), Rh: -0.24, RG: 0.02, stare: 0, eu: -0.3, ey: 0.12 - 0.3 * k });
const SKYWARD = { low: -5, fwd: -3, pitch: -0.36, eu: 0.86, ...both({ o: 1.2, u: 0.1, i: 0.7, t: 0.2, G: 0.24 }), ...tail(0.34, 0.12, 0.1, 0.12, 0.16, 0.2) };
const NURSE = { aim: 1, ax: 0, ay: 28, az: 46, stare: 1, low: 1, ...tail(1.7, 0.7, 0.7, 0.7, 0.7, 0.4), Lo: 0.9, Lu: 0.24, Li: 1.1, Lt: 0.5, LG: 0.2, Ro: 0.6, Ru: 0.4, Ri: 0.7, Rt: 0.5 };
const HABITS = [
  ['draws', [
    [0.3, {}], [1.2, { ...PEN, ay: 8 }, 'io'], [INK.from, PEN], [INK.to, PEN], [6.8, { ...PEN, ay: 10 }, 'out'], [7.5, { ...ASIDE, eu: -0.42, fwd: 2, pitch: 0.06 }, 'io'], [8, { ...ASIDE, eu: -0.42, fwd: 2, pitch: 0.06 }],
    [8.4, { ...ASIDE, eu: 0.9, pitch: -0.1, low: -1 }, 'io'], [9, { ...ASIDE, eu: 0.9, pitch: -0.1, low: -1 }], [9.3, { ...ASIDE, eu: -0.42, pitch: 0.04 }, 'io'], [9.8, { ...ASIDE, eu: -0.42, low: 3, pitch: 0.05 }], [10.8, {}],
  ]],
  ['whets', [
    [0.3, {}], [1.1, STROKE(0)], [1.5, STROKE(1), 'io'], [2, STROKE(0)], [2.4, STROKE(1), 'io'], [2.9, STROKE(0)], [3.3, STROKE(1), 'io'], [4, { ...LEFT, Ro: 0.8, Ru: 0.5, Ri: 0.9, RG: 1, eu: 0.06, ey: -0.3 }],
    [4.2, { ...LEFT, Ro: 0.8, Ru: 0.5, Ri: 0.9, RG: 0, ey: -0.3 }, 'in'], [4.5, { ...LEFT, Ro: 0.8, Ru: 0.5, Ri: 0.9, RG: 1, ey: -0.3 }], [4.7, { ...LEFT, Ro: 0.8, Ru: 0.5, Ri: 0.9, RG: 0, ey: -0.3 }, 'in'], [5.8, {}],
  ]],
  ['looks up', [[0.3, {}], [1.5, SKYWARD, 'io'], [5.4, SKYWARD], [5.8, { ...SKYWARD, eu: 0.6 }], [6.2, { ...SKYWARD, eu: 0.86 }], [7.6, {}]]],
  ['tends', [
    [0.3, {}], [1.5, { ...NURSE, RG: 0.5 }, 'io'], [2, { ...NURSE, RG: 0.1 }], [2.3, { ...NURSE, RG: 0.5 }], [2.6, { ...NURSE, RG: 0.1, ax: 3 }], [3.2, { ...NURSE, RG: 0.5, ax: 3 }], [3.5, { ...NURSE, RG: 0.1, ax: 3 }], [4.2, { ...NURSE, ax: -2, swell: 0.5 }],
    [5, { ...NURSE, ax: -2, swell: 0.8, Ro: 1.1 }], [6.4, {}],
  ]],
];
/** Its strokes along the shear, in whetting: [when each starts, when it ends]. */
export const STROKES = [[1.1, 1.5], [2, 2.4], [2.9, 3.3]];
/** Its own stars answering, as it looks up: when the light starts out from its brow, and when it is at the last. */
export const ANSWER = [2, 4.6];
export const SKATHRIX_KIND = { habits: HABITS, beat: { every: 13 } };
const { every: EVERY } = SKATHRIX_KIND.beat;

/** An arm as its channels have it. */
function holds(A, v) {
  const s = A.side;
  A.arm.rotation.set(-v('u'), s * v('o'), 0);
  A.fore.rotation.set(-v('f'), -s * v('i'), 0);
  A.hand.rotation.set(-v('h'), -s * v('t'), s * v('r'));
  for (const b of A.blades) b.rotation.y = b.side * v('G') * 0.5;
}

/* ------------------------------------------------------------ the tail, put to something ------------------------------------------------------------ */

/** Where the point of the sting is for a tail whose first joint is bent `a`, each after it `c` more and the last of them `e`: [ahead of its root, over it]. */
function tipOf(a, c, e) {
  let [y, z] = [0, 0];
  V.links.forEach((long, i) => {
    const A = a + c * i;
    y += sin(A) * long;
    z -= cos(A) * long;
  });
  const A = a + c * 4 + e;
  return [z + V.point[1] * sin(A) + V.point[2] * cos(A), y + V.point[1] * cos(A) - V.point[2] * sin(A)];
}
/** How such a tail is bent that has its point `far` ahead of its root and `high` over it: [a, c]. */
export function bentTo(far, high, e) {
  const k = min(1, (hypot(...tipOf(0, 0, e)) * 0.985) / max(1, hypot(far, high)));
  const [z, y] = [far * k, high * k];
  let [a, c] = [1.9, 0.34];
  for (let i = 0; i < 14; i++) {
    const [z0, y0] = tipOf(a, c, e);
    const [ez, ey] = [z - z0, y - y0];
    if (abs(ez) + abs(ey) < 0.02) break;
    const [za, ya] = tipOf(a + 1e-3, c, e).map((v, n) => (v - (n ? y0 : z0)) * 1e3);
    const [zc, yc] = tipOf(a, c + 1e-3, e).map((v, n) => (v - (n ? y0 : z0)) * 1e3);
    const det = za * yc - zc * ya;
    if (abs(det) < 1e-3) break;
    a = clamp(a + clamp((ez * yc - zc * ey) / det, -0.5, 0.5), -0.2, 3.4);
    c = clamp(c + clamp((za * ey - ez * ya) / det, -0.3, 0.3), -0.1, 1.1);
  }
  return [a, c];
}
const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
/** Bends the tail, `k` of the way from how it is, until its point is at (x, y, z), units in the model's own space. */
export function pointAt(m, x, y, z, e, k) {
  const { hind, tail: T, cage } = m.model.parts;
  _v.set(x * U, y * U, z * U).applyMatrix4(placeOf(hind, m.model.root, _m).invert()).sub(T[0].position).divideScalar(U);
  const [a, c] = bentTo(hypot(_v.x, _v.z), _v.y, e);
  const q = clamp(atan2(_v.x, max(4, _v.z)), -1.3, 1.3);
  T.forEach((g, i) => g.rotation.set(lerp(g.rotation.x, i ? c : a, k), lerp(g.rotation.y, i ? 0 : q, k), 0));
  cage.rotation.set(lerp(cage.rotation.x, e, k), 0, 0);
}
/** Where the point of its sting is, in the model's own space, in metres. */
export const stingAt = (m, out = new THREE.Vector3()) => out.set(...V.point).multiplyScalar(U).applyMatrix4(placeOf(m.model.parts.cage, m.model.root, _m));
/** And in the world. */
export function stingIn(m, out = new THREE.Vector3()) {
  const node = m.model.parts.cage;
  node.updateWorldMatrix(true, false);
  return node.localToWorld(out.set(...V.point).multiplyScalar(U));
}

/* ------------------------------------------------------------ under the floor ------------------------------------------------------------ */

const B9 = GRAND_BOSSES.midnightsting;
const { underfloor: DIVE } = B9.skills;
const { ring } = GRAND_KITS.midnightsting;
/** How far out it comes up again, in metres: where World 1 will let its lunge end, never out of its own ring. */
export function surfacing(m) {
  const w = m.windAt || m;
  const home = m.home || w;
  const R = GRAND_KITS_BY_DEN[B9.den].inside(home.x, home.z) ? ring : { x: home.x, z: home.z, r: 10 };
  for (let d = DIVE.lunge; d > 0; d -= 0.5) if (hypot(w.x + sin(w.yaw) * d - R.x, w.z + cos(w.yaw) * d - R.z) <= R.r - 2) return d;
  return 0;
}
/** How much of the way there the star has gone, `s` seconds from the blow. */
export const gone = (s) => ramp(GONE, THERE, s);
/** How far ahead of where World 1 has it, it is by then, in units. */
function ahead(m, s) {
  if (s < GONE) return 0;
  const w = m.windAt || m;
  const left = max(0, surfacing(m) - ((m.x - w.x) * sin(w.yaw) + (m.z - w.z) * cos(w.yaw)));
  return ((left * gone(s)) / (B9.scale * U)) * (1 - ramp(DIVE.strike, DIVE.strike + 0.3, s));
}

/* ------------------------------------------------------------ this frame ------------------------------------------------------------ */

const still = () => ({ x: 0, v: 0 });
const fresh = () => ({ calm: 1, turn: 0, spun: 0, jolt: 0, sunk: 0, sway: still(), nod: still(), eye: { x: 0, y: 0 }, ink: 0, at: null, off: [0, 0], swell: still(), lit: Array(9).fill(0.9) });
/** The light in its `i`th star, from the brow back, of nine, when `k` of all of it has gone on into the last. */
const left = (i, k) => 1 - 0.86 * ramp(0, 0.24, k * 1.24 - i * 0.11);

/** Its pose this frame. */
export function goes(m, dt, info, move) {
  const { parts: p, walk: W } = m.model;
  const { ctx, atk, s, windS, enraged } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.skathrix ||= fresh());
  const C = carriage(m, dt, { t, look, breaths: 1.1, every: 4.6, spring: 0.8 });
  const { pace, run, a } = C;
  const calm = !atk && /^(idle|wander)$/.test(m.state || 'idle');
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  B.jolt = max(hk, B.jolt - dt * 2.4);

  /* An attack, or one of its habits: both are runs of poses. */
  const G = glance(m, t, EVERY);
  const T = G.into * EVERY;
  if (calm) {
    if (T < 0.3) B.habit = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null;
  } else B.habit = null;
  const P = move ? along(move.rows, REST, s, windS, move.wind) : B.habit ? along(B.habit[1], REST, T, 1, 1) : REST;
  const own = move ? 1 : ramp(0.6, 1, C.still);
  const v = (k) => lerp(REST[k], P[k], own);
  m.habit = !move && own > 0.5 && B.habit && T > 0.3 && T < B.habit[1].at(-1)[0] ? B.habit[0] : null;
  B.T = T;
  const quick = soon(dt, move ? 52 : 9);
  const facing = m.obj?.rotation.y || 0;

  /* The body, slung low between its knees. */
  const jit = monsterJitter(m, 'skathrix', 30);
  const quiver = v('quiver') * (jit() - 0.5) * 0.022;
  const go = atk === 'underfloor' ? ahead(m, s) : 0;
  const sink = v('sink');
  B.sunk = sink > 0 || go > 0.01 ? max(1, sink) : 0;
  const low = v('low') + run - 1.2 * (1 - B.calm) * (move ? 0 : 1) + hk * 3.4;
  const b = p.body;
  const rate = B.sunk ? 1 : soon(dt, move ? 52 : 14);
  b.position.x += (V.body[0] * U + quiver - C.roll * 0.4 - b.position.x) * rate;
  b.position.y += ((V.body[1] - low - sink) * U + C.rise * 0.6 + C.breath * 0.01 + quiver * 0.6 - b.position.y) * rate;
  b.position.z += ((V.body[2] + v('fwd') + go - hk * 4) * U - b.position.z) * rate;
  ease(b, v('pitch') + C.pitch * 0.5 - hk * 0.1, v('yaw') + C.yaw0 * 0.8 + (calm ? 0.06 * C.yaw : 0.16 * clamp(look, -0.8, 0.8) * (move ? 0 : 1)), C.roll * 0.8 + v('roll') + quiver * 0.6 + B.jolt * 0.03 * sin(t * 43), rate);
  // The plates of its back come after its head, and its hind end after them.
  const sway = spring(B.sway, clamp((m.yawRate || 0) * -0.1, -0.3, 0.3) - v('yaw') * 0.6, 60, 9, dt);
  const nod = spring(B.nod, max(-0.2, -C.rise * 0.8 - hk * 0.08 - 0.5 * min(0, v('pitch')) - 0.3 * max(0, v('pitch')) * (sink > 0 ? 0 : 1)), 70, 9, dt);
  ease(p.back, nod * 0.6 + C.breath * 0.012, sway * 0.6 - C.yaw0 * 0.9, 0, soon(dt, 26));
  ease(p.hind, nod * 0.4 + C.breath * 0.014, sway * 0.6 - C.yaw0 * 0.9, 0, soon(dt, 24));

  /* Its tail: each joint of it follows the one below, so that a whip runs out to the point; or it is put to something. */
  const free = move ? 0 : 1;
  const tense = free * (1 - B.calm);
  [...p.tail, p.cage].forEach((g, i) => {
    const drift = free * ((0.03 + 0.02 * tense) * sin(t * (0.9 + tense) - i * 0.6 + ownPhase(m)) - C.rise * 0.8);
    const aside = (i < 5 ? v(`q${i}`) : 0) + free * (0.05 * sin(t * 0.7 - i * 0.55 + ownPhase(m)) + 0.045 * pace * sin(a - i * 0.7)) + sway * 0.4;
    const hunch = tense * [0.12, 0, -0.04, 0, 0.02, 0.06][i];
    ease(g, v(`c${i}`) + drift + hunch - hk * 0.09 * i + quiver * 1.6, aside, 0, soon(dt, move ? 64 - i * 6 : 15 - i));
  });
  const aim = v('aim');
  if (aim > 0.001) {
    let [x, y, z] = [v('ax'), v('ay'), v('az')];
    if (m.habit === 'draws') {
      // The pen goes where the drawing is, wherever it has got to itself since it began.
      const [u, w] = penAt(clamp((T - INK.from) / (INK.to - INK.from), 0, 1));
      [x, z] = B.at ? here(m, B.at, u, w, facing) : [u, w];
      if (T > INK.from && T < INK.to) y = 0.6;
    }
    // (Where its legs cannot reach it is let down to them, and the floor comes up to its tail by as much.)
    pointAt(m, x, y + W.drop / (U * (m.obj?.scale.y || 1)), z, v('c5'), aim);
  }

  /* What it has drawn stays where it was drawn. */
  const ink = m.habit === 'draws' && T > INK.from ? 1 - ramp(...INK.out, T) : 0;
  if (B.habit?.[0] === 'draws' && T < INK.from && T > 0.3 && m.obj) B.at = [m.obj.position.x, m.obj.position.z, facing];
  B.ink += (ink - B.ink) * soon(dt, ink > B.ink ? 30 : 5);
  p.ink.visible = B.ink > 0.01;
  if (p.ink.visible) {
    if (B.at) { const [x, z] = here(m, B.at, 0, 0, facing); p.ink.position.set(x * U, 0, z * U); p.ink.rotation.y = B.at[2] - facing; }
    if (ink) p.ink.geometry.setDrawRange(0, drawn(clamp((T - INK.from) / (INK.to - INK.from), 0, 1)));
    p.ink.material.opacity = B.ink * (0.86 + 0.14 * sin(t * 3));
  }

  /* Its spyglasses go together: from one thing to the next as it stands, or at whoever it is after, or at the point of its own sting. */
  const g2 = glance(m, t + 11, 2.3);
  let [up, side] = [v('eu') + (calm && !m.habit ? g2.high * 0.24 + 0.04 : 0) - b.rotation.x * (move ? 0 : -1), v('ey') + (calm && !m.habit ? g2.yaw * 0.9 : clamp(look, -1, 1) * 0.7 * (1 - B.calm))];
  const stare = v('stare') * own;
  if (stare > 0.01) {
    stingAt(m, _w).applyMatrix4(placeOf(b, m.model.root, _m).invert()).sub(p.glasses.position);
    side = lerp(side, clamp(atan2(_w.x, _w.z), -1.1, 1.1), stare);
    up = lerp(up, clamp(atan2(_w.y, hypot(_w.x, _w.z)), -0.8, 1.1), stare);
  }
  const E = B.eye;
  E.x += (clamp(up, -0.7, 1.1) - E.x) * soon(dt, calm ? 11 : 16);
  E.y += (clamp(side, -1.2, 1.2) - E.y) * soon(dt, calm ? 11 : 16);
  p.glasses.rotation.set(-E.x + hk * 0.4 + quiver, E.y, 0.05 * sin(t * 0.8) * B.calm);
  // The plate of the star-finder goes round with the hours, and faster when it is driven.
  B.turn += dt * (0.3 + (move ? 2.6 : 0) + 0.7 * pace + enraged) - (calm ? wrap(B.turn - t * 0.3) * soon(dt, 1.6) * C.still : 0);
  p.finder.rotation.y = B.turn;
  B.chew = (B.chew || 0) + dt * (2 + (calm ? 0 : 3.4) + (m.habit === 'tends' ? 7 : 0));
  p.fangs.forEach((f, i) => { const c = sin(B.chew + i * PI); f.rotation.set(0.12 + 0.12 * c + 0.3 * v('jaw'), f.side * (0.12 + 0.12 * c + hk * 0.4), 0); });

  /* The claws, and what they are holding. */
  p.arms.forEach((A, i) => {
    const s2 = A.side;
    const c = (k) => v(A.n + k);
    const lift = c('u') + free * (0.03 * sin(t * 1.1 + i * 1.9) + 0.05 * pace * sin(a + i * PI) + 0.16 * tense) + hk * 0.3;
    const out = c('o') + free * (0.04 * sin(t * 0.8 + i) - 0.06 * pace) - hk * 0.2;
    ease(A.arm, -lift + b.rotation.x * -0.6 * free, s2 * out, 0, quick);
    ease(A.fore, -c('f'), -s2 * (c('i') + 0.05 * free * sin(t * 0.9 + i * 2.3)), 0, quick);
    ease(A.hand, -c('h') + 0.04 * free * sin(t * 1.3 + i * 2), -s2 * c('t'), s2 * c('r'), quick);
    // Open and shut on nothing: click, click, as it closes in, and now and then as it stands.
    const click = move || m.habit ? 0 : max(0, sin(t * (1.3 + 2 * tense) + i * 2.4 + ownPhase(m))) ** (tense > 0.5 ? 5 : 16);
    const open = max(0, c('G') + 0.2 * tense + 0.4 * click + hk * 0.4);
    for (const g of A.blades) g.rotation.y += (g.side * open * 0.5 - g.rotation.y) * soon(dt, move ? 70 : 20);
  });
  if (sink <= 0) p.arms.forEach((A, i) => holdUp(m.model.root, A.arm, p.fists[i], 0.1 * U, 44 * U));

  /* Its legs. */
  const tuck = v('tuck');
  const running = v('run');
  // As it goes down its feet are the last of it but the tail; as it comes up they hang.
  const drop = sink > 0 ? max(0, sink - 12) : sink * 0.92;
  const lifted = B.sunk || sink < -0.5 || running > 0.01;
  const spin = v('spin');
  W.legs.forEach((L, i) => {
    L.held = lifted ? 1 : 0;
    if (!lifted) return plant(m.model, i, 0, 0, 0, stoodAt(m, L, facing));
    const beat = running * max(0, sin(t * 44 + (((i >> 1) + i) % 2) * PI)) * 4;
    return plant(m.model, i, -tuck * L.rest.x, (beat - drop) * U, -tuck * L.rest.z * 0.6 + go * U);
  });

  /* What shines: a light behind each star of it, on its way to the last. */
  const fill = v('fill');
  const heart = max(0, sin(t * (2.1 + 1.6 * enraged + 1.4 * tense)) ** 9) + 0.6 * max(0, sin(t * (2.1 + 1.6 * enraged + 1.4 * tense) - 0.9) ** 9);
  const answer = m.habit === 'looks up' ? (T - ANSWER[0]) / (ANSWER[1] - ANSWER[0]) : -1;
  for (let i = 0; i < 9; i++) {
    const twinkle = 0.05 * sin(t * (1.7 + i * 0.31) + i * 2.1 + ownPhase(m));
    const reply = answer >= -0.1 && answer < 1.6 ? 0.7 * exp(-(((answer * 9 - i) / 1.1) ** 2)) - 0.34 * ramp(-0.1, 0, answer) * (1 - ramp(1.2, 1.6, answer)) * (answer * 9 < i ? 1 : 0) : 0;
    const to = (0.84 + 0.1 * enraged + twinkle + (i === 1 ? 0.2 * heart : 0)) * left(i, fill) + reply + B.jolt * 0.2;
    B.lit[i] += (to - B.lit[i]) * soon(dt, 24);
    p.lamps[i].color.setScalar(max(0.05, B.lit[i]));
  }
  const swell = spring(B.swell, v('swell') + 0.12 * enraged + (answer > 0.9 && answer < 1.5 ? 0.6 : 0), 90, 10, dt);
  p.star.scale.setScalar(clamp(1 + 0.5 * swell + 0.05 * sin(t * 2.3), 0.4, 1.8));
  p.star.rotation.set(B.turn * 0.7, B.turn * 1.3 + 0.6 * t, 0);
  p.star.position.set(...V.star).multiplyScalar(U);
  p.lamps[9].color.setScalar(0.94 + 0.3 * swell + 0.06 * sin(t * 3.1));
  return { spin: wrap(spin) };
}
/** Where a place on its drawing is from it now, in units: (u to its left, w ahead) as it stood when it began, `at` [x, z, yaw]. */
function here(m, at, u, w, facing) {
  const k = (m.obj?.scale.x || 1) * U;
  const [s0, c0] = [sin(at[2]), cos(at[2])];
  const [x, z] = [at[0] + (u * c0 + w * s0) * k - m.obj.position.x, at[1] + (w * c0 - u * s0) * k - m.obj.position.z];
  const [s, c] = [sin(facing), cos(facing)];
  return [(x * c - z * s) / k, (x * s + z * c) / k];
}

/* ------------------------------------------------------------ its end ------------------------------------------------------------ */

/** When: its fore legs give, it lies on its shell, the last light in it but one is out, the star lets go, the tail is down, the star is out of sight; and the whole of it. */
export const DONE = { bows: 0.5, lies: 1.1, dark: 1.9, free: 2.05, falls: 3.1, last: 3.9, gone: 4.7 };
const GIVES = [0.3, 0.46, 0.66, 0.8];
/** How far over its cage the star is by then, in units. */
export const rises = (u) => 74 * max(0, (u - DONE.free) / 1.7) ** 1.5;

export function goesDown(m, dt, u, { sfx, bodyPoint, safe }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.skathrix ||= fresh());
  const side = m.deadSide || 1;
  const k = soon(dt, 14);
  const cry = ramp(0, 0.18, u) * (1 - ramp(0.34, 0.66, u));
  const bow = ramp(0.28, DONE.bows + 0.16, u);
  const flat = ramp(0.56, DONE.lies, u);
  const jar = u > DONE.lies ? exp(-(u - DONE.lies) * 6) * sin((u - DONE.lies) * 25) : 0;
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  p.ink.visible = false;

  /* Down before, and then behind; and it lies on its shell. */
  const b = p.body;
  b.position.x += (0 - b.position.x) * k;
  b.position.z += ((V.body[2] + 3 * bow) * U - b.position.z) * k;
  ease(b, -0.24 * cry + 0.24 * bow * (1 - flat) + 0.05 * flat + 0.03 * jar, 0, side * (0.09 * flat + 0.03 * jar) + 0.02 * sin(u * 41) * (1 - flat), k);
  ease(p.back, -0.1 * bow * (1 - flat) + 0.02 * flat, side * 0.08 * flat, 0, k);
  ease(p.hind, -0.1 * bow * (1 - flat) + 0.03 * flat, side * 0.1 * flat, 0, k);
  b.position.y = 0;
  const lies2 = under(root, p.keel);
  b.position.y = max(lies2, lerp((V.body[1] + 4 * cry - 4 * bow) * U, lies2, flat ** 1.4)) + max(0, jar) * 0.04;

  /* The tail stands up by itself, as straight as it can, and holds the star to the sky; and when that has gone it comes down. */
  const lift = ramp(0.5, 1.5, u);
  const fall = ramp(DONE.free + 0.36, DONE.falls, u) ** 1.7;
  const knock = u > DONE.falls ? exp(-(u - DONE.falls) * 5) * abs(sin((u - DONE.falls) * 13)) : 0;
  const lean = b.rotation.x + p.back.rotation.x + p.hind.rotation.x;
  const strain = 0.016 * sin(u * 47) * lift * (1 - ramp(DONE.free, DONE.free + 0.2, u));
  [...p.tail, p.cage].forEach((g, i) => {
    const wild = [0.6, 0.3, 0.3, 0.4, 0.5, 0.4][i] + 0.12 * sin(u * 11 - i);
    const tall = i ? 0.02 : 1.52 - lean;
    // As it goes over, its end hangs back.
    const down = (i ? 0 : -0.06 - lean) + 0.1 * sin(PI * fall) * (i ? 1 : 0) + knock * (i === 0 ? 0.05 : 0.02);
    const x = lerp(lerp(wild, tall, lift), down, fall) + strain * i;
    ease(g, x, side * lerp(0, [0.16, 0.16, 0.2, 0.24, 0.26, 0.2][i], ramp(DONE.free + 0.5, DONE.falls + 0.1, u)), 0, soon(dt, 22));
  });
  const g0 = p.tail[0];
  for (let i = 0; i < 4; i++) {
    const deep = under(root, TAILBALLS(p));
    if (deep < 0.004) break;
    g0.rotation.x += min(0.2, deep / 3.4);
  }

  /* One light after another, from the brow back. */
  for (let i = 0; i < 9; i++) {
    const at = 0.62 + (i / 8) * (DONE.dark - 0.62);
    const out = ramp(at - 0.12, at, u);
    const gutter = out > 0.02 && out < 0.98 && sin(u * 61 + i) < 0 ? 0.5 : 1;
    p.lamps[i].color.setScalar(max(0.05, (1 + 0.4 * cry) * (1 - 0.95 * out) * gutter));
  }
  // The star has what was in them; and lets go of the cage, goes on up, and is as small as the others.
  const loose = u > DONE.free;
  const full = ramp(0.6, DONE.dark, u);
  const far = ramp(DONE.free + 0.3, DONE.last, u);
  if (loose) {
    if (!B.left) B.left = p.star.getWorldPosition(new THREE.Vector3());
    p.cage.updateWorldMatrix(true, false);
    p.star.position.copy(p.cage.worldToLocal(_v.copy(B.left).setY(B.left.y + rises(u) * U * (m.obj?.scale.y || 1))));
  } else p.star.position.set(...V.star).multiplyScalar(U);
  p.star.rotation.y += dt * (1 + 5 * full);
  p.star.rotation.x += dt * 2 * full;
  p.star.scale.setScalar(max(0.001, lerp(1 + 0.5 * full, 0.22, far) * (1 - ramp(DONE.last - 0.1, DONE.last + 0.1, u))));
  p.lamps[9].color.setScalar(1.05);

  /* Its spyglasses go after the star for as long as they can. */
  const watch = ramp(1, 1.5, u) * (1 - ramp(DONE.last, DONE.last + 0.4, u));
  _w.copy(p.star.getWorldPosition(_v)).applyMatrix4(_m.copy(b.matrixWorld).invert()).sub(p.glasses.position);
  const [eu, ey] = [clamp(atan2(_w.y, max(0.01, hypot(_w.x, _w.z))), -0.7, 1.2), clamp(side * 0.4 * watch, -1.2, 1.2)];
  ease(p.glasses, lerp(0.5 * flat - 0.7 * cry, -eu, watch), ey, 0, soon(dt, 8));
  p.finder.rotation.y += dt * 9 * (1 - ramp(0.4, 1.6, u));
  p.fangs.forEach((f) => ease(f, -0.3 * flat, f.side * (0.5 * cry + 0.24), 0, k));

  /* Its legs give, the fore ones first; the shears are thrown up, and laid down. */
  W.legs.forEach((L, i) => {
    const w = ramp(GIVES[i >> 1] - 0.16, GIVES[i >> 1] + 0.22, u);
    const slid = 0.16 * w + 0.03 * ((i * 5) % 4) * w;
    const curl = ramp(1.5 + 0.13 * ((i * 3) % 8), 2.7 + 0.13 * ((i * 3) % 8), u);
    plant(m.model, i, L.rest.x * (slid - 0.36 * curl), curl * (1 - curl) * 6 * U, L.rest.z * (slid - 0.2 * curl));
  });
  const lay = ramp(0.6, DONE.lies + 0.16, u) ** 1.5;
  const thrown = { o: 1, u: 0.86, i: 0.4, f: 0.1, t: 0.2, h: 0.1, r: 0 };
  const laid = [{ o: 0.9, u: -0.06, i: 0.8, f: -0.04, t: 0.3, h: 0, r: 0.1 }, { o: 1.24, u: -0.06, i: 0.5, f: -0.04, t: 0.24, h: 0, r: 0.16 }];
  p.arms.forEach((A, i) => {
    const s2 = A.side;
    const v = (q) => lerp(lerp(REST[A.n + q], thrown[q], ramp(0, 0.22, u)), laid[i][q], lay);
    const shiver = 0.05 * sin(u * 23 + i * 2) * (1 - lay);
    ease(A.arm, -v('u') + shiver, s2 * v('o'), 0, k);
    ease(A.fore, -v('f'), -s2 * v('i'), 0, k);
    ease(A.hand, -v('h'), -s2 * v('t'), s2 * v('r'), k);
    const open = lerp(1.2 * cry + 0.2, [0.7, 0.4][i], lay);
    for (const g of A.blades) g.rotation.y += (g.side * open * 0.5 - g.rotation.y) * k;
    holdUp(root, A.arm, p.fists[i], 0, 44 * U);
  });

  const beat = (key, at, f) => {
    if (B[key] || u < at) return;
    B[key] = true;
    safe(f);
  };
  const g = m.game;
  beat('cried', 0.06, () => sfx(g, 900, 0.9, 'sawtooth', 0.1, -640));
  beat('down', DONE.lies, () => {
    for (let i = 0; i < 9; i++) g.fx.dust(m.x + sin(i * 0.7) * 3, m.y, m.z + cos(i * 0.7) * 3, 4, 2.2, 0x6c78a0);
    sfx(g, 48, 0.8, 'square', 0.2, -16);
    g.shake(0.5);
  });
  beat('free', DONE.free, () => {
    const q = p.star.getWorldPosition(new THREE.Vector3());
    g.vfx.flash(q.x, q.y, q.z, 0xb070ff, 7, 0.5, 16);
    g.vfx.ring(q.x, q.y, q.z, { color: 0xeadcff, r0: 0.3, r1: 3.6, life: 0.7, thick: 0.2 });
    [0, 1, 2, 3].forEach((i) => sfx(g, 520 * 1.26 ** i, 0.9 + i * 0.2, 'triangle', 0.05, 40));
  });
  beat('fell', DONE.falls, () => {
    const q = bodyPoint(m, -6, 0);
    g.fx.dust(q.x, m.y, q.z, 12, 2.6, 0x6c78a0);
    sfx(g, 130, 0.5, 'square', 0.16, -60);
    g.shake(0.4);
  });
  beat('last', DONE.last, () => sfx(g, 1560, 1.2, 'sine', 0.05, 200));
}
/** What of the tail comes to the floor: the ends of its links, as they are thick, and the cage. */
let balls = null;
const TAILBALLS = (p) => {
  if (balls?.p === p) return balls.list;
  balls = { p, list: [...p.tail.map((g, i) => [g, 0, 0, -V.links[i] * 0.86 * U, 5 * U]), [p.cage, 0, 0, V.star[2] * U, 8.2 * U]] };
  return balls.list;
};
