import * as THREE from 'three';
import { carriage, clamp, ease, glance, lerp, ramp, soon, spring, under } from '../beastMoves.js';
import { specialKeys } from '../bossSpecials.js';
import { clock } from '../elfRig.js';
import { placeOf } from '../fighterMoves.js';
import { giveFeet, poseFoot, settleFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { CRANE, CRANE_U as U, cranewyrmForm } from './cranewyrmForm.js';
import { along } from './fighterBody.js';

/**
 * Thousandfold: how its pieces (src/entities/grand/cranewyrmForm.js) hang together, and how it goes. It goes as a crane does, a step at a time, its head staying
 * where it is until the rest has come up to it; and when it is not going anywhere it is very upright and looks over you, for a window.
 *
 *   wingfold       its wings open, pleat after pleat; and shut, with you inside
 *   whitebreath    it folds its neck back on itself and fills; and breathes out, and it is all paper
 *   papercrash     everything it has is folded back along it, and it is a dart; and it is at the other end of the hall
 *   confetti       it stands up straight and shakes, and the sharp bits come down
 *   tailcrease     its tail comes out, fold by fold, and round; and close in there is room under it
 *   thousandcranes (src/entities/grand/specials/cranewyrm.js) it lets them go
 *
 * Left alone it dances, as cranes do, when it thinks there is nobody by; draws a page through its beak to get the creases out; sleeps on one leg; and folds
 * another crane. It needs one more. When it is struck down it folds itself up again, and there it is.
 */
const { abs, cos, exp, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
const V = CRANE;
const AT_IT = /wind|wingfold|whitebreath|papercrash|confetti|tailcrease|thousandcranes|recover/;
const SIDES = [1, -1];
const wrap = (a) => Math.atan2(sin(a), cos(a));
const range = (n) => Array.from({ length: n }, (_, i) => i);

export function buildCranewyrm() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const form = cranewyrmForm();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const from = (at, base, side = 1) => [(at[0] - base[0]) * side, at[1] - base[1], at[2] - base[2]];
  const two = (make) => SIDES.map((side, i) => Object.assign(make(side, side > 0 ? 'L' : 'R', i), { side }));
  const body = joint(root, V.body, 'hull');
  const neck = range(V.necks).reduce((all, i) => { const g = joint(i ? all[i - 1] : body, i ? [0, 0, V.link] : from(V.neck, V.body), `neck${i}`); g.rotation.order = 'YXZ'; return [...all, g]; }, []);
  const head = joint(neck.at(-1), [0, 0, V.link], 'head');
  head.rotation.order = 'YXZ';
  const jaw = joint(head, V.jaw, 'jaw');
  const eyes = two((side, s) => joint(head, [V.eye[0] * side, V.eye[1], V.eye[2]], `eye${s}`));
  const tip = joint(head, [0, -1, 17]);
  const wings = two((side, s) => { const g = joint(body, from(V.wing, [0, V.body[1], 0], side), `arm${s}`); g.rotation.order = 'YXZ'; return g; });
  const fans = two((side, s, i) => { const g = joint(wings[i], [0, V.arm, 0]); g.name = 'fan'; g.rotation.order = 'YXZ'; return g; });
  const pleats = two((side, s, i) => ({ all: range(V.pleats).map((k) => joint(fans[i], [0, 0, (k - 4) * 0.4], `pleat${s}`)) }));
  const thighs = two((side, s) => joint(body, from(V.thigh, V.body, side), `thigh${s}`));
  const shanks = two((side, s, i) => joint(thighs[i], from(V.shank, V.thigh, side), `shank${s}`));
  const feet = two((side, s, i) => joint(shanks[i], from(V.foot, V.shank, side), `foot${s}`));
  const tail = range(V.tails).reduce((all, i) => [...all, joint(i ? all[i - 1] : body, i ? [0, 0, -V.joint] : from(V.tail, V.body), `tail${i}`)], []);
  const tuft = joint(tail.at(-1), [0, 0, -V.joint], 'tuft');
  const small = joint(root, [0, 40, 0], 'small');
  small.flaps = two((side, s) => joint(small, [0.6 * side, 1, 0], `smallWing${s}`));
  small.visible = false;
  const legs = thighs.map((hip, i) => ({ hip, knee: shanks[i], foot: feet[i], bend: -1, sole: V.sole * U, toe: 5.4 * U, heel: 3 * U, wide: 0.6 }));
  const model = {
    root, body, mat, tris: form.tris,
    parts: { body, neck, head, jaw, eyes, tip, wings, fans, pleats, tail, tuft, small, fire, feet, legs: thighs, bust: head, bustYaw: 0.6, bustRoom: 0.85, strikers: [{ node: head, kind: 'jaw' }, ...fans.map((node) => ({ node, kind: 'blade' })), { node: tuft, kind: 'blade' }] },
  };
  giveFeet(model, { legs, lift: 0.24, soft: 0.02, stride: 0.66, stay: [0.62, 0.4], heels: false, roll: 0.3, busy: AT_IT, air: { test: () => false }, give: 0.9, round: 0.6 });
  model.walk.legs.forEach((L, i) => poseFoot(model, i));
  model.settle = (m, dt) => { settleFeet(m, dt); hangs(model); };
  rest(model);
  return model;
}
function rest({ parts: p }) {
  neckTo(p, NECK, 0.05, 0, 0, 0, 1);
  p.wings.forEach((_, i) => wingTo(p, i, 0, {}, 1));
}

const _a = new THREE.Matrix4();
const _w = new THREE.Vector3();
/** What of it might go into the floor: its beak, and the end of its tail. */
function hangs({ root, parts: p }) {
  for (const [o, z, by, sign] of [[p.head, 18, p.neck[0], -1], [p.tuft, -16, p.tail[0], 1]]) {
    for (let i = 0; i < 4; i++) {
      const low = min(_w.set(0, -1.6 * U, z * U).applyMatrix4(placeOf(o, root, _a)).y, _w.set(0, -2 * U, 0).applyMatrix4(_a).y) + root.position.y - 0.03;
      if (low >= 0) break;
      by.rotation.x += sign * min(0.4, -low * 0.6);
    }
  }
}

/* ------------------------------ its neck, its wings ------------------------------ */

/** How far up from level each link of its neck goes, from the breast: as it stands, and when it has seen somebody. */
const NECK = [0.9, 1.45, 1.85, 1.75, 1.15, 0.45];
const KEEN = [0.5, 0.95, 1.5, 1.6, 1, 0.3];
/** A shape of its neck, for the rows below: how far each link is from how it stands, and its head. */
const N = (...a) => Object.fromEntries(a.map((v, i) => [i < 6 ? `n${i}` : 'h', v - (i < 6 ? NECK[i] : 0)]));

function neckTo(p, up, head, yaw, tilt, tip, k, turn = 0) {
  p.neck.forEach((g, i) => ease(g, (i ? up[i - 1] : -tip) - up[i], (i ? 0 : turn) + yaw * (i === 0 ? 0.3 : i > 3 ? 0.14 : 0.06), 0, k));
  ease(p.head, up[5] - head, yaw * 0.36, tilt, k);
}

/**
 * A wing: shut (`open` 0) it lies back along its side, every pleat on the next; open (1) it stands out from the shoulder and the fan of it is from over its back down to
 * the floor, and the pleats go one after another. `lift`: the arm is raised; `sweep`: both come round before it; `droop`; `flap`.
 */
function wingTo(p, i, open, { lift = 0, sweep = 0, droop = 0, flap = 0, back = 0 }, k) {
  const { side } = p.wings[i];
  const o = ramp(0, 0.7, open);
  ease(p.wings[i], lerp(-1.72 - droop * 0.2, -0.16 + lift * 0.1, o) - back, side * (0.2 * (1 - o) - sweep * o), -side * (lerp(0, 1.02, o) - 0.55 * lift - flap), k);
  ease(p.fans[i], 0, side * (PI / 2) * (1 - o), 0, k);
  p.pleats[i].all.forEach((g, j) => {
    const u = ramp(0.08 * j, 0.4 + 0.075 * j, open);
    const a = lerp(-0.05 + j * 0.045 + droop * 0.1 * j, -1.2 + j * 0.3, u) + flap * (0.3 - 0.05 * j);
    g.rotation.z += (-side * a - g.rotation.z) * k;
  });
}

/* ------------------------------------------------------------ what it does with itself ------------------------------------------------------------ */

/*
 * low, fwd, up in metres of the model; pitch (nose down), twist, roll; n0 to n5 and h: its neck and head; yaw and tilt of them, and turn, all at the root of it; jaw; shut; open, lift, sweep,
 * droop, flap and back: its wings; tail (up), curl (up at the end), wag (to its left), long: how far it has come out of its folds; rattle; spin; crane: the small
 * one, and fly: how far that has gone; and each foot from where it stands.
 */
const REST = Object.fromEntries(['low', 'fwd', 'up', 'pitch', 'twist', 'roll', 'n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'h', 'yaw', 'turn', 'tilt', 'jaw', 'shut', 'open', 'lift', 'sweep', 'droop', 'flap', 'back', 'tail', 'curl', 'wag', 'long', 'rattle', 'spin', 'crane', 'fly', ...['l', 'r'].flatMap((f) => ['x', 'y', 'z', 't'].map((k) => f + k))].map((k) => [k, 0]));
const TALL = N(1.3, 1.5, 1.6, 1.5, 1.2, 0.6, 0);
const COILED = N(1.9, 2.3, 2.2, 1.3, 0.3, -0.5, -0.5);
const OUT = N(0.62, 0.56, 0.44, 0.3, 0.12, -0.06, -0.12);
const BOW = N(-0.1, -0.5, -0.8, -0.6, -0.2, 0.1, 0.3);

const FOLD = [
  [-1.25, {}],
  [-0.9, { ...TALL, low: 0.1, open: 0.3, lift: 0.2, tail: 0.2 }, 'out'],
  [-0.4, { ...TALL, low: -0.04, pitch: -0.14, open: 0.9, lift: 0.5, sweep: -0.3, h: 0.1, jaw: 0.3, tail: 0.3, curl: 0.3, lz: 0.1, rz: -0.1 }, 'lin'],
  [-0.14, { ...COILED, low: -0.06, fwd: -0.1, pitch: -0.2, open: 1, lift: 0.8, sweep: -0.5, jaw: 0.5, tail: 0.4, curl: 0.4, lz: 0.1, rz: -0.1 }],
  [0, { ...N(1, 1.5, 1.5, 0.9, 0.1, -0.6, -0.8), low: 0.12, fwd: 0.14, pitch: 0.16, open: 1, lift: 0.1, sweep: 1.25, tail: 0.2, lz: 0.2, rz: -0.1 }, 'in'],
  [0.1, { ...N(1, 1.5, 1.5, 0.9, 0.1, -0.6, -0.8), low: 0.2, fwd: 0.16, pitch: 0.2, open: 0.96, sweep: 1.5, shut: 1, lz: 0.2, rz: -0.1 }, 'out'],
  [0.4, { ...N(1, 1.5, 1.6, 1.1, 0.3, -0.4, -0.7), low: 0.18, pitch: 0.14, open: 0.95, sweep: 1.42, shut: 0.8, lz: 0.2, rz: -0.1 }],
  [0.8, { open: 0.5, sweep: 0.4, lift: 0.1 }],
  [1.25, {}],
];
const BREATH = [
  [-1.25, {}],
  [-0.8, { ...TALL, low: -0.02, fwd: -0.06, pitch: -0.1, h: 0.4, jaw: 0.2, open: 0.14, lift: 0.2 }, 'out'],
  [-0.14, { ...COILED, low: 0.1, fwd: -0.24, pitch: -0.24, jaw: 0.1, shut: 0.5, open: 0.3, lift: 0.1, tail: 0.2, lz: 0.24, rz: -0.16, rattle: 0.3 }, 'io'],
  [0, { ...OUT, low: 0.14, fwd: 0.16, pitch: 0.14, jaw: 1.2, shut: -0.3, open: 0.4, sweep: -0.5, tail: 0.3, lz: 0.24, rz: -0.16 }, 'in'],
  [0.16, { ...OUT, low: 0.16, fwd: 0.18, pitch: 0.16, jaw: 1.3, yaw: 0.5, open: 0.4, sweep: -0.5, tail: 0.3, lz: 0.24, rz: -0.16, rattle: 0.4 }, 'out'],
  [0.5, { ...OUT, low: 0.16, fwd: 0.18, pitch: 0.14, jaw: 1.2, yaw: -0.5, open: 0.4, sweep: -0.5, tail: 0.3, lz: 0.24, rz: -0.16, rattle: 0.4 }],
  [0.78, { ...N(0.7, 1, 1.2, 1.1, 0.6, 0.1, -0.3), low: 0.08, jaw: 0.3, shut: 0.7, lz: 0.1, rz: -0.06 }],
  [1.3, {}],
];
const DART = { ...N(0.2, 0.12, 0.06, 0, 0, 0, -0.02), pitch: 0.1, shut: 0.4, open: 0, back: 0.16, tail: 0.24, curl: -0.34, long: 0.2, lx: -0.1, rx: 0.1, ly: 0.5, ry: 0.5, lz: -0.7, rz: -0.7, lt: 1.3, rt: 1.3 };
const CRASH = [
  [-1.3, {}],
  [-0.96, { ...TALL, low: 0.2, pitch: -0.1, open: 0.7, lift: 0.7, jaw: 0.3 }, 'out'],
  [-0.6, { ...COILED, up: 0.7, pitch: -0.3, open: 0.8, lift: -0.4, sweep: 0.2, jaw: 0.6, tail: -0.1, ly: 0.5, ry: 0.5, lt: 0.9, rt: 0.9, lz: -0.1, rz: -0.1 }, 'out'],
  [-0.3, { ...DART, ...N(1.4, 1.3, 0.8, 0.2, -0.2, -0.4, -0.5), up: 1.2, pitch: 0.3, fwd: -0.5, open: 0.1 }, 'io'],
  [-0.1, { ...DART, up: 1.1, fwd: -0.7, pitch: 0.3 }],
  [0, { ...DART, up: 0.2, fwd: 0.5, pitch: 0.14 }, 'in'],
  [0.46, { ...DART, up: 0.14, fwd: 0.3, pitch: 0.04 }, 'lin'],
  [0.66, { ...COILED, up: 0.12, pitch: -0.36, open: 0.9, lift: 0.5, jaw: 0.5, tail: 0.3, ly: 0.2, ry: 0.16, lz: 0.3, rz: 0.1 }, 'out'],
  [0.86, { ...TALL, low: 0.2, open: 0.6, lift: 0.2, lz: 0.2, rz: -0.1 }, 'in'],
  [1.4, {}],
];
const STIFF = { ...N(1.5, 1.57, 1.57, 1.57, 1.5, 1.2, 0.3), lx: 0.1, rx: -0.1 };
const SHAKE = [
  [-1.5, {}],
  [-1.1, { ...N(1.2, 1.3, 1, 0.3, -0.5, -0.9, -1), low: 0.24, open: 0.2, droop: 0.4, lx: 0.1, rx: -0.1 }, 'out'],
  [-0.7, { ...STIFF, low: -0.06, pitch: -0.3, open: 0.6, lift: 0.9, jaw: 0.5, rattle: 0.8, tail: 0.3, curl: 0.5 }, 'out'],
  [-0.3, { ...STIFF, low: -0.08, pitch: -0.36, open: 0.66, lift: 1.1, jaw: 0.9, rattle: 2.2, tail: 0.3, curl: 0.6 }],
  [-0.12, { ...STIFF, low: -0.08, pitch: -0.36, open: 0.66, lift: 1.1, jaw: 0.9, rattle: 1 }],
  [0, { ...N(1, 1.5, 1.9, 1.5, 0.5, -0.3, -0.6), low: 0.22, pitch: 0.06, open: 0.9, lift: -0.3, shut: 1, tail: -0.1, lx: 0.1, rx: -0.1 }, 'in'],
  [0.34, { ...N(1, 1.5, 1.9, 1.5, 0.5, -0.3, -0.6), low: 0.2, open: 0.8, lift: -0.2, shut: 0.8, lx: 0.1, rx: -0.1 }],
  [0.8, { ...TALL, open: 0.2, rattle: 0.3 }],
  [1.3, {}],
];
const SWEPT = { ...N(1.1, 1.6, 1.9, 1.5, 0.8, 0, -0.2), long: 1, tail: 0.66, curl: -1.15, open: 0.34, lift: 0.3 };
const ROUND = [
  [-1.4, {}],
  [-1, { ...TALL, low: 0.1, twist: -0.1, long: 0.2, tail: 0.3, wag: 0.5, yaw: -0.5, open: 0.1 }, 'out'],
  [-0.5, { ...SWEPT, low: 0.14, spin: -0.5, long: 0.8, tail: 0.8, curl: 0.3, wag: -0.5, yaw: -0.7 }, 'io'],
  [-0.14, { ...SWEPT, low: 0.16, spin: -0.7, tail: 0.9, curl: 0, wag: -0.7, yaw: -0.8, roll: 0.04 }],
  [0, { ...SWEPT, low: 0.14, spin: 0.9, wag: -0.5, yaw: 0.3, roll: -0.08 }, 'in'],
  [0.5, { ...SWEPT, low: 0.14, spin: 5.9, wag: -0.5, yaw: 0.5, roll: -0.1 }, 'lin'],
  [0.74, { ...SWEPT, low: 0.16, spin: TAU, long: 0.7, curl: -0.3, wag: 0.5, roll: 0.06, open: 0.5 }, 'out'],
  [1.1, { spin: TAU, long: 0.2, tail: 0.2, wag: 0.1, open: 0.1 }],
  [1.5, { spin: TAU }],
];
export const MOVES = { wingfold: { wind: 1.25, rows: FOLD }, whitebreath: { wind: 1.25, rows: BREATH }, papercrash: { wind: 1.3, rows: CRASH }, confetti: { wind: 1.5, rows: SHAKE }, tailcrease: { wind: 1.4, rows: ROUND } };

/** The signature: it folds down as small as it will go, and opens; and holds them open while they go out of it, line after line; and shuts them. */
const SMALL = { ...N(1.6, 2.2, 2.9, 3.6, 4.2, 4.7, 5), low: 0.36, pitch: 0.1, shut: 1, droop: 0.3, tail: -0.1, curl: 0.3, lz: 0.06, rz: -0.06 };
const GIVES = { ...TALL, h: 0.34, low: -0.04, pitch: -0.2, open: 1, lift: 0.5, sweep: 0.1, jaw: 0.8, tail: 0.3, curl: 0.4 };
const SPECIAL = [
  [-1.2, {}],
  [-0.76, SMALL, 'io'],
  [-0.46, { ...SMALL, rattle: 0.5 }],
  [-0.08, GIVES, 'out'],
  ...range(3).flatMap((i) => [[0.02 + i * 0.13, { ...GIVES, flap: 0.3, sweep: -0.2, rattle: 0.4 }], [0.1 + i * 0.13, { ...GIVES, flap: -0.2, sweep: 0.5 }, 'in']]),
  [0.56, { ...GIVES, lift: 0.9, sweep: -0.4, pitch: -0.3 }, 'out'],
  ...range(3).flatMap((i) => [[0.64 + i * 0.13, { ...GIVES, flap: 0.3, sweep: -0.2, rattle: 0.4 }], [0.72 + i * 0.13, { ...GIVES, flap: -0.2, sweep: 0.5 }, 'in']]),
  [1.3, { ...BOW, low: 0.16, pitch: 0.24, open: 0.9, sweep: -0.3, lift: 0.2, shut: 0.9 }, 'io'],
  [1.7, { ...BOW, low: 0.12, pitch: 0.16, open: 0.4, shut: 0.9 }],
  [2.4, {}],
];

/* What it does when there is nobody about: [name, rows in seconds]. As often as any of them, nothing at all. */
const HOP = { ...TALL, up: 0.5, open: 0.9, lift: 0.5, ly: 0.5, ry: 0.5, lz: -0.1, rz: -0.06, lt: 0.9, rt: 0.9 };
const ROOST = { ...N(1.5, 1.9, 2.5, 3.3, 4, 4.4, 4.5), low: 0.03, ly: 0.56, lz: 0.16, lt: 1.1, lx: -0.06, roll: -0.03, droop: 0.3 };
const PREEN = { ...N(1.35, 1.5, 1.2, 0.4, -0.5, -1, -1.3), turn: 2.3, tilt: 0.2, open: 0.3, lift: -0.3, low: 0.03 };
const WORKS = { ...N(0.6, 0.9, 0.9, 0.3, -0.6, -1.1, -1.2), low: 0.06 };
const HABITS = [
  ['dance', [[0.3, {}], [1.1, { ...BOW, low: 0.1, pitch: 0.2, open: 0.5, lift: 0.3 }], [1.7, { ...TALL, low: 0.16, open: 0.3 }], [2, HOP, 'out'], [2.34, { ...TALL, low: 0.12, open: 0.6 }, 'in'], [3, { ...BOW, low: 0.1, pitch: 0.2, twist: 0.3, open: 0.6, lift: 0.4 }], [3.6, { ...TALL, low: 0.18, open: 0.3 }], [3.92, { ...HOP, twist: 0.3, up: 0.66 }, 'out'], [4.3, { ...TALL, low: 0.12, open: 0.8, lift: 0.4 }, 'in'], [5.4, { ...TALL, open: 0.9, lift: 0.5, h: 0.3, jaw: 0.5 }], [6.8, {}]]],
  ['preens', [[0.3, {}], [1.3, PREEN], [2.2, { ...PREEN, jaw: 0.4, turn: 2.6, h: -1.6 }], [3.2, { ...PREEN, jaw: 0.1, turn: 2, open: 0.4 }], [3.8, { ...PREEN, jaw: 0.4, turn: 2.6, h: -1.6 }], [4.8, { ...PREEN, turn: 2, open: 0.4 }], [5.3, { rattle: 0.8, open: 0.1 }], [6.4, {}]]],
  ['roosts', [[0.3, {}], [1.4, { ly: 0.56, lz: 0.16, lt: 1.1, lx: -0.06, roll: -0.03 }], [2.8, { ...ROOST, shut: 0.6 }], [3.4, { ...ROOST, shut: 1 }], [7, { ...ROOST, shut: 1 }], [7.4, { ...TALL, ly: 0.4, lt: 0.9, lz: 0.1, lx: -0.06 }, 'out'], [8.6, {}]]],
  ['folds', [[0.3, {}], [1.2, WORKS], [1.5, { ...WORKS, crane: 0.1, jaw: 0.2 }], [2, { ...WORKS, crane: 0.4, n4: -1.5 }], [2.4, { ...WORKS, crane: 0.6, tilt: 0.3 }], [2.9, { ...WORKS, crane: 0.8, tilt: -0.3, n4: -1.5 }], [3.4, { ...WORKS, crane: 1 }], [4.2, { ...TALL, crane: 1, h: 0.2 }], [4.4, { ...TALL, crane: 1, fly: 0.05, jaw: 0.5, h: 0.3 }], [7, { ...TALL, crane: 1, fly: 1, h: 0.66, yaw: 0.5 }, 'lin'], [8.2, { ...N(0.8, 1.2, 1.4, 1, 0.2, -0.5, -0.8), crane: 0, fly: 1, shut: 0.6 }], [9.4, {}]]],
];
export const CRANEWYRM_KIND = { habits: HABITS, beat: { every: 11 } };
const { every: EVERY } = CRANEWYRM_KIND.beat;

const mixed = ([a, b, k]) => { const out = {}; for (const q in REST) out[q] = lerp(a?.[q] || 0, b?.[q] || 0, k); return out; };
const FEET = ['l', 'r'];

/** Its pose this frame. */
export function goes(m, dt, info, move) {
  const { parts: p, walk: W } = m.model;
  const { ctx, s, windS, enraged, atk } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.paper ||= { calm: 1, sway: { x: 0, v: 0 }, tail: { x: 0, v: 0 }, neck: { x: 0, v: 0 }, jolt: 0, shut: 0, keen: 0 });
  const C = carriage(m, dt, { t, look, breaths: 1.5, every: 3.6, spring: 0.6 });
  const { pace, run, a } = C;
  const calm = !atk && !m.special && /^(idle|wander)$/.test(m.state || 'idle');
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  B.jolt = max(hk, B.jolt - dt * 2);

  const G = glance(m, t, EVERY);
  const T = G.into * EVERY;
  if (calm) { if (T < 0.3) B.habit = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null; } else B.habit = null;
  const cast = m.special && !m.special.broken ? specialKeys(m, SPECIAL) : null;
  const at = move || cast;
  const P = move ? along(move.rows, REST, s, windS, move.wind) : cast ? mixed(cast) : B.habit ? along(B.habit[1], REST, T, 1, 1) : REST;
  const own = at ? 1 : ramp(0.6, 1, C.still);
  const v = (k) => P[k] * own;
  m.habit = !at && own > 0.5 && B.habit && T > 0.3 && T < B.habit[1].at(-1)[0] ? B.habit[0] : null;
  const rate = soon(dt, at ? 52 : 14);
  const hunt = 1 - B.calm;
  const shiver = v('rattle') * sin(t * 34) + 0.7 * B.jolt * sin(t * 46);

  /* Its body, high on two legs, and it leans with them. */
  const b = p.body;
  const low = v('low') + 0.03 + pace * (0.03 + 0.05 * run) + hk * 0.06;
  b.position.x += (-C.roll * 0.9 + shiver * 0.012 - b.position.x) * rate;
  b.position.y += (V.body[1] * U - low + v('up') + C.rise + C.breath * 0.008 - b.position.y) * rate;
  b.position.z += (V.body[2] * U + v('fwd') - b.position.z) * rate;
  const tip = v('pitch') + 0.12 * run * pace + C.pitch - hk * 0.16;
  ease(b, tip, v('twist') + C.yaw0 * 1.2, C.roll * 0.8 + v('roll') + shiver * 0.03, rate);

  /* Its neck. At a walk its head stays where it is, and the body comes up under it, and then it goes on. */
  B.keen += ((at ? 0 : hunt) - B.keen) * soon(dt, 5);
  const bob = pace * (1 - 0.5 * run) * sin(2 * a + 0.5);
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.3, -0.5, 0.5), 30, 7, dt);
  const fold = spring(B.neck, hk * 0.5, 90, 7, dt);
  const up = NECK.map((n, i) => lerp(n, KEEN[i], B.keen) + v(`n${i}`) + 0.02 * C.breath * (i < 3 ? 1 : -1) + bob * [0.16, 0.1, 0, -0.1, -0.14, -0.06][i] - run * pace * [0.3, 0.34, 0.3, 0.2, 0.1, 0][i] + fold * [0.5, 0.6, 0.3, -0.3, -0.6, -0.3][i] + shiver * 0.03 * (i & 1 ? 1 : -1));
  const ahead = (at ? 0.2 : 1) * (1 - min(1, abs(v('yaw')))) * (1 - max(0, v('shut')));
  neckTo(p, up, 0.04 + v('h') + 0.1 * C.high * B.calm - 0.14 * B.keen - fold * 0.5 + 0.03 * C.breath, v('yaw') + (C.yaw * 1.1 + sway) * ahead - C.yaw0, v('tilt') + C.tilt * 1.4 * ahead + shiver * 0.06, tip, soon(dt, at ? 48 : 11), v('turn'));
  p.jaw.rotation.x += (0.36 * v('jaw') + 0.3 * hk + 0.04 * hunt + 0.05 * run * (1 + C.breath) - p.jaw.rotation.x) * soon(dt, at ? 40 : 14);
  const blink = max(0, 1 - abs(((t + 0.3 * sin(floor(t / 3.9) * 7)) % 3.9) - 1.4) / 0.08);
  B.shut += (clamp(v('shut') + hk, -0.3, 1) - B.shut) * soon(dt, 18);
  p.eyes.forEach((e) => e.scale.set(1, max(0.06, 1 - max(0, B.shut, blink)), 1));
  p.fire.color.setScalar(0.9 + 0.5 * enraged);

  /* Its wings; when it runs it holds them off its sides, and everything it is made of rustles as it breathes. */
  const open = v('open') + 0.22 * run * pace + 0.12 * hunt * (at ? 0 : 1) + 0.16 * B.jolt;
  p.wings.forEach((g, i) => {
    const own1 = m.habit === 'preens' ? (i === 0 ? 1 : 0.1) : 1;
    wingTo(p, i, clamp(open * own1, 0, 1), { lift: v('lift') * own1 + 0.1 * sin(2 * a + i * PI) * pace * run, sweep: v('sweep'), droop: v('droop') + 0.1 * C.breath, flap: v('flap') + shiver * 0.03, back: v('back') + 0.02 * C.breath }, soon(dt, at ? 46 : 9));
  });
  p.pleats.forEach(({ all }, i) => all.forEach((g, j) => { g.rotation.y = 0.012 * sin(t * 1.5 + j * 0.9 + i) + shiver * 0.05 * (j & 1 ? 1 : -1); }));

  /* Its tail, that comes out as a paper lantern does. */
  const lag = spring(B.tail, -(m.yawRate || 0) * 0.14 + 0.05 * sin(t * 0.9), 30, 6, dt);
  const long = max(0, v('long'));
  p.tail.forEach((g, i) => {
    ease(g, (i ? 0.1 : -0.34) + v('tail') * [0.9, 0.3, 0.1, 0, 0, 0, 0][i] + v('curl') * [0, 0.16, 0.24, 0.24, 0.2, 0.16, 0.1][i] - tip * (i ? 0 : 0.7) + 0.05 * sin(t * 1.1 - i * 0.7) + 0.04 * bob, (lag + v('wag') * 0.34) * (i ? 1 : 0.7) + pace * 0.07 * sin(a - i * 0.5), 0, soon(dt, at ? 34 : 12));
    g.position.z = i ? -V.joint * U * (1 + 0.55 * long) : (V.tail[2] - V.body[2]) * U;
    g.children.forEach((o) => { if (o.isMesh) o.scale.z = 1 + 0.55 * long; });
  });
  p.tuft.position.z = -V.joint * U * (1 + 0.55 * long);
  ease(p.tuft, 0.2 + 0.1 * sin(t * 1.3), 0, 0.2 * lag, soon(dt, 12));

  /* One more of them. It is never right. */
  const made = v('crane');
  p.small.visible = made > 0.06;
  if (!p.small.visible) p.small.position.y = 40 * U;
  else {
    const fly = v('fly');
    p.tip.getWorldPosition(_w);
    m.model.root.worldToLocal(_w);
    const q = (B.from ||= new THREE.Vector3());
    if (fly < 0.02) q.copy(_w);
    p.small.position.set(q.x + 1.1 * sin(fly * 4), q.y + 2.2 * fly + 0.05 * sin(t * 9), q.z + 0.2 + 1.2 * sin(fly * 2.4));
    p.small.rotation.set(-0.2, fly * 3.4 + 0.5, fly ? 0.2 : 0);
    p.small.scale.setScalar(max(0.05, made * (fly < 0.9 ? 1 : 1)));
    p.small.flaps.forEach((g) => { g.rotation.z = g.side * (fly > 0.01 ? 0.3 + 0.7 * sin(t * 11) : 1.3 - 0.9 * made); });
  }

  /* Its legs. */
  W.busy = AT_IT;
  const spin = v('spin');
  const turning = atk === 'tailcrease' ? ramp(0.1, 0.6, spin) * (1 - ramp(TAU - 0.5, TAU, spin)) : 0;
  W.legs.forEach((L, i) => {
    const f = FEET[i];
    let [x, y, z, tipped] = ['x', 'y', 'z', 't'].map((k) => v(f + k));
    L.held = at ? max(ramp(0.1, 0.4, tipped), turning, ramp(0.05, 0.3, v('up'))) : ramp(0.02, 0.2, max(y, v('up')));
    if (turning) { y += 0.2 * turning * max(0, sin(spin * 2 + i * PI)); z += 0.06 * turning * cos(spin * 2 + i * PI); }
    poseFoot(m.model, i, x, y + v('up'), z, tipped);
  });
  return { spin: wrap(spin) };
}

/* ------------------------------------------------------------ its end ------------------------------------------------------------ */

/** When: its legs fold under it; its wings are shut, and its neck is laid along its back; it is a heap of letters; and there is one of them that is not. */
export const DONE = { down: 0.7, shut: 1.5, folds: 1.7, heap: 2.4, up: 2.6, gone: 4.2 };

export function goesDown(m, dt, u, { sfx, safe }) {
  const { root, parts: p } = m.model;
  const B = (m.paper ||= {});
  const k = soon(dt, 14);
  const cry = ramp(0, 0.2, u) * (1 - ramp(0.4, 0.8, u));
  const down = ramp(0.24, DONE.down, u);
  const shut = ramp(0.6, DONE.shut, u);
  const heap = ramp(DONE.folds, DONE.heap, u);
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  const b = p.body;
  b.position.x += (0 - b.position.x) * k;
  b.position.z += (0 - b.position.z) * k;
  ease(b, -0.2 * cry + 0.04 * down, 0, 0, k);
  // It folds flat, one way and then the other.
  b.scale.set(1 - 0.5 * heap, max(0.03, 1 - 0.97 * ramp(DONE.folds, DONE.folds + 0.34, u)), max(0.06, 1 - 0.8 * ramp(DONE.folds + 0.3, DONE.heap, u)));
  const stands = V.body[1] * U + 0.05 * cry;
  b.position.y = 0;
  const lies = under(root, (B.keel ||= [[b, 0, -10 * U, 0, 0], [b, 0, -6 * U, -14 * U, 0]]));
  b.position.y = lerp(stands, lies + 0.02, down ** 1.6);
  const up = NECK.map((n, i) => lerp(n + cry * [0.3, 0.1, -0.1, -0.1, 0, 0.3][i] - down * (1 - shut) * [0.4, 0.5, 0.5, 0.5, 0.6, 0.6][i], [1.7, 2.3, 2.9, 3.1, 3.14, 3.14][i], shut));
  neckTo(p, up, lerp(0.3 * cry - 0.5 * down, 3.1, shut), 0.2 * down * (1 - shut), 0, b.rotation.x, k);
  p.jaw.rotation.x += (0.5 * cry - p.jaw.rotation.x) * k;
  p.eyes.forEach((e) => e.scale.set(1, max(0.06, 1 - ramp(1.1, 1.5, u)), 1));
  const open = max(cry, down * (1 - shut));
  p.wings.forEach((_, i) => wingTo(p, i, open, { lift: 0.5 * cry - 0.16 * down * (1 - shut), sweep: -0.1, droop: 0.1 * (1 - shut), back: -0.44 * shut }, k));
  p.tail.forEach((g, i) => { ease(g, i ? 0.06 * (1 - shut) : -0.1, lerp(0, 0.62, shut) * (i ? 1 : 0.5), 0, k); g.position.z += ((i ? -V.joint * U : (V.tail[2] - V.body[2]) * U) - g.position.z) * k; });
  m.model.walk.legs.forEach((L, i) => poseFoot(m.model, i, 0, 0.34 * down, -0.5 * down, 0.3 * down));
  p.legs.forEach((g) => { g.visible = heap < 0.3; });
  b.visible = heap < 0.99;
  hangs(m.model);
  // There is one left over, and it goes.
  const one = ramp(DONE.heap - 0.2, DONE.heap + 0.1, u);
  const goes = max(0, u - DONE.up);
  p.small.visible = one > 0.02;
  p.small.scale.setScalar(max(0.05, one * 1.5));
  p.small.position.set(0.5 * sin(goes * 1.6), 0.24 + 0.5 * goes * goes + 0.05 * sin(u * 13) * min(1, goes * 4), 0.3 + 0.8 * goes);
  p.small.rotation.set(-0.3 * min(1, goes * 2), 0.4 * sin(goes * 1.6), 0);
  p.small.flaps.forEach((g) => { g.rotation.z = g.side * (goes ? 0.3 + 0.8 * sin(u * 12) : 0.2); });
  p.fire.color.setScalar(0.9);

  const beat = (key, at, f) => { if (B[key] || u < at) return; B[key] = true; safe(f); };
  const g = m.game;
  const flock = (n, r, rise) => { for (let i = 0; i < n; i++) { const a = (i + 0.5) * (TAU / n); g.fx.emit(m.x + sin(a) * r, m.y + 0.5, m.z + cos(a) * r, sin(a) * 1.6, rise, cos(a) * 1.6, [0xe8dcc0, 0xfff6e0, 0xb09a72][i % 3], 0.16, 1.5, 2); } };
  beat('sinks', DONE.down, () => { flock(14, 1.8, 2.6); sfx(g, 90, 0.5, 'square', 0.14, -40); g.shake(0.35); });
  beat('shuts', DONE.shut, () => { sfx(g, 420, 0.16, 'sawtooth', 0.08, -240); sfx(g, 300, 0.3, 'triangle', 0.08, -120); });
  beat('folds', DONE.folds + 0.34, () => { flock(18, 1.4, 3.4); sfx(g, 240, 0.2, 'sawtooth', 0.09, -140); });
  beat('heaps', DONE.heap, () => { flock(18, 0.7, 4.4); g.vfx.glow(m.x, m.y + 0.6, m.z, 0xfff0c8, 2, 0.9); sfx(g, 520, 0.9, 'triangle', 0.1, 0); });
  beat('wishes', DONE.up, () => { sfx(g, 784, 1.2, 'triangle', 0.09, 0); sfx(g, 1176, 1.4, 'sine', 0.05, 0); });
  return exp(-u);
}
