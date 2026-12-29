import { Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { clamp, ease, glance, lerp, poseAt, ramp, smooth, soon, spring } from '../../beastMoves.js';
import { placeOf } from '../../fighterMoves.js';
import { hangForm } from '../../formRig.js';
import { lowest } from '../../onFloor.js';
import { aFoot, legTo, many, nothing, strides } from '../../manyLegs.js';
import { monsterEvents } from '../../monsterDice.js';
import { CANDLE, CANDLE_U, TONGUE, candleCrawlerForm } from '../candleCrawlerForm.js';
import { makeCritter } from '../critter.js';
import { LOOKS, drip, edge, rise, scatter, tone } from '../looks.js';

/**
 * The Candle Crawler of Castle Sangrave (src/data/grandBestiary.js): how its pieces (src/entities/grand/candleCrawlerForm.js) are put together,
 * and how it goes. It is a spider under a candlestick, and it carries that as anyone would who has been told not to spill: the stick leans
 * after it, the candles nod after the stick, the flames stream after the candles and the garnets swing. It has three ways of going for a hunter:
 *
 *   bite     up on its hind legs, so that the seal on its belly is seen, and down with one knife and then the other
 *   pounce   all three flames dipped, and off the floor with them standing up behind it
 *   leap     the candlestick laid back, and brought down on whoever it is
 *
 * Left alone it draws its legs in under it and is a candlestick, with one look round to see whether that has been believed; or its shortest
 * candle goes out, and it bows the tall one over to light it again; or it polishes the stem; or holds its knives in its own flames. When it is
 * struck down it goes over on its back, the candles go out one after another, and what was in the last of them runs out over the floor.
 */
const { sin, cos, max, min, abs, exp, floor, hypot, PI, atan2 } = Math;
const TAU = PI * 2;
const U = CANDLE_U;
const L = LOOKS.candle;
const WAX = { hue: 0xf2e6cc, deep: 0xffc85a };
const SMOKE = 0x8c8698;
const fract = (v) => v - floor(v);
const _inv = new Matrix4();
const _o = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const [_a, _t, _v, _w, _p] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const [X, Z] = [new Vector3(1, 0, 0), new Vector3(0, 0, 1)];
const ONE = new Vector3(1, 1, 1);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

const LEG = Array.from({ length: 8 }, (_, i) => {
  const s = i % 2 ? -1 : 1;
  const n = i >> 1;
  const [[x, z], [a, b, c]] = [CANDLE.feet[n], CANDLE.hips[n]];
  return { s, n, x: x * s, z, hip: [a * s, b, c], round: atan2(x * s, z), set: (n + (s > 0 ? 0 : 1)) % 2 };
});
const BONES = [CANDLE.femur, CANDLE.tibia, CANDLE.claw];
const [PX, PY] = CANDLE.pan;
/** Its candles: the tall one, its left, its right. Which joint each is on, and where on that its wick ends. */
const WICKS = [['tall', 0, CANDLE.wax[0] + 0.2], ['armL', PX, PY + 2.6 + CANDLE.wax[1] + 0.2], ['armR', -PX, PY + 2.6 + CANDLE.wax[2] + 0.2]];
/** Its garnets: which pan each hangs from, and where. */
const DROPS = [...CANDLE.drops.stick.map((v) => ({ of: 'stick', n: 0, v })), ...[1, -1].flatMap((s) => CANDLE.drops.arm.map(([x, y, z]) => ({ of: s > 0 ? 'armL' : 'armR', n: s > 0 ? 1 : 2, v: [x * s, y, z] })))];

export function buildCandleCrawler() {
  const form = candleCrawlerForm();
  const fire = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const eyes = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { mat, joint } = hangForm(form, U, undefined, eyes);
  const order = (g) => { g.rotation.order = 'YXZ'; return g; };
  const sides = [1, -1];
  const mine = ([x, y, z], s) => [x * s, y, z];
  const root = joint({ add() {} }, [0, 0, 0], null);
  const body = order(joint(root, CANDLE.body, 'body'));
  const head = order(joint(body, CANDLE.head, 'head'));
  const lids = joint(head, CANDLE.lids, 'lids');
  const fangs = sides.map((s) => joint(head, mine(CANDLE.fang, s), s > 0 ? 'fangL' : 'fangR'));
  const palps = sides.map((s) => order(joint(head, mine(CANDLE.palp, s), s > 0 ? 'palpL' : 'palpR')));
  const stick = order(joint(body, CANDLE.stick, 'stick'));
  const [armL, armR] = sides.map((s) => order(joint(stick, mine(CANDLE.arm, s), s > 0 ? 'armL' : 'armR')));
  const tall = order(joint(stick, CANDLE.tall, 'tall'));
  const knives = sides.map(() => joint(root, [0, 0, 0], 'knife'));
  const bead = joint(root, [0, 2, 0], 'bead');
  const spill = joint(root, [0, 0, 0], 'spill');
  bead.visible = spill.visible = false;
  const [femur, tibia, claw] = [['femur', 8], ['tibia', 8], ['claw', 6]].map(([k, n]) => many(root, form, k, mat, fire, n)[0]);
  const [flames, tongues] = ['flame', 'tongue'].map((k) => many(root, form, k, mat, fire, 3)[0]);
  const drops = many(root, form, 'drop', mat, fire, DROPS.length)[0];
  const wisps = many(root, form, 'wisp', mat, fire, 3)[0];
  const model = {
    root, body, head, mat, fire, eyes, tris: form.tris, sown: { femur, tibia, claw, flames, tongues, drops, wisps },
    parts: { body, head, lids, fangs, palps, stick, armL, armR, tall, knives, bead, spill, strikers: [...knives.map((node) => ({ node, kind: 'blade' })), { node: tall, kind: 'blade' }], bust: stick, bustRoom: 1.7 },
    settle,
  };
  // A picture of it is taken as it is built.
  const still = { model, obj: root, still: true, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 20; i++) { poseCandleCrawler(still, 0.1, { t: 0 }); settle(still, 0.1); }
  for (const o of Object.values(model.sown)) o.computeBoundingBox();
  return model;
}

/* ------------------------------------------------------------ its blows ------------------------------------------------------------ */

/* What it does with itself, in units and radians: low, fwd, pitch (nose down), twist (to its left), roll; hp, hy (its head); lid (-1 wide, 1 shut); fang (how far
   its fangs are out); palp (up); sp, sr (the candlestick, forward and over to its right); bow (how far its candles nod forward); lift (its branches, up);
   burn (its flames, taller or lower); F, Fx, Fy, Fz, Fd (its knives: how much, where, and by how much its left is before its right); A, tuck (all its legs
   in the air); shake. */
const front = (Fx, Fy, Fz, Fd = 0) => ({ F: 1, Fx, Fy, Fz, Fd });
export const BLOWS = {
  bite: [
    [-0.55, {}],
    [-0.27, { low: -3, fwd: -5, pitch: -0.6, sp: 0.16, bow: -0.2, hp: 0.36, lid: -0.8, fang: 0.7, palp: 0.6, ...front(8, 30, 12) }, 'out'],
    [-0.09, { low: -4.4, fwd: -6.5, pitch: -0.76, sp: 0.24, bow: -0.3, hp: 0.44, lid: -1, fang: 1, palp: 1, burn: 0.3, shake: 0.5, ...front(7, 33, 9, 3) }],
    [0, { low: 0.6, fwd: 8, pitch: 0.06, twist: -0.14, sp: 0.24, bow: 0.4, hp: 0.1, lid: 0.3, fang: 0.9, palp: 1, burn: 0.5, ...front(3.4, 10, 28, 9) }, 'in'],
    [0.05, { low: 0.8, fwd: 9, pitch: 0.08, twist: -0.1, sp: 0.2, bow: 0.3, hp: 0.1, lid: 0.3, fang: 0.9, palp: 1, burn: 0.4, ...front(3.4, 11, 28, 6) }],
    [0.13, { low: 1.4, fwd: 11, pitch: 0.14, twist: 0.16, sp: 0.26, bow: 0.45, hp: 0.06, lid: 0.5, fang: 0.6, palp: 0.6, burn: 0.4, ...front(3.4, 9, 30, -9) }, 'in'],
    [0.32, { low: 1.4, fwd: 9, pitch: 0.12, sp: -0.1, hp: 0, fang: -0.2, lid: 0.2, ...front(6, 5, 27, 0) }],
    [0.7, {}],
  ],
  pounce: [
    [-0.55, {}],
    [-0.3, { low: 3, fwd: -3, pitch: 0.12, sp: 0.34, bow: 0.8, burn: -0.55, hp: -0.16, lid: 0.4, fang: 0.3 }, 'out'],
    [-0.13, { low: 3.8, fwd: -6, pitch: 0.16, sp: 0.5, bow: 1.05, burn: -0.72, hp: -0.2, lid: 0.6, fang: 0.5, shake: 1 }],
    [-0.07, { low: -9, fwd: 2, pitch: -0.4, sp: -0.4, bow: -0.5, lift: 0.3, burn: 0.9, hp: 0.1, lid: -1, fang: 1, palp: 1, A: 0.9 }, 'out'],
    [0, { low: -2.5, fwd: 16, pitch: 0.26, sp: 0.24, bow: 0.1, lift: 0.3, burn: 1, lid: -0.8, fang: 1, palp: 0.8, A: 0.4 }, 'in'],
    [0.1, { low: 2.8, fwd: 17, pitch: 0.16, sp: 0.5, bow: 0.6, lift: -0.1, burn: 0.3, hp: 0.1, lid: 0.7, fang: -0.25 }, 'out'],
    [0.3, { low: 1.6, fwd: 9, pitch: 0.04, sp: -0.12, bow: -0.1, fang: -0.1, lid: 0.2 }],
    [0.7, {}],
  ],
  leap: [
    [-0.55, {}],
    [-0.3, { low: -1, fwd: -4, pitch: -0.36, sp: -0.5, bow: -0.3, lift: 0.3, burn: 0.3, hp: 0.3, lid: 0.1, fang: 0.2 }, 'out'],
    [-0.11, { low: -2.4, fwd: -6, pitch: -0.48, sp: -0.76, bow: -0.5, lift: 0.4, burn: 0.7, hp: 0.4, lid: -0.4, fang: 0.4, shake: 0.7 }],
    [0, { low: -1.2, fwd: 10, pitch: 0.6, sp: 0.96, bow: 0.36, lift: -0.1, burn: 1, hp: -0.3, lid: 1, palp: 0.4 }, 'in'],
    [0.09, { low: -0.8, fwd: 11, pitch: 0.62, sp: 0.94, bow: 0.5, lift: -0.2, burn: 0.5, hp: -0.3, lid: 1, shake: 1 }],
    [0.28, { low: 0.6, fwd: 6, pitch: 0.12, sp: -0.16, bow: -0.3, burn: -0.3, lid: 0.3 }],
    [0.72, {}],
  ],
};

/* ------------------------------------------------------------ how it carries itself ------------------------------------------------------------ */

export const EVERY = 7;
/** What it does then, by its number; at 0 it only waits. */
export const [STANDS, LIGHTS, RUBS, WARMS] = [1, 2, 3, 4];
/** How many seconds there are from one drop of wax to the next, and off how many places round it they fall. */
const DROPS_IN = 3.1;
const FROM = [[-9.6, -5.2, -6.2], [4.6, -5.5, -10.4], [11.3, -5.2, 1], [-8.7, -4.6, 7.2]];

const bodyOf = (m) => (m.waxwork ||= {
  now: 0, does: 0, habit: 0, calm: 1, P: {}, whole: true, seen: 0, act: null, s: null, trod: 0,
  sp: { x: 0, v: 0 }, sr: { x: 0, v: 0 }, bow: { x: 0, v: 0 }, nose: { x: 0, v: 0 }, drop: { x: 0, v: 0 },
  // Of each candle: how much of a flame it has, how tall that is, which way it leans; and how its garnets hang.
  wick: WICKS.map(() => ({ at: new Vector3(), lit: 1, tall: 1, set: false, lean: [{ x: 0, v: 0 }, { x: 0, v: 0 }], hang: [{ x: 0, v: 0 }, { x: 0, v: 0 }], smoke: 0 })),
  feet: LEG.map(() => ({ ...aFoot(), want: 0, pole: new Vector3(0, 1, 0), way: new Vector3(0, 1, 0) })), lit: 1,
});
/** Foot `i` is wanted at `v`, that much of the way; its knee is thrown out towards (x, y, z), up if it is not said. */
const raise = (B, i, v, w, x = 0, y = 1, z = 0) => { const F = B.feet[i]; if (w > F.want) { F.want = w; F.to.copy(v); F.way.set(x, y, z); } };
/** Where a place (x, y, z) on it is, from the middle of it. */
const on = (b, v, x, y, z) => at(v, x, y, z).applyQuaternion(b.quaternion).add(b.position);
const wickAt = (model, i, v) => { const [k, x, y] = WICKS[i]; return at(v, x, y, 0).applyMatrix4(placeOf(model.parts[k], model.root, _o)); };

/** Its pose this frame. `act` the blow it is about, `s` seconds from its landing, `wind` how long it winds up. */
export function poseCandleCrawler(m, dt, { t, hk = 0, look = 0, act = null, s = null, wind = 0.55 }) {
  const { parts: p, eyes } = m.model;
  const B = bodyOf(m);
  // World 1's clock, if that is what drives it (src/entities/monsterDice.js clockPhase): it burns alike for whoever looks.
  B.now = m.lookPhase == null ? B.now + dt : t + (m.phase || 0);
  const T = B.now;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const keys = act && s != null ? BLOWS[act] : null;
  const P = keys ? poseAt(keys, s, wind, B.P) : B.P;
  if (!keys) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees.
  if (keys && (B.s == null || s < B.s - 0.3 || act !== B.act)) Object.assign(B, { whole: s < -0.3 * wind, seen: 0 });
  if (keys && !B.whole) { B.seen += dt; const k = ramp(0, 0.4, B.seen); for (const n in P) P[n] *= k; }
  Object.assign(B, { act: keys ? act : null, s: keys ? s : null });
  const add = (from, by) => { for (const k in from) P[k] = (P[k] || 0) + from[k] * by; };

  /* What it does while it waits. */
  const size = m.baseScale || 1;
  const [vx, vz] = [(m.avx || 0) / size, (m.avz || 0) / size];
  const speed = hypot(vx, vz);
  const ahead = vx * sin(m.yaw || 0) + vz * cos(m.yaw || 0);
  const aside = vx * cos(m.yaw || 0) - vz * sin(m.yaw || 0);
  const pace = ramp(0.06, 0.8, speed);
  const run = ramp(1.6, 4.4, speed);
  const yawing = clamp(m.yawRate || 0, -4, 4);
  const still = (1 - pace) * (1 - ramp(0.3, 0.9, abs(yawing)));
  const G = glance(m, t + 5, EVERY);
  const g = G.into;
  let habit = 0;
  if (calm && !m.still) {
    const way = floor(G.what * 0.999 * 5);
    if (way !== B.habit && B.does < 0.02) B.habit = way;
    habit = way && way === B.habit ? ramp(0.04, 0.12, g) * (1 - ramp(0.86, 0.95, g)) * still : 0;
  }
  B.does += (habit - B.does) * soon(dt, calm ? 8 : 16);
  const own = (n) => (B.habit === n && !keys ? B.does : 0);
  const [stands, lights, rubs, warms] = [STANDS, LIGHTS, RUBS, WARMS].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, calm ? 2 : 8);
  const breath = sin(T * 2.1);
  // As a candlestick: how far in its legs are, and the look round in the middle of it.
  const folds = stands * ramp(0.08, 0.2, g) * (1 - ramp(0.8, 0.88, g));
  const peeps = folds * ramp(0.46, 0.49, g) * (1 - ramp(0.63, 0.66, g));
  const peep = peeps * sin(ramp(0.5, 0.63, g) * TAU);
  // One candle bowed over to another: how far, and when that one is out.
  const bows = lights * ramp(0.4, 0.52, g) * (1 - ramp(0.64, 0.76, g));
  const out = lights * ramp(0.13, 0.15, g) * (1 - ramp(0.56, 0.6, g));
  const sees = lights * ramp(0.2, 0.26, g) * (1 - ramp(0.68, 0.76, g));
  const rubbing = rubs * ramp(0.12, 0.2, g) * (1 - ramp(0.78, 0.86, g));
  const stroke = sin(T * 7.5);
  const heats = warms * ramp(0.12, 0.2, g) * (1 - ramp(0.66, 0.72, g));
  const hones = warms * ramp(0.7, 0.75, g) * (1 - ramp(0.84, 0.88, g));
  add({ low: 0.6 + 0.35 * breath, pitch: -0.02 }, B.calm * still * (1 - folds));
  add({ low: 5.1, lid: 1 - 0.9 * peeps, hy: 0.62 * peep, hp: 0.06 - 0.12 * peeps, fang: -1.3 }, folds);
  add({ pitch: -0.05, hp: 0.5, hy: -0.44, lid: -0.8, palp: 0.5 }, sees);
  add({ sr: 0.1, bow: -0.05 }, bows);
  add({ low: 1.2, pitch: -0.05, hp: 0.1, lid: 0.5, sr: 0.03 * stroke, roll: 0.02 * stroke }, rubbing);
  add({ low: 0.4, pitch: -0.14, hp: 0.46, lid: 0.35, palp: 0.3 }, heats);
  add({ low: 0.6, pitch: -0.08, hp: 0.06, lid: 0.2, palp: 0.4 }, hones);
  // Struck, it is knocked back on its heels, and very nearly put out.
  if (hk > 0.01) add({ low: 1.6, fwd: -4, pitch: -0.16, sp: -0.34, bow: -0.5, burn: -1, lid: 1, fang: 0.8, palp: 1 }, hk);
  const v = (k) => P[k] || 0;

  /* Its body, slung between its knees. */
  const quick = soon(dt, keys ? 48 : 12);
  const lifts = [0, 0];
  for (const [i, F] of B.feet.entries()) if (F.u < 1) lifts[LEG[i].set] += sin(F.u * PI) / 4;
  const shiver = v('shake') * 0.014 * sin(T * 68);
  const nose = spring(B.nose, clamp(ahead * 0.03, -0.06, 0.1), 90, 9, dt);
  const b = p.body;
  const gives = spring(B.drop, 0.8 * (lifts[0] + lifts[1]), 220, 16, dt);
  const high = CANDLE.body[1] - v('low') + gives - 0.8 * run * (keys ? 0 : 1);
  b.position.x += (0.5 * sin(T * 0.8) * still * (1 - folds) * U - b.position.x) * quick;
  b.position.y += (high * U - b.position.y) * soon(dt, keys ? 48 : 20);
  b.position.z += ((v('fwd') + 1.2 * pace * (keys ? 0 : 1)) * U - b.position.z) * quick;
  ease(b, v('pitch') + nose + shiver, v('twist') + 0.05 * clamp(yawing, -2, 2), v('roll') + 0.05 * (lifts[0] - lifts[1]) - 0.04 * clamp(yawing, -2, 2) * pace + 0.012 * sin(T * 1.05) * still * (1 - folds), quick);

  /* The candlestick leans after it, and the candles after that. */
  const swings = (S, to, stiff, damp) => { if (!keys) return spring(S, to, stiff, damp, dt); S.v = 0; return (S.x += (to - S.x) * quick); };
  const sway = still * (1 - folds) * (1 - B.does * 0.6);
  p.stick.rotation.x = swings(B.sp, v('sp') - 0.11 * run - 0.03 * clamp(ahead, -4, 4) + 0.02 * sin(T * 1.3) * sway, 70, 6) + 0.4 * nose;
  p.stick.rotation.z = swings(B.sr, v('sr') + 0.09 * clamp(yawing, -2.4, 2.4) - 0.1 * (lifts[0] - lifts[1]) + 0.03 * clamp(aside, -3, 3) + 0.03 * sin(T * 0.93 + 0.8) * sway, 70, 6);
  const nod = swings(B.bow, v('bow') - 0.05 * run + 0.02 * sin(T * 1.3 - 0.7) * sway, 46, 4.4);
  ease(p.tall, nod * 0.7, 0, 1.22 * bows + 0.4 * p.stick.rotation.z * (1 - bows), keys ? 1 : soon(dt, 20));
  ease(p.armL, nod * 0.6, -0.16 * nod, 0.25 * v('lift') + 0.24 * p.stick.rotation.z, keys ? 1 : soon(dt, 20));
  ease(p.armR, nod * 0.6, 0.16 * nod, -0.25 * v('lift') - 0.33 * bows + 0.24 * p.stick.rotation.z, keys ? 1 : soon(dt, 20));

  /* Its head. */
  const free = (1 - B.does) * (1 - stands);
  const glances = calm ? G.yaw * 0.55 * free : clamp(look, -0.6, 0.6);
  ease(p.head, v('hp') - (keys ? 0 : v('pitch') * 0.6) + (calm ? 0.12 * G.high * still * free : 0) - 0.5 * nose, v('hy') + glances * (keys ? 0.3 : 1), (calm ? 0.2 * G.tilt * free * still : 0) - 0.22 * sees + 0.14 * hk, soon(dt, keys ? 44 : 9));
  const blink = fract(T * 0.27) < 0.045 ? sin((fract(T * 0.27) / 0.045) * PI) : 0;
  const lid = clamp(max(v('lid') + (calm ? 0 : 0.3) * (keys ? 0 : 1), 2 * blink - 1), -1, 1);
  p.lids.rotation.x += (-0.66 + (lid > 0 ? 1.5 : 0.7) * lid - p.lids.rotation.x) * soon(dt, 26);
  // It works its fangs a little, one and then the other, and feels about with what it has beside them.
  p.fangs.forEach((f, i) => ease(f, -0.95 * v('fang') - 0.12 * max(0, sin(T * 1.9 + i * PI)) ** 3 * (keys ? 0 : 1 - folds) - (keys || calm ? 0 : 0.2 + 0.2 * max(0, sin(T * 9 + i * PI))), 0, 0, soon(dt, keys ? 80 : 16)));
  p.palps.forEach((f, i) => { const q = i ? -1 : 1; const wipes = (1 - folds) * (keys ? 0 : 1); ease(f, -0.9 * v('palp') - 0.8 * folds + 0.2 * wipes * sin(T * 3.1 + i * 2.2), q * (0.1 - 0.5 * folds + 0.2 * wipes * sin(T * 1.7 + i * 2.8)), 0, soon(dt, 14)); });

  /* No part of it goes through the floor. */
  if (keys || hk > 0.05 || folds > 0.05) b.position.y += max(0, sinks(m.model) + 0.1 * U);

  /* Which of its feet are not for standing on. */
  b.updateMatrix();
  for (const F of B.feet) F.want = 0;
  if (v('F') > 0.02) {
    const w = v('F');
    for (const i of [0, 1]) { const { s: side } = LEG[i]; raise(B, i, at(_t, (side * v('Fx')) / w, v('Fy') / w + 1.2 * v('shake') * sin(T * 24 + i * 2), (v('Fz') + side * v('Fd')) / w), min(1, w), side * 0.5, 1, 0.1); }
  }
  if (v('A') > 0.02) {
    const [A, tuck] = [v('A'), v('tuck')];
    for (const [i, { s: side, x, z, n }] of LEG.entries()) raise(B, i, on(b, _t, lerp(x * 0.92, side * 8, tuck), -8 + (n < 2 ? 4 : -1), lerp(z * 1.2 + (n < 2 ? 8 : -6), z * 0.6, tuck)), min(1, A * 1.4));
  }
  if (folds > 0.01) for (const [i, { s: side, round }] of LEG.entries()) {
    // Laid round the foot of it, one after the other, like the iron of a stand.
    const a = round + side * 0.62;
    raise(B, i, at(_t, 13.4 * sin(a), 1.7, 13.4 * cos(a)), folds, side * -cos(round) * 0.2 + sin(round), 0.2, side * sin(round) * 0.2 + cos(round));
  }
  if (rubbing > 0.01) for (const i of [2, 3]) {
    // Up the stem of it and down, one as the other.
    const { s: side } = LEG[i];
    raise(B, i, _t.set(side * 1.5 * U, (5.4 + 2.6 * side * stroke) * U, 0.9 * U).applyMatrix4(placeOf(p.stick, m.model.root, _o)), rubbing, side, 0.1, 0.3);
  }
  if (heats > 0.01) for (const i of [0, 1]) {
    // The blade of each in the flame on its own side, and turned there.
    const { s: side } = LEG[i];
    raise(B, i, wickAt(m.model, 1 + i, _t).add(at(_a, side * (0.4 + 0.5 * sin(T * 1.6 + i)), 2.6 + 0.8 * sin(T * 1.1 + i * 2), 0.7)), heats, side * 0.7, 0.3, 1);
  }
  if (hones > 0.01) for (const i of [0, 1]) {
    // One along the other, in front of its face.
    const { s: side } = LEG[i];
    const k = side * sin(T * 11);
    raise(B, i, at(_t, side * -1.2, 15 + 2.4 * k, 25 + 1.8 * k), hones, side, 0.6, 0);
  }
  for (const F of B.feet) {
    F.up += (F.want - F.up) * soon(dt, keys ? 42 : 12);
    // Its knee goes over to that side only once the foot is well on its way: until then it is over the floor.
    F.pole.set(0, 1, 0).lerp(F.way, F.up * F.up);
  }

  /* Its flames, and its eyes, that burn up as it comes. */
  B.wick.forEach((W, i) => {
    const gone = i === 2 ? out : 0;
    W.lit += (1 - gone - W.lit) * soon(dt, gone > 0.5 ? 22 : 16);
    if (gone > 0.5) W.smoke = min(1, W.smoke + dt / 1.7); else if (W.lit > 0.6) W.smoke = 0;
    const flick = (1 - 0.9 * folds) * (0.09 * sin(T * (9 + i * 1.3) + i * 2.1) + 0.06 * sin(T * 23 + i * 5));
    const flares = i === 2 ? lights * exp(-(((g - 0.62) / 0.03) ** 2)) * 0.8 : 0;
    W.tall += (1 + flick + 0.62 * v('burn') + 0.16 * run + flares + 0.2 * heats * (i ? sin(T * 13 + i) : 0) - W.tall) * soon(dt, keys || hk > 0.05 ? 40 : 22);
  });
  const hot = keys && s < 0 ? clamp(1 + s / wind, 0, 1) : 0;
  B.lit += (0.86 + 0.06 * sin(T * 2.3) + 0.34 * hot + 0.2 * (1 - B.calm) - B.lit) * soon(dt, 14);
  eyes.color.setScalar(B.lit);
  falls(m, B, T, still * B.calm * (1 - stands));
}

/** Now and then a drop of wax gathers at the end of what has run down it, and falls. */
function falls(m, B, T, quiet) {
  const { bead, body } = m.model.parts;
  const k = T / DROPS_IN + 0.37;
  const u = fract(k) * DROPS_IN;
  const from = FROM[floor(k) % FROM.length] || FROM[0];
  bead.visible = quiet > 0.6 && u < 2.2 && !m.still;
  if (!bead.visible) return;
  on(body, _t, ...from);
  const down = max(0, u - 1.1);
  const y = _t.y - 0.5 * 9 * down * down;
  const lies = y < 0.5 * U;
  bead.position.set(_t.x, max(0.5 * U, y), _t.z);
  const flat = lies ? ramp(0, 0.1, down - Math.sqrt(max(0, (2 * _t.y) / 9))) : 0;
  const n = smooth(clamp(u / 1, 0, 1)) * (1 - ramp(1.9, 2.2, u));
  bead.scale.set(max(0.01, n * (1 + flat)), max(0.01, n * (1 - 0.65 * flat)), max(0.01, n * (1 + flat)));
}

/** Once everything else about it is known, and where it is: its feet, and what of it goes its own way. */
export function settle(m, dt) {
  const { root } = m.model;
  const B = bodyOf(m);
  B.trod += strides(m, dt, B.feet, LEG, { unit: U, reach: 8, short: 3, rest: 1.2, high: 4.8, secs: [0.055, 0.16], loose: (F) => F.up > 0.6 });
  root.updateWorldMatrix(true, false);
  _inv.copy(root.matrixWorld).invert();
  B.feet.forEach((F, i) => {
    if (F.up > 0.002) F.now.lerp(F.to, smooth(clamp(F.up, 0, 1)));
    limb(m, i, F.now, F.pole);
  });
  m.model.sown.femur.instanceMatrix.needsUpdate = m.model.sown.tibia.instanceMatrix.needsUpdate = m.model.sown.claw.instanceMatrix.needsUpdate = true;
  burns(m, dt, B);
}
/** One of its legs, from under the dish to `foot`; its knee out towards `pole`. The first of either side has a knife to the end of it. */
function limb(m, i, foot, pole) {
  const { sown: { femur, tibia, claw }, parts: { body, knives } } = m.model;
  on(body, _a, ...LEG[i].hip);
  // A point leans, and has some thickness to it: it is this much up for its edge to be on the floor.
  legTo(_a, _w.copy(foot).setY(foot.y + 0.3 * U), BONES, U, LEG[i].s, (n, where, turned) => {
    if (n === 2 && i < 2) { knives[i].position.copy(where); knives[i].quaternion.copy(turned); return; }
    (n ? (n === 1 ? tibia : claw) : femur).setMatrixAt(n === 2 ? i - 2 : i, _o.compose(where, turned, ONE));
  }, { arch: 2.6, most: 1.3, pole });
}
/** Its flames stream after its candles, and its garnets swing after the pans they hang from. */
function burns(m, dt, B, end = null) {
  const { root, sown: { flames, tongues, drops, wisps }, parts: p } = m.model;
  const size = m.baseScale || 1;
  const [c, s] = [cos(m.yaw || 0), sin(m.yaw || 0)];
  const [gx, gz] = [((m.avx || 0) * c - (m.avz || 0) * s) / size, ((m.avx || 0) * s + (m.avz || 0) * c) / size];
  B.wick.forEach((W, i) => {
    wickAt(m.model, i, _v);
    // How it goes through the air, in metres a second as it sees them.
    const k = W.set && dt > 0 ? 1 / dt : 0;
    const [vx, vz, vy] = [clamp(gx + (_v.x - W.at.x) * k, -9, 9), clamp(gz + (_v.z - W.at.z) * k, -9, 9), clamp((_v.y - W.at.y) * k, -6, 6)];
    W.at.copy(_v);
    W.set = true;
    // A flame is thin: it is where the air takes it, almost at once. A garnet has some weight to it, and goes on swinging.
    const lx = spring(W.lean[0], clamp(-vz * 0.16, -1.15, 1.15), 260, 20, dt);
    const lz = spring(W.lean[1], clamp(vx * 0.16, -1.15, 1.15), 260, 20, dt);
    const hx = spring(W.hang[0], clamp(vz * 0.13, -0.7, 0.7), 70, 3.6, dt);
    const hz = spring(W.hang[1], clamp(-vx * 0.13, -0.7, 0.7), 70, 3.6, dt);
    const T = B.now + i * 1.7;
    const wide = max(1e-3, W.lit * (0.92 + 0.1 * min(1.6, W.tall)));
    const high = max(1e-3, W.lit * clamp(W.tall - 0.06 * vy, 0.3, 2));
    _q.setFromAxisAngle(X, lx * 0.7).multiply(_r.setFromAxisAngle(Z, lz * 0.7 + 0.04 * sin(T * 4.3)));
    if (W.lit < 0.02) { flames.setMatrixAt(i, nothing); tongues.setMatrixAt(i, nothing); } else {
      flames.setMatrixAt(i, _o.compose(_v, _q, _w.set(wide, high, wide)));
      // The tongue of it goes on from the top of that, and licks.
      _p.set(0, TONGUE * U * high, 0).applyQuaternion(_q).add(_v);
      _q.multiply(_r.setFromAxisAngle(X, lx * 0.7 + 0.14 * sin(T * 6.1))).multiply(_r.setFromAxisAngle(Z, lz * 0.7 + 0.16 * sin(T * 7.7 + 1)));
      tongues.setMatrixAt(i, _o.compose(_p, _q, _w.set(wide, high * (1 + 0.2 * sin(T * 11)), wide)));
    }
    const u = W.smoke;
    if (u > 0.01 && u < 0.999) wisps.setMatrixAt(i, _o.compose(_v, _q.setFromAxisAngle(X, 0.1 * sin(T)).multiply(_r.setFromAxisAngle(Z, 0.12 * sin(T * 1.7))), _w.set(0.5 + 1.1 * u, smooth(clamp(u * 2.6, 0, 1)) * (0.7 + 0.5 * u), 0.5 + 1.1 * u).multiplyScalar(max(1e-3, 1 - ramp(0.62, 1, u))))); else wisps.setMatrixAt(i, nothing);
    DROPS.forEach((D, n) => {
      if (D.n !== i) return;
      at(_t, ...D.v).applyMatrix4(placeOf(p[D.of], root, _o));
      if (end) _t.y = max(_t.y, 0.4 * U);
      const a = 0.05 * sin(T * 2.4 + n * 1.9);
      drops.setMatrixAt(n, _o.compose(_t, _q.setFromAxisAngle(X, hx + a + (end ? end * 1.3 : 0)).multiply(_r.setFromAxisAngle(Z, hz + 0.05 * sin(T * 2.1 + n * 2.6))), ONE));
    });
  });
  for (const o of [flames, tongues, drops, wisps]) o.instanceMatrix.needsUpdate = true;
}
/** How far the lowest of it, but for its legs, is under the floor; under 0, over it. */
const sinks = ({ root, parts: { body, head, fangs, palps, armL, armR, tall } }) => -lowest(root, [body, head, ...fangs, ...palps, armL, armR, tall]);

/* ------------------------------------------------------------ its end ------------------------------------------------------------ */

/** When, in seconds: it is thrown over, and lies on its back; its left candle, its right, the tall one is out; and there is no more of it. */
export const DONE = { up: 0.24, over: 0.62, out: [1.95, 0.72, 0.34], shut: 2.1, gone: 2.6, dust: 0.6 };
/** So far over it lies: on the rim of its foot, and the edge of the pan at the other end of it. */
const LIES = -(PI / 2 + 0.44);

/** It lies on its back, `u` seconds after it was struck down, turned a little to `side`. */
export function finishes(m, dt, u, side) {
  const { root, parts: p, mat, eyes, sown } = m.model;
  const B = bodyOf(m);
  const D = (B.end ||= { feet: B.feet.map((F) => F.now.clone()) });
  B.now += dt;
  const k = soon(dt, 20);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const flung = ramp(0, 0.16, u);
  const over = ramp(0.08, DONE.over, u);
  // It comes down on the pan, and rocks on the edge of its foot from one side to the other, less each time.
  const land = u > DONE.over ? exp(-(u - DONE.over) * 5) : 0;
  const rocks = u > DONE.over ? exp(-(u - DONE.over) * 1.9) * sin((u - DONE.over) * 6.4) : 0;
  const b = p.body;
  b.position.x += (0 - b.position.x) * k;
  b.position.z += (0 - b.position.z) * k;
  b.rotation.set(LIES * over + 0.09 * land * sin((u - DONE.over) * 26), 0, side * (0.5 * sin(over * PI) + 0.22 * rocks));
  p.stick.rotation.set(-0.12 * land * cos((u - DONE.over) * 24), 0, 0);
  // The tall one was soft already: it goes on bending until the end of it is on the floor.
  const soft = ramp(DONE.over, 1.7, u);
  p.tall.rotation.set(0.3 * flung * (1 - over) - 0.2 * land + 0.34 * soft, 0, side * 0.22 * soft);
  p.armL.rotation.set(0.2 * flung - 0.34 * over - 0.3 * land, 0, 0.1 * rocks);
  p.armR.rotation.set(0.2 * flung - 0.34 * over - 0.26 * land, 0, 0.1 * rocks);
  b.position.y = -40 * U;
  const lies = sinks(m.model) - 40 * U;
  b.position.y = max(lies, lerp((CANDLE.body[1] + 7 * flung + 7 * sin(over * PI)) * U, lies, ramp(0.5, 1, over)));
  b.updateMatrix();
  const limp = ramp(1, 2, u);
  const left = 1 - ramp(0.5, 1.9, u);
  ease(p.head, -0.4 * flung * (1 - over) + 0.3 * limp + 0.12 * left * sin(u * 21), 0.3 * left * sin(u * 8), 0, k);
  ease(p.lids, -1.3 + 2.2 * ramp(DONE.shut - 0.3, DONE.shut, u), 0, 0, k);
  p.fangs.forEach((f, i) => ease(f, -0.9 * left * abs(sin(u * 13 + i)) - 0.2 * limp, 0, 0, k));
  p.palps.forEach((f, i) => ease(f, -0.5 * left * sin(u * 17 + i * 2) + 0.7 * limp, (i ? -1 : 1) * -0.4 * limp, 0, k));
  p.bead.visible = false;
  B.feet.forEach((F, i) => {
    const { s, x, z, n } = LEG[i];
    const goes = ramp(0.04, 0.32, u);
    // They go on walking, on nothing; and then they shut, as a spider's do.
    const folds = ramp(1.05 + 0.05 * ((i * 5) % 8), 1.75 + 0.05 * ((i * 3) % 8), u);
    const a = u * 16 + LEG[i].set * PI + n * 0.7;
    on(b, _t, lerp(x * 0.9 + s * 1.4 * left * cos(a), s * (2.4 + 0.5 * n), folds), lerp(-13 - 3 * left * max(0, cos(a)), -11.6 - 0.7 * (n % 2), folds), lerp(z + 5 * left * sin(a), z * 0.3, folds));
    F.now.copy(D.feet[i]).lerp(_t, goes);
    // Its knees are out from under it, whichever way that is now.
    _w.set(s * (0.6 + 0.4 * folds), 0.5 * (1 - folds), LEG[i].z * 0.03).applyQuaternion(b.quaternion);
    _w.y = max(_w.y, 0.45 * over);
    F.pole.lerp(_w, soon(dt, 16));
    F.now.y = max(F.now.y, (0.5 + 1.6 * over) * U);
    limb(m, i, F.now, F.pole);
  });
  for (const o of [sown.femur, sown.tibia, sown.claw]) o.instanceMatrix.needsUpdate = true;
  B.wick.forEach((W, i) => {
    const when = DONE.out[i];
    const out = u > when;
    // The last of them starts up twice before it goes.
    const starts = i ? 1 : 1 - 0.75 * ramp(when - 0.8, when - 0.1, u) + 0.55 * max(0, sin((u - when) * 11)) * ramp(when - 0.7, when - 0.4, u);
    W.lit += ((out ? 0 : 1) - W.lit) * soon(dt, 24);
    W.tall += ((out ? 0.2 : starts * (1 - 0.35 * flung) + 0.05 * sin(u * 31)) - W.tall) * soon(dt, 26);
    if (out) W.smoke = min(1, W.smoke + dt / 1.1);
  });
  burns(m, dt, B, over);
  // What was in the last of them runs out over the floor.
  const runs = ramp(DONE.over + 0.1, 2, u);
  p.spill.visible = runs > 0.01;
  p.spill.position.set(B.wick[0].at.x, 0, B.wick[0].at.z);
  p.spill.rotation.y = side * 0.6;
  p.spill.scale.set(max(0.01, runs), max(0.01, 0.5 + 0.5 * runs), max(0.01, runs));
  eyes.color.setScalar(max(0.05, (0.9 + 0.2 * left) * (1 - ramp(DONE.shut - 0.1, DONE.shut + 0.2, u))));
  mat.emissive.setRGB(0, 0, 0);
}

function dead(m, dt, { u, side, bs, dissolve, fl }) {
  const o = m.obj;
  const g = m.game;
  o.scale.setScalar(bs);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  if (!m.waxwork) poseCandleCrawler(m, dt, { t: 0 });
  // Nothing of it goes anywhere now but by itself.
  m.avx = m.avz = 0;
  finishes(m, dt, u, side || 1);
  o.rotation.y = m.yaw + (side || 1) * 0.5 * ramp(0.05, DONE.over, u);
  const once = (name, when, act) => {
    if (u < when || fl[name]) return;
    fl[name] = true;
    try { act(); } catch { /* node tests stub fx */ }
  };
  const wick = (i) => bodyOf(m).wick[i].at.clone().applyMatrix4(o.matrixWorld);
  once('candleHit', 0.02, () => { tone(g, 1300, 0.3, 'triangle', 0.07, -500); scatter(g, m.x, m.y + 1, m.z, [L.hi, L.hue, WAX.hue], 14, 4.4, 0.07, 0.7, 8, 3); });
  once('candleFell', DONE.over - 0.03, () => { g.fx.dust(m.x, m.y, m.z, 7, 1.7, L.dust); tone(g, 880, 0.5, 'triangle', 0.09, -120); tone(g, 1760, 0.3, 'triangle', 0.05, -200); scatter(g, m.x, m.y + 0.2, m.z, [WAX.hue, 0xd8c8a0], 10, 3, 0.07, 0.7, 9, 2.4); });
  for (const i of [2, 1, 0]) once(`candleOut${i}`, DONE.out[i], () => { const q = wick(i); tone(g, 420, 0.22, 'sawtooth', 0.02, -300); for (let n = 0; n < 5; n++) g.fx.emit(q.x, q.y + 0.05 * n, q.z, 0, 0.7 + 0.1 * n, 0, SMOKE, 0.09, 0.9, -0.4); });
  m.lasts = DONE.gone + DONE.dust + 0.3;
  const gone = dissolve(DONE.gone, DONE.dust, [WAX.hue, ...L.chips], 5);
  o.scale.setScalar(bs * (1 - min(1, gone * gone)));
}

/* ------------------------------------------------------------ what the game calls ------------------------------------------------------------ */

export default makeCritter('candlecrawler', {
  look: L,
  build: buildCandleCrawler,
  height: 2.2,
  flare: [0.45, 0.16, 0.06],
  third: 'leap',
  pose(p, i, m) {
    poseCandleCrawler(m, i.dt, { t: i.t, hk: i.hk, look: i.look, act: i.atk, s: i.at, wind: i.wind });
  },
  dead,
  live(m, i) {
    if (i.at === null) return;
    if (i.at < 0) { drip(m, WAX, i.point(0.45, 1.1), { rate: 14, r: 0.5, size: 0.07, key: 'tallow' }); return; }
    // Sparks go up out of its flames as it comes.
    if (i.at > 0.16) return;
    const W = bodyOf(m).wick;
    for (const { R } of monsterEvents(m, 'embers', 70)) {
      const q = _p.copy(W[floor(R() * 2.99)].at).applyMatrix4(m.model.root.matrixWorld);
      m.game.fx.emit(q.x, q.y + 0.1, q.z, (R() - 0.5) * 2, 1 + 2 * R(), (R() - 0.5) * 2, R() < 0.5 ? L.hi : L.hue, 0.05, 0.5, 1);
    }
  },
  land: {
    bite(m, { g, yaw, point }) {
      const q = point(1.5, 0.55);
      edge(g, L, q.x, q.y, q.z, yaw + 0.3, 1.2, { sweep: 1.1, thick: 0.3, life: 0.16 });
      scatter(g, q.x, q.y, q.z, [0xffffff, L.hi, 0xd8dcea], 9, 3.8, 0.06, 0.45, 8, 2);
    },
    pounce(m, { g, point }) {
      const q = point(1.2, 0.2);
      g.vfx.ring(q.x, m.y + 0.1, q.z, { color: L.hue, r0: 0.2, r1: 1.7, life: 0.3, thick: 0.3 });
      scatter(g, q.x, q.y + 0.4, q.z, [L.hi, L.hue, WAX.hue], 14, 4.4, 0.08, 0.7, 8, 3);
      rise(m, L, q, { rate: 60, r: 0.6, up: 1.8, size: 0.1, life: 0.5, key: 'flare' });
    },
    leap(m, { g, point }) {
      const q = point(1.7, 0.5);
      g.vfx.ring(q.x, q.y, q.z, { color: L.hi, r0: 0.15, r1: 1.3, life: 0.24, thick: 0.35 });
      scatter(g, q.x, q.y, q.z, [L.hi, L.hue, 0xffffff, WAX.hue], 22, 5, 0.08, 0.7, 8, 3.2);
      rise(m, L, q, { rate: 80, r: 0.5, up: 2.2, size: 0.1, life: 0.5, key: 'flare' });
    },
  },
  tones: { wind: [700, 0.3, 'triangle', 0.05, -260], bite: [1500, 0.05, 'triangle', 0.08, -900], pounce: [240, 0.2, 'sawtooth', 0.05, 160], leap: [980, 0.34, 'triangle', 0.09, -140], fall: [500, 0.6, 'triangle', 0.08, -380] },
});
