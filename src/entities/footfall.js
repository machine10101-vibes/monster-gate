import * as THREE from 'three';

/**
 * Feet that keep their place, for whatever walks on two legs or on four.
 *
 * A foot stays exactly where it was set down until its turn comes to step, whatever the body above it does, and the leg
 * is bent to reach it. The step comes from how fast the monster is really going and how long its legs are, as it does in
 * living animals: a short-legged thing hurries, a tall one strides, and either of them breaks into a run as it speeds up.
 *
 * It is laid over the monster's own animation, once a frame, after everything above the legs is known. While it stands
 * and while it strikes, that animation still says where the feet belong (a lunge, a wide stance, a stamp), and they step
 * there. In the air, and in death, the legs are the animation's own.
 *
 * `giveFeet(model, spec)` once; `strideOf(m, dt)` before the pose, for the bob of the body and the swing of the arms;
 * `settleFeet(m, dt)` last (it is the model's `settle`); `liftFeet(m)` before the next pose, which gives the animation
 * back the legs as it left them. `poseFoot` puts a foot somewhere for a pose.
 */
const TAU = Math.PI * 2;
const { sin, cos, max, min, abs, PI, atan2, sqrt, hypot, floor, acos } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (u) => u * u * (3 - 2 * u);
const ramp = (a, b, v) => smooth(clamp((v - a) / (b - a), 0, 1));

const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const UP = new THREE.Vector3(0, 1, 0);

/** How long before the stride comes round again each foot is lifted: two turn and turn about; four at a walk, a trot and a gallop. */
const BEATS = {
  2: [[0, 0.5]],
  // left fore, right fore, left hind, right hind
  4: [[0.75, 0.25, 0, 0.5], [0.5, 0, 0, 0.5], [0.5, 0.4, 0, 0.9]],
};
/** Six legs, eight or more: in two sets, each leg with the one across from it but one along, and a ripple from back to front. */
const inSets = (n) => Array(3).fill(Array.from({ length: n }, (_, i) => (((i >> 1) + i) & 1) * 0.5 + (i >> 1) * 0.04));
/** Doing something with its body: the feet go where the animation puts them. */
const BUSY = /wind|attack|strike|bite|claw|rake|slam|rend|cleave|swipe|slash|cast|hurl|charge|stomp|tail|sting|snap|sweep|gore|recover|peck|shoot|aim|spit|roar/i;
const AIRBORNE = /leap|jump|pounce|^air|ascend|descend|fly|dive|vault|lunge/i;

/**
 * `legs`: [{ hip, knee, foot, bend }], left before right and front before back; `bend` is 1 when the joint in the middle
 * points forward (a man's knee) and -1 when it points back (a bird's or a dog's hock). `toe` and `heel` are how far the
 * foot reaches before and behind its ankle and `sole` how far below it the ground is, in the model's own metres; left
 * out, they are measured, and `ball` is how much of the front of the foot stays down as the heel comes up. `lift` is how high a foot is picked up and `soft` how far the knees give as it stands, both by
 * the length of the leg.
 *
 * One that goes on its toes (a cat's hind leg, a dog's, a bird's) has `toes` as well: a joint at the end of the foot, which
 * lies `toe` before the ankle and `ball` off the ground. The long bone of the foot leans over it, `lean` more than it
 * was carved (the pose may set that on the leg as it goes: less than 0 brings the hock down to the ground), and the toes
 * stay flat until they leave it; `hang` is how far they hang down as they are carried through (1 for a paw, less for long
 * toes that would catch on the ground). `heels` is false for what never comes down on its heel.
 *
 * Where the pose tips what a leg hangs from right over (a man-shaped beast down on all fours), it sets the leg's `tilt` to how far, about x: the
 * leg is then bent as if that were upright, and its knee keeps pointing forward however far ahead the foot goes.
 *
 * One whose toes the pose itself opens and shuts (an eagle's foot) has `talons`, a joint of the foot: they are kept flat
 * on the ground as the heel comes up off it.
 *
 * `wide` on a leg is how far out to its side it can be put, in radians, and `gallops` the paces between which a trot turns
 * into a gallop (speed squared over the length of the leg and the pull of the ground). `give` is how readily the body comes
 * down for a foot that is out of reach: 1, or less for one so low that it would be on the ground. `round` is how far
 * it may turn, in radians, while a foot stands: less for one so long that its hind feet swing wide, or with long feet.
 * `sinks` is how quickly it does come down, a second: less for one that carries a rider.
 * `aside` is for one that goes with its side to where it is going (a crab): its feet are set by the way its body is turned.
 * `swivel` on a leg is a joint its hip hangs from that turns to face the foot (an insect's), so that the leg bends in the one plane.
 *
 * With more than four legs, one set waits for the other to be down before it goes, unless the pose says that more of them may be off the ground at once:
 * `walk.aloft`, for one whose wings bear it up as it runs.
 *
 * A pose that has one of the legs in hand itself (a stamp, a buck) says so with `held` on it, 0 to 1.
 */
export function giveFeet(model, { legs, lift = 0.2, soft = 0.03, stride = 1, stay = [0.64, 0.36], beats = BEATS[legs.length] || inSets(legs.length), roll = 1, ball = 0.7, heels = true, hang = 1, tread = null, air = AIRBORNE, busy = BUSY, gallops = [2, 4], give = 1, round = 1.18, aside = false, sinks = 30, man = null, tuck = null }) {
  model.root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(model.root.matrixWorld).invert();
  const all = legs.map(({ hip, knee, foot, toes = null, talons = null, bend = 1, toe, heel, sole, wide = 0.8, swivel = null }) => {
    const box = new THREE.Box3();
    if (sole == null || toe == null) {
      _inv.copy(foot.matrixWorld).invert();
      foot.traverse((o) => {
        if (!o.isMesh) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        box.union(o.geometry.boundingBox.clone().applyMatrix4(_m.multiplyMatrices(_inv, o.matrixWorld)));
      });
    }
    const chain = [];
    for (let g = hip.parent; g && g !== model.root; g = g.parent) chain.unshift(g);
    const at = foot.getWorldPosition(new THREE.Vector3()).applyMatrix4(rootInv);
    // Turned out to the side first, then forward and back, so that a foot can be put exactly where it is wanted.
    hip.rotation.order = 'ZXY';
    return {
      hip, knee, foot, bend, wide, swivel, chain, upper: hypot(knee.position.x, knee.position.y, knee.position.z), lower: hypot(foot.position.x, foot.position.y, foot.position.z),
      // The bones as they were carved may lean: how far each is from straight down.
      upperLean: atan2(-knee.position.z, -knee.position.y), lowerLean: atan2(-foot.position.z, -foot.position.y),
      rest: at.clone(), sole: sole ?? -box.min.y, toe: toe ?? box.max.z * ball, heel: heel ?? -box.min.z * 0.7,
      toes, talons, ball: toes ? (sole ?? -box.min.y) + toes.position.y : 0, lean: 0, tilt: 0, curl: 0,
      own: [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()],
      x: 0, y: 0, z: 0, yaw: 0, u: 1, secs: 0.3, fx: 0, fy: 0, fz: 0, fyaw: 0, turn: null, set: false, roll: 0, carried: 0, over: 0,
    };
  });
  const hipHigh = all.reduce((s, L) => s + L.hip.getWorldPosition(_v).applyMatrix4(rootInv).y, 0) / all.length;
  model.feet = all.map((L) => L.foot);
  // What stands upright on two legs with its knees before it walks and runs as a man does (`manGait`, below).
  // (`man` says so for one that is not plainly either: a demon on a hoof's hock.)
  const upright = man ?? (all.length === 2 && all.every((L) => L.bend > 0 && !L.toes));
  // Whose legs are drawn up when it is off the floor (`inAir`): a man's, or the ones `tuck` names.
  const tucks = tuck ? tuck.map((i) => all[i]) : upright ? all : [];
  model.walk = { upright, tucks, legs: all, hipHigh, lift, soft, stride, stay, beats, roll, heels, hang, tread, air, busy, gallops, give, round, aside, sinks, phase: 0, rate: 0, run: 0, pace: 0, speed: 0, going: false, drop: 0, free: 0, laid: false };
  model.settle = settleFeet;
  return model;
}

/**
 * How it is stepping: { phase (0 to 1 through a stride, the first foot lifted at 0), rate (strides a second), run (0 walking,
 * 1 running), pace (0 standing, 1 on its way) }. The same numbers its feet go by, so a body that bobs or sways by them
 * is always in step.
 */
export function strideOf(m, dt) {
  const W = m.model.walk;
  if (!W) return null;
  const k = m.baseScale || 1;
  const v = hypot(m.avx || 0, m.avz || 0);
  W.speed = v;
  const high = max(0.05, W.hipHigh * k);
  // How long an animal's stride is for its legs and its speed (Alexander's rule).
  const fr = (v * v) / (9.8 * high);
  // (One that is carried along on its belly, or through the air, takes no steps: `W.lies`.)
  W.going = !m.dead && !W.lies && v > 0.16 * sqrt(high) + 0.04;
  W.run += (ramp(0.45, 1.5, fr) - W.run) * min(1, dt * 6);
  // A man's feet break into a run sooner than that: he cannot stride further than his legs will part. (`jog` is for his
  // feet and the rise and fall of his hips; how he carries himself above them still goes by `run`.)
  if (W.upright) W.jog = (W.jog || 0) + (ramp(0.3, 0.8, fr) - (W.jog || 0)) * min(1, dt * 6);
  W.gallop = (W.gallop || 0) + (ramp(...W.gallops, fr) - (W.gallop || 0)) * min(1, dt * 5);
  W.pace += ((W.going ? min(1, v / (0.7 * sqrt(high))) : 0) - W.pace) * min(1, dt * 9);
  // Going round, its steps are shorter and there are more of them.
  W.rate = W.going ? (v / (2.3 * max(0.03, fr) ** 0.3 * high * W.stride)) * (1 + 0.2 * min(2.5, abs(m.yawRate || 0)) * (1 - 0.6 * W.run)) : 0;
  // A big one, whose strides are long, steps oftener still: no foot stands while the body goes more than so far round over it.
  if (W.going) W.rate = max(W.rate, (min(2.2, abs(m.yawRate || 0)) * lerp(W.stay[0], W.stay[1], W.run)) / W.round);
  // Setting off, its first steps are short quick ones, so no foot is left behind waiting for its turn.
  W.off = W.going ? min(1, (W.off || 0) + W.rate * dt * 0.8) : 0;
  if (W.going) W.phase = (W.phase + W.rate * dt * (1.9 - 0.9 * W.off)) % 1;
  return W;
}

/**
 * How a man's feet go, walking and running. His legs part only so far, so a foot stays on the ground for less of the
 * stride the faster he goes (`stay`), and at a run he is off it altogether between one foot and the next. Walking, a foot
 * is set down as far before him as it is left behind; running, it comes down nearly under him and pushes off well behind
 * (`fore`). A walking foot only just clears the ground; a running one is picked up behind him, heel first, and brought
 * through under the knee (`high`, and `early`: how soon in its swing it is highest).
 */
function manGait(W, reach, rate) {
  const run = W.jog || 0;
  const most = lerp(0.84, 0.88, run) * reach;
  const stay = clamp((most * rate) / max(W.speed, 1e-3), 0.22, lerp(W.stay[0], W.stay[1], run));
  return { stay, fore: lerp(0.5, 0.4, run), high: lerp(1, 1.75, run), early: lerp(0.8, 0.52, run) };
}

/** How far a man's hips are above where his legs could still reach the floor, by the length of his leg: above 0, he is off it. */
function offFloor(m, W, k) {
  m.model.root.updateMatrix();
  _m.multiplyMatrices(m.obj.matrix, m.model.root.matrix);
  let gap = Infinity;
  for (const L of W.tucks) {
    _inv.copy(_m);
    for (const g of L.chain) {
      g.updateMatrix();
      _inv.multiply(g.matrix);
    }
    _v.copy(L.hip.position).applyMatrix4(_inv);
    gap = min(gap, _v.y - groundAt(m, _v.x, _v.z) - (L.upper + L.lower + L.sole) * k);
  }
  return gap / (W.hipHigh * k);
}

/** How a man's hips are going up or down: `up` from -1 (falling) to 1 (rising), and `live`, which stays up a moment after he last did either. */
function leaping(W, high, dt) {
  const A = (W.leap ||= { high, vy: 0, up: 0, k: 0, live: 0 });
  // (One whose feet are never on the floor is not jumping either.)
  W.floats ??= W.air.test('idle');
  if (W.floats) return A;
  A.vy += ((high - A.high) / dt - A.vy) * min(1, dt * 14);
  A.high = high;
  // (By the length of the leg a second: nine tenths of one and he is well on his way.)
  A.up += (clamp(A.vy / 0.9, -1, 1) - A.up) * min(1, dt * 10);
  A.live = max(abs(A.up), A.live - dt * 1.4);
  return A;
}

/**
 * A man's legs while he is off the floor, where his own pose leaves them hanging straight: going up, one knee is drawn
 * up before him and the other heel behind; coming down, both reach for the floor, a little bent and toes first.
 */
function inAir(W, A, high, dt) {
  A.k += ((W.free > 0 ? ramp(0.02, 0.22, high) * ramp(0.1, 0.4, A.live) : 0) - A.k) * min(1, dt * 16);
  if (!(A.k * W.free > 0.004)) return;
  const rise = smooth(clamp(0.5 + 0.5 * A.up, 0, 1));
  W.tucks.forEach((L, i) => {
    // (A pose that has bent the knee itself is left as it is.)
    const bent = 2 * acos(min(1, abs(L.knee.quaternion.w)));
    // (One on a hock stands with its knee bent as far as that already: it is drawn up further, and its hock is left to it.)
    const by = A.k * W.free * (L.toes ? 1 : 1 - ramp(0.85, 1.3, bent));
    if (!(by > 0.004)) return;
    const lead = i === 0;
    const thigh = L.toes ? lerp(-0.55, lead ? -1.35 : -0.3, rise) : lerp(-0.22, lead ? -0.85 : 0.25, rise);
    const knee = L.toes ? lerp(1.15, lead ? 2.3 : 1.8, rise) : lerp(0.5, lead ? 1.5 : 1.05, rise);
    L.hip.quaternion.slerp(_q.setFromEuler(_e.set(thigh - L.upperLean, 0, 0, 'ZXY')), by);
    L.knee.quaternion.slerp(_q.setFromEuler(_e.set(knee + L.upperLean - L.lowerLean, 0, 0, 'ZXY')), by);
    if (!L.toes) L.foot.quaternion.slerp(_q.setFromEuler(_e.set(lerp(0.5, 0.75, rise), 0, 0, 'ZXY')), by);
  });
}

/** The legs as the monster's own animation left them last frame. */
export function liftFeet(m) {
  const W = m.model.walk;
  if (!W?.laid) return;
  for (const L of W.legs) {
    L.hip.quaternion.copy(L.own[0]);
    L.knee.quaternion.copy(L.own[1]);
    L.foot.quaternion.copy(L.own[2]);
    L.toes?.quaternion.copy(L.own[3]);
  }
  W.laid = false;
}

/** Bends a leg so that its ankle is at `v`, from its hip and in the space of what the hip hangs on: the two turns are left in `_hipQ` and `_kneeQ`. */
function bendLeg(L, v) {
  if (L.tilt) v.applyAxisAngle(ACROSS, L.tilt);
  // Reaching up past the joint it hangs from, it goes on round the way it was going.
  const over = v.y > abs(v.x) ? -1 : 1;
  const flat = max(1e-4, hypot(v.x, v.y)) * over;
  const len = clamp(hypot(flat, v.z), abs(L.upper - L.lower) * 1.02 + 1e-4, (L.upper + L.lower) * 0.9995);
  const out = clamp(atan2(v.x * over, -v.y * over), -L.wide, L.wide);
  const line = atan2(-v.z, flat);
  const A = acos(clamp((L.upper ** 2 + len ** 2 - L.lower ** 2) / (2 * L.upper * len), -1, 1));
  const K = PI - acos(clamp((L.upper ** 2 + L.lower ** 2 - len ** 2) / (2 * L.upper * L.lower), -1, 1));
  _hipQ.setFromEuler(_e.set(line - A * L.bend - L.upperLean, 0, out, 'ZXY'));
  if (L.tilt) _hipQ.premultiply(_tilted.setFromAxisAngle(ACROSS, -L.tilt));
  _kneeQ.setFromEuler(_e.set(K * L.bend + L.upperLean - L.lowerLean, 0, 0, 'ZXY'));
}
/** Where the ankle of a foot tipped by `r` is from the ground under it: its height and how far forward, left in `_off`. */
function ankleOf(L, r) {
  const [cr, sr] = [cos(r), sin(r)];
  const t = L.toes || r > 0 ? L.toe : -L.heel;
  const h = L.sole - L.ball;
  // It turns about its toe going up, and about its heel coming down.
  _off.y = L.ball + h * cr + t * sr;
  _off.z = t - t * cr + h * sr;
  return _off;
}
const _off = { y: 0, z: 0 };
const ACROSS = new THREE.Vector3(1, 0, 0);
const _tilted = new THREE.Quaternion();
const _hipQ = new THREE.Quaternion();
const _kneeQ = new THREE.Quaternion();
const _qx = new THREE.Quaternion();
const _p = new THREE.Quaternion();

/**
 * For a pose: puts the ankle of the `i`th leg at (x, y, z) from where it rests, in the model's metres, its toes tipped
 * down by `tip` (about the ball of them, on a leg that has toes). A foot held well off the ground (a scratch, a kick, a
 * stamp) is the pose's until it is put down again.
 */
export function poseFoot(model, i, x = 0, y = 0, z = 0, tip = 0) {
  const L = model.walk.legs[i];
  _m.identity();
  let pitch = 0;
  for (const g of L.chain) {
    g.updateMatrix();
    _m.multiply(g.matrix);
    pitch += g.rotation.x;
  }
  let r = tip;
  if (L.toes) {
    const at = ankleOf(L, L.lean + tip);
    y += at.y - L.sole;
    z += at.z;
    r += L.lean;
  }
  _v.set(L.rest.x + x, L.rest.y + y, L.rest.z + z).applyMatrix4(_inv.copy(_m).invert()).sub(L.hip.position);
  bendLeg(L, _v);
  L.hip.quaternion.copy(_hipQ);
  L.knee.quaternion.copy(_kneeQ);
  const { hang } = model.walk;
  L.toes?.rotation.set(-r * (1 - hang * ramp(0.05, 0.3, abs(tip))) + tip * 0.35 * hang, 0, 0);
  if (L.tilt) {
    // Bent out to the side as far as it may be there, it is not enough to add up how each of them is turned.
    L.foot.quaternion.setFromRotationMatrix(_inv.extractRotation(_m)).multiply(_hipQ).multiply(_kneeQ).invert().multiply(_qx.setFromAxisAngle(ACROSS, r));
    return;
  }
  // Lifted past the level, a joint's angles are given the other way about.
  const over = abs(L.hip.rotation.z) > PI / 2 ? Math.sign(L.hip.rotation.x) * PI : 0;
  const thigh = over ? over - L.hip.rotation.x : L.hip.rotation.x;
  L.foot.rotation.set(r - pitch - thigh - L.knee.rotation.x, 0, -L.hip.rotation.z + (over ? Math.sign(L.hip.rotation.z) * PI : 0));
}

const groundAt = (m, x, z) => {
  const y = m.game?.world?.heightAt?.(x, z);
  // Not down a cliff beside it, nor up the wall.
  return Number.isFinite(y) ? clamp(y, m.y - 0.6 * m.baseScale, m.y + 0.6 * m.baseScale) : m.y;
};

/** Sets its feet, once everything else about it this frame is known. */
export function settleFeet(m, dt) {
  const { root, walk: W } = m.model;
  const o = m.obj;
  const k = o.scale.y;
  if (!W || !(k > 1e-4) || !(dt > 0)) return;
  const st = String(m.state || 'idle');
  const { legs } = W;
  o.updateMatrix();
  // A man whose hips are further off the floor than his legs are long has left it, whatever he is doing.
  // (One that hangs in the air at one height is not jumping: its feet are left as they were.)
  const high = W.tucks.length && !m.dead ? offFloor(m, W, k) : 0;
  const A = W.tucks.length ? leaping(W, high, dt) : null;
  const airborne = m.dead || m.air || W.air.test(st) || (m.hover || 0) > 0.3 || (W.upright && high > 0.04 && A.live > 0.15);
  W.free += ((airborne ? 1 : 0) - W.free) * (m.dead ? 1 : min(1, dt * (airborne ? 22 : 12)));
  if (W.free < 0.004) W.free = 0;
  if (W.free > 0.996) W.free = 1;
  for (const L of legs) {
    [L.hip, L.knee, L.foot, L.toes].forEach((g, i) => g && L.own[i].copy(g.quaternion));
  }
  W.laid = true;
  if (A && !m.dead) inAir(W, A, high, dt);
  if (W.free === 1) {
    for (const L of legs) L.set = false;
    return;
  }
  const yaw = o.rotation.y + (W.aside ? root.rotation.y : 0);
  const [s, c] = [sin(yaw), cos(yaw)];
  const [vx, vz] = [m.avx || 0, m.avz || 0];
  const busy = W.busy.test(st) && !(W.going && st === 'recover');
  const going = W.going && !(busy && W.speed < 0.6 * sqrt(W.hipHigh * k));
  const reach = W.hipHigh * k;
  const rate = max(W.rate, 0.25);
  const G = W.upright ? manGait(W, reach, rate) : null;
  const stay = G ? G.stay : lerp(W.stay[0], W.stay[1], W.run);
  // How much of the ground a foot covers is before the hip as it comes down, and how much behind as it leaves.
  const fore = G ? G.fore : 0.5;
  const fast = G ? W.jog : W.run;
  const slack = 0.14 * reach;

  /* Where each foot belongs: under it, or where the pose has it. */
  root.updateMatrix();
  for (const L of legs) {
    for (const g of L.chain) g.updateMatrix();
    L.hip.updateMatrix();
    L.knee.updateMatrix();
    // The pose's own foot, in the model's space; what the walk cycle of the animation does with it is not wanted.
    let [hx, hz] = [L.rest.x, L.rest.z];
    L.carried = 0;
    if (busy || !W.going) {
      _m.identity();
      for (const g of L.chain) _m.multiply(g.matrix);
      _m.multiply(L.hip.matrix).multiply(L.knee.matrix);
      _v.copy(L.foot.position).applyMatrix4(_m).applyMatrix4(_inv.copy(root.matrix));
      // Below the ground it would stand on, or a little off it, it stands; well off it, the pose has picked it up.
      const up = (_v.y - (L.toes ? L.rest.y + ankleOf(L, L.lean).y - L.sole : L.rest.y) - (root.position.y || 0)) / W.hipHigh;
      if (busy) L.carried = ramp(0.16, 0.34, up);
      const f = busy ? 1 : 0.6;
      hx += (_v.x - root.position.x - L.rest.x) * f;
      hz += (_v.z - root.position.z - L.rest.z - (L.toes ? ankleOf(L, L.lean).z : 0)) * f;
    }
    if (L.held > L.carried) L.carried = L.held;
    L.hx = (hx + root.position.x) * o.scale.x;
    L.hz = (hz + root.position.z) * o.scale.z;
  }
  const home = (L, lead = 0) => {
    const a = clamp((m.yawRate || 0) * lead, -0.7, 0.7);
    const [ca, sa] = [cos(yaw + a), sin(yaw + a)];
    return [o.position.x + L.hx * ca + L.hz * sa + vx * lead, o.position.z - L.hx * sa + L.hz * ca + vz * lead];
  };
  const pick = (L, secs) => Object.assign(L, { u: 0, secs, fx: L.x, fy: L.y, fz: L.z, fyaw: L.yaw });

  /* Which of them leave the ground. */
  let up = 0;
  for (const L of legs) {
    const [hx, hz] = home(L);
    L.off = hypot(L.x - hx, L.z - hz);
    // Set down where it stands when it first appears, is carried off, or comes down out of the air.
    if (!L.set || L.off > 2.4 * reach || m.spawnT > 0.02 || L.carried > 0.6) Object.assign(L, { x: hx, z: hz, y: groundAt(m, hx, hz), yaw, u: 1, set: true, off: 0, roll: 0 });
    if (L.u < 1) up++;
  }
  const hop = W.beats.length > 1 ? (W.run < 0.5 ? [0, 1, W.run * 2] : [1, 2, max(0, W.gallop)]) : [0, 0, 0];
  if (going) {
    legs.forEach((L, i) => {
      const beat = lerp(W.beats[hop[0]][i], W.beats[hop[1]][i], hop[2]);
      const at = W.phase + beat;
      const w = at - floor(at);
      // It swings through the first of its turn and then stands for the rest.
      const swing = 1 - stay;
      if (L.u < 1) return;
      const turn = w < swing * 0.6;
      if ((turn || L.due) && !L.gone) {
        // One set waits for the other to be down, and goes as soon as it is.
        if (legs.length > 4) {
          L.due = up > (W.aloft ?? legs.length / 2);
          if (L.due) return;
          up++;
        }
        L.gone = turn;
        // (Setting off, its stride goes round faster. With two sets of three, a slow first step would hold the other set up.)
        pick(L, clamp((turn ? swing - w : swing * 0.8) / (rate * (legs.length > 4 ? 1.9 - 0.9 * W.off : 1)), 0.07, 0.7));
        L.hold = stay;
        return;
      }
      if (w >= swing) L.gone = false;
      // Left too far behind to wait for its turn; at a run it goes even if that leaves nothing on the ground.
      let late = (L.off - ((1 - fore) * stay * W.speed) / rate) / reach;
      // One near the middle of a long body is not left far behind as it turns, but is twisted as far as it will go.
      if (legs.length > 4 && cos(L.yaw - yaw) < 0.72) late = max(late, 0.1);
      // With more than four legs, half of them are always enough to run on.
      if ((late > 0.09 && up < (fast > 0.5 && legs.length < 5 ? legs.length - 1 : W.aloft ?? legs.length / 2)) || (late > 0.16 && fast > 0.25 && legs.length < 5)) {
        up++;
        pick(L, clamp(0.5 / rate, 0.12, 0.3));
        L.hold = stay;
      }
    });
  } else if (!up) {
    // Standing, it moves a foot only when it has been left behind: the worst first, and with four the one across from it.
    let worst = null;
    // (One twisted nearly as far as an ankle goes has been left behind too, wherever it is.)
    const most = max(0.2, W.round - 0.3);
    for (const L of legs) if (cos(L.yaw - yaw) < cos(most)) L.off = max(L.off, slack * 1.01);
    for (const L of legs) if (L.off > slack && (!worst || L.off > worst.off)) worst = L;
    if (worst) {
      const quick = busy ? 0.11 : (0.24 + 0.04 * min(3, reach)) / (1 + 0.55 * abs(m.yawRate || 0));
      pick(worst, quick);
      const across = legs.length === 4 ? legs[3 - legs.indexOf(worst)] : null;
      if (across && (across.off > slack || cos(across.yaw - yaw) < cos(most * 0.5))) pick(across, quick * 1.15);
      // With more than four, all of its set that are out of place.
      const beat = W.beats[0][legs.indexOf(worst)] >= 0.5;
      if (legs.length > 4) legs.forEach((L, i) => L !== worst && W.beats[0][i] >= 0.5 === beat && L.off > slack * 0.5 && pick(L, quick * (1 + 0.08 * (i >> 1))));
      for (const L of legs) L.gone = false;
    }
  }

  /* Where each one is this frame. */
  for (const L of legs) {
    let tip = 0;
    if (L.u < 1) {
      L.u = min(1, L.u + dt / L.secs);
      const left = (1 - L.u) * L.secs;
      const lead = going ? left + ((L.hold ?? stay) / rate) * fore : left;
      const [tx, tz] = home(L, lead);
      const e = smooth(L.u);
      L.x = lerp(L.fx, tx, e);
      L.z = lerp(L.fz, tz, e);
      // Set down pointing the way it will be facing when its weight is over it: no ankle twists the whole of a sharp turn.
      const to = yaw + (going ? clamp((m.yawRate || 0) * lead, -0.55, 0.55) : 0);
      const turn = to - L.fyaw - Math.round((to - L.fyaw) / TAU) * TAU;
      L.yaw = L.fyaw + turn * e;
      const g = groundAt(m, L.x, L.z);
      const far = min(1, 0.45 + hypot(tx - L.fx, tz - L.fz) / (0.7 * reach));
      L.y = lerp(L.fy, g, e) + sin(L.u ** (G && going ? G.early : 0.8) * PI) * W.lift * reach * far * (G && going ? G.high : 1 + 0.5 * W.run);
      // Off the toes, and heel first coming down.
      tip = (L.u < 0.45 ? 0.95 * cos((L.u / 0.45) * PI * 0.5) : W.heels ? -0.34 * sin(((L.u - 0.45) / 0.55) * PI) : 0) * far;
      L.curl = sin(min(1, L.u * 1.25) * PI) ** 2 * 0.8 * far * W.hang;
      if (L.u >= 1) {
        L.y = g;
        if (going) W.tread?.(m, L, W);
      }
    } else {
      // Behind it, the heel comes up before the foot does.
      const back = -((L.x - o.position.x) * s + (L.z - o.position.z) * c - L.hz);
      tip = max(going ? ramp(0.16, 0.6, back / reach) * 0.8 : 0, L.over);
      L.curl = 0;
    }
    L.roll += (tip * W.roll - L.roll) * min(1, dt * 26);
  }

  /* How low the body has to come for every foot to be reached. */
  const target = (L) => {
    const at = ankleOf(L, L.roll + L.lean);
    return _w.set(L.x + at.z * k * sin(L.yaw), L.y + at.y * k, L.z + at.z * k * cos(L.yaw));
  };
  _m.multiplyMatrices(o.matrix, root.matrix);
  let drop = W.soft * reach;
  // A crouch or a lunge may bring it right down; on its way it would sooner let a foot trail. (A man on his way keeps his
  // hips up, and reaches the foot behind him with his toes.)
  const most = (busy ? 0.45 : 0.2) * reach * W.give;
  const far = G && going && !busy ? 0.085 * reach * W.give : most;
  // On its way it goes a little lower all the while, for the ends of its stride, so that it does not dip at each of them.
  const half = going ? min((G ? 0.3 : 0.42) * reach, ((0.5 * stay * W.speed) / rate) * 0.94) : 0;
  for (const L of legs) {
    if (L.carried > 0.6) continue;
    _inv.copy(_m);
    for (const g of L.chain) _inv.multiply(g.matrix);
    _v.copy(L.hip.position).applyMatrix4(_inv);
    target(L);
    const len = (L.upper + L.lower) * k * 0.988;
    const flat = hypot(_v.x - _w.x, _v.z - _w.z);
    const need = _v.y - _w.y - sqrt(max(0, len * len - flat * flat));
    // A man's foot that his leg can no longer reach has pushed off: it leaves the floor now, and is in the air until its turn is over.
    if (G && going && L.u >= 1 && need > far && -((L.x - o.position.x) * s + (L.z - o.position.z) * c - L.hz) > 0.25 * reach) {
      const at = W.phase + W.beats[0][legs.indexOf(L)];
      const w = at - floor(at);
      pick(L, clamp(((w < 1 - stay ? 0 : 1 - w) + (1 - stay) - (w < 1 - stay ? w : 0)) / rate, 0.1, 0.7));
      Object.assign(L, { hold: stay, gone: true });
      continue;
    }
    if (need > drop) drop = need;
    if (half) drop = max(drop, _v.y - (L.y + (L.toes ? ankleOf(L, L.lean).y : L.sole) * k) - sqrt(len * len - half * half));
  }
  drop = min(drop, most) * (1 - W.free);
  W.drop += (drop - W.drop) * min(1, dt * (drop > W.drop ? W.sinks : 14));
  root.position.y -= W.drop / k;
  root.updateMatrix();
  _m.multiplyMatrices(o.matrix, root.matrix);

  /* The leg that reaches it. */
  for (const L of legs) {
    const hold = (1 - W.free) * (1 - L.carried);
    if (!(hold > 0.003)) continue;
    if (L.swivel) {
      _inv.copy(_m);
      for (const g of L.chain) if (g !== L.swivel) _inv.multiply(g.matrix);
      target(L);
      _v.copy(_w).applyMatrix4(_inv.invert()).sub(L.swivel.position);
      const by = atan2(_v.x, _v.z) - L.swivel.rotation.y;
      L.swivel.rotation.y += (by - Math.round(by / TAU) * TAU) * hold;
      L.swivel.updateMatrix();
    }
    _inv.copy(_m);
    for (const g of L.chain) _inv.multiply(g.matrix);
    // The way the foot is to lie, in the space of what the leg hangs from.
    _r.setFromRotationMatrix(_inv.extractRotation(_inv)).invert();
    _inv.copy(_m);
    for (const g of L.chain) _inv.multiply(g.matrix);
    target(L);
    _v.copy(_w).applyMatrix4(_inv.invert()).sub(L.hip.position);
    bendLeg(L, _v);
    if (legs.length === 2 && L.bend > 0 && !L.toes) {
      // The shin can lean only so far over a flat foot: then the heel has to come up.
      const shin = _e.setFromQuaternion(_qx.copy(_r).invert().multiply(_hipQ).multiply(_kneeQ), 'YXZ').x + L.lowerLean;
      L.over = clamp((shin - 0.56) * 0.9 + L.over * 0.6, 0, 0.95);
    }
    const h = L.hip.quaternion;
    h.slerp(_hipQ, hold);
    L.knee.quaternion.slerp(_kneeQ, hold);
    // Flat on the ground, facing as it was set down, whatever the leg above it does.
    const way = clamp(L.yaw - yaw - Math.round((L.yaw - yaw) / TAU) * TAU, -0.7, 0.7);
    _q.setFromAxisAngle(UP, yaw + way);
    const level = _q.multiply(_qx.setFromEuler(_e.set(L.roll + L.lean, 0, 0, 'YXZ')));
    const mine = _p.copy(_r).multiply(level);
    mine.premultiply(_qx.copy(h).multiply(L.knee.quaternion).invert());
    L.foot.quaternion.slerp(mine, hold);
    // (Talons that the pose opens and shuts stay down as the heel comes up off them.)
    if (L.talons) L.talons.rotation.x -= (L.roll + L.lean) * hold;
    if (L.toes) L.toes.quaternion.slerp(_qx.setFromEuler(_e.set(L.curl - L.roll * (L.u < 1 ? 1 - 0.6 * W.hang : 1) - L.lean, 0, 0, 'YXZ')), hold);
  }
}
