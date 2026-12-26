import * as THREE from 'three';
import { S } from '../data/pirates.js';
import { clamp, lerp, ramp, smooth } from './beastMoves.js';
import { dropHeld, placeOf } from './fighterMoves.js';
import { BORE, GUNNER, MUZZLE, ROD, gunnerForm } from './gunnerForm.js';
import { MAN_U } from './manForm.js';
import { buildMan, drift, stance, swing } from './man.js';

/**
 * How the Blacktide Gunner goes about it (his body is src/entities/gunnerForm.js, the way any man moves src/entities/man.js):
 * upright, unhurried, side on, the flintlock up beside his cheek. He lays it down the line with a straight arm and the one
 * eye, lets it throw his hand up, and then stands there in his own smoke and loads it again: the muzzle up, the rammer down
 * it twice, and the hammer back.
 */
const { sin, cos, PI, max, abs } = Math;

const CALM = stance({ lean: -0.02, twist: 0.3, turn: 0.16, crouch: 0.02, rx: -0.15, rz: 0.1, re: -1.35, rb: -0.9, ra: -0.15, lx: -0.1, lz: 0.42, le: -1.95, sp: 0.52, sy: 0, sr: 0, x0: -0.03, z0: 0.12, x1: 0.05, z1: -0.09, hx: 0.02, hy: -0.12 });
const UP = stance({ lean: 0.04, twist: 0.72, turn: 0.42, crouch: 0.06, rx: -0.35, rz: -0.05, re: -1.55, rb: -0.85, ra: -0.35, lx: -0.62, lz: 0.72, le: -1.95, sp: 0.5, x0: 0, z0: 0.22, x1: 0.05, z1: -0.2, hx: 0.04, hy: -0.4 }, CALM);
/** He holds it slantwise across his belt, the mouth of it up by his right hand, to load it. */
const LOAD = { lean: 0.08, twist: 0.02, turn: 0.04, crouch: 0.04, rx: -1.25, rz: -0.1, re: -1.6, lx: -0.2, ly: 0, lz: 0.02, le: -0.95, sp: 0.42, sy: 0, sr: -0.95, hx: 0.3, hy: 0.3 };
/** Loading, by seconds from the shot: the muzzle comes up, the rammer goes in, is driven home twice, and is out again. */
const RELOAD = [0.3, 0.52, 1.02, 1.24];

export const GUNNER_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.16, twist: 0.3, turn: 0.1, crouch: 0.05, lx: -0.3, lz: 0.4, le: -2.05, sp: 0.52, rx: 0.2, re: -1.3, rb: -0.7 },
  habits: [
    // He follows a gull with his sights; blows the dust out of the pan; and pushes his hat up with the end of the rammer.
    (C) => ({ twist: 0.8, turn: 0.45, lx: -1.75 + 0.05 * sin(C.into * 9), lz: 0.8, le: -0.12, sp: 1.2 + 0.05 * sin(C.into * 9), hy: -0.5 + 0.1 * sin(C.into * 5), hx: -0.16, hz: -0.16, lean: 0 }),
    (C) => ({ lx: -0.95, lz: 0.05, le: -1.75, sp: 0.95, sy: -0.4, hx: 0.3 + 0.08 * max(0, sin(C.into * 25)), hy: -0.18, twist: 0.1 }),
    (C) => ({ rx: -1.5, rz: 0.12, re: -1.75 + 0.1 * sin(C.into * 20), rb: -1.1, ra: -0.45, hx: -0.12, hy: 0.35, hz: 0.1, twist: 0.1 }),
  ],
  blows: {
    shot: [
      stance({ lean: -0.02, twist: 0.98, turn: 0.55, crouch: 0.09, rx: 0.25, rz: 0.3, re: -1.5, rb: -0.8, ra: 0.1, lx: -1.5, lz: 0.94, le: -0.05, sp: 1.555, z0: 0.3, z1: -0.24, hx: 0.06, hy: -0.62, hz: -0.2 }, UP),
      stance({ lean: -0.16, tip: -0.05, twist: 1.12, turn: 0.58, crouch: 0.07, fwd: -0.05, rx: 0.35, rz: 0.45, re: -1.3, rb: -0.9, ra: 0.2, lx: -2.05, lz: 0.85, le: -0.6, sp: 0.72, z0: 0.28, z1: -0.3, hx: -0.02, hy: -0.55, hz: -0.06 }, UP), { swing: 0.03, late: 0, past: 0.07, hold: 0.14, back: 0.3 },
    ],
  },
  stagger: stance({ lean: -0.3, twist: 0.5, turn: 0.2, crouch: 0.09, rx: -0.4, rz: 0.75, re: -0.8, rb: -0.7, ra: 0.4, lx: -1.0, lz: 0.9, le: -1.0, sp: 0.35, sy: -0.5, z0: 0.2, z1: -0.34, hx: 0.3 }, CALM),
  beat: { breaths: 1.6, every: 3.6 },
  fall: { way: -1, flat: 0.32, knees: 0.34, down: 0.84, drop: { from: 0.1, to: [0.95, 0.25], turn: 0.8, over: 0 } },
  after(stand, m, dt, s) {
    // Everyone counts from the same shot, whatever World 1 has him do next.
    m.fired = s != null ? (s < 0 ? null : s) : m.fired == null ? null : m.fired + dt;
    const busy = loading(m.fired);
    if (busy > 0) for (const k in LOAD) stand[k] = lerp(stand[k], LOAD[k], busy);
  },
  each(m, dt, C) {
    const p = m.model.parts;
    const t = C.t ?? m.t;
    const [fb, lr] = drift(m, C, t);
    swing(m, 'sash', p.sash, dt, { x: fb * 0.8, z: lr * 1.2, stiff: 46, damp: 5 });
    swing(m, 'queue', p.queue, dt, { x: 0.12 + fb * 0.9 - p.head.rotation.x * 0.8, z: lr * 1.2, stiff: 55, damp: 5 });
    swing(m, 'horn', p.horn, dt, { x: 0.1 + fb * 0.8, z: 0.2 + lr * 0.8, stiff: 52, damp: 4.5 });
    swing(m, 'hat', p.hat, dt, { x: -clamp((m.fighting?.sag.v || 0) * 0.02, -0.12, 0.12) - (m.fired != null && m.fired < 0.12 ? 0.07 : 0), z: 0, stiff: 170, damp: 13, rest: [-0.03, 0, 0.03] });
    ram(m, m.fired);
  },
  fallen(m, dt, u, { over }) {
    const { parts: p, fighter: F } = m.model;
    dropHeld(m, p.shield, dt, u, { from: 0.2, to: [-1.0, 0.1], turn: -0.9, over: PI / 2, weapon: F.second, as: 'droppedToo' });
    // His hat goes on without him, and settles past his head.
    const k = clamp((u - 0.3) / 0.55, 0, 1);
    const H = (m.hatAt ||= p.hat.position.clone());
    p.hat.position.set(lerp(H.x, H.x + 0.16, k), lerp(H.y, H.y + 0.34, k), lerp(H.z, H.z - 0.06, k * k) + sin(k * PI) * 0.24);
    p.hat.rotation.set((PI / 2) * k * k, 0, -0.5 * k);
    p.sash.rotation.x += (0.1 * over - p.sash.rotation.x) * 0.1;
    p.horn.rotation.z += (0.9 * over - p.horn.rotation.z) * 0.1;
    p.queue.rotation.x += (-0.2 * over - p.queue.rotation.x) * 0.12;
  },
};

/** How far he has gone over to loading, `s` seconds after the shot. */
export const loading = (s) => (s == null || s < 0 ? 0 : ramp(0.16, RELOAD[1], s) * (1 - ramp(RELOAD[2] + 0.06, RELOAD[3] + 0.2, s)));
/** How far the rammer is down the barrel, 0 to 1: in, half out, and home. */
export const rammed = (s) => {
  const [, from, to] = RELOAD;
  if (!(s > from && s < to + 0.16)) return 0;
  const u = (s - from) / (to - from);
  return u < 0.3 ? smooth(u / 0.3) * 0.75 : u < 0.5 ? 0.75 - 0.45 * smooth((u - 0.3) / 0.2) : u < 0.8 ? 0.3 + 0.7 * smooth((u - 0.5) / 0.3) : u < 1 ? 1 : 1 - ramp(to, to + 0.16, s);
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const [_a, _d, _v, _w] = [0, 1, 2, 3].map(() => new THREE.Vector3());
/** His right hand with the rammer over the muzzle, wherever that is, and the rod in line with the bore. */
function ram(m, s) {
  const w = loading(s);
  if (!(w > 0.01)) return;
  const { parts: p, fighter: F } = m.model;
  const U = MAN_U;
  placeOf(p.shield, p.body, _m);
  _d.setFromMatrixColumn(_m, 1).normalize();
  // From his shoulder to where the fist has to be.
  _a.set(0, MUZZLE * U, (BORE - 0.2) * U).applyMatrix4(_m).addScaledVector(_d, (ROD * (1 - 0.72 * rammed(s)) + 0.3) * U).sub(p.armR.position);
  const [upper, fore] = [-p.elbowR.position.y, -p.hand.position.y];
  const reach = clamp(_a.length(), abs(upper - fore) + 0.02, (upper + fore) * 0.985);
  const bend = -Math.acos(clamp((reach * reach - upper * upper - fore * fore) / (2 * upper * fore), -1, 1));
  _v.copy(_a).normalize();
  _w.set(0, -upper - fore * cos(bend), -fore * sin(bend)).normalize();
  _q.setFromUnitVectors(_w, _v).premultiply(_r.setFromAxisAngle(_v, -0.7));
  p.armR.quaternion.slerp(_q, w);
  p.elbowR.rotation.x += (bend - p.elbowR.rotation.x) * w;
  // The rod points back down the barrel, whichever way his arm is.
  placeOf(p.elbowR, p.body, _m);
  _w.copy(_d).negate().applyQuaternion(_q.setFromRotationMatrix(_m).invert());
  _q.setFromUnitVectors(_v.set(0, 1, 0), _w);
  p.hand.quaternion.slerp(_q, w);
  p.hand.position.lerp(F.weapon.at, w);
}

export function buildGunner() {
  return buildMan(gunnerForm(), {
    kind: GUNNER_KIND, held: 'rammer', shield: 'pistol', second: true, fists: true, skirts: 'skirts', skirtTop: -1.5,
    weapon: { grip: 0 },
    extra(p, hang) {
      p.hat = hang(p.head, GUNNER.hat, 'hat');
      p.queue = hang(p.head, GUNNER.queue, 'queue');
      p.sash = hang(p.hip, GUNNER.sash, 'sash');
      p.horn = hang(p.hip, GUNNER.horn, 'horn');
      // The ball leaves from the end of the barrel (firePistol reckons in the crew's old units).
      p.gun = p.shield;
      p.gun.userData.muzzle = [0, (MUZZLE * MAN_U) / S, ((BORE - 0.2) * MAN_U) / S];
    },
  });
}
