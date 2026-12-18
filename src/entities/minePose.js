/**
 * The mining stroke, keyed over one swing (u from 0 to 1, the pick meets the ore at STRIKE_AT).
 * Both hands stay on the haft (the left hand is pinned to it by the support grip, see Player.armRig).
 *
 * Swings alternate:
 *  - lift  (swoop = 0): the pick is drawn straight up from the ore and over the right shoulder, then slammed down.
 *  - swoop (swoop = 1): the pick drops from the ore, swings down and back along the right side, comes up that side
 *    and over the right shoulder, then is slammed down.
 * Both start and end with the pick on the ore, so one flows into the next.
 *
 * Signs follow the hunter rig: armR negative raises the arm forward and up; armRz negative swings the right arm
 * out to the side; torsoYaw negative turns the shoulders to the hunter's right; lean positive bends forward.
 */
import { STRIKE_AT } from '../systems/gatherFx.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t * t * (3 - 2 * t);

/** The hands on the ore: bent over the rock, arms out in front, pick head down. */
export const ON_ORE = { armR: -0.62, armRz: 0.06, eR: 0.38, wp: 0.35, torsoYaw: 0.1, lean: 0.52, crouch: 0.13, headPitch: 0.24, legL: 0.8, legR: -0.5 };
/** Over the right shoulder: hands up by the right ear, elbows bent, pick head hanging behind the shoulder. */
export const OVER_SHOULDER = { armR: -2.55, armRz: -0.32, eR: 1.45, wp: -0.2, torsoYaw: -0.42, lean: -0.14, crouch: 0.03, headPitch: -0.05, legL: 0.45, legR: -0.25 };
/** The bottom of the swoop: the pick swung down and back past the right hip, arm out to the side. */
const LOW_BACK = { armR: 0.38, armRz: -0.62, eR: 0.22, wp: 0.15, torsoYaw: -0.5, lean: 0.24, crouch: 0.09, headPitch: 0.12, legL: 0.6, legR: -0.4 };
/** Rising up the right side, the arm out wide so the pick head circles clear of the body. */
const SIDE_HIGH = { armR: -1.4, armRz: -1.15, eR: 0.7, wp: 0.0, torsoYaw: -0.52, lean: 0.04, crouch: 0.05, headPitch: 0.02, legL: 0.5, legR: -0.3 };

const KEYS = Object.keys(ON_ORE);

function mix(a, b, t) {
  const out = {};
  for (const k of KEYS) out[k] = lerp(a[k], b[k], t);
  return out;
}

/** When the wind-up is complete and the slam begins. */
export const RAISED_AT = 0.4;

/** The pose for one moment of the swing. */
export function minePose(u, swoop = 0) {
  u = ((Number(u) || 0) % 1 + 1) % 1;
  let pose;
  if (u < RAISED_AT) {
    if (!swoop) {
      // Lift: draw the pick straight up off the ore and over the right shoulder.
      pose = mix(ON_ORE, OVER_SHOULDER, ease(u / RAISED_AT));
    } else if (u < 0.17) {
      // Swoop: let the pick fall away from the ore, down and back along the right side.
      pose = mix(ON_ORE, LOW_BACK, ease(u / 0.17));
    } else if (u < 0.29) {
      // ...and up that side, arm out wide...
      pose = mix(LOW_BACK, SIDE_HIGH, ease((u - 0.17) / 0.12));
    } else {
      // ...and in over the right shoulder.
      pose = mix(SIDE_HIGH, OVER_SHOULDER, ease((u - 0.29) / (RAISED_AT - 0.29)));
    }
  } else if (u < STRIKE_AT) {
    // The slam: accelerating all the way down onto the ore.
    const k = clamp01((u - RAISED_AT) / (STRIKE_AT - RAISED_AT));
    pose = mix(OVER_SHOULDER, ON_ORE, k * k);
  } else {
    // Bite, then work the pick free: a short pry back and a settle, ready for the next swing.
    const k = clamp01((u - STRIKE_AT) / (1 - STRIKE_AT));
    const pry = Math.sin(clamp01(k / 0.7) * Math.PI);
    pose = { ...ON_ORE };
    pose.armR = ON_ORE.armR - 0.22 * pry;
    pose.eR = ON_ORE.eR + 0.12 * pry;
    pose.wp = ON_ORE.wp - 0.25 * pry;
    pose.lean = ON_ORE.lean - 0.1 * pry;
  }
  return pose;
}
