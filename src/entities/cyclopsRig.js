import { clamp, glance, lerp, ramp, soon, spring } from './beastMoves.js';
import { hash3 } from '../engine/voxel.js';
import { CYC_BONES, CYC_U } from './cyclopsForm.js';
import { clock, lit } from './elfRig.js';
import { buildMan, drift, swing } from './man.js';

/**
 * What the cyclopes have in common over the kit's man (src/entities/man.js): the joints of the giant in
 * src/entities/cyclopsForm.js, a rolling walk with the arms swinging low, and the eye: it finds a thing before the head turns to
 * it, looks down at whoever comes near, narrows as a blow is drawn, opens as it falls, and shuts when he is hurt.
 */
const { floor, max, sin } = Math;

/** How far the upper lid is turned about the ball: shut, wide open. */
export const SHUT = 0.86;
export const WIDE = -0.62;
/** `look` as buildMan's, and `at`: where the pieces that are his own hang; `edge`: from where to where along his weapon it strikes, up from his fist. */
export function buildCyclops(form, { at, extra, edge = null, ...look }) {
  const model = buildMan(form, {
    unit: CYC_U, bones: CYC_BONES, burns: true, fists: true, jaw: at.jaw, ...look,
    gait: { stride: 0.95, lift: 0.14, swing: 1.05, wide: 0.07, ...look.gait },
    extra(p, hang) {
      p.eye = hang(p.head, at.eye, 'eye');
      p.lid = hang(p.head, at.eye, 'lid');
      extra?.(p, hang);
    },
  });
  model.parts.lid.rotation.x = -0.3;
  if (edge) model.edge = edge.map((v) => v * CYC_U);
  // The fire of the eye is its own colour, not what the light makes of it.
  model.fire.toneMapped = false;
  lit(model, 0.92);
  return model;
}

/** Shut for a moment every few seconds, now and then twice; the same on every screen. */
function blinks(m) {
  const t = clock(m) / 3.3;
  const n = floor(t);
  const at = 0.12 + 0.6 * hash3(n, floor((m.phase || 0) * 977), 2, 61);
  const into = (t - n - at) * 3.3;
  const one = (v) => ramp(0, 0.07, v) * (1 - ramp(0.1, 0.22, v));
  return max(one(into), hash3(n, 3, 5, 62) > 0.7 ? one(into - 0.3) : 0);
}
/**
 * The eye this frame. `C`: how he carries himself; `s`, `wind`: the blow he is in; `droop`: how heavy the lid is when he is at his ease;
 * `lid`: how far it is shut by whatever he is doing, 0 to 1; `at`: [yaw, pitch] he looks at on purpose, or null.
 */
export function watch(m, dt, C, s, wind, { hk = 0, droop = -0.2, lid = 0, at = null } = {}) {
  const p = m.model.parts;
  const hunting = m.state && !/idle|wander|stand/.test(m.state);
  // Alone, it goes to the next thing at once and the head comes after it; hunting, it looks down at them.
  const g = glance(m, clock(m), 2.6);
  const [yaw, pitch] = at || (hunting ? [0, 0.3] : [(g.yaw * 0.62 - C.yaw) * C.still * 1.4 + 0.1 * sin(clock(m) * 1.7), -(g.high * 0.12) * C.still + 0.06]);
  const k = soon(dt, 26);
  p.eye.rotation.y += (clamp(yaw, -0.6, 0.6) - p.eye.rotation.y) * k;
  p.eye.rotation.x += (clamp(pitch - (hunting ? p.head.rotation.x * 0.4 : 0), -0.4, 0.5) - p.eye.rotation.x) * k;
  const ease = hunting ? -0.46 : droop;
  const fight = s == null ? ease : s < 0 ? lerp(ease, -0.02, ramp(-wind, -wind * 0.4, s)) : lerp(WIDE, ease, ramp(0.25, 0.7, s));
  const to = lerp(lerp(fight, SHUT, max(blinks(m), lid)), SHUT, clamp(hk * 1.4, 0, 1));
  p.lid.rotation.x += (to + p.eye.rotation.x * 0.35 - p.lid.rotation.x) * soon(dt, 34);
}
/** The light going out of it, and the lid coming down most of the way. */
export function close(m, dt, u, to = 0.52) {
  const p = m.model.parts;
  p.eye.rotation.x += (-0.22 * ramp(0.4, 1.2, u) - p.eye.rotation.x) * soon(dt, 6);
  p.eye.rotation.y += (0 - p.eye.rotation.y) * soon(dt, 6);
  p.lid.rotation.x += ((u < 0.35 ? WIDE : lerp(WIDE, to, ramp(0.6, 1.5, u))) - p.lid.rotation.x) * soon(dt, 14);
}

/** What hangs from him this frame: the pieces on his shoulders go part of the way with his arms and jolt as he treads. Returns the drift of the air and his steps. */
export function hangings(m, dt, C) {
  const p = m.model.parts;
  const [fb, lr] = drift(m, C, clock(m));
  const tread = spring((m.tread ||= { x: 0, v: 0 }), C.pace * max(0, sin(C.a * 2)) ** 3 * 0.09 + clamp((m.fighting?.sag.v || 0) * 0.02, -0.08, 0.08), 150, 12, dt);
  for (const [cap, arm, k] of [[p.capL, p.armL, 1], [p.capR, p.armR, -1]]) if (cap) {
    cap.quaternion.identity().slerp(arm.quaternion, 0.36);
    cap.rotateZ(k * tread);
  }
  return [fb, lr];
}
/** Something on a thong at his belt, `key` its part: it swings against his steps and hangs straight down however he bends. */
export function dangle(m, key, dt, fb, lr, { out = 0.12, loose = 1 } = {}) {
  const p = m.model.parts;
  const hip = p.hip.rotation;
  swing(m, key, p[key], dt, { x: clamp(-hip.x + fb * 1.1 * loose, -0.9, 0.9), z: clamp(-hip.z + lr * 1.2 * loose + out, -0.2, 0.9), stiff: 46, damp: 3.2 });
}
