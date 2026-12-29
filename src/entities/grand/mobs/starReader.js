import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { worldHour, worldMs } from '../../../world/worldClock.js';
import { clamp, lerp, ramp, smooth, soon, spring } from '../../beastMoves.js';
import { stirDrape } from '../../drape.js';
import { clock } from '../../elfRig.js';
import { dropHeld, placeOf, reachTo } from '../../fighterMoves.js';
import { grounded } from '../../grounded.js';
import { buildMan, drift, stance, swing } from '../../man.js';
import { many, nothing } from '../../manyLegs.js';
import { monsterEvents } from '../../monsterDice.js';
import { openPalm } from '../../openPalm.js';
import { ASTRO, CHART, GLOBE, GLOBE_AT, READER_BONES, READER_U, STAFF, starReaderForm } from '../starReaderForm.js';

/**
 * How a Lost Star-Reader goes about it (its body is src/entities/grand/starReaderForm.js). It was looking up when it happened and it has gone on
 * looking: its hood is laid back to the sky, and it feels its way with its staff. The stars in the hood stay where they are in the sky, and it
 * turns about them; the chart behind it goes round once in World 1's day.
 *
 * For you it brings its face down, and two of the stars in it come together and look. It takes your height with the astrolabe and lets the star
 * out of that; or it reaches one down with the end of its staff. Left alone it takes a reading, counts them with its staff and loses its
 * place, tells somebody's fortune, and drops one, and puts it back. Struck down it has nobody in it any more: the stars go home.
 */
const { atan2, asin, cos, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;
const U = READER_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };
const THROW = { swing: 0.2, late: 0.02, past: 0.12, hold: 0.26, back: 0.5 };

const CALM = stance({ lean: -0.07, twist: 0.06, crouch: 0.01, rx: 0.54, ry: 0.23, rz: 0.88, re: -1.82, rb: -1.83, ra: 0.1, lx: -0.1, ly: 0, lz: 0.18, le: -1.45, z0: 0.05, z1: -0.05, hx: -0.78, hy: 0.08, rr: -0.95 });
const UP = stance({ lean: 0.08, twist: 0.12, turn: 0.06, crouch: 0.03, rx: 0.3, ry: 0.44, rz: 0.89, re: -2.01, rb: -1.73, ra: 0.29, lx: -0.5, ly: 0, lz: 0.26, le: -1.55, z0: 0.22, z1: -0.18, hx: 0.08, hy: -0.08, rr: -0.29 }, CALM);

/* ------------------------------ what it gets up to, by how far into it it is, 0 to 1 ------------------------------ */

/** It holds the astrolabe up against the sky, and turns the net of that until a star is under the end of it; and looks to see what it says. */
const sights = within(0.12, 0.26, 0.6, 0.72);
const reads = within(0.64, 0.74, 0.84, 0.94);
const SIGHT = { lx: -1.21, ly: 1.13, lz: 1.5, le: -0.92 };
const LOOK = { lx: -0.73, ly: 0.63, lz: 1.07, le: -1.54 };
/** It counts them with the end of its staff; loses its place; starts again; and lets it be. */
const TELLS = [[0.16, -0.5, -0.1], [0.23, -0.24, 0.1], [0.3, 0.02, 0], [0.37, 0.28, 0.12], [0.44, 0.52, -0.06], [0.7, -0.5, -0.1], [0.77, -0.24, 0.1]];
const counts = within(0.08, 0.16, 0.86, 0.95);
const pokes = (u) => TELLS.reduce((k, [a]) => max(k, ramp(a - 0.035, a, u) * (1 - ramp(a, a + 0.04, u))), 0);
const along = (u, n) => TELLS.reduce((v, T) => lerp(v, T[n], ramp(T[0] - 0.05, T[0] - 0.01, u)), TELLS[0][n]);
const lostIt = within(0.5, 0.54, 0.6, 0.66);
const COUNT = { rx: -0.85, ry: -0.05, rz: 0.66, re: -1.96, rb: -1.36, ra: 0 };
/** It looks at you, and holds out its hand, and what it sees there it shakes its head at. */
const tells = within(0.1, 0.22, 0.72, 0.86);
const doubts = within(0.44, 0.48, 0.62, 0.66);
const OFFER = { lx: -0.72, ly: 0.43, lz: 0.42, le: -1.16 };
/** One falls out over the edge of the hood; it catches it, and looks at it, and puts it back. */
export const FALLS = { out: [0.16, 0.24], held: 0.29, lifts: [0.5, 0.64], in: 0.68, lets: [0.7, 0.8] };
const catches = (u) => ramp(0.19, 0.28, u) * (1 - ramp(...FALLS.lets, u));
const peeks = within(0.26, 0.34, 0.5, 0.6);
const CATCH = { lx: -0.02, ly: 0.6, lz: 1.11, le: -1.87 };

export const READER_KIND = {
  calm: CALM, up: UP,
  shots: ['reads', 'reaches'],
  run: { lean: 0.22, crouch: 0.04, hx: -0.02 },
  habits: [
    ({ into: u }) => { const [k, r] = [sights(u), reads(u)]; return { ...blend(max(k, r), CALM, blend(r, SIGHT, LOOK)), lean: -0.07 - 0.05 * k + 0.1 * r, twist: 0.06 - 0.14 * k, hx: -0.78 - 0.04 * k + 1.16 * r, hy: 0.08 - 0.2 * r }; },
    ({ into: u }) => { const [k, p, x] = [counts(u), pokes(u), lostIt(u)]; const a = along(u, 1); return { ...blend(k, CALM, { ...COUNT, rx: COUNT.rx - 0.24 * p, re: COUNT.re + 0.3 * p, ra: 0.5 * a }), twist: 0.06 + 0.8 * a * k, lean: -0.07 - 0.03 * p, hx: -0.78 + (0.12 * along(u, 2) + 0.3 * x) * k, hy: (0.5 * a + 0.3 * x) * k, hz: 0.42 * x }; },
    ({ into: u }) => { const [k, d] = [tells(u), doubts(u)]; return { ...blend(k, CALM, OFFER), hx: lerp(-0.78, 0.2, k), hy: 0.34 * d * sin(u * 105), hz: 0.16 * k * (1 - d), lean: -0.07 + 0.2 * k, twist: 0.06 + 0.2 * k }; },
    ({ into: u }) => { const [k, p] = [catches(u), peeks(u)]; return { ...blend(k, CALM, CATCH), hx: -0.78 + 1.1 * p - 0.1 * ramp(0.68, 0.7, u) * (1 - ramp(0.7, 0.78, u)), hy: 0.08 - 0.2 * p, hz: 0.14 * p, lean: -0.07 + 0.08 * p, twist: 0.06 }; },
  ],
  blows: {
    // Your height, off the astrolabe; and the star it read that by.
    reads: [
      stance({ lean: -0.1, twist: -0.34, turn: -0.14, crouch: 0.02, z0: 0.26, z1: -0.22, rx: 0.8, ry: 0.86, rz: -0.04, re: -2.09, rb: -1.37, ra: 0.63, lx: -1.96, ly: 0.24, lz: -0.29, le: -0.7, hx: -0.02, hy: 0.24, rr: 0.34 }, UP),
      stance({ lean: 0.26, twist: 0.36, turn: 0.16, crouch: 0.07, z0: 0.4, z1: -0.34, rx: 0.52, ry: 0.76, rz: -0.08, re: -2.1, rb: -1.25, ra: 0.68, lx: -2.15, ly: 0.42, lz: 0.31, le: -0.34, hx: -0.06, hy: -0.24, tip: 0.08, rr: 1.02 }, UP), THROW,
    ],
    // Up, to where one is; and down with it.
    reaches: [
      stance({ lean: -0.16, twist: 0.26, turn: 0.12, crouch: -0.02, z0: 0.28, z1: -0.24, rx: -1.24, ry: 0.04, rz: 0.49, re: -1.73, rb: -1.6, ra: -0.04, lx: -0.16, ly: -0.52, lz: 1.01, le: -1.66, hx: -0.6, hy: 0.1, tip: -0.05, rr: 0.27 }, UP),
      stance({ lean: 0.3, twist: -0.3, turn: -0.12, crouch: 0.09, z0: 0.42, z1: -0.34, rx: -1.01, ry: -0.27, rz: 0.81, re: -1.88, rb: -0.49, ra: 0.47, lx: -1.14, ly: -0.97, lz: 1.5, le: -1.28, hx: -0.04, hy: 0.16, tip: 0.1, rr: 0.52 }, UP), THROW,
    ],
  },
  stagger: stance({ lean: -0.24, twist: 0.24, crouch: 0.07, z0: 0.16, z1: -0.3, rx: 0.46, ry: 0.12, rz: 1.2, re: -2.09, rb: -1.35, ra: 0.36, lx: -0.72, ly: -0.19, lz: 1.18, le: -1.69, hx: -0.7, hy: 0.4, hz: 0.2, rr: 0.33 }, CALM),
  beat: { breaths: 0.5, every: 7.4, slouch: 0 },
  // Everyone counts from the same throw, whatever World 1 has it do next.
  after(stand, m, dt, s) { m.thrown = s != null ? (s < 0 ? null : s) : m.thrown == null || m.thrown > 3 ? null : m.thrown + dt; },
  each(m, dt, C, s, wind, blow) {
    const B = skyOf(m);
    const u = C.into ?? 0;
    const own = habitsOf(m);
    B.up = m.man?.up || 0;
    // Struck, it is thrown back to what it was looking at.
    m.model.parts.head.rotation.x -= 0.9 * smooth(clamp(C.hk || 0, 0, 1));
    B.post = lerp(B.post, s == null && /^(idle|wander)$/.test(m.state || 'idle') ? 1 : 0, soon(dt, 7));
    // It stands its staff on the floor, and goes by that.
    const k = B.post * (1 - own[1] * counts(u));
    if (k > 0.002) grounded(m, smooth(k), 0.09 * smooth(clamp(C.pace * 1.6, 0, 1)) * max(0, sin(C.a)), 0);
    const does = { s, wind, blow, own, u, coil: s == null ? 0 : s < 0 ? smooth(ramp(-wind, -0.1, s)) : 1 - ramp(0, 0.4, s) };
    if (own[3] > 0.002) puts(m, own[3], u);
    hangs(m, dt, C, does);
    turns(m, dt, C, does);
    stars(m, dt, C, does);
    lights(m, does);
    sheds(m, C, does);
  },
  fall: { way: 1, knees: 0.7, down: 1.3, gone: 4.4, drop: null },
  fallen: (m, dt, u) => goHome(m, dt, u),
};
/** How far it has gone over to each of its habits, 0 to 1. */
const habitsOf = (m) => READER_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
/** What it keeps from one frame to the next. */
const skyOf = (m) => (m.sky ||= { up: 0, post: 1, whirl: { x: 0, v: 0 }, net: { x: 0, v: 0 }, eyes: 0, astro: new Vector3(), pole: new Vector3(), palm: new Vector3(), loose: new Vector3(), was: 0 });

const _a = new Vector3();
const _b = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const _s = new Vector3();
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const SIDES = [['L', -1], ['R', 1]];
const glows = (mat, k) => mat.color.setScalar(max(0.02, k));

/* ------------------------------ what hangs from it ------------------------------ */

/** Hangs `o` straight down however the thing it hangs from is turned, with `x` back and `z` aside added to that. */
function plumb(m, key, o, dt, { x = 0, z = 0, low = -1.4, high = 1.4, stiff, damp }) {
  _v.set(0, -1, 0).applyQuaternion(_q.setFromRotationMatrix(_m.extractRotation(placeOf(o.parent, m.model.root, _m))).invert());
  swing(m, key, o, dt, { x: clamp(atan2(-_v.z, -_v.y) + x, low, high), z: clamp(asin(clamp(_v.x, -1, 1)) + z, -1.4, 1.4), stiff, damp });
}
/** Its left palm is turned up, under what falls into it. */
const PALM = 2 * U;
function hangs(m, dt, C, { own, u, s }) {
  const { root, parts: p } = m.model;
  const B = skyOf(m);
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  for (const [k, q] of SIDES) plumb(m, `sleeve${k}`, p[`sleeve${k}`], dt, { x: 0.05 + fb * 0.8 + 0.03 * sin(t * 1.3 + q), z: lr * 0.6, stiff: 44, damp: 4.4 });
  plumb(m, 'astro', p.astro, dt, { x: fb * 0.9 + 0.03 * sin(t * 1.1), z: lr * 1.1 + 0.04 * sin(t * 0.8 + 1), low: -2.6, high: 2.6, stiff: s == null ? 60 : 130, damp: s == null ? 3.6 : 9 });
  plumb(m, 'ribbon', p.ribbon, dt, { x: 0.36 + fb * 1.1 + 0.05 * sin(t * 1.7), z: lr + 0.05 * sin(t * 1.2 + 2), stiff: 30, damp: 3.4 });
  swing(m, 'chart', p.chartHung, dt, { x: 0.05 * sin(t * 0.7) + fb * 0.3 - 0.1 * (C.hk || 0), z: lr * 0.2, stiff: 90, damp: 5 });
  at(B.astro, 0, ASTRO.mid, 2.2).applyMatrix4(placeOf(p.astro, root, _m));
  at(B.pole, 0, STAFF.star, 0).applyMatrix4(placeOf(p.hand, root, _m));
  const up = max(own[3] * catches(u), own[2] * tells(u));
  if (up > 0.002) openPalm(m.model, -1, lerp(0.15, 0.4, own[2]), 0.1, PALM, B.palm, smooth(clamp(up, 0, 1)));
  else at(B.palm, 0.8, -2, 0).applyMatrix4(placeOf(p.handL, root, _m));
}
/** To the edge of the hood with it. */
function puts(m, w, u) {
  const { parts: p } = m.model;
  const k = ramp(...FALLS.lifts, u) * (1 - ramp(...FALLS.lets, u)) * w;
  if (k < 0.002) return;
  p.head.updateMatrix();
  reachTo(m.model, at(_a, -1.6, 3.2, 9.4).applyMatrix4(p.head.matrix), smooth(clamp(k, 0, 1)), -1, 1.4 * U);
}

/* ------------------------------ what turns on it ------------------------------ */

/** How far round the sky is, by World 1's day. */
export const dayNow = (ms = worldMs()) => worldHour(ms) / 24;
/** The chart behind its hood goes round with the day; what it is about to throw sends it spinning, and it goes on to where it should be. */
function turns(m, dt, C, { s, wind, blow, own, u, coil }) {
  const B = skyOf(m);
  const p = m.model.parts;
  const t = clock(m);
  const hurt = clamp(C.hk || 0, 0, 1);
  if (hurt > B.was + 0.2) B.whirl.v -= 9;
  B.was = hurt;
  if (s != null && s < 0) B.whirl.v += dt * 34 * ramp(-wind, -wind * 0.5, s);
  spring(B.whirl, Math.round(B.whirl.x / TAU) * TAU, 5, 2, dt);
  p.chart.rotation.z = -TAU * dayNow() + B.whirl.x;
  // The net of the astrolabe goes round, faster and faster, and stops at you; or it is turned until a star is under it.
  const aims = blow === 'reads' && s != null;
  if (aims && s < 0) B.net.v += dt * 70 * ramp(-wind, -wind * 0.6, s) * (1 - ramp(-0.16, -0.04, s));
  const finds = own[0] * sights(u) * (sin(u * 60) * (1 - ramp(0.3, 0.55, u)));
  B.net.v *= 1 - soon(dt, aims && s > -0.12 ? 30 : 1.6);
  B.net.x += B.net.v * dt;
  p.rete.rotation.z = 0.12 * t + B.net.x + 1.3 * finds;
  // The arm of the sextant hangs from the star, as anything would; and is brought round to where you are.
  _v.set(0, -1, 0).applyQuaternion(_q.setFromRotationMatrix(_m.extractRotation(placeOf(p.hand, m.model.root, _m))).invert());
  const hung = clamp(atan2(_v.x, -_v.y), -STAFF.wide, STAFF.wide) * clamp(hypot(_v.x, _v.y) * 1.4, 0, 1);
  const set = blow === 'reaches' ? coil * 0.5 : 0.6 * own[1] * counts(u) * along(u, 1);
  swing(m, 'rule', p.rule, dt, { z: clamp(hung + set + 0.05 * C.pace * sin(C.a), -STAFF.wide, STAFF.wide), stiff: 60, damp: 3 });
  p.pole.rotation.set(0, 0.5 * t, 0.3 * t);
}

/* ------------------------------ the stars ------------------------------ */

/** The great ones in its hood, each by which way it is from the middle of the sky; the first two are what it looks with. One more is the one it drops, and one the one it throws. */
const GREAT = Array.from({ length: 14 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 14; const a = i * 2.399963; const r = Math.sqrt(1 - y * y); return new Vector3(cos(a) * r, y, sin(a) * r); });
export const MOTES = GREAT.length + 2;
const [LOOSE, THROWN] = [GREAT.length, GREAT.length + 1];
const SIZE = GREAT.map((_, i) => 0.5 + 0.12 * ((i * 5) % 4));
/** Where it looks out: from the middle of the hood. */
const EYES = [[-1.55, 0.7, 4.1], [1.55, 0.7, 4.1]];
const put = (o, i, v, size, spin = 0) => { _n.compose(v, _r.setFromEuler(_e.set(spin * 0.7, spin, 0)), _s.setScalar(max(1e-4, size))); for (const n of o) n.setMatrixAt(i, _n); };
const flush = (o) => { for (const n of o) n.instanceMatrix.needsUpdate = true; };
/** The sky goes round in so many seconds; and how it stands from inside its hood: it stays where it is, whichever way the hood is turned. */
const ROUND = 150;
function heaven(m, out) {
  placeOf(m.model.parts.head, m.model.root, _m);
  return out.setFromRotationMatrix(_n.extractRotation(_m)).invert().multiply(_r.setFromEuler(_e.set(0, -(m.vyaw ?? m.yaw ?? 0), 0))).multiply(_r.setFromEuler(_e.set(0.4, TAU * ((worldMs() / 1000 / ROUND) % 1), 0)));
}
function stars(m, dt, C, { s, wind, blow, own, u, coil }) {
  const { root, parts: p } = m.model;
  const B = skyOf(m);
  const t = clock(m);
  const O = m.model.motes;
  const sees = max(B.up, own[2] * tells(u), 0.9 * own[3] * peeks(u), 0.8 * own[0] * reads(u));
  B.eyes += (sees - B.eyes) * soon(dt, 5);
  heaven(m, _q);
  p.globe.quaternion.copy(_q);
  placeOf(p.head, root, _m);
  const e = smooth(clamp(B.eyes, 0, 1));
  const blink = (t * 0.23 + 0.1) % 1 < 0.028 ? 0.15 : 1;
  for (let i = 0; i < GREAT.length; i++) {
    _a.copy(GREAT[i]).applyQuaternion(_q).multiplyScalar((GLOBE + 0.3) * U);
    let size = SIZE[i] * (1 + 0.16 * sin(t * (2 + 0.3 * i) + i * 2));
    if (i < 2) {
      _a.lerp(at(_b, ...EYES[i]), e);
      size = lerp(size, (1.3 + 0.4 * coil) * blink, e);
    }
    put(O, i, _a.add(at(_b, ...GLOBE_AT)).applyMatrix4(_m), size, i < 2 ? 0 : t * 0.4 + i);
  }
  slips(m, dt, own[3], u, O);
  // The one it is about to send: it comes to the middle of the astrolabe; or down out of the sky to the end of its staff.
  let size = 0;
  if (s != null && s < 0) {
    if (blow === 'reads') { size = 3.8 * ramp(-wind * 0.8, -0.14, s); _a.copy(B.astro); } else {
      const k = ramp(-wind * 0.85, -0.16, s);
      size = 3.4 * ramp(-wind * 0.85, -wind * 0.6, s);
      _a.copy(B.pole);
      _a.y += (1 - k) ** 1.6 * 46 * U;
      _a.x += sin(k * 5) * (1 - k) * 5 * U;
    }
  }
  put(O, THROWN, size ? _a : B.pole, size, t * 5);
  flush(O);
  // The one at the end of its staff: spent as it throws, and it is some time coming back.
  const away = m.thrown != null && (blow === 'reaches' || B.last === 'reaches') ? 1 - ramp(0.5, 1.6, m.thrown) : 0;
  if (s != null) B.last = blow;
  p.pole.scale.setScalar(max(0.12, (1 + 0.06 * sin(t * 2.6)) * (1 - 0.86 * away) + (blow === 'reaches' && s < 0 ? 0.5 * ramp(-0.2, -0.04, s) : 0) + 0.25 * own[1] * pokes(u)));
}
/** One of them goes over the edge, and down into its hand; and is put back. */
function slips(m, dt, w, u, O) {
  const { parts: p, root } = m.model;
  const B = skyOf(m);
  if (w < 0.5 || u < FALLS.out[0] || u > FALLS.in + 0.03) { put(O, LOOSE, B.palm, 0); return; }
  const hood = at(_a, -0.6, 2.6, 6.4).applyMatrix4(placeOf(p.head, root, _m));
  const [a, b] = FALLS.out;
  if (u < b) B.loose.copy(at(_b, -0.4, 4.6, 3.6).applyMatrix4(_m)).lerp(hood, smooth(ramp(a, b, u)));
  else if (u < FALLS.held) { const k = (u - b) / (FALLS.held - b); B.loose.copy(hood).lerp(_w.copy(B.palm).add(at(_v, 0, 1.4, 0)), k); B.loose.y += 2.4 * U * sin(PI * k); } else if (u < FALLS.in) { B.loose.lerp(_w.copy(B.palm).add(at(_v, 0, 1.5 + 0.2 * sin(clock(m) * 5), 0)), soon(dt, 40)); } else B.loose.lerp(at(_b, -0.4, 4.6, 3).applyMatrix4(_m), soon(dt, 16));
  put(O, LOOSE, B.loose, 1.1 * ramp(a, a + 0.03, u) * (1 - ramp(FALLS.in, FALLS.in + 0.03, u)), clock(m) * 2.4);
}

/* ------------------------------ the light ------------------------------ */

function lights(m, { s, blow, coil, own, u }) {
  const B = skyOf(m);
  const t = clock(m);
  glows(m.model.fire, 0.94 + 0.06 * sin(t * 1.9) + 0.3 * coil * (s < 0 ? 1 : 0.4) + 0.3 * own[3] * ramp(0.68, 0.7, u) * (1 - ramp(0.7, 0.82, u)));
  glows(m.model.moteFire, 1);
  m.model.parts.gun.position.copy(blow === 'reads' || (s == null && B.last === 'reads') ? B.astro : B.pole);
}
const LIGHT = [0xffffff, 0xd8e8ff, 0xa4c8ff, 0xffe2a8];
function sheds(m, C, { s, wind, blow, coil }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const B = skyOf(m);
  const p = m.model.parts;
  // It leaves some of them behind it, off the hem.
  for (const { R } of monsterEvents(m, 'leaves', 3 + 16 * C.pace)) { const a = R() * TAU; p.hip.localToWorld(at(_v, sin(a) * 8, -20 - R() * 4, cos(a) * 8 - 1)); g.fx.emit(_v.x, _v.y, _v.z, 0, 0.12 + 0.2 * R(), 0, LIGHT[(R() * 4) | 0], 0.03 + 0.03 * R(), 1.1 + R(), -0.05); }
  const hurt = clamp(C.hk || 0, 0, 1);
  for (const { R } of monsterEvents(m, 'spills', 60, hurt > 0.5)) { p.head.localToWorld(at(_v, 0, 5, 5)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 3, 1 + 2 * R(), (R() - 0.5) * 3, LIGHT[(R() * 4) | 0], 0.05 + 0.04 * R(), 0.6 + 0.4 * R(), 3); }
  if (s == null) return;
  if (s < 0) {
    m.model.root.localToWorld(_v.copy(blow === 'reads' ? B.astro : B.pole));
    g.vfx?.glowNow?.(_v.x, _v.y, _v.z, 0xa8ccff, 1.6 + 2 * coil, 0.3 * coil);
    for (const { R } of monsterEvents(m, 'gathers', 50, s > -wind * 0.8 && s < -0.06)) { const a = R() * TAU; const r = 0.9; g.fx.emit(_v.x + sin(a) * r, _v.y + (R() - 0.3) * r, _v.z + cos(a) * r, -sin(a) * r * 2.6, -(R() - 0.3) * r * 2.6, -cos(a) * r * 2.6, LIGHT[(R() * 3) | 0], 0.05, 0.36, 0); }
    return;
  }
  if (s > 0.3 || m.sent === m.stateN) return;
  m.sent = m.stateN;
  p.gun.getWorldPosition(_v);
  g.fx.burst?.(_v.x, _v.y, _v.z, LIGHT, 16, 3, 0.08, 0.45);
}

/* ------------------------------ the end of it ------------------------------ */

/**
 * By seconds since: the stars begin to go, and the last is gone; there is nobody in the robe; the chart comes off; the hood is down; the
 * figure is made, up there; and it goes out.
 */
export const END = { goes: [0.2, 1.1], long: 0.8, empty: [0.42, 1.06], chart: 0.6, rolls: 1.9, sleeves: [0.7, 1.2], shows: [1.6, 2], fades: [2.7, 3.6] };
/** What they make, up over where it stood: somebody looking up, with a staff. */
const FIGURE = [[0, 88], [-1, 81], [5, 76], [-6, 75], [10, 70], [-10, 68], [0.5, 67], [4.6, 57], [-4, 57], [6, 47], [-5, 47], [11, 80], [11.6, 92], [10.4, 52]];
const turned = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
/** Each joint of it as it lets go; and of the clothes, on the floor, on their back. (Its arms are laid out by where the floor is.) */
const ends = {
  body: [turned(-0.2), turned(-1.5, 0, 0.05)], head: [turned(-0.9), turned(0.02, 0.1, 0.34)],
  armL: [turned(-2.7, 0, -0.2)], armR: [turned(-0.5, 0, 0.7)], elbowL: [turned(-0.2)], elbowR: [turned(-0.9)], handL: [turned(0)], handR: [turned(0)],
};
/** How high the waist of an empty robe is. */
const HEAP = 3;
const down3 = new Vector3();
/** Turns `o` so that its length goes along `dir`, in the model, and its front along `front`; `k` of the way. */
function lay(m, o, dir, front, k) {
  _q.setFromRotationMatrix(_m.extractRotation(placeOf(o.parent, m.model.root, _m))).invert();
  _v.copy(dir).normalize().negate();
  _w.copy(front).addScaledVector(_v, -front.dot(_v)).normalize();
  _r.setFromRotationMatrix(_n.makeBasis(_a.copy(_v).cross(_w), _v, _w));
  o.quaternion.slerp(_q.multiply(_r), k);
}
/** What hangs from it `long` down goes out along the floor, toward (`x`, `z`), as soon as there is not so much under it. */
function pools(m, o, long, x, z, k = 1) {
  const y = _b.setFromMatrixPosition(placeOf(o, m.model.root, _m)).y / U;
  const s = clamp((y - 0.9) / long, 0.02, 1);
  if (s < 1) lay(m, o, down3.set(x, 0, z).normalize().multiplyScalar(Math.sqrt(1 - s * s)).setY(-s), UPWARD, k);
}
/** Which way each sleeve lies on the floor: from the shoulder, and from the elbow. */
const LIES = { L: [[-0.9, 0, -0.44], [-0.5, 0, -0.86]], R: [[0.98, 0, 0.1], [0.8, 0, 0.6]] };
const UPWARD = new Vector3(0, 1, 0);
function goHome(m, dt, u) {
  const { root, parts: p, walk: W, fighter: F } = m.model;
  const { base } = F;
  const g = m.game;
  const B = skyOf(m);
  const T = clock(m);
  const side = m.deadSide || 1;
  const joints = Object.fromEntries(Object.keys(ends).map((k) => [k, p[k]]));
  const D = (m.wentHome ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), base: base.quaternion.clone(), at: base.position.clone(), hip: p.hip.quaternion.clone(),
    feet: null, from2: [], chart: null, spin: p.chart.rotation.z, rolls: p.scrolls.position.clone(),
  });
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);

  /* It looks up, with a hand after them; and then there is only what it had on. */
  const feels = smooth(ramp(0, 0.26, u));
  const down = clamp((u - END.empty[0]) / (END.empty[1] - END.empty[0]), 0, 1) ** 1.7;
  const back = smooth(ramp(END.empty[0] + 0.12, END.empty[1] + 0.1, u)) ** 1.4;
  const limp = smooth(ramp(...END.sleeves, u));
  for (const [k, j] of Object.entries(joints)) {
    j.quaternion.copy(D.from[k]).slerp(ends[k][0], feels);
    if (ends[k][1]) j.quaternion.slerp(ends[k][1], back);
  }
  base.quaternion.copy(D.base).slerp(_r.identity(), feels);
  p.hip.quaternion.copy(D.hip).slerp(_r.identity(), feels);
  const high = lerp(READER_BONES.hip, HEAP, down);
  base.position.set(lerp(D.at.x, F.at.x, feels), lerp(D.at.y, F.at.y, feels) - (READER_BONES.hip - high) * U, lerp(D.at.z, F.at.z - 3 * U * down, feels));
  const flat = smooth(down);
  for (const o of p.body.children) if (o.isMesh) o.scale.set(lerp(1, 1.1, back), 1, lerp(1, 0.62, back));
  /* Its slippers stay where it stood. */
  if (!D.feet) D.feet = W.legs.map((L) => { const f = L.foot; root.updateMatrixWorld(true); root.attach(f); return { f, at: f.position.clone(), q: f.quaternion.clone() }; });
  for (const [i, { f, at: from, q }] of D.feet.entries()) {
    const s = i ? 1 : -1;
    f.position.copy(from).lerp(at(_v, s * 2.7, READER_BONES.sole, 6 + s * 0.8), feels);
    f.quaternion.copy(q).slerp(_r.setFromEuler(_e.set(0, s * 0.22, 0)), feels);
  }
  for (const L of W.legs) L.hip.scale.setScalar(max(1e-3, 1 - ramp(END.empty[0], END.empty[0] + 0.3, u)));
  for (const d of F.drapes) {
    stirDrape(d, dt, { open: 0.34 * flat + 0.2 * sin(PI * down) });
    d.mesh.scale.set(lerp(1, 1.06, flat), min(1, ((high - 0.35) * U) / -d.low), lerp(1, 1.06, flat));
  }
  root.updateMatrixWorld(true);
  for (const [k] of SIDES) {
    plumb(m, `sleeve${k}`, p[`sleeve${k}`], dt, { x: 0.05, stiff: 44, damp: 4.4 });
    p[`hand${k}`].scale.setScalar(max(1e-3, 1 - ramp(END.goes[1] - 0.5, END.goes[1] - 0.1, u)));
    // They come down on the floor, however high the shoulder is yet.
    for (const [o, long, dir, thick] of [[p[`arm${k}`], READER_BONES.arm, LIES[k][0], 2], [p[`elbow${k}`], READER_BONES.grip, LIES[k][1], 1.5]]) {
      const y = _b.setFromMatrixPosition(placeOf(o, root, _m)).y / U;
      const s = clamp((y - thick) / long, -0.4, 0.95);
      if (limp > 0) lay(m, o, down3.set(dir[0], 0, dir[2]).normalize().multiplyScalar(Math.sqrt(1 - s * s)).setY(-s), UPWARD, limp);
    }
    // And lie along its arms, spread.
    const o = p[`sleeve${k}`];
    pools(m, o, 15.4, LIES[k][1][0], LIES[k][1][2]);
    o.scale.set(lerp(1, 1.2, limp), 1, lerp(1, 0.4, limp));
  }
  plumb(m, 'astro', p.astro, dt, { low: -2.6, high: 2.6, stiff: 60, damp: 5 });
  pools(m, p.astro, 12.4, -0.96, 0.2);
  // What it had rolled up rolls away behind it, and the one that is loose lies down after that.
  const off = smooth(ramp(END.empty[0] + 0.1, END.empty[1] + 0.3, u));
  p.scrolls.position.copy(D.rolls).lerp(at(_b, 9.5, 2.9 - high, -8), off);
  p.scrolls.position.y = max(p.scrolls.position.y, (2.9 - high) * U);
  p.scrolls.rotation.set(-3 * off, -0.9 * off, 0);
  plumb(m, 'ribbon', p.ribbon, dt, { x: 0.36, high: 1.5, stiff: 60, damp: 6 });
  pools(m, p.ribbon, 18.4, 0.5, -0.8);
  p.globe.scale.setScalar(max(1e-3, 1 - ramp(END.goes[0] + 0.3, END.goes[1], u)));
  p.rete.rotation.z += dt * 3 * (1 - ramp(0.6, 1.8, u));

  /* Its staff goes over, and its chart rolls off on its rim. */
  dropHeld(m, p.hand, dt, u, { from: 0.5, to: [1.1, 0.2], turn: 0.5, long: 0.7 });
  p.pole.scale.setScalar(max(0.12, 1 - ramp(0.5, 1.4, u)));
  if (u < END.chart) { p.chart.rotation.z = D.spin - 5 * ramp(0, END.chart, u) ** 2; } else {
    if (!D.chart) { root.updateMatrixWorld(true); root.attach(p.chart); D.chart = { at: p.chart.position.clone(), q: p.chart.quaternion.clone() }; }
    rolls(p.chart, D.chart, u - END.chart, side);
  }

  /* The stars. */
  const O = m.model.motes;
  heaven(m, _q);
  p.globe.quaternion.copy(_q);
  placeOf(p.head, root, _m);
  const fades = (i) => 1 - ramp(END.fades[0] + 0.05 * i, END.fades[0] + 0.05 * i + 0.3, u);
  for (let i = 0; i < GREAT.length; i++) {
    const go = lerp(END.goes[0], END.goes[1], ((i * 5) % GREAT.length) / GREAT.length);
    const k = clamp((u - go) / END.long, 0, 1);
    const from = (D.from2[i] ||= new Vector3());
    if (k <= 0) from.copy(GREAT[i]).applyQuaternion(_q).multiplyScalar((GLOBE + 0.3) * U).add(at(_b, ...GLOBE_AT)).applyMatrix4(_m);
    const [x, y] = FIGURE[i];
    // Out of the hood, and round, and up to its place.
    const e = smooth(k);
    _a.copy(from).lerp(at(_b, x, y, -4), e);
    _a.x += sin(PI * k) * sin(i * 2.4) * 7 * U;
    _a.z += sin(PI * k) * cos(i * 2.4) * 7 * U;
    put(O, i, _a, lerp(SIZE[i], 1.05 + 0.4 * SIZE[i], e) * (1 + 0.2 * sin(T * 3 + i)) * fades(i), T * 0.6 + i);
  }
  put(O, LOOSE, _a, 0);
  put(O, THROWN, _a, 0);
  flush(O);
  joined(m, ramp(...END.shows, u) * (1 - ramp(END.fades[0], END.fades[0] + 0.5, u)), u);
  glows(m.model.moteFire, 1);
  glows(m.model.fire, lerp(1, 0.1, ramp(END.goes[1] - 0.3, END.goes[1] + 0.6, u)));

  if (!g?.fx?.emit) return;
  if (once('fell', END.empty[1])) { p.body.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 12, 2, 0x8a94b8); }
  for (const { R } of monsterEvents(m, 'homeward', 46, u > END.goes[0] && u < END.goes[1] + 0.3)) { p.head.getWorldPosition(_v); const a = R() * TAU; g.fx.emit(_v.x + sin(a) * 0.3, _v.y + R() * 0.3, _v.z + cos(a) * 0.3, sin(a) * 0.4, 1.8 + R() * 2, cos(a) * 0.4, LIGHT[(R() * 4) | 0], 0.04 + 0.04 * R(), 1 + R() * 0.5, -0.6); }
}
/** The lines between them, `k` drawn. */
const LINES = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [1, 6], [6, 7], [6, 8], [7, 9], [8, 10], [12, 11], [11, 4], [4, 13]];
function joined(m, k) {
  const O = m.model.threads;
  LINES.forEach(([i, j], n) => {
    const w = clamp(k * 1.6 - (n / LINES.length) * 0.6, 0, 1);
    if (w <= 0) _n.copy(nothing); else {
      at(_a, ...FIGURE[i], -4);
      at(_b, ...FIGURE[j], -4);
      _v.copy(_b).sub(_a);
      const long = _v.length();
      _n.compose(_a, _r.setFromUnitVectors(_w.set(0, 1, 0), _v.divideScalar(long)), _s.set(1, (long / U) * w, 1));
    }
    for (const o of O) o.setMatrixAt(n, _n);
  });
  for (const o of O) o.visible = k > 0;
  flush(O);
}
/** The chart: down on its edge, off to the side in a bend, and round and round on that until it is flat, with its writing up. */
function rolls(o, { at: from, q }, T, side) {
  const r = (CHART.r + 1.2) * U;
  const drop = clamp(T / 0.4, 0, 1);
  const go = 1 - (1 - clamp((T - 0.24) / (END.rolls - 0.24), 0, 1)) ** 2;
  const lies = clamp((T - 0.9) / (END.rolls - 0.9), 0, 1) ** 1.6;
  const bend = side * (0.5 + 2.6 * go);
  const lean = lerp(0.12, PI / 2, lies);
  _a.set(lerp(from.x, side * (4 + 20 * sin(go * 1.3)) * U, drop), 0, lerp(from.z, (2 + 14 * (1 - cos(go * 1.5))) * U, drop));
  _a.y = lerp(from.y, r * cos(lean) + 0.03, drop * drop);
  // Which way it rolls, how far it has gone over, and how far round it is.
  _q.setFromEuler(_e.set(-lean * 1, bend, 0, 'YXZ')).multiply(_r.setFromEuler(_e.set(0, 0, -side * go * 3.2)));
  o.quaternion.copy(q).slerp(_q, smooth(drop));
  o.position.copy(_a);
}

/* ------------------------------ all of it ------------------------------ */

const LOOK_OF = {
  unit: U, bones: READER_BONES, burns: true, fists: false, kind: READER_KIND, held: 'staff', skirts: 'skirts', skirtTop: -1,
  weapon: { grip: 0.42 }, hem: { stiff: 40, damp: 5.5, wide: 0.24, long: true }, gait: { stride: 0.74, lift: 0.05, swing: 0.4 },
  extra(p, hang) {
    for (const [k] of SIDES) p[`sleeve${k}`] = hang(p[`elbow${k}`], [0, -1.6, 0], 'sleeve');
    p.globe = hang(p.head, GLOBE_AT, 'globe');
    p.chartHung = hang(p.head, CHART.at, null);
    p.chart = hang(p.chartHung, [0, 0, 0], 'chart');
    p.astro = hang(p.elbowL, [0, -9.2, 0], 'astro');
    p.rete = hang(p.astro, [0, ASTRO.mid, 0], 'rete');
    p.rule = hang(p.hand, [0, STAFF.star, 0], 'rule');
    p.pole = hang(p.hand, [0, STAFF.star, 0], 'pole');
    p.scrolls = hang(p.hip, [0, 3, -4.8], 'scrolls');
    p.ribbon = hang(p.scrolls, [-3.4, -0.6, -1.6], 'ribbon');
    p.gun = hang(p.hip.parent, [0, 0, 0], null);
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildStarReader() {
  const form = starReaderForm();
  const model = buildMan(form, LOOK_OF);
  const { root, fire, mat } = model;
  fire.toneMapped = false;
  model.moteFire = fire.clone();
  model.motes = many(root, form, 'mote', mat, model.moteFire, MOTES);
  model.threads = many(root, form, 'thread', mat, model.moteFire, LINES.length);
  for (const o of model.threads) o.visible = false;
  model.fighter.offers = 0.3;
  const still = { model, obj: root, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0, fighting: { sp: { ...CALM }, sag: { x: 0, v: 0 } } };
  const does = { s: null, wind: 1, blow: null, own: [0, 0, 0, 0], u: 0, coil: 0 };
  grounded(still, 1, 0, 0);
  for (let i = 0; i < 60; i++) { const C = { a: 0, pace: 0, run: 0, into: 0 }; hangs(still, 1 / 30, C, does); turns(still, 1 / 30, C, does); stars(still, 1 / 30, C, does); }
  lights(still, does);
  return model;
}
