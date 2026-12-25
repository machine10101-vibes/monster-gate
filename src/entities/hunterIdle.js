/**
 * A hunter standing at rest, alive: breathing, shifting weight from leg to leg, soft knees and elbows,
 * and a head that looks around, glances at the camera and down at the weapon, with the odd fidget.
 * Used by the character select and create screens, where hunters stand still for a long time.
 *
 * Angles follow the rig: a negative hip angle reaches forward, a positive knee bends; an arm angle
 * is the forearm's swing (negative forward) and its elbow flex is added at the shoulder and taken
 * off at the elbow; a positive head pitch looks down, a positive head yaw turns toward the right hand.
 */
import { RELAXED_ELBOW } from './hunterElbows.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (rate, dt) => 1 - Math.exp(-rate * dt);

/** A small seeded random source, so each hunter keeps its own rhythm. */
function rng(seed) {
  let s = (Math.floor(seed * 2654435761) >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const FIDGETS = ['shoulders', 'neck', 'heft', 'hands'];

export class IdleLife {
  constructor(seed = Math.random()) {
    this.rand = rng(seed + 0.1234);
    this.phase = this.rand() * 6.28;
    // Weight: +1 on the left leg, -1 on the right.
    this.weight = this.rand() < 0.5 ? 0.7 : -0.7;
    this.weightTo = this.weight;
    this.weightT = 2 + this.rand() * 3;
    // Gaze, eased toward a target that changes every second or few.
    this.yaw = 0;
    this.pitch = 0;
    this.yawTo = 0;
    this.pitchTo = 0;
    this.lookT = 0.5 + this.rand() * 1.5;
    this.look = 'camera';
    // A fidget plays out over `fidgetDur` seconds, then waits for the next.
    this.fidget = null;
    this.fidgetT = 0;
    this.fidgetDur = 1;
    this.fidgetWait = 3 + this.rand() * 4;
    this.pose = {};
  }

  /** Pick where to look next. `camYaw`/`camPitch` point at the camera in the hunter's own frame, if in view. */
  nextLook(camYaw, camPitch, drawn) {
    const r = this.rand();
    const canSeeCamera = camYaw != null && Math.abs(camYaw) < 0.85;
    if (canSeeCamera && r < 0.38) {
      this.look = 'camera';
      this.yawTo = camYaw;
      this.pitchTo = camPitch;
      this.lookT = 1.6 + this.rand() * 2.4;
    } else if (drawn && r < 0.55) {
      this.look = 'weapon';
      this.yawTo = 0.38 + this.rand() * 0.15;
      this.pitchTo = 0.32 + this.rand() * 0.12;
      this.lookT = 0.9 + this.rand() * 0.9;
    } else if (r < 0.66) {
      this.look = 'down';
      this.yawTo = (this.rand() - 0.5) * 0.4;
      this.pitchTo = 0.28 + this.rand() * 0.12;
      this.lookT = 0.7 + this.rand() * 0.8;
    } else {
      this.look = 'around';
      const side = this.rand() < 0.5 ? -1 : 1;
      this.yawTo = side * (0.25 + this.rand() * 0.45);
      this.pitchTo = (this.rand() - 0.6) * 0.3;
      this.lookT = 1 + this.rand() * 2.2;
    }
  }

  /**
   * Advance the idle and return its pose.
   * @param dt     seconds since the last frame
   * @param t      time in seconds
   * @param drawn  whether the weapon is out in the right hand
   * @param camYaw, camPitch  direction to the camera in the hunter's frame (null when unknown)
   */
  update(dt, t, drawn, camYaw = null, camPitch = 0) {
    dt = clamp(dt, 0, 0.1);
    const p = this.pose;
    // Breathing: a slow rise and fall of the chest and shoulders.
    const breath = Math.sin(t * 1.55 + this.phase);
    // Weight moves to the other leg every few seconds, eased like a real shift.
    this.weightT -= dt;
    if (this.weightT <= 0) {
      this.weightTo = this.weightTo > 0 ? -(0.55 + this.rand() * 0.45) : 0.55 + this.rand() * 0.45;
      if (this.rand() < 0.2) this.weightTo *= 0.3; // now and then stand square
      this.weightT = 3.5 + this.rand() * 4.5;
    }
    this.weight += (this.weightTo - this.weight) * smooth(1.8, dt);
    const w = this.weight;
    const onLeft = Math.max(0, w);
    const onRight = Math.max(0, -w);
    // Gaze.
    this.lookT -= dt;
    if (this.lookT <= 0) this.nextLook(camYaw, camPitch, drawn);
    if (this.look === 'camera' && camYaw != null) {
      this.yawTo = clamp(camYaw, -0.8, 0.8);
      this.pitchTo = clamp(camPitch, -0.3, 0.3);
    }
    // The head turns quickly then settles, as a glance does.
    this.yaw += (this.yawTo - this.yaw) * smooth(5.5, dt);
    this.pitch += (this.pitchTo - this.pitch) * smooth(5, dt);
    // Fidgets.
    let fid = 0;
    if (this.fidget) {
      this.fidgetT += dt;
      const u = this.fidgetT / this.fidgetDur;
      if (u >= 1) {
        this.fidget = null;
        this.fidgetWait = 3.5 + this.rand() * 5;
      } else fid = Math.sin(Math.PI * u);
    } else {
      this.fidgetWait -= dt;
      if (this.fidgetWait <= 0) {
        const pool = drawn ? FIDGETS : FIDGETS.filter((f) => f !== 'heft');
        this.fidget = pool[Math.floor(this.rand() * pool.length)];
        this.fidgetT = 0;
        this.fidgetDur = this.fidget === 'neck' ? 1.6 : 1.1;
      }
    }
    const f = this.fidget;
    const fs = f === 'shoulders' ? fid : 0;
    const fn = f === 'neck' ? Math.sin(Math.PI * 2 * (this.fidgetT / this.fidgetDur)) * fid : 0;
    const fh = f === 'heft' ? fid : 0;
    const fd = f === 'hands' ? fid : 0;

    // Legs: the weight-bearing leg nearly straight (never locked), the other knee eased and a little forward.
    p.legL = -0.03 - onRight * 0.17;
    p.legR = -0.03 - onLeft * 0.17;
    p.kneeL = 0.1 + onRight * 0.34;
    p.kneeR = 0.1 + onLeft * 0.34;
    // The relaxed foot rests on the ball, its heel lifting a little.
    p.heelL = onRight * 0.12;
    p.heelR = onLeft * 0.12;
    // Pelvis: slides over the standing leg and drops toward the relaxed one; the chest counters it.
    p.hipX = w * 0.036;
    p.hipZ = -w * 0.06;
    p.hipYaw = w * 0.04;
    p.chestZ = w * 0.07;
    p.chestX = -breath * 0.018 - fs * 0.06;
    p.chestYaw = this.yaw * 0.18 - p.hipYaw;
    // Head: the gaze, less what the chest already turned; a neck stretch tilts it side to side.
    p.headYaw = this.yaw * 0.82;
    p.headPitch = this.pitch + breath * 0.01;
    p.headRoll = fn * 0.22 - w * 0.03;
    // Arms: soft elbows that breathe. The weapon forearm points forward with the elbow tucked; it
    // hefts the weapon now and then. Shoulders rise with the breath and roll in a shoulder fidget.
    const lift = breath * 0.025 + fs * 0.1;
    if (drawn) {
      p.armR = -0.78 + breath * 0.03 - fh * 0.32;
      p.elbowR = 0.62 + breath * 0.04 + fh * 0.35;
      p.wristR = -0.08 + breath * 0.03 - fh * 0.25;
    } else {
      p.armR = -0.2 + breath * 0.03 - onLeft * 0.05 - fd * 0.35;
      p.elbowR = RELAXED_ELBOW + 0.04 + breath * 0.04 + fd * 0.6;
      p.wristR = Math.sin(t * 1.3 + this.phase + 1) * 0.06 - fd * 0.3;
    }
    p.armL = -0.18 - breath * 0.03 - onRight * 0.05 - fd * 0.35;
    p.elbowL = RELAXED_ELBOW + 0.02 - breath * 0.04 + fd * 0.6;
    p.wristL = Math.sin(t * 1.3 + this.phase) * 0.06 - 0.05 - fd * 0.3;
    // How far the shoulders are rolled up in a shoulder fidget, for a rig that lifts them itself.
    p.shrug = fs;
    p.armRz = 0.07 + lift;
    p.armLz = -0.07 - lift;
    return p;
  }
}
