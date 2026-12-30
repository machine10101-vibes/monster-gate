import * as THREE from 'three';
import { carriage, clamp, ease, glance, lerp, ramp, soon, spring, under } from '../beastMoves.js';
import { crabLegs, ends, holdUp, plant, stoodAt } from '../crabLegs.js';
import { clock } from '../elfRig.js';
import { giveFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { monsterDice, monsterJitter, ownPhase } from '../monsterDice.js';
import { BRACHYON, BRACHYON_U as U, brachyonForm } from './brachyonForm.js';
import { along } from './fighterBody.js';

/**
 * Brachyon, the Tide Engine: how its pieces (src/entities/grand/brachyonForm.js) hang together, and how it goes. It walks with its side to where
 * it is going, on eight nails, four and four. The wheel over its pump house goes round and takes the moon with it, and the water in the basin
 * under that comes after, a little behind, as the sea does; the pumps on its shoulders work against each other, and the lid claps to them; the
 * needle on its face says how hard it is driven, and climbs before every blow. Its lamps look where they like, one without the other.
 *
 *   clamp      both claws flung wide, and in from either side until the gate meets the hammer, and the hammer has twice more at it
 *   scuttle    it puts its right side to them, gathers its legs under it, and goes over them with the hammer out before it
 *   blowhole   it primes itself, three strokes of its whole body, rears, and beats the water up through the floor with both claws
 *   lowtide    up on the points of its nails with the moon racing and the basin brimming; and it drops flat
 *   bilgejet   claws laid back and its hind end up; the shutters fly open, and what comes out of them pushes it backwards
 *
 * Left alone it beckons to the sea, as fiddler crabs do; knocks its own gate straight with the hammer, and tries it; scoops up what is on
 * the floor and drinks it, and the basin fills; and turns both lamps right round to read its own gauge, drums a foot while it climbs, and lets off
 * a spout. At the end its legs give, the hind ones first; the wheel runs backwards, the basin sinks, the moon swings down on its arm in front of
 * the gauge; one lamp goes out and then the other, and the shutters let go the last cupful.
 */
const { sin, cos, abs, max, floor, exp, PI, atan2, round, sign } = Math;
const TAU = PI * 2;
const V = BRACHYON;
const NEVER = { test: () => false };
/** When its legs are at something other than going somewhere: the rush is a run. */
const AT_IT = /wind|clamp|blowhole|lowtide|bilgejet|recover/;
const SIDES = [1, -1];
const wrap = (a) => a - round(a / TAU) * TAU;

let lies = null;
export function buildBrachyon() {
  const light = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  // The sea in it, the moon over it, and either lamp come and go by themselves.
  const [tide, moon, ...lamps] = [light(), light(), light(), light()];
  const form = brachyonForm();
  const { mat, joint } = hangForm(form, U, undefined, tide);
  const { joint: moonlit } = hangForm(form, U, mat, moon);
  const lit = lamps.map((l) => hangForm(form, U, mat, l).joint);
  const root = new THREE.Group();
  const from = (at, base, side = 1) => [at[0] * side - base[0], at[1] - base[1], at[2] - base[2]];
  const body = joint(root, V.body, 'hull');
  joint(body, [0, 0, 0], 'belt');
  const house = joint(body, from(V.house, V.body), 'house');
  const needle = joint(house, from([V.dial[0], V.dial[1], V.dial[2] + V.needle], V.house), 'needle');
  const sea = joint(house, [0, 0, 0], 'sea');
  sea.rotation.order = 'XZY';
  const roof = joint(house, from(V.roof, V.house), 'roof');
  const wheel = moonlit(roof, from(V.wheel, V.roof), 'wheel');
  wheel.rotation.order = 'YXZ';
  const pairOf = (id, at) => SIDES.map((side) => Object.assign(joint(body, from(at, V.body, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const pistons = SIDES.map((side) => joint(body, from(V.piston, V.body, side), 'piston'));
  const eyes = SIDES.map((side, i) => Object.assign(lit[i](body, from(V.eye, V.body, side), `eye${side > 0 ? 'L' : 'R'}`), { side }));
  eyes.forEach((e) => { e.rotation.order = 'YXZ'; });
  const lids = eyes.map((e, i) => joint(e, from(V.lamp, V.eye).map((v, k) => (k ? v : v * SIDES[i])), 'lid'));
  const [feelers, lips, palps] = [['feeler', V.feeler], ['lip', V.lip], ['palp', V.palp]].map((a) => pairOf(...a));
  const arms = SIDES.map((side) => {
    const n = side > 0 ? 'L' : 'R';
    const arm = joint(body, from(V.shoulder, V.body, side), `arm${n}`);
    const fore = joint(arm, [0, 0, V.arm], `fore${n}`);
    const hand = joint(fore, [0, 0, V.fore], `hand${n}`);
    for (const g of [arm, fore, hand]) g.rotation.order = 'YXZ';
    return { arm, fore, hand, side, n };
  });
  const leaves = SIDES.map((side) => Object.assign(joint(arms[0].hand, [V.leaf[0] * side, V.leaf[1], V.leaf[2]], `leaf${side > 0 ? 'L' : 'R'}`), { side }));
  const hammer = joint(arms[1].hand, V.hammer, 'hammer');
  // All its legs are cast in the same moulds.
  const legs = crabLegs((parent, at, id) => joint(parent, at, id?.replace(/[LR]\d$/, '')), body, { ...V, chest: V.body });
  const model = {
    root, body, mat, tris: form.tris,
    parts: {
      body, house, needle, sea, roof, wheel, pistons, eyes, lids, feelers, lips, palps, arms, leaves, hammer, tide, moon, lamps,
      legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), toes: legs.map((l) => l.toe),
      strikers: [...leaves, hammer].map((node) => ({ node, kind: 'claw' })),
    },
  };
  // What could touch the floor: the ends of its shell and the shutters, of its claws, of the small legs, and its nails.
  lies ||= Object.fromEntries([['hull', 26, 0.1], ['lipL', 12, 0.1], ['lipR', 12, 0.1], ['handL', 22], ['leafL', 22], ['leafR', 22], ['handR', 22], ['hammer', 26], ['palpL', 10], ['palpR', 10]]
    .map(([id, ...how]) => [id, ends([form.geos[id].solid], ...how)]));
  const touch = (node, id) => lies[id].map((at) => [node, ...at, 0]);
  model.parts.keel = [...touch(body, 'hull'), ...touch(lips[0], 'lipL'), ...touch(lips[1], 'lipR')];
  model.parts.fists = [[...touch(arms[0].hand, 'handL'), ...touch(leaves[0], 'leafL'), ...touch(leaves[1], 'leafR')], [...touch(arms[1].hand, 'handR'), ...touch(hammer, 'hammer')]];
  model.parts.chins = [touch(palps[0], 'palpL'), touch(palps[1], 'palpR')];
  model.parts.nails = legs.map((l) => [[l.toe, 0, (0.6 - V.sole) * U, 1.2 * U, 0.5 * U], [l.foot, 0, 0, 0, 1.8 * U]]);
  giveFeet(model, {
    legs: legs.map((l) => ({ hip: l.hip, knee: l.knee, foot: l.foot, bend: 1, wide: 1.5, sole: V.sole * U, toe: 0.02, heel: 0.02 })),
    lift: 0.4, soft: 0.02, stride: 0.66, stay: [0.66, 0.54], heels: false, roll: 0, busy: AT_IT, air: NEVER, aside: true, round: 0.5, tread,
  });
  const { settle } = model;
  // However low its legs let it, its shell does not go into the ground.
  model.settle = (m, dt) => {
    settle(m, dt);
    if (!m.dead) body.position.y += under(root, model.parts.keel, 0.3 * U - root.position.y);
    palps.forEach((g, i) => holdUp(root, g, model.parts.chins[i], -root.position.y, 9 * U));
  };
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, V.sole * U, legs[i].rest[1] * U);
    plant(model, i);
  });
  // Its portrait is of its pump house, and the lamps and the shutters under that.
  Object.assign(model.parts, { bust: house, bustRoom: 0.9 });
  arms.forEach((A) => holds(A, (k) => REST[A.n + k]));
  lids.forEach((l) => { l.rotation.x = LID(0); });
  return model;
}

/** Water jumps from under a nail as it comes down. */
function tread(m, L, W) {
  try {
    if (W.speed > 0.6) m.game?.fx?.dust?.(L.x, L.y, L.z, W.run > 0.5 ? 3 : 1, 0.6, 0x9ccfdc);
  } catch { /* node tests stub fx */ }
}

/* ------------------------------------------------------------ what it does with itself ------------------------------------------------------------ */

/*
 * Of the body, in units: low, fwd, side (to its left); pitch (nose down), yaw, roll; quiver, shake. turn: how far round it has put its side to them.
 * tuck: how far its feet are drawn in under it (less than nothing: out). Of either claw, with L or R before them: o the arm out from straight
 * ahead, u up; i the forearm in, f up; t the hand in, h up, r rolled over inward; G how far it is open. eyes: laid back; lids: 0 open to 1 shut; read:
 * turned about to its own gauge; jaw: the shutters; heat: how high the needle stands; brim: how high its water does, -1 to 1; race: how fast the
 * wheel goes; clap: the lid of the house; tap: a foot drummed.
 */
const both = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => [[`L${k}`, v], [`R${k}`, v]]));
const REST = {
  low: 0, fwd: 0, side: 0, pitch: 0, yaw: 0, roll: 0, quiver: 0, shake: 0, turn: 0, tuck: 0, eyes: 0, lids: 0, read: 0, jaw: 0, heat: 0, brim: 0, race: 0, clap: 0, tap: 0, ...both({ f: 0, h: 0, r: 0 }),
  Lo: 1, Lu: 0.1, Li: 1.2, Lt: 0.66, LG: 0.14, Ro: 0.9, Ru: 0.12, Ri: 0.86, Rt: 0.36, RG: 0.3,
};

const SHUT = both({ o: 0.6, u: 0.02, i: 0.2, t: 1.36 });
const CLAMP = [
  [-0.8, {}],
  [-0.44, { low: 2, fwd: -5, pitch: -0.05, eyes: 0.4, lids: 0.2, heat: 0.5, ...both({ o: 1.3, u: 0.24, i: 0.2, t: 0.1, G: 0.9 }) }, 'out'],
  [-0.12, { low: 3, fwd: -8, pitch: -0.07, eyes: 0.8, lids: 0.3, heat: 0.7, quiver: 1, ...both({ o: 1.4, u: 0.4, i: 0.2, t: 0.1, G: 1.1 }) }],
  [0, { ...SHUT, low: 2, fwd: 7, pitch: 0.04, eyes: 1, lids: 0.5, heat: 0.8, clap: 0.5, LG: 0, RG: 0 }, 'in'],
  [0.16, { ...SHUT, low: 1, fwd: 7, pitch: 0.02, eyes: 0.6, lids: 0.3, heat: 0.6, LG: 0, RG: 0.62 }, 'out'],
  [0.26, { ...SHUT, low: 2.4, fwd: 7, pitch: 0.05, eyes: 0.8, lids: 0.5, heat: 0.6, clap: 0.4, LG: 0, RG: 0 }, 'in'],
  [0.4, { ...SHUT, low: 1.4, fwd: 6, pitch: 0.02, eyes: 0.5, lids: 0.3, heat: 0.5, LG: 0, RG: 0.44 }, 'out'],
  [0.5, { ...SHUT, low: 2, fwd: 6, pitch: 0.04, eyes: 0.6, lids: 0.4, heat: 0.4, clap: 0.3, LG: 0, RG: 0 }, 'in'],
  [0.7, { ...SHUT, fwd: 3, eyes: 0.3, heat: 0.3, LG: 0.3, RG: 0.2 }],
  [1.15, {}],
];
/** Its gate across its front, and the hammer out to its right. */
const OUT = { Lo: 0.8, Lu: 0.46, Li: 1.2, Lt: 0.5, LG: 0, Ri: 0, Rt: 0 };
const SCUTTLE = [
  [-1, {}],
  [-0.62, { turn: 0.7, low: 2, heat: 0.4, lids: 0.3, ...OUT, Ro: 1.2, Ru: 0.2, RG: 0.4 }, 'io'],
  [-0.14, { turn: 1.34, low: 5, side: 7, roll: -0.09, tuck: 0.16, heat: 0.9, lids: 0.4, quiver: 0.7, race: 0.6, ...OUT, Ro: 1.62, Ru: 0.5, RG: 1 }, 'out'],
  [0, { turn: 1.38, low: 1, side: -8, roll: 0.1, heat: 0.9, lids: 0.5, race: 0.8, ...OUT, Ro: 1.5, Ru: 0.04, RG: 0.1 }, 'in'],
  [0.46, { turn: 1.38, low: 1, side: -6, roll: 0.07, heat: 0.7, lids: 0.4, race: 0.8, ...OUT, Ro: 1.5, Ru: 0.12, RG: 0.4 }],
  [0.64, { turn: 1.3, low: 6, side: 5, roll: -0.12, tuck: -0.1, heat: 0.4, ...OUT, Ro: 1.3, Ru: 0, RG: 0 }, 'out'],
  [0.86, { turn: 0.9, low: 2, side: -1, heat: 0.2, Ro: 1.1, RG: 0.3 }],
  [1.25, {}],
];
const PRIME = both({ o: 1.1, u: 0.34, i: 0.6, t: 0.4, G: 0.3 });
const PRESS = both({ o: 1.1, u: 0.02, i: 0.6, t: 0.4, G: 0.05 });
const BEAT = both({ o: 0.72, u: -0.14, i: 0.5, f: -0.1, t: 0.34, h: 0.06, G: 0 });
const BLOWHOLE = [
  [-1.2, {}],
  [-1.04, { ...PRIME, low: -4, pitch: -0.03, clap: 0.6, heat: 0.24 }, 'out'], [-0.9, { ...PRESS, low: 5, pitch: 0.02, heat: 0.4, lids: 0.3 }, 'in'],
  [-0.76, { ...PRIME, low: -5, pitch: -0.04, clap: 0.8, heat: 0.44 }, 'out'], [-0.62, { ...PRESS, low: 5.6, pitch: 0.02, heat: 0.62, lids: 0.3 }, 'in'],
  [-0.48, { ...PRIME, low: -6, pitch: -0.05, clap: 1, heat: 0.66 }, 'out'], [-0.35, { ...PRESS, low: 6, pitch: 0.02, heat: 0.86, lids: 0.4 }, 'in'],
  [-0.12, { low: -7, fwd: -5, pitch: -0.2, clap: 1, heat: 1.05, eyes: -0.2, brim: 0.8, quiver: 0.6, ...both({ o: 0.66, u: 1.1, i: 0.4, f: 0.3, t: 0.4, h: 0.2, G: 0.4 }) }, 'out'],
  [0, { ...BEAT, low: 4, fwd: 5, pitch: 0.12, eyes: 0.9, lids: 0.8, heat: 0.5, brim: -0.8 }, 'in'],
  [0.14, { ...BEAT, low: 4.6, fwd: 5, pitch: 0.13, eyes: 0.8, lids: 0.6, heat: 0.3, brim: -1, shake: 0.6 }],
  [0.6, { ...BEAT, low: 2.6, fwd: 3, pitch: 0.06, eyes: 0.3, heat: 0.2, brim: -0.5 }],
  [1.15, {}],
];
const FOLDED = { Lo: 0.8, Lu: 0.16, Li: 1.5, Lt: 0.8, LG: 0, Ro: 0.84, Ru: 0.24, Ri: 1.3, Rt: 0.56, RG: 0 };
const FLAT = both({ o: 1.4, u: -0.02, i: 0.1, t: 0.1, G: 0.4 });
const LOWTIDE = [
  [-1.2, {}],
  [-0.94, { ...FOLDED, low: 3, tuck: 0.2, heat: 0.3, lids: 0.3, race: 0.2 }, 'io'],
  [-0.34, { ...FOLDED, low: -9.6, tuck: 0.4, heat: 0.9, eyes: -0.3, brim: 0.9, race: 1 }, 'io'],
  [-0.09, { ...FOLDED, low: -11, tuck: 0.4, heat: 1.1, eyes: -0.3, brim: 1.2, race: 1.3, quiver: 1 }],
  [0, { ...FLAT, low: 6, tuck: -0.2, heat: 0.5, eyes: 1, lids: 1, brim: -0.4, clap: 0.2 }, 'in'],
  [0.1, { ...FLAT, low: 7, tuck: -0.26, heat: 0.3, eyes: 0.8, lids: 1, brim: -1, clap: 1 }, 'out'],
  [0.3, { ...FLAT, low: 3.4, tuck: -0.22, heat: 0.2, eyes: 0.4, lids: 0.5, brim: -0.8, clap: 0.2 }],
  [0.46, { ...FLAT, low: 4.6, tuck: -0.18, heat: 0.2, eyes: 0.3, lids: 0.3, brim: -0.6 }],
  [1.2, {}],
];
const LAID = both({ o: 2.1, u: 0.16, i: 0.1, t: 0.1, G: 0 });
const BILGEJET = [
  [-1.15, {}],
  [-0.7, { ...LAID, Lo: 1.7, Ro: 1.7, low: 1, fwd: -4, pitch: 0.06, heat: 0.6, lids: 0.3 }, 'io'],
  [-0.12, { ...LAID, low: -2, fwd: -9, pitch: 0.2, heat: 1.1, eyes: 0.7, lids: 0.5, jaw: 0.16, brim: 1, race: 0.7, quiver: 0.8 }],
  [0, { ...LAID, Lo: 1.9, Ro: 1.9, Lu: 0, Ru: 0, low: 3, fwd: 5, pitch: 0.03, heat: 1, eyes: 1, lids: 0.7, jaw: 1, brim: 0.7 }, 'in'],
  [0.12, { ...LAID, Lo: 1.8, Ro: 1.8, Lu: -0.02, Ru: -0.02, low: 3, fwd: -5, pitch: -0.06, heat: 0.8, eyes: 1, lids: 0.8, jaw: 1, brim: 0.3, shake: 1 }, 'out'],
  [0.78, { ...LAID, Lo: 1.7, Ro: 1.7, Lu: -0.02, Ru: -0.02, low: 4, fwd: -9, pitch: -0.05, heat: 0.06, eyes: 0.8, lids: 0.7, jaw: 0.9, brim: -1, shake: 0.7 }],
  [0.92, { Lo: 1.5, Ro: 1.5, low: 2, fwd: -5, pitch: 0.03, lids: 0.3, jaw: 0, brim: -0.9 }, 'in'],
  [1.4, {}],
];
export const MOVES = { clamp: { wind: 0.8, rows: CLAMP }, scuttle: { wind: 1, rows: SCUTTLE }, blowhole: { wind: 1.2, rows: BLOWHOLE }, lowtide: { wind: 1.2, rows: LOWTIDE }, bilgejet: { wind: 1.15, rows: BILGEJET } };

/* What it does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
const AWAY = { Lo: 1.5, Lu: 0.12, Li: 0.1, Lt: 0, LG: 0.6, brim: -0.3 };
const HITHER = { Lo: 0.8, Lu: 0.96, Li: 1, Lf: 0.16, Lt: 0.6, LG: 0.1, low: -2, brim: 0.9, yaw: -0.03 };
const MEND = { Lo: 0.86, Lu: 0.16, Li: 1.1, Lt: 1.06, LG: 0, Ro: 0.62, Ru: 0.1, Ri: 0.74, Rt: 0.6, lids: 0.3 };
const SCOOP = { low: 3, pitch: 0.08, Lo: 0.6, Lu: -0.2, Li: 0.4, Lt: 0.5, Lh: -0.16 };
const SUP = { low: -1, pitch: -0.04, Lo: 1.12, Lu: 0.02, Li: 0.76, Lt: 1.94, LG: 0, lids: 0.5 };
const HABITS = [
  ['beckons', [
    [0.3, {}], [1.1, AWAY], [1.7, HITHER, 'io'], [2, HITHER], [2.7, AWAY], [2.9, AWAY], [3.5, HITHER, 'io'], [3.8, HITHER], [4.5, AWAY], [4.7, AWAY], [5.3, HITHER, 'io'], [5.9, { ...HITHER, Lu: 0.7, LG: 0.3 }], [7, {}],
  ]],
  ['mends', [
    [0.3, {}], [1.1, { ...MEND, RG: 1.4 }], [1.5, { ...MEND, RG: 1.75 }], [1.64, { ...MEND, RG: 0.9, low: 1 }, 'in'], [2.05, { ...MEND, RG: 1.75 }], [2.19, { ...MEND, RG: 0.9, low: 1 }, 'in'],
    [2.6, { ...MEND, RG: 1.8 }], [2.74, { ...MEND, RG: 0.84, low: 1.4 }, 'in'], [3.2, { ...MEND, Ro: 1, RG: 0.4 }], [3.7, { ...MEND, Ro: 1, RG: 0.3, LG: 1 }], [3.95, { ...MEND, Ro: 1, LG: 0 }, 'in'],
    [4.4, { ...MEND, Ro: 1, LG: 0.9 }], [4.65, { ...MEND, Ro: 1, LG: 0 }, 'in'], [5.8, {}],
  ]],
  ['drinks', [
    [0.3, {}], [1.2, { ...SCOOP, LG: 0.8 }], [1.8, { ...SCOOP, LG: 0.8, fwd: 3 }], [2.3, { ...SCOOP, LG: 0, fwd: 3 }, 'in'], [3.3, { ...SUP, jaw: 0.5 }], [3.7, { ...SUP, jaw: 0.9, LG: 0.4, brim: 0.3 }],
    [4.8, { ...SUP, Lh: 0.12, jaw: 0.8, LG: 0.5, brim: 1 }], [5.1, { ...SUP, jaw: 0, brim: 1 }, 'in'], [6.4, {}],
  ]],
  ['reads', [
    [0.3, {}], [1.3, { read: 1, heat: 0.4, Ro: 1 }], [3.2, { read: 1, heat: 0.86, tap: 1 }], [4.1, { read: 1, heat: 1.08, tap: 1, quiver: 0.4, clap: 0.2 }], [4.3, { read: 1, heat: 0.3, low: 3, lids: 0.6 }, 'out'], [5.4, { read: 1, heat: 0.05 }], [6.6, {}],
  ]],
];
/** When, in reading its gauge, it lets the pressure off, and for how long. */
export const SPITS = [4.1, 5.2];
/** When it has water in its claw to spill, in drinking. */
export const SPILLS = [3.6, 4.9];
export const BRACHYON_KIND = { habits: HABITS, beat: { every: 12 } };
const { every: EVERY } = BRACHYON_KIND.beat;

/** How far the lids are down: open, half over the glass, and shut. */
const LID = (k) => lerp(-0.9, 1.24, k);
const NEEDLE = (heat) => -lerp(-2.4, 2.2, clamp(heat, 0, 1.1));
/** An arm as its channels have it. */
function holds(A, v) {
  const s = A.side;
  A.arm.rotation.set(-v('u'), s * v('o'), 0);
  A.fore.rotation.set(-v('f'), -s * v('i'), 0);
  A.hand.rotation.set(-v('h'), -s * v('t'), s * v('r'));
}
const still = () => ({ x: 0, v: 0 });
const fresh = () => ({ calm: 1, turn: 0, tide: 0, pump: 0, spun: 0, jolt: 0, heat: still(), roof: still(), rock: still(), nod: still(), brim: still(), slosh: [still(), still()], whip: [0, 1, 2, 3].map(still), eye: [0, 1].map(() => ({ x: 0, y: 0, lid: 0 })), tap: 0, off: [0, 0], jaw: 0 });

/** Its pose this frame. */
export function goes(m, dt, info, move) {
  const { parts: p, walk: W } = m.model;
  const { ctx, atk, s, windS, enraged } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.brachyon ||= fresh());
  const C = carriage(m, dt, { t, look, breaths: 1.2, every: 4.2 });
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
  const quick = soon(dt, move ? 48 : 9);

  /* Its side to where it is going, by the shorter way round; and when it goes straight ahead, World 1's count of what it does says which. */
  const facing = m.obj?.rotation.y || 0;
  const fast = W.speed > 0.4 && !move;
  let aside = v('turn');
  if (fast) {
    if (!B.fast) B.side = monsterDice(m, 'side')() < 0.5 ? 1 : -1;
    const way = wrap(atan2(m.avx || 0, m.avz || 0) - facing);
    if (abs(way) < ASIDE) aside = (way - (abs(way) > 0.3 ? sign(way) : B.side) * ASIDE) * ramp(0.15, 0.7, pace);
  }
  B.fast = fast;
  // (Its nails are set so wide that they are left behind by a body that turns any faster.)
  const most = (move ? 5 : max(0.2, 0.9 - 0.6 * abs(m.yawRate || 0))) * dt;
  B.spun += clamp((aside - B.spun) * soon(dt, move ? 14 : 3.4), -most, most);
  const spin = B.spun;

  /* The body, slung between its legs. */
  const jit = monsterJitter(m, 'brachyon', 30);
  const quiver = v('quiver') * (jit() - 0.5) * 0.024 + v('shake') * 0.012 * sin(t * 71);
  const tremble = B.jolt * 0.03 * sin(t * 43);
  const low = v('low') + 1.4 * run + hk * 3.6;
  const b = p.body;
  const rate = soon(dt, move ? 50 : 14);
  b.position.x += ((V.body[0] + v('side')) * U + quiver - C.roll * 0.6 - b.position.x) * rate;
  b.position.y += ((V.body[1] - low) * U + C.rise * 0.7 + C.breath * 0.012 + quiver * 0.6 - b.position.y) * rate;
  b.position.z += ((V.body[2] + v('fwd') - hk * 4) * U - b.position.z) * rate;
  ease(b, v('pitch') + C.pitch * 0.5 - hk * 0.08, v('yaw') + C.yaw0 * 0.5, C.roll * 0.9 + v('roll') + quiver * 0.6 + tremble, rate);

  /* The pump house rocks on it; the wheel takes the moon round, and the water comes after. */
  const heat = spring(B.heat, (move || v('heat') > 0.02 ? 0.16 + v('heat') * 0.88 : 0.22 + 0.2 * run + 0.05 * sin(t * 0.7)) + 0.22 * enraged * (1 - v('heat')) + B.jolt * 0.3, 60, 9, dt);
  p.needle.rotation.z = NEEDLE(heat + (0.01 + 0.03 * max(0, heat - 0.5)) * sin(t * 33));
  const rock = spring(B.rock, clamp((m.yawRate || 0) * 0.05 + C.roll * 0.7 + B.jolt * 0.05, -0.1, 0.1), 60, 6, dt);
  const nod = spring(B.nod, -v('fwd') * 0.003 - C.rise * 0.6 - hk * 0.04, 60, 6, dt);
  ease(p.house, nod, 0, rock + quiver * 0.5, soon(dt, 30));
  const driven = (move ? 1.4 + 3.4 * v('heat') : 0.5 + 1.6 * pace) + 9 * v('race') + 1.2 * enraged;
  B.turn += dt * (driven - 5 * B.jolt);
  // Alone it comes back to the time everybody has.
  if (calm) B.turn += wrap(t * 0.5 - B.turn) * soon(dt, 1.6) * C.still;
  p.wheel.rotation.set(0.02 * sin(t * 1.7), B.turn, 0);
  B.tide += (B.turn - 0.3 - B.tide) * soon(dt, 3.4);
  const brim = spring(B.brim, v('brim') + 0.12 * sin(t * 1.1) + 0.3 * enraged, 46, 7, dt);
  const [sx, sz] = [b.rotation.x + p.house.rotation.x, b.rotation.z + p.house.rotation.z];
  p.sea.rotation.set(clamp(spring(B.slosh[0], -sx - v('fwd') * 0.006, 40, 4, dt), -0.14, 0.14), B.tide, clamp(spring(B.slosh[1], -sz + (m.yawRate || 0) * 0.05, 40, 4, dt), -0.14, 0.14));
  p.sea.position.y = clamp(brim, -1.3, 1.2) * 1.5 * U;

  /* The pumps work against one another, faster as it is driven, and the lid claps to them; when it is half gone it no longer shuts. */
  B.pump += dt * (1.5 + 2.6 * pace + 5 * heat + 6 * v('race'));
  if (calm) B.pump += wrap(t * 2.4 - B.pump) * soon(dt, 1.6) * C.still;
  p.pistons.forEach((g, i) => { g.position.y = (V.piston[1] - V.body[1] + V.stroke * (0.5 + 0.5 * sin(B.pump + i * PI))) * U; });
  const puff = max(0, sin(B.pump * 2)) ** 3;
  const open = spring(B.roof, 0.5 * v('clap') + (0.03 + 0.1 * max(0, heat - 0.3)) * puff + (enraged ? 0.36 + 0.05 * sin(t * 9) : 0) + B.jolt * 0.16, 200, 15, dt);
  p.roof.rotation.x = -clamp(open, 0, 0.8);

  /* Its lamps. */
  const blink = (i) => { const f = (t * 0.21 + i * 0.43 + ownPhase(m)) % 1; return f < 0.05 ? sin((f / 0.05) * PI) : 0; };
  const read = v('read');
  p.eyes.forEach((e, i) => {
    const E = B.eye[i];
    const g = glance(m, t + i * 23.7, 2.1 + i * 0.9);
    const lids = v('lids');
    const down = v('eyes') * 0.7 + hk * 0.6;
    // At whoever it is after, however it stands to them; alone, one here and the other there; or both at its own gauge.
    const at = calm ? g.yaw * 0.85 : clamp(clamp(look, -1, 1) * 0.8 - spin, -2.2, 2.2);
    E.x += (lerp((calm ? g.high * 0.12 : 0.05) - down, -0.16, read) - E.x) * soon(dt, down > 0.4 ? 26 : 7);
    E.y += (lerp(at, -e.side * 2.62, read) - E.y) * soon(dt, calm ? 5 : 12);
    e.rotation.set(E.x + C.rise * 0.6 + quiver, E.y, -e.side * (0.05 + 0.05 * sin(t * 0.8 + i * 2)));
    const shut = max(blink(i) * (move ? 0 : 1), hk * 1.1, lids * 0.8 + (calm ? 0.1 + 0.08 * g.high : 0.24 + 0.1 * enraged) * (1 - lids));
    E.lid += (shut - E.lid) * soon(dt, shut > E.lid ? 34 : 14);
    p.lids[i].rotation.x = LID(clamp(E.lid, 0, 1));
  });
  p.feelers.forEach((f, i) => {
    const lash = sin(t * (1.1 + 1.6 * pace) + i * 2.1 + ownPhase(m)) * 0.13 + sin(t * 2.9 + i) * 0.03;
    const x = spring(B.whip[i], lash + v('fwd') * 0.02 - C.rise * 1.6 - v('low') * 0.012 - hk * 0.3, 60, 6, dt);
    const y = spring(B.whip[i + 2], f.side * (0.06 + 0.12 * sin(t * 0.9 + i * 1.7)) - B.spun * 0.36 - (m.yawRate || 0) * 0.06, 50, 6, dt);
    f.rotation.set(clamp(x, -0.8, 0.5), y, 0);
  });
  // The small legs under its mouth never stop, and the doors over it work a little as it breathes.
  B.chew = (B.chew || 0) + dt * (2.4 + (calm ? 0 : 3) + 4 * pace + (m.habit === 'drinks' ? 7 : 0));
  p.palps.forEach((g, i) => { const c = sin(B.chew + i * PI); g.rotation.set(-0.12 + 0.2 * c - v('jaw') * 0.3 - ramp(3, 7, low) * 0.7, g.side * (0.1 * c + v('jaw') * 0.6), 0); });
  B.jaw += (v('jaw') * 1.7 + hk * 0.3 + 0.05 + 0.05 * C.breath + 0.1 * C.tired - B.jaw) * soon(dt, move ? 40 : 12);
  p.lips.forEach((l) => { l.rotation.y = l.side * (B.jaw + v('shake') * 0.06 * sin(t * 57 + l.side)); });

  /* The claws. */
  p.arms.forEach((A, i) => {
    const s2 = A.side;
    const c = (k) => v(A.n + k);
    const idly = move ? 0 : 1;
    const up = c('u') + idly * (0.03 * sin(t * 1.1 + i * 1.9) + 0.06 * pace * sin(a + i * PI) + 0.08 * (1 - B.calm)) + hk * 0.36 + 0.06 * run;
    const out = c('o') + idly * (0.04 * sin(t * 0.8 + i) - 0.1 * pace) - hk * 0.24;
    ease(A.arm, -up, s2 * out, 0, quick);
    ease(A.fore, -c('f'), -s2 * (c('i') + 0.1 * pace * idly), 0, quick);
    ease(A.hand, -c('h') + 0.04 * idly * sin(t * 1.3 + i * 2), -s2 * c('t'), s2 * c('r'), quick);
  });
  const tick = (i) => (move || m.habit ? 0 : max(0, sin(t * 1.5 + i * 2.4 + ownPhase(m))) ** 14);
  const grip = soon(dt, move ? 60 : m.habit ? 26 : 16);
  p.leaves.forEach((g) => { g.rotation.y += (g.side * (v('LG') + 0.24 * tick(0)) * 0.72 - g.rotation.y) * grip; });
  p.hammer.rotation.x += (-(v('RG') + 0.4 * tick(1)) * 0.8 - p.hammer.rotation.x) * grip;
  const ground = W.drop / (m.obj?.scale.y || 1);
  p.arms.forEach((A, i) => holdUp(m.model.root, A.arm, p.fists[i], ground - 0.2 * U, 28 * U));

  /* Its legs. */
  const tuck = v('tuck');
  B.tap = lerp(B.tap, v('tap') > 0.5 ? 1 : 0, soon(dt, 8));
  W.legs.forEach((L, i) => {
    const stood = stoodAt(m, L, facing + spin);
    const [x, z] = [-tuck * L.rest.x, -tuck * (L.rest.z + 3 * U)];
    L.held = 0;
    if (i === 1 && B.tap > 0.01) {
      // One foot drums while it waits for the needle, from where it stood.
      const u = (t * 1.9) % 1;
      L.held = 1;
      return plant(m.model, i, B.off[0], B.tap * 3.4 * U * (u < 0.8 ? sin((u / 0.8) * PI) : 0), B.off[1]);
    }
    if (i === 1 && stood) B.off = [stood[0] - L.rest.x, stood[1] - L.rest.z];
    return plant(m.model, i, x, 0, z, stood);
  });

  /* What shines. */
  const lit = 0.92 + 0.06 * sin(t * 1.6 + ownPhase(m)) + 0.26 * v('heat');
  p.lamps.forEach((l) => l.color.setRGB(lit, lit * (enraged ? 0.66 : 1), lit * (enraged ? 0.5 : 1)));
  p.tide.color.setScalar(0.84 + 0.1 * sin(t * 2.3) + 0.2 * v('heat') + 0.14 * enraged);
  p.moon.color.setScalar(0.96 + 0.16 * v('race'));
  return { spin };
}
/** How far its side is to where it is going. */
const ASIDE = 1.1;

/* ------------------------------------------------------------ its end ------------------------------------------------------------ */

/** When: its hind legs, its fore ones, its claws, the moon down, either lamp, the last of the bilge; and the whole of it. */
export const DONE = { hind: 0.42, lies: 1.05, claws: 1.3, moon: 2.3, lamps: [2.3, 3.1], last: 3.3, gone: 4.3 };
/** When each pair of legs gives, from the front. */
const GIVES = [0.86, 0.72, 0.5, 0.36];

export function goesDown(m, dt, u, { sfx, bodyPoint, safe }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.brachyon ||= fresh());
  const side = m.deadSide || 1;
  const k = soon(dt, 14);
  const cry = ramp(0, 0.2, u) * (1 - ramp(0.36, 0.7, u));
  const hind = ramp(0.26, DONE.hind + 0.16, u);
  const flat = ramp(0.6, DONE.lies, u);
  const jar = u > DONE.lies ? exp(-(u - DONE.lies) * 6) * sin((u - DONE.lies) * 25) : 0;
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);

  /* Down behind, and then before; and it lies on the pan of its shell. */
  const b = p.body;
  b.position.x += (0 - b.position.x) * k;
  b.position.z += ((V.body[2] - 2 * hind) * U - b.position.z) * k;
  ease(b, -0.1 * cry - 0.24 * hind * (1 - flat) - 0.07 * flat + 0.03 * jar, 0, side * (0.13 * flat + 0.03 * jar) + 0.02 * sin(u * 41) * (1 - flat), k);
  const stands = (V.body[1] + 4 * cry - 4 * hind) * U;
  b.position.y = 0;
  const lies = under(root, p.keel);
  b.position.y = max(lies, lerp(stands, lies, flat ** 1.4)) + max(0, jar) * 0.04;

  /* The wheel runs back, and stops with the moon before it; and the arm goes down. */
  const back = ramp(0.1, 0.5, u) * (1 - ramp(1.2, DONE.moon, u));
  B.turn -= dt * 9 * back;
  const home = ramp(1.5, DONE.moon, u);
  B.turn += wrap(side * 0.5 - B.turn) * soon(dt, 6 * home);
  const sunk = ramp(1.7, DONE.moon + 0.2, u);
  p.wheel.rotation.set(0.56 * sunk + 0.1 * sunk * exp(-max(0, u - DONE.moon) * 2.4) * sin((u - DONE.moon) * 9), B.turn, 0);
  ease(p.house, 0.05 * jar, 0, side * (0.09 * ramp(0.9, 1.8, u) + 0.05 * jar), k);
  p.roof.rotation.x += (-(0.66 * cry + 0.24 * flat + 0.2 * abs(jar)) - p.roof.rotation.x) * k;
  B.tide += (B.turn - B.tide) * soon(dt, 3);
  p.sea.rotation.set(-b.rotation.x, B.tide, -b.rotation.z);
  p.sea.position.y = -lerp(0, 4.4, ramp(0.5, 2.4, u)) * U;
  const runs = 1 - ramp(0.5, 1.7, u);
  B.pump += dt * 16 * runs;
  p.pistons.forEach((g, i) => { g.position.y += ((V.piston[1] - V.body[1] + V.stroke * (0.5 + 0.5 * sin(B.pump + i * PI)) * runs) * U - g.position.y) * k; });
  const heat = u < 0.3 ? 1.1 : max(0, 1.1 - (u - 0.3) * 0.8);
  p.needle.rotation.z += (NEEDLE(heat + 0.02 * heat * sin(u * 60)) - p.needle.rotation.z) * k;

  /* One lamp sinks and goes out, and then the other. */
  p.eyes.forEach((e, i) => {
    const at = DONE.lamps[side > 0 ? i : 1 - i];
    const out = ramp(at - 0.7, at, u);
    ease(e, 0.5 * out - 0.34 * cry, e.side * (0.3 * cry + 0.5 * out) + 0.3 * (1 - out) * sin(u * 5 + i * 2) * flat, -e.side * 0.3 * out, k);
    p.lids[i].rotation.x += (LID(0.2 * (1 - cry) + 0.9 * out) - p.lids[i].rotation.x) * k;
    p.lamps[i].color.setScalar(max(0.06, (1 - ramp(at - 0.2, at + 0.05, u)) * (out > 0.05 && sin(u * 37 + i) < -0.5 ? 0.4 : 1.05)));
  });
  p.feelers.forEach((f, i) => ease(f, 0.5 * flat - 0.6 * cry, f.side * (0.2 + 0.2 * flat) + 0.1 * sin(u * 13 + i) * (1 - flat), 0, k));
  p.palps.forEach((g, i) => { ease(g, -0.9 * flat, g.side * 0.2, 0, k); holdUp(root, g, p.chins[i], 0, 9 * U); });
  const jaw = 0.9 * cry + 1.5 * ramp(DONE.last - 0.16, DONE.last, u) + 0.12 * flat;
  B.jaw = lerp(B.jaw || 0, jaw, k);
  p.lips.forEach((l) => { l.rotation.y = l.side * B.jaw; });
  const dim = max(0.12, 1 - ramp(0.8, 2.6, u) * 0.9) * (sin(u * 31) > -0.6 ? 1 : 0.7);
  p.tide.color.setScalar(dim);
  p.moon.color.setScalar(lerp(1, 0.42, ramp(1.6, 3.4, u)));

  /* The legs, pair after pair, go out from under it; the claws are thrown up, and laid down. */
  W.legs.forEach((L, i) => {
    const w = ramp(GIVES[i >> 1] - 0.16, GIVES[i >> 1] + 0.2, u);
    const slid = 0.27 * w + 0.02 * ((i * 5) % 4) * w;
    const kick = i === (side > 0 ? 6 : 7) ? ramp(2.6, 2.74, u) * (1 - ramp(2.8, 3.1, u)) * 3 * U : 0;
    plant(m.model, i, L.rest.x * slid, kick, L.rest.z * slid * 1.3);
  });
  const fall = ramp(0.8, DONE.claws, u) ** 1.6;
  const thrown = { o: 1.1, u: 0.9, i: 0.5, f: 0.2, t: 0.3, h: 0.1, r: 0 };
  const laid = [{ o: 0.86, u: -0.1, i: 0.7, f: -0.06, t: 0.5, h: 0, r: -0.2 }, { o: 1.1, u: -0.12, i: 0.6, f: -0.06, t: 0.2, h: 0, r: -1.2 }];
  p.arms.forEach((A, i) => {
    const s2 = A.side;
    const v = (q) => lerp(lerp(REST[A.n + q], thrown[q], ramp(0, 0.24, u)), laid[i][q], fall);
    const shiver = 0.06 * sin(u * 23 + i * 2) * (1 - fall);
    ease(A.arm, -v('u') + shiver, s2 * v('o'), 0, k);
    ease(A.fore, -v('f'), -s2 * v('i'), 0, k);
    ease(A.hand, -v('h'), -s2 * v('t'), s2 * v('r'), k);
  });
  p.leaves.forEach((g) => { g.rotation.y += (g.side * (0.7 * cry + 0.8 * fall) - g.rotation.y) * k; });
  p.hammer.rotation.x += (-(0.8 * cry + 0.03) - p.hammer.rotation.x) * k;
  p.arms.forEach((A, i) => holdUp(root, A.arm, p.fists[i], 0, 40 * U));

  const beat = (key, at, f) => {
    if (B[key] || u < at) return;
    B[key] = true;
    safe(f);
  };
  const g = m.game;
  beat('cried', 0.08, () => sfx(g, 260, 1.1, 'sawtooth', 0.12, -200));
  beat('sat', DONE.hind + 0.1, () => {
    const q = bodyPoint(m, -2, 0);
    g.fx.dust(q.x, m.y, q.z, 10, 2.4, 0x9ccfdc);
    sfx(g, 58, 0.4, 'square', 0.16, -20);
    g.shake(0.3);
  });
  beat('down', DONE.lies, () => {
    for (let i = 0; i < 10; i++) g.fx.dust(m.x + sin(i * 0.628) * 3.4, m.y, m.z + cos(i * 0.628) * 3.4, 4, 2.4, 0x9ccfdc);
    sfx(g, 38, 1, 'square', 0.24, -14);
    g.shake(0.7);
  });
  beat('clang', DONE.claws, () => {
    sfx(g, 190, 0.8, 'triangle', 0.14, -40);
    g.shake(0.25);
  });
  beat('stops', DONE.moon, () => sfx(g, 520, 0.9, 'triangle', 0.07, -330));
  beat('last', DONE.last, () => {
    const q = bodyPoint(m, 2.4, 0.9);
    const [dx, dz] = [sin(m.yaw), cos(m.yaw)];
    for (let i = 0; i < 12; i++) g.vfx.puff(q.x, q.y, q.z, dx * (1 + i * 0.2), -0.6, dz * (1 + i * 0.2), i % 3 ? 0x74e2ee : 0xe4ffff, 0.4, 0.8, { grow: 1.6, alpha: 0.6, drag: 1.6 });
    sfx(g, 120, 0.7, 'sine', 0.12, -60);
  });
}
