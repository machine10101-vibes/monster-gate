import { DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { gatherRobe, stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { dropHeld, placeOf } from './fighterMoves.js';
import { grounded } from './grounded.js';
import { buildMan, drift, stance, swing } from './man.js';
import { LAMP, MID_AT, MOTH_BONES, MOTH_U, mothCallerForm, PALP_AT, PLUME_AT, STAFF, WING_AT } from './mothCallerForm.js';
import { monsterEvents } from './monsterDice.js';
import { openPalm } from './openPalm.js';

/**
 * How a Moth-Caller goes about it (its body is src/entities/mothCallerForm.js). It keeps the temple's lantern lit and does not know what
 * for, except that it cannot look away from it. Nine small moths go round the light. When it calls them they close up, its wings open
 * behind it with an eye on each, and then the light swings at a hunter and all nine go down the line; and one after another they come out
 * of the paper again. Struck down it goes after the lantern, which is rolling away, and does not get there.
 */
const { sin, cos, max, min, atan2, asin, hypot, PI } = Math;
const U = MOTH_U;
const TURN = PI * 2;

/** By seconds from their going: the first of the moths is back, and the last. */
const BACK = [0.4, 1.1];
const THROW = { swing: 0.2, late: 0.02, past: 0.12, hold: 0.24, back: 0.5 };

/* In its stances `sp` is how its open palm is turned, from straight up over to the front, `sy` how far to its right. */
const CALM = stance({ lean: 0.05, twist: 0.04, crouch: 0.01, rx: 0.1, ry: 0.17, rz: 0.44, re: -1.69, rb: -1.58, ra: 0.03, lx: 0.15, ly: -0.13, lz: 0.15, le: -1.92, sp: 0.2, sy: 0, z0: 0.05, z1: -0.05, hx: 0.06, hy: 0.14 });
const UP = stance({ lean: 0.1, twist: 0.1, turn: 0.04, crouch: 0.03, rx: 0.04, ry: 0.39, rz: 1.09, re: -1.81, rb: -1.4, ra: 0.09, rr: -1.1, lx: -0.19, ly: -0.16, lz: 0.66, le: -1.95, sp: 0.4, z0: 0.24, z1: -0.2, hx: 0.02, hy: 0 }, CALM);

const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };
const within = (a, b, c, d) => (into) => ramp(a, b, into) * (1 - ramp(c, d, into));
/* What it gets up to, each by how far into it it is, 0 to 1. */
/** It leans in to the light, further and further, until it has a feeler in it. */
const nears = (u) => clamp((u - 0.16) / 0.4, 0, 1) ** 1.5 * (1 - ramp(0.57, 0.61, u));
const burnt = within(0.565, 0.6, 0.74, 0.88);
/** It does what the priests did: the light to one side, and to the other, and held up; and it has forgotten what comes next. */
const lefts = within(0.12, 0.22, 0.28, 0.36);
const rights = within(0.3, 0.4, 0.44, 0.52);
const highs = within(0.46, 0.55, 0.72, 0.82);
const lost = within(0.56, 0.6, 0.7, 0.78);
const OFFER = { rx: -0.95, ry: 0.39, rz: 0.02, re: -1.61, rb: -1.55, ra: -0.29 };
const HIGH = { rx: -1.51, ry: -0.04, rz: 0.53, re: -1.33, rb: -1.55, ra: 0.04 };
/** One of the small ones comes and sits on its finger. */
const SITS = [0.24, 0.36, 0.68, 0.74];
const raises = within(0.12, 0.26, 0.72, 0.84);
const FINGER = { lx: -1.08, ly: 0.18, lz: 0.4, le: -1.51, sp: 0.5, sy: 0.6 };
/** It opens all four, and shivers. */
const opens = within(0.14, 0.34, 0.66, 0.84);

export const CALLER_KIND = {
  calm: CALM, up: UP,
  shots: ['raises', 'sends'],
  run: { lean: 0.24, crouch: 0.04, hx: -0.06 },
  habits: [
    ({ into: u }) => { const [k, b] = [nears(u), burnt(u)]; const shake = b * sin(u * 150) * (1 - ramp(0.6, 0.76, u)); return { lean: 0.05 + 0.3 * k - 0.22 * b, fwd: 0.05 * k - 0.05 * b, twist: 0.04 + 0.1 * k, hx: 0.06 + 0.16 * k - 0.2 * b, hy: 0.14 + 0.02 * k + 0.4 * shake, hz: 0.14 * k * sin(u * 40), lx: lerp(CALM.lx, -0.5, b), le: lerp(CALM.le, -2, b) }; },
    ({ into: u }) => { const [l, r, h, x] = [lefts(u), rights(u), highs(u), lost(u)]; const k = max(l, r, h); return { ...blend(k, CALM, blend(h, OFFER, HIGH)), twist: 0.04 - 0.86 * l + 0.4 * r, lean: 0.05 + 0.16 * max(l, r) - 0.1 * h, hx: 0.06 + 0.2 * max(l, r) - 0.34 * h * (1 - 0.7 * x), hy: 0.14 - 0.3 * l + 0.2 * r + 0.3 * x * sin((u - 0.56) * 44), hz: 0.34 * x * sin((u - 0.56) * 36), crouch: 0.01 + 0.06 * max(l, r) }; },
    ({ into: u }) => { const k = raises(u); return { ...blend(k, CALM, FINGER), hx: 0.06 + 0.12 * k, hy: lerp(0.14, -0.3, k), hz: k * 0.3 * sin(u * 19), lean: 0.05 }; },
    ({ into: u }) => { const k = opens(u); return { lean: 0.05 + 0.1 * k, hx: 0.06 + 0.2 * k, hy: 0.14 * (1 - k), crouch: 0.01 + 0.02 * k, lz: lerp(CALM.lz, 0.8, k) }; },
  ],
  blows: {
    // The light goes up, as high as it can hold it, and then at you.
    raises: [
      stance({ lean: -0.14, twist: 0.3, turn: 0.1, crouch: -0.02, z0: 0.3, z1: -0.26, rx: -1.39, ry: 0.02, rz: 0.5, re: -1.52, rb: -1.62, ra: 0.04, lx: -0.83, ly: -0.68, lz: 1.04, le: -1.94, sp: 0.5, hx: -0.3, hy: 0.1, tip: -0.05 }, UP),
      stance({ lean: 0.34, twist: -0.24, turn: -0.1, crouch: 0.08, z0: 0.42, z1: -0.34, rx: -1.41, ry: 0.75, rz: 0.46, re: -1.85, rb: -0.93, ra: -0.61, lx: -0.1, ly: -0.3, lz: 1, le: -1.2, sp: 0.8, hx: -0.12, hy: 0, tip: 0.1 }, UP), THROW,
    ],
    // They come over on to its palm, and it puts them out before it like a kiss.
    sends: [
      stance({ lean: -0.08, twist: -0.3, turn: -0.12, crouch: 0.05, z0: 0.3, z1: -0.24, rx: 0.22, ry: 0.69, rz: 0.87, re: -2.03, rb: -1.65, ra: 0.22, lx: -0.8, ly: 0.24, lz: 0.01, le: -1.43, sp: 0.1, hx: 0.12, hy: -0.3 }, UP),
      stance({ lean: 0.26, twist: 0.4, turn: 0.2, crouch: 0.08, z0: 0.42, z1: -0.34, rx: -0.17, ry: 0.29, rz: 0.88, re: -2.11, rb: -1.52, ra: 0.19, lx: -0.66, ly: 0.33, lz: 0.99, le: -1.25, sp: 1.45, hx: -0.1, hy: -0.3, tip: 0.1 }, UP), THROW,
    ],
  },
  stagger: stance({ lean: -0.22, twist: 0.2, crouch: 0.08, z0: 0.16, z1: -0.3, rx: -0.21, ry: 0.14, rz: 1, re: -2.02, rb: -1.37, ra: 0.17, lx: -0.57, ly: -0.31, lz: 0.83, le: -1.56, sp: 0.5, hx: -0.28, hy: 0.3 }, CALM),
  beat: { breaths: 1.4, every: 6.6, slouch: 0 },
  // Everyone counts from the same throw, whatever World 1 has it do next.
  after(stand, m, dt, s) { m.thrown = s != null ? (s < 0 ? null : s) : m.thrown == null || m.thrown > 3 ? null : m.thrown + dt; },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, draw: s == null ? 0 : s < 0 ? smooth(ramp(-wind, -0.1, s)) : 1 - ramp(0, 0.4, s), claps: s == null ? 0 : ramp(-0.08, 0.06, s) * (1 - ramp(0.16, 0.5, s)) };
    const B = bodyOf(m);
    B.post = lerp(B.post, s == null && /^(idle|wander)$/.test(m.state || 'idle') ? 1 : 0, soon(dt, 7));
    const u = C.into ?? 0;
    const k = B.post * (1 - doing(m, 1) * max(lefts(u), rights(u), highs(u)));
    // The branch goes round in its fist until the lantern hangs before its face.
    if (k > 0.002) grounded(m, smooth(k), 0.1 * smooth(clamp(C.pace * 1.6, 0, 1)), lerp(OUT, NEAR, doing(m, 0) * nears(u)));
    hangs(m, dt, C, does);
    opensWings(m, dt, C, does);
    feels(m, dt, C, does);
    flock(m, dt, C, does);
    lights(m, does);
    sheds(m, C, does);
  },
  fall: { way: 1, knees: 0.7, down: 1.5, gone: 4.2, drop: null },
  fallen: follows,
};
/** How far round it turns the branch to have the light before its face. */
const NEAR = -1.02;
/** And how far out, to be able to see past it. */
const OUT = 1.15;
const bodyOf = (m) => (m.moth ||= { post: 1, open: 0, beat: 0, flits: null, palm: new Vector3(), lamp: new Vector3(), low: 1 });
/** How far it has gone over to the habit `n`, 0 to 1. */
const doing = (m, n) => (m.fighting?.one && m.fighting.one === CALLER_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _v = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _f = new Quaternion();
const _e = new Euler();
const AT = new Vector3(0, 0, 1);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const glows = (mat, k) => mat.color.setRGB(k, k, k);
const SIDES = [['L', -1], ['R', 1]];

/* ------------------------------------------------------------ what hangs from it ------------------------------------------------------------ */

/** Hangs `o` straight down however the thing it hangs from is turned, with `x` back and `z` aside added to that. */
function plumb(m, key, o, dt, { x = 0, z = 0, low = -1.4, high = 1.4, stiff, damp }) {
  _v.set(0, -1, 0).applyQuaternion(_q.setFromRotationMatrix(_m.extractRotation(placeOf(o.parent, m.model.root, _m))).invert());
  swing(m, key, o, dt, { x: clamp(atan2(-_v.z, -_v.y) + x, low, high), z: clamp(asin(clamp(_v.x, -1, 1)) + z, -1.4, 1.4), stiff, damp });
}
const PALM = 2 * U;
const HOVER = 3.4 * U;
function hangs(m, dt, C, { claps, draw }) {
  const { root, parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  for (const [k, s] of SIDES) plumb(m, `sleeve${k}`, p[`sleeve${k}`], dt, { x: 0.04 + fb * 0.8 + 0.03 * sin(t * 1.6 + s), z: lr * 0.6, stiff: 46, damp: 4.4 });
  // The lantern is light, and swings for a good while.
  plumb(m, 'lamp', p.lamp, dt, { x: fb * 0.9 + 0.035 * sin(t * 1.3), z: lr * 1.2 + 0.04 * sin(t * 0.9 + 1), low: -2.6, high: 2.6, stiff: 60, damp: 4.2 });
  // Its other two hands are at prayer, and come apart when it is not thinking about it.
  const u = C.into ?? 0;
  const parted = max(0.5 * draw, 0.7 * claps, 0.6 * clamp(C.hk || 0, 0, 1), 0.34 * doing(m, 1) * lost(u), 0.5 * doing(m, 0) * burnt(u));
  B.parted = lerp(B.parted ?? 0, parted, soon(dt, 11));
  for (const [k, s] of SIDES) p[`mid${k}`].rotation.set(0.03 * sin(t * 1.4) - 0.1 * B.parted, s * B.parted, 0);
  const n = openPalm(m.model, -1, m.fighting.sp.sp, m.fighting.sp.sy, PALM, B.palm);
  B.over = (B.over ||= new Vector3()).copy(B.palm).addScaledVector(n, HOVER);
  at(B.lamp, 0, LAMP.mid, 0).applyMatrix4(placeOf(p.lamp, root, _m));
}

/* ------------------------------------------------------------ its wings ------------------------------------------------------------ */

/** Its wings `open` of the way out from down its back, `flap` 1 forward to -1 back, `wide` how far that is. */
function spreads(p, k, open, flap, wide, droop = 0) {
  const s = k === 'L' ? -1 : 1;
  const o = smooth(clamp(open, 0, 1));
  p[`wing${k}`].rotation.set(0.24 * (1 - o), s * (lerp(-0.36, 0.16, o) - flap * wide - droop), s * (lerp(0.46, 1.9, o) + 0.1 * flap * wide), 'YZX');
  p[`hind${k}`].rotation.set(0.3 * (1 - o), s * (lerp(-0.24, 0.22, o) - flap * wide * 0.9 - droop), s * (lerp(0.5, 1.16, o) + 0.08 * flap * wide), 'YZX');
}
function opensWings(m, dt, C, { s, wind, draw, claps }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const t = clock(m);
  const u = C.into ?? 0;
  const fight = 1 - B.post;
  const hurry = C.pace * smooth(clamp(C.run * 1.6, 0, 1));
  const shows = doing(m, 3) * opens(u);
  const hurt = smooth(clamp(C.hk || 0, 0, 1));
  const coil = s == null ? 0 : s < 0 ? smooth(ramp(-wind, -wind * 0.3, s)) : 1 - ramp(0.2, 0.7, s);
  // They lift and are laid down again, every so often, all by themselves.
  const settle = max(0, sin(t * 0.43 + 1)) ** 30;
  const open = max(0.26 * fight, 0.6 * hurry, coil, shows, 0.75 * hurt, 0.12 * settle, 0.5 * doing(m, 0) * burnt(u));
  B.open += (open - B.open) * soon(dt, s == null ? 7 : 12);
  B.beat += (max(hurry, 0.5 * hurt, 0.4 * doing(m, 0) * burnt(u)) - B.beat) * soon(dt, 9);
  const flap = sin(t * 15) * 0.42 * B.beat + 0.05 * sin(t * 1.7) * B.open + 0.05 * shows * sin(t * 58);
  // As the moths go it beats once, all four, right round before it.
  const beats = -0.4 * draw * (s != null && s < 0 ? 1 : 0) + 0.95 * claps;
  for (const [k] of SIDES) spreads(p, k, B.open, flap + beats, 1);
}

/* ------------------------------------------------------------ its face ------------------------------------------------------------ */

function feels(m, dt, C, { draw }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const t = clock(m);
  const u = C.into ?? 0;
  const to = doing(m, 0) * nears(u);
  const back = clamp(0.8 * C.pace * C.run + (C.hk || 0) + 0.7 * draw + doing(m, 0) * burnt(u) + 0.5 * doing(m, 3) * opens(u), 0, 1);
  const F = (B.feel ||= { L: [0, 0], R: [0, 0] });
  for (const [k, s] of SIDES) {
    const w = t * (s > 0 ? 0.83 : 1.07) + s;
    // One of them is always trying the air by itself.
    const tries = max(0, sin(w * 1.3)) ** 6;
    const x = lerp(lerp(0.34 + 0.5 * tries * sin(t * 9 + s), 1.02, to), -0.75, back);
    const z = lerp(lerp(0.66 - 0.2 * tries, s > 0 ? 0.3 : 0.12, to), 0.95, back);
    F[k][0] += (x - F[k][0]) * soon(dt, 12);
    F[k][1] += (z - F[k][1]) * soon(dt, 12);
    p[`plume${k}`].rotation.set(F[k][0] + 0.03 * sin(t * 23 + s) * (0.3 + to), 0.3 * s, -s * F[k][1], 'ZYX');
    p[`palp${k}`].rotation.set(0.1 * sin(t * 6.1 + s * 1.4) * max(0, sin(t * 0.8)), 0.12 * s, 0);
  }
}

/* ------------------------------------------------------------ the small ones ------------------------------------------------------------ */

export const FLITS = 9;
/** Each of them: how far out it goes round and how fast, which way, and how its way round leans. */
const RINGS = Array.from({ length: FLITS }, (_, i) => ({ r: 7.4 + 4.2 * ((i * 4) % 9) / 8, w: 1.5 + 1.1 * ((i * 7) % 9) / 8, way: i % 4 === 2 ? -1 : 1, lean: 0.75 * (((i * 5) % 9) / 8 - 0.5), at: i * 2.399, size: 0.5 + 0.07 * (i % 4) }));
/** When the `i`th of them is back, in seconds from their going. */
const homeAt = (i) => lerp(BACK[0], BACK[1], i / (FLITS - 1));
/** On its way round `o`, `near` 1 as close as they get; `on` how much further round they have been driven. */
function rounds(i, T, near, on, out) {
  const R = RINGS[i];
  const way = near > 0.5 ? 1 : R.way;
  const w = way * (T * R.w + on) + R.at + 0.5 * sin(T * 1.9 + i * 1.7) * (1 - near);
  const r = lerp(R.r * (1 + 0.16 * sin(T * 2.3 + i * 2.2)), 6.3, near);
  return out.set(sin(w) * r, r * R.lean * sin(w + i) + 1.3 * sin(T * 3.7 + i * 1.3) * (1 - 0.6 * near), cos(w) * r);
}
function flock(m, dt, C, { s, wind, blow }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const u = C.into ?? 0;
  const L = (B.flits ||= RINGS.map(() => ({ p: null, q: new Quaternion(), on: 1 })));
  const coil = s != null && s < 0 ? smooth(ramp(-wind, -0.12, s)) : 0;
  const on = s != null && s < 0 ? 9 * ramp(-wind, 0, s) ** 2 : 0;
  const palm = blow === 'sends' ? smooth(ramp(-wind, -wind * 0.4, s ?? -9)) * (s != null && s < 0 ? 1 : 0) : 0;
  const sits = doing(m, 2);
  for (let i = 0; i < FLITS; i++) {
    const b = L[i];
    const out = m.thrown != null && m.thrown < homeAt(i);
    rounds(i, T, coil, on, _a).multiplyScalar(U);
    if (palm) _a.multiplyScalar(lerp(1, 0.52, palm));
    _b.copy(B.lamp).lerp(B.over, palm).add(_a);
    let quick = 7 + 16 * coil;
    let glide = 0;
    if (i === 0 && sits > 0.02) {
      const there = ramp(SITS[0], SITS[1], u) * (1 - ramp(SITS[2], SITS[3], u)) * smooth(sits);
      at(_c, 0.9, -5.6, 0).applyMatrix4(placeOf(p.handL, m.model.root, _m));
      _c.y += 0.9 * U;
      _b.lerp(_c, there);
      glide = there > 0.97 ? 1 : 0;
      quick = 9 + 40 * glide;
    }
    if (out) { b.on = 0; b.p?.copy(B.lamp); } else b.on = min(1, b.on + dt * 4);
    flits(m, i, _b, quick, b, dt, T, glide);
  }
  for (const o of m.model.flits) o.instanceMatrix.needsUpdate = true;
}
/** One of them on its way to `to`: which way it is up, and how its wings are. `glide`: it is sitting. */
function flits(m, i, to, quick, b, dt, T, glide = 0, lift = null, flat = 0) {
  if (!b.p) b.p = to.clone();
  _c.copy(b.p);
  b.p.lerp(to, soon(dt, quick));
  b.p.y = max(b.p.y, 0.9 * U);
  _c.subVectors(b.p, _c);
  const fast = dt > 0 ? _c.length() / dt : 0;
  if (lift) _r.copy(lift);
  else if (glide) _r.setFromEuler(_e.set(-0.9, PI, 0, 'YXZ'));
  else if (fast > 0.04) _r.setFromEuler(_e.set(clamp(-_c.y / max(1e-5, hypot(_c.x, _c.z)), -0.7, 0.7) - 0.3, atan2(_c.x, _c.z), 0, 'YXZ'));
  else _r.copy(b.q);
  b.q.slerp(_r, soon(dt, 11));
  // Sitting, it holds them up over its back and tries them; or, `flat`, it has laid them down.
  const beat = glide ? lerp(1.1 + 0.22 * sin(T * 2.6 + i), 0.24, flat) : 0.46 + 0.98 * sin(T * 27 + i * 2.1);
  const size = RINGS[i].size * smooth(b.on);
  const [right, left] = m.model.flits;
  for (const [o, a] of [[right, beat], [left, -beat]]) o.setMatrixAt(i, _n.compose(b.p, _q.copy(b.q).multiply(_f.setFromAxisAngle(AT, a)), _v.setScalar(max(1e-4, size))));
}

/* ------------------------------------------------------------ the light ------------------------------------------------------------ */

function lights(m, { s, draw }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  // As many as are out, by so much it is dimmer.
  const T = m.thrown;
  const away = T == null ? 0 : 1 - ramp(BACK[0], BACK[1] + 0.2, T);
  const k = 0.94 + 0.05 * sin(t * 2.7) + 0.02 * sin(t * 11.3) + (s != null && s < 0 ? 0.3 * draw : 0) - 0.4 * away;
  B.low = k;
  glows(m.model.lampFire, k);
  glows(m.model.flitFire, 0.86 + 0.16 * draw);
  const eye = 0.42 + 0.5 * B.open + (s != null && s < 0 ? 0.4 * draw : 0);
  for (const e of m.model.eyes) glows(e, eye);
  glows(m.model.fire, 0.95 + 0.2 * draw);
  if (s != null && s >= 0 && m.model.blow === 'sends') return;
  p.gun.position.copy(B.lamp);
}
const MOTES = [0xffffff, 0xd4e6ff, 0x8cb8ff];
const DUST = [0xe2cdb8, 0xcdb1a2, 0xd4e6ff, 0x9a7484];
function sheds(m, C, { s, wind, blow, draw }) {
  const g = m.game;
  const p = m.model.parts;
  const B = bodyOf(m);
  if (blow === 'sends' && s != null) p.gun.position.copy(B.over);
  if (!g?.fx?.emit) return;
  const u = C.into ?? 0;
  m.model.root.localToWorld(_a.copy(B.lamp));
  g.vfx?.glowNow?.(_a.x, _a.y, _a.z, 0x9cc4ff, 2.6 + 1.6 * draw, 0.34 * B.low);
  // What comes off its wings when it shows them.
  for (const { R } of monsterEvents(m, 'wings', 5 + 34 * doing(m, 3) * opens(u) + 26 * draw, B.open > 0.5)) {
    const w = p[['wingL', 'wingR', 'hindL', 'hindR'][(R() * 4) | 0]];
    w.localToWorld(at(_v, (w === p.wingL || w === p.hindL ? 1 : -1) * R() * 14, -4 - R() * 20, 0));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.5, -0.2 - R() * 0.3, (R() - 0.5) * 0.5, DUST[(R() * 4) | 0], 0.04 + R() * 0.05, 1.1 + R() * 0.6, 0.3);
  }
  for (const { R } of monsterEvents(m, 'motes', 3 + 30 * draw, s == null || s < 0)) { const a = R() * TURN; g.fx.emit(_a.x + sin(a) * 0.5, _a.y + (R() - 0.5) * 0.7, _a.z + cos(a) * 0.5, sin(a) * 0.2, 0.3 + R() * 0.3, cos(a) * 0.2, MOTES[(R() * 3) | 0], 0.04 + R() * 0.03, 0.7, -0.2); }
  // It has put a feeler in the light.
  for (const { R } of monsterEvents(m, 'singes', 60, doing(m, 0) > 0.5 && u > 0.56 && u < 0.6)) { p.plumeR.localToWorld(at(_v, 2, 13, 0)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.6, 0.6 + R(), (R() - 0.5) * 1.6, [0xffffff, 0xffd08a, 0x8cb8ff][(R() * 3) | 0], 0.04 + R() * 0.03, 0.4, 3); }
  if (s == null || s < 0 || s > 0.3 || m.called === m.stateN) return;
  m.called = m.stateN;
  p.gun.getWorldPosition(_v);
  g.fx.burst?.(_v.x, _v.y, _v.z, MOTES, 18, 3.4, 0.09, 0.5);
  (blow === 'sends' ? p.footL : p.footR).getWorldPosition(_v);
  g.fx.dust?.(_v.x, m.y, _v.z, 5, 1.2, DUST[1]);
}

/* ------------------------------------------------------------ the end of it ------------------------------------------------------------ */

/** By seconds since: the lantern is off its hook; the staff is let go; it is on its knees; it is down, with its wings open over it; the light is out; the eyes go, one after another; the small ones have come down on it. */
const END = { lamp: 0.14, staff: 0.3, kneels: [0.26, 0.86], falls: [0.98, 1.44], opens: [1.1, 1.8], out: 1.66, eyes: [2, 2.24, 2.48, 2.72], sits: [2, 2.9], still: 3 };
const turned = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
/** Each joint of it as it feels it, on its knees after the light, and on its face. */
const ends = {
  base: [turned(-0.08), turned(0.12), turned(1.4)], body: [turned(-0.3), turned(0.34), turned(0.1)], head: [turned(-0.45, 0.2), turned(-0.3), turned(-0.62, 0.1, 0.12)],
  legL: [turned(-0.2, 0, -0.06), turned(-0.2, 0, -0.12), turned(0.06, 0, -0.12)], legR: [turned(0.1, 0, 0.06), turned(-0.2, 0, 0.12), turned(0.1, 0, 0.14)],
  kneeL: [turned(0.4), turned(1.72), turned(0.14)], kneeR: [turned(0.3), turned(1.72), turned(0.3)], footL: [turned(-0.1), turned(1), turned(1.1)], footR: [turned(-0.1), turned(1), turned(1)],
  armL: [turned(-0.7, 0, -0.9), turned(-1.5, 0, -0.1), turned(-2.62, 0, -0.34)], armR: [turned(-0.5, 0, 0.9), turned(-0.9, 0, 0.5), turned(-0.9, 0, 1.2)],
  elbowL: [turned(-1.1), turned(-0.36), turned(-0.3)], elbowR: [turned(-1.2), turned(-0.8), turned(-1.3)], handL: [turned(0), turned(-0.3, 0.6), turned(0, 1.5)], handR: [turned(0), turned(0), turned(0)],
};
/** What it lies on: [part, x, y, z, how thick], in units. */
const LANDS = [
  ...SIDES.flatMap(([k, s]) => [[`foot${k}`, 0, -1.4, 0, 1.2], [`foot${k}`, s * 0.6, -1.5, 3.8, 1.1], [`knee${k}`, 0, 0, 0.8, 1.9], [`elbow${k}`, 0, 0, 0, 2.2], [`hand${k}`, 0, -2, 0, 1.6], [`mid${k}`, s * 2.2, -2.8, 2.6, 1.2], [`mid${k}`, s * -2.9, 5, 6.4, 1], ['head', s * 3.45, 4.7, 2.6, 2.7]]),
  ['handL', 0.6, -6.6, 0, 1.4], ['hip', 0, -8, 0, 2.6], ['body', 0, 1, 0, 4.4], ['body', 0, 8.6, 0, 6.2], ['head', 0, 0.8, 4.4, 1.4], ['head', 0, 10, 4.2, 1.2],
];
/** Where on its wings each of the small ones comes to sit: which wing, how far out along it and how far across. */
const SEATS = [['wingL', 21, 4], ['hindR', 13, 11], ['wingR', 12, 9], ['hindL', 18, 3], ['wingR', 24, 6], ['hindL', 8, 8], ['wingL', 11, 8], ['hindR', 20, 17], ['wingR', 18, 13]];
const UPWARD = new Quaternion().setFromEuler(new Euler(PI / 2, 0, 0));
/** The lantern has come off its hook. It goes after it, down on its knees and then on its face, with a hand out; and the lantern rolls on, and goes out. */
function follows(m, dt, u) {
  const { root, parts: p, walk: W, fighter: F } = m.model;
  const { base } = F;
  const g = m.game;
  const T = clock(m);
  const B = bodyOf(m);
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR, handL: p.handL, handR: p.handR };
  const D = (m.followed ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), open: B.open,
    balls: LANDS.map(([o, x, y, z, w]) => [p[o] || joints[o], x * U, y * U, z * U, w * U]), lamp: null, side: m.deadSide || 1,
  });
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);

  /* How it goes down. */
  const feels0 = ramp(0, 0.2, u);
  const down = clamp((u - END.kneels[0]) / (END.kneels[1] - END.kneels[0]), 0, 1) ** 1.5;
  const falls = clamp((u - END.falls[0]) / (END.falls[1] - END.falls[0]), 0, 1) ** 1.9;
  const reach = ramp(END.kneels[0], END.kneels[1] - 0.1, u);
  for (const [q, j] of Object.entries(joints)) {
    const arm = /^(arm|elbow|hand|head)/.test(q);
    j.quaternion.copy(D.from[q]).slerp(ends[q][0], feels0).slerp(ends[q][1], arm ? reach : down).slerp(ends[q][2], arm ? smooth(clamp((u - END.falls[0] + 0.1) / 0.5, 0, 1)) : falls);
  }
  // It has not given up yet; and it has.
  const tries = ramp(1.5, 1.6, u) * (1 - ramp(1.9, 2.5, u));
  p.elbowL.rotation.x += -0.24 * tries * max(0, sin(u * 13));
  p.head.rotation.x += lerp(0, 0.5, ramp(2.3, 2.9, u));
  p.body.scale.set(1, 1, 1);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const flat = falls;
  for (const d of F.drapes) {
    d.mesh.scale.z = lerp(1, 0.36, flat);
    stirDrape(d, dt, { limbs: W.legs, fwd: 0, open: 0.6 * gatherRobe(d, placeOf(d.mesh.parent, m.obj, _n)) * (1 - flat) });
    d.mesh.scale.z = lerp(1, 0.36, flat);
  }
  for (const [k, s] of SIDES) {
    p[`mid${k}`].rotation.set(0, s * lerp(0.5 * feels0, 1.7, max(0.3 * down, falls)), 0);
    plumb(m, `sleeve${k}`, p[`sleeve${k}`], dt, { x: 0.04 * s, stiff: 46, damp: 4.4 });
    // On the floor they lie along its arms.
    p[`sleeve${k}`].rotation.x = lerp(p[`sleeve${k}`].rotation.x, LAID, falls);
    p[`sleeve${k}`].rotation.z *= 1 - falls;
  }
  base.position.set(lerp(D.at.x, F.at.x, down), 60 * U, lerp(D.at.z, F.at.z - 9 * U * falls, max(down, falls)));
  const rest = 60 * U - (9 - under(m.obj, D.balls, 9)) + 0.012;
  base.position.y = lerp(D.at.y, rest, ramp(0, 0.24, u));

  /* Its wings: thrown open, then beating to keep it up, and then down over it, like a cloth over a thing that is put away. */
  const fights = ramp(0.1, 0.2, u) * (1 - ramp(END.falls[0] - 0.1, END.falls[1], u));
  const last = ramp(1.9, 1.95, u) * (1 - ramp(2.1, 2.5, u));
  const open = max(lerp(D.open, 0.72, ramp(0, 0.16, u)) * (1 - ramp(END.falls[0], END.opens[0] + 0.3, u) * 0.4), ramp(...END.opens, u));
  for (const [k, s] of SIDES) spreads(p, k, open, sin(T * 17 + s * 0.6) * fights + 0.1 * last * sin(T * 40), 0.5, 0.42 * falls);

  /* The staff, and what hung from it. */
  if (once('off', END.lamp)) { root.attach(p.lamp); D.lamp = { at: at(new Vector3(), 0, LAMP.mid, 0).applyMatrix4(placeOf(p.lamp, root, _m)), q: p.lamp.quaternion.clone() }; }
  dropHeld(m, p.hand, dt, u, { from: END.staff, to: [0.72, 0.1], turn: 0.34, over: PI / 2 + 0.06, long: 0.44 });
  if (D.lamp) rolls(m, D, u - END.lamp); else plumb(m, 'lamp', p.lamp, dt, { stiff: 60, damp: 4.2, low: -2.6, high: 2.6 });
  at(B.lamp, 0, LAMP.mid, 0).applyMatrix4(placeOf(p.lamp, root, _m));
  // It gutters: up, and down, and up not so far.
  const gone = ramp(END.out - 0.06, END.out + 0.1, u);
  const gutters = 1 - 0.75 * ramp(0.9, END.out, u) * (0.5 + 0.5 * sin(u * 31 + 2 * sin(u * 13)));
  glows(m.model.lampFire, max(0.15, gutters * (1 - gone)));
  m.model.eyes.forEach((e, i) => glows(e, max(0.05, 0.95 * (1 - ramp(END.eyes[i], END.eyes[i] + 0.34, u)))));
  glows(m.model.fire, max(0.06, 0.95 * (1 - ramp(2.5, 2.9, u))));

  /* Its feelers. */
  const droops = ramp(1.2, 2.6, u);
  for (const [k, s] of SIDES) p[`plume${k}`].rotation.set(lerp(lerp(-0.7, 0.9, reach), -0.5, droops) + 0.05 * sin(T * 21 + s) * (1 - droops), 0.3 * s, -s * lerp(0.5, 1.05, droops), 'ZYX');

  /* The small ones go round the light as long as there is one, and then look for something else that is white. */
  const L = (B.flits ||= RINGS.map(() => ({ p: null, q: new Quaternion(), on: 1 })));
  for (let i = 0; i < FLITS; i++) {
    const b = L[i];
    const from = lerp(END.sits[0], END.sits[1] - 0.6, ((i * 4) % 9) / 8);
    const sits = smooth(clamp((u - from) / 0.6, 0, 1));
    rounds(i, T, 0, 0, _a).multiplyScalar(U * lerp(1, 0.8, reach));
    _a.y = Math.abs(_a.y) * 0.8;
    _b.copy(B.lamp).add(_a);
    const lose = ramp(END.out, END.out + 0.3, u);
    _b.y += 12 * U * lose * (1 - sits);
    const [w, a, c] = SEATS[i];
    const s = w.endsWith('L') ? -1 : 1;
    placeOf(p[w], root, _m);
    if (sits > 0) _b.lerp(at(_c, -s * c, -a, -0.8).applyMatrix4(_m), sits);
    const sat = sits > 0.97;
    b.on = min(1, b.on + dt * 4);
    flits(m, i, _b, sat ? 60 : 9, b, dt, T, sat ? 1 : 0, sat ? _f.setFromRotationMatrix(_m.extractRotation(_m)).multiply(UPWARD).multiply(_r.setFromAxisAngle(UP_Y, i * 1.9)).clone() : null, ramp(2.4, 3.2, u));
  }
  for (const o of m.model.flits) o.instanceMatrix.needsUpdate = true;
  glows(m.model.flitFire, lerp(0.86, 0.62, ramp(END.sits[1], END.still + 0.4, u)));

  if (!g?.fx?.emit) return;
  root.localToWorld(_a.copy(B.lamp));
  if (gone < 1) g.vfx?.glowNow?.(_a.x, _a.y, _a.z, 0x9cc4ff, 2.4, 0.34 * gutters * (1 - gone));
  if (once('knelt', END.kneels[1])) { base.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 8, 1.6, DUST[1]); }
  if (once('fell', END.falls[1])) { p.body.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 16, 2.4, DUST[1]); }
  if (once('smokes', END.out)) for (let i = 0; i < 3; i++) g.vfx?.puff?.(_a.x, _a.y + 0.1 * i, _a.z, 0, 0.5, 0, 0x8a90a8, 0.3 + 0.1 * i, 1.1);
  for (const { R } of monsterEvents(m, 'scales', 30, u > END.falls[0] && u < 2.2)) { const w = p[['wingL', 'wingR'][(R() * 2) | 0]]; w.localToWorld(at(_v, (w === p.wingL ? 1 : -1) * R() * 14, -4 - R() * 20, 0)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.6, 0.3 + R() * 0.5, (R() - 0.5) * 0.6, DUST[(R() * 4) | 0], 0.04 + R() * 0.05, 1.2, 0.5); }
}
/** How far its sleeves are lifted off its arms on the floor. */
const LAID = 0.3;
const UP_Y = new Vector3(0, 1, 0);

const ROLL = { lands: 0.44, rolls: 1.5, from: [3, 25], to: [-3, 39] };
/** The lantern: down off the hook, on to its side, and away from it over the floor. */
function rolls(m, D, T) {
  const { lamp } = m.model.parts;
  const { at: from, q } = D.lamp;
  const drop = clamp(T / ROLL.lands, 0, 1);
  const go = 1 - (1 - clamp((T - ROLL.lands * 0.7) / (ROLL.rolls - ROLL.lands * 0.7), 0, 1)) ** 2;
  const side = D.side;
  const r = LAMP.wide * U;
  const hop = T > ROLL.lands && T < ROLL.lands + 0.24 ? sin(((T - ROLL.lands) / 0.24) * PI) * 1.6 * U : 0;
  _a.set(lerp(lerp(from.x, side * ROLL.from[0] * U, drop), side * ROLL.to[0] * U, go), lerp(from.y, r + 0.02, drop * drop) + hop, lerp(lerp(from.z, ROLL.from[1] * U, drop), ROLL.to[1] * U, go));
  // It lies across the way it goes, and turns over as it does.
  const far = go * hypot(ROLL.to[1] - ROLL.from[1], ROLL.to[0] - ROLL.from[0]) * U;
  _q.setFromEuler(_e.set(0, side * 0.4, PI / 2, 'YXZ'));
  _f.setFromAxisAngle(_v.set(cos(side * 0.4), 0, -sin(side * 0.4)), far / r);
  lamp.quaternion.copy(q).slerp(_f.multiply(_q), smooth(drop));
  lamp.position.copy(_a).sub(at(_v, 0, LAMP.mid, 0).applyQuaternion(lamp.quaternion));
}

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const nothing = new Matrix4().makeScale(1e-4, 1e-4, 1e-4);
/** Many of one piece, drawn at once. */
function many(root, geo, mat, n) {
  const o = new InstancedMesh(geo, mat, n);
  o.instanceMatrix.setUsage(DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new Sphere(new Vector3(0, 1, 0), 3);
  o.userData.sharedGeo = true;
  for (let i = 0; i < n; i++) o.setMatrixAt(i, nothing);
  root.add(o);
  return o;
}
const LOOK = {
  unit: U, bones: MOTH_BONES, burns: true, fists: false, kind: CALLER_KIND, held: 'staff', skirts: 'skirts', skirtTop: -1,
  weapon: { grip: 0.42 }, hem: { stiff: 40, damp: 5.5, wide: 0.24, long: true }, gait: { stride: 0.72, lift: 0.05, swing: 0.4 },
  extra(p, hang) {
    for (const [k, s] of SIDES) {
      const on = ([x, y, z]) => [x * s, y, z];
      p[`sleeve${k}`] = hang(p[`elbow${k}`], [0, -1.6, 0], 'sleeve');
      p[`plume${k}`] = hang(p.head, on(PLUME_AT), `plume${k}`);
      p[`palp${k}`] = hang(p.head, on(PALP_AT), `palp${k}`);
      p[`mid${k}`] = hang(p.body, on(MID_AT), `mid${k}`);
      p[`wing${k}`] = hang(p.body, on(WING_AT[0]), `wing${k}`);
      p[`hind${k}`] = hang(p.body, on(WING_AT[1]), `hind${k}`);
    }
    p.lamp = hang(p.hip.parent, [0, 30, 0], 'lantern');
    p.gun = hang(p.hip.parent, [0, 0, 0], null);
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildMothCaller() {
  const form = mothCallerForm();
  const model = buildMan(form, LOOK);
  const { root, parts: p, fire } = model;
  fire.toneMapped = false;
  const own = (o) => { const mat = fire.clone(); for (const n of o.children) if (n.material === fire) n.material = mat; return mat; };
  // Hung from the branch now that that has been measured: it is no part of what stands on the floor.
  p.hand.add(p.lamp);
  p.lamp.position.set(...STAFF.lamp.map((v) => v * U));
  model.lampFire = own(p.lamp);
  model.eyes = ['hindL', 'wingR', 'hindR', 'wingL'].map((k) => own(p[k]));
  model.flitFire = fire.clone();
  model.flits = ['flitR', 'flitL'].map((k) => many(root, form.geos[k].glow, model.flitFire, FLITS));
  model.fighter.offers = 0.3;
  const still = { model, obj: root, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0, fighting: { sp: { ...CALM }, sag: { x: 0, v: 0 } } };
  const does = { s: null, wind: 1, blow: null, draw: 0, claps: 0 };
  grounded(still, 1, 0, OUT);
  for (let i = 0; i < 60; i++) { const C = { a: 0, pace: 0, run: 0, into: 0 }; hangs(still, 1 / 30, C, does); opensWings(still, 1 / 30, C, does); feels(still, 1 / 30, C, does); flock(still, 1 / 30, C, does); }
  lights(still, does);
  return model;
}
