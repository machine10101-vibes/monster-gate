import { DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Sphere, Vector3 } from 'three';
import { hash3 } from '../engine/voxel.js';
import { SUN } from '../data/greatSphinx.js';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { dropHeld, placeOf } from './fighterMoves.js';
import { buildMan, stance } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { giveStaff, walkStaff } from './plantedStaff.js';
import { COVERT, JAW_AT, PINION, QUILL, SCALE, STAFF, SUN_AT, SUN_MID, SUN_R, VIZIER_BONES, vizierForm } from './sunVizierForm.js';
import { TOMB_U } from './tombForm.js';

/**
 * How Horemkhu goes about it (his body is src/entities/sunVizierForm.js). The man in him never hurries: he walks with his staff, and
 * carries his scale before him, and it hangs plumb. The falcon in him cannot help itself: its head stays where it is while the rest
 * of him goes on under it, and looks from one thing to the next in jerks. Before he sends the noon at somebody he weighs them,
 * and the pan goes down; then it goes from the head of his staff, or his wings come open and he bows, and it goes from his brow.
 */
const { sin, cos, abs, max, min, hypot, floor, PI } = Math;
const U = TOMB_U;

const CALM = stance({ lean: 0.03, twist: 0.02, crouch: 0.02, rx: 0.23, ry: 0.01, rz: 0.81, re: -1.1, rb: -1.68, ra: -0.01, rr: -0.26, lx: -0.33, ly: -0.26, lz: 0.32, le: -1.64, x0: 0, z0: 0.04, x1: 0, z1: -0.04, hx: 0.02 });
const UP = stance({ lean: 0.04, twist: 0.06, turn: 0.03, crouch: 0.01, rx: 0.09, ry: 0.09, rz: 0.97, re: -1.36, rb: -1.68, ra: 0, rr: -0.08, lx: -0.63, ly: -0.42, lz: 0.15, le: -1.58, z0: 0.1, z1: -0.1, hx: 0.04 }, CALM);

/* What he gets up to, by how far into it he is, 0 to 1. */
const between = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** The scale held up before his eyes; a peck; the heart torn out of the pan, thrown back and swallowed; and the next one. */
const EATS = { lifts: between(0.08, 0.22, 0.66, 0.78), aims: 0.3, takes: 0.36, gulps: [0.42, 0.56], next: [0.8, 0.86] };
const pecks = (u) => ramp(EATS.aims, EATS.takes, u) * (1 - ramp(EATS.takes, EATS.takes + 0.03, u));
const tossed = between(EATS.takes, EATS.takes + 0.04, 0.58, 0.64);
/** One wing out, and his bill down the length of a feather, and again. */
const PREENS = { out: between(0.08, 0.2, 0.74, 0.84), turns: between(0.14, 0.2, 0.72, 0.78), shakes: [0.8, 0.94] };
const strokes = (u) => (u > 0.22 && u < 0.7 ? ((u - 0.22) / 0.16) % 1 : 0);
/** Both of them, to the sun. */
const BASKS = between(0.1, 0.3, 0.72, 0.88);
/** How far off is it? Up, down, to the side; and then the other way up. */
const GAUGES = { bobs: [0.12, 0.46], over: between(0.5, 0.56, 0.8, 0.86) };
const bobbing = (u) => (u > GAUGES.bobs[0] && u < GAUGES.bobs[1] ? min(1, (u - GAUGES.bobs[0]) * 30, (GAUGES.bobs[1] - u) * 30) : 0);

const blend = (k, A, B) => { const out = {}; for (const q in B) out[q] = lerp(A[q], B[q], k); return out; };
const HELD = { lx: -1.84, ly: 0.27, lz: 0.35, le: -1.08 };
const BASK = { lx: -0.33, ly: -0.61, lz: 0.86, le: -1.63 };

export const VIZIER_KIND = {
  calm: CALM, up: UP,
  shots: ['lance', 'brow'],
  run: { lean: 0.16, crouch: 0.05, rx: -0.05, ry: 0.01, rz: 0.82, re: -1.1, rb: -1.62, ra: 0, rr: -0.07, lx: -0.69, ly: -0.25, lz: 0.48, le: -1.55 },
  habits: [
    ({ into: u }) => { const [k, p, g] = [EATS.lifts(u), pecks(u), tossed(u)]; return { ...blend(k, CALM, HELD), lean: 0.03 + 0.08 * k + 0.2 * p - 0.1 * g, hx: 0.02 + 0.16 * k + 0.5 * p - 0.8 * g, jaw: 0.9 * p + 0.5 * g * (0.5 + 0.5 * sin(u * 150)) }; },
    ({ into: u }) => { const k = PREENS.turns(u); const f = strokes(u); return { lean: 0.03 + 0.05 * k, twist: 0.02 - 0.24 * k, roll: -0.05 * k, hy: -1.75 * k, hx: 0.02 + (0.1 + 0.5 * f) * k, hz: 0.3 * k, jaw: 0.24 * k * (0.5 + 0.5 * sin(u * 190)) }; },
    ({ into: u }) => { const k = BASKS(u); return { ...blend(k, CALM, BASK), lean: 0.03 - 0.12 * k, hx: 0.02 - 0.42 * k }; },
    ({ into: u }) => { const [b, o] = [bobbing(u), GAUGES.over(u)]; return { lean: 0.03 + 0.05 * b + 0.12 * o, hx: 0.02 + 0.06 * b, hz: 1.5 * o, hy: 0.16 * o }; },
  ],
  blows: {
    // The staff straight up, and the scale before him; it comes down, and the noon goes along it.
    lance: [
      stance({ lean: -0.1, twist: 0.3, turn: 0.2, crouch: 0.05, rx: -1.18, ry: -0.21, rz: 0.35, re: -1.35, rb: -1.71, lx: -0.48, ly: -0.08, lz: 0.72, le: -1.5, z0: 0.2, z1: -0.3, hx: -0.1, hy: -0.3, ra: 0.19, rr: 0.51 }, UP),
      stance({ lean: 0.3, twist: -0.35, turn: -0.3, crouch: 0.12, fwd: 0.14, rx: -1.18, ry: 0.07, rz: 0.58, re: -1.22, rb: -0.14, lx: -0.27, ly: -0.43, lz: 0.75, le: -1.94, z0: 0.46, z1: -0.4, hx: -0.12, hy: 0.35, ra: 0.21, rr: 0.29 }, UP), { swing: 0.2, late: 0.04, past: 0.08, hold: 0.3, back: 0.7 },
    ],
    // His wings, his arms, his face to the ceiling; and he bows.
    brow: [
      stance({ lean: -0.2, crouch: 0.02, rx: 0.15, ry: 0.07, rz: 1.13, re: -1.43, rb: -1.52, lx: -0.45, ly: -0.47, lz: 1.07, le: -1.52, z0: 0.1, z1: -0.1, hx: -0.45, ra: 0, rr: 0.17 }, UP),
      stance({ lean: 0.4, crouch: 0.12, rx: -0.42, ry: 0, rz: 0.69, re: -1.1, rb: -1.56, lx: -0.4, ly: -0.4, lz: 1.36, le: -1.62, z0: 0.24, z1: -0.24, hx: 0.3, ra: 0, rr: 0.09 }, UP), { swing: 0.18, late: 0.02, past: 0.08, hold: 0.4, back: 0.8 },
    ],
  },
  stagger: stance({ lean: -0.18, twist: 0.26, turn: 0.1, crouch: 0.1, rx: -0.54, ry: -0.29, rz: 0.64, re: -0.84, rb: -1.08, lx: -0.25, ly: -0.62, lz: 1.08, le: -1.66, z0: 0.16, z1: -0.34, hx: -0.4, hy: 0.4, hz: -0.3, jaw: 1, ra: 0.44, rr: 0.68 }, CALM),
  beat: { breaths: 0.7, every: 7.4, slouch: 0.02 },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, draw: s == null ? 0 : s < 0 ? smooth(ramp(-wind, -0.08, s)) : 1 - ramp(0.1, 0.6, s) };
    gazes(m, dt, C, does);
    // It goes back through his fist as it comes level.
    walkStaff(m, dt, { free: (blow === 'lance' && s != null) || m.state === 'stagger', slip: blow === 'lance' && s != null ? -9 * U * ramp(-0.24, 0, s) * (1 - ramp(0.4, 0.8, s)) : 0 });
    weighs(m, dt, C, does);
    spreads(m, dt, C, does);
    shines(m, dt, C, does);
    sheds(m, C, does);
  },
  fall: { way: 1, knees: 0.7, down: 1.5, gone: 3.6, drop: null },
  fallen: bowsOut,
};
/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one && m.fighting.one === VIZIER_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _a = new Vector3();
const _d = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _s = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const DOWN = new Vector3(0, -1, 0);
const at = (o, [x, y, z]) => o.set(x * U, y * U, z * U);

/* ------------------------------------------------------------ a falcon's head ------------------------------------------------------------ */

const NECK = VIZIER_BONES.neck;
const BIG = 1.2;
/** Where it looks: one place, and then another; and which way over it holds its head to see it. */
function gazes(m, dt, C, { s, draw }) {
  const { parts: p, walk: W } = m.model;
  const t = clock(m);
  const G = (m.gazes ||= { at: 0, y: 0, x: 0, z: 0, off: 0 });
  // Whoever it is that he is after, he does not look away from.
  const up = m.man?.up || 0;
  const wide = (1 - 0.75 * up) * (1 - 0.6 * C.pace) * (s == null ? 1 : 0) * (1 - min(1, [0, 1, 2, 3].reduce((k, n) => k + habitOf(m, n), 0)));
  const n = floor(t / 1.35 + 0.35 * sin(t * 0.7));
  const r = (k) => hash3(n, k, 0, 821) - 0.5;
  const k = soon(dt, 34);
  G.y += (1.5 * r(1) * wide - G.y) * k;
  G.x += (0.36 * r(2) * wide - G.x) * k;
  G.z += (0.7 * r(3) * (wide + 0.35 * up * (s == null ? 1 : 0)) - G.z) * k;
  p.head.rotation.y += G.y;
  p.head.rotation.x += G.x;
  p.head.rotation.z += G.z;
  // It keeps level, whatever his shoulders do.
  p.head.rotation.x -= 0.7 * (p.body.rotation.x - 0.04) * (1 - draw) * (m.state === 'stagger' ? 0 : 1);
  p.head.rotation.z -= 0.8 * p.body.rotation.z;
  /* Two steps to a stride: it stays behind while he goes on under it, and catches up all at once. */
  const f = (W.phase * 2) % 1;
  const lag = (f < 0.7 ? lerp(1.8, -1.5, f / 0.7) : lerp(-1.5, 1.8, smooth((f - 0.7) / 0.3))) * min(1, C.pace * 1.3) * (1 - 0.6 * C.run);
  const u = C.into;
  const b = habitOf(m, 3) * bobbing(u);
  const g = floor(u * 34) * 1.9;
  G.off += (lag - G.off) * soon(dt, 60);
  G.bx = lerp(G.bx || 0, 1.3 * b * sin(g), soon(dt, 26));
  G.by = lerp(G.by || 0, 1.1 * b * cos(g * 1.6), soon(dt, 26));
  p.head.position.set((NECK[0] + G.bx) * U, (NECK[1] + G.by - 0.3 * C.run) * U, (NECK[2] + G.off + 0.8 * b + 1.6 * habitOf(m, 0) * pecks(u)) * U);
}

/* ------------------------------------------------------------ the scale ------------------------------------------------------------ */

/** What his left fist is shut on; how far below it the beam is. */
const GRIP = [1.1 * U, -3.1 * U, 0.2 * U];
const HANG = SCALE.hang * U;
/** How big what lies in the pans is, for how it was carved. */
const HEART = 1.25;
const PAN = [[-SCALE.arm, -0.8, 0], [SCALE.arm, -0.8, 0]];
/** It hangs from his fist. `S.tip`: how far the pan with the heart has gone down. */
function weighs(m, dt, C, { s, wind, blow, draw }) {
  const { root, parts: p } = m.model;
  const S = (m.scale ||= { x: { x: 0, v: 0 }, z: { x: 0, v: 0 }, px: { x: 0, v: 0 }, pz: { x: 0, v: 0 }, tip: { x: 0, v: 0 }, yaw: 0, was: null, has: 1 });
  const t = clock(m);
  placeOf(p.handL, root, _m);
  _v.set(...GRIP).applyMatrix4(_m);
  S.was ||= _v.clone();
  // His fist goes, and it comes after: the cord a little, the pans rather more.
  for (const [q, o, a] of [[S.x, S.px, 'x'], [S.z, S.pz, 'z']]) { const d = clamp(_v[a] - S.was[a], -0.2, 0.2); q.x -= d * 0.28; o.x -= d * 0.4; }
  S.was.copy(_v);
  const v = min(5, hypot(m.avx || 0, m.avz || 0));
  spring(S.x, 0.004 * sin(t * 1.4) - 0.01 * (m.yawRate || 0), 70, 7, dt);
  spring(S.z, -0.007 * v, 70, 7, dt);
  spring(S.px, 0.008 * sin(t * 1.9), 40, 6, dt);
  spring(S.pz, 0.008 * sin(t * 1.5 + 1) - 0.012 * v, 40, 6, dt);
  for (const q of [S.x, S.z]) q.x = clamp(q.x, -0.09, 0.09);
  for (const q of [S.px, S.pz]) q.x = clamp(q.x, -0.15, 0.15);
  const eats = habitOf(m, 0);
  const u = C.into;
  const gone = eats && u > EATS.takes && u < EATS.next[1] ? 1 : 0;
  S.has = gone ? ramp(EATS.next[0], EATS.next[1], u) : 1;
  // With nobody in it but the feather it hangs nearly level. It is not going to be your day.
  const heavy = s == null ? 0 : s < 0 ? smooth(ramp(-wind, -wind * 0.3, s)) : 1 - ramp(0.5, 1.1, s);
  const reels = m.state === 'stagger' ? 0.3 * sin(t * 17) : 0;
  spring(S.tip, 0.1 + 0.03 * sin(t * 0.9) + 0.4 * heavy + 0.05 * clamp(m.man?.up || 0, 0, 1) - 0.3 * (1 - S.has) + reels, 46, 4.2, dt);
  S.tip.x = clamp(S.tip.x, -0.5, 0.6);
  hangsUp(p, S, _v);
  p.heart.scale.setScalar(max(0.001, HEART * S.has));
  // In his bill, and then not.
  if (gone && u < EATS.gulps[1]) {
    placeOf(p.head, root, _m);
    p.heart.scale.setScalar(max(0.001, HEART * (1 - ramp(...EATS.gulps, u))));
    at(p.heart.position, [0, 2, 6.2]).applyMatrix4(_m);
  }
}
/** The cord from his fist at `from`, the beam at the end of it, and from each end of that a pan. */
function hangsUp(p, S, from) {
  _d.set(S.x.x, -Math.sqrt(max(0, HANG * HANG - S.x.x ** 2 - S.z.x ** 2)), S.z.x).divideScalar(HANG);
  p.cord.position.copy(from);
  p.cord.quaternion.setFromUnitVectors(DOWN, _d);
  p.beam.position.copy(from).addScaledVector(_d, HANG);
  p.beam.quaternion.copy(p.cord.quaternion).multiply(_q.setFromEuler(_e.set(0, S.yaw, -S.tip.x)));
  const L = SCALE.pan * U;
  p.pans.forEach((o, i) => {
    at(o.position, PAN[i]).applyQuaternion(p.beam.quaternion).add(p.beam.position);
    const k = i ? 1 : 0.8;
    _d.set(S.px.x * k, -Math.sqrt(max(0, L * L - (S.px.x * k) ** 2 - (S.pz.x * k) ** 2)), S.pz.x * k).divideScalar(L);
    o.quaternion.setFromUnitVectors(DOWN, _d);
  });
  for (const [o, i] of [[p.plume, 0], [p.heart, 1]]) { o.position.set(0, -(SCALE.pan + 0.4) * U, 0).applyQuaternion(p.pans[i].quaternion).add(p.pans[i].position); o.quaternion.copy(p.pans[i].quaternion); }
}

/* ------------------------------------------------------------ his wings ------------------------------------------------------------ */

/** Each wing is an arm of three bones with feathers stood in it. Which way the bones go: shut, open, and laid out on the floor. */
const ROOT = [2.6, 8.2, -3.8];
const BONE = [4.8, 11.5, 7.8];
const SHUT = [[-0.17, -0.87, -0.46], [0.67, 0.74, 0.04], [0.19, -0.98, -0.06]];
const OPEN = [[0.8, 0.55, -0.25], [0.75, 0.65, 0.1], [0.85, 0.5, 0.15]];
const LAID = [[0.62, -0.72, 0.3], [0.76, -0.62, 0.2], [0.97, -0.2, -0.12]];
const unit = (list) => list.map((v) => new Vector3(...v).normalize());
const [SHUT_V, OPEN_V, LAID_V] = [SHUT, OPEN, LAID].map(unit);
const fan = (deg) => [cos((deg * PI) / 180), sin((deg * PI) / 180)];
/** The long ones, from his side out: where along the bones each stands, how long it is, and the way it points in each of the three. */
const QUILLS = [
  ...[0, 1, 2, 3, 4, 5].map((i) => { const f = i / 5; return { at: 1.04 + 0.92 * f, long: 18.5 + 2 * f, shut: [0.02 + 0.03 * f, -1, -0.1], open: [0.06 + 0.3 * f, -1, -0.06], laid: [0.12 + 0.36 * f, 0, -1] }; }),
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const f = i / 7; const [c, s] = fan(lerp(-64, 34, f)); return { at: 2.05 + 0.93 * f, long: [22, 23.4, 24.4, 25, 25, 24, 22.4, 20][i], shut: [0.03 - 0.22 * f, -1, -0.1], open: [c, s, 0.08], laid: [lerp(0.55, 1, f), 0, lerp(-0.85, 0.34, f)] }; }),
];
/** The short ones, over the roots of those: `over` behind the arm (1), or before it (-1). */
const COVERTS = [1, -1].flatMap((over) => Array.from({ length: over > 0 ? 10 : 8 }, (_, i) => { const f = i / (over > 0 ? 9 : 7); const g = 1.02 + 1.94 * f; const j = QUILLS.reduce((a, q) => (abs(q.at - g) < abs(a.at - g) ? q : a)); return { at: g, long: (over > 0 ? 9.6 : 7.4) - 2 * f, shut: j.shut, open: j.open, laid: j.laid, over }; }));
for (const q of [...QUILLS, ...COVERTS]) for (const k of ['shut', 'open', 'laid']) q[k] = new Vector3(...q[k]).normalize();

const chain = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
/** Puts the feather or bone `i` of `mesh` with its root at `o`, going `d`, its flat side toward `n`, as big as `size` (across, along, through). */
function sets(mesh, i, o, d, n, size, twist = 0) {
  _y.copy(d).negate();
  _z.copy(n).addScaledVector(_y, -n.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  if (twist) _q.multiply(_r.setFromAxisAngle(_s.set(0, 1, 0), twist));
  mesh.setMatrixAt(i, _m.compose(o, _q, size));
}
const _o = new Vector3();
const _f = new Vector3();
const _nn = new Vector3();
const _k = new Vector3();
const _body = new Matrix4();
const _turn = new Matrix4();
/** Every feather of both wings, `open` of them each 0 shut to 1 wide (a list for each side, one for each feather), `laid`: how far they lie on the floor, which is at `low` in the model. */
function feathers(model, open, bone, laid = 0, low = 0) {
  const { root, parts: p, wings: W } = model;
  placeOf(p.body, root, _body);
  _turn.extractRotation(_body);
  [-1, 1].forEach((side, w) => {
    const go = (out, a, b, c, k) => {
      // In the space of his chest from shut to open; on the floor by the floor.
      out.copy(a).lerp(b, k);
      out.x *= side;
      out.normalize().transformDirection(_turn);
      if (laid > 0) out.lerp(_f.set(c.x * side, c.y, c.z), laid).normalize();
      return out;
    };
    at(chain[0], [ROOT[0] * side, ROOT[1], ROOT[2]]).applyMatrix4(_body);
    _nn.set(0, 0, 1).transformDirection(_turn).lerp(_f.set(0, -1, 0), laid).normalize();
    BONE.forEach((L, i) => {
      go(_d, SHUT_V[i], OPEN_V[i], LAID_V[i], bone[w]);
      chain[i + 1].copy(chain[i]).addScaledVector(_d, L * U);
      if (laid > 0) chain[i + 1].y = max(chain[i + 1].y, low + 1.6 * U);
      sets(W.pinions, w * 3 + i, chain[i], _d.subVectors(chain[i + 1], chain[i]).normalize(), _nn, _k.set(1.1 - 0.12 * i, L / PINION, 0.9 - 0.1 * i));
    });
    const stand = (mesh, i, q, k, size, off, twist) => {
      const a = min(2, floor(q.at));
      _o.copy(chain[a]).lerp(chain[a + 1], q.at - a);
      go(_d, q.shut, q.open, q.laid, k);
      _o.addScaledVector(_nn, off * U);
      if (laid > 0) {
        // From wherever its root is, down to the floor with the end of it.
        _o.y = max(_o.y, low + (1.9 - off) * U * laid);
        const tip = _o.y + _d.y * q.long * U - low - (1.8 - off) * U;
        const drop = clamp((_o.y - low - (1.8 - off) * U) / (q.long * U), 0, 0.95);
        if (tip < 0 || laid > 0.6) { const far = Math.sqrt(max(1e-6, _d.x * _d.x + _d.z * _d.z)); const to = lerp(_d.y, -drop, tip < 0 ? 1 : (laid - 0.6) / 0.4); const h = Math.sqrt(1 - to * to) / far; _d.set(_d.x * h, to, _d.z * h); }
      }
      sets(mesh, i, _o, _d, _nn, size, twist * side);
    };
    QUILLS.forEach((q, i) => stand(W.quills, w * QUILLS.length + i, q, open[w][i], _k.set(1, q.long / QUILL, 1), 0.34 * (i % 2) - 0.06 * i, 0.12));
    COVERTS.forEach((q, i) => stand(W.coverts, w * COVERTS.length + i, q, bone[w], _k.set(1, q.long / COVERT, 1), -q.over * (0.95 + 0.2 * (i % 2)), 0.12 * q.over));
  });
  for (const mesh of [W.pinions, W.quills, W.coverts]) { mesh.instanceMatrix.needsUpdate = true; mesh.boundingBox = null; }
}
/** How far open he has them, and why. */
function spreads(m, dt, C, { s, wind, blow, draw }) {
  const t = clock(m);
  const S = (m.wings ||= { o: [{ x: 0, v: 0 }, { x: 0, v: 0 }], each: [0, 1].map(() => QUILLS.map(() => 0)) });
  const v = min(5, hypot(m.avx || 0, m.avz || 0));
  const u = C.into;
  const base = 0.03 + 0.012 * sin(t * 1.1) + 0.05 * (m.man?.up || 0) + 0.02 * v;
  const wide = blow === 'brow' && s != null ? (s < 0 ? smooth(ramp(-wind, -wind * 0.35, s)) : 1 - ramp(0.45, 1.1, s)) : 0;
  const some = blow === 'lance' ? 0.3 * draw : 0;
  const reels = m.state === 'stagger' ? 0.55 : 0;
  const basks = habitOf(m, 2) * BASKS(u);
  const preens = habitOf(m, 1);
  const shakes = preens * between(PREENS.shakes[0], PREENS.shakes[0] + 0.03, PREENS.shakes[1] - 0.03, PREENS.shakes[1])(u);
  // A beat of them as it goes.
  const beats = blow === 'brow' && s != null ? 0.2 * ramp(-0.12, 0, s) * (1 - ramp(0, 0.3, s)) : 0;
  [0, 1].forEach((w) => {
    const to = max(base + 0.06 * abs(sin(C.a)) * C.pace, wide - beats, some, reels + 0.12 * sin(t * 14 + w), basks * (0.94 + 0.03 * sin(t * 2.3)), w ? 0.12 * preens * PREENS.turns(u) : 0.5 * preens * PREENS.out(u), shakes * (0.2 + 0.08 * sin(t * 41 + w * 2)));
    spring(S.o[w], to, 90, 13, dt);
    // The outermost come last, and settle last.
    S.each[w].forEach((o, i) => { S.each[w][i] = o + (S.o[w].x + 0.02 * sin(t * 6.3 + i * 0.9) * max(wide, basks) - o) * soon(dt, 26 - 1.1 * i); });
  });
  feathers(m.model, S.each, S.o.map((o) => clamp(o.x, 0, 1.06)));
}

/* ------------------------------------------------------------ the noon ------------------------------------------------------------ */

const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.08 * hot), k * (1 + 0.36 * hot));
const RAYS = { in: 0.5, out: 1 };
/** The sun on his brow, the one in his staff, and his eyes; and its rays, that come out from behind it when he means it. */
function shines(m, dt, C, { s, wind, blow, draw }) {
  const { sun, gem, fire, root, parts: p } = m.model;
  const t = clock(m);
  const up = m.man?.up || 0;
  const S = (m.shines ||= { brow: 0.7, gem: 0.6, eyes: 0.8, rays: 0, turn: 0 });
  const [a, b] = [blow === 'lance' ? draw : 0, blow === 'brow' ? draw : 0];
  const basks = habitOf(m, 2) * BASKS(C.into);
  const hurt = clamp(C.hk, 0, 1);
  S.brow += (0.66 + 0.14 * up + 0.6 * b + 0.2 * a + 0.3 * basks - 0.3 * hurt - S.brow) * soon(dt, 12);
  S.gem += (0.6 + 0.14 * up + 0.8 * a - S.gem) * soon(dt, 14);
  // He shuts them for a moment now and then, and when he is hit.
  const blink = (t * 0.31) % 1 < 0.03 || hurt > 0.5 ? 0.06 : 0.76 + 0.24 * up + 0.3 * max(a, b);
  S.eyes += (blink - S.eyes) * soon(dt, 40);
  S.rays += (clamp(max(0.35 * up, b, 0.6 * a, basks), 0, 1) - S.rays) * soon(dt, b || a ? 14 : 5);
  S.turn += dt * (0.12 + 1.9 * b + 0.3 * basks);
  lights(sun, S.brow * (1 + 0.03 * sin(t * 2.7)), b);
  lights(gem, S.gem * (1 + 0.06 * sin(t * 3.9)), a);
  lights(fire, S.eyes);
  p.rays.scale.set(lerp(RAYS.in, RAYS.out, S.rays), lerp(RAYS.in, RAYS.out, S.rays), 1);
  p.rays.rotation.z = S.turn;
  // It leaves from the one or from the other.
  const from = blow === 'brow' ? p.sun : p.gem;
  p.gun.position.copy(blow === 'brow' ? at(_a, SUN_MID) : _a.set(0, 0, 0)).applyMatrix4(placeOf(from, root, _n));
}
const LIGHT = [SUN.sunHi, SUN.sun, SUN.gold, SUN.gold];
/** Light, drawn in out of the air; and off it, as it goes. */
function sheds(m, C, { s, wind, blow }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  const big = m.baseScale || 1;
  for (const { R } of monsterEvents(m, 'draws', 46, s != null && s < -0.1)) {
    p.gun.getWorldPosition(_v);
    const [a, b, r] = [R() * PI * 2, R() * 2 - 1, (0.5 + 0.4 * R()) * big];
    const h = Math.sqrt(1 - b * b);
    _d.set(h * cos(a), b, h * sin(a)).multiplyScalar(r);
    g.fx.emit(_v.x + _d.x, _v.y + _d.y, _v.z + _d.z, -_d.x * 2.6, -_d.y * 2.6, -_d.z * 2.6, LIGHT[(R() * 4) | 0], 0.05 + R() * 0.05, 0.36, 0);
  }
  for (const { R } of monsterEvents(m, 'motes', 2.2, true)) {
    p.sun.localToWorld(at(_v, [SUN_MID[0] + (R() - 0.5) * 9, SUN_MID[1] + (R() - 0.5) * 9, 0]));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.2, -0.1 - R() * 0.15, (R() - 0.5) * 0.2, LIGHT[(R() * 4) | 0], 0.035 + R() * 0.03, 1.5, 0.04);
  }
  const u = C.into;
  for (const { R } of monsterEvents(m, 'next', 34, habitOf(m, 0) > 0.5 && u > EATS.next[0] && u < EATS.next[1])) {
    p.heart.getWorldPosition(_v);
    g.fx.emit(_v.x + (R() - 0.5) * 0.3, _v.y + 0.1 + R() * 0.3, _v.z + (R() - 0.5) * 0.3, 0, 0.3 + R() * 0.3, 0, R() < 0.5 ? SUN.carnelian : SUN.gold, 0.05, 0.5, 0);
  }
  if (s == null) { m.struck = null; return; }
  if (s < 0 || s > 0.3 || m.struck === m.stateN) return;
  m.struck = m.stateN;
  p.gun.getWorldPosition(_v);
  g.fx.burst?.(_v.x, _v.y, _v.z, [SUN.white, SUN.sunHi, SUN.gold], 16, 3.4, 0.1, 0.4);
  if (blow === 'brow') for (const side of [-1, 1]) g.fx.dust?.(m.obj.position.x + side * 0.9 * big * cos(m.obj.rotation.y), m.y, m.obj.position.z - side * 0.9 * big * sin(m.obj.rotation.y), 8, 2.4, SUN.sandDeep);
  else { p.footL.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 8, 1.8, SUN.sandDeep); }
}

/* ------------------------------------------------------------ the last of the day ------------------------------------------------------------ */

/** When he is down on his knees, and on his face; when he lets go of the staff and the scale; and what the sun does without him. */
const END = { kneels: [0.12, 0.72], bows: [0.78, 1.4], scale: 0.5, staff: 0.66, sun: { off: 0.84, lands: 1.1, rolls: 1.86, lies: 2.6 }, dark: [1.7, 3.1], wings: [0.7, 1.55] };
const turned = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
/** Each joint on his knees, and then down before whoever it is he sees. */
const ends = {
  base: [turned(0), turned(0.06)], body: [turned(0.12, 0.1), turned(1.5)], head: [turned(-0.5, 0.2, 0.1), turned(0.5, 0.3, 0.1)],
  legL: [turned(-0.04, 0, -0.06), turned(-0.86, 0, -0.16)], legR: [turned(-0.04, 0, 0.06), turned(-0.86, 0, 0.16)], kneeL: [turned(1.56), turned(2.36)], kneeR: [turned(1.56), turned(2.36)], footL: [turned(1.3), turned(1.4)], footR: [turned(1.3), turned(1.4)],
  armL: [turned(-0.5, 0, -0.4), turned(-2.7, 0, -0.42)], armR: [turned(-0.8, 0, 0.5), turned(-2.7, 0, 0.42)], elbowL: [turned(-1), turned(-0.3)], elbowR: [turned(-1.2), turned(-0.3)],
};
const SUN_BIG = 0.94 * (SUN_R + 0.75) * U;
/** `u` seconds from his death. */
function bowsOut(m, dt, u) {
  const { root, parts: p, walk: W, fighter: F, fire, sun, gem } = m.model;
  const { base } = F;
  const g = m.game;
  const t = clock(m);
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.ended ||= (() => {
    const R = monsterDice(m, 'ends');
    const r = () => R() - 0.5;
    const side = m.deadSide || 1;
    return {
      side, from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), burns: { ...(m.shines || { brow: 0.7, gem: 0.6, eyes: 0.8 }) }, open: (m.wings?.o || [{ x: 0 }, { x: 0 }]).map((o) => clamp(o.x, 0, 1)), tip: m.scale?.tip.x || 0, sun: null, plume: null,
      lets: [
        { o: p.beam, at: END.scale, v: [-0.35, 0.15, 0.25], spin: [1.4, 0.6, 1.1], lie: 'flat', big: true, bounce: 0.24 },
        { o: p.cord, at: END.scale, v: [-0.3, 0.1, 0.2], spin: [2, 0, 1], lie: 'long', bounce: 0.2 },
        { o: p.pans[0], at: END.scale + 0.02, v: [-0.7, 0.2, 0.1], spin: [1.6, 0, 2.2], lie: 'flat', big: true, bounce: 0.3 },
        { o: p.pans[1], at: END.scale + 0.05, v: [-0.05, 0.2, 0.75], spin: [2.4, 0, -1.2], lie: 'flat', big: true, bounce: 0.3 },
        { o: p.heart, at: END.scale + 0.05, v: [0.1 + 0.2 * r(), 0.5, 1.1], spin: [9, 0, 4 * r()], lie: 'roll', r: 1.5 * U, bounce: 0.2 },
      ],
    };
  })());
  const kneels = smooth(clamp((u - END.kneels[0]) / (END.kneels[1] - END.kneels[0]), 0, 1));
  const bows = clamp((u - END.bows[0]) / (END.bows[1] - END.bows[0]), 0, 1) ** 1.5;
  const flung = ramp(0, 0.1, u) * (1 - ramp(0.2, 0.5, u));
  for (const [q, j] of Object.entries(joints)) j.quaternion.copy(D.from[q]).slerp(ends[q][0], kneels).slerp(ends[q][1], bows);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  p.body.rotation.x -= 0.24 * flung;
  p.head.rotation.x -= 0.5 * flung;
  p.head.position.set(NECK[0] * U, NECK[1] * U, NECK[2] * U);
  if (p.jaw) p.jaw.rotation.x = 0.5 * flung + 0.2 * bows;
  base.position.set(lerp(D.at.x, F.at.x, kneels), lerp(lerp(D.at.y, 13 * U, kneels), 9.4 * U, bows), lerp(lerp(D.at.z, F.at.z - 1.5 * U, kneels), F.at.z - 9 * U, bows));
  m.obj.updateWorldMatrix(true, true);
  // His knees, his toes and his bill come to the floor, and not into it.
  let low = 0;
  for (const { knee, foot } of W.legs) for (const [o, y, z] of [[knee, 0, 1.7], [foot, -VIZIER_BONES.sole, 5.4], [foot, -0.2, 5.9], [foot, 0.5, 2.6], [foot, -VIZIER_BONES.sole, -1.8]]) low = min(low, o.localToWorld(_v.set(0, y * U, z * U)).y - m.y);
  for (const [x, y, z] of [[0, 1.6, 6.8], [0, 6.4, 4.2], [0, 11.4, 4.6], [4.6, 5, 1], [-4.6, 5, 1], [4.6, -1.6, 2.8], [-4.6, -1.6, 2.8]]) low = min(low, p.head.localToWorld(_v.set(x * U, y * U, z * U)).y - m.y);
  base.position.y -= low / (m.baseScale || 1);
  p.handL.rotation.set(0, 0, 0);
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0, open: 0 });
  p.skirts.scale.set(1 + 0.12 * bows, min(1, (base.position.y - 0.4 * U) / (22.6 * U)), 1 + 0.16 * bows);

  /* It comes level, for the first time in a very long while, and he lets go of it. */
  if (u < END.scale && m.scale) {
    placeOf(p.handL, root, _m);
    _v.set(...GRIP).applyMatrix4(_m);
    m.scale.tip.x = D.tip * (1 - ramp(0.1, 0.4, u));
    for (const q of ['x', 'z', 'px', 'pz']) m.scale[q].x *= 1 - soon(dt, 6);
    hangsUp(p, m.scale, _v);
  }
  dropHeld(m, p.hand, dt, u, { from: END.staff, to: [0.9 * D.side, 0.5], turn: -0.5 * D.side, over: PI / 2, long: 0.6 });
  m.obj.updateWorldMatrix(true, true);
  fallApart(m, u, D.lets, (q, hard) => { if (hard > 0.8 && g?.fx) { q.o.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 4, 1, SUN.sandDeep); } });
  // The feather takes its time about it.
  if (u >= END.scale) {
    if (!D.plume) { m.obj.attach(p.plume); D.plume = p.plume.position.clone(); }
    const f = clamp((u - END.scale) / 2.3, 0, 1);
    const y = lerp(D.plume.y, 1.7 * U, f);
    const w = sin(f * 15) * (1 - f);
    p.plume.position.set(D.plume.x - 0.3 * f + 0.16 * w, y, D.plume.z + 0.24 * f);
    p.plume.quaternion.copy(turned(lerp(0, PI / 2 - 0.06, ramp(0, 0.3, f)), f * 1.6, 0.6 * cos(f * 15) * (1 - f) * ramp(0, 0.1, f)));
  }

  /* His wings start up, and sink, and lie out on either side of him on the floor. */
  const a = smooth(clamp((u - END.wings[0]) / (END.wings[1] - END.wings[0]), 0, 1));
  const starts = 0.5 * ramp(0, 0.12, u) * (1 - 0.7 * ramp(0.2, 0.6, u));
  const open = D.open.map((o) => max(lerp(o, 0.12, ramp(0, 0.6, u)), starts, a));
  feathers(m.model, open.map((o) => QUILLS.map(() => o)), open, ramp(0.15, 1, a), 0);

  setsSun(m, u, D);
  /* And it gets dark. */
  const left = 1 - ramp(...END.dark, u);
  const flick = 1 - 0.35 * ramp(0, 0.1, u) * (sin(t * 31) > 0.2 ? 1 : 0) * (1 - ramp(0.5, 0.8, u));
  lights(sun, max(0.05, D.burns.brow * left * flick));
  lights(gem, max(0.05, D.burns.gem * (1 - ramp(0.3, 1.2, u))));
  lights(fire, max(0.03, D.burns.eyes * (1 - ramp(1, 1.6, u))));
  p.rays.scale.setScalar(lerp(RAYS.in + 0.2, RAYS.in, ramp(0, 0.4, u)));
  if (!g?.fx?.emit) return;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  if (once('knees', END.kneels[1] - 0.06)) for (const k of [p.kneeL, p.kneeR]) { k.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 8, 1.8, SUN.sandDeep); }
  if (once('face', END.bows[1] - 0.04)) { p.head.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 10, 2, SUN.sandDeep); }
  if (once('spread', END.wings[1] - 0.1)) for (const side of [-1, 1]) { m.obj.localToWorld(_v.set(side * 0.9, 0, 0.1)); g.fx.dust?.(_v.x, m.y, _v.z, 12, 2.4, SUN.sandDeep); }
  for (const { R } of monsterEvents(m, 'goes', 26, u > 0.1 && u < END.dark[1])) {
    p.sun.localToWorld(at(_v, [SUN_MID[0] + (R() - 0.5) * 9, SUN_MID[1] + (R() - 0.5) * 9, 0]));
    g.fx.emit(_v.x, max(m.y + 0.05, _v.y), _v.z, (R() - 0.5) * 0.4, 0.4 + R() * 0.5, (R() - 0.5) * 0.4, LIGHT[(R() * 4) | 0], 0.05 + R() * 0.05, 1, -0.02);
  }
}
/** The sun drops off his brow, runs away on its rim, in a curve, and goes round and round where it stops, like a coin, until it lies still. */
function setsSun(m, u, D) {
  const p = m.model.parts;
  const T = END.sun;
  if (u < T.off) return;
  if (!D.sun) {
    m.obj.attach(p.sun);
    D.sun = { at: at(new Vector3(), SUN_MID).multiplyScalar(0.94).applyQuaternion(p.sun.quaternion).add(p.sun.position), q: p.sun.quaternion.clone(), side: D.side };
  }
  const { at: from, side: k } = D.sun;
  // Where it comes down, and the way it goes from there.
  const [x0, z0] = [0.34 * k, 0.86];
  const run = (f) => { const a = 0.5 + 1.5 * f; return [x0 + k * 0.62 * (1 - cos(1.5 * f)) + 0.1 * k * f, z0 + 0.62 * sin(1.5 * f), k * a]; };
  const long = 0.95;
  const f = clamp((u - T.off) / (T.lands - T.off), 0, 1);
  const e = clamp((u - T.lands) / (T.rolls - T.lands), 0, 1);
  const go = 1 - (1 - e) ** 1.7;
  const [x, z, yaw] = run(go);
  const c = clamp((u - T.rolls) / (T.lies - T.rolls), 0, 1);
  // Up on its rim, and over: slower as it leans, quicker as it is nearly down.
  const lean = lerp(0.12 * go, PI / 2, c ** 0.62);
  const round = c * PI * (3 + 7 * c);
  const rolled = (go * long) / SUN_BIG;
  // On edge its face is to the side of the way it goes.
  _q.setFromEuler(_e.set(0, yaw + round * k, 0));
  _q.multiply(_r.setFromEuler(_e.set(0, 0, -lean * k))).multiply(_r.setFromEuler(_e.set(0, PI / 2, 0)));
  _q.multiply(_r.setFromEuler(_e.set(0, 0, -rolled - round * k * (c > 0 ? 0.8 : 0))));
  const y = SUN_BIG * abs(cos(lean)) + 0.9 * U * abs(sin(lean));
  const hop = e > 0 && e < 0.24 ? 0.07 * sin((e / 0.24) * PI) : 0;
  p.sun.quaternion.copy(D.sun.q).slerp(_q, smooth(f));
  _v.set(lerp(from.x, x, f), lerp(from.y, y, f * f) + hop, lerp(from.z, z, f));
  p.sun.position.copy(_v).sub(at(_w, SUN_MID).multiplyScalar(0.94).applyQuaternion(p.sun.quaternion));
}

const LOOK = {
  unit: U, bones: VIZIER_BONES, burns: true, kind: VIZIER_KIND, held: 'haft', fists: true, skirts: 'skirts', skirtTop: -1, jaw: JAW_AT,
  weapon: { grip: -0.42, palm: 0.02, out: 0.8, slide: 0.6 },
  hem: { stiff: 46, damp: 6, wide: 0.3, long: { room: 0 } }, gait: { stride: 0.8, lift: 0.08, swing: 0.3, wide: 0.02 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.sun = hang(p.head, SUN_AT, 'disc');
    p.rays = hang(p.sun, [SUN_MID[0], SUN_MID[1], -0.7], 'rays');
    p.rod = hang(p.hand, [0, 0, 0], 'staff');
    p.gem = hang(p.rod, [0, STAFF.sun, 0], 'gem');
    p.cord = hang(root, [0, 0, 0], 'cord');
    p.beam = hang(root, [0, 0, 0], 'beam');
    p.pans = [0, 1].map(() => hang(root, [0, 0, 0], 'pan'));
    p.plume = hang(root, [0, 0, 0], 'feather');
    p.heart = hang(root, [0, 0, 0], 'heart');
    p.plume.scale.setScalar(HEART);
    // A big bird's head, and the sun on it no bigger for that.
    p.head.scale.setScalar(BIG);
    p.sun.scale.setScalar(0.94 / BIG);
    p.orb = p.gem;
    p.gun = hang(root, [0, 0, 0], null);
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildSunVizier() {
  const form = vizierForm();
  form.geos.haft ||= {};
  const model = buildMan(form, LOOK);
  const { parts: p, fire, mat, root } = model;
  fire.toneMapped = false;
  const own = (o) => { const lit = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }); o.traverse((n) => { if (n.material === fire) { n.material = lit; n.castShadow = true; } }); return lit; };
  model.sun = own(p.sun);
  model.gem = own(p.gem);
  // All the feathers of a kind are drawn at once.
  const many = (id, n) => {
    const o = new InstancedMesh(form.geos[id].solid, mat, n);
    o.instanceMatrix.setUsage(DynamicDrawUsage);
    o.userData.sharedGeo = true;
    o.boundingSphere = new Sphere(new Vector3(0, 30 * U, 0), 64 * U);
    o.castShadow = o.receiveShadow = true;
    root.add(o);
    return o;
  };
  model.wings = { pinions: many('pinion', 6), quills: many('quill', QUILLS.length * 2), coverts: many('covert', COVERTS.length * 2) };
  giveStaff(model, { rig: p.rod, butt: -STAFF.foot * U, most: 0.5 });
  // A picture of him is taken as he is built: his wings shut, and the scale in his hand.
  const still = { model, obj: root, t: 0, phase: 0, state: 'stand', fighting: { sp: CALM, sag: { x: 0, v: 0 } }, yaw: 0 };
  const C = { into: 0, hk: 0, run: 0, pace: 0, a: 0 };
  const does = { s: null, wind: 0.8, blow: null, draw: 0 };
  weighs(still, 0, C, does);
  for (let i = 0; i < 6; i++) spreads(still, 0.1, C, does);
  shines(still, 0.4, C, does);
  // And not as he blinks.
  lights(fire, 0.84);
  return model;
}
