import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../data/grandBosses.js';
import { carriage, clamp, ease, glance, lerp, ramp, smooth, soon, spring } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { giveFeet, poseFoot, settleFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { swing } from '../man.js';
import { along } from './fighterBody.js';
import { carriedOn } from './leap.js';
import { TOAD, TOAD_U as U, puffgutForm } from './puffgutForm.js';

/**
 * Puffgut, the Bellows Toad: how his pieces (src/entities/grand/puffgutForm.js) hang together, and how he goes: a leg at a time, as if each of them had to be
 * talked to first.
 *
 *   tonguelash    he draws his head in, and looks; and his tongue has been to the other end of the hall and is on its way back
 *   bellyflop     he goes down behind, and is in the air, all of it; and comes down flat
 *   puffballs     he shakes himself like a dog, and the row of them goes up off his back
 *   bellowsblast  he fills, and fills, and there is no toad left, only bag; and he lets go of it
 *   wallowthump   the front of him up, with both hands; and down
 *
 * Left alone he blows, three good slow ones, at where the forge was; follows a fly, and there is no fly; wipes his eye with the back of his hand; and sleeps, and the
 * garden goes up and down. At the end the wind goes out of him, all of it, for a long time.
 */
const { abs, acos, atan2, cos, exp, floor, max, min, PI, sin } = Math;
const V = TOAD;
const NEVER = { test: () => false };
const AT_IT = /wind|tonguelash|bellyflop|puffballs|bellowsblast|wallowthump|recover/;
const SIDES = [1, -1];
const PIECES = 11;
export const B_SCALE = GRAND_BOSSES.puffgut.scale;
const LEAP = { boss: GRAND_BOSSES.puffgut, kit: GRAND_KITS.puffgut.kit, skill: GRAND_BOSSES.puffgut.skills.bellyflop };
/** How far his tongue goes, in metres of the model from where he stands. */
const FAR = (GRAND_KITS.puffgut.kit.skills.tonguelash.l - 0.3) / B_SCALE;

export function buildPuffgut() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const form = puffgutForm();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const from = (at, base, side = 1, other = 1) => [at[0] * side - base[0] * other, at[1] - base[1], at[2] - base[2]];
  const pairOf = (parent, id, at, base) => SIDES.map((side, i) => Object.assign(joint(Array.isArray(parent) ? parent[i] : parent, from(at, base, side, Array.isArray(parent) ? side : 1), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const body = joint(root, V.body, 'hull');
  const head = joint(body, from(V.head, V.body), 'head');
  const jaw = joint(head, from(V.jaw, V.head), 'jaw');
  const sac = joint(jaw, from(V.sac, V.jaw), 'sac');
  const eyes = pairOf(head, 'eye', V.eye, V.head);
  const arms = pairOf(body, 'arm', V.arm, V.body);
  const fores = pairOf(arms, 'fore', V.fore, V.arm);
  const hands = pairOf(fores, 'hand', V.hand, V.fore);
  const thighs = pairOf(body, 'thigh', V.thigh, V.body);
  const shins = pairOf(thighs, 'shin', V.shin, V.thigh);
  const feet = pairOf(shins, 'foot', V.foot, V.shin);
  const puffs = V.puffs.map(([x, y, z], i) => joint(body, from([x, y, z], V.body), `puff${i}`));
  const cups = V.puffs.map(([x, y, z, r]) => { const c = joint(body, from([x, y, z], V.body), 'cup'); c.userData.size = r / 4.2; c.scale.setScalar(0.001); return c; });
  const ferns = V.ferns.map((at, i) => { const f = joint(body, from(at, V.body), 'fern'); f.scale.setScalar([1, 1.1, 0.85][i]); return f; });
  // His tongue is not on his jaw but from it: it goes where it is sent, whatever his head does.
  const lick = joint(root, [0, 0, 0], null);
  const links = Array.from({ length: PIECES }, () => joint(lick, [0, 0, 0], 'tongue'));
  const lash = joint(lick, [0, 0, 0], 'lash');
  lick.visible = false;
  const legs = [
    ...arms.map((hip, i) => ({ hip, knee: fores[i], foot: hands[i], bend: -1, sole: V.hand[1] * U, toe: 9 * U, heel: 3 * U, wide: 1.1 })),
    ...thighs.map((hip, i) => ({ hip, knee: shins[i], foot: feet[i], bend: 1, sole: V.foot[1] * U, toe: 19 * U, heel: 3 * U, wide: 1.2 })),
  ];
  const model = {
    root, body, mat, tris: form.tris,
    parts: { body, head, jaw, sac, eyes: head, lids: eyes, arms, fores, hands, thighs, shins, feet, puffs, cups, ferns, lick, links, lash, fire, legs: legs.map((l) => l.hip), strikers: [{ node: lash, kind: 'claw' }, ...hands.map((node) => ({ node, kind: 'claw' }))] },
  };
  giveFeet(model, { legs, lift: 0.3, soft: 0.04, stride: 0.62, stay: [0.74, 0.6], heels: false, roll: 0.6, busy: AT_IT, air: NEVER, give: 0.5, round: 1 });
  model.walk.legs.forEach((L, i) => poseFoot(model, i));
  model.settle = (m, dt) => { settleFeet(m, dt); reaches(m); };
  bags(model.parts, 0.16);
  return model;
}
/** His throat, `k` full: in the middle of a breath it is 0.2, and at 1 there is more of it than of him. */
function bags(p, k) {
  const s = lerp(0.66, 1.42, k);
  p.sac.scale.set(s * 1.06, lerp(0.7, 1.2, k), s);
}

/* ------------------------------------------------------------ what he does with himself ------------------------------------------------------------ */

/*
 * fwd, up in metres of the model; rear: the front of him up; hump: the back; twist and roll of all of him; sq: how far squashed; flat: he lies on his belly; nod (down), turn
 * (to his left), tilt; jaw; puff: how full his throat is; lick: how far out his tongue is; shake; shut: his eyes; gone: how much of a leap is behind him; free: his feet are off the floor;
 * and his hands and his feet from where they are: out, up, ahead, toes down; `l` is for the left hand alone.
 */
const REST = Object.fromEntries(['fwd', 'up', 'rear', 'hump', 'twist', 'roll', 'sq', 'flat', 'nod', 'turn', 'tilt', 'jaw', 'puff', 'lick', 'shake', 'shut', 'gone', 'free', ...['h', 'k', 'l'].flatMap((f) => ['x', 'y', 'z', 't'].map((k) => f + k))].map((k) => [k, 0]));

const DRAWN = { rear: 0.06, fwd: -0.24, nod: 0.06, hump: -0.04, puff: 0.35, sq: 0.1 };
const TONGUE = [
  [-1.1, {}],
  [-0.66, { ...DRAWN, turn: 0.1, tilt: 0.1 }, 'out'],
  [-0.2, { ...DRAWN, fwd: -0.34, nod: -0.02, shut: 0.35, puff: 0.5 }],
  [-0.1, { ...DRAWN, fwd: -0.36, jaw: 0.2, shut: 0.2, puff: 0.5 }],
  [0, { fwd: 0.26, rear: -0.05, nod: -0.02, jaw: 0.62, lick: 1 }, 'in'],
  [0.12, { fwd: 0.24, rear: -0.05, nod: -0.02, jaw: 0.62, lick: 1, shake: 0.4 }],
  [0.36, { fwd: 0.04, jaw: 0.5, lick: 0.02 }, 'in'],
  [0.42, { fwd: -0.14, jaw: 0, nod: 0.12, shut: 1, puff: 0.3 }, 'out'],
  [0.62, { fwd: -0.06, nod: 0.1, shut: 0.9, puff: 0.1 }],
  [1.05, {}],
];
const DOWN = { rear: 0.14, hump: -0.08, fwd: -0.3, up: 0.02, sq: 0.22, nod: -0.12, puff: 0.2 };
const SPREAD = { free: 1, hx: 0.34, hz: 0.42, ht: 0.5, kx: 0.3, kz: -0.72, kt: 0.6 };
const FLAT = { free: 1, flat: 1, sq: 0.85, puff: 0.5, hx: 0.5, hz: 0.34, kx: 0.42, kz: -0.42, gone: 1, nod: -0.04 };
const FLOP = [
  [-1.35, {}],
  [-0.9, DOWN, 'out'],
  [-0.5, { ...DOWN, hump: -0.1, up: 0, sq: 0.4, shut: 0.3, shake: 0.25 }],
  [-0.38, { rear: 0.46, up: 0.5, fwd: 0, gone: 0.06, sq: -0.24, free: 1, hz: 0.1, hy: 0.4, kz: -0.3, kt: 0.7, nod: -0.1 }, 'in'],
  [-0.19, { ...SPREAD, up: 1.62, gone: 0.58, sq: -0.16, hy: 1.7, ky: 1.5, jaw: 0.3, puff: 0.7 }, 'out'],
  [-0.1, { ...SPREAD, up: 1.3, rear: -0.06, gone: 0.8, hy: 1.42, ky: 1.3, sq: -0.1, jaw: 0.3, puff: 0.8 }],
  [0, FLAT, 'in'],
  [0.07, { ...FLAT, sq: 1.25, jaw: 0.5, puff: 0.1, shut: 1 }, 'out'],
  [0.2, { ...FLAT, sq: 0.35, flat: 0.8, shut: 1, puff: 0.3 }],
  [0.34, { ...FLAT, sq: 0.95, shut: 0.8 }],
  [0.66, { ...FLAT, sq: 0.7, shut: 0.1 }],
  [0.94, { gone: 1, flat: 0.3, sq: 0.1, rear: 0.1, hx: 0.1, hz: 0.1, kx: 0.1, kz: -0.1 }],
  [1.3, { gone: 1 }],
];
const DOG = { up: 0.12, hx: 0.12, kx: 0.1, nod: 0.22, shut: 0.9 };
const SHAKES = [
  [-1.5, {}],
  [-1.14, { rear: -0.12, hump: 0.12, nod: 0.24, up: 0.02, puff: 0.1, sq: 0.14 }, 'out'],
  [-0.96, { ...DOG, shake: 1.4 }],
  [-0.3, { ...DOG, shake: 2.2, hump: 0.1 }],
  [-0.12, { ...DOG, shake: 0.6, hump: 0.02, nod: 0 }],
  [0, { rear: 0.06, nod: -0.3, up: 0.04, shut: 0, puff: 0.3 }, 'out'],
  [0.5, { rear: 0.06, nod: -0.34, tilt: 0.14, turn: 0.2, puff: 0.2 }],
  [1.1, {}],
];
const BLAST = [
  [-1.35, {}],
  [-1.06, { rear: -0.05, nod: 0.1, puff: 0.02, sq: 0.1 }],
  [-0.6, { rear: 0.1, fwd: -0.12, puff: 0.8, nod: -0.06, up: 0.06, hx: 0.06 }],
  [-0.16, { rear: 0.26, fwd: -0.34, puff: 1.4, nod: -0.12, up: 0.16, hx: 0.12, shake: 0.5, shut: 0.55, sq: -0.14 }, 'out'],
  [-0.08, { rear: 0.28, fwd: -0.38, puff: 1.46, nod: -0.14, up: 0.16, hx: 0.12, shake: 0.7, shut: 0.7, sq: -0.16 }],
  [0, { rear: -0.04, fwd: 0.3, puff: 0.7, nod: -0.06, jaw: 0.85, up: 0.08, hx: 0.16, sq: 0.1 }, 'in'],
  [0.3, { rear: -0.04, fwd: 0.22, puff: 0.3, nod: 0, up: 0.04, turn: 0.16, jaw: 0.95, hx: 0.16, sq: 0.2, shake: 0.5 }, 'lin'],
  [0.56, { rear: -0.08, fwd: 0.1, puff: 0, nod: 0.06, turn: -0.12, jaw: 0.6, sq: 0.34, up: -0.06, shake: 0.3 }],
  [0.8, { nod: 0.16, puff: 0, sq: 0.3, jaw: 0.2, shut: 0.5 }],
  [1.3, {}],
];
const UPON = { rear: 0.56, up: 0.4, fwd: -0.24, nod: 0.22, free: 1, hy: 1.1, hz: 0.12, hx: 0.16, ht: 0.3, puff: 0.5, hump: -0.12 };
const THUMP = [
  [-1.35, {}],
  [-0.98, { rear: -0.1, sq: 0.24, up: -0.08, nod: 0.12 }, 'out'],
  [-0.4, UPON, 'out'],
  [-0.12, { ...UPON, rear: 0.62, up: 0.44, hy: 1.4, puff: 0.9, jaw: 0.2 }],
  [0, { rear: -0.14, fwd: 0.06, sq: 0.5, nod: -0.06, hx: 0.24, hz: 0.1, puff: 0.1, up: -0.06, shut: 1 }, 'in'],
  [0.1, { rear: -0.06, fwd: 0.04, sq: 0.1, nod: -0.02, hx: 0.24, hz: 0.1, up: 0.04, shut: 1 }, 'out'],
  [0.24, { rear: -0.1, sq: 0.34, nod: 0.02, hx: 0.24, hz: 0.1, shut: 0.4 }],
  [0.6, { rear: -0.06, sq: 0.16, hx: 0.16, puff: 0.3 }],
  [1.1, {}],
];
export const MOVES = { tonguelash: { wind: 1.1, rows: TONGUE }, bellyflop: { wind: 1.35, rows: FLOP }, puffballs: { wind: 1.5, rows: SHAKES }, bellowsblast: { wind: 1.35, rows: BLAST }, wallowthump: { wind: 1.35, rows: THUMP } };

/** When each of them leaves his back, in seconds from when they come down. */
export const LEAVES = (i) => -0.84 + 0.09 * i;

const ASLEEP = { rear: -0.08, sq: 0.3, up: -0.08, nod: 0.16, shut: 1, puff: 0.1 };
const IN = { rear: 0.08, puff: 1, nod: -0.06 };
const OUT = { rear: -0.05, puff: 0.02, nod: 0.06, jaw: 0.24, fwd: 0.08 };
const HABITS = [
  ['blows', [[0.3, {}], [1.3, IN], [1.9, OUT, 'in'], [2.5, OUT], [3.5, IN], [4.1, OUT, 'in'], [4.7, OUT], [5.7, IN], [6.3, { ...OUT, jaw: 0.34 }, 'in'], [7, OUT], [8, { tilt: 0.16, turn: 0.2 }], [9, {}]]],
  ['hunts', [[0.3, {}], [0.9, { turn: 0.44, nod: -0.24 }], [1.5, { turn: 0.1, nod: -0.34 }], [2.1, { turn: -0.4, nod: -0.16, tilt: 0.1 }], [2.8, { turn: -0.36, nod: 0, tilt: 0.2 }], [2.92, { turn: -0.36, jaw: 0.5, lick: 0.3, fwd: 0.06 }, 'in'], [3.06, { turn: -0.36, jaw: 0.3, lick: 0.02 }, 'in'], [3.2, { turn: -0.34, nod: 0.12, shut: 1, puff: 0.5 }, 'out'], [3.8, { turn: -0.2, nod: 0.1, shut: 1, puff: 0 }], [4.8, { tilt: -0.14 }], [5.6, {}]]],
  ['wipes', [[0.3, {}], [1, { rear: 0.06, turn: -0.1, nod: 0.3, tilt: -0.24, roll: 0.05, lx: -0.1, ly: 0.72, lz: 0.26, lt: -0.3, shut: 0.6 }], [1.5, { rear: 0.06, turn: -0.1, nod: 0.34, tilt: -0.24, roll: 0.05, lx: -0.12, ly: 0.5, lz: 0.44, lt: 0.2, shut: 1 }], [2, { rear: 0.06, turn: -0.1, nod: 0.28, tilt: -0.24, roll: 0.05, lx: -0.1, ly: 0.8, lz: 0.26, lt: -0.3, shut: 1 }], [2.5, { rear: 0.06, turn: -0.1, nod: 0.34, tilt: -0.24, roll: 0.05, lx: -0.12, ly: 0.5, lz: 0.44, lt: 0.2, shut: 1 }], [3.2, {}]]],
  ['sleeps', [[0.4, {}], [2, ASLEEP], [8.4, ASLEEP], [8.8, { rear: 0.05, puff: 0.3, nod: -0.1 }, 'out'], [10, {}]]],
];
export const TOAD_KIND = { habits: HABITS, beat: { every: 12 } };
const { every: EVERY } = TOAD_KIND.beat;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

const [_h, _k, _a, _t] = [0, 1, 2, 3].map(() => new THREE.Vector3());
const ACROSS = new THREE.Vector3(1, 0, 0);
const [_q0, _q1, _q2] = [0, 1, 2].map(() => new THREE.Quaternion());
/** Turns `o` by `q`, which is the world's, where it is. */
const turnBy = (o, q) => { o.parent.getWorldQuaternion(_q1); o.quaternion.premultiply(_q2.copy(_q1).invert().multiply(q).multiply(_q1)); o.updateMatrixWorld(true); };
/**
 * His knees go out to the side of him as no other beast's do, which the walk (src/entities/footfall.js) makes nothing of: it leaves each foot a little short of where
 * it is put. So each leg is bent a little further, and turned, until it is there.
 */
function reaches(m) {
  const W = m.model.walk, k = m.obj.scale.y;
  if (m.dead) return;
  m.obj.updateMatrixWorld(true);
  for (const L of W.legs) {
    const hold = (1 - W.free) * (1 - L.carried);
    if (!(hold > 0.003) || !L.set) continue;
    L.foot.getWorldQuaternion(_q0);
    const way = _q0.clone();
    const t = L.roll > 0 ? L.toe : -L.heel, [c, s] = [cos(L.roll), sin(L.roll)];
    L.hip.getWorldPosition(_h);
    L.knee.getWorldPosition(_k).sub(_h);
    L.foot.getWorldPosition(_a).sub(_h);
    const ahead = (t - t * c + L.sole * s) * k;
    _t.set(L.x + ahead * sin(L.yaw), L.y + (L.sole * c + t * s) * k, L.z + ahead * cos(L.yaw)).sub(_h);
    _t.lerpVectors(_a, _t, hold);
    // Its knee, until the foot is as far off as the floor is.
    const [up, lo] = [_k.length(), _a.distanceTo(_k)];
    const bent = (far) => acos(clamp((up * up + lo * lo - far * far) / (2 * up * lo), -1, 1));
    _v.crossVectors(_k, _w.subVectors(_a, _k)).normalize();
    turnBy(L.knee, _q0.setFromAxisAngle(_v, bent(_a.length()) - bent(clamp(_t.length(), abs(up - lo) * 1.02, (up + lo) * 0.999))));
    // And then all of it.
    L.foot.getWorldPosition(_a).sub(_h);
    turnBy(L.hip, _q0.setFromUnitVectors(_a.normalize(), _t.normalize()));
    // (They are long feet: on a slope they lie along it.)
    const on = (d) => m.game?.world?.heightAt?.(L.x + sin(L.yaw) * d, L.z + cos(L.yaw) * d) ?? 0;
    const far = L.toe * k;
    way.multiply(_q2.setFromAxisAngle(ACROSS, -clamp(atan2(on(far) - on(0), far), -0.35, 0.35) * hold * (L.u < 1 ? 0 : 1)));
    L.foot.quaternion.copy(L.foot.parent.getWorldQuaternion(_q1).invert().multiply(way));
    L.foot.updateMatrixWorld(true);
  }
}

/** His pose this frame. */
export function goes(m, dt, info, move) {
  const { parts: p, walk: W } = m.model;
  const { ctx, s, windS, enraged, atk } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.toad ||= { calm: 1, puff: 0.16, jolt: 0, wob: { x: 0, v: 0 }, sway: { x: 0, v: 0 }, off: V.puffs.map(() => -99) });
  const C = carriage(m, dt, { t, look, breaths: 1.5, every: 5 });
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
  const fast = soon(dt, move ? 60 : 10);
  const shake = v('shake') * sin(t * 42);
  const late = v('shake') * sin(t * 42 - 1);

  /* His weight: it is all in the middle, and it goes on going. */
  const b = p.body;
  const rate = move ? soon(dt, 70) : soon(dt, 14);
  const heave = pace * sin(a * 2 + 0.6);
  const wob = spring(B.wob, 0.5 * B.jolt + 0.25 * heave, 90, 6, dt);
  const sq = clamp(v('sq') + wob * 0.3, -0.4, 1.4);
  const tall = 1 - 0.2 * sq + 0.014 * C.breath;
  const wide = 1 + 0.13 * max(0, sq) + 0.05 * min(0, sq) + 0.012 * C.breath;
  const sits = (V.body[1] + 1.2 * (tall - 1)) * U + v('up') + 0.02 * heave;
  const lies = (9.7 * tall + 0.5) * U;
  const ahead = atk === 'bellyflop' && s > -0.5 ? carriedOn(m, LEAP, v('gone'), s) / (m.baseScale || B_SCALE) : 0;
  B.ahead = ahead;
  b.position.x += (late * 0.03 - b.position.x) * rate;
  b.position.y += (lerp(sits, lies, clamp(v('flat'), 0, 1)) - b.position.y) * rate;
  b.position.z = V.body[2] * U + v('fwd') + ahead + 0.03 * pace * sin(a * 2) - hk * 0.07;
  const rear = (v('rear') + 0.02 * C.breath + 0.03 * heave - hk * 0.05) - v('hump');
  ease(b, -rear, v('twist') + 0.07 * pace * sin(a) + shake * 0.05, v('roll') + 0.05 * pace * cos(a) + shake * 0.16 + 0.03 * B.jolt * sin(t * 40), rate);
  b.scale.set(wide, tall, wide);

  /* His head goes round with what he looks at; his eyes go in when he swallows. */
  const hunt = calm ? 0 : 1;
  const sway = spring(B.sway, clamp((m.yawRate || 0) * 0.2, -0.3, 0.3), 30, 7, dt);
  const looks = (move ? 0 : 1) * (1 - 0.7 * min(1, abs(v('turn')) * 2));
  ease(p.head, v('nod') - b.rotation.x * 0.7 + (move ? 0 : 0.03 * hunt - 0.08 * C.high * (1 - hunt)) - hk * 0.16, v('turn') + (clamp(C.yaw, -0.5, 0.5) * 0.7 + sway) * looks + late * 0.1, v('tilt') + C.tilt * 0.4 * looks - b.rotation.z * 0.5, fast);
  p.jaw.rotation.x += (0.62 * v('jaw') + hk * 0.25 - p.jaw.rotation.x) * soon(dt, move ? 60 : 16);
  B.puff += ((move || m.habit === 'blows' ? max(0, v('puff')) : 0.16 + 0.1 * C.breath + v('puff')) - B.puff) * soon(dt, move ? 40 : 12);
  bags(p, B.puff);
  const g2 = glance(m, t, 3.1);
  const blink = calm || !move ? ramp(0.1, 0.13, g2.into) * (1 - ramp(0.17, 0.21, g2.into)) : 0;
  B.shut = clamp(max(v('shut'), blink, hk), 0, 1);
  for (const e of p.lids) { e.scale.y = 1 - 0.72 * B.shut; e.position.y = (V.eye[1] - V.head[1] - 2.4 * B.shut) * U; }
  p.fire.color.setScalar((0.74 + 0.16 * hunt + 0.3 * enraged) * (1 - 0.85 * B.shut));

  /* His hands and feet. */
  W.lies = v('free') > 0.02;
  W.busy = m.habit === 'wipes' && v('ly') > 0.02 ? { test: () => true } : AT_IT;
  W.legs.forEach((L, i) => {
    const side = i % 2 ? -1 : 1;
    const f = i < 2 ? 'h' : 'k';
    const one = i === 0 ? 1 : 0;
    L.held = atk === 'bellyflop' ? (v('free') > 0.02 || ahead > 0.02 ? 1 : 0) : atk === 'wallowthump' && i > 1 ? 0 : max(v('free') > 0.02 ? 1 : 0, one * ramp(0.02, 0.1, v('ly')));
    poseFoot(m.model, i, side * v(`${f}x`) + one * v('lx'), v(`${f}y`) + one * v('ly'), v(`${f}z`) + one * v('lz') + ahead, v(`${f}t`) + one * v('lt'));
  });
  licks(m, v('lick'), m.habit === 'hunts' ? v('turn') : 0, t);
  garden(m, dt, B, C, { s, atk, shake, heave, t });
  return {};
}

/** His tongue, `k` of the way out: from where his mouth is to the far end of the line, a little over the floor; it sags as it goes, and a wave runs back along it. */
function licks(m, k, turn, t) {
  const { parts: p, root } = m.model;
  p.lick.visible = k > 0.015;
  if (!p.lick.visible) return;
  p.jaw.updateWorldMatrix(true, false);
  root.worldToLocal(p.jaw.localToWorld(_v.set(0, 0.5 * U, 7 * U)));
  const far = k * (FAR - _v.z);
  _w.set(sin(turn) * far, lerp(_v.y, 0.24, min(1, k * 1.4)) - _v.y, cos(turn) * far);
  const long = _w.length();
  p.lick.position.copy(_v);
  p.lick.rotation.set(-Math.asin(clamp(_w.y / long, -1, 1)), Math.atan2(_w.x, _w.z), 0, 'YXZ');
  const at = (u) => -0.14 * k * sin(u * PI) + 0.05 * k * sin(u * 14 - t * 40) * u;
  p.links.forEach((o, i) => {
    const [u, w] = [i / PIECES, (i + 1) / PIECES];
    o.position.set(0, at(u), u * long);
    o.rotation.x = -Math.atan2(at(w) - at(u), long / PIECES);
    o.scale.set(1 - 0.25 * u, 1 - 0.25 * u, (long / PIECES / (V.link * U)) * 1.02);
  });
  p.lash.position.set(0, at(1), long - 2 * U);
}

/** What grows on him: it goes as he goes, a little after; and the puffballs that are gone come up again. */
function garden(m, dt, B, C, { s, atk, shake, heave, t }) {
  const { parts: p } = m.model;
  const lag = -p.body.rotation.x * 0.3;
  p.ferns.forEach((o, i) => swing(m, `fern${i}`, o, dt, { x: lag + 0.1 * heave + 0.05 * sin(t * 1.1 + i * 2), z: -shake * 0.5 - 0.1 * (m.yawRate || 0) + 0.04 * sin(t * 0.9 + i), rest: [[-0.1, 0, 0.35], [-0.1, 2, -0.35], [-0.35, 4, 0.2]][i], stiff: 60, damp: 3.4 }));
  p.puffs.forEach((o, i) => {
    if (atk === 'puffballs' && s > LEAVES(i) && s < 0.9) B.off[i] = t;
    const since = t - B.off[i];
    const k = smooth(ramp(5, 11, since));
    o.scale.setScalar(max(0.001, k));
    p.cups[i].scale.setScalar(max(0.001, p.cups[i].userData.size * (1 - ramp(3, 6, since))));
    o.rotation.set(lag * 0.4 + 0.04 * sin(t * 1.3 + i), 0, -shake * 0.3 + 0.03 * sin(t * 1.1 + i * 1.7));
  });
}

/* ------------------------------------------------------------ his end ------------------------------------------------------------ */

/** When: he is as full as he goes; the wind is out of him; his tongue is; and there is nobody there; and the whole of it. */
export const DONE = { fills: 0.6, empties: 2.3, lolls: 2.5, out: 2.9, gone: 4.2 };
export const POPS = (i) => 2.5 + 0.22 * i;
export function goesDown(m, dt, u, { sfx, safe }) {
  const { root, parts: p } = m.model;
  const B = (m.toad ||= { puff: 0.16, wob: { x: 0, v: 0 } });
  const k = soon(dt, 14);
  const full = ramp(0, DONE.fills, u) * (1 - ramp(DONE.fills + 0.1, DONE.empties, u));
  const flat = ramp(DONE.fills + 0.1, DONE.empties, u);
  const buzz = ramp(DONE.fills, DONE.fills + 0.15, u) * (1 - ramp(DONE.empties - 0.5, DONE.empties, u));
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  const b = p.body;
  const tall = 1 + 0.1 * full - 0.42 * flat;
  const wide = 1 + 0.1 * full + 0.14 * flat;
  b.scale.set(wide, tall, wide);
  b.position.x += (0.03 * buzz * sin(u * 70) - b.position.x) * k;
  b.position.y += (lerp(V.body[1] * U + 0.1 * full, (9.7 * tall + 0.4) * U, flat) - b.position.y) * k;
  b.position.z += (V.body[2] * U - b.position.z) * k;
  ease(b, -0.16 * full, 0.1 * buzz * sin(u * 9), 0.06 * buzz * sin(u * 61), k);
  ease(p.head, -0.12 * full + 0.1 * flat, 0, 0.16 * flat, k);
  p.jaw.rotation.x += (0.3 * buzz + 0.16 * flat - p.jaw.rotation.x) * k;
  B.puff += (1.5 * full - B.puff) * k;
  bags(p, max(0, B.puff));
  const shut = ramp(DONE.empties, DONE.out, u);
  for (const e of p.lids) { e.scale.y = 1 - 0.8 * shut; e.position.y = (V.eye[1] - V.head[1] - 3 * shut) * U; }
  p.fire.color.setScalar(max(0.02, 0.9 * (1 - shut)));
  m.model.walk.legs.forEach((L, i) => { const s = i % 2 ? -1 : 1; poseFoot(m.model, i, s * (i < 2 ? 0.44 : 0.36) * flat, 0, (i < 2 ? 0.3 : -0.3) * flat, 0); });
  // It comes out of the side of his mouth, and stays there.
  const out = 0.09 * ramp(DONE.lolls, DONE.lolls + 0.3, u);
  licks(m, out, 0.3, 0);
  p.ferns.forEach((o, i) => swing(m, `fern${i}`, o, dt, { x: 0.3 * flat, z: 0.1 * buzz * sin(u * 50 + i), rest: [[-0.1, 0, 0.35], [-0.1, 2, -0.35], [-0.35, 4, 0.2]][i], stiff: 60, damp: 3.4 }));
  const g = m.game;
  const beat = (key, at, f) => { if (B[key] || u < at) return; B[key] = true; safe(f); };
  p.puffs.forEach((o, i) => {
    const gone = u > POPS(i);
    o.scale.setScalar(gone ? 0.001 : o.scale.x);
    if (gone) p.cups[i].scale.setScalar(p.cups[i].userData.size);
    beat(`pop${i}`, POPS(i), () => { o.getWorldPosition(_v); g.fx.burst(_v.x, _v.y + 0.5, _v.z, [0xfff6e4, 0xd8cca0, 0xc8b88a], 18, 3, 0.1, 1); g.vfx.plume(_v.x, _v.y + 0.5, _v.z, { color: [0xfff6e4, 0xd8cca0, 0xc8b88a], count: 6, spread: 0.5, out: 1, up: 2, size: 0.8, life: 1.5, grow: 2, alpha: 0.5, lift: 1, drag: 1.5 }); sfx(g, 240 - 24 * i, 0.16, 'triangle', 0.1, -120); });
  });
  beat('cried', DONE.fills + 0.1, () => { sfx(g, 300, 1.6, 'sawtooth', 0.11, -230); sfx(g, 150, 1.7, 'triangle', 0.14, -100); });
  beat('down', DONE.empties - 0.3, () => { for (let i = 0; i < 8; i++) g.fx.dust(m.x + sin(i * 0.785) * 2.8, m.y, m.z + cos(i * 0.785) * 2.8, 4, 2, 0xc8b88a); sfx(g, 44, 0.6, 'square', 0.16, -14); g.shake(0.4); });
}
