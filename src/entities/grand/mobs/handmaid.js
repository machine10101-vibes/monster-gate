import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, spring } from '../../beastMoves.js';
import { fallApart } from '../../boneFall.js';
import { gatherRobe, stirDrape } from '../../drape.js';
import { clock } from '../../elfRig.js';
import { keyedPose, placeOf, poseFighter } from '../../fighterMoves.js';
import { layHand } from '../../handTo.js';
import { buildMan, drift, stance } from '../../man.js';
import { groundAt, many } from '../../manyLegs.js';
import { monsterEvents } from '../../monsterDice.js';
import { plumb } from '../../plumb.js';
import { BASIN, CAP_AT, EWER, MAID_BONES, MAID_U, TIPS, handmaidForm } from '../handmaidForm.js';

/**
 * How a Crimson Handmaid goes about it (her body is src/entities/grand/handmaidForm.js). She draws his lordship's bath, and has not been told to
 * stop. She sees nothing, and turns her ear to you instead of her face; the basin is always level and she never puts a foot wrong.
 *
 * You have the whole basin of it at once, and she fills it again from as high as she can reach; or she slings the ewer out at you by the handle. When there is
 * nobody she draws it, and tries it with her elbow as one does for a child; she curtsies; she stands the ewer in the basin, wipes her hand on her apron, and it is
 * no better for that; and a drop falls, and she has the basin under it without turning her head. Struck down she drops the lot. Then she is on her knees
 * with the towel, for somebody will have to; and she is at it still when she stops.
 *
 * (Where the things in her hands are stands in what are her arms' channels: the basin in lx, ly and lz, tens of units from between her feet, and le how far it is tipped
 * out before her; the ewer's handle in rx, ry and rz, re how far that is tipped, and rb how far round its beak is, toward the basin. Her arms go to them.)
 */
const { abs, cos, exp, max, min, PI, sin, sqrt } = Math;
const U = MAID_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };
/** By seconds since she flung it: she has the ewer up; it runs; and that is enough. */
export const FILLS = { up: [0.56, 0.82], runs: [0.84, 1.56], down: [1.56, 1.86] };
const fills = within(...FILLS.up, ...FILLS.down);
const THROW = { swing: 0.19, late: 0.02, past: 0.12, hold: 0.26, back: 0.5 };

const CALM = stance({ lean: 0.03, twist: 0, crouch: 0.004, rx: 1.12, ry: 3.02, rz: 0.28, re: 0, rb: -0.12, lx: -0.62, ly: 3.02, lz: 1.16, le: 0, hx: 0.08, hy: 0.12, hz: 0.1 });
const UP = stance({ lean: 0.08, twist: 0.08, turn: 0.04, crouch: 0.03, rx: 1.34, ry: 3.02, rz: 0.42, re: 0.08, rb: 0.1, lx: -0.6, ly: 3.2, lz: 1.3, hx: 0.04, hy: 0.36, hz: 0.18, z0: 0.1, z1: -0.1 }, CALM);
/** Ewer up as high as it goes, and the basin under it. */
const POUR = { lean: -0.06, twist: 0.1, rx: 0.42, ry: 5.2, rz: 0.96, re: 1.22, rb: 1.2, lx: -0.42, ly: 2.7, lz: 1.3, le: 0, hx: -0.12, hy: -0.2, hz: -0.16 };

/* ------------------------------ what she gets up to, by how far into it she is, 0 to 1 ------------------------------ */

const EVERY = 7.4;
/** She draws it; and tries it with her elbow. */
export const DRAWN = { pours: [0.2, 0.46], dips: [0.64, 0.76] };
const draws = within(0.1, 0.2, 0.48, 0.58);
const tries = within(0.54, 0.63, 0.78, 0.88);
/** Her elbow is before her, and points down. */
const TRY = { lean: 0.2, twist: -0.3, rx: 0.86, ry: 4.7, rz: 0.96, re: 0.1, rb: -0.3, lx: 0.3, ly: 2.9, lz: 1.5, hx: 0.34, hy: 0.3, hz: 0.2 };
const sinks = within(0.2, 0.42, 0.58, 0.8);
/** The ewer stands in the basin; her hand is out of the handle, at her apron, before her face, and back. */
export const WIPED = { stands: [0.1, 0.18], frees: [0.19, 0.25], wipes: [0.26, 0.5], shows: [0.54, 0.6], done: [0.74, 0.82], takes: [0.84, 0.9] };
const stood = within(...WIPED.stands, ...WIPED.takes);
const freed = within(...WIPED.frees, WIPED.done[1] - 0.02, WIPED.done[1] + 0.03);
const shows = within(...WIPED.shows, ...WIPED.done);
/** One falls from the lip of it; and where it falls there is the basin. */
export const FALLS = { hangs: 0.26, goes: 0.4, far: 0.062 };
const reaches = within(0.33, 0.4, 0.56, 0.74);

export const MAID_KIND = {
  calm: CALM, up: UP, shots: ['flings', 'slings'],
  run: { lean: 0.15, crouch: 0.035, lx: -0.74, ly: 3.2, lz: 1.12, rx: 1.34, ry: 3, rz: 0.12, rb: 0, re: 0, hx: 0.02 },
  habits: [
    ({ into: u }) => { const [k, e] = [draws(u), tries(u)]; const nod = 0.14 * sin(PI * clamp((u - 0.7) / 0.05, 0, 1)); return { ...blend(e, { ...CALM, ...blend(k, CALM, POUR) }, TRY), hx: lerp(lerp(CALM.hx, POUR.hx, k), TRY.hx, e) + nod }; },
    ({ into: u }) => { const k = sinks(u); return { crouch: 0.17 * k, fwd: -0.05 * k, z0: 0.02 * k, z1: -0.32 * k, lean: lerp(CALM.lean, 0.36, k), tip: 0.1 * k, hx: lerp(CALM.hx, 0.5, k), hy: 0.12 * (1 - k), hz: 0.1 * (1 - k), rx: lerp(CALM.rx, 1.5, k), ry: lerp(CALM.ry, 2.9, k), rz: lerp(CALM.rz, 0.42, k), rb: lerp(CALM.rb, -0.5, k), lx: lerp(CALM.lx, -1.42, k), ly: lerp(CALM.ly, 2.72, k), lz: lerp(CALM.lz, 0.78, k) }; },
    ({ into: u }) => { const [s, f, h] = [stood(u), freed(u), shows(u)]; return { lx: lerp(CALM.lx, -0.78, s), ly: lerp(CALM.ly, 2.86, s), lz: lerp(CALM.lz, 1.14, s), lean: CALM.lean + 0.1 * f * (1 - h), hx: lerp(CALM.hx, 0.3, f) - 0.12 * h, hy: lerp(CALM.hy, 0.24, f), hz: lerp(CALM.hz, -0.12, h) + 0.1 * h * sin(u * 80) * (u > 0.66 ? 1 : 0) }; },
    ({ into: u }) => { const k = reaches(u); const hangs = within(FALLS.hangs - 0.06, FALLS.hangs, FALLS.goes, FALLS.goes + 0.03)(u); return { re: 0.4 * hangs, twist: 0.26 * k, lean: CALM.lean + 0.05 * k, ...blend(k, CALM, { lx: 0.42, ly: 2.12, lz: 1.42, rx: 0.8, ry: 3.62, rz: 0.36, rb: 0.36 }), hy: lerp(CALM.hy, -0.5, max(k, hangs)), hx: CALM.hx - 0.1 * max(k, hangs) }; },
  ],
  blows: {
    // What she has just drawn; from behind her left hip, and round.
    flings: [
      stance({ lean: 0.04, twist: -0.62, turn: -0.34, crouch: 0.1, fwd: -0.08, z0: -0.24, z1: 0.24, lx: -1.34, ly: 2.72, lz: -0.02, le: -0.12, rx: 1.42, ry: 3.5, rz: 0.96, re: 0.1, rb: 0.1, hx: 0.02, hy: 0.5, hz: 0.1 }, UP),
      stance({ lean: 0.3, tip: 0.1, twist: 0.5, turn: 0.26, crouch: 0.12, fwd: 0.12, z0: 0.3, z1: -0.2, lx: 0.12, ly: 3.86, lz: 1.86, le: 1.2, rx: 1.46, ry: 3.3, rz: -0.6, re: -0.2, rb: -0.5, hx: -0.04, hy: -0.3, hz: 0 }, UP), THROW,
    ],
    // By the handle, over her shoulder, and out to the end of her arm.
    slings: [
      stance({ lean: -0.1, twist: 0.66, turn: 0.32, crouch: 0.08, fwd: -0.1, z0: 0.28, z1: -0.26, rx: 1.3, ry: 5.0, rz: -0.72, re: -0.62, rb: -0.5, lx: -0.86, ly: 3.3, lz: 1.36, hx: 0.06, hy: -0.3, hz: 0.2 }, UP),
      stance({ lean: 0.32, tip: 0.1, twist: -0.6, turn: -0.3, crouch: 0.14, fwd: 0.13, z0: -0.2, z1: 0.3, rx: 0.16, ry: 3.8, rz: 1.76, re: 1.3, rb: 0.2, lx: -1.5, ly: 3.3, lz: -0.1, hx: -0.04, hy: 0.4, hz: 0.06 }, UP), THROW,
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.3, turn: 0.1, crouch: 0.1, rx: 1.4, ry: 3.6, rz: 0.2, re: 0.3, rb: -0.4, lx: -0.9, ly: 3.3, lz: 1, hx: -0.2, hy: 0.4, hz: 0.3, z0: 0.14, z1: -0.3 }, CALM),
  beat: { breaths: 0.55, every: EVERY, slouch: 0 },
  after(stand, m, dt, s) {
    // Everyone counts from the same throw, whatever World 1 has her do next.
    m.thrown = s != null ? (s < 0 ? null : s) : m.thrown == null || m.thrown > 4 ? null : m.thrown + dt;
    // The basin is empty; and it is not to be empty.
    const k = tubOf(m).last === 'flings' && m.thrown != null ? fills(m.thrown) : 0;
    if (k > 0) for (const c in POUR) stand[c] = lerp(stand[c], POUR[c], k);
  },
  each(m, dt, C, s, wind, blow) {
    const B = tubOf(m);
    const sp = m.fighting.sp;
    B.up = m.man?.up || 0;
    B.blow = s == null ? null : blow;
    if (s != null) B.last = blow;
    const does = { s, wind, blow, u: C.into ?? 0, own: habitsOf(m) };
    pours(m, dt, C, sp, does);
    carries(m, dt, C, sp, does);
    hangs(m, dt, C);
    runs(m, dt, C, does);
    lights(m, does);
    sheds(m, C, does);
  },
  fall: { way: 1, first: Infinity, down: 0.95, gone: 5, drop: null },
  sees: (m, dt, u) => mops(m, dt, u),
};
const habitsOf = (m) => MAID_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const loose = () => ({ x: { x: 0, v: 0 }, z: { x: 0, v: 0 } });
/** What she keeps from one frame to the next. */
const tubOf = (m) => (m.tub ||= { up: 0, blow: null, last: null, basin: new Vector3(), ewer: new Vector3(), lip: new Vector3(), tilt: 0, way: 0, wob: loose(), sway: loose(), wet: loose(), was: 0, free: 0, spilt: null });

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _s = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const UPWARD = new Vector3(0, 1, 0);
const X = new Vector3(1, 0, 0);
const Z = new Vector3(0, 0, 1);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const REACH = (MAID_BONES.arm + MAID_BONES.wrist) * 0.98 * U;
const shoulder = (m, k, out) => out.setFromMatrixPosition(placeOf(m.model.parts[`arm${k}`], m.model.root, _m));

/* ------------------------------ what is in her hands ------------------------------ */

/** Nothing is further off than she can reach. */
function near(m, k, place, from) {
  const over = _w.copy(place).sub(shoulder(m, k, from)).length() - REACH;
  if (over > 0) place.addScaledVector(_w.normalize(), -over);
}
/** The ewer first, for the basin goes by that: where its handle is, how it is tipped, and which way. */
function pours(m, dt, C, sp, { u, own }) {
  const B = tubOf(m);
  const { ewer } = m.model.parts;
  const hurt = clamp(C.hk || 0, 0, 1);
  at(B.ewer, sp.rx * 10, sp.ry * 10 + 0.12 * C.pace * cos(2 * C.a), sp.rz * 10);
  near(m, 'R', B.ewer, _b);
  if (hurt > B.was + 0.2) { B.sway.x.v += 5; B.sway.z.v += 3; B.wob.x.v += 4.4; B.wob.z.v -= 3.4; spill(m, 'slops', B.basin); }
  B.was = hurt;
  [B.tilt, B.way] = [sp.re, sp.rb];
  // Stood in the basin, it goes where that does.
  B.stands = own[2] * stood(u);
  B.free = own[2] > 0.6 ? freed(u) : 0;
}
/** The way the ewer is turned: its beak round toward the basin, and then down. */
const turned = (out, way, tilt) => out.setFromAxisAngle(UPWARD, -way).multiply(_r.setFromAxisAngle(X, tilt));
function carries(m, dt, C, sp, { u, own }) {
  const B = tubOf(m);
  const { basin, ewer } = m.model.parts;
  /* The basin: level, but for what she means by it. */
  at(B.basin, sp.lx * 10, sp.ly * 10 + 0.12 * C.pace * cos(2 * C.a), sp.lz * 10);
  const dip = own[0] > 0.4 ? within(...[DRAWN.dips[0] - 0.05, DRAWN.dips[0]], ...[DRAWN.dips[1], DRAWN.dips[1] + 0.05])(u) * own[0] : 0;
  basin.quaternion.setFromAxisAngle(X, sp.le + clamp(spring(B.wob.x, 0, 150, 11, dt), -0.4, 0.4)).multiply(_r.setFromAxisAngle(Z, clamp(spring(B.wob.z, 0, 150, 11, dt), -0.4, 0.4)));
  /* The ewer. */
  turned(ewer.quaternion, B.way, B.tilt + clamp(spring(B.sway.x, 0, 90, 8, dt), -0.5, 0.5)).premultiply(_r.setFromAxisAngle(Z, clamp(spring(B.sway.z, 0, 90, 8, dt), -0.4, 0.4)));
  if (B.stands > 0.001) {
    const k = smooth(clamp(B.stands, 0, 1));
    turned(_q, 1.1, 0);
    ewer.quaternion.slerp(_q, k);
    _a.copy(B.basin).add(at(_v, 0, BASIN.floor - EWER.foot, 0)).add(at(_v, 0, 0, -EWER.mid).applyQuaternion(_q));
    // Over the rim of it, and down.
    B.ewer.lerp(_a, k).y += 5 * U * sin(PI * k);
  }
  ewer.position.copy(B.ewer);
  holdsEwer(m, 1 - B.free);
  if (B.free > 0.002) wipes(m, B.free, u);
  if (dip > 0.002) {
    // Up to her elbow with it.
    _a.setFromMatrixPosition(placeOf(m.model.parts.elbowR, m.model.root, _m)).add(at(_v, 0, -BASIN.full - 0.6, 0));
    B.basin.lerp(_a, smooth(dip));
  }
  near(m, 'L', B.basin, _b);
  basin.position.copy(B.basin);
  holdsBasin(m, 1);
  at(B.lip, ...EWER.lip).applyQuaternion(ewer.quaternion).add(ewer.position);
}
/** Her fist round the handle, `k` of the way. */
function holdsEwer(m, k) {
  if (k < 0.002) return;
  const { parts: { ewer } } = m.model;
  _p.set(0, 1, 0).applyQuaternion(ewer.quaternion);
  _d.set(0, 0, 1).applyQuaternion(ewer.quaternion).setY(0).normalize();
  shoulder(m, 'R', _b);
  _a.copy(ewer.position).sub(_b).setY(0);
  _d.addScaledVector(_a, 0.7 / max(0.05, _a.length()));
  _d.addScaledVector(_p, -_d.dot(_p)).normalize();
  layHand(m, 'R', _a.copy(ewer.position), _d, _w.copy(_d).cross(_p), k, 0, 0.35);
}
/** The ends of her fingers under the middle of the basin. */
function holdsBasin(m, k, low = 0) {
  const { parts: { basin } } = m.model;
  _p.set(0, 1, 0).applyQuaternion(basin.quaternion);
  shoulder(m, 'L', _b);
  _d.copy(basin.position).sub(_b).setY(0).normalize();
  _d.x += 0.25;
  _d.addScaledVector(_p, -_d.dot(_p)).normalize();
  _w.copy(basin.position).addScaledVector(_p, (-TIPS.up + low) * U);
  layHand(m, 'L', _w, _d, _p, k, TIPS.along * U, 0.45);
}
/** Her right hand by itself: down her apron, and down it again; and up, to be looked at. */
const DOWN = [3.4, 27.5, 7.6];
function wipes(m, k, u) {
  const [a, b] = WIPED.wipes;
  const v = clamp((u - a) / (b - a), 0, 1);
  const go = (v * 2) % 1;
  // Down, against it; and up again, clear of it.
  const y = go < 0.62 ? smooth(go / 0.62) : 1 - smooth((go - 0.62) / 0.38);
  const off = go < 0.62 || v >= 1 ? 0 : sin(((go - 0.62) / 0.38) * PI);
  const h = shows(u);
  at(_a, DOWN[0] + 1.2 * y, DOWN[1] - 6.5 * y, DOWN[2] + 1.1 * y + 2.4 * off).lerp(at(_v, 3.6, 43, 11.5), h);
  _d.set(-0.25, -1, 0.25).lerp(_v.set(-0.3, 1, 0.1), h).normalize();
  // Flat against it; and then toward her, and the back of it, and toward her.
  const turn = h * (u > 0.62 && u < 0.69 ? sin(((u - 0.62) / 0.07) * PI) : 0);
  _p.set(0, -0.2, -1).lerp(_v.set(-0.4, 0, turn > 0.5 ? 1 : -1), turn);
  layHand(m, 'R', _a, _d, _p, k, 1.6 * U, 0.5);
}
/** However she leans as she goes: this is done once she is where she is to be. */
function levels(m) {
  const { parts: { basin, ewer }, root } = m.model;
  _v.set(0, 1, 0).applyQuaternion(_q.copy(root.quaternion).invert());
  _q.setFromUnitVectors(UPWARD, _v);
  for (const o of [basin, ewer]) if (o.parent === root) o.quaternion.premultiply(_q);
}

/* ------------------------------ what hangs on her ------------------------------ */

function hangs(m, dt, C) {
  const p = m.model.parts;
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  for (const [k, s] of [['L', -1], ['R', 1]]) plumb(m, `lappet${k}`, p[`lappet${k}`], dt, { x: 0.12 + fb * 1.3 + 0.03 * sin(t * 1.4 + s), z: lr * 0.8 + 0.05 * s, low: -0.2, high: 1.5, stiff: 40, damp: 4 });
  plumb(m, 'towel', p.towel, dt, { x: fb * 0.3, z: lr * 0.7 + 0.03 * sin(t * 1.1), low: -2.6, high: 2.6, stiff: 60, damp: 5 });
}

/* ------------------------------ what is in the basin, and comes out of it ------------------------------ */

const STREAM = 14;
const SPRAY = 14;
const G = 7;
/** (The stream of it, poured and not dropped.) */
const POURED = 15;
const put = (o, i, v, wide, long = wide, along = null) => { if (along) _r.setFromUnitVectors(UPWARD, along); else _r.identity(); _n.compose(v, _r, _s.set(max(1e-4, wide), max(1e-4, long), max(1e-4, wide))); for (const n of o) n.setMatrixAt(i, _n); };
const hide = (o, from, to) => { for (let i = from; i < to; i++) put(o, i, _a.set(0, 0.5, 0), 0); };
const flush = (o) => { for (const n of o) n.instanceMatrix.needsUpdate = true; };
const DROP = 0.62 * U;
/** A stream of it from `from` to `to`, that began `since` seconds ago and stopped `ended` seconds ago (below zero: it runs yet). */
function streams(m, from, to, since, ended) {
  const O = m.model.beads;
  const high = from.y - to.y;
  const T = high > 0.02 ? sqrt((2 * high) / POURED) : 0;
  const [a, b] = [clamp(ended, 0, T), clamp(since, 0, T)];
  if (!(b > a)) { hide(O, 0, STREAM); return false; }
  const place = (o, t) => o.set(lerp(from.x, to.x, t / T), from.y - 0.5 * POURED * t * t, lerp(from.z, to.z, t / T));
  const now = clock(m);
  for (let i = 0; i < STREAM; i++) {
    const [t0, t1] = [lerp(a, b, i / STREAM), lerp(a, b, (i + 1) / STREAM)];
    place(_a, t0);
    place(_b, t1).sub(_a);
    const long = max(1e-4, _b.length());
    const fat = lerp(1.15, 0.7, t1 / T) * (1 + 0.24 * sin(now * 26 - (t0 / T) * 9));
    put(O, i, _a.addScaledVector(_b, 0.5), fat, (long / DROP) * 0.62, _b.divideScalar(long));
  }
  return b >= T - 1e-3;
}
/** How each of what is spilt flies off: aside, up, and out before her; how long after the first, and how big it is. */
const FLY = Array.from({ length: SPRAY }, (_, i) => { const f = (n) => ((i * n) % SPRAY) / (SPRAY - 1); return { x: f(5) - 0.5, y: f(3), z: f(9), late: f(11), big: 0.8 + f(13) * 0.9 }; });
const SPILLS = {
  flings: { x: 2.2, y: [0.3, 1.9], z: [2.6, 6], late: 0.07, wide: 4, life: 0.75, big: 1.5 },
  slings: { x: 1.1, y: [0.2, 1.5], z: [3, 6.6], late: 0.1, wide: 0.6, life: 0.7, big: 1.15 },
  slops: { x: 2, y: [0.9, 2], z: [-0.6, 1.4], late: 0.05, wide: 4.5, life: 0.7, big: 1 },
  lands: { x: 3.4, y: [0.7, 2.4], z: [-0.4, 2.6], late: 0.06, wide: 2, life: 0.7, big: 1.5 },
};
function spill(m, how, from) {
  const S = (tubOf(m).spilt ||= { from: new Vector3() });
  S.how = how;
  S.t = 0;
  S.from.copy(from);
}
/** What was spilt last, on its way down. */
function flies(m, dt) {
  const S = tubOf(m).spilt;
  const O = m.model.beads;
  if (!S || S.t > SPILLS[S.how].life) { hide(O, STREAM, STREAM + SPRAY); return; }
  S.t += dt;
  const H = SPILLS[S.how];
  FLY.forEach((f, i) => {
    const t = S.t - f.late * H.late;
    _a.set(S.from.x + (f.x * H.wide * U) + f.x * H.x * t, S.from.y + lerp(...H.y, f.y) * t - 0.5 * G * t * t, S.from.z + lerp(...H.z, f.z) * t);
    _b.set(f.x * H.x, lerp(...H.y, f.y) - G * t, lerp(...H.z, f.z));
    const v = _b.length();
    const big = t < 0 || _a.y < 0.03 ? 0 : f.big * H.big;
    _a.y = max(0.03, _a.y);
    put(O, STREAM + i, _a, big * (1 - 0.5 * ramp(0.4, H.life, t)), big * (1 + 0.16 * v), _b.divideScalar(max(1e-4, v)));
  });
}
/** How full it is: she has flung it, and it is no time until it is full again. */
const fullOf = (m) => (m.thrown == null || tubOf(m).last !== 'flings' ? 1 : lerp(0.1, 1, ramp(FILLS.runs[0] + 0.3, FILLS.runs[1] + 0.3, m.thrown)) + 0.9 * (1 - ramp(0, 0.1, m.thrown)));
function runs(m, dt, C, does) {
  const { s, blow, own, u } = does;
  const B = tubOf(m);
  const { parts: { bath, basin }, beads: O } = m.model;
  /* It goes from side to side as she starts and stops. */
  const [c, n] = [cos(m.yaw || 0), sin(m.yaw || 0)];
  const [vx, vz] = [(m.avx || 0) * c - (m.avz || 0) * n, (m.avx || 0) * n + (m.avz || 0) * c];
  const [ax, az] = [vx - (B.vx ?? vx), vz - (B.vz ?? vz)];
  [B.vx, B.vz] = [vx, vz];
  if (dt > 0) { B.wet.x.v -= clamp(az * 2, -1.4, 1.4); B.wet.z.v += clamp(ax * 2, -1.4, 1.4); }
  const full = min(1, fullOf(m));
  bath.position.y = lerp(BASIN.floor + 0.25, BASIN.full, full) * U;
  bath.scale.set(lerp(0.76, 1, full), 1, lerp(0.76, 1, full));
  bath.rotation.set(clamp(spring(B.wet.x, 0.02 * C.pace * sin(C.a), 170, 5, dt), -0.16, 0.16), 0, clamp(spring(B.wet.z, 0, 170, 5, dt), -0.16, 0.16));
  /* From the ewer. */
  let on = null;
  if (m.thrown != null && B.last === 'flings') on = [m.thrown - FILLS.runs[0], m.thrown - FILLS.runs[1]];
  else if (own[0] > 0.5) on = [(u - DRAWN.pours[0]) * EVERY, (u - DRAWN.pours[1]) * EVERY];
  _c.copy(basin.position).add(at(_v, 0, BASIN.full, 0));
  B.pouring = on ? streams(m, B.lip, _c, ...on) : false;
  if (!on) {
    hide(O, 0, STREAM);
    // One only: it gathers at the lip; and is gone; and is caught.
    const k = own[3] > 0.6 ? u : 0;
    if (k > FALLS.hangs && k < FALLS.goes + FALLS.far) {
      const t = max(0, k - FALLS.goes) * EVERY;
      B.fell = t > 0 ? B.fell || B.lip.clone() : null;
      _a.copy(B.fell || B.lip).y -= 0.5 * G * t * t + 0.5 * U;
      if (_a.y > _c.y) put(O, 0, _a, 1.5 * ramp(FALLS.hangs, FALLS.goes, k), 1.5 * ramp(FALLS.hangs, FALLS.goes, k) * (1 + 1.6 * t)); else if (!B.caught) { B.caught = true; B.wet.x.v += 1.4; }
    } else [B.fell, B.caught] = [null, false];
  }
  if (B.pouring) {
    // Where it goes in it does not lie still.
    B.wet.x.v += 0.5 * sin(clock(m) * 23) * dt * 20;
    for (let i = 0; i < 5; i++) { const g = (clock(m) * 3.1 + i * 0.37) % 1; const a = i * 2.4 + Math.floor(clock(m) * 3.1 + i * 0.37); _a.copy(_c).add(at(_v, cos(a) * 3 * g, 5 * g * (1 - g) * 1.6, sin(a) * 3 * g)); put(O, STREAM + i, _a, 0.7 * (1 - g)); }
    if (!B.spilt || B.spilt.t > SPILLS[B.spilt.how].life) hide(O, STREAM + 5, STREAM + SPRAY);
  } else flies(m, dt);
  /* All at once. */
  if (s != null && s >= 0 && s < 0.2 && B.flung !== m.stateN) {
    B.flung = m.stateN;
    if (blow === 'flings') spill(m, 'flings', at(_a, 0, BASIN.brim, 2).applyQuaternion(basin.quaternion).add(basin.position)); else spill(m, 'slings', B.lip);
  }
  flush(O);
}
function lights(m, { s, blow }) {
  const B = tubOf(m);
  const { fire, parts: { gun, basin } } = m.model;
  const t = clock(m);
  fire.color.setScalar(0.94 + 0.06 * sin(t * 1.7) + (s != null && s < 0 ? 0.24 * ramp(-0.4, 0, s) : 0));
  if (blow === 'flings' || (s == null && B.last !== 'slings')) at(gun.position, 0, BASIN.brim, 3).applyQuaternion(basin.quaternion).add(basin.position); else gun.position.copy(B.lip);
}
const DROPS = [0xff2a38, 0xcc0a20, 0x860514, 0xff8078];
function sheds(m, C, { s }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  // Off her hem, wherever she has been.
  for (const { R } of monsterEvents(m, 'drips', 1 + 5 * C.pace)) { const a = R() * 2 * PI; p.hip.localToWorld(at(_v, sin(a) * 9, -20, cos(a) * 9)); g.fx.emit(_v.x, _v.y, _v.z, 0, 0, 0, DROPS[(R() * 3) | 0], 0.04, 0.4, 7); }
  if (tubOf(m).pouring) for (const { R } of monsterEvents(m, 'splashes', 24)) { p.bath.getWorldPosition(_v); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.4, 0.8 + R(), (R() - 0.5) * 1.4, DROPS[(R() * 4) | 0], 0.035, 0.34, 8); }
  if (s == null || s < 0 || s > 0.3 || m.sent === m.stateN) return;
  m.sent = m.stateN;
  p.gun.getWorldPosition(_v);
  g.fx.burst?.(_v.x, _v.y, _v.z, DROPS, 14, 3, 0.07, 0.4);
}

/* ------------------------------ the end of it ------------------------------ */

/** By seconds since: it is out of her hands; it is on the floor; she is on her knees; has the towel to it; how it goes; and she stops. */
export const END = { ewer: 0.1, basin: 0.16, lands: 0.5, pool: [0.44, 2.6], kneels: 0.92, takes: [0.86, 1.1], wipes: 1.1, slows: 3.2, lies: [2.9, 3.9] };
const HIT = stance({ lean: -0.2, twist: 0.24, turn: 0.08, crouch: 0.08, hx: -0.3, hy: 0.3, hz: 0.24, z0: 0.12, z1: -0.24, lx: -0.7, ly: 3.7, lz: 1.5, rx: 1.4, ry: 3.8, rz: 0.8, rb: -0.4, re: 0.3 }, CALM);
const KNEEL = stance({ lean: 1.2, tip: 0.3, twist: 0, crouch: 0.53, fwd: -0.05, hx: 0.24, hy: 0, hz: 0.1, z0: -0.42, z1: -0.46 }, CALM);
const STILL = stance({ lean: 1.86, tip: 0.5, twist: 0.12, roll: 0.06, crouch: 0.525, fwd: -0.1, hx: 0.06, hy: 0.62, hz: 0.3, z0: -0.44, z1: -0.48 }, CALM);
const LAST = [[0, null, 'io'], [0.13, HIT, 'out'], [0.34, HIT, 'io'], [END.kneels, KNEEL, 'io'], [END.lies[0], KNEEL, 'io'], [END.lies[1], STILL, 'io']];
/** How far the towel has gone from side to side, in turns, `v` seconds after she began: there is less and less in it. */
const turns = (v) => { const T = END.slows - END.wipes; const x = clamp(v / T, 0, 1); return 2.75 * (1 - (1 - x) ** 1.7); };
/** Where on the floor before her it is. */
export const MOP = { z: 19, wide: 6 };
/** How high the floor is there, in the model. */
const floorAt = (m, x, z) => { at(_v, x, 0, z); m.obj.localToWorld(_v); return (groundAt(m, _v.x, _v.z) - m.obj.position.y) / (m.obj.scale.y || 1); };
function mops(m, dt, u) {
  const B = tubOf(m);
  const { root, parts: p, walk: W, fighter: F, beads: O } = m.model;
  const g = m.game;
  const stand = (B.stood ||= { ...m.fighting?.sp || CALM });
  const once = (key, when) => u >= when && !B[key] && (B[key] = true);
  // What the last blow did to her is over as she goes down.
  root.rotation.x *= max(0, 1 - dt * 12);
  root.rotation.z *= max(0, 1 - dt * 12);
  root.position.x *= max(0, 1 - dt * 12);
  const T = keyedPose(LAST, stand, u, 0.55, 0.55);
  // Over it, one way and the other, as she wipes.
  const v = max(0, u - END.wipes);
  const works = ramp(END.takes[1], END.takes[1] + 0.2, u) * (1 - ramp(END.lies[0] - 0.1, END.lies[1], u));
  const x = sin(2 * PI * turns(v)) * MOP.wide * lerp(1, 0.55, ramp(0, END.slows - END.wipes, v));
  T.side += 0.008 * x * works;
  T.twist -= 0.02 * x * works;
  T.lean += 0.05 * works * cos(4 * PI * turns(v));
  const C = poseFighter(m, dt, T, { t: m.t, rate: 60, calm: 0, breaths: 0 });
  C.hk = 0;
  C.pace = 0;
  hangs(m, dt, C);

  /* The lot goes. */
  if (u < END.basin) {
    pours(m, dt, C, T, { u: 0, own: [0, 0, 0, 0] });
    carries(m, dt, C, T, { u: 0, own: [0, 0, 0, 0] });
    levels(m);
  }
  p.openR.visible = u > END.ewer;
  p.fistR.visible = !p.openR.visible;
  m.obj.updateMatrixWorld(true);
  const side = m.deadSide || 1;
  fallApart(m, u, (B.falls ||= [
    { o: p.ewer, at: END.ewer, v: [1.15, 1.1, 0.5], spin: [1.5, 1.4, -4.6], lie: 'long', big: true, bounce: 0.24 },
    { o: p.basin, soft: [p.bath], at: END.basin, v: [-0.34, 1.1, 0.7], spin: [7.4, 0, 0.8], lie: 'top', big: true, bounce: 0.2 },
  ]));
  p.bath.scale.setScalar(max(1e-3, 1 - ramp(END.basin + 0.1, END.basin + 0.26, u)));
  p.bath.position.y = BASIN.full * U;
  if (once('spills', END.basin + 0.08)) { placeOf(p.basin, root, _m); spill(m, 'slops', _a.setFromMatrixPosition(_m)); }
  if (once('lands', END.lands)) { spill(m, 'lands', at(_a, 0, 1, MOP.z)); _v.copy(_a); m.obj.localToWorld(_v); g?.fx?.burst?.(_v.x, _v.y, _v.z, DROPS, 22, 3, 0.08, 0.5); }
  flies(m, dt);
  hide(O, 0, STREAM);
  flush(O);
  /* It is all over the floor. */
  const k = clamp((u - END.pool[0]) / (END.pool[1] - END.pool[0]), 0, 1);
  const wide = 1 - (1 - k) ** 2.4;
  if (once('pools', END.pool[0])) m.obj.add(p.pool);
  p.pool.visible = k > 0;
  p.pool.scale.set(max(1e-3, wide), 1, max(1e-3, wide));
  // Flat on whatever floor there is.
  const [mid, dx, dz] = [floorAt(m, 0, MOP.z), floorAt(m, 12, MOP.z) - floorAt(m, -12, MOP.z), floorAt(m, 0, MOP.z + 12) - floorAt(m, 0, MOP.z - 12)].map((v, i) => (i ? v / (24 * U) : v));
  const floor = (x, z) => mid + (dx * x + dz * (z - MOP.z)) * U;
  at(p.pool.position, 0, 0, MOP.z).y = mid + 0.028 / (m.obj.scale.y || 1);
  p.pool.quaternion.setFromUnitVectors(UPWARD, _v.set(-dx, 1, -dz).normalize()).multiply(_r.setFromAxisAngle(UPWARD, 0.6 * side));

  /* The towel comes off her arm, and she has both hands to it. */
  const has = smooth(ramp(...END.takes, u));
  p.rag.visible = u > END.wipes - 0.04;
  p.towel.visible = !p.rag.visible;
  const z = MOP.z - 1.4 + 0.9 * cos(4 * PI * turns(v));
  at(p.rag.position, x, 0.9, z).y += floor(x, z) - root.position.y;
  p.rag.rotation.set(0, 0.02 * x + 0.3, 0);
  for (const [q, s] of [['L', -1], ['R', 1]]) {
    // (As it comes off: her right hand to her left arm.)
    const early = u < END.wipes ? 1 - has : 0;
    _a.copy(p.rag.position).add(at(_v, s * 2.4, 2.3, -0.4));
    if (early > 0) _a.lerp(at(_v, s * 5, 20 + s * 2, 13), early);
    layHand(m, q, _a, _d.set(-s * 0.36, -0.42, 1), _p.set(0, -1, -0.3), clamp((u - END.basin) / 0.3, 0, 1), 1.6 * U, lerp(0.55, 1.5, smooth(ramp(END.lies[0] - 0.3, END.lies[1], u))));
  }
  // Her skirts go down round her, and lie so, however she bends over.
  const down = smooth(ramp(0.3, END.kneels, u));
  _q.setFromRotationMatrix(_m.extractRotation(placeOf(p.hip, root, _n))).invert();
  p.skirts.quaternion.identity().slerp(_q, down);
  for (const d of F.drapes) {
    stirDrape(d, dt, { limbs: W.legs, fwd: 0.04 * down, open: 0.5 * gatherRobe(d, placeOf(d.mesh.parent, m.obj, _n)) });
    // (Her knees are under her, and hold nothing out.)
    for (let i = 5; i < d.mesh.morphTargetInfluences.length; i++) d.mesh.morphTargetInfluences[i] *= 1 - down;
  }
  m.model.fire.color.setScalar(0.94 + 0.3 * exp(-abs(u - END.lands) * 6));
  if (once('knelt', END.kneels - 0.06)) { p.hip.getWorldPosition(_v); g?.fx?.dust?.(_v.x, m.y, _v.z, 6, 1.2, 0x8a8490); }
  return { over: 0, give: ramp(0.3, END.kneels, u), limp: 0 };
}

/* ------------------------------ put together ------------------------------ */

const LOOK = {
  unit: U, bones: MAID_BONES, burns: true, kind: MAID_KIND, skirts: 'skirts', skirtTop: -1,
  hem: { stiff: 44, damp: 5.5, wide: 0.22, long: true }, gait: { stride: 0.62, lift: 0.045, swing: 0.1 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.cap = hang(p.head, CAP_AT, 'cap');
    for (const [k, s] of [['L', -1], ['R', 1]]) p[`lappet${k}`] = hang(p.head, [s * 1.7, 3.2, -5.4], 'lappet');
    p.towel = hang(p.elbowL, [0, -4.4, 0], 'towel');
    p.fistR = p.handR.children.find((o) => o.isMesh);
    p.openR = hang(p.handR, [0, 0, 0], 'openR');
    p.basin = hang(root, [CALM.lx * 10, CALM.ly * 10, CALM.lz * 10], 'basin');
    p.bath = hang(p.basin, [0, BASIN.full, 0], 'bath');
    p.ewer = hang(root, [CALM.rx * 10, CALM.ry * 10, CALM.rz * 10], 'ewer');
    p.pool = hang(root, [0, 0, 0], 'pool');
    p.rag = hang(root, [0, 0, 0], 'rag');
    p.gun = hang(root, [0, 30, 10], null);
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildRedHandmaid() {
  const form = handmaidForm();
  const model = buildMan(form, LOOK);
  const { parts: p, fire, mat, root } = model;
  fire.toneMapped = false;
  for (const o of [p.pool, p.rag, p.openR]) o.visible = false;
  model.beads = many(root, form, 'drop', mat, fire, STREAM + SPRAY);
  const { settle } = model;
  model.settle = (m, dt) => { settle?.(m, dt); if (!m.dead) { p.openR.visible = tubOf(m).free > 0.5; p.fistR.visible = !p.openR.visible; levels(m); } };
  // For a picture of her as she is built: with what she carries in her hands.
  const still = { model, obj: root, yaw: 0, avx: 0, avz: 0, phase: 0, t: 0, fighting: { sp: CALM, sag: { x: 0 } } };
  const calm = { hk: 0, pace: 0, a: 0, into: 0 };
  const none = { s: null, wind: 0.55, blow: null, u: 0, own: [0, 0, 0, 0] };
  pours(still, 0, calm, CALM, none);
  carries(still, 0, calm, CALM, none);
  for (let i = 0; i < 40; i++) hangs(still, 0.05, calm);
  return model;
}
