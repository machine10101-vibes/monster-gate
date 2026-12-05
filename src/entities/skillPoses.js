import { SKILLS } from '../data/skills.js';
/**
 * Keyed body animations for class skills.
 *
 * Each pose is a short timeline (`dur` seconds of visual time; gameplay timing
 * is unchanged) of keys at normalised time u in [0, 1]. A key sets any of:
 *
 *   armR armL      shoulder pitch (negative raises forward / overhead)
 *   armRz armLz    shoulder spread (armRz > 0 and armLz < 0 swing the arms out)
 *   eR eL          elbow bend (0 straight, ~2.4 fully folded)
 *   lean           spine pitch (positive leans forward)
 *   yaw            torso twist
 *   tilt           side bend
 *   crouch         hip drop (knees follow)
 *   legL legR      hip pitch (negative steps forward)
 *   head headYaw   head pitch / turn
 *   hop            lift of the whole body
 *   spin           whole-body turn in radians (for spinning skills)
 *   lv             0..1 the held weapon leaves the wrist and aims in the hunter's own frame:
 *   wp wy wr       its pitch (0 level down the line of fire, + dips the tip, -1.57 straight up), turn to the
 *                  side and roll while it does
 *   two            0..1 support hand pinned to a war staff's second grip
 *
 * The action lands in the first ~0.1 of the timeline so the body agrees with
 * the effect, which fires on the press. The tail follows through and the pose
 * hands back to normal movement over the last quarter.
 */

const TAU = Math.PI * 2;

/** Ready stance most poses settle through before handing back. */
const SETTLE = { armR: -0.7, armL: -0.4, eR: 0.5, eL: 0.4, lean: 0.06, yaw: 0, crouch: 0.03, legL: 0.25, legR: -0.25, head: 0, wy: 0 };

/** A war staff brought back to the guard in both hands, head up. */
const STAFF_SETTLE = { armR: -0.55, eR: 0.95, lean: 0.04, yaw: 0, crouch: 0.02, legL: 0.2, legR: -0.2, head: 0, lv: 1, wp: -1.2, wy: 0, two: 1 };
/** How far a focus swings to either side in a sweep, and how far apart a volley fans. */
const SWEEP = 1.1;
const FAN = 0.16;

/** A bow draw: bow arm out straight, draw hand at the cheek, side-on. */
const DRAW = { armL: -1.58, eL: 0.06, armLz: 0.05, armR: -1.45, eR: 2.35, armRz: -0.35, yaw: -0.55, lean: 0.04, head: 0.04, headYaw: 0.5, legL: 0.35, legR: -0.35 };
const LOOSE = { armR: -1.25, eR: 1.4, armRz: 0.25 };

export const SKILL_POSES = {
  /* ------------------------------- warrior ------------------------------- */
  shieldbash: {
    dur: 0.62,
    keys: [
      [0, { armL: -1.15, eL: 1.3, yaw: 0.45, lean: -0.05, crouch: 0.07, legL: 0.15, legR: -0.15, armR: -0.6 }],
      [0.13, { armL: -1.72, eL: 0.1, yaw: -0.35, lean: 0.34, crouch: 0.13, legL: -0.6, legR: 0.5, armR: -0.4, head: 0.1 }],
      [0.48, { armL: -1.6, eL: 0.2, yaw: -0.25, lean: 0.24, crouch: 0.1, legL: -0.5, legR: 0.45 }],
      [1, SETTLE],
    ],
  },
  bulwark: {
    dur: 0.85,
    keys: [
      [0, { crouch: 0.05, armL: -1.0, eL: 1.0 }],
      [0.16, { crouch: 0.22, legL: -0.5, legR: 0.45, armL: -1.9, eL: 0.45, armLz: 0.1, yaw: 0.45, lean: 0.16, armR: -0.7, eR: 0.9, head: 0.12 }],
      [0.7, { crouch: 0.2, legL: -0.48, legR: 0.44, armL: -1.85, eL: 0.5, yaw: 0.42, lean: 0.15, head: 0.1 }],
      [1, SETTLE],
    ],
  },
  ironcitadel: {
    dur: 0.95,
    keys: [
      [0, { armR: -1.35, eR: 2.2, armL: -1.25, eL: 2.1, lean: -0.05, crouch: 0.05 }],
      [0.18, { armR: -1.55, eR: 2.35, armL: -1.5, eL: 2.3, lean: -0.22, head: -0.28, crouch: 0.02 }],
      [0.42, { armR: -0.9, eR: 1.1, armRz: 0.75, armL: -0.9, eL: 1.1, armLz: -0.75, crouch: 0.2, legL: -0.45, legR: 0.45, lean: 0.12, head: 0.05 }],
      [0.72, { armR: -0.85, eR: 1.1, armRz: 0.7, armL: -0.85, eL: 1.1, armLz: -0.7, crouch: 0.18, legL: -0.42, legR: 0.42, lean: 0.1 }],
      [1, SETTLE],
    ],
  },
  whirlwind: {
    dur: 0.62,
    keys: [
      [0, { armR: -1.5, eR: 0.15, armRz: 0.9, armL: -1.2, eL: 0.4, armLz: -0.9, crouch: 0.14, lean: 0.12, spin: 0 }],
      [0.7, { armR: -1.45, eR: 0.15, armRz: 0.95, armL: -1.15, eL: 0.4, armLz: -0.95, crouch: 0.16, lean: 0.14, spin: TAU * 2 }],
      [1, { ...SETTLE, spin: TAU * 2 }],
    ],
  },
  bloodstorm: {
    dur: 0.8,
    keys: [
      [0, { armR: -1.6, eR: 0.1, armRz: 1.0, armL: -1.4, eL: 0.2, armLz: -1.0, crouch: 0.18, hop: 0, spin: 0, lean: 0.1 }],
      [0.35, { hop: 0.35, spin: TAU * 1.4, armR: -2.0, armL: -1.8, crouch: 0.05, lean: -0.05 }],
      [0.7, { hop: 0, spin: TAU * 3, armR: -1.3, armL: -1.1, crouch: 0.22, lean: 0.2 }],
      [1, { ...SETTLE, spin: TAU * 3 }],
    ],
  },
  execute: {
    dur: 0.72,
    keys: [
      [0, { armR: -2.85, eR: 0.55, armL: -2.6, eL: 0.6, lean: -0.26, yaw: 0.25, hop: 0.12, head: -0.15 }],
      [0.14, { armR: 0.3, eR: 0.1, armL: 0.12, eL: 0.12, lean: 0.58, yaw: -0.12, crouch: 0.17, legL: -0.65, legR: 0.55, head: 0.28, hop: 0 }],
      [0.48, { armR: 0.25, eR: 0.15, armL: 0.08, eL: 0.15, lean: 0.5, crouch: 0.15, legL: -0.6, legR: 0.5, head: 0.25 }],
      [1, SETTLE],
    ],
  },
  earthquake: {
    dur: 0.95,
    keys: [
      [0, { armR: -2.9, eR: 0.4, armL: -2.9, eL: 0.4, lean: -0.3, hop: 0.25, legL: 0.3, legR: -0.3, head: -0.2 }],
      [0.17, { armR: 0.35, eR: 0.1, armL: 0.3, eL: 0.1, lean: 0.62, crouch: 0.3, legL: -0.72, legR: 0.62, head: 0.32, hop: 0 }],
      [0.55, { armR: 0.3, eR: 0.15, armL: 0.25, eL: 0.15, lean: 0.55, crouch: 0.28, legL: -0.7, legR: 0.6, head: 0.28 }],
      [1, SETTLE],
    ],
  },
  warcry: {
    dur: 0.95,
    keys: [
      [0, { lean: 0.12, armR: -0.9, eR: 1.4, armL: -0.9, eL: 1.4, crouch: 0.05 }],
      [0.14, { lean: -0.32, head: -0.5, armR: 0.2, eR: 1.0, armRz: 0.75, armL: 0.2, eL: 1.0, armLz: -0.75, crouch: 0.14, legL: -0.45, legR: 0.45 }],
      [0.66, { lean: -0.28, head: -0.42, armR: 0.18, eR: 1.05, armRz: 0.7, armL: 0.18, eL: 1.05, armLz: -0.7, crouch: 0.13, legL: -0.42, legR: 0.42 }],
      [1, SETTLE],
    ],
  },

  /* -------------------------------- ranger -------------------------------- */
  callwolf: {
    dur: 0.85,
    keys: [
      [0, { armL: -2.25, eL: 2.4, head: -0.18, lean: -0.05 }],
      [0.3, { armL: -2.3, eL: 2.45, head: -0.22, lean: -0.08 }],
      [0.45, { armL: -1.62, eL: 0.06, yaw: 0.25, lean: 0.1, head: 0.05, legL: -0.3, legR: 0.3 }],
      [0.75, { armL: -1.58, eL: 0.08, yaw: 0.22, lean: 0.08 }],
      [1, SETTLE],
    ],
  },
  packtactics: {
    dur: 0.7,
    keys: [
      [0, { armL: -1.55, eL: 0.2, yaw: -0.5, lean: 0.05 }],
      [0.3, { armL: -1.62, eL: 0.08, yaw: 0.45, lean: 0.14, legL: -0.35, legR: 0.3 }],
      [0.6, { armL: -1.5, eL: 0.12, yaw: 0.35, lean: 0.1 }],
      [1, SETTLE],
    ],
  },
  howl: {
    dur: 1.0,
    keys: [
      [0, { lean: 0.15, head: 0.2, crouch: 0.1 }],
      [0.18, { lean: -0.34, head: -0.62, armR: 0.25, eR: 0.6, armRz: 0.5, armL: 0.25, eL: 0.6, armLz: -0.5, crouch: 0.08 }],
      [0.7, { lean: -0.3, head: -0.58, armR: 0.22, eR: 0.6, armRz: 0.48, armL: 0.22, eL: 0.6, armLz: -0.48 }],
      [1, SETTLE],
    ],
  },
  poisonvolley: {
    dur: 0.62,
    keys: [
      [0, DRAW],
      [0.12, { ...DRAW, ...LOOSE }],
      [0.4, { ...DRAW, ...LOOSE, yaw: -0.4 }],
      [1, SETTLE],
    ],
  },
  aimedshot: {
    dur: 0.75,
    keys: [
      [0, { ...DRAW, eR: 2.45, lean: 0.06 }],
      [0.14, { ...DRAW, ...LOOSE, armRz: 0.45, lean: 0.0 }],
      [0.5, { ...DRAW, ...LOOSE, armRz: 0.4 }],
      [1, SETTLE],
    ],
  },
  plaguearrow: {
    dur: 0.72,
    keys: [
      [0, { ...DRAW, armL: -1.75 }],
      [0.13, { ...DRAW, ...LOOSE, armL: -1.72 }],
      [0.48, { ...DRAW, ...LOOSE, armL: -1.68 }],
      [1, SETTLE],
    ],
  },
  snipe: {
    dur: 0.95,
    keys: [
      [0, { ...DRAW, crouch: 0.26, legL: -0.85, legR: 0.75, lean: 0.12 }],
      [0.16, { ...DRAW, ...LOOSE, crouch: 0.26, legL: -0.85, legR: 0.75, lean: 0.06, armRz: 0.5 }],
      [0.6, { ...DRAW, ...LOOSE, crouch: 0.24, legL: -0.8, legR: 0.7, armRz: 0.45 }],
      [1, SETTLE],
    ],
  },
  markedprey: {
    dur: 0.7,
    keys: [
      [0, { armL: -1.3, eL: 1.0, yaw: 0.2 }],
      [0.15, { armL: -1.66, eL: 0.04, yaw: 0.32, lean: 0.12, head: 0.08, headYaw: -0.15 }],
      [0.6, { armL: -1.62, eL: 0.06, yaw: 0.3, lean: 0.1 }],
      [1, SETTLE],
    ],
  },
  toxiccloud: {
    dur: 0.7,
    keys: [
      [0, { armR: 0.65, eR: 0.35, crouch: 0.12, lean: 0.22, yaw: 0.3, legL: -0.4, legR: 0.35 }],
      [0.15, { armR: -2.15, eR: 0.25, crouch: 0.04, lean: -0.06, yaw: -0.2, legL: -0.45, legR: 0.4 }],
      [0.45, { armR: -1.9, eR: 0.3, lean: 0.0, yaw: -0.15 }],
      [1, SETTLE],
    ],
  },

  /* --------------------------------- mage --------------------------------- */
  /*
   * A mage casts through the focus. The plain timeline is the wand (or bare) hand, the book arm held up beside it;
   * `staff` is the same spell worked with a war staff in both hands. Bolts leave on the thrust or flick, a beat
   * after the press (skillcast.js RELEASE), out of the staff head or wand tip.
   */
  fireball: {
    dur: 0.62,
    keys: [
      [0, { armR: -2.0, eR: 1.5, armRz: 0.15, yaw: 0.45, lean: -0.1, armL: -0.9, eL: 1.3, lv: 0.6, wp: -1.0 }],
      [0.13, { armR: -1.6, eR: 0.04, armRz: 0, yaw: -0.3, lean: 0.24, legL: 0.4, legR: -0.4, armL: -0.6, eL: 1.0, lv: 1, wp: 0 }],
      [0.24, { armR: -1.75, eR: 0.3, wp: -0.35, lean: 0.14 }],
      [0.48, { armR: -1.5, eR: 0.3, yaw: -0.2, lean: 0.12, wp: -0.2, lv: 0.8 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.66,
      keys: [
        [0, { armR: -0.5, eR: 1.15, armRz: 0.1, yaw: 0.5, lean: -0.12, legL: 0.3, legR: -0.12, lv: 1, wp: -0.32, two: 1, head: 0.04 }],
        [0.12, { armR: -1.45, eR: 0.02, yaw: -0.26, lean: 0.26, crouch: 0.05, legL: 0.5, legR: -0.5, wp: 0.03 }],
        [0.22, { armR: -1.3, eR: 0.4, wp: -0.3, lean: 0.12, yaw: -0.18 }],
        [0.5, { armR: -1.0, eR: 0.7, wp: -0.7, lean: 0.06, yaw: -0.08, legL: 0.4, legR: -0.4 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  flamewave: {
    dur: 0.72,
    keys: [
      [0, { armR: -1.3, eR: 0.5, armRz: -0.9, armL: -1.1, eL: 1.4, yaw: -0.7, lean: 0.02, crouch: 0.06, lv: 1, wp: 0.05, wy: SWEEP }],
      [0.3, { armR: -1.45, eR: 0.08, armRz: 0.7, yaw: 0.6, lean: 0.28, crouch: 0.12, legL: 0.5, legR: -0.45, wy: -SWEEP }],
      [0.55, { armR: -1.3, eR: 0.2, armRz: 0.6, yaw: 0.5, lean: 0.2, crouch: 0.1, wy: -SWEEP * 0.8 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.8,
      keys: [
        [0, { armR: -1.15, eR: 0.5, yaw: 0.8, lean: 0.05, crouch: 0.08, lv: 1, wp: 0.08, wy: SWEEP, two: 1, legL: 0.3, legR: -0.3 }],
        [0.3, { armR: -1.3, eR: 0.15, yaw: -0.75, lean: 0.26, crouch: 0.14, wy: -SWEEP, wp: 0.1, legL: 0.5, legR: -0.48 }],
        [0.55, { yaw: -0.6, wy: -SWEEP * 0.8, wp: -0.1, lean: 0.2 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  meteor: {
    dur: 1.0,
    keys: [
      [0, { armR: -2.95, eR: 0.2, armL: -1.2, eL: 1.5, head: -0.45, lean: -0.22, hop: 0.06, lv: 1, wp: -1.6 }],
      [0.38, { armR: -3.0, eR: 0.15, armRz: 0.2, head: -0.5, lean: -0.25, hop: 0.08, wp: -1.75 }],
      [0.55, { armR: -1.35, eR: 0.06, armRz: 0, armL: -0.7, eL: 1.2, lean: 0.36, crouch: 0.14, head: 0.18, legL: 0.5, legR: -0.4, hop: 0, wp: 0.3 }],
      [0.75, { armR: -1.3, eR: 0.1, lean: 0.3, crouch: 0.12, wp: 0.25 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 1.0,
      keys: [
        [0, { armR: -2.3, eR: 0.5, lv: 1, wp: -1.75, two: 1, head: -0.4, lean: -0.2, hop: 0.05 }],
        [0.38, { armR: -2.45, eR: 0.35, wp: -1.9, head: -0.48, lean: -0.24, hop: 0.08 }],
        [0.55, { armR: -1.3, eR: 0.1, wp: 0.3, lean: 0.34, crouch: 0.14, head: 0.15, legL: 0.5, legR: -0.45, hop: 0 }],
        [0.75, { armR: -1.25, eR: 0.15, wp: 0.25, lean: 0.3, crouch: 0.12 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  cataclysm: {
    dur: 1.3,
    keys: [
      [0, { armR: -2.8, eR: 0.3, armRz: 0.4, armL: -1.2, eL: 1.5, head: -0.35, lean: -0.15, lv: 1, wp: -1.3, wy: 0 }],
      [0.2, { armRz: -0.4, wy: -0.5 }],
      [0.4, { armRz: 0.4, wy: 0.5, hop: 0.1 }],
      [0.52, { armR: -3.0, armRz: 0, eR: 0.1, armL: -2.9, eL: 0.2, wy: 0, wp: -1.7, head: -0.5, lean: -0.26 }],
      [0.66, { armR: -1.3, eR: 0.06, armL: -1.3, eL: 0.1, wp: 0.3, lean: 0.38, crouch: 0.16, head: 0.15, legL: 0.55, legR: -0.5, hop: 0 }],
      [0.85, { armR: -1.25, armL: -1.25, lean: 0.32, crouch: 0.14 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 1.3,
      keys: [
        [0, { armR: -2.6, eR: 0.4, lv: 1, wp: -0.15, wy: 0, two: 1, head: -0.3, lean: -0.15 }],
        [0.4, { wy: TAU, wp: -0.2, hop: 0.1 }],
        [0.52, { wy: TAU, armR: -2.4, wp: -1.7, head: -0.45, lean: -0.24 }],
        [0.66, { wy: TAU, armR: -1.3, eR: 0.1, wp: 0.3, lean: 0.36, crouch: 0.16, head: 0.15, legL: 0.55, legR: -0.5, hop: 0 }],
        [0.85, { wy: TAU, armR: -1.25, wp: 0.25, lean: 0.3, crouch: 0.14 }],
        [1, { ...STAFF_SETTLE, wy: TAU }],
      ],
    },
  },
  inferno: {
    dur: 0.95,
    keys: [
      [0, { crouch: 0.3, lean: 0.32, head: 0.25, armR: -0.5, eR: 0.9, armL: -0.5, eL: 0.9, legL: 0.5, legR: -0.5, lv: 1, wp: 0.6 }],
      [0.14, { crouch: 0, lean: -0.22, head: -0.4, hop: 0.12, armR: -2.7, eR: 0.15, armRz: 0.5, armL: -2.7, eL: 0.15, armLz: -0.5, wp: -1.6 }],
      [0.6, { lean: -0.18, head: -0.35, hop: 0, armR: -2.6, armRz: 0.6, armL: -2.6, armLz: -0.6 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.95,
      keys: [
        [0, { armR: -0.8, eR: 0.6, lv: 1, wp: -1.45, two: 1, crouch: 0.3, lean: 0.3, head: 0.25, legL: 0.5, legR: -0.5 }],
        [0.14, { armR: -2.3, eR: 0.3, wp: -1.6, crouch: 0, lean: -0.2, head: -0.4, hop: 0.12 }],
        [0.6, { armR: -2.2, eR: 0.35, wp: -1.6, lean: -0.16, head: -0.35, hop: 0 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  frostbolt: {
    dur: 0.62,
    keys: [
      [0, { armR: -1.15, armRz: -0.95, eR: 0.55, yaw: -0.6, lean: -0.04, armL: -0.9, eL: 1.3, lv: 1, wp: -0.15, wy: 0.9 }],
      [0.13, { armR: -1.55, armRz: 0.12, eR: 0.02, yaw: 0.22, lean: 0.16, legL: 0.32, legR: -0.38, wp: 0, wy: 0 }],
      [0.3, { armRz: 0.3, yaw: 0.3, wy: -0.2, wp: -0.15 }],
      [0.5, { armR: -1.4, armRz: 0.2, eR: 0.25, yaw: 0.2, lean: 0.1, lv: 0.8 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.66,
      keys: [
        [0, { armR: -1.0, eR: 0.8, armRz: -0.4, yaw: 0.75, lean: -0.05, lv: 1, wp: -0.15, wy: 0.95, two: 1, legL: 0.25, legR: -0.15 }],
        [0.13, { armR: -1.38, eR: 0.05, armRz: 0, yaw: -0.3, lean: 0.2, wp: 0.03, wy: 0, legL: 0.42, legR: -0.42 }],
        [0.3, { yaw: -0.42, wy: -0.25, wp: -0.1, armR: -1.3, eR: 0.2 }],
        [0.55, { yaw: -0.2, wy: -0.1, wp: -0.6, armR: -1.0, eR: 0.6 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  icenova: {
    dur: 0.85,
    keys: [
      [0, { crouch: 0.26, armR: -1.2, eR: 2.1, armL: -1.2, eL: 2.1, lean: 0.32, head: 0.2, lv: 1, wp: -1.2 }],
      [0.14, { crouch: 0.04, armR: -1.95, eR: 0.08, armRz: 1.1, armL: -1.95, eL: 0.08, armLz: -1.1, lean: -0.16, head: -0.22, hop: 0.12, wp: -1.5 }],
      [0.55, { crouch: 0.05, armR: -1.85, eR: 0.12, armRz: 1.0, armL: -1.85, eL: 0.12, armLz: -1.0, lean: -0.12, hop: 0 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.9,
      keys: [
        [0, { armR: -1.2, eR: 0.4, lv: 1, wp: 0.05, wy: 0, two: 1, crouch: 0.16, lean: 0.14, spin: 0, legL: 0.35, legR: -0.35 }],
        [0.32, { spin: TAU, crouch: 0.12, lean: 0.1, wp: 0.1 }],
        [0.44, { armR: -0.9, eR: 0.6, wp: -1.45, crouch: 0.22, lean: 0.18, spin: TAU, legL: 0.5, legR: -0.45 }],
        [0.7, { armR: -0.9, eR: 0.6, wp: -1.45, crouch: 0.2, lean: 0.16, spin: TAU }],
        [1, { ...STAFF_SETTLE, spin: TAU }],
      ],
    },
  },
  absolutezero: {
    dur: 1.3,
    keys: [
      [0, { crouch: 0.22, lean: 0.24, head: 0.25, armR: -1.3, eR: 2.2, armRz: -0.3, armL: -1.3, eL: 2.2, armLz: 0.3, lv: 1, wp: -1.3 }],
      [0.14, { crouch: 0, lean: -0.24, head: -0.45, hop: 0.25, armR: -2.2, eR: 0.1, armRz: 1.2, armL: -2.2, eL: 0.1, armLz: -1.2, wp: -1.57 }],
      [0.5, { hop: 0.3, lean: -0.26, armR: -2.3, armRz: 1.25, armL: -2.3, armLz: -1.25 }],
      [0.68, { hop: 0, crouch: 0.28, lean: 0.28, head: 0.2, armR: -0.6, eR: 0.3, armRz: 0.5, armL: -0.6, eL: 0.3, armLz: -0.5, legL: 0.55, legR: -0.5, wp: -1.2 }],
      [0.85, { crouch: 0.24, lean: 0.24 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 1.3,
      keys: [
        [0, { armR: -1.2, eR: 0.8, lv: 1, wp: -1.45, two: 1, crouch: 0.2, lean: 0.2, head: 0.2 }],
        [0.14, { armR: -2.6, eR: 0.3, wp: -1.57, crouch: 0, lean: -0.22, head: -0.45, hop: 0.25 }],
        [0.5, { armR: -2.65, hop: 0.3, lean: -0.24, head: -0.48 }],
        [0.68, { hop: 0, armR: -0.85, eR: 0.5, wp: -1.5, crouch: 0.28, lean: 0.28, head: 0.2, legL: 0.55, legR: -0.5 }],
        [0.85, { crouch: 0.24, lean: 0.24 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  blizzard: {
    dur: 1.1,
    keys: [
      [0, { armR: -2.7, eR: 0.3, armRz: 0.4, armL: -1.1, eL: 1.5, head: -0.3, lean: -0.12, lv: 1, wp: -1.2, wy: 0.5 }],
      [0.25, { armRz: -0.4, wy: -0.5, wp: -1.3 }],
      [0.5, { armRz: 0.4, wy: 0.5, wp: -1.2 }],
      [0.72, { armR: -2.2, armRz: 0, wy: 0, wp: -0.9, head: -0.15 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 1.1,
      keys: [
        [0, { armR: -1.9, eR: 0.4, lv: 1, wp: -1.0, wy: 0.5, two: 1, head: -0.3, lean: -0.12 }],
        [0.25, { wy: -0.5, wp: -1.2 }],
        [0.5, { wy: 0.5, wp: -1.0 }],
        [0.72, { wy: 0, wp: -0.8, armR: -1.7, head: -0.15 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  glacier: {
    dur: 0.85,
    keys: [
      [0, { crouch: 0.24, lean: 0.34, head: 0.2, armR: -0.5, eR: 0.3, armL: -0.5, eL: 0.3, legL: 0.5, legR: -0.5, lv: 1, wp: 0.7 }],
      [0.15, { crouch: 0.04, lean: -0.1, head: -0.1, hop: 0.08, armR: -2.1, eR: 0.5, armL: -2.1, eL: 0.5, wp: -0.9 }],
      [0.5, { armR: -2.0, eR: 0.55, armL: -2.0, eL: 0.55, lean: -0.06, hop: 0, wp: -1.0 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.85,
      keys: [
        [0, { armR: -0.7, eR: 0.3, lv: 1, wp: 0.75, two: 1, crouch: 0.24, lean: 0.34, legL: 0.5, legR: -0.5, head: 0.2 }],
        [0.15, { armR: -1.7, eR: 0.3, wp: -0.95, crouch: 0.04, lean: -0.1, head: -0.1, hop: 0.08 }],
        [0.5, { armR: -1.6, eR: 0.35, wp: -1.05, lean: -0.06, hop: 0 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  spark: {
    dur: 0.5,
    keys: [
      [0, { armR: -1.25, eR: 1.3, yaw: 0.3, armL: -0.8, eL: 1.3, lv: 1, wp: -0.7 }],
      [0.12, { armR: -1.6, eR: 0.04, yaw: -0.22, lean: 0.12, wp: 0 }],
      [0.4, { armR: -1.55, eR: 0.15, yaw: -0.18, lean: 0.1, wp: -0.2 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.46,
      keys: [
        [0, { armR: -0.85, eR: 1.2, lv: 1, wp: -0.7, two: 1, yaw: 0.2 }],
        [0.13, { armR: -1.4, eR: 0.2, wp: -0.02, lean: 0.1, yaw: -0.14 }],
        [0.3, { armR: -1.25, eR: 0.5, wp: -0.35 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  arcanemissiles: {
    dur: 0.75,
    keys: [
      [0, { armR: -1.3, eR: 1.3, armL: -0.9, eL: 1.3, yaw: 0.2, lv: 1, wp: -0.6, wy: 0.2 }],
      [0.09, { armR: -1.6, eR: 0.05, wp: 0, wy: FAN, lean: 0.1, yaw: -0.1 }],
      [0.165, { armR: -1.4, eR: 0.9, wp: -0.4 }],
      [0.24, { armR: -1.6, eR: 0.05, wp: 0, wy: -FAN, lean: 0.12 }],
      [0.315, { armR: -1.4, eR: 0.9, wp: -0.4 }],
      [0.39, { armR: -1.62, eR: 0.02, wp: 0, wy: 0, lean: 0.16, legL: 0.35, legR: -0.35 }],
      [0.55, { armR: -1.7, eR: 0.3, wp: -0.4, lean: 0.08 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.75,
      keys: [
        [0, { armR: -0.9, eR: 1.1, lv: 1, wp: -0.5, two: 1, wy: 0.2, yaw: 0.2 }],
        [0.09, { armR: -1.42, eR: 0.08, wp: 0, wy: FAN, lean: 0.12, yaw: -0.1 }],
        [0.165, { armR: -1.05, eR: 0.75, wp: -0.3 }],
        [0.24, { armR: -1.42, eR: 0.08, wp: 0, wy: -FAN, lean: 0.14 }],
        [0.315, { armR: -1.05, eR: 0.75, wp: -0.3 }],
        [0.39, { armR: -1.45, eR: 0.04, wp: 0.02, wy: 0, lean: 0.2, legL: 0.45, legR: -0.45 }],
        [0.55, { armR: -1.25, eR: 0.45, wp: -0.4, lean: 0.1 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  chainlightning: {
    dur: 0.8,
    keys: [
      [0, { armR: -1.62, eR: 0.06, armL: -0.9, eL: 1.3, yaw: 0.62, lean: 0.12, legL: 0.4, legR: -0.3, lv: 1, wp: 0, wy: 0.5 }],
      [0.45, { armR: -1.62, eR: 0.06, yaw: -0.52, lean: 0.16, legL: 0.4, legR: -0.3, wy: -0.5 }],
      [0.65, { armR: -1.55, eR: 0.12, yaw: -0.45, lean: 0.12, wy: -0.4 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.8,
      keys: [
        [0, { armR: -1.4, eR: 0.1, lv: 1, wp: 0, wy: 0.55, two: 1, yaw: 0.4, lean: 0.14, legL: 0.4, legR: -0.4, crouch: 0.06 }],
        [0.45, { wy: -0.5, yaw: -0.4, lean: 0.18 }],
        [0.65, { wy: -0.4, armR: -1.25, eR: 0.3, wp: -0.3 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  stormcall: {
    dur: 0.85,
    keys: [
      [0, { armR: -1.4, eR: 1.4, armL: -0.6, eL: 0.8, crouch: 0.1, lv: 1, wp: -1.2 }],
      [0.12, { armR: -3.0, eR: 0.05, armL: -0.5, eL: 0.3, armLz: -0.6, head: -0.45, lean: -0.2, hop: 0.06, crouch: 0, wp: -1.57 }],
      [0.6, { armR: -2.95, eR: 0.08, head: -0.4, lean: -0.18, hop: 0 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.85,
      keys: [
        [0, { armR: -1.2, eR: 0.9, lv: 1, wp: -1.3, two: 1, crouch: 0.1 }],
        [0.12, { armR: -2.5, eR: 0.25, wp: -1.57, head: -0.45, lean: -0.2, hop: 0.06, crouch: 0 }],
        [0.6, { armR: -2.45, eR: 0.3, head: -0.4, lean: -0.18, hop: 0 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  tempest: {
    dur: 1.15,
    keys: [
      [0, { armR: -3.0, eR: 0.05, armL: -3.0, eL: 0.05, head: -0.4, lean: -0.18, hop: 0.1, spin: 0, lv: 1, wp: -1.57 }],
      [0.45, { spin: TAU, hop: 0.3, armRz: 0.5, armLz: -0.5 }],
      [0.6, { spin: TAU, hop: 0, armR: -0.6, eR: 0.3, armRz: 0.4, armL: -0.6, eL: 0.3, armLz: -0.4, crouch: 0.26, lean: 0.26, head: 0.15, legL: 0.55, legR: -0.5, wp: -1.2 }],
      [0.82, { spin: TAU, crouch: 0.22, lean: 0.22 }],
      [1, { ...SETTLE, spin: TAU }],
    ],
    staff: {
      dur: 1.15,
      keys: [
        [0, { armR: -2.5, eR: 0.25, lv: 1, wp: -1.57, two: 1, head: -0.4, lean: -0.18, hop: 0.1, spin: 0 }],
        [0.45, { spin: TAU, hop: 0.3, armR: -2.6 }],
        [0.6, { spin: TAU, hop: 0, armR: -0.9, eR: 0.5, wp: -1.5, crouch: 0.26, lean: 0.26, head: 0.15, legL: 0.55, legR: -0.5 }],
        [0.82, { spin: TAU, crouch: 0.22, lean: 0.22 }],
        [1, { ...STAFF_SETTLE, spin: TAU }],
      ],
    },
  },
  thunderclap: {
    dur: 0.85,
    keys: [
      [0, { armR: -2.85, eR: 0.5, armRz: -0.25, armL: -2.85, eL: 0.5, armLz: 0.25, head: -0.35, lean: -0.15, hop: 0.1, lv: 1, wp: -1.5 }],
      [0.13, { armR: -0.55, eR: 0.15, armL: -0.55, eL: 0.15, crouch: 0.26, lean: 0.34, legL: -0.6, legR: 0.55, head: 0.25, hop: 0, wp: 0.9 }],
      [0.5, { armR: -0.5, eR: 0.2, armL: -0.5, eL: 0.2, crouch: 0.24, lean: 0.3, legL: -0.58, legR: 0.52 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.85,
      keys: [
        [0, { armR: -2.4, eR: 0.4, lv: 1, wp: -1.5, two: 1, hop: 0.22, head: -0.3, lean: -0.14, legL: -0.3, legR: 0.3 }],
        [0.14, { armR: -0.8, eR: 0.5, wp: -1.5, hop: 0, crouch: 0.28, lean: 0.3, legL: 0.6, legR: -0.55, head: 0.2 }],
        [0.5, { armR: -0.8, eR: 0.5, crouch: 0.25, lean: 0.27 }],
        [1, STAFF_SETTLE],
      ],
    },
  },
  blink: {
    dur: 0.5,
    keys: [
      [0, { crouch: 0.3, lean: 0.36, head: 0.2, armR: 0.5, eR: 0.3, armL: 0.5, eL: 0.3, legL: 0.5, legR: -0.5, lv: 1, wp: -0.6 }],
      [0.35, { crouch: 0.05, lean: 0.02, head: 0, armR: -0.5, eR: 0.5, armL: -0.3, eL: 0.4, wp: -1.0 }],
      [1, SETTLE],
    ],
    staff: {
      dur: 0.5,
      keys: [
        [0, { crouch: 0.3, lean: 0.35, armR: -0.6, eR: 1.1, lv: 1, wp: -0.9, two: 1, legL: 0.5, legR: -0.5, head: 0.2 }],
        [0.35, { crouch: 0.05, lean: 0.02, wp: -1.3, head: 0 }],
        [1, STAFF_SETTLE],
      ],
    },
  },

  /* ------------------------------- paladin ------------------------------- */
  layhands: {
    dur: 1.0,
    keys: [
      [0, { armR: -1.4, eR: 1.6, armL: -1.4, eL: 1.6, lean: 0.08, head: 0.15 }],
      [0.2, { armR: -2.5, eR: 0.3, armRz: 0.35, armL: -2.5, eL: 0.3, armLz: -0.35, lean: -0.22, head: -0.42, crouch: 0.02 }],
      [0.6, { armR: -1.5, eR: 0.3, armL: -1.5, eL: 0.3, lean: 0.14, head: 0.12, crouch: 0.08 }],
      [1, SETTLE],
    ],
  },
  smite: {
    dur: 0.72,
    keys: [
      [0, { armR: -2.6, eR: 0.5, armL: -1.05, eL: 0.9, lean: -0.28, yaw: 0.18, head: -0.12 }],
      [0.12, { armR: -0.55, eR: 0.1, armL: -0.55, eL: 0.6, lean: 0.34, yaw: -0.22, crouch: 0.1, legL: -0.5, legR: 0.4, head: 0.16 }],
      [0.48, { armR: -0.6, eR: 0.15, lean: 0.28, yaw: -0.18, crouch: 0.08 }],
      [1, SETTLE],
    ],
  },
  consecration: {
    dur: 1.0,
    keys: [
      [0, { armR: -2.45, eR: 0.6, armL: -2.25, eL: 0.6, lean: -0.12, head: -0.1 }],
      [0.18, { armR: -0.25, eR: 0.15, armL: -0.3, eL: 0.2, crouch: 0.32, legL: -0.9, legR: 0.85, lean: 0.42, head: 0.32 }],
      [0.72, { armR: -0.25, eR: 0.15, armL: -0.3, eL: 0.2, crouch: 0.3, legL: -0.88, legR: 0.82, lean: 0.4, head: 0.3 }],
      [1, SETTLE],
    ],
  },
  crusader: {
    dur: 0.72,
    keys: [
      [0, { armR: -2.85, eR: 0.5, armL: -2.4, eL: 0.6, yaw: 0.38, lean: -0.16 }],
      [0.13, { armR: 0.25, eR: 0.12, armL: -0.15, eL: 0.2, yaw: -0.7, lean: 0.24, crouch: 0.06, legL: -0.5, legR: 0.35, head: 0.1 }],
      [0.48, { armR: 0.15, eR: 0.2, yaw: -0.6, lean: 0.2, crouch: 0.05 }],
      [1, SETTLE],
    ],
  },
  judgment: {
    dur: 0.85,
    keys: [
      [0, { hop: 0.42, armR: -2.95, eR: 0.35, armL: -2.95, eL: 0.35, lean: -0.26, legL: -0.4, legR: 0.3, head: -0.2 }],
      [0.2, { hop: 0, armR: 0.3, eR: 0.1, armL: 0.25, eL: 0.12, lean: 0.56, crouch: 0.2, legL: -0.66, legR: 0.58, head: 0.3 }],
      [0.55, { armR: 0.25, eR: 0.15, armL: 0.2, eL: 0.15, lean: 0.5, crouch: 0.18, legL: -0.62, legR: 0.55 }],
      [1, SETTLE],
    ],
  },
  divinestorm: {
    dur: 0.8,
    keys: [
      [0, { armR: -2.5, eR: 0.3, armRz: 0.5, armL: -1.6, eL: 0.4, armLz: -0.6, crouch: 0.1, spin: 0, head: -0.1 }],
      [0.7, { armR: -2.45, eR: 0.3, armRz: 0.55, armL: -1.55, eL: 0.4, armLz: -0.65, crouch: 0.12, spin: TAU * 2 }],
      [1, { ...SETTLE, spin: TAU * 2 }],
    ],
  },
  faithshield: {
    dur: 0.85,
    keys: [
      [0, { armL: -1.0, eL: 1.2, crouch: 0.05 }],
      [0.16, { armL: -1.9, eL: 0.4, yaw: 0.42, lean: 0.14, crouch: 0.16, legL: -0.45, legR: 0.4, armR: -2.2, eR: 0.5, head: 0.08 }],
      [0.7, { armL: -1.85, eL: 0.45, yaw: 0.4, lean: 0.12, crouch: 0.15, armR: -2.1, eR: 0.5 }],
      [1, SETTLE],
    ],
  },
  avengershield: {
    dur: 0.7,
    keys: [
      [0, { armL: -1.0, eL: 1.9, armLz: 0.35, yaw: 0.72, lean: -0.05, crouch: 0.08 }],
      [0.14, { armL: -1.62, eL: 0.06, armLz: -0.3, yaw: -0.52, lean: 0.24, legL: -0.5, legR: 0.4 }],
      [0.45, { armL: -1.5, eL: 0.12, yaw: -0.42, lean: 0.18 }],
      [1, SETTLE],
    ],
  },
  divineprotection: {
    dur: 1.1,
    keys: [
      [0, { crouch: 0.1, armR: -1.2, eR: 1.6, armL: -1.2, eL: 1.6 }],
      [0.2, { crouch: 0.32, legL: -0.92, legR: 0.82, armR: -1.42, eR: 2.05, armRz: -0.25, armL: -1.42, eL: 2.05, armLz: 0.25, head: 0.28, lean: 0.2 }],
      [0.55, { crouch: 0.3, legL: -0.9, legR: 0.8, armR: -2.6, eR: 0.3, armL: -2.6, eL: 0.3, head: -0.3, lean: -0.12 }],
      [0.8, { crouch: 0.26, legL: -0.85, legR: 0.75, armR: -2.55, eR: 0.3, armL: -2.55, eL: 0.3, head: -0.28, lean: -0.1 }],
      [1, SETTLE],
    ],
  },
};

const smooth = (t) => t * t * (3 - 2 * t);

/**
 * Sample a pose at u in [0, 1]. Returns the keyed values and a weight that
 * stays at 1 through the action and eases to 0 over the last quarter, so the
 * hunter flows back into whatever they were doing.
 */
/**
 * The animation of a skill for what the hunter holds. A pose may carry a `staff` timeline for a two-handed
 * war staff; a wand, a book or an empty hand plays the plain one.
 */
export function skillPose(id, heldKind) {
  const pose = SKILL_POSES[id];
  if (!pose) return null;
  return pose.staff && /staff/.test(String(heldKind || '')) ? pose.staff : pose;
}

// Skills that borrow another skill's look (see src/data/skills.js) borrow its body animation too.
for (const sk of Object.values(SKILLS)) if (sk.look && !SKILL_POSES[sk.id] && SKILL_POSES[sk.look[0]]) SKILL_POSES[sk.id] = SKILL_POSES[sk.look[0]];

export function samplePose(pose, u) {
  const keys = pose.keys;
  const out = {};
  const names = new Set();
  for (const [, k] of keys) for (const n of Object.keys(k)) names.add(n);
  for (const n of names) {
    let a = null;
    let b = null;
    for (const key of keys) {
      if (!(n in key[1])) continue;
      if (key[0] <= u) a = key;
      if (key[0] >= u && !b) b = key;
    }
    if (!a) a = b;
    if (!b) b = a;
    if (!a) continue;
    if (a === b || b[0] === a[0]) out[n] = a[1][n];
    else {
      const t = smooth(Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0]))));
      out[n] = a[1][n] + (b[1][n] - a[1][n]) * t;
    }
  }
  const w = u < 0.75 ? 1 : 1 - smooth((u - 0.75) / 0.25);
  return { v: out, w };
}
