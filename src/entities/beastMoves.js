import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { blowTime, keysAt } from './blow.js';
import { strideOf } from './footfall.js';
import { ownPhase } from './monsterDice.js';

/**
 * How a beast carries itself, whatever it is: the rise and fall of its body in step with its own feet
 * (src/entities/footfall.js), the spine that bunches and stretches at a gallop, breath, a head that looks about, and
 * loose things (ears, a tail) that come after. Each beast adds its own shape and its own attacks.
 */
const TAU = Math.PI * 2;
const { sin, cos, max, min, floor, PI } = Math;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (u) => u * u * (3 - 2 * u);
export const ramp = (a, b, v) => smooth(clamp((v - a) / (b - a), 0, 1));
/** How far to go this frame toward something approached at `rate`. */
export const soon = (dt, rate) => 1 - Math.exp(-dt * rate);
/** Turns a joint toward the angles given, at `rate`. */
export function ease(joint, x, y, z, k) {
  const r = joint.rotation;
  r.x += (x - r.x) * k;
  r.y += (y - r.y) * k;
  r.z += (z - r.z) * k;
}

/** A thing hung on a spring: pulled to `to`, swinging past it and back. `s` holds { x, v }. */
export function spring(s, to, stiff, damp, dt) {
  for (let left = min(dt, 0.1); left > 1e-5; left -= 1 / 90) {
    const h = min(left, 1 / 90);
    s.v += ((to - s.x) * stiff - s.v * damp) * h;
    s.x += s.v * h;
  }
  return s.x;
}

/**
 * The blow it is striking: { coil 0 to 1 as it gathers itself, hit 0 to 1 as it drives home (1 at the moment World 1 hurts
 * the hunter), after 0 to 1 through the carrying on, s seconds from the landing }. All 0 when there is none.
 */
export function blowShape(m, { swing = 0.16, hold = 0.12, back = 0.45, coilBy = 0.45 } = {}) {
  const s = blowTime(m);
  if (s == null) return NONE;
  const wind = m.blow.wind;
  const coil = ramp(-wind, -wind * (1 - coilBy), s) * (1 - ramp(-swing, -swing * 0.2, s));
  const u = clamp((s + swing) / swing, 0, 1);
  const hit = s < -swing ? 0 : s < 0 ? u * u : 1 - ramp(hold, hold + back, s);
  return { coil, hit, after: ramp(0, hold + back, s), s, on: true };
}
const NONE = { coil: 0, hit: 0, after: 0, s: null, on: false };

/**
 * Where a run of poses is at `s` seconds from the blow landing (keysAt in src/entities/blow.js), each a handful of named
 * numbers: what one of them leaves out is 0. `out` is filled and given back.
 */
export function poseAt(keys, s, wind, out = {}) {
  for (const k in out) out[k] = 0;
  const [a, b, k] = keysAt(keys, s, wind);
  for (const n in a) out[n] = a[n] * (1 - k);
  for (const n in b) out[n] = (out[n] || 0) + b[n] * k;
  return out;
}

/** What it looks at as it stands: somewhere else every so often, all at once; the same on every screen. */
export function glance(m, t, every) {
  const at = t / every;
  const n = floor(at);
  const id = floor(hash3(floor(ownPhase(m) * 977), 7, 1, 88) * 9973);
  const r = (k) => hash3(n, id, k, 91);
  return { yaw: (r(1) - 0.5) * 2, high: r(2) * 2 - 1, tilt: (r(3) - 0.5) * 2, what: r(4), into: at - n };
}

/**
 * The carriage this frame, in radians and metres of the model: { rise, pitch (nose down), roll, yaw, spine (its
 * hindquarters tucked under it), nod (for the head to give back), breath -1 to 1, look: { yaw, high, tilt }, still 0 to
 * 1, pace, run, gallop, a (the stride, 0 to TAU), W }.
 */
export function carriage(m, dt, { t, look = 0, breaths = 2.2, every = 2.6, spring: up = 1, two = m.model.walk.legs.length === 2 } = {}) {
  const W = strideOf(m, dt);
  const C = (m.carriage ||= { yaw: 0, high: 0, tilt: 0, tired: 0, ears: [0, 0] });
  const { pace, run, hipHigh: H } = W;
  const gallop = two ? 0 : W.gallop;
  const trot = 1 - gallop;
  const a = W.phase * TAU;
  // Off the ground between one pair of feet and the next.
  C.rise = pace * H * up * (trot * lerp(0.016, 0.05, run) * sin(2 * a - 0.8) + gallop * 0.06 * cos(2 * a - 1.26));
  C.pitch = pace * (trot * 0.014 * sin(2 * a + 0.4) + gallop * 0.12 * cos(a - 0.45 * TAU));
  C.spine = pace * gallop * cos(a - 0.62 * TAU);
  C.roll = pace * trot * lerp(0.05, 0.022, run) * sin(a + 0.6);
  C.yaw0 = pace * trot * lerp(0.05, 0.02, run) * sin(a);
  C.nod = pace * (trot * lerp(0.05, 0.03, run) * sin(2 * a + 1.2) - C.pitch / max(pace, 0.01));
  C.tired += ((pace * run) - C.tired) * soon(dt, run > 0.5 ? 0.6 : 0.16);
  C.puff = (C.puff || 0) + dt * breaths * (1 + 1.5 * C.tired);
  C.breath = sin(C.puff);
  // One that is turning about on the spot is not at rest either.
  C.still = (1 - pace) * (1 - ramp(0.2, 0.8, Math.abs(m.yawRate || 0)));
  const G = glance(m, t, every);
  const k = soon(dt, 5);
  const hunting = m.state && !/idle|wander|graze|sleep/.test(m.state);
  C.yaw += ((hunting ? clamp(look, -0.9, 0.9) : (G.yaw * 0.62 * C.still + look * 0.5)) - C.yaw) * k;
  C.high += ((hunting ? 0 : G.high * C.still) - C.high) * k;
  C.tilt += ((hunting ? 0 : G.tilt * 0.14 * C.still) - C.tilt) * k;
  C.what = G.what;
  C.into = G.into;
  // An ear turns or flicks on its own account.
  for (const i of [0, 1]) {
    const f = (t * 0.71 + i * 0.37 + hash3(i, floor(ownPhase(m) * 977), 5, 92)) % 1;
    C.ears[i] = f < 0.12 ? sin((f / 0.12) * PI * 3) * (1 - f / 0.12) : 0;
  }
  Object.assign(C, { pace, run, gallop, a, W });
  return C;
}

/**
 * Struck down: `u` seconds in, falling to `side` over `over` seconds. { over 0 to 1 onto its side (with a bounce), buckle
 * its forelegs giving first, limp as the strength goes out of it, kick the legs still running, less and less }.
 */
export function falling(u, over = 0.5) {
  const w = clamp((u - over * 0.24) / (over * 0.76), 0, 1);
  const bounce = u > over ? Math.exp(-(u - over) * 8) * sin((u - over) * 26) * 0.05 : 0;
  return { over: w * w * (2.2 - 1.2 * w) + bounce, buckle: ramp(0, over * 0.5, u), limp: ramp(over * 0.7, over * 1.9, u), kick: max(0, 1 - u / (over * 2.2)) };
}

const _at = new THREE.Matrix4();
/**
 * How far the lowest of `balls` ([joint, x, y, z, radius], in the joint's own metres) is under `floor`, measured in `root`'s
 * space; 0 when none of them is. Raise a body by that much and it lies on the ground whatever pose it has fallen into.
 */
export function under(root, balls, floor = 0) {
  let low = floor;
  for (const [g, x, y, z, r] of balls) {
    _at.identity();
    for (let j = g; j && j !== root; j = j.parent) {
      j.updateMatrix();
      _at.premultiply(j.matrix);
    }
    const e = _at.elements;
    low = Math.min(low, e[1] * x + e[5] * y + e[9] * z + e[13] - r);
  }
  return floor - low;
}
