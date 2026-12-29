import * as THREE from 'three';
import { carriage, clamp, ease, glance, lerp, ramp, soon, spring, under } from '../beastMoves.js';
import { crabLegs, ends, fold, plant, stoodAt } from '../crabLegs.js';
import { clock } from '../elfRig.js';
import { placeOf } from '../fighterMoves.js';
import { giveFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { many } from '../manyLegs.js';
import { monsterJitter, ownPhase } from '../monsterDice.js';
import { along } from './fighterBody.js';
import { CHILD_HIGH, WICKS, WIDOW, WIDOW_U as U, armAt, veshkaraForm } from './veshkaraForm.js';

/**
 * Veshkara, the Chandelier Widow: how her pieces (src/entities/grand/veshkaraForm.js) hang together, and how she goes about. She walks on the points
 * of her knitting, four and four, with her crown held level, as a lady does who has been taught to do it with a book; and what hangs from it swings.
 *
 *   kiss          up on her back four with the front ones spread and her fangs out; down on them; and then she dabs her lips, and blows one
 *   castweb       up on her points, a thread drawn out between her two front needles; her back round under her, until the red glass looks at one
 *   chandelier    her legs drawn in and her face turned up, her own candles down to blue beads; both hands on a thread, and she pulls it
 *   eightneedles  up off the floor on a thread, turning, with her legs folded up over her; and down on the points of all eight
 *   candlebrood   her nose to the floor and her back to the ceiling, drumming for them
 *
 * Left alone she has a book let down to her, puts her glasses on, and reads, and is shocked, and looks round, and reads on; puts one of her candles out
 * with the point of a needle and lights it at the next; knits a stocking, holds it up, and eats it; and her brood comes up over her back with their
 * lights lit and goes round and round, and she claps for them. When she is angry the ends on her back are alight as well. At the end she goes over on her
 * side with her legs drawn up, her crown rolls off, its candles go out one after another, and the glass under her runs out; and they come and stand round.
 */
const { sin, cos, abs, max, min, floor, exp, hypot, PI, round, sqrt } = Math;
const TAU = PI * 2;
const V = WIDOW;
const NEVER = { test: () => false };
const AT_IT = /wind|kiss|castweb|chandelier|eightneedles|candlebrood|recover/;
const SIDES = [1, -1];
const ALL = [0, 1, 2, 3, 4, 5, 6, 7];
const wrap = (a) => a - round(a / TAU) * TAU;
/** How many of her brood are about her. */
export const BROOD = 5;

let lies = null;
export function buildVeshkara() {
  const light = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const form = veshkaraForm();
  // A light for her eyes, for the glass under her, for the heart of her crown; for the candles on that; for those on her back; and for what her brood carries.
  const lamps = { eyes: light(), glass: light(), heart: light(), crown: light(), stubs: light(), brood: light() };
  const { mat, joint } = hangForm(form, U, undefined, lamps.eyes);
  const inGlass = hangForm(form, U, mat, lamps.glass).joint;
  const inCrown = hangForm(form, U, mat, lamps.heart).joint;
  const root = new THREE.Group();
  const from = (at, base, side = 1) => [at[0] * side - base[0], at[1] - base[1], at[2] - base[2]];
  const body = joint(root, V.body, 'body');
  const ruff = joint(body, from(V.ruff, V.body), 'ruff');
  const back = inGlass(body, from(V.back, V.body), 'back');
  const crown = inCrown(body, from(V.crown, V.body), 'crown');
  const glasses = joint(body, from(V.glasses, V.body), 'glasses');
  const eyes = SIDES.map((side) => {
    const at = from(V.eye, V.body, side);
    return { ball: joint(body, at, 'eye'), lid: joint(body, at, 'lid'), side };
  });
  const jaws = SIDES.map((side) => {
    const n = side > 0 ? 'L' : 'R';
    const jaw = joint(body, from(V.jaw, V.body, side), `jaw${n}`);
    return { jaw, fang: joint(jaw, [V.fang[0] * side, V.fang[1], V.fang[2]], `fang${n}`), side };
  });
  const arms = SIDES.map((side) => {
    const n = side > 0 ? 'L' : 'R';
    const palp = joint(body, from(V.palp, V.body, side), `palp${n}`);
    return { palp, glove: joint(palp, [0, 0, V.palpLong], `glove${n}`), side, n };
  });
  const hung = V.hung.map(([i, id, , long]) => Object.assign(joint(crown, [sin(armAt(i)) * V.flame.r, V.pan, cos(armAt(i)) * V.flame.r], id), { long, a: armAt(i) }));
  for (const g of [body, back, crown, glasses, ruff, ...eyes.map((e) => e.ball), ...jaws.flatMap((j) => [j.jaw, j.fang])]) g.rotation.order = 'YXZ';
  const legs = crabLegs((parent, where, id) => joint(parent, where, id?.replace(/[LR]\d$/, '')), body, { ...V, chest: V.body });
  const some = (on, id, lamp, n) => many(on, form, id, mat, lamp, n);
  const flames = some(crown, 'flame', lamps.crown, 8);
  const wicks = some(back, 'flame', lamps.stubs, WICKS.length);
  const brood = { body: some(root, 'child', lamps.brood, BROOD), steps: [some(root, 'stepsA', lamps.brood, BROOD), some(root, 'stepsB', lamps.brood, BROOD)] };
  const things = Object.fromEntries(['read', 'knit', 'strand'].map((id) => [id, Object.assign(joint(root, [0, 18, 30], id), { visible: false })]));
  things.leaf = joint(things.read, [0, 0, 0.7], 'leaf');
  things.read.rotation.order = 'YXZ';
  const model = {
    root, body, mat, tris: form.tris,
    parts: {
      body, ruff, back, crown, glasses, eyes, jaws, arms, hung, flames, wicks, brood, things, lamps, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), toes: legs.map((l) => l.toe),
      strikers: legs.slice(0, 4).map((l) => ({ node: l.toe, kind: 'claw' })),
    },
  };
  // What could touch the floor: the ends of the front of her, and of her back; and for when she lies on it, her crown.
  lies ||= Object.fromEntries([['body', 26], ['back', 34], ['crown', 40], ['fangL', 8], ['fangR', 8]].map(([id, n]) => [id, ends([form.geos[id].solid], n)]));
  const touch = (node, id) => lies[id].map((q) => [node, ...q, 0]);
  Object.assign(model.parts, { keel: [...touch(body, 'body'), ...touch(back, 'back'), ...jaws.flatMap((j) => touch(j.fang, j.side > 0 ? 'fangL' : 'fangR'))], rim: lies.crown, bust: glasses, bustRoom: 2.1 });
  giveFeet(model, {
    legs: legs.map((l) => ({ hip: l.hip, knee: l.knee, foot: l.foot, bend: 1, wide: 1.5, sole: V.sole * U, toe: 0.02, heel: 0.02 })),
    lift: 0.56, soft: 0.02, stride: 0.9, stay: [0.66, 0.56], heels: false, roll: 0, busy: AT_IT, air: NEVER, aside: true, round: 0.5, tread,
  });
  // Her front needles go up over her head; the bend of a leg is reckoned from halfway down, so that it is never in doubt which way is up.
  for (const L of model.walk.legs) L.tilt = 0.8;
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, V.sole * U, legs[i].rest[1] * U);
    plant(model, i);
  });
  arms.forEach((A) => holds(A, REST[`${A.n}x`], REST[`${A.n}y`], REST[`${A.n}z`]));
  eyes.forEach((e) => { e.lid.rotation.x = OPEN; });
  jaws.forEach((j) => { j.fang.rotation.x = FOLDED; });
  ruff.rotation.x = LEANS;
  model.root.updateMatrixWorld(true);
  shine(model, still8, still8, 0);
  hangAll(model, 1);
  goAway(model);
  return model;
}

/** Her points click on the boards. */
function tread(m, L, W) {
  try {
    if (W.speed > 0.6 && W.run > 0.4) m.game?.fx?.dust?.(L.x, L.y, L.z, 1, 0.5, 0x8a7c84);
  } catch { /* node tests stub fx */ }
}

/* ------------------------------------------------------------ what she does with herself ------------------------------------------------------------ */

/*
 * Of the body, in units: low, side, fwd; pitch (nose down), yaw, roll; quiver; spin (all of her, about where she stands). bx, by: her back, up over her (above 0)
 * or round under her; cx, cz: her crown, nodding and leaning. gape: her jaws apart, fang: her fangs swung out. eu, ey: her eyes up, and to her left; lid: 1 is shut, below
 * 0 wide; spec: her glasses down on her nose. burn: her candles, from -1 (blue beads) to 1 (tall). Her hands: where the ends of the fingers are, from the middle
 * of the front of her: Lx Ly Lz, Rx Ry Rz. Of the feet, 0 to 7, left before right and front before back: x out to its own side, z ahead and y up from where it
 * stands; free: she lets them go where they are, to step back from there. point: how far a needle that is off the ground goes on in line with the leg.
 */
const BOTH = (x, y, z) => ({ Lx: x, Ly: y, Lz: z, Rx: -x, Ry: y, Rz: z });
const feet = (which, { x = 0, y = 0, z = 0 }) => Object.fromEntries(which.flatMap((i) => [[`x${i}`, x], [`y${i}`, y], [`z${i}`, z]]));
/** All eight, an eighth of a turn apart, `d` out from under her: she is turned half of that herself. */
const star = (d, y) => Object.assign({}, ...ALL.map((i) => {
  const a = ((i >> 1) + 0.5) * (PI / 4);
  const l = V.legs[i >> 1];
  return feet([i], { x: sin(a) * d - l.hip[0] - sin(l.out) * l.stand, y, z: cos(a) * d - l.hip[2] - cos(l.out) * l.stand });
}));
const REST = {
  low: 0, side: 0, fwd: 0, pitch: 0, yaw: 0, roll: 0, quiver: 0, spin: 0, bx: 0, by: 0, cx: 0, cz: 0, gape: 0, fang: 0, eu: 0, ey: 0, lid: 0, spec: 0, burn: 0, free: 0, point: 0, drum: 0, sweep: 0,
  Lx: 1.5, Ly: -7.4, Lz: 19.6, Rx: -1.1, Ry: -8.6, Rz: 18.8, ...feet(ALL, {}),
};

const REARED = { low: -7, fwd: -8, pitch: -0.46, bx: 0.24, cx: 0.12, gape: 1, fang: 1, lid: -0.3, point: 0.5, ...BOTH(13, 5, 14) };
const DOWN = { low: -1, fwd: 21, pitch: 0.3, bx: 0.1, cx: -0.14, gape: 0.2, fang: 0.8, lid: 0.5, ...BOTH(8, -5, 17), ...feet([0, 1], { x: -2, z: 14 }), ...feet([2, 3], { z: 13 }), ...feet([4, 5], { z: 8 }), ...feet([6, 7], { z: 9 }) };
const KISS = [
  [-0.8, {}],
  [-0.42, { ...REARED, low: -4, pitch: -0.3, fang: 0.6, ...feet([0, 1], { x: -4, y: 30, z: -10 }), ...feet([2, 3], { x: 0, y: 16, z: 0 }) }, 'out'],
  [-0.12, { ...REARED, quiver: 0.5, ...feet([0, 1], { x: 2, y: 43, z: -12 }), ...feet([2, 3], { x: 5, y: 30, z: 2 }) }],
  [0, DOWN, 'in'], [0.1, { ...DOWN, low: 0.6, fwd: 23, pitch: 0.36, cx: -0.2 }, 'out'], [0.3, { ...DOWN, lid: 0.1 }],
  // Dear me. She dabs at the corners of it; and blows one after whoever is left.
  [0.52, { ...DOWN, low: 1, fwd: 10, pitch: 0.06, fang: 0, gape: 0, free: 1, ...feet(ALL, {}), Lx: 3, Ly: -6, Lz: 16.4, Rx: -0.6, Ry: -6, Rz: 16.6 }, 'io'],
  [0.72, { fwd: 5, pitch: -0.04, lid: 0.5, free: 1, Lx: 5, Ly: -9, Lz: 17, Rx: -0.4, Ry: -5.6, Rz: 16 }],
  [0.9, { fwd: 6, pitch: 0.02, cz: 0.1, free: 1, Lx: 5, Ly: -9, Lz: 17, Rx: -4, Ry: -1, Rz: 27 }, 'out'], [1.02, { fwd: 5, cz: 0.1, free: 1, Lx: 5, Ly: -9, Lz: 17, Rx: -5, Ry: -1.6, Rz: 27 }], [1.36, {}],
];
/** The two front needles held up before her, `w` apart from the middle and `y` high. */
const SPREAD = (w, y, z = 0) => feet([0, 1], { x: w - 29.4, y, z: z - 3 });
const CASTWEB = [
  [-1.05, {}],
  [-0.66, { low: -14, pitch: -0.08, bx: -0.7, eu: -0.2, ...BOTH(4, 0, 20), ...SPREAD(5, 24) }, 'io'],
  [-0.36, { low: -21, fwd: -3, pitch: -0.12, bx: -1.44, cx: 0.06, eu: 0.1, ...BOTH(6, 4, 20), ...SPREAD(17, 34) }],
  [-0.12, { low: -23, fwd: -6, pitch: -0.18, bx: -1.72, cx: 0.1, quiver: 0.4, lid: 0.4, burn: 0.4, ...BOTH(7, 5, 19), ...SPREAD(21, 38, 2) }],
  [0, { low: -21, fwd: 5, pitch: 0.16, bx: -2.36, cx: -0.12, lid: -0.3, burn: 1, gape: 0.4, ...BOTH(10, 0, 20), ...SPREAD(28, 22, 10) }, 'in'],
  [0.12, { low: -20, fwd: 6, pitch: 0.18, bx: -2.44, cx: -0.16, burn: 1, gape: 0.4, ...BOTH(11, -1, 20), ...SPREAD(30, 14, 12) }, 'out'],
  [0.56, { low: -20, fwd: 3, pitch: 0.08, bx: -2.2, burn: 0.3, ...BOTH(6, -4, 20), ...SPREAD(25, 4, 6) }],
  [0.9, { low: -14, bx: -0.9, free: 1 }, 'io'],
  [1.3, {}],
];
/** When she has the thread in both hands, and when she pulls it. */
export const [HELD, PULLED] = [-0.9, -0.36];
const LOOKING = { low: 3, fwd: -3, pitch: -0.32, bx: 0.12, cx: -0.02, eu: 0.7, lid: -0.3, burn: -1, Lx: 0.6, Ly: 13, Lz: 17, Rx: -0.6, Ry: 10, Rz: 17, ...feet(ALL, { x: -7 }), ...feet([0, 1], { x: -5, z: -9 }), ...feet([6, 7], { x: -6, z: 7 }) };
const CHANDELIER = [
  [-1.35, {}],
  [HELD, { ...LOOKING, Ly: 11, Ry: 8 }, 'io'], [-0.56, { ...LOOKING, low: 1, pitch: -0.36, Ly: 14.4, Ry: 11.6 }],
  [PULLED + 0.08, { ...LOOKING, low: 7, pitch: -0.26, Ly: -2, Ry: -4.6, quiver: 0.3 }, 'in'],
  [-0.1, { ...LOOKING, low: 7, pitch: -0.16, Lx: 5, Ly: 0, Lz: 19, Rx: -5, Ry: -1, Rz: 19, eu: 0.3 }],
  [0, { ...LOOKING, low: 7.4, fwd: -5, pitch: 0.06, cx: 0.12, lid: 0.8, eu: -0.1, burn: 0.3, ...BOTH(5.6, 1, 16) }, 'in'],
  [0.12, { ...LOOKING, low: 8, fwd: -7, pitch: 0.1, cx: 0.18, lid: 0.9, eu: 0, burn: 1, ...BOTH(5.6, 1, 16) }, 'out'],
  [0.4, { ...LOOKING, low: 5, pitch: 0, lid: 0, eu: 0, burn: 0.8, ...BOTH(3, -4, 20) }],
  // And dusts her hands of it.
  [0.52, { burn: 0.4, free: 1, Lx: 0.4, Ly: -2, Lz: 20, Rx: -0.4, Ry: -5, Rz: 20 }, 'io'], [0.64, { burn: 0.3, free: 1, Lx: 0.4, Ly: -5, Lz: 20, Rx: -0.4, Ry: -2, Rz: 20 }, 'io'], [0.76, { burn: 0.2, free: 1, Lx: 0.4, Ly: -2, Lz: 20, Rx: -0.4, Ry: -5, Rz: 20 }, 'io'],
  [1.24, {}],
];
const ALOFT = { low: -28, pitch: 0, bx: -0.2, ...BOTH(4, 8, 13) };
const STRUCK = { spin: TAU + PI / 8, low: 5.4, pitch: 0.04, bx: 0.12, ...BOTH(14, 2, 12) };
const EIGHTNEEDLES = [
  [-0.95, {}],
  [-0.72, { low: 5, bx: 0.1, ...BOTH(1, 12, 13), eu: 0.6, ...feet(ALL, { x: -3 }) }, 'out'],
  [-0.46, { ...ALOFT, low: -21, spin: 1.2, point: 0.7, ...star(11, 3) }, 'io'],
  [-0.12, { ...ALOFT, spin: TAU * 0.86, point: 1, quiver: 0.2, lid: 0.4, ...star(24, 42) }],
  [0, { ...STRUCK, ...star(47, -4.6) }, 'in'], [0.08, { ...STRUCK, low: 7.4, pitch: 0.07, cx: 0.16, ...star(47, -4.6) }, 'out'], [0.4, { ...STRUCK, low: 4, ...star(46, -3) }],
  [0.62, { spin: TAU + PI / 8, low: -2, ...star(44, 0), free: 1 }], [1.16, { spin: TAU }],
];
const NOSE = { low: 5, fwd: 6, pitch: 0.52, bx: 0.16, cx: -0.1, lid: 0.3, ...feet([4, 5], { x: -4, z: 4 }), ...feet([6, 7], { x: -5, z: 9 }) };
const CANDLEBROOD = [
  [-1.2, {}],
  [-0.76, { ...NOSE, pitch: 0.4, drum: 1, ...BOTH(9, 6, 16), ...SPREAD(18, 6, 6) }, 'io'], [-0.14, { ...NOSE, low: 6, pitch: 0.56, drum: 1, by: 0.05, ...BOTH(11, 10, 13), ...SPREAD(17, 8, 6) }],
  [0, { low: 0, fwd: 8, pitch: 0.04, bx: -0.16, cx: 0.12, lid: -0.3, burn: 1, ...BOTH(12, -8, 18), ...SPREAD(26, 0, 14) }, 'in'], [0.12, { low: 2, fwd: 9, pitch: 0.08, bx: -0.2, cx: 0.16, burn: 1, ...BOTH(13, -9, 18), ...SPREAD(26, 0, 14) }, 'out'],
  // Her two hands to her face, for how well they did it.
  [0.5, { low: -1, pitch: -0.08, cz: 0.08, eu: 0.1, burn: 0.5, free: 1, ...BOTH(5, -1, 15.4) }, 'io'], [0.84, { pitch: -0.08, cz: -0.08, eu: 0.1, burn: 0.2, free: 1, ...BOTH(5, -1, 15.4) }, 'io'],
  [1.24, {}],
];
export const MOVES = { kiss: { wind: 0.8, rows: KISS }, castweb: { wind: 1.05, rows: CASTWEB }, chandelier: { wind: 1.35, rows: CHANDELIER }, eightneedles: { wind: 0.95, rows: EIGHTNEEDLES }, candlebrood: { wind: 1.2, rows: CANDLEBROOD } };

/* What she does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
const READING = { spec: 1, pitch: 0.06, fwd: 1, eu: -0.36, Lx: 7.4, Ly: -7, Lz: 25, Rx: -7.4, Ry: -7, Rz: 25, sweep: 1 };
/** When the book is with her, when a leaf is turned over, and when it goes up again. */
export const BOOK = { down: [0.5, 1.7], turns: [4, 7], up: [10.6, 11.7] };
const TURNS = BOOK.turns.flatMap((t) => [[t, READING], [t + 0.3, { ...READING, Rx: -6, Ry: -4, Rz: 24.6 }, 'io'], [t + 0.55, { ...READING, Rx: 0, Ry: 0.4, Rz: 23 }, 'lin'], [t + 0.8, { ...READING, Rx: 4, Ry: -4, Rz: 24.6 }, 'lin'], [t + 1.2, READING, 'io']]);
const SHOCKED = { ...READING, sweep: 0, lid: -0.4, burn: 1, low: -3, pitch: -0.06, cx: 0.06, Lx: 1, Ly: -4.4, Lz: 17 };
/** When she puts it out, when she has a light from the next, and when it is lit again. */
export const TRIM = { out: 2, takes: 4.2, lit: 5.8 };
const TIPPED = { eu: 0.8, cz: -0.05, Lx: 1.4, Ly: -5, Lz: 17.6, point: 0 };
/** From when to when she knits, and when it is gone. */
export const WOOL = { from: 1.6, to: 7.6, eats: [8.9, 10.1] };
const NEEDLES = { spec: 1, eu: -0.24, pitch: 0.05, low: 1, ...BOTH(5, -5.4, 21) };
/** From when to when they go round on her. */
export const ROUND = { from: 0.8, to: 11 };
const CLAPPING = { low: 1.6, pitch: -0.12, eu: 0.5, burn: 0.3, bx: 0.05 };
const HABITS = [
  ['reads', [[0.3, {}], [1.2, { spec: 1, eu: 0.5, pitch: -0.06, ...BOTH(8, -2, 23) }, 'io'], [1.9, READING, 'io'], ...TURNS, [8.5, READING], [8.7, SHOCKED, 'out'], [9.2, SHOCKED], [9.4, { ...SHOCKED, ey: 0.9 }], [9.7, { ...SHOCKED, ey: 0.9 }], [9.9, { ...SHOCKED, ey: -0.9 }], [10.2, { ...SHOCKED, ey: -0.9 }], [10.6, READING, 'io'], [11.1, { spec: 1, eu: 0.5, ...BOTH(6, -4, 23) }], [12, {}]]],
  ['trims', [[0.3, {}], [1.6, TIPPED, 'io'], [TRIM.out, { ...TIPPED, burn: 0 }], [3.4, TIPPED], [TRIM.takes, { ...TIPPED, cz: 0.02 }], [TRIM.lit, TIPPED], [6.4, { ...TIPPED, burn: 0.6 }], [7, { ...TIPPED, burn: 0.8, cz: 0.08 }], [8, {}]]],
  ['knits', [[0.3, {}], [WOOL.from, NEEDLES, 'io'], [WOOL.to, NEEDLES], [8.2, { ...NEEDLES, eu: 0.3, pitch: -0.1, cz: 0.1 }, 'io'], [WOOL.eats[0], { ...NEEDLES, eu: 0.3, pitch: -0.1, cz: -0.1 }, 'io'], [9.1, { ...NEEDLES, spec: 0, gape: 0.8, fang: 0.4, pitch: 0, ...BOTH(3, -6, 18) }], [WOOL.eats[1], { gape: 0.6, fang: 0.4, lid: 0.5, ...BOTH(2, -6, 17) }], [10.6, { lid: 0.6, Lx: 4, Ly: -8, Lz: 17, Rx: -0.5, Ry: -6, Rz: 16.4 }], [11.6, {}]]],
  ['her brood', [[0.3, {}], [1.6, CLAPPING, 'io'], [10.6, CLAPPING], [12, {}]]],
];
export const VESHKARA_KIND = { habits: HABITS, beat: { every: 13 } };
const { every: EVERY } = VESHKARA_KIND.beat;

/* ------------------------------------------------------------ her two hands ------------------------------------------------------------ */

const _m = new THREE.Matrix4();
const _n = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const DEAD_DOWN = new THREE.Vector3(0, -1, 0);
const GLOVE = V.gloveLong + 2.4;
/** The turn that has +z along `d` and +y as near up as it can be. */
const facing_ = (d, out) => {
  _a.set(0, 1, 0).cross(d);
  if (_a.lengthSq() < 1e-6) _a.set(1, 0, 0);
  _a.normalize();
  _b.copy(d).cross(_a);
  return out.setFromRotationMatrix(_n.makeBasis(_a, _b, d));
};
/** Puts the ends of its fingers at (x, y, z), units from the middle of the front of her, its elbow out to the side; `k` of the way there from how it is. */
function holds(A, x, y, z, k = 1) {
  _v.set(x * U, y * U, z * U).sub(A.palp.position).divideScalar(U);
  const [a, b] = [V.palpLong, GLOVE];
  const d = clamp(_v.length(), abs(a - b) + 0.4, (a + b) * 0.998);
  _v.normalize();
  const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  // Which way its elbow goes: out, and a little up, as she was taught.
  _w.set(A.side, 0.34, -0.3).addScaledVector(_v, -_v.dot(_w)).normalize();
  _c.copy(_v).multiplyScalar(c).addScaledVector(_w, sqrt(1 - c * c));
  facing_(_c, _q);
  A.palp.quaternion.slerp(_q, k);
  _v.multiplyScalar(d).addScaledVector(_c, -a).normalize();
  facing_(_v, _r);
  A.glove.quaternion.slerp(_q.invert().multiply(_r), k);
}

/* ------------------------------------------------------------ what burns on her, and what hangs from her ------------------------------------------------------------ */

const still8 = Array(8).fill(1);
const lean = new THREE.Euler();
/** How far back her ruff leans. */
const LEANS = -0.24;
const OPEN = -1;
const SHUT = 0.86;
const FOLDED = 1.06;
/** Every flame on its wick, upright whatever that is on is doing: `tall` how tall each of those on her crown is, `lit` each on her back; and how they are leaned. */
function shine(model, tall, lit, t, back = 0, over = 0) {
  const { parts: p } = model;
  const set = (list, node, i, x, y, z, k, seed) => {
    _q.setFromRotationMatrix(placeOf(node, model.root, _m)).invert();
    lean.set(-back + 0.06 * sin(t * 3 + seed * 1.7), 0, over + 0.06 * sin(t * 2.6 + seed * 2.3));
    _q.multiply(_r.setFromEuler(lean));
    const flick = 1 + 0.11 * sin(t * (9 + (seed % 5) * 0.7) + seed * 2.1) + 0.06 * sin(t * 23 + seed * 5);
    const s = max(1e-4, k);
    _n.compose(_v.set(x * U, y * U, z * U), _q, _w.set(max(1e-4, min(1.2, 0.5 + 0.5 * s) * min(1, s * 6)), s * flick, max(1e-4, min(1.2, 0.5 + 0.5 * s) * min(1, s * 6))));
    for (const o of list) o.setMatrixAt(i, _n);
  };
  for (let i = 0; i < 8; i++) set(p.flames, p.crown, i, sin(armAt(i)) * V.flame.r, V.flame.y - 0.6, cos(armAt(i)) * V.flame.r, tall[i], i);
  WICKS.forEach(([x, y, z], i) => set(p.wicks, p.back, i, x, y - 0.5, z, lit[i] * 0.86, i + 9));
  for (const o of [...p.flames, ...p.wicks]) o.instanceMatrix.needsUpdate = true;
}
/** What hangs from her crown hangs straight down, but for how it swings (`sway`: [ahead, to her left] for each); and lies on the floor where that is nearer. */
function hangAll(model, k, sway = null, out = 0) {
  const { parts: p, root } = model;
  placeOf(p.crown, root, _m);
  _q.setFromRotationMatrix(_m).invert();
  p.hung.forEach((g, i) => {
    _w.copy(g.position).applyMatrix4(_m);
    const mid = _a.setFromMatrixPosition(_m);
    const [z, x] = [(sway ? sway[i][0] : 0) + out * cos(g.a), (sway ? sway[i][1] : 0) + out * sin(g.a)];
    _v.set(x, -1, z).normalize();
    const room = (_w.y / U - 1.6 + root.position.y / U) / g.long;
    if (room < -_v.y) {
      const [dx, dz] = [_w.x - mid.x + x, _w.z - mid.z + z];
      const l = hypot(dx, dz) || 1;
      const y = clamp(room, -0.9, 0.99);
      _v.set((dx / l) * sqrt(1 - y * y), -y, (dz / l) * sqrt(1 - y * y));
    }
    g.quaternion.slerp(_r.setFromUnitVectors(DEAD_DOWN, _v).premultiply(_q), k);
  });
}

/* ------------------------------------------------------------ her brood ------------------------------------------------------------ */

const KID = 0.62;
const nowhere = new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4).setPosition(0, V.hub[1] * U, V.hub[2] * U);
/** One of them at `at`, in the model's own space, in metres, with `up` over it, going `on`; `k` how much of it there is; `beat` which feet it is on. */
function child(p, i, at, up, on, k, beat) {
  _a.copy(up).cross(on).normalize();
  _b.copy(_a).cross(up).normalize();
  _n.makeBasis(_a, up, _b);
  const s = max(1e-4, KID * k);
  _n.scale(_c.set(s, s, s)).setPosition(at.x + up.x * CHILD_HIGH * U * s, at.y + up.y * CHILD_HIGH * U * s, at.z + up.z * CHILD_HIGH * U * s);
  for (const o of p.brood.body) o.setMatrixAt(i, _n);
  p.brood.steps.forEach((set, n) => { for (const o of set) o.setMatrixAt(i, n === beat ? _n : nowhere); });
  p.brood.out = true;
}
const tell = (p) => { for (const o of [...p.brood.body, ...p.brood.steps.flat()]) o.instanceMatrix.needsUpdate = true; };
function goAway({ parts: p }) {
  if (p.brood.out === false) return;
  for (let i = 0; i < BROOD; i++) for (const o of [...p.brood.body, ...p.brood.steps.flat()]) o.setMatrixAt(i, nowhere);
  tell(p);
  p.brood.out = false;
}
/** Round and round the candles on her back, `T` seconds into it. */
function goRound(m, T) {
  const { parts: p, root } = m.model;
  placeOf(p.back, root, _m);
  for (let i = 0; i < BROOD; i++) {
    const come = ramp(ROUND.from + i * 0.34, ROUND.from + 1 + i * 0.34, T) * (1 - ramp(ROUND.to - 1.6 + i * 0.2, ROUND.to - 0.6 + i * 0.2, T));
    // Up from behind her, round, and down again where they came from.
    const turn = -PI / 2 + (max(0, T - ROUND.from - 0.7 - i * 0.34) * TAU * 3) / (ROUND.to - ROUND.from);
    const low = lerp(2.3, 1.16, come);
    const [sa, ca] = [sin(low), cos(low)];
    const at = _v.set(V.hub[0] + V.round[0] * sa * cos(turn), V.hub[1] + V.round[1] * ca + 0.4, V.hub[2] + V.round[2] * sa * sin(turn)).sub(_w.set(...V.back)).multiplyScalar(U);
    const up = new THREE.Vector3((sa * cos(turn)) / V.round[0], ca / V.round[1], (sa * sin(turn)) / V.round[2]).normalize();
    const on = new THREE.Vector3(-sin(turn) * V.round[0], 0, cos(turn) * V.round[2]).normalize();
    at.applyMatrix4(_m);
    child(p, i, at, up.transformDirection(_m), on.transformDirection(_m), ramp(0, 0.3, come), floor(T * 9 + i) & 1);
  }
  tell(p);
}

/* ------------------------------------------------------------ where things of hers are, in the world ------------------------------------------------------------ */

const worldOf = (node, x, y, z) => {
  node.updateWorldMatrix(true, false);
  return node.localToWorld(new THREE.Vector3(x * U, y * U, z * U));
};
/** The point of a needle, the end of a hand, where her thread comes from, and the top of her crown. */
export const needleIn = (m, i) => worldOf(m.model.parts.toes[i], 0, -V.sole, 0);
export const handIn = (m, i) => worldOf(m.model.parts.arms[i].glove, 0, 0, GLOVE);
export const spinnerIn = (m) => worldOf(m.model.parts.back, V.spinner[0] - V.back[0], V.spinner[1] - V.back[1], V.spinner[2] - V.back[2]);
export const topIn = (m) => worldOf(m.model.parts.crown, 0, 27, 0);
export const flameIn = (m, i) => worldOf(m.model.parts.crown, sin(armAt(i)) * V.flame.r, V.flame.y + 3, cos(armAt(i)) * V.flame.r);

/* ------------------------------------------------------------ this frame ------------------------------------------------------------ */

/** Her jaw and the fang on it, which hang at `jaw` and `fang`: with no more than `room` under where they are hung they are put out before her, and folded. */
function tucked(room, pitch, jaw, fang) {
  for (let k = 0; k <= 1; k += 0.05) {
    const [a, c] = [jaw - 1.3 * k, fang + (fang > 0 ? 1.1 * k : 0)];
    if (-V.fang[1] * cos(pitch + a) + V.fang[2] * sin(pitch + a) + V.fangLong * max(0, cos(pitch + a + c)) < room - 1.4) return [a, c];
  }
  return [jaw - 1.3, fang + (fang > 0 ? 1.1 : 0)];
}

const still = () => ({ x: 0, v: 0 });
const fresh = () => ({ calm: 1, jolt: 0, sway: still(), nod: still(), eye: { x: 0, y: 0 }, lid: 0, blink: 0, crown: [still(), still()], swing: V.hung.map(() => [still(), still()]), tall: Array(8).fill(1), stubs: Array(WICKS.length).fill(0), spun: 0, held: Array(8).fill(0), lit: 1 });
/** Where the points of her two front needles cross when she knits: units, in the model's own space. */
const CROSSED = [0, 17, 37];

/** Her pose this frame. */
export function goes(m, dt, info, move) {
  const { parts: p, walk: W, root } = m.model;
  const { ctx, atk, s, windS, enraged } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.veshkara ||= fresh());
  const C = carriage(m, dt, { t, look, breaths: 1.2, every: 4.2, spring: 0.7 });
  const { pace, run, a } = C;
  const calm = !atk && /^(idle|wander)$/.test(m.state || 'idle');
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  B.jolt = max(hk, B.jolt - dt * 2.4);

  /* An attack, or one of her habits: both are runs of poses. */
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
  const free = move ? 0 : 1;
  const tense = free * (1 - B.calm);
  const facing = m.obj?.rotation.y || 0;

  /* The body, hung between her knees. */
  const jit = monsterJitter(m, 'veshkara', 30);
  const quiver = v('quiver') * (jit() - 0.5) * 0.022;
  const low = v('low') + 1.4 * run - 1.4 * tense + hk * 3.6;
  const b = p.body;
  const rate = soon(dt, move ? 52 : 14);
  b.position.x += ((V.body[0] + v('side')) * U + quiver - C.roll * 0.4 - b.position.x) * rate;
  b.position.y += ((V.body[1] - low) * U + C.rise * 0.6 + C.breath * 0.012 + quiver * 0.6 - b.position.y) * rate;
  b.position.z += ((V.body[2] + v('fwd') - hk * 4) * U - b.position.z) * rate;
  ease(b, v('pitch') + C.pitch * 0.5 - hk * 0.14 + 0.012 * sin(t * 0.7) * B.calm, v('yaw') + C.yaw0 * 0.8 + (calm ? 0.1 * C.yaw : 0.18 * clamp(look, -0.8, 0.8) * free), C.roll * 0.8 + v('roll') + quiver * 0.6 + B.jolt * 0.03 * sin(t * 43), rate);
  // Her back comes after the rest of her.
  const sway = spring(B.sway, clamp((m.yawRate || 0) * -0.14, -0.36, 0.36) - v('yaw') * 0.6, 46, 8, dt);
  const nod = spring(B.nod, max(-0.2, -C.rise * 1.1 - hk * 0.16), 50, 7, dt);
  ease(p.back, v('bx') + nod + C.breath * 0.018 - 0.05 * tense, v('by') + sway - C.yaw0 * 1.4 + 0.03 * sin(t * 0.6) * B.calm, 0, soon(dt, move ? 40 : 18));
  ease(p.ruff, LEANS + 0.02 * C.breath + 0.1 * tense + 0.14 * hk + 0.1 * v('gape'), 0, 0, soon(dt, 14));

  /* Her crown: kept level, as far as she can. */
  const [cx, cz] = [spring(B.crown[0], v('cx') - 0.4 * clamp(b.rotation.x, -0.5, 0.5) + hk * 0.2, 90, 9, dt), spring(B.crown[1], v('cz') - 0.6 * b.rotation.z - 0.05 * clamp(m.yawRate || 0, -1.4, 1.4) + 0.05 * hk, 90, 9, dt)];
  p.crown.rotation.set(cx, 0, cz);

  /* Her eyes, her lids and her glasses. */
  const g2 = glance(m, t + 9, 2.1);
  let [up, aside] = [v('eu') + (calm && !m.habit ? g2.high * 0.3 : 0) - free * b.rotation.x * 0.6, v('ey') + (calm && !m.habit ? g2.yaw * 0.8 : clamp(look, -1, 1) * 0.7 * tense)];
  if (v('sweep') > 0.01) {
    // Along a line, and back for the next, and a little further down each time.
    const line = (T * 1.5) % 1;
    aside += v('sweep') * (line < 0.86 ? lerp(-0.34, 0.34, line / 0.86) : lerp(0.34, -0.34, (line - 0.86) / 0.14)) * -1;
    up += v('sweep') * -0.05 * ((T * 1.5) % 6);
  }
  B.eye.x += (clamp(up, -0.7, 0.9) - B.eye.x) * soon(dt, 14);
  B.eye.y += (clamp(aside, -0.95, 0.95) - B.eye.y) * soon(dt, 14);
  const blink = move || hk > 0.05 ? 0 : max(0, sin(t * 0.83 + ownPhase(m)) ** 40, sin(t * 0.83 + ownPhase(m) + 0.28) ** 40 * (g2.what > 0.6 ? 1 : 0));
  const shut = clamp(v('lid') + blink + hk * 1.1 - 0.16 * tense - 0.2 * enraged * free, -0.4, 1);
  B.lid += (shut - B.lid) * soon(dt, 30);
  for (const e of p.eyes) {
    e.ball.rotation.set(-B.eye.x, B.eye.y, 0);
    e.lid.rotation.set(lerp(OPEN, SHUT, B.lid) - 0.3 * B.eye.x * (1 - max(0, B.lid)), 0, 0);
  }
  const spec = v('spec');
  p.glasses.position.set(0, lerp(V.glasses[1] + 3, V.eye[1] - 0.2, spec) - V.body[1], lerp(V.glasses[2] - 5.6, V.eye[2] + 4.3, spec) - V.body[2]).multiplyScalar(U);
  p.glasses.rotation.x = lerp(-0.86, 0.08, spec) - 0.4 * hk;

  /* Her jaws, that she cannot keep still. */
  // How high over the floor what is at `q` on her is, in units.
  const over = ([, y, z]) => b.position.y / U + (y - V.body[1]) * cos(b.rotation.x) - (z - V.body[2]) * sin(b.rotation.x);
  B.chew = (B.chew || 0) + dt * (1.7 + (calm ? 0 : 2.6) + (m.habit === 'knits' && T > WOOL.eats[0] ? 11 : 0));
  p.jaws.forEach((j, i) => {
    const c = free * (0.5 + 0.5 * sin(B.chew + i * 1.1));
    const gape = v('gape') + 0.24 * c + 0.3 * tense + 0.8 * hk;
    const [jaw, fang] = tucked(over(V.jaw), b.rotation.x, -0.16 * v('fang') + 0.05 * c, FOLDED - 1.86 * v('fang') - 0.22 * c - 0.3 * tense);
    ease(j.jaw, jaw, 0, j.side * (0.02 + 0.32 * gape), soon(dt, move ? 44 : 14));
    ease(j.fang, fang, 0, 0, soon(dt, move ? 44 : 14));
  });

  // However low she is, nothing of her but her points goes into the ground: she is lifted by as much, and stands on her legs from there.
  b.position.y += under(root, p.keel, 0.3 * U + W.drop);

  /* Her hands: in her lap, if she had one. */
  const clap = m.habit === 'her brood' ? ramp(1.6, 2, T) * (1 - ramp(10.4, 10.8, T)) : 0;
  p.arms.forEach((A, i) => {
    let [x, y, z] = ['x', 'y', 'z'].map((k) => v(A.n + k));
    const idle = free * (m.habit ? 0.3 : 1);
    x += idle * (0.5 * sin(t * 1.9 + i * PI) + A.side * (3.4 * tense + 1.2 * pace)) + A.side * 4 * hk;
    y += idle * (0.6 * sin(t * 1.4 + i * 2.2) + 4 * tense + 0.8 * pace * sin(a + i * PI)) + 8 * hk;
    z += idle * (0.7 * cos(t * 1.9 + i * PI)) - 3 * hk;
    if (clap) {
      // One, two, and on the third they are held apart.
      const beat = (T * 1.36) % 4;
      const apart = beat < 3 ? abs(sin(beat * PI)) : 1.5 * sin((beat - 3) * PI);
      [x, y, z] = [lerp(x, A.side * (0.7 + 4.6 * apart), clap), lerp(y, -1.6 + 1.2 * apart, clap), lerp(z, 20, clap)];
    }
    // Never through the floor.
    y += max(0, 2 - over([0, V.body[1] + y, V.body[2] + z])) / cos(b.rotation.x);
    holds(A, x, y, z, soon(dt, move ? 44 : 13));
  });

  /* Her legs. */
  const spin = v('spin');
  const loose = v('free');
  const at = v('point');
  const trims = m.habit === 'trims' ? ramp(0.8, 1.7, T) * (1 - ramp(6.4, 7.6, T)) : 0;
  const knits = m.habit === 'knits' ? ramp(0.4, WOOL.from, T) * (1 - ramp(WOOL.eats[0], WOOL.eats[0] + 1, T)) : 0;
  const taps = m.habit === 'her brood' ? clap : 0;
  W.legs.forEach((L, i) => {
    const s2 = i & 1 ? -1 : 1;
    let [x, y, z] = [v(`x${i}`), v(`y${i}`), v(`z${i}`)];
    if (i < 2) y += v('drum') * 9 * max(0, sin(t * 15 + i * PI)) - v('drum') * 4;
    // Standing, she feels the floor before her, one point at a time.
    if (calm && !m.habit) { const u = (t * 0.42 + i * 0.5) % 2; if (i < 2 && u < 0.4) y += 5 * abs(sin((u / 0.4) * PI * 3)) * C.still; }
    if (taps && i === 1) y += 4 * taps * max(0, sin(T * 1.36 * TAU));
    let k = clamp((hypot(x, y, z) - 0.4) / 2, 0, 1) * (1 - loose);
    let to = null;
    if (trims && i === 0) {
      // To the wick it is about, from above; and from that one to the next.
      const go = ramp(3, TRIM.takes, T) - ramp(TRIM.takes + 0.5, TRIM.lit, T);
      const lift = 5 * sin(PI * go) + 7 * (1 - ramp(1.6, TRIM.out, T)) + 5 * ramp(TRIM.lit + 0.2, TRIM.lit + 0.5, T);
      placeOf(p.crown, root, _m);
      const spot = (n) => new THREE.Vector3(sin(armAt(n)) * V.flame.r, V.flame.y + 1, cos(armAt(n)) * V.flame.r).multiplyScalar(U).applyMatrix4(_m).divideScalar(U);
      to = { tip: spot(0).lerp(spot(7), go), off: [6.4, 6.6 + lift * 0.4, 3.4], k: trims };
      to.tip.y += lift;
    } else if (knits && i < 2) {
      const click = T > WOOL.from && T < WOOL.to ? sin(T * 13 + i * PI) : 0;
      const show = ramp(WOOL.to, WOOL.to + 0.6, T);
      to = { tip: new THREE.Vector3(CROSSED[0] - s2 * (2.6 + 0.6 * click), CROSSED[1] + 1.4 * click + 9 * show - 2 * ramp(WOOL.eats[0], WOOL.eats[0] + 0.4, T), CROSSED[2] - 0.8 * i + 0.8 * click - 9 * ramp(WOOL.eats[0], WOOL.eats[0] + 0.4, T)), off: [s2 * 7.4, 4.4, 4.6], k: knits };
    }
    if (to) {
      const reach = hypot(...to.off) / (V.sole - 0.4);
      const ankle = _a.copy(to.tip).add(_b.set(...to.off).divideScalar(reach));
      [x, y, z] = [lerp(x, s2 * (ankle.x - L.rest.x / U), to.k), lerp(y, ankle.y - V.sole + 14 * sin(PI * to.k), to.k), lerp(z, ankle.z - L.rest.z / U, to.k)];
      k = max(k, ramp(0, 0.2, to.k));
    }
    B.held[i] = k;
    L.held = k;
    plant(m.model, i, s2 * x * U, y * U, z * U, k > 0.02 ? null : stoodAt(m, L, facing));
    const toe = p.toes[i];
    // Off the ground, a needle may go on in line with the leg; or be put to something.
    if (to) toe.quaternion.slerp(_q.setFromUnitVectors(DEAD_DOWN, _a.set(...to.off).negate().normalize()), to.k);
    else if (at > 0.01 && y > 3) toe.quaternion.slerp(_q.copy(L.foot.quaternion).invert(), at * ramp(3, 12, y));
  });

  /* What she has by her: the book, on its thread, and what she knits. */
  const reads = m.habit === 'reads';
  const { read, leaf, knit, strand } = p.things;
  read.visible = strand.visible = reads && T > BOOK.down[0] && T < BOOK.up[1];
  if (read.visible) {
    const away = 1 - ramp(...BOOK.down, T) + ramp(...BOOK.up, T);
    read.position.set(0, (11.6 + 70 * away + 0.4 * sin(t * 1.3)) * U, (33 + 3 * away) * U);
    read.rotation.set(lerp(-0.72, -0.1, min(1, away * 2)), PI + 2.4 * away, 0);
    const turned = BOOK.turns.map((q) => ramp(q + 0.24, q + 0.86, T));
    leaf.rotation.y = -(0.1 + (PI - 0.2) * (T < BOOK.turns[1] ? turned[0] * (1 - ramp(BOOK.turns[0] + 0.9, BOOK.turns[0] + 0.92, T)) : turned[1]));
    // From the top of its back to the ceiling.
    strand.position.set(0, 8.4 * U, 0).applyEuler(read.rotation).add(read.position);
    strand.position.y += 80 * U;
    strand.scale.set(1, 80, 1);
  }
  knit.visible = m.habit === 'knits' && T > WOOL.from && T < WOOL.eats[1];
  if (knit.visible) {
    const eaten = ramp(...WOOL.eats, T);
    const long = clamp((T - WOOL.from) / (WOOL.to - WOOL.from), 0.06, 1);
    const [l, r] = [0, 1].map((i) => placeOf(p.toes[i], root, new THREE.Matrix4()));
    const crossing = _a.set(0, -V.sole * 0.8 * U, 0).applyMatrix4(l).add(_b.set(0, -V.sole * 0.8 * U, 0).applyMatrix4(r)).multiplyScalar(0.5);
    _c.set(0, (V.jaw[1] - 9 - V.body[1]) * U, (V.jaw[2] + 3 - V.body[2]) * U).applyMatrix4(placeOf(b, root, _m));
    knit.position.copy(crossing).lerp(_c, ramp(WOOL.eats[0], WOOL.eats[0] + 0.5, T));
    knit.rotation.set(0.1 * sin(t * 2.1), 0.5 * sin(t * 0.9) * ramp(WOOL.to, WOOL.to + 0.6, T), 0.06 * sin(t * 1.7));
    // (She gathers it up as it goes in, so that it does not trail on the floor.)
    knit.scale.set(1, clamp(long * (1 - eaten), 0.02, max(0.02, (knit.position.y / U - 2) / V.sock)), 1);
  }
  if (m.habit === 'her brood' && T > ROUND.from) goRound(m, T);
  else goAway(m.model);

  /* What burns. */
  const burn = v('burn');
  const out = m.habit === 'trims' && T > TRIM.out && T < TRIM.lit ? 0 : 1;
  for (let i = 0; i < 8; i++) {
    const to = (burn < 0 ? 1 + 0.8 * burn : 1 + 0.5 * burn) * (1 + 0.24 * enraged) * (i === 0 ? out : 1) * (1 - 0.7 * hk);
    B.tall[i] += (to - B.tall[i]) * soon(dt, move ? 26 : 12);
  }
  // When she is angry the ends on her back are alight as well; and one after another as they go round them.
  WICKS.forEach((_, i) => {
    const to = enraged ? 1 + 0.4 * max(0, burn) : m.habit === 'her brood' ? ramp(2.4 + i * 0.5, 2.7 + i * 0.5, T) * (1 - ramp(9.6 + i * 0.16, 9.7 + i * 0.16, T)) : 0;
    B.stubs[i] += (to * (1 - 0.7 * hk) * (burn < 0 ? 1 + 0.8 * burn : 1) - B.stubs[i]) * soon(dt, 9);
  });
  const turning = move ? wrap(spin - B.spun) / max(dt, 1e-3) : 0;
  B.spun = spin;
  const bead = max(0, -burn);
  p.lamps.crown.color.setRGB(lerp(1, 0.36, bead), lerp(1, 0.62, bead), lerp(1, 2.4, bead));
  p.lamps.stubs.color.copy(p.lamps.crown.color);
  const beat = max(0, sin(t * (2 + 1.6 * enraged + 1.2 * tense)) ** 9);
  p.lamps.heart.color.setScalar(0.72 + 0.5 * beat + 0.3 * max(0, burn));
  p.lamps.glass.color.setScalar(0.9 + 0.34 * beat + (atk === 'castweb' ? 0.8 * ramp(-0.6, -0.1, s) * (1 - ramp(0.1, 0.6, s)) : 0));
  p.lamps.eyes.color.setScalar(0.96 + 0.2 * enraged + 0.3 * B.jolt + 0.2 * max(0, v('gape')));
  p.lamps.brood.color.setScalar(1);
  b.updateMatrix();
  shine(m.model, B.tall, B.stubs, t, clamp(0.12 * W.speed * pace, 0, 0.5) + 0.5 * hk, clamp(0.02 * turning, -0.6, 0.6));
  // Each thing on its thread swings in its own time.
  const swing = p.hung.map((g, i) => {
    const [ahead, over] = B.swing[i];
    const stiff = 240 / g.long;
    return [spring(ahead, clamp(-0.05 * W.speed, -0.4, 0.4) + 0.5 * hk + 0.1 * pace * sin(a * 2 + i) + 0.05 * sin(t * 0.9 + i * 1.7), stiff, 1.5, dt), spring(over, clamp(0.1 * (m.yawRate || 0), -0.3, 0.3) + 0.09 * pace * sin(a + i * 2) + 0.04 * sin(t * 0.7 + i * 2.3), stiff, 1.5, dt)];
  });
  hangAll(m.model, 1, swing, min(1.1, abs(turning) * 0.07));
  return { spin: wrap(spin) };
}

/* ------------------------------------------------------------ her end ------------------------------------------------------------ */

/** When: she is over on her side, her crown is on the floor, the last candle of it is out, the glass has run out, they stand round her; and the whole of it. */
export const DONE = { over: 0.96, crowned: 1.12, dark: 2.5, empty: 3.2, round: 3.4, gone: 4.8 };
/** When the `i`th candle goes out. */
export const guttered = (i) => 1.3 + ((i * 3) % 8) * 0.16;
const LEFT = (x, y, z) => new THREE.Vector3(x * U, y * U, z * U);

export function goesDown(m, dt, u, { sfx, safe }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.veshkara ||= fresh());
  const side = m.deadSide || 1;
  const k = soon(dt, 15);
  const t = u + 3;
  const cry = ramp(0, 0.2, u) * (1 - ramp(0.4, 0.66, u));
  const over = ramp(0.34, DONE.over, u) ** 1.6;
  const jar = u > DONE.over ? exp(-(u - DONE.over) * 6) * sin((u - DONE.over) * 22) : 0;
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  for (const g of Object.values(p.things)) if (g !== p.things.leaf) g.visible = false;

  /* Up, with everything she has thrown out; and over on her side. */
  const b = p.body;
  // (The turn over is a plain one about the way she faces: eased by itself, the rest of it cannot get in its way.)
  B.over = max(B.over || 0, over);
  b.position.x += (side * 5 * B.over * U - b.position.x) * k;
  b.position.z += ((V.body[2] - 5 * cry) * U - b.position.z) * k;
  ease(b, -0.4 * cry + 0.03 * sin(u * 39) * (1 - B.over), 0.16 * side * B.over, side * (1.94 * B.over + 0.05 * jar), k);
  ease(p.back, 0.2 * cry - 0.34 * ramp(0.9, 2, u), 0, 0, k);
  ease(p.ruff, LEANS + 0.24 * cry - 0.2 * B.over, 0, 0, k);

  /* Her legs: thrown up, and drawn in one after another; the ones she lies on are under her. */
  const thrown = 1 - ramp(0.4, 0.8, u);
  W.legs.forEach((L, i) => {
    const s2 = i & 1 ? -1 : 1;
    const high = s2 * side > 0;
    if (thrown > 0) plant(m.model, i, 0, thrown * cry * (i < 4 ? 34 : 0) * U, 0);
    const curl = ramp(0.42 + 0.03 * i, 1.1 + 0.05 * i, u);
    const tight = ramp(1.3 + 0.1 * ((i * 3) % 8), 2.7 + 0.1 * ((i * 3) % 8), u);
    const shake = 0.06 * sin(u * 31 + i * 2) * (1 - ramp(1.2, 2.2, u));
    fold(m.model, i, max(curl > 0 ? soon(dt, 10) : 0, curl >= 1 ? soon(dt, 20) : 0), [0.5, lerp(1.1, 0.95, tight), lerp(1.8, 1.45, tight), lerp(2.5, 1.95, tight)], high ? [lerp(-1.9, -0.78, tight) + shake, lerp(1.3, 2.3, tight), 0] : [lerp(-0.62, -0.2, tight) + shake, lerp(0.7, 1.8, tight), 0]);
    p.toes[i].quaternion.slerp(_q.identity(), curl);
  });

  /* As low as she lies. */
  const legsLow = W.legs.flatMap((L, i) => [[L.knee, 0, 0, 0, 2 * U], [L.foot, 0, 0, 0, 1.4 * U], [p.toes[i], 0, -V.sole * U, 0, 0.2 * U]]);
  b.position.y = 0;
  const lies2 = under(root, over > 0.1 ? [...p.keel, ...legsLow] : p.keel);
  b.position.y = max(lies2, lerp((V.body[1] + 6 * cry) * U, lies2, B.over ** 1.5)) + max(0, jar) * 0.03;
  b.updateMatrix();

  /* Her crown comes off over her head, goes along the floor on its rim, and rocks. */
  const off = ramp(0.52, DONE.crowned, u);
  if (off > 0) {
    if (!B.shed) {
      placeOf(p.crown, root, _m);
      B.shed = { at: new THREE.Vector3().setFromMatrixPosition(_m), q: new THREE.Quaternion().setFromRotationMatrix(_m) };
    }
    const rocks = u > DONE.crowned ? exp(-(u - DONE.crowned) * 2.4) * sin((u - DONE.crowned) * 9) : 0;
    const rolled = ramp(DONE.crowned - 0.2, DONE.crowned + 0.9, u);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5 + 0.1 * rocks, side * (0.5 + 1.1 * rolled), side * (1.42 + 0.14 * rocks), 'YXZ'));
    const place = B.shed.at.clone().lerp(LEFT(-side * (22 + 8 * rolled), 0, 27 + 6 * rolled), off);
    q.copy(new THREE.Quaternion().copy(B.shed.q).slerp(q, off));
    let floor_ = 0;
    for (const [x, y, z] of p.rim) floor_ = min(floor_, _v.set(x, y, z).applyQuaternion(q).y);
    place.y = max(-floor_, lerp(B.shed.at.y + 10 * U * sin(PI * off), -floor_, off ** 1.4));
    _m.compose(place, q, _w.set(1, 1, 1)).premultiply(placeOf(b, root, _n).invert()).decompose(p.crown.position, p.crown.quaternion, _w);
  } else {
    p.crown.position.set(V.crown[0] - V.body[0], V.crown[1] - V.body[1], V.crown[2] - V.body[2]).multiplyScalar(U);
    p.crown.rotation.set(0.3 * cry, 0, -0.1 * side * cry);
  }
  p.crown.updateMatrix();
  hangAll(m.model, soon(dt, lerp(12, 60, off)), null, 0);

  /* One candle after another. */
  for (let i = 0; i < 8; i++) {
    const at = guttered(i);
    B.tall[i] = (1 + 0.7 * cry) * (1 - ramp(at - 0.1, at, u)) * (u > at - 0.5 && u < at && sin(u * 67 + i) < 0 ? 0.5 : 1);
  }
  for (let i = 0; i < WICKS.length; i++) B.stubs[i] *= 1 - ramp(0.9, 1.3, u);
  shine(m.model, B.tall, B.stubs, t);
  p.lamps.crown.color.setScalar(1);
  p.lamps.stubs.color.setScalar(1);
  p.lamps.heart.color.setScalar(max(0.1, 1 - 0.9 * ramp(DONE.dark - 0.3, DONE.dark, u)));
  // The glass runs out.
  const beat = max(0, sin(u * 5.2)) ** 6;
  p.lamps.glass.color.setScalar(max(0.05, (1 + 0.5 * cry + 0.4 * beat) * (1 - ramp(1.7, DONE.empty, u))));
  p.lamps.eyes.color.setScalar(max(0.05, 1.1 - 1.05 * ramp(1.3, 2.4, u)));

  /* Her face, and her hands. */
  for (const e of p.eyes) {
    e.ball.rotation.set(lerp(0, 0.4, over), 0, 0);
    e.lid.rotation.x += (lerp(lerp(OPEN, -1.3, cry), SHUT, ramp(1.5, 2.6, u)) - e.lid.rotation.x) * k;
  }
  p.glasses.position.lerp(_v.set(side * 1.4 * over, V.eye[1] - 0.8 - V.body[1], V.eye[2] + 4.2 - V.body[2]).multiplyScalar(U), ramp(0.8, 1, u) * k);
  p.glasses.rotation.z += (side * -0.5 * over - p.glasses.rotation.z) * k;
  p.jaws.forEach((j) => { ease(j.jaw, -0.2 * cry, 0, j.side * (0.34 * cry + 0.12), k); ease(j.fang, FOLDED - 1.8 * cry - 0.3 * over, 0, 0, k); });
  p.arms.forEach((A, i) => {
    const w = ramp(0.7, 1.7, u);
    holds(A, lerp(A.side * 14, i ? -2.2 : 1.6, w), lerp(6, -8, w), lerp(16, i ? 17 : 19, w), k);
  });

  /* And they come, and stand round. */
  if (u > 1.9) {
    for (let i = 0; i < BROOD; i++) {
      const w = clamp((u - 1.9 - i * 0.1) / (DONE.round - 2.3), 0, 1);
      const a = side * lerp(0.36, 2.2, i / (BROOD - 1)) + 0.1 * sin(i * 5);
      const far = [40, 35, 38, 34, 41][i];
      const to = LEFT(sin(a) * far, 0, 6 + cos(a) * far);
      const from = LEFT(sin(a) * 15, 0, -8 + cos(a) * 12);
      const at = from.lerp(to, w);
      const on = to.sub(LEFT(sin(a) * 15, 0, -8 + cos(a) * 12)).normalize().multiplyScalar(cos(PI * ramp(0.84, 1, w)) || 0.001).add(_c.set(sin(PI * ramp(0.84, 1, w)) * cos(a), 0, -sin(PI * ramp(0.84, 1, w)) * sin(a)));
      child(p, i, at, new THREE.Vector3(0, 1, 0), on, 1.7 * ramp(0, 0.2, w), w < 1 && w > 0 ? floor(u * 10 + i) & 1 : i & 1);
    }
    tell(p);
    p.lamps.brood.color.setScalar(max(0.04, 1 - ramp(4.2, 4.6, u)));
  } else goAway(m.model);

  const beatAt = (key, at, f) => {
    if (B[key] || u < at) return;
    B[key] = true;
    safe(f);
  };
  const g = m.game;
  beatAt('cried', 0.06, () => sfx(g, 1700, 1, 'sawtooth', 0.08, -1200));
  beatAt('down', DONE.over, () => {
    for (let i = 0; i < 9; i++) g.fx.dust(m.x + sin(i * 0.7) * 2.8, m.y, m.z + cos(i * 0.7) * 2.8, 4, 2.2, 0x8a7c84);
    sfx(g, 50, 0.7, 'square', 0.2, -18);
    g.shake(0.5);
  });
  beatAt('crash', DONE.crowned, () => {
    const q = worldOf(p.crown, 0, 14, 0);
    g.vfx.sparks(q.x, q.y, q.z, [0xffffff, 0xd4e2fa, 0xffc85a], 34, 6, 0.09, 0.9, 9, 4);
    g.vfx.debris(q.x, m.y + 0.3, q.z, { color: [0xe8f0ff, 0x98a0ba, 0xeedaae], count: 14, speed: 4, up: 4, size: [0.05, 0.16], life: 1.8 });
    [0, 1, 2, 3].forEach((i) => sfx(g, 1100 * 1.19 ** i, 0.7, 'triangle', 0.05, -90));
    g.shake(0.3);
  });
  for (let i = 0; i < 8; i++) beatAt(`out${i}`, guttered(i), () => { const q = flameIn(m, i); g.vfx.puff(q.x, q.y, q.z, 0, 1.1, 0, 0xcfc8d4, 0.3, 1.4, { alpha: 0.4, grow: 2 }); });
  beatAt('empty', DONE.empty, () => sfx(g, 220, 1.2, 'sine', 0.06, -90));
}
