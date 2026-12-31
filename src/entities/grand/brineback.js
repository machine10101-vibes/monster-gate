import * as THREE from 'three';
import { carriage, clamp, ease, glance, lerp, ramp, soon, spring, under } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { giveFeet, poseFoot, settleFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { looseChain, swingChain } from '../looseChain.js';
import { BRINE, BRINE_U as U, brinebackForm } from './brinebackForm.js';
import { along } from './fighterBody.js';
import { letFall } from './letFall.js';

/**
 * Brineback, the Ice-Breaker: how his pieces (src/entities/grand/brinebackForm.js) hang together, and how he goes. On land he has two legs, and they
 * are his arms: he puts both flippers out before him, one a little after the other, heaves the front of him over them, and the rest is dragged up after it.
 *
 *   tuskfall    his head goes up and back, as high as his neck will take it, and comes down with what he has left of his tusks before it
 *   bellyslide  he bunches up, puts his flippers back along his sides, and comes the length of the hall on his belly
 *   icecrack    all the front of him goes up; and it is let go of
 *   brinespray  he fills his neck at the floor, lifts it, and blows: to his right, before him, to his left
 *   flukeslap   he looks round to see who it is, and the back of him goes up and comes down on them
 *
 * Left alone he bellows, at where the roof of the ice was; scratches himself with one flipper; sleeps, with his chin on his chest; and knocks with his tusk
 * at an old bull who is not there. At the end he calls once, goes over on his side by the weight of him, and the ice slides off.
 */
const { sin, cos, abs, max, floor, exp, PI } = Math;
const V = BRINE;
const NEVER = { test: () => false };
/** When his flippers are at something other than going somewhere. */
const AT_IT = /wind|tuskfall|bellyslide|icecrack|brinespray|flukeslap|recover/;
const SIDES = [1, -1];
const LINKS = 5;

export function buildBrineback() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const form = brinebackForm();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const from = (at, base, side = 1, other = 1) => [at[0] * side - base[0] * other, at[1] - base[1], at[2] - base[2]];
  const pairOf = (parent, id, at, base) => SIDES.map((side, i) => Object.assign(joint(Array.isArray(parent) ? parent[i] : parent, from(at, base, side, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const body = joint(root, V.body, 'hull');
  const rump = joint(body, [0, 0, 0], 'rump');
  const loin = joint(rump, from(V.loin, V.rump), 'loin');
  const flukes = pairOf(loin, 'fluke', V.fluke, V.loin);
  const neck = joint(body, from(V.neck, V.body), 'neck');
  const head = joint(neck, from(V.head, V.neck), 'head');
  const jaw = joint(head, from(V.jaw, V.head), 'jaw');
  const arms = pairOf(body, 'arm', V.arm, V.body);
  const fores = pairOf(arms, 'fore', V.fore, V.arm);
  const hands = pairOf(fores, 'hand', V.hand, V.fore);
  const floes = V.floes.map((at, i) => joint(body, from(at, V.body), `floe${'AB'[i]}`));
  const rope = [];
  for (let i = 0; i < LINKS; i++) rope.push(joint(i ? rope[i - 1] : body, i ? [0, -V.link, 0] : from(V.rope, V.body), i === LINKS - 1 ? 'fray' : 'rope'));
  // (His elbows point back.)
  const legs = arms.map((hip, i) => ({ hip, knee: fores[i], foot: hands[i], bend: -1, sole: V.hand[1] * U, toe: 8.6 * U, heel: 2.4 * U, wide: 1.25 }));
  const model = {
    root, body, mat, tris: form.tris,
    parts: { body, rump, loin, flukes, neck, head, jaw, arms, fores, hands, floes, rope, fire, eyes: head, legs: legs.map((l) => l.hip), strikers: [{ node: head, kind: 'blade' }, ...hands.map((node) => ({ node, kind: 'claw' }))] },
  };
  giveFeet(model, { legs, lift: 0.17, soft: 0.03, stride: 0.65, stay: [0.66, 0.5], beats: Array(3).fill([0, 0.14]), heels: false, roll: 0.5, busy: AT_IT, air: NEVER, give: 0.25, round: 0.8 });
  model.walk.legs.forEach((L, i) => poseFoot(model, i));
  model.settle = settleFeet;
  return model;
}

/* ------------------------------------------------------------ what he does with himself ------------------------------------------------------------ */

/*
 * fwd in metres of the model; rear: the front of him up, about what he lies on (less than 0 and he is down on his breast); hump and fan: his rump
 * and the end of him up; sweep: that round to his left; twist and roll of all of him; neck and nod (down), turn (to his left), tilt; jaw; puff: what he has in his neck; splay: his hind toes
 * apart; shake; free: his flippers are off the floor; and each of those from where it lies, out to his left, up and ahead, and how far its toes are down.
 */
const REST = Object.fromEntries(['fwd', 'rear', 'hump', 'fan', 'sweep', 'twist', 'roll', 'neck', 'nod', 'turn', 'tilt', 'jaw', 'puff', 'splay', 'shake', 'free', 'sleep', ...['l', 'r'].flatMap((f) => ['x', 'y', 'z', 't'].map((k) => f + k))].map((k) => [k, 0]));

const FALLEN = { rear: -0.08, fwd: 1.14, neck: 0.56, nod: 0.3, jaw: 0.1, hump: 0.08, lz: 1.06, rz: 1.06, lx: 0.12, rx: -0.12 };
const TUSKS = [
  [-1.2, {}],
  [-0.76, { rear: 0.12, fwd: -0.3, lz: -0.2, rz: -0.2, neck: -0.3, nod: -0.1, turn: 0.2, tilt: 0.16, hump: 0.04 }],
  [-0.16, { rear: 0.22, fwd: -0.36, lz: -0.34, rz: -0.34, neck: -0.66, nod: -0.4, tilt: 0.05, jaw: 0.75, hump: 0.05, splay: 0.5 }, 'out'],
  [0, FALLEN, 'in'],
  [0.1, { ...FALLEN, rear: -0.1, neck: 0.6, shake: 0.6 }, 'out'],
  [0.4, { ...FALLEN, shake: 0.5, tilt: 0.12 }],
  [0.58, { rear: 0.06, fwd: 0.6, neck: 0.06, nod: -0.06, jaw: 0.4, lz: 0.7, rz: 0.7, lx: 0.1, rx: -0.1 }, 'out'],
  [1.15, {}],
];
const FLAT = { rear: -0.4, neck: -0.42, nod: -0.42, jaw: 0.5, hump: 0.02, splay: -0.6, free: 1, lx: 0.3, ly: 0.24, lz: -1.05, lt: 0.1, rx: -0.3, ry: 0.24, rz: -1.05, rt: 0.1 };
const SLIDE = [
  [-1.35, {}],
  [-0.86, { rear: 0.16, fwd: 0.16, neck: -0.2, nod: 0.1, hump: 0.05, jaw: 0.3 }],
  [-0.4, { rear: 0.02, fwd: -0.6, neck: 0.16, nod: -0.24, hump: 0.3, fan: -0.3, lz: -0.3, rz: -0.3 }, 'out'],
  [-0.12, { rear: 0.04, fwd: -0.7, neck: 0.2, nod: -0.28, hump: 0.34, fan: -0.34, shake: 0.6, lz: -0.36, rz: -0.36 }],
  [0, { ...FLAT, fwd: 0.4 }, 'in'],
  [0.5, { ...FLAT, fwd: 0.2, roll: 0.05 }],
  [0.6, { rear: 0, neck: -0.3, nod: -0.1, hump: 0.12, free: 1, lx: 0.3, ly: 0.34, rx: -0.3, ry: 0.34, lt: -0.1, rt: -0.1 }],
  [0.72, { rear: 0.1, fwd: -0.1, neck: -0.24, nod: 0.1, hump: 0.2, lx: 0.24, lz: 0.4, rx: -0.24, rz: 0.4 }, 'out'],
  [0.95, { rear: 0.02, neck: 0.06, lz: 0.2, rz: 0.2 }],
  [1.3, {}],
];
const HIGH = { rear: 0.74, neck: 0.3, nod: 0.26, splay: 1, free: 1, lx: 0.42, ly: 0.62, lz: -0.02, lt: 1.1, rx: -0.42, ry: 0.62, rz: -0.02, rt: 1.1 };
const DROPS = { rear: -0.24, fwd: 0.16, neck: -0.2, nod: -0.2, hump: 0.04, lx: 0.3, rx: -0.3, lz: 0.24, rz: 0.24 };
const CRACK = [
  [-1.35, {}],
  [-1, { rear: -0.12, fwd: -0.1, neck: 0.26, nod: 0.1, hump: 0.12, fan: 0.1 }, 'out'],
  [-0.42, { ...HIGH, fwd: -0.2, jaw: 0.4 }, 'out'],
  [-0.13, { ...HIGH, rear: 0.8, neck: 0.12, fwd: -0.16, jaw: 0.9, ly: 0.8, ry: 0.8 }],
  [0, DROPS, 'in'],
  [0.1, { ...DROPS, rear: -0.1, hump: 0.16, fan: 0.24, jaw: 0.4 }, 'out'],
  [0.22, { ...DROPS, shake: 0.7 }, 'in'],
  [0.56, { ...DROPS, rear: -0.18, neck: -0.04, nod: 0 }],
  [1.1, {}],
];
const BRACE = { lx: 0.16, rx: -0.16, lz: 0.2, rz: 0.2 };
const SPRAY = [
  [-1.3, {}],
  [-0.84, { ...BRACE, rear: -0.16, neck: 0.5, nod: 0.24, puff: 0.2 }, 'out'],
  [-0.56, { ...BRACE, rear: -0.17, neck: 0.52, nod: 0.26, puff: 0.8, shake: 0.2 }],
  [-0.4, { ...BRACE, rear: 0, fwd: -0.16, neck: 0, nod: 0.1, turn: -0.3, puff: 1, lz: -0.16, rz: -0.16 }, 'lin'],
  [-0.14, { rear: 0.2, fwd: -0.3, lz: -0.3, rz: -0.3, neck: -0.46, nod: 0.04, turn: -0.5, puff: 1.2, shake: 0.5 }, 'out'],
  [0, { ...BRACE, rear: 0.02, fwd: 0.3, neck: 0.04, nod: -0.3, turn: -0.5, jaw: 1, puff: 0.5 }, 'in'],
  [0.18, { ...BRACE, rear: 0.02, fwd: 0.34, neck: 0.06, nod: -0.34, jaw: 1, puff: 0.2, shake: 0.5 }],
  [0.42, { ...BRACE, rear: 0, fwd: 0.26, neck: 0.06, nod: -0.32, turn: 0.52, jaw: 0.9, shake: 0.4 }],
  [0.66, { ...BRACE, neck: 0.16, nod: 0.1, turn: 0.2, jaw: 0.4 }],
  [1.15, {}],
];
const SLAP = [
  [-1.05, {}],
  [-0.6, { rear: 0.06, neck: -0.12, turn: 1.15, tilt: -0.1, twist: 0.12, sweep: 0.24, hump: 0.2, fan: 0.3, splay: 0.6 }, 'out'],
  [-0.14, { rear: -0.18, fwd: 0.24, neck: 0, nod: -0.1, turn: 1.0, tilt: -0.1, twist: 0.06, hump: 0.82, fan: 0.66, splay: 1, jaw: 0.4, lz: 0.3, rz: 0.3 }, 'out'],
  [0, { rear: 0.1, fwd: -0.3, neck: -0.16, turn: 0.5, hump: 0, fan: 0, splay: 1.2, lz: -0.32, rz: -0.32 }, 'in'],
  [0.07, { rear: 0.1, fwd: -0.3, neck: -0.16, turn: 0.45, splay: 1.2, lz: -0.32, rz: -0.32 }],
  [0.17, { rear: 0.05, fwd: -0.26, turn: 0.3, hump: 0.08, fan: 0.2, splay: 1, lz: -0.1, rz: -0.1 }, 'out'],
  [0.28, { rear: 0.03, fwd: -0.2, turn: 0.2, splay: 1, shake: 0.4 }, 'in'],
  [0.95, {}],
];
export const MOVES = { tuskfall: { wind: 1.2, rows: TUSKS }, bellyslide: { wind: 1.35, rows: SLIDE }, icecrack: { wind: 1.35, rows: CRACK }, brinespray: { wind: 1.3, rows: SPRAY }, flukeslap: { wind: 1.05, rows: SLAP } };

/* What he does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
const ASLEEP = { rear: -0.2, neck: 0.18, nod: 0.34, hump: 0.02, sleep: 1, lx: 0.2, rx: -0.2, lz: 0.16, rz: 0.16 };
const ITCH = { rear: 0.06, neck: -0.1, turn: 0.4, tilt: 0.3, roll: -0.05, free: 0 };
const HABITS = [
  ['bellows', [[0.3, {}], [1, { rear: 0.06, neck: 0.16, nod: 0.12 }], [1.7, { rear: 0.2, neck: -0.62, nod: -0.42, jaw: 1 }, 'out'], [3.3, { rear: 0.21, neck: -0.66, nod: -0.46, jaw: 0.95, shake: 0.4 }], [3.9, { rear: 0.04, neck: 0.1, jaw: 0.2 }], [5.2, {}]]],
  ['scratches', [[0.3, {}], [1.1, { ...ITCH, lx: -0.05, ly: 0.75, lz: -0.05, lt: -0.3 }], [4.2, { ...ITCH, lx: -0.05, ly: 0.8, lz: -0.05, lt: -0.3 }], [5.2, {}]]],
  ['sleeps', [[0.4, {}], [2, ASLEEP], [7.2, ASLEEP], [7.6, { rear: 0.1, neck: -0.3, nod: -0.1, turn: 0.4, jaw: 0.3 }, 'out'], [8.8, {}]]],
  ['knocks', [[0.3, {}], [1, { rear: 0.12, neck: -0.34, nod: -0.16, turn: -0.3, tilt: -0.2 }], [1.3, { rear: 0.08, neck: 0.1, nod: 0.12, turn: 0.34, tilt: 0.3, fwd: 0.16 }, 'in'], [2.1, { rear: 0.14, neck: -0.36, nod: -0.16, turn: 0.3, tilt: 0.2 }], [2.4, { rear: 0.08, neck: 0.12, nod: 0.12, turn: -0.36, tilt: -0.3, fwd: 0.16 }, 'in'], [3.2, { rear: 0.12, neck: -0.2, jaw: 0.5 }], [4.4, {}]]],
];
export const BRINE_KIND = { habits: HABITS, beat: { every: 11 } };
const { every: EVERY } = BRINE_KIND.beat;

/** His pose this frame. */
export function goes(m, dt, info, move) {
  const { parts: p, walk: W } = m.model;
  const { ctx, s, windS, enraged } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.brine ||= { calm: 1, sway: { x: 0, v: 0 }, tail: { x: 0, v: 0 }, jolt: 0 });
  const C = carriage(m, dt, { t, look, breaths: 1.1, every: 4.4 });
  const { pace, a } = C;
  const calm = !move && /^(idle|wander)$/.test(m.state || 'idle');
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  B.jolt = max(hk, B.jolt - dt * 2.6);
  const G = glance(m, t, EVERY);
  const T = G.into * EVERY;
  if (calm) { if (T < 0.3) B.habit = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null; } else B.habit = null;
  const P = move ? along(move.rows, REST, s, windS, move.wind) : B.habit ? along(B.habit[1], REST, T, 1, 1) : REST;
  const own = move ? 1 : ramp(0.6, 1, C.still);
  const v = (k) => P[k] * own;
  m.habit = !move && own > 0.5 && B.habit && T > 0.3 && T < B.habit[1].at(-1)[0] ? B.habit[0] : null;
  const quick = soon(dt, move ? 46 : 9);
  const shake = v('shake') * sin(t * 47);
  const tremble = 0.4 * B.jolt * sin(t * 40);

  /* He heaves: up over his flippers while they are down, on to his breast while they are not; and it runs back along him. */
  const heave = pace * sin(a - 1.9);
  const lurch = pace * sin(a - 0.7);
  const b = p.body;
  const rate = soon(dt, move ? 50 : 14);
  const rear = v('rear') + 0.075 * pace * (sin(a - 1.9) - 0.4) + 0.012 * C.breath * (1 + 1.4 * v('sleep')) - hk * 0.05;
  b.position.x += (shake * 0.02 - b.position.x) * rate;
  b.position.y += (V.body[1] * U + 0.02 * max(0, heave) + 0.05 * v('hump') - b.position.y) * rate;
  b.position.z += (V.body[2] * U + v('fwd') + 0.09 * lurch - hk * 0.08 - b.position.z) * rate;
  ease(b, -rear, v('twist') + 0.05 * pace * sin(a), v('roll') + 0.04 * pace * sin(a + 0.4) + shake * 0.012 + tremble * 0.04, rate);
  const breathes = 1 + 0.012 * C.breath * (1 + v('sleep'));
  b.scale.set(breathes, 1, 1);
  const wag = spring(B.tail, -0.5 * clamp(m.yawRate || 0, -1, 1) + 0.07 * pace * sin(a + 1), 40, 7, dt);
  ease(p.rump, rear + v('hump') + 0.09 * pace * max(0, sin(a + 1.2)), v('sweep') + wag * 0.5 - v('twist') * 0.7, -b.rotation.z * 0.8, move ? soon(dt, 90) : rate);
  ease(p.loin, v('fan') + 0.12 * pace * (0.8 + sin(a + 0.2)) - v('hump') * 0.1, v('sweep') * 0.8 + wag * 0.7, 0, move ? soon(dt, 90) : rate);
  p.flukes.forEach((g, i) => ease(g, 0.2 * v('fan') + 0.05 * sin(t * 1.3 + i * 2) * C.still, g.side * (-0.2 + 0.34 * v('splay') + 0.12 * pace * sin(a + i)), g.side * (0.06 + 0.1 * v('splay')), soon(dt, move ? 30 : 8)));

  /* His neck and head: level, whatever the rest of him is doing. */
  const hunt = calm ? 0 : 1;
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.24, -0.4, 0.4), 30, 7, dt);
  const ahead = (move ? 0 : 1) * (1 - abs(v('turn')) * 0.7) * (1 - v('sleep'));
  const up = b.rotation.x;
  ease(p.neck, v('neck') - up * 0.55 + (move ? 0 : 0.04 * hunt - 0.1 * C.high * (1 - hunt) - 0.05 * pace) - 0.05 * lurch + 0.01 * C.breath - hk * 0.2, v('turn') * 0.55 + (C.yaw * 0.5 + sway) * ahead + tremble * 0.1, v('tilt') * 0.4 + tremble * 0.1, quick);
  ease(p.head, v('nod') - up * 0.4 + (move ? 0 : -0.04 * hunt) - 0.05 * lurch - hk * 0.26, v('turn') * 0.6 + (C.yaw * 0.5 + sway * 0.6) * ahead + tremble * 0.16, v('tilt') * 0.7 + C.tilt * 0.6 * ahead - b.rotation.z * 0.8 + shake * 0.04, quick);
  p.jaw.rotation.x += (0.5 * v('jaw') + 0.06 * max(0, C.breath) * (1 + C.tired) + hk * 0.3 - p.jaw.rotation.x) * soon(dt, move ? 40 : 10);
  const full = 1 + 0.13 * v('puff');
  p.neck.scale.set(full, full, full);
  p.head.scale.setScalar(1 / full);

  /* His eyes. */
  const lit = (0.72 + 0.3 * hunt + 0.35 * enraged + 0.06 * sin(t * 2.2)) * (1 - 0.8 * v('sleep')) * (1 - 0.5 * hk);
  p.fire.color.setScalar(lit);

  /* His flippers. */
  const itch = m.habit === 'scratches' ? ramp(1, 1.3, T) * (1 - ramp(4, 4.4, T)) * sin(t * 13) : 0;
  W.busy = m.habit === 'scratches' && v('ly') > 0.02 ? { test: () => true } : AT_IT;
  W.legs.forEach((L, i) => {
    const f = i ? 'r' : 'l';
    L.held = max(v('free'), i || move ? 0 : ramp(0.02, 0.1, v('ly')));
    poseFoot(m.model, i, v(`${f}x`), v(`${f}y`) + (i ? 0 : 0.05 * itch), v(`${f}z`) + (i ? 0 : 0.07 * itch), v(`${f}t`));
  });
  trails(m, dt, B);
  return {};
}

/** The end of the rope they had round him. */
function trails(m, dt, B) {
  if (!m.obj || !(dt > 0)) return;
  const size = m.obj.scale.y;
  B.rope ||= looseChain(m.model.parts.rope, V.link * U, { drag: 2.6, thick: 0.11 * size, turns: 10 });
  m.model.root.updateMatrix();
  m.obj.updateMatrix();
  swingChain(B.rope, dt, { size, floor: m.y });
}

/* ------------------------------------------------------------ his end ------------------------------------------------------------ */

/** When: he calls; he is down on his breast; over on his side; his head is on the floor; the light goes; and the whole of it. */
export const DONE = { calls: 0.7, down: 1.15, over: 1.9, lays: 2.3, out: 3, gone: 4.2 };
export function goesDown(m, dt, u, { sfx, safe }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.brine ||= { sway: { x: 0, v: 0 }, tail: { x: 0, v: 0 } });
  const side = m.deadSide || 1;
  const k = soon(dt, 12);
  const cry = ramp(0, 0.3, u) * (1 - ramp(DONE.calls, DONE.down, u));
  const down = ramp(DONE.calls, DONE.down, u) ** 1.6;
  const over = ramp(DONE.down + 0.05, DONE.over, u);
  const lay = ramp(DONE.down, DONE.lays, u);
  const jar = u > DONE.down ? exp(-(u - DONE.down) * 5) * sin((u - DONE.down) * 22) : 0;
  const last = 0.5 * max(0, sin((u - 2) * 2.6)) * ramp(2, 2.3, u) * (1 - ramp(2.9, 3.2, u));
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  const b = p.body;
  const rear = 0.3 * cry - 0.22 * down - 0.14 * over + 0.05 * jar;
  b.scale.set(1 + 0.03 * last, 1, 1);
  ease(b, -rear, 0, side * 0.62 * over, k);
  b.position.x += (side * -0.5 * over - b.position.x) * k;
  b.position.z += ((V.body[2]) * U + 0.1 * down - b.position.z) * k;
  ease(p.rump, rear * (1 - over) - 0.1 * over, side * 0.16 * over, side * -0.1 * over, k);
  ease(p.loin, -0.2 * over, side * 0.24 * over, side * -0.14 * over, k);
  p.flukes.forEach((g) => ease(g, 0, g.side * (0.1 - 0.3 * over), g.side * 0.05, k));
  // He lies on whichever of these is lowest.
  b.position.y = 0;
  const lies = under(root, (B.keel ||= [[0, 21, 1, 17.2], [9, 22, 2, 9.4], [-9, 22, 2, 9.4], [0, 13.6, -12, 13], [8, 13, -12, 6.6], [-8, 13, -12, 6.6]].map(([x, y, z, r]) => [b, x * U, (y - V.body[1]) * U, (z - V.body[2]) * U, r * U])));
  b.position.y = max(lies, lerp(V.body[1] * U, lies, down)) + max(0, jar) * 0.03;
  ease(p.neck, -0.62 * cry + 0.34 * down * (1 - lay) + 0.62 * lay, side * 0.24 * lay, side * 0.22 * lay, k);
  ease(p.head, -0.44 * cry + 0.06 * down - 0.3 * lay, side * 0.14 * lay, side * 0.34 * lay, k);
  p.jaw.rotation.x += (0.6 * cry + 0.2 * lay + 0.2 * last - p.jaw.rotation.x) * k;
  for (const o of [p.neck, p.head]) o.scale.setScalar(1);
  p.fire.color.setScalar(max(0.03, (1 - ramp(2, DONE.out, u)) * (0.9 + 0.2 * cry)));
  W.legs.forEach((L, i) => {
    // The one goes under him; the other is left lying on his side, and slides off that.
    const s = i ? -1 : 1;
    const top = s === side ? 0 : 1;
    poseFoot(m.model, i, s * (0.3 * down - 0.1 * over * top) + (top ? 0 : s * 0.24 * over), 0.3 * over * top * (1 - 0.4 * ramp(2, 2.6, u)), 0.1 * down - 0.3 * over, 0.6 * over * top);
  });
  p.floes.forEach((o, i) => letFall(m, `floe${i}`, o, u, { from: DONE.down + 0.25 + i * 0.2, long: 0.6, to: [side * -(1.5 + 0.3 * i), 0.1, 0.5 - 1.2 * i], turn: [-PI / 2 + 0.3, i * 1.4, 0], over: 0.3, rock: 0.3 }));
  trails(m, dt, B);

  const beat = (key, at, f) => { if (B[key] || u < at) return; B[key] = true; safe(f); };
  const g = m.game;
  beat('cried', 0.12, () => { sfx(g, 74, 1.1, 'sawtooth', 0.2, -30); sfx(g, 148, 0.9, 'triangle', 0.1, -60); });
  beat('down', DONE.down, () => { for (let i = 0; i < 8; i++) g.fx.dust(m.x + sin(i * 0.785) * 2.6, m.y, m.z + cos(i * 0.785) * 2.6, 4, 2, 0xc4dae6); sfx(g, 36, 0.8, 'square', 0.22, -10); g.shake(0.7); });
  beat('over', DONE.over - 0.1, () => { sfx(g, 44, 0.6, 'square', 0.16, -14); g.shake(0.4); });
  for (const i of [0, 1]) beat(`ice${i}`, DONE.down + 0.8 + i * 0.2, () => { sfx(g, 900 - 200 * i, 0.3, 'triangle', 0.07, -500); g.vfx.debris(m.x, m.y + 0.3, m.z, { color: [0xdcf6ff, 0x9fdcf4, 0x62aece], count: 10, speed: 3, up: 3, size: [0.08, 0.2], life: 1.4 }); });
}
