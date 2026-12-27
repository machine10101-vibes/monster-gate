import * as THREE from 'three';
import { clamp, smooth } from './beastMoves.js';

/**
 * Chains that hang from whatever moves: each a run of points that fall, swing on after what holds them, come to rest on
 * the ground and are dragged along it, with a carved length of links laid from every point to the next.
 *
 * `giveChains(model, [{ from, at, joints, length }])`: `from` is the joint the chain is fastened to, `at` where on it (in
 * the model's metres), `joints` one group for each length (they are hung on the model's root) and `length` how long each
 * is; `over`: how far what is on the end of it reaches past its last length, if it is a broad thing. `hangChains(m, dt)` goes
 * last in the frame, once the body is where it will be drawn; `pull` on a chain, { x, y, z, w }, draws it out straight that
 * way in the world, `w` 0 to 1 hard.
 */
const { min, max, hypot, sin, cos, ceil } = Math;
const _a = new THREE.Vector3();
const _d = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const DOWN = new THREE.Vector3(0, -1, 0);
const QUARTER = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
const G = 15;
const RUB = 9;
const DRAG = 2;
const SETTLE = 0.3;

export function giveChains(model, chains) {
  model.chains = chains.map((c) => {
    for (const j of c.joints) model.root.add(j);
    return { thick: 0.03, over: 0, pull: { x: 0, y: 0, z: 0, w: 0 }, p: null, was: null, size: 1, end: new THREE.Vector3(), ...c };
  });
}

/** Where one lies that has been hanging and trailing behind for a while. */
function rest(C, k, yaw, floor) {
  const n = C.joints.length;
  const p = new Float64Array((n + 1) * 3);
  let [x, y, z] = [_a.x, _a.y, _a.z];
  const len = C.length * k;
  for (let i = 0; i <= n; i++) {
    p.set([x, y, z], i * 3);
    const drop = max(0, min(len, y - floor - C.thick * k));
    const back = Math.sqrt(max(0, len * len - drop * drop));
    y -= drop;
    x -= sin(yaw) * back;
    z -= cos(yaw) * back;
  }
  return p;
}
function lay(C, k, yaw, floor) {
  C.p = rest(C, k, yaw, floor);
  C.was = C.p.slice();
  C.end.copy(_a);
}

export function hangChains(m, dt) {
  const { model } = m;
  if (!model.chains) return;
  const k = m.obj ? m.obj.scale.y : 1;
  if (!(k > 1e-3)) return;
  model.root.updateWorldMatrix(true, false);
  _m.copy(model.root.matrixWorld).invert();
  const under = m.y ?? 0;
  const yaw = m.yaw || 0;
  for (const C of model.chains) {
    C.from.updateWorldMatrix(true, false);
    _a.set(...C.at).applyMatrix4(C.from.matrixWorld);
    // Each point lies on the ground that is under it, unless that is up a wall or down a drop.
    const ground = (x, z) => {
      const g = m.game?.world?.heightAt?.(x, z);
      return Number.isFinite(g) && Math.abs(g - under) < 0.7 * k ? g : under;
    };
    const floor = ground(_a.x, _a.z);
    const n = C.joints.length;
    const len = C.length * k;
    const grown = k / C.size;
    if (!C.p || C.end.distanceTo(_a) > 2.2 * k || grown > 1.5 || grown < 0.6) lay(C, k, yaw, floor);
    // It grows and shrinks with what it hangs from.
    else if (grown !== 1) for (const o of [C.p, C.was]) for (let i = 3; i < o.length; i++) o[i] = o[i % 3] + (o[i] - o[i % 3]) * grown;
    C.size = k;
    const { p, was, pull } = C;
    const steps = max(1, min(14, ceil(dt * 140)));
    const h = min(dt, 0.1) / steps;
    const [sx, sy, sz] = [C.end.x, C.end.y, C.end.z];
    const lows = C.joints.map((_, i) => ground(p[i * 3 + 3], p[i * 3 + 5]) + C.thick * k);
    // What is on the end of it is clear of the ground too, however steeply it hangs.
    const [flat, last] = [lows[n - 1], n * 3];
    const keep = Math.exp(-DRAG * h);
    const rub = 1 - Math.exp(-RUB * h);
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      p[0] = sx + (_a.x - sx) * f;
      p[1] = sy + (_a.y - sy) * f;
      p[2] = sz + (_a.z - sz) * f;
      const v = [(_a.x - sx) / steps, (_a.y - sy) / steps, (_a.z - sz) / steps];
      for (let i = 3; i < p.length; i += 3) {
        for (let j = 0; j < 3; j++) {
          // The links rub: each goes along with the one above it, and what swings soon hangs still.
          const own = (p[i + j] - was[i + j]) * keep;
          v[j] = own + (v[j] - own) * rub;
          was[i + j] = p[i + j];
          p[i + j] += v[j];
        }
        p[i + 1] -= G * h * h;
        if (pull.w > 0) {
          const far = (i / 3) * len;
          const w = 1 - (1 - pull.w) ** (h * 60);
          p[i] += (p[0] + pull.x * far - p[i]) * w;
          p[i + 1] += (p[1] + pull.y * far - p[i + 1]) * w;
          p[i + 2] += (p[2] + pull.z * far - p[i + 2]) * w;
        }
      }
      for (let turn = 0; turn < 5; turn++) for (let i = 1; i <= n; i++) {
        const [a, b] = [(i - 1) * 3, i * 3];
        const [dx, dy, dz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
        const d = hypot(dx, dy, dz) || 1e-6;
        const off = (d - len) / d;
        // The last time round nothing is left stretched: each length is brought to the one above it.
        const mine = i === 1 || turn === 4 ? 1 : 0.5;
        p[b] -= dx * off * mine;
        p[b + 1] -= dy * off * mine;
        p[b + 2] -= dz * off * mine;
        if (mine < 1) {
          p[a] += dx * off * 0.5;
          p[a + 1] += dy * off * 0.5;
          p[a + 2] += dz * off * 0.5;
        }
        if (C.over && i === n) lows[n - 1] = flat + C.over * k * clamp((p[last - 2] - p[last + 1]) / len, 0, 1);
        if (p[b + 1] < lows[i - 1]) p[b + 1] = lows[i - 1];
      }
      // What lies on the ground stays where it lies until it is dragged.
      for (let i = 3; i < p.length; i += 3) if (p[i + 1] <= lows[i / 3 - 1] + 1e-3) {
        const grip = 1 - Math.exp(-16 * h);
        was[i] += (p[i] - was[i]) * grip;
        was[i + 2] += (p[i + 2] - was[i + 2]) * grip;
        was[i + 1] = p[i + 1];
      }
    }
    // How the links lie depends on how they came to be there, which one screen may have seen and another not: slowly, they
    // all come to lie the same way behind it.
    const home = rest(C, k, yaw, floor);
    const creep = 1 - Math.exp(-SETTLE * min(dt, 0.1));
    for (let i = 3; i < p.length; i += 3) if (p[i + 1] <= lows[i / 3 - 1] + 0.01) for (const j of [0, 2]) {
      const by = (home[i + j] - p[i + j]) * creep;
      p[i + j] += by;
      was[i + j] += by;
    }
    C.end.copy(_a);
    C.joints.forEach((J, i) => {
      J.position.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).applyMatrix4(_m);
      _d.set(p[i * 3 + 3] - p[i * 3], p[i * 3 + 4] - p[i * 3 + 1], p[i * 3 + 5] - p[i * 3 + 2]).transformDirection(_m);
      // Turned as little as may be from the length above, so that no link spins as it swings.
      if (i === 0) _q.setFromUnitVectors(DOWN, _d);
      else _q.premultiply(_r.setFromUnitVectors(_w.copy(DOWN).applyQuaternion(_q), _d));
      J.quaternion.copy(_q);
      if (i % 2) J.quaternion.multiply(QUARTER);
      // A broad thing on the end of it (its breadth along x, and the same both sides) falls flat as it comes to lie down.
      if (C.over && i === n - 1) {
        _w.set(1, 0, 0).applyQuaternion(J.quaternion);
        const [side, up] = [_w.y, _d.z * _w.x - _d.x * _w.z];
        const roll = -Math.atan(side / (Math.abs(up) > 1e-4 ? up : 1e-4));
        J.quaternion.premultiply(_r.setFromAxisAngle(_d, roll * smooth(clamp((hypot(_d.x, _d.z) - 0.25) / 0.35, 0, 1))));
      }
    });
  }
}
