import * as THREE from 'three';
import { cornersOf } from './fighterMoves.js';

/**
 * How bones come down once nothing holds them together: one piece after another lets go of the rest, drops, bounces and
 * turns over onto the side it lies on. It goes by fixed steps from the moment of death, so it falls the same way on every screen.
 *
 * `pieces`: [{ o: the joint, at: seconds from the death until it lets go, v: [x, y, z] m/s, spin: [x, y, z] rad/s, lie:
 * 'long' (its y axis ends level: a limb), 'flat' (its z axis ends upright: a coat, ribs), 'top' (its y axis does: a hat), 'side' (its x axis does: a
 * hammer) or 'roll' (as it comes: a skull, r its size), bounce }], in the model's own metres, those further out on the body before what they hang from,
 * unless they are to go down with it and come off it there. `big`: it is many pieces in one, and touches the ground where it is carved to; `soft`:
 * what hangs on it that gives way, and does not hold it up.
 */
const STEP = 1 / 120;
const G = 13;
const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _b = new THREE.Box3();

/** The points of a piece that can touch the ground: the corners of each of its meshes' boxes, from its joint. */
function hull(o, soft = []) {
  const out = [];
  o.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(o.matrixWorld).invert();
  o.traverse((c) => {
    if (!c.isMesh || soft.some((g) => within(c, g))) return;
    if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
    _b.copy(c.geometry.boundingBox);
    _m.multiplyMatrices(inv, c.matrixWorld);
    // A box touches with its corners a little drawn in: nothing carved is as square as its box.
    const mid = _b.getCenter(new THREE.Vector3());
    for (let i = 0; i < 8; i++) out.push(new THREE.Vector3(i & 1 ? _b.max.x : _b.min.x, i & 2 ? _b.max.y : _b.min.y, i & 4 ? _b.max.z : _b.min.z).lerp(mid, 0.12).applyMatrix4(_m));
  });
  return out;
}

/** The turn that lays this piece down from how it is turned now, by the shortest way. */
function layDown(q, lie) {
  if (lie === 'long') {
    X.set(0, 1, 0).applyQuaternion(q);
    Y.set(X.x, 0, X.z);
    if (Y.lengthSq() < 0.01) Y.set(1, 0, 0.4);
  } else {
    X.set(lie === 'side' ? 1 : 0, lie === 'top' ? 1 : 0, lie === 'flat' ? 1 : 0).applyQuaternion(q);
    Y.set(0, X.y < 0 ? -1 : 1, 0);
  }
  return _r.setFromUnitVectors(X, Y.normalize());
}

const within = (o, g) => {
  while (o && o !== g) o = o.parent;
  return !!o;
};

/** Everything that has let go by `u` seconds after the death, where it is by then. `onHit(piece, how hard)`. */
export function fallApart(m, u, pieces, onHit = null) {
  const o = m.obj;
  const F = (m.boneFall ||= { t: 0, down: 0, all: pieces.map((p) => ({ ...p, free: false })) });
  while (F.t + STEP <= u) {
    F.t += STEP;
    for (const p of F.all) {
      if (!p.free) {
        if (F.t < p.at) continue;
        p.free = true;
        o.updateWorldMatrix(true, true);
        const from = F.all.find((q) => q.free && q !== p && within(p.o, q.o));
        o.attach(p.o);
        p.hull = p.big ? cornersOf(p.o, p.soft, 7) : hull(p.o, p.soft);
        // What it came off, already lying there, settles again without it.
        if (from) Object.assign(from, { hull: from.big ? cornersOf(from.o, from.soft, 7) : hull(from.o, from.soft), still: false, down: 0 });
        [p.vel, p.w] = [new THREE.Vector3(...(p.v || [0, 0, 0])), new THREE.Vector3(...(p.spin || [0, 0, 0]))];
      }
      if (p.still) continue;
      const g = p.o;
      p.vel.y -= G * STEP;
      g.position.addScaledVector(p.vel, STEP);
      const w = p.w.length();
      if (w > 1e-4) g.quaternion.premultiply(_q.setFromAxisAngle(X.copy(p.w).divideScalar(w), w * STEP));
      let low = Infinity;
      for (const h of p.hull) low = Math.min(low, X.copy(h).applyQuaternion(g.quaternion).y);
      const floor = g.position.y + low * g.scale.y;
      if (floor < 0.012) {
        g.position.y += 0.012 - floor;
        if (p.vel.y < -0.9) {
          onHit?.(p, -p.vel.y);
          p.vel.y *= -(p.bounce ?? 0.3);
          p.vel.x *= 0.72;
          p.vel.z *= 0.72;
          p.w.multiplyScalar(0.55);
          p.hit = true;
        } else if (p.vel.y < 0) {
          // One already on the ground when it lets go topples over all the same.
          p.hit = true;
          p.vel.y = 0;
          p.vel.x *= p.lie === 'roll' ? 0.985 : 0.93;
          p.vel.z *= p.lie === 'roll' ? 0.985 : 0.93;
          if (p.lie === 'roll') {
            // It rolls on as it slides, and stops.
            p.w.lerp(X.set(p.vel.z, 0, -p.vel.x).multiplyScalar(1 / (p.r || 0.14)), 0.1);
          } else p.w.multiplyScalar(0.9);
          p.down = (p.down || 0) + STEP;
        }
      }
      if (p.hit && p.lie !== 'roll') {
        _q.identity().slerp(layDown(g.quaternion, p.lie), p.down ? 0.1 : 0.03);
        g.quaternion.premultiply(_q);
      }
      if (p.down > 0.7 && p.vel.lengthSq() < 0.0004) p.still = true;
    }
  }
  return F;
}

/** Bends what hangs loose (`soft` above: hair, a cap's end) up from its joint until it lies along the ground and not in it. */
export function layAlong(m, o) {
  const pts = (o.userData.ends ||= cornersOf(o, [], 7));
  const low = new THREE.Vector3();
  o.parent.updateWorldMatrix(true, false);
  o.parent.getWorldQuaternion(_r);
  const inv = _r.clone().invert();
  for (let i = 0; i < 48; i++) {
    o.updateWorldMatrix(false, false);
    low.y = Infinity;
    for (const q of pts) if (X.copy(q).applyMatrix4(o.matrixWorld).y < low.y) low.copy(X);
    if (low.y > m.obj.position.y - 0.02) return;
    // Turned in the upright plane its lowest end is in, that end goes up.
    low.sub(Y.setFromMatrixPosition(o.matrixWorld));
    X.set(-low.z, 0, low.x);
    if (X.lengthSq() < 1e-5) X.set(1, 0, 0);
    o.quaternion.premultiply(_q.setFromAxisAngle(X.normalize().applyQuaternion(inv), 0.05));
  }
}
