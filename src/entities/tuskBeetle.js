import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { BEETLE, tuskBeetleForm } from './tuskBeetleForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, ownPhase } from './monsterDice.js';
import { DUR, FX } from './tuskbeetleAI.js';

/**
 * The Tusk Beetle: how its pieces (src/entities/tuskBeetleForm.js) hang together, and how it goes. It walks on two sets of
 * three legs, turn and turn about, each foot planted where it falls. It gores: the head goes down to the sand and the tusks
 * come up through whatever is there. It hooks: the whole of it swings round behind one tusk. Or it rams: the wing cases fly
 * open, the wings roar, and they throw it forward. Left alone it smells the air with its fans spread, cleans a feeler,
 * digs, or shakes its wings out and folds them away. Struck down it is thrown on its back, and spins there on its own
 * wings until they stop.
 */
const U = 0.05;
/** How much bigger than its model it is drawn. */
export const TUSKBEETLE_SCALE = 1.3;
const { sin, cos, max, min, PI, atan2, abs, exp } = Math;
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
/** Its wings are thin enough to see through. */
const GLASS = toonMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false });
const NEVER = { test: () => false };
const AT_IT = /wind|tusk|attack|recover/;

/** For one in harness: `form` is what it is carved as, `feet` what is its own about its steps (footfall.js), and with `swivels` its hips turn to where each foot is now, as one that goes so fast needs. */
export function buildTuskBeetle(form = tuskBeetleForm(), { swivels = false, ...feet } = {}) {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true });
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const at = (id, from, side = 1) => BEETLE[id].map((v, i) => (v - (from ? BEETLE[from][i] : 0)) * (i ? 1 : side));
  const pairOf = (parent, id, from) => [1, -1].map((side) => Object.assign(joint(parent, at(id, from, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const body = joint(root, at('body'), 'body');
  const belly = joint(body, at('belly', 'body'), 'belly');
  const chest = joint(body, at('chest', 'body'), 'chest');
  const head = joint(chest, at('head', 'chest'), 'head');
  const tusks = pairOf(head, 'tusk', 'head');
  const feelers = pairOf(head, 'feeler', 'head');
  const fans = feelers.map((f) => joint(f, at('fan', 'feeler', f.side), f.side > 0 ? 'fanL' : 'fanR'));
  const cases = pairOf(body, 'case', 'body');
  const wings = pairOf(body, 'wing', 'body');
  for (const w of wings) w.children.forEach((o) => { o.material = GLASS; });
  // A case is thrown out to its side and tipped up behind; a wing is drawn out from under it and beats about the length of the beetle.
  for (const c of cases) c.rotation.order = 'YXZ';
  for (const w of wings) w.rotation.order = 'ZYX';
  const on = { body, chest };
  const legs = BEETLE.legs.flatMap((l, i) => [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    // The hip turns to face the foot, the leg bends in the one plane beyond it, and the foot lies out along the ground.
    const coxa = joint(on[l.on], l.hip.map((v, k) => (k ? v - BEETLE[l.on][k] : v * side)));
    coxa.rotation.y = side * l.out;
    const hip = joint(coxa, [0, 0, 0], `femur${s}${i}`);
    const knee = joint(hip, [0, -l.upper, 0], `shin${s}${i}`);
    const foot = joint(knee, [0, -l.lower, 0]);
    const toe = joint(foot, [0, 0, 0], `foot${s}${i}`);
    const sole = BEETLE.sole * U;
    return { coxa, hip, knee, foot, toe, bend: 1, wide: 1.5, sole, toe0: 0, rest: [side * (l.hip[0] + sin(l.out) * l.stand), l.hip[2] + cos(l.out) * l.stand] };
  }));
  const model = {
    root, body, mat, joint, tris: form.tris,
    parts: {
      body, belly, chest, head, tusks, feelers, fans, cases, wings, fire, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), toes: legs.map((l) => l.toe),
      strikers: tusks.map((node) => ({ node, kind: 'claw' })),
    },
  };
  giveFeet(model, { legs: legs.map((l) => ({ ...l, swivel: swivels ? l.coxa : null, toes: null, toe: 0.02, heel: 0.02 })), lift: 0.36, soft: 0.02, stride: 0.86, stay: [0.66, 0.56], heels: false, roll: 0, busy: AT_IT, air: NEVER, ...feet });
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, BEETLE.sole * U, legs[i].rest[1] * U);
    plant(model, i);
  });
  carry(model, { open: 0, spread: 0, flap: 0, tusk: 0 });
  return model;
}

/** The turning of all that `g` hangs from, up to the root. */
function turned(g, out) {
  out.identity();
  for (let j = g; j.parent; j = j.parent) out.premultiply(j.quaternion);
  return out;
}
/** Puts a foot (x, y, z) metres from where it rests: the hip turned to face it, and the foot lying the way the leg goes. */
export function plant(model, i, x = 0, y = 0, z = 0, to = null) {
  const L = model.walk.legs[i];
  const hip = model.parts.hips[i];
  _m.identity();
  for (let j = hip.parent; j && j !== model.root; j = j.parent) {
    j.updateMatrix();
    _m.premultiply(j.matrix);
  }
  const [fx, fz] = to || [L.rest.x + x, L.rest.z + z];
  _v.set(fx, L.rest.y + y, fz).applyMatrix4(_m.invert()).sub(hip.position);
  hip.rotation.y = atan2(_v.x, _v.z);
  poseFoot(model, i, x, y, z);
  // Level, facing as the beetle does; its toes turned out as the leg is.
  L.foot.quaternion.copy(turned(L.knee, _q).invert());
  model.parts.toes[i].rotation.y = hip.rotation.y;
}

/** Its wing cases and wings, `open` 0 to 1 and the wings `spread` 0 to 1 at `flap` of their beat; its tusks opened by `tusk`. */
export function carry(model, { open, spread, flap, tusk, buzz = 0 }) {
  const p = model.parts;
  for (const c of p.cases) {
    c.rotation.set(open * 0.78, -c.side * open * 0.82, -c.side * open * 0.34);
    c.position.y = (BEETLE.case[1] - BEETLE.body[1] + open * 0.8) * U;
  }
  for (const w of p.wings) {
    w.visible = spread > 0.02;
    w.rotation.set(0, -w.side * spread * 1.3, w.side * (0.34 * spread + flap * (0.3 + 0.3 * buzz)));
    w.scale.set(lerp(0.8, 1.15, spread), 1, lerp(0.9, 1.4, spread));
  }
  for (const t of p.tusks) t.rotation.y = t.side * tusk;
}

/* What it does with its body in a blow: low, fwd (metres), pitch (nose down), neck and nod (the shield's and the head's own),
   yaw, turn (the head's own), roll (all to its left, or to the tusk it hooks with), tusk (apart), open and buzz (wing cases and wings), worry. */
const GORE = [
  [-0.55, {}],
  [-0.3, { low: 0.4, fwd: -0.1, pitch: 0.13, neck: -0.06, nod: -0.02, tusk: 0.3, feel: -1 }, 'out'],
  [-0.12, { low: 0.44, fwd: -0.16, pitch: 0.15, neck: -0.08, nod: -0.04, tusk: 0.42, quiver: 1, feel: -1 }],
  [0, { low: 0.3, fwd: 0.14, pitch: 0.06, neck: -0.06, nod: -0.02, tusk: 0.24, feel: -1 }, 'in'],
  [0.1, { fwd: 0.16, pitch: -0.24, neck: -0.24, nod: -0.4, tusk: -0.12, feel: -1 }, 'out'],
  [0.34, { fwd: 0.1, pitch: -0.18, neck: -0.18, nod: -0.3, tusk: -0.16, worry: 1, feel: -0.6 }],
  [0.6, { low: 0.1 }, 'out'],
  [0.95, {}],
];
const HOOK = [
  [-0.55, {}],
  [-0.3, { low: 0.4, fwd: -0.04, yaw: 0.36, turn: 0.4, roll: 0.12, nod: 0, tusk: 0.34, feel: -0.6 }, 'out'],
  [-0.12, { low: 0.42, fwd: -0.08, yaw: 0.46, turn: 0.56, roll: 0.16, nod: 0, tusk: 0.44, quiver: 1, feel: -0.8 }],
  [0, { low: 0.3, fwd: 0.1, yaw: -0.08, turn: -0.12, roll: -0.04, nod: 0, tusk: 0.34, feel: -1 }, 'in'],
  [0.1, { low: 0.24, fwd: 0.1, yaw: -0.42, turn: -0.6, roll: -0.18, nod: -0.18, tusk: 0.14, feel: -1 }, 'out'],
  [0.32, { low: 0.24, fwd: 0.06, yaw: -0.34, turn: -0.42, roll: -0.1, nod: -0.1, feel: -0.5 }],
  [0.6, { low: 0.1 }, 'out'],
  [0.95, {}],
];
const RAM = [
  [-0.55, {}],
  [-0.4, { low: 0.5, fwd: -0.08, pitch: 0.02, nod: 0, open: 0.4, tusk: 0.2 }, 'out'],
  [-0.24, { low: 0.2, fwd: -0.18, pitch: -0.2, neck: -0.08, nod: 0.12, open: 1.08, buzz: 0.8, tusk: 0.3, feel: -0.6 }, 'out'],
  [-0.1, { low: 0.24, fwd: -0.24, pitch: -0.24, neck: -0.06, nod: 0.2, open: 1, buzz: 1, tusk: 0.3, feel: -1 }],
  [0, { low: 0.26, fwd: 0.3, pitch: 0.08, neck: -0.02, nod: 0, open: 0.94, buzz: 1, tusk: 0.12, feel: -1 }, 'in'],
  [0.12, { low: 0.28, fwd: 0.34, pitch: 0.05, neck: -0.1, nod: -0.2, open: 0.9, buzz: 1, feel: -1 }, 'out'],
  [0.4, { low: 0.24, fwd: 0.16, neck: -0.06, nod: -0.1, open: 0.62, buzz: 0.5, feel: -0.4 }],
  [0.62, { low: 0.06, open: 0.16 }, 'in'],
  [0.95, {}],
];
const WAYS = [GORE, HOOK, RAM];

/** Which tusk it hooks with: 1 the left, -1 the right. The same for the windup and the blow, on every screen. */
export const tuskSide = (m) => (monsterDice(m, 'tusk', m.blow?.n || 0)() < 0.5 ? 1 : -1);
/** Which blow this is, how far into it, and to which side: { way, s, side } or null. */
export function blowOf(m) {
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 3)], s: blowTime(m), side: tuskSide(m) };
  // On the landing tour it runs its own times (src/entities/tuskbeetleAI.js), and only rams.
  if (m.state === 'tuskwind') return { way: RAM, s: m.t - DUR.tuskwind, side: 1 };
  if (m.state === 'tusk') return { way: RAM, s: m.t, side: 1 };
  if (m.state === 'recover') return { way: RAM, s: DUR.tusk + m.t, side: 1 };
  return null;
}

/** What it does with itself when there is nobody about: so far of the time between one thought and the next. */
const HABITS = [['smell', 0.26, 0.62], ['clean', 0.5, 0.66], ['dig', 0.74, 0.7], ['shake', 0.9, 0.36]];

/** Its pose this frame. */
export function poseTuskBeetle(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.beetle ||= { calm: 1, does: 0, P: {}, open: 0, spread: 0, sway: { x: 0, v: 0 }, tip: [0, 1, 2, 3].map(() => ({ x: 0, v: 0 })), jolt: 0 });
  const C = carriage(m, dt, { t, look, breaths: 1.2, every: 3.6 });
  const { pace, run, a } = C;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const hit = blowOf(m);
  const P = hit ? poseAt(hit.way, hit.s, m.blow?.wind || DUR.tuskwind, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < -0.3, seen: 0 });
  if (hit && !B.whole) {
    B.seen += dt;
    for (const k in P) P[k] *= ramp(0, 0.4, B.seen);
  }
  B.s = hit ? hit.s : null;
  const v = (k) => P[k] || 0;
  const side = hit ? hit.side : 1;

  /* Its habits. */
  const G = glance(m, t + 30, 9);
  let habit = 0;
  if (calm) {
    const way = HABITS.find(([, upTo]) => G.what < upTo) || null;
    if (way && way[0] !== B.habit && B.does < 0.05) B.habit = way[0];
    if (way && way[0] === B.habit) habit = ramp(0.03, 0.12, G.into) * (1 - ramp(way[2], way[2] + 0.08, G.into)) * ramp(0.7, 1, C.still);
  }
  B.does += (habit - B.does) * soon(dt, 6);
  const own = (name) => (B.habit === name && !hit ? B.does : 0);
  const [smell, clean, dig, shakes] = ['smell', 'clean', 'dig', 'shake'].map(own);
  const scrape = sin(t * 5.2);

  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 5);
  B.jolt = max(hk, B.jolt - dt * 3);
  const quick = soon(dt, hit ? 46 : 12);
  const quiver = v('quiver') * sin(t * 62) * 0.012;
  const worry = v('worry') * sin(t * 19);
  const low = v('low') + 0.12 * run + dig * 0.12 - smell * 0.2 + hk * 0.5;
  const pitch = v('pitch') - hk * 0.1 + C.pitch * 0.6 + dig * 0.02 - smell * 0.07 + 0.02 * run;
  const yaw = v('yaw') * side + C.yaw0 * 1.1;

  /* Its body rides low between its legs, and rolls with them. */
  const b = p.body;
  b.position.x += (-C.roll * 0.5 - b.position.x) * soon(dt, 18);
  b.position.y += ((BEETLE.body[1] - low * 4.4 + max(0, -pitch) * 9) * U + C.rise * 0.8 + C.breath * 0.006 - b.position.y) * soon(dt, hit ? 40 : 20);
  b.position.z += (v('fwd') + dig * scrape * 0.03 + quiver * 2 - b.position.z) * soon(dt, hit ? 44 : 12);
  ease(b, pitch, yaw, C.roll * 1.1 + v('roll') * side, soon(dt, hit ? 42 : 18));
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.1, -0.3, 0.3), 60, 9, dt);
  ease(p.chest, v('neck') - C.pitch * 0.5 - smell * 0.16 + dig * 0.05 + C.breath * 0.01 - hk * 0.12, sway + C.yaw0 * -0.8 + C.yaw * 0.2 + v('turn') * side * 0.4, 0, quick);
  const nod = v('nod') + C.nod * 0.7 - pitch * 0.5 + dig * (0.12 + 0.07 * scrape) - smell * (0.2 + 0.06 * sin(t * 1.3)) + C.high * -0.08 * (1 - B.does) - hk * 0.16 - 0.1 - 0.04 * (1 - B.calm) * (hit ? 0 : 1) + quiver;
  ease(p.head, nod, C.yaw * 0.5 + sway * 0.8 + v('turn') * side * 0.6 + worry * 0.1 + dig * 0.1 * sin(t * 2.1), C.tilt * 0.8 + worry * 0.08 - dig * 0.06 * sin(t * 2.1), quick);
  // Its belly draws in and lets out, a band at a time.
  p.belly.scale.set(1 + C.breath * 0.012, 1 + C.breath * 0.02, 1 + C.breath * 0.014);
  ease(p.belly, C.breath * 0.012 - v('pitch') * 0.3 + shakes * 0.05 * sin(t * 24), -yaw * 0.3 - sway * 0.4, 0, quick);

  /* The wing cases: shut down tight, a crack open in the heat, clapped to when it is struck, thrown wide to ram. */
  const flick = B.jolt * 0.18 * abs(sin(B.jolt * 14));
  const wants = max(v('open'), shakes * (0.5 + 0.06 * sin(t * 17)), flick, 0.012 + C.breath * 0.012 + pace * run * 0.03);
  B.open += (wants - B.open) * soon(dt, hit ? 34 : 9);
  const drawn = max(v('buzz') > 0.02 ? 1 : 0, shakes > 0.4 ? 0.6 : 0) * ramp(0.24, 0.5, B.open);
  B.spread += (drawn - B.spread) * soon(dt, drawn > B.spread ? 22 : 13);
  const buzz = max(v('buzz'), shakes * 0.7 * ramp(0.4, 0.8, sin(t * 2.2 + 1)));
  const breath = 0.86 + 0.14 * sin(t * 1.7 + ownPhase(m)) + 0.5 * buzz + (hit ? 0.3 * ramp(-0.5, -0.1, hit.s) * (1 - ramp(0.1, 0.5, hit.s)) : 0);
  const champ = calm ? 0.03 * (1 + sin(t * 0.9)) + clean * 0.1 : 0.12 + 0.12 * ramp(0.7, 0.95, sin(t * 2.6 + ownPhase(m)));
  B.tusk = lerp(B.tusk ?? 0, hit ? v('tusk') : champ - hk * 0.1, soon(dt, hit ? 40 : 10));
  carry(m.model, { open: B.open, spread: B.spread, flap: sin(t * 88) * buzz, tusk: B.tusk, buzz });
  p.fire.color.setScalar(breath);

  /* Its feelers go before it, each to its own time; the fans open when it has the scent of something. */
  p.feelers.forEach((f, i) => {
    const mine = f.side;
    const by = clean && mine > 0 ? clean : 0;
    const wave = sin(t * (1.3 + smell * 2.2 + 1.6 * pace) + i * 2.1 + ownPhase(m));
    const back = v('feel') < 0 ? -v('feel') : hk;
    const up = spring(B.tip[i], -0.1 * wave - smell * 0.2 + back * 0.12 + by * (0.5 + 0.18 * scrape) - C.rise * 3, 90, 9, dt);
    const out = spring(B.tip[i + 2], -mine * (0.16 * wave * (1 - by) + smell * 0.1 - 0.2 * by) - mine * -back * 0.9, 80, 11, dt);
    ease(f, up, out, 0, 1);
    const fan = p.fans[i];
    const spread = clamp(0.66 + 0.3 * smell + 0.14 * wave + (calm ? 0 : 0.2) - back * 0.6 - by * 0.4, 0.2, 1.2);
    fan.scale.y += (spread - fan.scale.y) * soon(dt, 9);
    fan.rotation.x = 0.2 * sin(t * 2.3 + i) * (1 - back);
  });

  /* Its legs. Cleaning, the left foreleg is drawn down over the feeler; digging, the shovels go turn and turn about. */
  const o = m.obj;
  const k = o ? o.scale.y || 1 : 1;
  const face = o ? o.rotation.y : 0;
  W.legs.forEach((L, i) => {
    const front = i < 2;
    let [x, y, z] = [0, 0, 0];
    L.held = 0;
    if (front && clean > 0.02 && i === 0) {
      L.held = ramp(0.1, 0.4, clean);
      [x, y, z] = [-0.2 * clean, (0.5 + 0.12 * scrape) * clean, (0.3 + 0.12 * scrape) * clean];
    } else if (front && dig > 0.02) {
      const s = i ? -scrape : scrape;
      const c = (i ? -1 : 1) * cos(t * 5.2);
      L.held = ramp(0.1, 0.5, dig);
      [x, y, z] = [-L.rest.x * 0.24 * dig, max(0, c) * 0.13 * dig, (0.04 + s * 0.17) * dig];
    }
    let to = null;
    if (L.set && o && !L.held) {
      const [dx, dz] = [(L.x - o.position.x) / k, (L.z - o.position.z) / k];
      to = [dx * cos(face) - dz * sin(face), dx * sin(face) + dz * cos(face)];
    }
    plant(m.model, i, x, y, z, to);
  });
  const beat = Math.floor((a / PI) * 2);
  if ((dig > 0.6 && scrape < -0.95 && !B.dust) || (pace * run > 0.5 && beat !== B.beat)) m.game?.fx?.dust?.(m.x + sin(m.yaw || 0) * dig, m.y, m.z + cos(m.yaw || 0) * dig, 2, 0.7, 0xc9a86a);
  B.dust = scrape < -0.95;
  B.beat = beat;
}

/** What touches the ground when it is on its back, on its left: the ridge, the bulge and the thorns of its wing case, its shield, its long horn, its nose horn. */
const LANDS = [
  ['cases', [[1, 25.6, -10], [1, 25.6, -2], [5.8, 24.6, -2], [9.5, 22.5, 4], [12, 20.9, -18.5], [15.2, 21.4, -13], [15.2, 21.4, -7]]],
  ['chest', [[6.8, 23.8, 7.2], [8.8, 29.1, 20.5], [8.8, 29.1, 23], [7.9, 28.5, 26.7], [6.3, 27.5, 30.4]]],
  ['head', [[2.8, 29.5, 29.8]]],
].flatMap(([part, points]) => points.flatMap(([x, y, z]) => [0, 1].map((i) => [part, i, x, y, z])));
/** Struck down: it is thrown on its back; its wings, out from under it, spin it round and round there; its legs run on nothing, and draw in. */
export function fallTuskBeetle(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.beetle ||= { open: 0, spread: 0 });
  const k = soon(dt, 18);
  const over = ramp(0.03, 0.42, u);
  const live = 1 - ramp(0.62, 1.15, u);
  const t = u;
  const buzz = ramp(0.36, 0.5, u) * (1 - ramp(0.78, 1.05, u));
  const b = p.body;
  // It rocks on the round of its back, less and less, and comes to rest over to one side.
  const rock = u > 0.4 ? exp(-(u - 0.4) * 3.6) * sin((u - 0.4) * 13) * 0.3 : 0;
  b.rotation.set(0.1 * sin(over * PI) - 0.06 * over, 0, side * (PI * 0.93 * over + rock));
  b.position.x += (0 - b.position.x) * k;
  b.position.z += (0 - b.position.z) * k;
  // Its head falls back as the life goes out of it.
  ease(p.chest, 0.16 * over * live + 0.02, 0, 0, k);
  ease(p.head, 0.3 * over * live - 0.1 * (1 - live) + 0.08 * sin(t * 17) * live, side * 0.12 * over, 0, k);
  ease(p.belly, 0.08 * sin(t * 23) * live, 0, 0, k);
  B.open += ((0.16 * over + 0.2 * buzz) - B.open) * soon(dt, 16);
  B.spread += ((ramp(0.3, 0.44, u) * (0.94 - 0.3 * ramp(0.9, 1.2, u))) - B.spread) * soon(dt, 18);
  carry(m.model, { open: B.open, spread: B.spread, flap: sin(t * 88) * buzz * 0.5, tusk: 0.24 * over + 0.1 * sin(t * 15) * live, buzz });
  // Round it goes.
  root.rotation.set(0, side * 2.6 * ramp(0.4, 1.02, u), 0);
  p.feelers.forEach((f, i) => ease(f, -0.3 * over + 0.2 * sin(t * 21 + i * 2) * live, -f.side * 0.3, 0, k));
  p.fans.forEach((f) => { f.scale.y += (0.3 - f.scale.y) * k; });
  p.fire.color.setScalar(max(0.12, 1.3 * live + 0.12));
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    const set = BEETLE.legs[i >> 1];
    const curl = ramp(0.55 + 0.05 * ((i * 5) % 6), 1.05 + 0.05 * ((i * 3) % 6), u);
    const running = sin(u * 26 + i * PI + (i >> 1) * 0.8) * live;
    ease(p.hips[i], 0, mine * (set.out + running * 0.26), 0, k);
    ease(L.hip, lerp(-1.75, -1.5 - 0.06 * ((i * 3) % 4), curl) + running * 0.22, 0, 0, k);
    ease(L.knee, lerp(1, 2.76 + 0.05 * ((i * 5) % 4), curl) - running * 0.3, 0, 0, k);
    ease(L.foot, 1.35 * curl, 0, 0, k);
    p.toes[i].rotation.y += (0 - p.toes[i].rotation.y) * k;
  });
  root.position.set(0, 0, 0);
  const hop = 0.62 * sin(over * PI);
  b.position.y = 0;
  const balls = LANDS.map(([part, i, x, y, z]) => {
    const g = Array.isArray(p[part]) ? p[part][i] : p[part];
    const [px, py, pz] = part === 'cases' ? BEETLE.case : BEETLE[part];
    const s = i ? -1 : 1;
    return [g, s * (x - px) * U, (y - py) * U, (z - pz) * U, 0.02];
  });
  const lying = under(root, balls);
  b.position.y = lerp(BEETLE.body[1] * U, max(lying, BEETLE.body[1] * U * (1 - over)), over) + hop;
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/hollowAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, lookSm }) {
  poseTuskBeetle(m, dt, { t, hk, look: lookSm });
  if (m.state === 'tuskwind') {
    const pulse = 0.07 + sin(t * 28) * 0.035;
    m.model.mat.emissive.setRGB(pulse, pulse * 0.45, 0.01);
  }
  return { rootY: 0 };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  fallTuskBeetle(m, dt, u, side);
  if (u > 0.42 && !m.beetle.fell) {
    m.beetle.fell = true;
    m.game?.fx?.dust?.(m.x, m.y, m.z, 7, 1.4, 0xc9a86a);
  }
  const k = dissolve(1.0, 0.55, FX.death, 4);
  o.scale.setScalar(bs * (1 - min(1, k * k)));
}
