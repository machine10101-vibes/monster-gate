import { CatmullRomCurve3, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Sphere, Vector3 } from 'three';
import { SUN } from '../data/greatSphinx.js';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { fallApart, layAlong } from './boneFall.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { CENSER, CUT, EMBALMER_AT, EMBALMER_BONES, JARS_AT, JAR_R, STRIP, embalmerForm, girth } from './embalmerForm.js';
import { dropHeld, hangsBy, placeOf } from './fighterMoves.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { TOMB_U } from './tombForm.js';

/**
 * How the Embalmer goes about it (his body is src/entities/embalmerForm.js). He is nothing but linen with scarabs in it, and they let
 * him walk about: stiffly, a little to one side, one foot coming after the other. They come and go by the cut in his side, and sit
 * on his chest. He throws them, out of the censer or straight out of himself. Left alone he swings the censer for the dead and bows
 * to them, tries his hook up his own nose, passes the time with one of his scarabs, and has trouble with what is in the jars on
 * his back. When he is struck down they leave, and then there is nobody in the bandages at all.
 */
const { sin, cos, abs, max, min, hypot, PI } = Math;
const U = TOMB_U;

/* `le` and the rest bring his left fist to where the censer hangs clear of him; the hook is always up before him, its crook at his ear. */
const CALM = stance({ lean: 0.12, twist: 0.05, turn: 0, crouch: 0.03, rx: 0.34, ry: -0.09, rz: 0.91, re: -1.43, rb: -1.04, ra: 0.19, rr: -0.01, lx: -0.27, ly: -0.35, lz: 0.14, le: -1.51, x0: 0, z0: 0.05, x1: 0, z1: -0.05, hx: 0.06, hz: 0.06 });
const UP = stance({ lean: 0.24, twist: 0.2, turn: 0.1, crouch: 0.06, rx: 0.12, ry: -0.14, rz: 1, re: -1.52, rb: -0.69, lx: -0.7, ly: -0.59, lz: 0.34, le: -1.57, x0: -0.02, z0: 0.16, x1: 0.02, z1: -0.16, hx: 0.02, hz: -0.04, ra: 0.1, rr: 0.42 }, CALM);

/* What he gets up to, by how far into it he is, 0 to 1. */
/** Three times out over the dead, further each time, and a bow. */
const RITE = { swings: [0.18, 0.64], bow: [0.66, 0.75, 0.86, 0.94] };
const censes = (u) => (u > RITE.swings[0] && u < RITE.swings[1] ? sin(((u - RITE.swings[0]) / (RITE.swings[1] - RITE.swings[0])) * PI * 6) * lerp(0.5, 1, (u - RITE.swings[0]) / 0.46) : 0);
const bows = (u) => ramp(RITE.bow[0], RITE.bow[1], u) * (1 - ramp(RITE.bow[2], RITE.bow[3], u));
/** The hook in under the mask, and up; turned about; out, and a look at what is on it: nothing; and he shakes it off. */
const NOSE = { up: [0.16, 0.3], turns: [0.34, 0.58], out: [0.6, 0.66], looks: [0.68, 0.84], flick: 0.85 };
const probes = (u) => ramp(...NOSE.up, u) * (1 - ramp(...NOSE.out, u));
const picks = (u) => (u > NOSE.turns[0] && u < NOSE.turns[1] ? sin(((u - NOSE.turns[0]) / (NOSE.turns[1] - NOSE.turns[0])) * PI * 5) : 0);
const inspects = (u) => ramp(NOSE.out[0], NOSE.looks[0], u) * (1 - ramp(...[NOSE.looks[1], 0.94], u));
/** One of them walks out along his arm to the wrist, round it, and in again. */
const PET = { arm: [0.16, 0.28], walks: [0.26, 0.76], down: [0.8, 0.92] };
const shows = (u) => ramp(...PET.arm, u) * (1 - ramp(...PET.down, u));
/** They rattle; he looks round; he knocks them against each other; it is quiet; and one of them starts again. */
const JARS = { rattles: [0.14, 0.44], looks: [0.24, 0.32], knocks: 0.44, again: [0.62, 0.7], twice: 0.71, done: [0.86, 0.94] };
const between = ([a, b], u, soft = 0.015) => ramp(a - soft, a + soft, u) * (1 - ramp(b - soft, b + soft, u));
const jolts = (u) => [JARS.knocks, JARS.twice].reduce((k, at) => k + ramp(at - 0.045, at - 0.02, u) * (1 - ramp(at - 0.012, at + 0.05, u)), 0);
const looksBack = (u) => ramp(...JARS.looks, u) * (1 - ramp(0.52, 0.58, u)) + ramp(0.64, 0.66, u) * (1 - ramp(...JARS.done, u));
const blend = (k, A, B) => { const out = {}; for (const q in B) out[q] = lerp(A[q], B[q], k); return out; };
const OUT = { lx: -0.94, ly: 0.02, lz: 0.24, le: -1.06 };
const PROBE = { rx: -0.35, ry: -0.25, rz: -0.27, re: -0.82, rb: -1.64, ra: 0.02, rr: 3.1 };
const LOOKED = { rx: 0.21, ry: -0.47, rz: 0.19, re: -1.28, rb: -1.05, ra: 0, rr: 0.11 };
const WRIST = { lx: -0.48, ly: 0.58, lz: 0.5, le: -1.59 };

export const EMBALMER_KIND = {
  calm: CALM, up: UP,
  shots: ['censer', 'opens'],
  run: { lean: 0.42, crouch: 0.05, hx: -0.14, lx: -0.87, le: -1.46, rx: 0, ry: -0.08, rz: 0.89, re: -1.61, rb: -0.76, ra: 0.06, rr: 0.36, ly: -0.53, lz: 0.41 },
  habits: [
    ({ into: u }) => { const [k, b, o] = [ramp(0.08, 0.18, u) * (1 - ramp(RITE.swings[1], RITE.bow[1], u)), bows(u), censes(u)]; return { ...blend(k, CALM, OUT), lean: 0.12 + 0.06 * o * k + 0.62 * b, tip: 0.2 * b, twist: 0.05 + 0.14 * k, crouch: 0.03 + 0.05 * b, hx: 0.06 + 0.16 * k + 0.3 * b, hz: 0.1 * o * k, z0: 0.05 + 0.1 * b, z1: -0.05 - 0.1 * b }; },
    ({ into: u }) => { const [k, q, l] = [probes(u), picks(u), inspects(u)]; const s = ramp(NOSE.flick, NOSE.flick + 0.01, u) * (1 - ramp(0.9, 0.94, u)) * sin(u * 260); return { ...blend(l, blend(k, CALM, PROBE), LOOKED), lean: 0.12 - 0.06 * k, hx: 0.06 - 0.34 * k - 0.08 * q + 0.1 * l, hy: 0.1 * q * k, hz: 0.06 + 0.14 * q * k - 0.3 * l * ramp(0.72, 0.76, u), rr: lerp(CALM.rr, PROBE.rr, k) + 0.7 * q * k, rb: lerp(lerp(CALM.rb, PROBE.rb, k), LOOKED.rb, l) + 0.24 * s * l, crouch: 0.03 + 0.03 * k }; },
    ({ into: u }) => { const k = shows(u); return { ...blend(k, CALM, WRIST), hx: 0.06 + 0.3 * k, hy: -0.3 * k, hz: 0.06 + 0.26 * k * sin(clamp((u - PET.walks[0]) / (PET.walks[1] - PET.walks[0]), 0, 1) * PI), twist: 0.05 + 0.06 * k }; },
    ({ into: u }) => { const [l, j] = [looksBack(u), jolts(u)]; return { lean: 0.12 - 0.14 * j, twist: 0.05 - 0.34 * l + 0.3 * j, roll: 0.1 * j, fwd: -0.07 * j, crouch: 0.03 + 0.05 * j, hy: -0.9 * l, hx: 0.06 + 0.1 * l, hz: 0.06 + 0.12 * l }; },
  ],
  blows: {
    // The censer far back, and flung out before him to the end of its chains.
    censer: [
      stance({ lean: 0.02, twist: -0.6, turn: -0.3, crouch: 0.1, fwd: -0.08, rx: -0.58, ry: 0.1, rz: 0.8, re: -0.76, rb: -0.87, lx: 0.33, ly: -0.7, lz: 0.7, le: -1.06, z0: -0.3, z1: 0.26, hy: 0.4, hx: 0, ra: 0.34, rr: 0.24 }, UP),
      stance({ lean: 0.46, twist: 0.6, turn: 0.3, crouch: 0.13, fwd: 0.12, rx: -0.02, ry: 0.17, rz: 0.75, re: -1.73, rb: -1.11, lx: -1.61, ly: -0.3, lz: 0.62, le: -1.31, z0: 0.42, z1: -0.4, hy: -0.2, hx: -0.1, ra: 0.08, rr: 0.72 }, UP), { swing: 0.22, late: 0.04, past: 0.08, hold: 0.24, back: 0.6 },
    ],
    // He takes hold of his own side, and has it open.
    opens: [
      stance({ lean: 0.5, twist: -0.1, turn: 0, crouch: 0.15, rx: -0.04, ry: -0.8, rz: 0.02, re: -1.67, rb: -1.62, lx: -0.63, ly: -0.44, lz: 0.94, le: -1.64, z0: 0.12, z1: -0.12, hx: 0.3, hy: -0.2, ra: 0.31, rr: -0.92 }, UP),
      stance({ lean: -0.26, twist: 0.12, turn: 0.04, crouch: 0.05, fwd: 0.1, rx: -0.64, ry: 0.36, rz: 1.12, re: -1.3, rb: -1.15, lx: -0.49, ly: -0.63, lz: 1.14, le: -1.39, z0: 0.26, z1: -0.26, hx: -0.3, hy: 0, ra: -0.07, rr: 1.2 }, UP), { swing: 0.18, late: 0.02, past: 0.1, hold: 0.42, back: 0.6 },
    ],
  },
  // Some of them fall out of him.
  stagger: stance({ lean: -0.16, twist: 0.34, turn: 0.1, crouch: 0.1, rx: 0.15, ry: -0.33, rz: 1.02, re: -1.11, rb: -0.52, lx: 0.2, ly: -0.7, lz: 0.93, le: -1.48, z0: 0.14, z1: -0.3, hx: 0.3, hy: -0.4, hz: 0.4, ra: 0.34, rr: 0.8 }, CALM),
  beat: { breaths: 4, every: 6.4, slouch: 0.05 },
  each(m, dt, C, s, wind, blow) {
    limps(m, C);
    swings(m, dt, C, s, wind, blow);
    walks(m, dt, C, s);
    rattles(m, C);
    trails(m, dt, C, s, wind, blow);
    burns(m, dt, C, s, wind, blow);
    pours(m, C, s, wind, blow);
  },
  fall: { way: 1, knees: 0.7, down: 1.5, gone: 3.4, drop: null },
  fallen: unwinds,
};
/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one && m.fighting.one === EMBALMER_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _a = new Vector3();
const _d = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _x = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _s = new Vector3();
const DOWN = new Vector3(0, -1, 0);
const UPWARD = new Vector3(0, 1, 0);
const at = (o, [x, y, z]) => o.set(x * U, y * U, z * U);

/** The left foot comes after the other, and all of him goes over to that side as it does. */
function limps(m, C) {
  const p = m.model.parts;
  const k = C.pace * (1 - 0.6 * C.run);
  const over = max(0, sin(C.a)) * k;
  p.body.rotation.z += 0.1 * over;
  p.head.rotation.z -= 0.13 * over;
  p.head.rotation.x += 0.05 * max(0, -sin(C.a)) * k;
}

/* ------------------------------------------------------------ the censer ------------------------------------------------------------ */

/** What his left fist is shut on. */
const GRIP = [1.1 * U, -3.1 * U, 0.2 * U];
const LONG = -CENSER.ball * U;
/** It hangs from his fist and swings after it; `S.open`: how far its lid has gone up. */
function swings(m, dt, C, s, wind, blow) {
  const { root, parts: p } = m.model;
  const S = (m.censer ||= { x: { x: 0, v: 0 }, z: { x: 0, v: 0 }, was: null, at: new Vector3(), open: 0, lit: 0.6 });
  const t = clock(m);
  placeOf(p.handL, root, _m);
  _v.set(...GRIP).applyMatrix4(_m);
  S.was ||= _v.clone();
  for (const [q, k] of [[S.x, 'x'], [S.z, 'z']]) q.x -= clamp(_v[k] - S.was[k], -0.3, 0.3) * 0.6;
  S.was.copy(_v);
  // His own steps, and what the air does to it; for the dead he swings it himself.
  const v = min(5, hypot(m.avx || 0, m.avz || 0));
  const rite = habitOf(m, 0) * censes(C.into);
  spring(S.x, LONG * (0.03 * sin(t * 1.7) - (m.yawRate || 0) * 0.05), 34, 3.2, dt);
  spring(S.z, LONG * (0.05 * sin(t * 1.3 + 1) - 0.05 * v), 34, 3.2, dt);
  const far = hypot(S.x.x, S.z.x);
  if (far > 0.9 * LONG) for (const q of [S.x, S.z]) { q.x *= (0.9 * LONG) / far; q.v *= 0.5; }
  _d.set(S.x.x, -Math.sqrt(max(0, LONG * LONG - S.x.x ** 2 - S.z.x ** 2)), S.z.x).divideScalar(LONG);
  if (rite) _d.lerp(_w.set(0, -cos(0.95 * rite), sin(0.95 * rite)), habitOf(m, 0)).normalize();
  const throws = blow === 'censer' && s != null;
  if (throws) {
    // Out behind him, and then it goes where his arm goes, on to the end of its chains.
    const back = ramp(-wind, -wind * 0.4, s) * (1 - ramp(-0.2, -0.06, s));
    const out = ramp(-0.16, -0.02, s) * (1 - ramp(0.16, 0.6, s));
    _d.lerp(_w.set(-0.3, -0.62 + 0.2 * sin(t * 6), -0.72), back).lerp(_w.set(0.06, 0.1, 1), out).normalize();
    if (out > 0.5) { S.z.x = LONG * 0.8; S.z.v = 0; S.x.x = 0; }
  }
  S.at.copy(_v).addScaledVector(_d, LONG);
  // Over the floor, and not in it.
  const low = 4.6 * U + (m.model.walk?.drop || 0) / (m.baseScale || 1);
  if (S.at.y < low) { S.at.y = low; _d.copy(S.at).sub(_v).normalize(); }
  p.censer.position.copy(S.at);
  p.censer.quaternion.setFromUnitVectors(DOWN, _d);
  const open = throws ? ramp(-0.05, 0.03, s) * (1 - ramp(0.5, 0.86, s)) : 0;
  S.open += (open - S.open) * soon(dt, 40);
  p.lid.position.set(0, 3.6 * U * S.open, 0);
  p.lid.rotation.set(0.5 * S.open, 0, 0.35 * S.open);
  // They leave from the one or from the other.
  if (blow === 'opens' && s != null) p.gun.position.copy(at(_a, [CUT[0], CUT[1], CUT[2] + 1.4])).applyMatrix4(placeOf(p.body, root, _n));
  else p.gun.position.copy(_a.set(0, 1.4 * U, 0).applyQuaternion(p.censer.quaternion).add(S.at));
}

/* ------------------------------------------------------------ those who live in him ------------------------------------------------------------ */

/** How big one is on him, for how it was carved. */
const BUG = 0.62;
/** Where they walk, as seen from before him: up out of the cut, over his chest, and in again. */
const WALKS = [
  [[-1.3, 3.4], [-0.6, 5.6], [1.6, 7.6], [3, 9.4], [0.8, 10.4], [-0.2, 8.2], [0.4, 5.6], [-1, 3.6]],
  [[-1.5, 3], [-3.2, 3.2], [-4.5, 5], [-4.3, 8], [-3.6, 10], [-3.2, 6.8], [-2.2, 4.6], [-1.6, 3.4]],
  [[-1.5, 3], [-0.6, 1.4], [0.6, 3.6], [-0.4, 6.6], [-2.6, 6.4], [-3.4, 4.2], [-2.4, 2], [-1.6, 3]],
];
const SAMPLES = 48;
let paths = null;
/** Each of those, laid on him: [where, which way is up] in the space of his chest. */
function pathsOf() {
  if (paths) return paths;
  const front = (x, y) => { let [a, b] = [0, 9]; for (let i = 0; i < 18; i++) { const c = (a + b) / 2; if (girth(x, y, c) > 0.1) b = c; else a = c; } return a; };
  return (paths = WALKS.map((list) => {
    const curve = new CatmullRomCurve3(list.map(([x, y]) => new Vector3(x, y, 0)));
    return Array.from({ length: SAMPLES + 1 }, (_, i) => {
      const { x, y } = curve.getPoint(i / SAMPLES);
      const z = front(x, y);
      const e = 0.3;
      const up = new Vector3(girth(x + e, y, z) - girth(x - e, y, z), girth(x, y + e, z) - girth(x, y - e, z), girth(x, y, z + e) - girth(x, y, z - e)).normalize();
      const deep = max(1 - i / 5, 1 - (SAMPLES - i) / 5, 0);
      return { at: new Vector3(x, y, z - 3.4 * deep).multiplyScalar(U), up };
    });
  }));
}
const _x0 = new Vector3();
/** Belly down at `pos`, `up` from there, its head toward `on`. */
function sits(o, pos, up, on, size = BUG) {
  _x0.crossVectors(up, on);
  if (_x0.lengthSq() < 1e-9) return;
  _x0.normalize();
  _x.crossVectors(_x0, up).normalize();
  o.quaternion.setFromRotationMatrix(_m.makeBasis(_x0, up, _x));
  o.position.copy(pos);
  o.scale.setScalar(size);
}
/** By fits and starts, as they go: from 0 to 1. */
const scuttles = (k, n = 9) => { const f = clamp(k, 0, 1) * n; const i = Math.floor(f); return min(1, (i + smooth(clamp((f - i) * 1.7, 0, 1))) / n); };
function walks(m, dt, C, s) {
  const { parts: p } = m.model;
  const t = clock(m);
  const all = pathsOf();
  const up = m.man?.up || 0;
  p.bugs.forEach((o, i) => {
    // Out for a while, home for a while; and once he is throwing them nobody stays outside.
    const every = 7.4 + i * 2.3;
    const f = ((t + i * 3.1) / every) % 1;
    const k = f / 0.72;
    const path = all[i];
    o.visible = k < 1;
    if (!o.visible) return;
    const j = scuttles(k, 11) * SAMPLES;
    const a = min(SAMPLES - 1, Math.floor(j));
    const [A, B] = [path[a], path[a + 1]];
    sits(o, _v.copy(A.at).lerp(B.at, j - a), _w.copy(A.up).lerp(B.up, j - a), _a.copy(B.at).sub(A.at), BUG * (1 + 0.05 * up));
    if (s != null) o.position.z -= 1.6 * U * ramp(-0.5, -0.2, s);
  });
  /* And the one he likes. */
  const k = habitOf(m, 2);
  const u = C.into;
  p.pet.visible = k > 0.4 && u > PET.walks[0] && u < PET.walks[1];
  if (p.pet.visible) {
    const f = (u - PET.walks[0]) / (PET.walks[1] - PET.walks[0]);
    const g = scuttles(f, 8);
    // Down the top of the forearm, once round the wrist, and back up to where the linen is loose.
    const y = g < 0.4 ? lerp(-2, -8.6, g / 0.4) : g < 0.6 ? -8.6 : lerp(-8.6, -2, (g - 0.6) / 0.4);
    const a = PI + PI * 2 * smooth(clamp((g - 0.4) / 0.2, 0, 1));
    const r = lerp(1.5, 1.1, -y / 10);
    const next = g < 0.4 ? _a.set(0, -1, 0) : g < 0.6 ? _a.set(cos(a), 0, -sin(a)) : _a.set(0, 1, 0);
    const size = BUG * min(1, f * 14, (1 - f) * 14);
    sits(p.pet, _v.set(sin(a) * r * U, y * U, cos(a) * r * U), _w.set(sin(a), 0, cos(a)), next, max(0.05, size));
  }
}

/** The jars, and whoever it is in them. */
function rattles(m, C) {
  const p = m.model.parts;
  const t = clock(m);
  const on = habitOf(m, 3);
  const u = C.into;
  const all = on * between(JARS.rattles, u);
  const one = on * between(JARS.again, u);
  const going = 0.35 * C.pace * (0.5 + 0.5 * C.run) + 0.6 * clamp(C.hk, 0, 1);
  p.jars.forEach((o, i) => {
    const k = max(all * (0.6 + 0.4 * sin(t * 3 + i * 2)), i === 1 ? one * 1.3 : 0, going * 0.5);
    o.position.y = (JARS_AT[i][1] + 0.7 * k * abs(sin(t * (23 + i * 2.6) + i))) * U;
    o.rotation.set(0.1 * k * sin(t * (29 + i * 3) + i * 2), PI, 0.13 * k * sin(t * (25 + i * 2) + i));
  });
  p.rack.rotation.x = 0.06 * on * jolts(u) + 0.02 * going * sin(t * 17);
}

/* ------------------------------------------------------------ what has come undone ------------------------------------------------------------ */

function trails(m, dt, C, s, wind, blow) {
  const { parts: p } = m.model;
  const t = clock(m);
  const [fb, lr] = drift(m, C, t, 1);
  const [ax, az] = [m.avx || 0, m.avz || 0];
  p.strips.forEach((o, i) => {
    const n = i >> 1;
    // The second half of each comes a little after the first.
    const w = i & 1 ? 1.6 : 1;
    _d.set(-ax * 0.2 * w + 0.12 * w * sin(t * (1.5 + n * 0.2) + n * 2 - (i & 1)), -1, -az * 0.2 * w + 0.12 * w * sin(t * (1.2 + n * 0.17) + n - (i & 1)));
    if (n === 1 && blow === 'opens' && s != null && !(i & 1)) {
      // The one over the cut is in his fist, and goes with it.
      p.hand.getWorldPosition(_v).sub(o.getWorldPosition(_w)).normalize();
      _d.normalize().lerp(_v, ramp(-wind * 0.6, -0.1, s) * (1 - ramp(0.5, 0.8, s))).normalize();
    }
    hangsBy(o, _d, soon(dt, i & 1 ? 7 : 11));
  });
  const back = p.hip.rotation.x;
  swing(m, 'tail', p.tail, dt, { x: 0.22 - back * 0.8 + fb * 0.8 + 0.2 * C.run * C.pace, z: lr * 0.8, stiff: 46, damp: 5 });
}

/* ------------------------------------------------------------ the light of it ------------------------------------------------------------ */

const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.1 * hot), k * (1 + 0.4 * hot));
/** What is in his chest, what is in the censer, and his two lamps each burn by themselves. */
function burns(m, dt, C, s, wind, blow) {
  const { nest, coals, fire } = m.model;
  const t = clock(m);
  const up = m.man?.up || 0;
  const B = (m.burns ||= { nest: 0.6, coals: 0.6, eyes: 0.8 });
  const draw = (which) => (s == null || blow !== which ? 0 : s < 0 ? smooth(ramp(-wind, -0.05, s)) : 1 - ramp(0.1, 0.6, s));
  const [a, b] = [draw('opens'), draw('censer')];
  const swung = habitOf(m, 0) * abs(censes(C.into));
  B.nest += (0.62 + 0.14 * up + 0.8 * a + 0.3 * clamp(C.hk, 0, 1) - B.nest) * soon(dt, 14);
  B.coals += (0.66 + 0.12 * up + 0.7 * b + 0.34 * swung - B.coals) * soon(dt, 10);
  B.eyes += (0.76 + 0.24 * up + 0.3 * max(a, b) - 0.4 * clamp(C.hk, 0, 1) - B.eyes) * soon(dt, 16);
  // They are never still in there.
  lights(nest, B.nest * (1 + 0.1 * sin(t * 7.3) * sin(t * 3.1)), a);
  lights(coals, B.coals * (1 + 0.08 * sin(t * 5.1) + 0.05 * sin(t * 12.7)), b);
  lights(fire, B.eyes, max(a, b));
}

const SMOKE = [0x2a2320, 0x3a3029, 0x4c4038];
const GOLD = [SUN.white, SUN.sunHi, SUN.gold, SUN.gold];
/** Smoke of black sand from the censer; and gold, as they come out. */
function pours(m, C, s, wind, blow) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const out = s != null && s < 0 && blow === 'censer';
  const rite = habitOf(m, 0) * abs(censes(C.into));
  for (const { R } of monsterEvents(m, 'smokes', 7 + 20 * rite + (out ? 16 : 0), true)) {
    p.censer.localToWorld(_v.set((R() - 0.5) * 3 * U, (1 + R() * 2) * U, (R() - 0.5) * 3 * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.2, 0.34 + R() * 0.3, (R() - 0.5) * 0.2, SMOKE[(R() * 3) | 0], 0.08 + R() * 0.09, 1.1 + R() * 0.7, -0.05);
  }
  for (const { R } of monsterEvents(m, 'stirs', 26, s != null && s < 0 && blow === 'opens')) {
    p.body.localToWorld(at(_v, [CUT[0] + (R() - 0.5) * 1.2, CUT[1] + (R() - 0.5) * 4, CUT[2] + 0.6]));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, 0.2 + R() * 0.5, (R() - 0.5) * 0.4, GOLD[(R() * 4) | 0], 0.04 + R() * 0.04, 0.5, 1);
  }
  if (s == null) { m.struck = null; return; }
  if (s < 0 || s > 0.3 || m.struck === m.stateN) return;
  m.struck = m.stateN;
  p.gun.getWorldPosition(_v);
  g.fx.burst?.(_v.x, _v.y, _v.z, [SUN.white, SUN.sunHi, SUN.gold], 12, 2.6, 0.08, 0.4);
  p.footL.getWorldPosition(_v);
  g.fx.dust?.(_v.x, m.y, _v.z, 7, 1.5, SUN.linenDeep);
}

/* ------------------------------------------------------------ nobody in there ------------------------------------------------------------ */

/** When they begin to leave and the last of them goes; when he has nothing to stand on; when the linen has gone flat; and what is left. */
const END = { runs: [0.12, 1.5], hook: 0.34, censer: 0.5, sinks: [0.5, 1.2], flat: [0.72, 1.42], rack: 0.66, jars: [0.74, 0.8, 0.88, 0.96], mask: [0.84, 1.18], coals: [2.4, 3.2], eyes: [2.2, 2.7] };
const turned = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
/** Each joint as he feels it, and in a heap. */
const ends = {
  base: [turned(0.02), turned(0.1)], body: [turned(-0.16), turned(0.95, 0.1, 0.1)], head: [turned(0.6), turned(0.7, 0.3, 0.3)],
  legL: [turned(-0.2, 0, -0.1), turned(-1.7, 0, -0.95)], legR: [turned(-0.1, 0, 0.1), turned(-1.6, 0, 1.05)], kneeL: [turned(0.4), turned(2.3)], kneeR: [turned(0.3), turned(2.2)], footL: [turned(-0.1), turned(0.5)], footR: [turned(-0.1), turned(0.5)],
  armL: [turned(-0.5, 0, -0.7), turned(0.1, 0, -1.2)], armR: [turned(-0.3, 0, 1.2), turned(-0.5, 0, 1.3)], elbowL: [turned(-0.7), turned(-0.3)], elbowR: [turned(-0.8), turned(-0.5)],
};
const SWARM = 30;
/** How far out they get, and how fast they go, in metres of his. */
const RUNS = { far: [1.4, 2.6], fast: [1.5, 2.3], dig: 0.3 };
/** `u` seconds from his death. */
function unwinds(m, dt, u) {
  const { root, parts: p, walk: W, fighter: F, fire, nest, coals, swarm } = m.model;
  const { base } = F;
  const g = m.game;
  const t = clock(m);
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.unwound ||= (() => {
    const R = monsterDice(m, 'swarm');
    const r = () => R() - 0.5;
    return {
      from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), burns: { ...(m.burns || { nest: 0.7, coals: 0.7, eyes: 0.8 }) }, mask: null,
      bugs: Array.from({ length: SWARM }, (_, i) => ({ at: lerp(...END.runs, ((i + R() * 0.8) / SWARM) ** 1.15), a: ((i * 0.618) % 1) * PI * 2 + r() * 0.5, far: lerp(...RUNS.far, R()), fast: lerp(...RUNS.fast, R()), wig: R() * 6, size: BUG * lerp(0.85, 1.25, R()), hop: 0.5 + R() * 0.7, from: null })),
      lets: [
        { o: p.censer, at: END.censer, v: [-0.6, 0.2, 0.5], spin: [0.9, 0, 1.3], lie: 'top', big: true, soft: [p.lid, p.chains], bounce: 0.3 },
        { o: p.lid, at: END.censer + 0.34, v: [-0.5, 0.5, 0.3], spin: [2, 0, 3], lie: 'top', bounce: 0.4 },
        { o: p.rack, at: END.rack, v: [0.1, 0.15, -0.75], spin: [-1.7, 0, 0.1], lie: 'flat', soft: p.jars, bounce: 0.2 },
        ...p.jars.map((o, i) => ({ o, at: END.jars[i], v: [[-0.6, 0.7, -0.35, 0.4][i] + r() * 0.2, 0.3, [-0.4, -0.6, -0.9, -0.5][i] + r() * 0.2], spin: [r() * 4, r() * 2, r() * 6], lie: 'roll', r: JAR_R * U, bounce: 0.34 })),
      ],
    };
  })());

  /* It goes through him, he looks down at himself, and there is less and less of him to do it with. */
  const feels = ramp(0, 0.3, u);
  const k = clamp((u - END.sinks[0]) / (END.sinks[1] - END.sinks[0]), 0, 1) ** 1.7;
  const flat = smooth(clamp((u - END.flat[0]) / (END.flat[1] - END.flat[0]), 0, 1));
  const shivers = feels * (1 - ramp(0.5, 0.8, u));
  for (const [q, j] of Object.entries(joints)) j.quaternion.copy(D.from[q]).slerp(ends[q][0], feels).slerp(ends[q][1], k);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  p.body.rotation.z += 0.05 * shivers * sin(t * 37);
  p.head.rotation.z += 0.1 * shivers * sin(t * 31);
  p.body.scale.set(1 + 0.05 * shivers * sin(t * 29), 1, 1 + 0.07 * shivers * sin(t * 33 + 1));
  // Nothing in it: the heap goes down by its own weight, and there is the linen, the pelt and a rope.
  const high = lerp(1, 0.17, flat);
  base.scale.set(lerp(1, 1.16, flat), high, lerp(1, 1.16, flat));
  base.position.set(lerp(D.at.x, F.at.x, k), lerp(D.at.y, 8.6 * U, k), lerp(D.at.z, F.at.z, k));
  base.position.y = lerp(base.position.y, 8.6 * U * high, flat);
  m.obj.updateWorldMatrix(true, true);
  // His legs go out from under him over the floor, and not into it.
  let low = 0;
  for (const { knee, foot } of W.legs) for (const [o, y, z] of [[knee, -1.4, 0.8], [foot, -EMBALMER_BONES.sole, -1.4], [foot, -EMBALMER_BONES.sole, 3.4]]) low = min(low, o.localToWorld(_v.set(0, y * U, z * U)).y - m.y);
  base.position.y -= low / (m.baseScale || 1);
  p.handL.rotation.set(0, 0, 0);
  if (u < END.censer + 0.02 && !m.boneFall?.all[0].free) {
    // He has hold of it until he has no hand to do it with.
    placeOf(p.handL, root, _m);
    p.censer.position.set(...GRIP).applyMatrix4(_m).y -= LONG;
    p.censer.quaternion.slerp(_q.identity(), soon(dt, 8));
    p.censer.position.addScaledVector(_v.set(0, 1, 0).applyQuaternion(p.censer.quaternion).sub(UPWARD), -LONG);
  }
  dropHeld(m, p.hand, dt, u, { from: END.hook, to: [0.95, 0.5], turn: -0.5, over: PI / 2, long: 0.34 });
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0, open: 0.12 * k });
  p.skirts.scale.set(1 + 0.1 * k, lerp(1, 0.5, k), 1 + 0.1 * k);
  for (const o of p.strips) o.quaternion.slerp(_q.identity(), soon(dt, 5 * k));
  p.tail.rotation.set(lerp(p.tail.rotation.x, 1.2, soon(dt, 6 * k)), 0, 0.3 * k);
  for (const o of [...p.bugs, p.pet]) o.visible = false;
  m.obj.updateWorldMatrix(true, true);
  const F2 = fallApart(m, u, D.lets, (q, hard) => { if (hard > 0.9 && g?.fx) { q.o.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 4, 1, SUN.linenDeep); } });
  if (!F2.all[1].free) { p.lid.position.set(0, 0, 0); p.lid.rotation.set(0, 0, 0); }
  // Nobody holds the chains up: over they go, and lie along the floor from it.
  p.chains.rotation.set(0, 0, 2 * clamp((u - END.censer - 0.04) / 0.5, 0, 1) ** 1.6);
  if (F2.all[0].free) layAlong(m, p.chains);

  /* The mask stays where it was a moment longer than there is a face behind it. */
  if (u >= END.mask[0] - 0.24) {
    if (!D.mask) { m.obj.attach(p.mask); D.mask = { at: p.mask.position.clone(), q: p.mask.quaternion.clone(), to: turned(-1.32, 0.2, 0.1) }; }
    const M = D.mask;
    const [a, b] = END.mask;
    const f = clamp((u - a) / (b - a), 0, 1);
    const hop = (T, long, h) => (u > T && u < T + long ? h * sin(((u - T) / long) * PI) : 0);
    // On top of the heap, on its back, and smiling.
    p.mask.position.set(lerp(M.at.x, 0.05, f), lerp(M.at.y, MASK_LIES * U, f * f) + hop(b, 0.2, 0.09) + hop(b + 0.2, 0.12, 0.03), lerp(M.at.z, 0.14, f));
    p.mask.quaternion.copy(M.q).slerp(M.to, smooth(f));
    p.mask.rotateZ(0.12 * Math.exp(-max(0, u - b) * 6) * sin(max(0, u - b) * 24) * (u > b ? 1 : 0));
  }

  /* They come out of the cut, drop, and are off in every direction; and a little way out each digs itself in. */
  swarm.visible = u < END.runs[1] + 2.4;
  if (swarm.visible) {
    placeOf(p.body, m.obj, _n);
    D.bugs.forEach((b, i) => {
      const T = u - b.at;
      if (T < 0) { swarm.setMatrixAt(i, _m.makeScale(0, 0, 0)); return; }
      if (!b.from) b.from = at(new Vector3(), [CUT[0], CUT[1], CUT[2] + 0.6]).applyMatrix4(_n);
      const [dx, dz] = [sin(b.a), cos(b.a)];
      // How long it falls for; then it runs.
      const fall = (b.hop + Math.sqrt(b.hop ** 2 + 19.6 * max(0, b.from.y))) / 9.8;
      const [f, r] = [min(T, fall), max(0, T - fall)];
      const gone = min(b.far, r * b.fast);
      const digs = ramp(b.far / b.fast, b.far / b.fast + RUNS.dig, r);
      const w = 0.07 * sin(r * 9 + b.wig) * min(1, r * 3);
      const way = f * 0.5 + gone;
      _v.set(b.from.x + dx * way + dz * w, max(0.008, b.from.y + b.hop * f - 4.9 * f * f), b.from.z + dz * way - dx * w);
      const turn = b.a + 0.5 * cos(r * 9 + b.wig) * min(1, r * 3);
      _q.setFromEuler(_e.set(T < fall ? T * 9 : 0, turn, 0, 'YXZ'));
      swarm.setMatrixAt(i, _m.compose(_v, _q, _s.setScalar(max(1e-4, b.size * (1 - digs)))));
      if (digs > 0 && !b.dug) { b.dug = true; m.obj.localToWorld(_v); g?.fx?.dust?.(_v.x, m.y, _v.z, 2, 0.5, SUN.linenDeep); }
    });
    swarm.instanceMatrix.needsUpdate = true;
    swarm.boundingBox = null;
  }

  /* The light goes with them; the censer burns on by itself. */
  const left = 1 - ramp(END.runs[0], END.runs[1], u);
  lights(nest, max(0.03, (D.burns.nest + 0.5 * feels) * left));
  lights(fire, max(0.03, D.burns.eyes * (1 - ramp(...END.eyes, u)) * (1 + 0.2 * sin(t * 23) * ramp(1.6, 2.2, u))));
  lights(coals, max(0.03, D.burns.coals * (1 - ramp(...END.coals, u)) * (1 + 0.12 * sin(t * 9))));
  if (!g?.fx?.emit) return;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  if (once('down', END.sinks[1])) { base.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 16, 2.4, SUN.linenDeep); }
  for (const { R } of monsterEvents(m, 'leaves', 50, u > END.runs[0] && u < END.sinks[1])) {
    p.body.localToWorld(at(_v, [CUT[0] + (R() - 0.5) * 1.4, CUT[1] + (R() - 0.5) * 4, CUT[2] + 0.6]));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.2, 0.4 + R(), (R() - 0.5) * 1.2, GOLD[(R() * 4) | 0], 0.04 + R() * 0.05, 0.6, 4);
  }
  for (const { R } of monsterEvents(m, 'last', 9, u > 1.4 && u < END.coals[1])) { p.censer.getWorldPosition(_v); g.fx.emit(_v.x + (R() - 0.5) * 0.2, _v.y + 0.1, _v.z + (R() - 0.5) * 0.2, 0, 0.4 + R() * 0.3, 0, SMOKE[(R() * 3) | 0], 0.09 + R() * 0.08, 1.4, -0.05); }
}
const _e = new Euler();
/** How high the middle of the mask lies on what is left of him. */
const MASK_LIES = 3.4;

const LOOK = {
  unit: U, bones: EMBALMER_BONES, burns: true, kind: EMBALMER_KIND, held: 'hook', fists: true, skirts: 'skirts', skirtTop: -1.4,
  weapon: { grip: -0.1, palm: 0.1, out: 0.6, span: [-0.14, 0.06] }, hem: { stiff: 60, damp: 6, wide: 0.16 }, gait: { stride: 0.7, lift: 0.12, swing: 0.4, wide: 0.01 },
  extra(p, hang) {
    p.mask = hang(p.head, EMBALMER_AT.mask, 'mask');
    p.rack = hang(p.body, [0, 0, 0], 'rack');
    p.jars = ['jarA', 'jarB', 'jarC', 'jarD'].map((id, i) => hang(p.rack, JARS_AT[i], id));
    for (const o of p.jars) o.rotation.y = PI;
    p.tail = hang(p.hip, EMBALMER_AT.tail, 'tail');
    // Off his left forearm; off the edge of the cut; off his right arm; and one from the knot at the back of his head.
    p.strips = [[p.elbowL, [-0.6, -8.4, -0.8]], [p.body, [-3.9, 4.6, 2.4]], [p.armR, [1, -8.4, -1]], [p.head, [-1.4, 5.6, -4]]].flatMap(([o, where]) => { const a = hang(o, where, 'stripA'); return [a, hang(a, [0, -STRIP, 0], 'stripB')]; });
    p.censer = hang(p.hip.parent, [0, 0, 0], 'censer');
    p.chains = hang(p.censer, [0, 0, 0], 'chains');
    p.lid = hang(p.censer, [0, 0, 0], 'lid');
    p.bugs = WALKS.map(() => hang(p.body, [0, 0, 0], 'bug'));
    p.pet = hang(p.elbowL, [0, 0, 0], 'bug');
    p.orb = p.censer;
    p.gun = hang(p.hip.parent, [0, 0, 0], null);
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildEmbalmer() {
  const form = embalmerForm();
  const model = buildMan(form, LOOK);
  const { parts: p, fire, mat, root } = model;
  fire.toneMapped = false;
  const own = (o, skip = []) => { const lit = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }); o.traverse((n) => { if (n.material === fire && !skip.some((q) => { for (let a = n; a; a = a.parent) if (a === q) return true; return false; })) n.material = lit; }); return lit; };
  model.nest = own(p.body, [p.head]);
  model.coals = own(p.censer);
  // Everyone who lives in him, for when they leave.
  const swarm = new InstancedMesh(form.geos.bug.solid, mat, SWARM);
  swarm.instanceMatrix.setUsage(DynamicDrawUsage);
  // Not there at all until they are out.
  for (let i = 0; i < SWARM; i++) swarm.setMatrixAt(i, _m.makeScale(0, 0, 0));
  swarm.userData.sharedGeo = true;
  swarm.boundingSphere = new Sphere(new Vector3(), 6);
  swarm.castShadow = true;
  swarm.visible = false;
  root.add(swarm);
  model.swarm = swarm;
  // A picture of one is taken as it is built: the censer hangs from his fist from the first, and what is loose hangs down.
  const still = { model, obj: root, t: 0, phase: 0, state: 'stand', fighting: { sp: CALM, sag: { x: 0, v: 0 } }, yaw: 0 };
  const C = { into: 0, hk: 0, run: 0, pace: 0, a: 0 };
  swings(still, 0, C, null, 0.8, null);
  walks(still, 0, C, null);
  for (let i = 0; i < 4; i++) trails(still, 0.3, C, null, 0.8, null);
  return model;
}
