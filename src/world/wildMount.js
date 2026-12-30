import * as THREE from 'three';
import { clamp, ramp, soon } from '../entities/beastMoves.js';
import { liftFeet } from '../entities/footfall.js';
import { habitAt } from './horseMoves.js';

/**
 * A mount that is a wild beast broken to the saddle (the Battle Raptor, the Battle Beetle): its body, its joints and its feet are
 * the wild one's, and go by the same code. That code moves a monster, one with a place in the world and a pace; here the
 * rider's stand in for it, so its feet stay where they come down under a hunter too, on slopes and steps and in turns.
 *
 * `hostMount(model, { pose, ways, habits, seat, rest, ... })` makes a mount of what a wild one's builder gave:
 *   pose(m, dt, r)   lays its body for this frame and says how far it is off the ground; `r` is below. The feet are laid after it.
 *   ways, habits     what it does with itself as it stands, by name ({ name(v, s, side, r) }), and how often each
 *   seat [joint, x, y, z]   where its rider sits, and `rest` [joint, x, y, z] where a rein lies that nobody holds
 *   heard            which of its feet are heard as they come down, if not all of them
 *
 * `r`: { t (World 1's clock), v (metres a second), fast (0 to 1), acc (-1 pulling up to 1 setting off), turn, slope, ridden, gone (the
 * noise it makes this frame) }, and of its habit `way` with `s` seconds of it gone, its `side`, and `on`, how far it is into it.
 */
const { sin, cos, max, abs } = Math;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _v = new THREE.Vector3();

export function hostMount(model, { pose, ways, habits, seat, rest, scale, nose, heard = null }) {
  // What the wild one's code calls its root is a joint of the mount's: it sinks and rises as its legs need.
  const hull = model.root;
  const root = new THREE.Group();
  root.add(hull);
  root.scale.setScalar(scale);
  const place = new THREE.Object3D();
  place.scale.setScalar(scale);
  Object.assign(model, {
    root, hull, scale, nose, phase: 0,
    manner: { habits, ways },
    // What came of it this frame, for whoever makes the noise and the dust (Player.hoofBeats).
    gone: { fell: 0, thud: 0, snort: false, at: new THREE.Vector3() },
    seatFrom: seat, reinRest: rest,
    seatLocal: new THREE.Vector3(), seat: new THREE.Vector3(),
    animateMount: rideMount, pose,
  });
  const wild = { ...model, root: hull };
  model.wild = wild;
  model.rides = {
    model: wild, obj: place, baseScale: scale, state: 'idle', hp: 1, maxHp: 1, x: 0, y: 0, z: 0, yaw: 0, avx: 0, avz: 0, yawRate: 0, lookPhase: 0,
    game: { world: { heightAt: null } }, v: 0, acc: 0, slope: 0, stood: 0, on: 0,
  };
  wild.walk.tread = (m, L) => {
    const G = model.gone;
    if (heard && !heard.includes(wild.walk.legs.indexOf(L))) return;
    G.fell++;
    G.at.set(L.x, L.y, L.z);
  };
  // Standing, as it is first seen and in its pictures.
  for (let i = 0; i < 50; i++) step(model, 2.2, 1 / 30, 0, { still: true });
  model.seat.copy(sitting(model, _v));
  model.seatLocal.copy(model.seat).sub(model.parts.body.position);
  return model;
}

/** Where its rider sits now, in the mount's own space. */
function sitting({ hull, seatFrom: [joint, x, y, z] }, out) {
  _m.identity();
  for (let g = joint; g; g = g === hull ? null : g.parent) {
    g.updateMatrix();
    _m.premultiply(g.matrix);
  }
  return out.set(x, y, z).applyMatrix4(_m);
}

const DOING = { name: null, s: 0, side: 1 };
function step(model, t, dt, speed, opts) {
  const m = model.rides;
  const v = max(0, speed);
  const turn = clamp(opts.turn || 0, -6, 6);
  const at = opts.at || (model.spot ??= { x: 0, y: 0, z: 0, yaw: 0 });
  if (!opts.at) {
    // Nobody says where it is: it goes over a floor of its own.
    at.yaw += turn * dt;
    at.x += sin(at.yaw) * v * dt;
    at.z += cos(at.yaw) * v * dt;
  }
  const { obj, game } = m;
  obj.position.set(at.x, at.y, at.z);
  obj.rotation.set(0, at.yaw, 0);
  Object.assign(m, { x: at.x, y: at.y, z: at.z, yaw: at.yaw, avx: sin(at.yaw) * v, avz: cos(at.yaw) * v, yawRate: turn, lookPhase: ((opts.who || 0) * 0.6180339) % 1 });
  game.world.heightAt = opts.ground || null;
  m.acc += ((v - m.v) / dt - m.acc) * soon(dt, 6);
  m.v = v;
  const go = v > 0.2;
  m.stood = go || abs(turn) > 0.6 ? 0 : m.stood + dt;
  // It comes into a habit by degrees, and out of one quickly when it is ridden off.
  const settled = m.on = opts.still ? 0 : max(ramp(0.5, 1.4, m.stood), m.on - dt * 4);
  const doing = settled > 0 && opts.who != null ? habitAt(t, opts.who, opts.habits || model.manner.habits) : DOING;
  let slope = 0;
  if (opts.ground) {
    const rise = (d) => {
      const y = opts.ground(at.x + sin(at.yaw) * d, at.z + cos(at.yaw) * d);
      return Number.isFinite(y) ? clamp(y - at.y, -0.6, 0.6) : 0;
    };
    slope = clamp((rise(0.8) - rise(-0.8)) / 1.6, -0.7, 0.7);
  }
  m.slope += (Math.atan(slope) - m.slope) * soon(dt, 7);
  model.doing = doing.name;
  liftFeet(m);
  const up = model.pose(m, dt, {
    t, v, turn, slope: m.slope, acc: clamp(m.acc / 14, -1, 1), fast: clamp((v - 5) / 9, 0, 1), ridden: !!opts.ridden,
    way: doing.name ? model.manner.ways[doing.name] : null, s: doing.s, side: doing.side, on: settled, gone: model.gone,
  }) || 0;
  model.hull.position.set(0, up, 0);
  model.wild.settle(m, dt);
  model.phase = model.wild.walk.phase;
}

/** Poses it and says where its rider sits: { y, z, pitch, roll }, in its own space. */
function rideMount(model, t, dt, speed, opts) {
  // (A frame of no length moves nothing.)
  if (dt > 0) step(model, t, Math.min(dt, 0.1), speed, opts);
  const seat = (model.seatOut ??= new THREE.Vector3());
  sitting(model, seat);
  _e.setFromQuaternion(_q.setFromRotationMatrix(_m.extractRotation(_m)), 'YXZ');
  seat.pitch = _e.x;
  seat.roll = _e.z;
  return seat;
}
/** How far through a habit something is that lasts from `a` to `b` seconds, with `i` to come into it and `o` to leave it. */
export const during = (s, a, b, i = 0.5, o = i) => ramp(a, a + i, s) * (1 - ramp(b - o, b, s));
