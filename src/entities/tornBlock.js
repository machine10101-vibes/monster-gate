import * as THREE from 'three';
import { clamp, lerp, ramp, smooth } from './beastMoves.js';
import { placeOf } from './fighterMoves.js';

/**
 * A boss who tears a block out of the floor with his free hand, heaves it over his head and throws it down the hall: the three
 * stands of it, which a stroke with only a top and an end to it cannot say, and the block itself all the way (King Black Rock,
 * src/entities/blackRock.js; Urgoth, src/entities/cyclopsKing.js).
 */
const { max, sin, PI } = Math;

/** When, through the windup, the block is out of the floor, over his head, and gone from his hand. It lands as the windup ends. */
export const TORN = 0.34;
const UPHELD = 0.6;
const THROWN = 0.72;
const at = [0, 0.2, TORN, UPHELD, 0.68, 0.84, 1];
export const mix = (a, b, k) => { const o = {}; for (const q in a) o[q] = lerp(a[q], b[q], k); return o; };

/** The whole pose, `k` of the way through the windup, from how he would be standing: down with his hand in the floor, the block over him, and gone. */
export function heave(stand, [tear, high, cast], k) {
  const keys = [stand, tear, tear, high, high, cast, cast];
  const i = max(1, at.findIndex((v) => v >= k));
  const u = clamp((k - at[i - 1]) / (at[i] - at[i - 1]), 0, 1);
  return mix(keys[i - 1], keys[i], i === 5 ? u * u : smooth(u));
}

const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
/**
 * The block `k` of the way through the windup, or null when he is throwing none. `r`: how big it is carved, and `size` how much
 * bigger it is thrown; `palm`: how far below the joint of his hand the palm is, in metres of the model; `B`: where to keep what it needs to know.
 */
export function carryBlock(m, k, B, { r, size = 1.7, palm }) {
  const { parts: p, root } = m.model;
  const b = p.boulder;
  b.visible = k != null && k > 0.16 && k < 1;
  if (!b.visible) return;
  B.at ||= new THREE.Vector3();
  const big = size * lerp(0.5, 1, ramp(0.16, TORN, k));
  const R = r * big;
  if (k < THROWN) {
    // His hand is on top of it until it is off the floor, and under it when it is over him.
    _v.set(0, -palm, 0).applyMatrix4(placeOf(p.handL, root, _m));
    const over = ramp(TORN, UPHELD - 0.04, k);
    B.at.set(_v.x - 0.35 * R * sin(over * PI), max(lerp(-0.9 * R, 0.8 * R, ramp(0.16, TORN, k)) * (1 - over), _v.y + R * lerp(-0.8, 0.8, over)), _v.z + R * lerp(0.35, 0, over));
    b.position.copy(B.at);
  } else {
    const u = (k - THROWN) / (1 - THROWN);
    b.position.set(lerp(B.at.x, 0, u), lerp(B.at.y, 0.3, u) + sin(u * PI) * 0.9, lerp(B.at.z, m.throwTo ?? 6.5, u));
  }
  b.scale.setScalar(big);
  const roll = k < TORN ? 0 : k < THROWN ? 0.7 * ramp(TORN, UPHELD, k) : 0.7 + (k - THROWN) * 22;
  b.rotation.set(roll, 0.6 * roll, 0.2);
}

/** Running at such a speed that no foot of his is on the floor long enough to be left there: his legs go as they go, `on` of the way over `T`, `s` seconds into it. */
export function strides(T, s, on, { rate = 21, long = 0.42, high = 0.26 } = {}) {
  for (const [q, way] of [[0, 1], [1, -1]]) {
    T[`z${q}`] = lerp(T[`z${q}`], 0.02 + long * way * Math.cos(rate * s), on);
    T[`u${q}`] = high * max(0, -way * sin(rate * s)) * on;
  }
  return T;
}
