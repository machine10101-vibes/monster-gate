import * as THREE from 'three';
import { THIGH_LEVEL, footBox } from './hunterFeet.js';

/**
 * Footwork. The stances of a swing, a cast or a guard are keyed as leg angles, so as a stance opens or the body drives
 * forward both feet would skate over the floor together. Here each foot stays where it was put down: it holds its spot
 * and its heading in the world while the body moves over it, its heel comes up as the leg runs out of reach, and when
 * the stance has moved far enough from it the foot is picked up, carried over and set down again, one foot at a time.
 *
 * Everything follows from where the hunter is and how the body is posed, so every screen shows the same steps.
 */

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (u) => u * u * (3 - 2 * u);

/** How far a planted foot turns against the body before it pivots on its ball. */
const TWIST = 0.55;
/** Further than this from its stance a foot was not walked there (a respawn, a portal): put it down afresh. */
const FAR = 1.3;
/** The most the heel comes up over a planted ball: the trailing foot, and the leading one. */
const HEEL_BACK = 0.95;
const HEEL_FRONT = 0.2;
/** The most the hips sink to keep both feet down. */
const SINK = 0.13;
/** The shin leans this far over a flat foot before the heel has to lift. */
const ANKLE_GIVE = 0.42;

const HIP = new THREE.Matrix4();
const INV = new THREE.Matrix4();
const ONE = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
const J = new THREE.Vector3();
const E = new THREE.Euler();

/** Where the hips are in the world, from the pose as set (no scene update needed). */
function hipMatrix(p) {
  const m = p.model;
  HIP.identity();
  for (let o = m.hip; o && o !== p.obj; o = o.parent) {
    o.updateMatrix();
    HIP.premultiply(o.matrix);
  }
  INV.compose(p.pos, Q.setFromAxisAngle(UP, p.yaw), ONE);
  return HIP.premultiply(INV);
}

/** The ankle over a foot pitched phi about its ball: height above the floor, and how far it moves along the foot. */
function overBall(f, phi) {
  const zb = f.z0 + (f.z1 - f.z0) * 0.98;
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return phi >= 0
    ? { y: -f.y0 * c + zb * s, z: zb - zb * c - f.y0 * s }
    // Toes up: the foot turns about its heel.
    : { y: -f.y0 * c + f.z0 * s, z: f.z0 - f.z0 * c - f.y0 * s };
}

/** Bend a leg so its ankle comes to `at` (world), the foot heading `yaw` and pitched phi. Returns the shin's lean. */
function reach(m, side, at, yaw, phi, hipYaw, roll) {
  const leg = side < 0 ? m.legL : m.legR;
  const knee = side < 0 ? m.kneeL : m.kneeR;
  const ankle = side < 0 ? m.ankleL : m.ankleR;
  const f = footBox(m, side);
  const h = wrap(yaw - hipYaw);
  V.copy(at).applyMatrix4(INV).sub(leg.position);
  const x = V.x * Math.cos(h) - V.z * Math.sin(h);
  const z = V.x * Math.sin(h) + V.z * Math.cos(h);
  const r = clamp(Math.hypot(x, V.y, z), Math.abs(f.thigh - f.shin) + 0.05, (f.thigh + f.shin) * 0.9995);
  const k = clamp(Math.acos(clamp((r * r - f.thigh * f.thigh - f.shin * f.shin) / (2 * f.thigh * f.shin), -1, 1)), 0.03, 2.5);
  const down = f.thigh + f.shin * Math.cos(k);
  const spread = Math.asin(clamp(x / down, -0.8, 0.8));
  const th = clamp(wrap(Math.atan2(z, V.y) - Math.atan2(-f.shin * Math.sin(k), -down * Math.cos(spread))), THIGH_LEVEL - 0.25, 1.2);
  leg.rotation.order = 'YXZ';
  leg.rotation.set(th, h, spread);
  knee.rotation.x = k;
  ankle.rotation.x = clamp(phi - th - k, -1.1, 1.2);
  ankle.rotation.z = -(spread + roll);
  return th + k;
}

export class FootSteps {
  constructor() {
    this.feet = null;
    this.on = false;
  }

  /**
   * After the pose is set: plant, step or let go.
   * planted  0..1 how far the feet belong to the floor (walking, hopping and rolling carry them themselves)
   * pace     how the steps are timed: { to: seconds until a stance must be ready (a blow landing), quick: fighting,
   *          ahead: how much further the body will be driven by then, turn: the fastest whole-body turn (radians a
   *          second) the feet still step round with }
   */
  update(p, dt, planted, pace) {
    const m = p.model;
    const hipX = m.hip.position.x;
    hipMatrix(p);
    const spin = p.pivot.rotation.y;
    const face = p.yaw + spin;
    // A whole-body turn carries the feet round with it.
    const spinning = Math.abs(wrap(spin - (this.spin ?? spin))) > (pace.turn || 5.4) * Math.max(dt, 1e-3);
    this.spin = spin;
    // The slowest walk leaves a little of the standing pose in; its feet belong to the stride all the same.
    const hold = planted > 0.7 && !spinning;
    // What the hips' sway and tilt would swing the feet aside by: a standing foot is under the hunter, not the hip.
    const aside = hipX + Math.sin(p.pivot.rotation.z + m.hip.rotation.z) * m.hipY;
    const sway = V.set(Math.cos(face) * aside, 0, -Math.sin(face) * aside).clone();
    // Where the pose itself has each foot.
    const want = [-1, 1].map((side) => {
      const f = footBox(m, side);
      const leg = side < 0 ? m.legL : m.legR;
      const knee = side < 0 ? m.kneeL : m.kneeR;
      const ankle = side < 0 ? m.ankleL : m.ankleR;
      const th = leg.rotation.x;
      const k = knee.rotation.x;
      const down = f.thigh + f.shin * Math.cos(k);
      // YXZ with no turn is the plain pitch-and-spread the pose is keyed in.
      E.set(th, 0, leg.rotation.z, 'YXZ');
      V.set(0, -down, -f.shin * Math.sin(k)).applyEuler(E).add(leg.position).applyMatrix4(HIP);
      const phi = th + k + ankle.rotation.x;
      // The flat foot's ankle: where it would stand with the heel down.
      const back = overBall(f, phi);
      const w = { x: V.x - Math.sin(face) * back.z, z: V.z - Math.cos(face) * back.z, y: Math.max(0, V.y - p.pos.y - back.y), phi, yaw: face };
      if (hold) {
        w.x -= sway.x;
        w.z -= sway.z;
        // The back foot of a stance turns out; the front one points where the hunter faces.
        const behind = (p.pos.x - w.x) * Math.sin(face) + (p.pos.z - w.z) * Math.cos(face);
        w.yaw += Math.sign(leg.position.x) * (0.08 + 0.42 * smooth(clamp(behind / 0.3, 0, 1)));
      }
      return w;
    });
    if (hold && pace.ahead) {
      // The lead foot reaches out to where the body will be when the blow lands, and the weight follows onto it.
      const lead = want.map((w) => w.x * Math.sin(face) + w.z * Math.cos(face));
      const w = want[lead[0] > lead[1] ? 0 : 1];
      w.x += Math.sin(face) * pace.ahead;
      w.z += Math.cos(face) * pace.ahead;
    }
    if (!this.feet || want.some((w, i) => Math.hypot(w.x - this.feet[i].x, w.z - this.feet[i].z) > FAR)) {
      this.feet = want.map((w) => ({ x: w.x, z: w.z, yaw: w.yaw, y: 0, phi: 0, u: 1, still: 0 }));
      this.on = false;
    }
    const feet = this.feet;
    if (!hold) {
      // Carried by the pose: what was left of the planted spot eases out over a few frames.
      if (this.on) feet.forEach((f, i) => { f.ox = f.x - want[i].x; f.oz = f.z - want[i].z; f.oy = wrap(f.yaw - want[i].yaw); });
      this.on = false;
      const ease = Math.exp(-dt * (spinning ? 24 : 15));
      let left = 0;
      feet.forEach((f, i) => {
        f.ox = (f.ox || 0) * ease;
        f.oz = (f.oz || 0) * ease;
        f.oy = (f.oy || 0) * ease;
        f.x = want[i].x + f.ox;
        f.z = want[i].z + f.oz;
        f.yaw = want[i].yaw + f.oy;
        f.y = want[i].y;
        f.phi = want[i].phi;
        left = Math.max(left, Math.hypot(f.ox, f.oz));
      });
      if (left < 0.012) {
        feet.forEach((f) => { f.ox = 0; f.oz = 0; f.oy = 0; });
        m.legL.rotation.y = 0;
        m.legR.rotation.y = 0;
        return;
      }
      this.solve(p, false);
      return;
    }
    if (!this.on) {
      // Coming down out of a stride or a hop: a foot in the air finishes its step.
      this.on = true;
      const landing = feet[0].y > 0.02 && feet[1].y > 0.02;
      feet.forEach((f) => {
        f.still = 0;
        if (landing) this.lift(f, 0.045, f.y, 0);
        else if (f.y > 0.02 || Math.abs(f.phi) > 0.25) this.lift(f, 0.13, Math.max(f.y, 0.02));
        else f.u = 1;
      });
    }
    const err = feet.map((f, i) => Math.hypot(want[i].x - f.x, want[i].z - f.z));
    for (let i = 0; i < 2; i++) {
      const f = feet[i];
      const w = want[i];
      if (f.u < 1) {
        // A step already under way when a blow is coming hurries to be down in time for it.
        const left = pace.to > 0.03 ? Math.min((1 - f.u) * f.dur, pace.to) : (1 - f.u) * f.dur;
        f.u = Math.min(1, f.u + (1 - f.u) * dt / Math.max(dt, left));
        const e = smooth(f.u);
        f.x = f.fx + (w.x - f.fx) * e;
        f.z = f.fz + (w.z - f.fz) * e;
        f.yaw = f.fyaw + wrap(w.yaw - f.fyaw) * e;
        const arc = Math.sin(Math.PI * f.u);
        f.y = f.fy * (1 - f.u) * (1 - f.u) + f.up * arc;
        // Peeled off heel first, set down heel first.
        f.phi = f.fphi * (1 - f.u) * (1 - f.u) + (f.u < 0.5 ? 0.5 : -0.22) * Math.abs(Math.sin(Math.PI * 2 * f.u)) * clamp(f.up / 0.06, 0, 1);
        f.still = 0;
      } else {
        f.y = 0;
        f.phi = 0;
        f.still += dt;
        const twist = wrap(f.yaw - w.yaw);
        if (Math.abs(twist) > TWIST) f.yaw = w.yaw + Math.sign(twist) * TWIST;
      }
    }
    // The foot furthest from where it should stand steps first; the other waits until that one is down.
    const first = err[0] >= err[1] ? 0 : 1;
    for (const i of [first, 1 - first]) {
      const f = feet[i];
      const other = feet[1 - i];
      if (f.u < 1) continue;
      const late = !pace.quick && f.still > 0.3 && other.still > 0.12;
      let least = late ? 0.055 : 0.075; // breathing alone never moves a foot
      if (pace.quick) {
        // A fighter steps into the blow, timed to land with it, and does not shuffle back in the middle of a swing:
        // the feet are left behind by the body or reach ahead of it.
        const back = (f.x - want[i].x) * Math.sin(face) + (f.z - want[i].z) * Math.cos(face) > 0;
        least = back ? 0.28 : pace.to > 0.19 ? 0.16 : 0.055;
      }
      const need = err[i] > least || (late && Math.abs(wrap(f.yaw - want[i].yaw)) > 0.3);
      if (!need || (other.u < 0.8 && err[i] < 0.34)) continue;
      const time = pace.to > 0.05 ? clamp(pace.to, 0.075, 0.17) : pace.quick ? 0.15 : 0.2;
      this.lift(f, time, 0, 0.022 + 0.14 * Math.min(0.4, err[i]));
    }
    this.solve(p, true);
  }

  lift(f, dur, fy, up = 0.012) {
    f.fx = f.x;
    f.fz = f.z;
    f.fyaw = f.yaw;
    f.fy = fy;
    f.fphi = f.phi;
    f.up = up;
    f.dur = dur;
    f.u = 0;
  }

  /** Bend the legs to the feet. planted: the heel may rise and the hips sink so both stay down. */
  solve(p, planted) {
    const m = p.model;
    const feet = this.feet;
    const face = p.yaw + p.pivot.rotation.y;
    const hipYaw = face + m.hip.rotation.y;
    const roll = p.pivot.rotation.z + m.hip.rotation.z;
    const at = [new THREE.Vector3(), new THREE.Vector3()];
    const phi = [feet[0].phi, feet[1].phi];
    let sink = 0;
    const place = (i) => {
      const f = feet[i];
      const o = overBall(footBox(m, i ? 1 : -1), phi[i]);
      return at[i].set(f.x + Math.sin(f.yaw) * o.z, p.pos.y + f.y + o.y, f.z + Math.cos(f.yaw) * o.z);
    };
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const box = footBox(m, side);
      const leg = i ? m.legR : m.legL;
      const long = (box.thigh + box.shin) * 0.996;
      J.copy(leg.position).applyMatrix4(HIP);
      place(i);
      if (!planted) continue;
      const back = (J.x - at[i].x) * Math.sin(face) + (J.z - at[i].z) * Math.cos(face) > 0;
      const most = back ? HEEL_BACK : HEEL_FRONT;
      // Up on the ball just as far as the leg needs to reach.
      for (let n = 0; n < 12 && phi[i] < most && J.distanceTo(at[i]) > long; n++) {
        phi[i] = Math.min(most, phi[i] + 0.08);
        place(i);
      }
      const flat = Math.hypot(J.x - at[i].x, J.z - at[i].z);
      const high = at[i].y + Math.sqrt(Math.max(0, long * long - flat * flat));
      sink = Math.max(sink, J.y - high);
    }
    if (sink > 0) {
      m.hip.position.y -= Math.min(SINK, sink);
      hipMatrix(p);
    }
    INV.copy(HIP).invert();
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const lean = reach(m, side, at[i], feet[i].yaw, phi[i], hipYaw, roll);
      if (!planted) continue;
      // A knee far ahead of its foot pulls the heel up; the ball stays where it is.
      const up = clamp((lean - ANKLE_GIVE) * 0.8, 0, HEEL_BACK);
      if (up > phi[i] + 0.01) {
        phi[i] = up;
        reach(m, side, place(i), feet[i].yaw, phi[i], hipYaw, roll);
      }
      // Dragged rather than torn off: a foot the leg cannot reach comes along under it.
      J.copy(i ? m.legR.position : m.legL.position).applyMatrix4(HIP);
      const box = footBox(m, side);
      const long = box.thigh + box.shin;
      const flat = Math.hypot(J.x - at[i].x, J.z - at[i].z);
      const most = Math.sqrt(Math.max(0.01, long * long - (J.y - at[i].y) ** 2));
      if (flat > most) {
        feet[i].x += (J.x - at[i].x) * (1 - most / flat);
        feet[i].z += (J.z - at[i].z) * (1 - most / flat);
      }
    }
  }
}
