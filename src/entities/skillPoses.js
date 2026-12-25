import { SKILLS } from '../data/skills.js';
import { isTwoHandedFamily, weaponFamily } from './weaponCombat.js';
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
 *   wide           both legs spread to the sides, for a braced stance
 *   hop            lift of the whole body; it rises and falls as a jump does
 *   spin           whole-body turn in radians (for spinning skills)
 *   lv             0..1 the held weapon leaves the wrist and aims in the hunter's own frame:
 *   wp wy wr       its pitch (0 level down the line of fire, + dips the tip, -1.57 straight up), turn to the
 *                  side (+ out to the weapon side, - across the body) and roll while it does
 *   two            0..1 support hand pinned to a war staff's second grip (or a crossbow's fore-end)
 *   aim dw pull arw dl   bow and crossbow handling, see the bow timelines below
 *
 * The action lands in the first ~0.1 of the timeline so the body agrees with
 * the effect, which fires on the press. The tail follows through and the pose
 * hands back to normal movement over the last quarter.
 *
 * A pose with `land` (seconds) is flown: it holds just short of that time while the hunter is in the air and goes on
 * from it when the feet touch down.
 */

const TAU = Math.PI * 2;

/** Ready stance most poses settle through before handing back. */
const SETTLE = { armR: -0.7, armL: -0.4, eR: 0.5, eL: 0.4, lean: 0.06, yaw: 0, crouch: 0.03, legL: 0.07, legR: -0.07, head: 0, wy: 0 };

/** A war staff let back down to the carry: the head forward and up, the second hand coming off the shaft. */
const STAFF_SETTLE = { armR: -0.4, eR: 0.7, lean: 0.04, yaw: 0, crouch: 0.02, legL: 0.07, legR: -0.07, head: 0, lv: 1, wp: -0.6, wy: 0, two: 0 };
/** How far a focus swings to either side in a sweep, and how far apart a volley fans. */
const SWEEP = 1.1;
const FAN = 0.16;

/*
 * A caster's free hand (skillPoses keys read by Player.poseCastHands). Left-hand keys, the right-hand twins below
 * are used only by a bare right hand (one holding a wand or staff keeps its grip):
 *
 *   oL     0..1 the hand opens (above a half, at the pose's weight, the fist is swapped for an open hand)
 *   xL     the wrist bends back (+) or curls in (-)
 *   tL     the forearm turns the palm down (+) or up (-), with the arm out in front
 *   uL     the wrist tips to the thumb or the little-finger side
 *
 * With the arm out in front, a palm turned down and bent back faces the target with the fingers up. The hand
 * work fades with the pose's weight as it hands back, so a hand stays open through the follow-through and closes
 * as the arm comes back down.
 */
const PALM = { oL: 1, xL: 1.25, tL: 1.5, uL: 0 };
const PALM_R = { oR: 1, xR: 1.25, tR: 1.5, uR: 0 };
/** Cupped, palm up, holding something at the chest. */
const CUP = { oL: 1, xL: -0.15, tL: -1.1, uL: 0 };
/** Fingers curled like a claw. */
const CLAW = { oL: 1, xL: -0.55, tL: 1.4, uL: 0.3 };
/** Raised, fingers to the sky. */
const SKY = { oL: 1, xL: 1.3, tL: 1.5, uL: 0 };
const SKY_R = { oR: 1, xR: 1.3, tR: 1.5, uR: 0 };
/** Arm down in front, palm pressed flat toward the ground. */
const PRESS = { oL: 1, xL: 1.3, tL: 1.5, uL: 0 };
const PRESS_R = { oR: 1, xR: 1.3, tR: 1.5, uR: 0 };
/** Flung wide, fingers spread. */
const FLARE = { oL: 1, xL: 1.2, tL: 0.2, uL: 0 };
const FLARE_R = { oR: 1, xR: 1.2, tR: 0.2, uR: 0 };

/*
 * Bow skills work the bow itself. The bow is in the right hand; the left hand draws the string. On top of the body
 * keys a bow timeline sets:
 *
 *   aim            0..1 the bow arm comes straight onto the line of fire
 *   dw pull        0..1 the string hand is on the string, drawn back `pull` of the draw length `dl`
 *   arw            > 0.5 an arrow sits nocked on the string
 *
 * The arrow leaves at `release` seconds (skillcast.js waits the same beat), when the string hand lets go. A
 * `crossbow` timeline plays instead with a crossbow shouldered: `aim` brings the stock up, `two` keeps the support
 * hand under the fore-end, and the trigger is squeezed at the same `release`.
 */
const BOW_NOCK = { armR: -1.1, eR: 0.25, armL: -1.3, eL: 1.4, armLz: 0, yaw: -0.5, lean: 0.02, tilt: 0, crouch: 0.02, legL: 0.32, legR: -0.3, head: 0, headYaw: 0.25, aim: 0.6, dw: 0.9, pull: 0.1, arw: 1, wp: 0, wr: 0 };
const BOW_FULL = { armR: -1.5, eR: 0.04, armL: -1.5, eL: 2.0, yaw: -1.0, lean: -0.04, tilt: -0.05, headYaw: 0.45, aim: 1, dw: 1, pull: 1 };
const BOW_LOOSE = { pull: 0, dw: 0, arw: 0, armL: -1.6, armLz: 0.35, eL: 0.6 };
const BOW_REST = { ...SETTLE, armLz: 0, tilt: 0, headYaw: 0, aim: 0, dw: 0, pull: 0, arw: 0, wp: 0, wr: 0 };

/** Nock, draw to `full`, loose at `release` seconds, follow through and lower the bow. */
function bowShot(dur, release, { nock = {}, full = {}, after = {}, dl = 0.55 } = {}) {
  const u = release / dur;
  const drawn = { ...BOW_FULL, ...full };
  return {
    dur,
    release,
    keys: [
      [0, { ...BOW_NOCK, dl, ...nock }],
      [u * 0.8, drawn],
      [u - 0.004, { pull: drawn.pull * 1.03, dw: 1, arw: 1, armL: drawn.armL, eL: drawn.eL, armLz: 0 }],
      [u, BOW_LOOSE],
      [Math.min(0.6, u + 0.14), { armL: -1.4, armLz: 0.55, eL: 0.35, yaw: drawn.yaw * 0.94, lean: drawn.lean - 0.03, ...after }],
      [0.74, { aim: 1, yaw: drawn.yaw * 0.9 }],
      [1, BOW_REST],
    ],
  };
}

/** Matches CROSSBOW_STANCE_YAW in hunterArms.js: the body turns side-on behind a shouldered crossbow. */
const XBOW_YAW = 1.12;
const XBOW_UP = { armR: -1.3, armL: -0.9, eL: 0.9, yaw: XBOW_YAW, lean: 0.03, tilt: 0.05, crouch: 0.03, legL: 0.32, legR: -0.24, head: 0.04, headYaw: -0.55, aim: 1, two: 1, wp: 0.02, wr: 0 };
const XBOW_REST = { ...SETTLE, tilt: 0, headYaw: 0, aim: 0, two: 1, wp: 0, wr: 0 };

/** Shoulder the crossbow, settle, squeeze at `release` seconds, ride the kick and lower it. */
function crossbowShot(dur, release, { up = {}, kick = 0.3, after = {} } = {}) {
  const u = release / dur;
  const held = { ...XBOW_UP, ...up };
  return {
    dur,
    release,
    keys: [
      [0, { ...held, aim: 0.55, yaw: held.yaw * 0.6, headYaw: held.headYaw * 0.6 }],
      [u * 0.7, held],
      [u, { wp: held.wp - 0.02, lean: held.lean }],
      [u + 0.05, { wp: held.wp - kick, lean: held.lean - kick * 0.4 }],
      [Math.min(0.62, u + 0.22), { wp: held.wp, lean: held.lean, ...after }],
      [0.74, { aim: 1, yaw: held.yaw }],
      [1, XBOW_REST],
    ],
  };
}

/** A bow skill for both weapons: the same shot drawn on a bow and squeezed off a crossbow. */
function shot(dur, release, bow = {}, crossbow = {}) {
  return { ...bowShot(dur, release, bow), crossbow: crossbowShot(dur, release, crossbow) };
}

/** Paladin rest: everything a paladin timeline moves, put back; `P_REST2` keeps both hands on a two-hander. */
const P_REST = { ...SETTLE, armRz: 0, armLz: 0, tilt: 0, wide: 0, hop: 0, lv: 0, wp: 0, wr: 0, two: 0 };
const P_REST2 = { ...P_REST, two: 1 };

/**
 * A timeline with its two-hander version: `heavy` given outright, or the same keys with both hands on the hilt
 * (`grip` false leaves the hands free where a skill throws the arms wide).
 */
function withHeavy(pose, heavy = null, grip = true) {
  const made = heavy || { dur: pose.dur, keys: pose.keys.map(([t, k]) => [t, grip ? { ...k, two: 1 } : k]) };
  return { ...pose, heavy: { release: pose.release, land: pose.land, floats: pose.floats, ...made } };
}

/** Rogue rest: everything a rogue timeline moves, put back. The off hand never takes the weapon, so no `two`. */
const R_REST = { ...SETTLE, armRz: 0, armLz: 0, tilt: 0, headYaw: 0, wide: 0, hop: 0, lv: 0, wp: 0, wr: 0 };

/** Warrior rest, the same with a weapon in one hand; `W_REST2` keeps both on a two-hander. */
const W_REST = P_REST;
const W_REST2 = P_REST2;

export const SKILL_POSES = {
  /* ------------------------------- warrior ------------------------------- */
  /*
   * The plain timeline is a one-handed weapon, the left arm free or behind a shield; `heavy` has both hands on the
   * hilt. Great blows come down in front of the feet, where the foe is, with the front foot landing under them.
   */
  // Shield Bash: the shoulder loaded behind the shield, then a step and the whole body driven through it.
  shieldbash: {
    dur: 0.62,
    keys: [
      [0, { armL: -1.05, eL: 1.5, armLz: 0.1, yaw: 0.45, lean: -0.04, crouch: 0.09, legL: 0.05, legR: -0.02, armR: -0.5, eR: 0.9, head: 0 }],
      [0.15, { armL: -1.72, eL: 0.16, armLz: 0, yaw: -0.4, lean: 0.32, crouch: 0.13, legL: -0.6, legR: 0.5, armR: -0.2, eR: 1.1, head: -0.18 }],
      [0.3, { armL: -1.62, eL: 0.42, lean: 0.27, yaw: -0.32 }],
      [0.5, { armL: -1.45, eL: 0.6, yaw: -0.2, lean: 0.2, crouch: 0.1, legL: -0.5, legR: 0.42, head: -0.1 }],
      [1, { ...SETTLE, armLz: 0 }],
    ],
  },
  // Bulwark: a step down behind the shield and the weight sunk under it, braced to be hit.
  bulwark: {
    dur: 0.85,
    keys: [
      [0, { crouch: 0.04, armL: -0.9, eL: 1.2, armLz: 0, legL: 0, legR: 0, wide: 0, yaw: 0.1, lean: 0 }],
      [0.17, { crouch: 0.23, legL: -0.48, legR: 0.44, wide: 0.07, armL: -1.85, eL: 0.55, armLz: 0.1, yaw: 0.45, lean: 0.2, armR: -0.6, eR: 1.0, head: -0.06 }],
      [0.3, { crouch: 0.19, lean: 0.14, armL: -1.8, eL: 0.6 }],
      [0.7, { crouch: 0.2, legL: -0.46, legR: 0.42, armL: -1.82, eL: 0.58, yaw: 0.42, lean: 0.16, head: -0.04 }],
      [1, { ...SETTLE, armLz: 0, wide: 0 }],
    ],
    // A two-hander is set across the body in both hands.
    heavy: {
      dur: 0.85,
      keys: [
        [0, { crouch: 0.04, armR: -1.0, eR: 1.2, legL: 0, legR: 0, wide: 0, yaw: 0.1, lean: 0, lv: 0.6, wp: -1.0, wy: 0, two: 1 }],
        [0.17, { crouch: 0.23, legL: -0.48, legR: 0.44, wide: 0.07, armR: -1.3, eR: 0.95, yaw: 0.35, lean: 0.18, head: -0.06, lv: 1, wp: -1.05, wy: 0.75 }],
        [0.3, { crouch: 0.19, lean: 0.12, armR: -1.24, eR: 1.05 }],
        [0.7, { crouch: 0.2, legL: -0.46, legR: 0.42, armR: -1.27, eR: 1.0, yaw: 0.32, lean: 0.14, head: -0.04, wp: -1.05, wy: 0.75 }],
        [1, W_REST2],
      ],
    },
  },
  // Iron Citadel: fists drawn in to the chest on a deep breath, then the arms set wide and the feet planted.
  ironcitadel: {
    dur: 0.95,
    keys: [
      [0, { armR: -1.25, eR: 2.0, armRz: 0, armL: -1.15, eL: 1.9, armLz: 0, lean: 0, crouch: 0.07, legL: 0, legR: 0, wide: 0, head: 0 }],
      [0.2, { armR: -1.55, eR: 2.3, armL: -1.5, eL: 2.25, lean: -0.18, head: -0.22, crouch: 0.02, legL: -0.12, legR: 0.12 }],
      [0.42, { armR: -0.9, eR: 1.1, armRz: 0.72, armL: -0.9, eL: 1.1, armLz: -0.72, crouch: 0.21, legL: -0.36, legR: 0.36, wide: 0.16, lean: 0.14, head: -0.02 }],
      [0.54, { armR: -0.8, eR: 1.25, armL: -0.8, eL: 1.25, crouch: 0.16, lean: 0.07 }],
      [0.72, { armR: -0.84, eR: 1.15, armRz: 0.68, armL: -0.84, eL: 1.15, armLz: -0.68, crouch: 0.18, legL: -0.34, legR: 0.34, wide: 0.15, lean: 0.1 }],
      [1, W_REST],
    ],
  },
  // Whirlwind: wound up across the body, then one hard turn stepped round with the blade out at arm's length, and
  // the feet thrown wide to stop it.
  whirlwind: {
    dur: 0.66,
    keys: [
      [0, { armR: -1.25, eR: 0.9, armRz: -0.2, armL: -0.9, eL: 1.2, armLz: -0.2, crouch: 0.17, lean: 0.12, yaw: -0.5, spin: 0, legL: 0.1, legR: -0.1, wide: 0, head: 0, headYaw: 0, lv: 1, wp: 0.05, wy: -0.3 }],
      [0.2, { armR: -1.42, eR: 0.14, armRz: 0.9, armL: -1.1, eL: 0.5, armLz: -0.85, crouch: 0.12, lean: 0.1, yaw: 0.05, spin: TAU * 0.27, wide: 0.05, wy: 1.15 }],
      [0.52, { armR: -1.36, eR: 0.14, armRz: 0.95, armL: -1.1, eL: 0.45, armLz: -0.9, crouch: 0.13, yaw: 0.1, spin: TAU * 0.85, wp: 0.12, wy: 1.2 }],
      [0.72, { armR: -1.05, eR: 0.35, armRz: 1.0, armL: -0.85, eL: 0.7, armLz: -0.7, crouch: 0.2, lean: 0.18, yaw: 0.42, spin: TAU, legL: -0.3, legR: 0.3, wide: 0.12, head: -0.08, lv: 0.9, wp: 0.25, wy: 1.2 }],
      [1, { ...W_REST, spin: TAU }],
    ],
    heavy: {
      dur: 0.7,
      keys: [
        [0, { armR: -1.2, eR: 0.7, armRz: 0, crouch: 0.19, lean: 0.14, yaw: -0.55, spin: 0, legL: 0.1, legR: -0.1, wide: 0, head: 0, lv: 1, wp: 0.05, wy: -0.35, two: 1 }],
        [0.22, { armR: -1.38, eR: 0.22, armRz: 0.3, crouch: 0.14, lean: 0.04, yaw: 0.05, spin: TAU * 0.25, wide: 0.06, wy: 0.6 }],
        [0.54, { armR: -1.34, eR: 0.22, crouch: 0.15, lean: 0.02, yaw: 0.1, spin: TAU * 0.84, wp: 0.12, wy: 0.7 }],
        [0.73, { armR: -1.0, eR: 0.4, armRz: 0.3, crouch: 0.22, lean: 0.18, yaw: 0.4, spin: TAU, legL: -0.3, legR: 0.3, wide: 0.13, head: -0.08, wp: 0.3, wy: 0.75 }],
        [1, { ...W_REST2, spin: TAU }],
      ],
    },
  },
  // Bloodstorm: two turns, low and building through the first, off the ground through the second, and down hard.
  bloodstorm: {
    dur: 1.0,
    keys: [
      [0, { armR: -1.2, eR: 1.0, armRz: -0.25, armL: -1.0, eL: 1.3, armLz: -0.2, crouch: 0.24, lean: 0.2, yaw: -0.55, hop: 0, spin: 0, legL: 0.1, legR: -0.1, wide: 0, head: 0, lv: 1, wp: 0.1, wy: -0.35 }],
      [0.16, { armR: -1.4, eR: 0.12, armRz: 0.95, armL: -1.2, eL: 0.35, armLz: -0.95, crouch: 0.16, lean: 0.14, yaw: 0.05, spin: TAU * 0.38, wide: 0.05, wy: 1.2 }],
      [0.38, { armR: -1.6, eR: 0.1, armL: -1.45, eL: 0.25, crouch: 0.12, lean: 0.06, spin: TAU * 1.02, hop: 0, wp: -0.1 }],
      [0.5, { armR: -1.95, armL: -1.75, crouch: 0, lean: -0.06, spin: TAU * 1.4, hop: 0.17, head: -0.05, wp: -0.3 }],
      [0.62, { armR: -1.3, eR: 0.14, armL: -1.15, eL: 0.35, crouch: 0.16, lean: 0.16, spin: TAU * 1.8, hop: 0, wp: 0.15 }],
      [0.74, { armR: -0.95, eR: 0.3, armRz: 1.0, armL: -0.9, eL: 0.6, armLz: -0.85, crouch: 0.26, lean: 0.28, yaw: 0.45, spin: TAU * 2, legL: -0.36, legR: 0.36, wide: 0.15, head: -0.16, lv: 0.9, wp: 0.35, wy: 1.2 }],
      [1, { ...W_REST, spin: TAU * 2 }],
    ],
    heavy: {
      dur: 1.0,
      keys: [
        [0, { armR: -1.2, eR: 0.7, armRz: 0, crouch: 0.24, lean: 0.2, yaw: -0.55, hop: 0, spin: 0, legL: 0.1, legR: -0.1, wide: 0, head: 0, lv: 1, wp: 0.1, wy: -0.35, two: 1 }],
        [0.17, { armR: -1.36, eR: 0.22, armRz: 0.3, crouch: 0.18, lean: 0.05, yaw: 0.05, spin: TAU * 0.36, wide: 0.06, wy: 0.6 }],
        [0.38, { armR: -1.5, eR: 0.2, crouch: 0.13, lean: 0, spin: TAU * 0.98, hop: 0, wp: -0.05, wy: 0.65 }],
        [0.5, { armR: -1.75, crouch: 0, lean: -0.08, spin: TAU * 1.37, hop: 0.15, head: -0.05, wp: -0.2 }],
        [0.62, { armR: -1.3, eR: 0.24, crouch: 0.17, lean: 0.12, spin: TAU * 1.78, hop: 0, wp: 0.15 }],
        [0.74, { armR: -0.95, eR: 0.35, crouch: 0.27, lean: 0.26, yaw: 0.42, spin: TAU * 2, legL: -0.36, legR: 0.36, wide: 0.15, head: -0.16, wp: 0.4, wy: 0.75 }],
        [1, { ...W_REST2, spin: TAU * 2 }],
      ],
    },
  },
  // Execute: hauled overhead with the back arched, then a step and the whole weight dropped through the foe.
  execute: withHeavy({
    dur: 0.74,
    keys: [
      [0, { armR: -2.75, eR: 0.7, armL: -2.3, eL: 0.9, armLz: 0.1, lean: -0.2, yaw: 0.32, crouch: 0.02, legL: 0, legR: 0.05, head: 0.05, wp: -0.35 }],
      [0.15, { armR: -0.88, eR: 0.08, armL: -0.7, eL: 0.35, armLz: 0, lean: 0.5, yaw: -0.2, crouch: 0.19, legL: -0.62, legR: 0.54, head: -0.16, wp: 0.75 }],
      [0.28, { armR: -0.74, eR: 0.18, lean: 0.44, wp: 0.85 }],
      [0.52, { armR: -0.72, eR: 0.25, armL: -0.6, eL: 0.45, lean: 0.4, yaw: -0.16, crouch: 0.16, legL: -0.58, legR: 0.5, head: -0.12, wp: 0.8 }],
      [1, W_REST],
    ],
  }),
  // Cleave: loaded off the back hip, one flat cut from side to side with the hips dragging it through.
  cleave: withHeavy({
    dur: 0.76,
    keys: [
      [0, { armR: -1.35, eR: 1.1, armRz: 0.75, armL: -0.9, eL: 1.2, armLz: 0, yaw: 0.85, lean: 0, crouch: 0.1, legL: 0.05, legR: -0.02, head: 0, lv: 1, wp: -0.15, wy: 1.1 }],
      [0.15, { armR: -1.38, eR: 0.1, armRz: -0.15, armL: -0.5, eL: 1.0, armLz: -0.2, yaw: -0.4, lean: 0.26, crouch: 0.16, legL: 0.52, legR: -0.54, head: -0.12, wp: 0.1, wy: -0.25 }],
      [0.3, { armR: -1.15, eR: 0.3, armRz: -0.7, armL: 0.1, eL: 0.7, armLz: -0.35, yaw: -0.95, lean: 0.2, crouch: 0.14, wp: 0.12, wy: -1.2 }],
      [0.54, { armR: -0.95, eR: 0.7, armRz: -0.6, armL: -0.2, eL: 0.6, yaw: -0.65, lean: 0.12, crouch: 0.1, legL: 0.4, legR: -0.4, head: -0.05, lv: 0.9, wp: -0.2, wy: -0.9 }],
      [1, W_REST],
    ],
  }),
  // Hurl Axe: reared back off the front foot, then stepped into and thrown over the top, the arm following through.
  hurlaxe: withHeavy({
    dur: 0.8,
    release: 0.12,
    keys: [
      [0, { armR: -2.75, eR: 1.5, armRz: 0.2, armL: -1.4, eL: 0.4, armLz: 0, yaw: 0.8, lean: -0.24, crouch: 0.03, legL: -0.1, legR: 0.12, head: 0.1, wp: -0.4 }],
      [0.15, { armR: -1.6, eR: 0.06, armRz: 0, armL: -0.4, eL: 1.1, armLz: -0.1, yaw: -0.45, lean: 0.34, crouch: 0.12, legL: -0.62, legR: 0.56, head: -0.2, wp: 0.1 }],
      [0.3, { armR: -0.7, eR: 0.2, armRz: -0.35, armL: 0.1, eL: 0.8, yaw: -0.8, lean: 0.4, crouch: 0.14, head: -0.22, wp: 0.6 }],
      [0.55, { armR: -0.7, eR: 0.45, armRz: -0.25, armL: -0.1, eL: 0.6, yaw: -0.45, lean: 0.22, crouch: 0.09, legL: -0.5, legR: 0.45, head: -0.1, wp: 0.35 }],
      [1, W_REST],
    ],
  }),
  // Leap: off the back foot with the weapon swung up, knees drawn in at the top, and down on both feet with the blow.
  leap: withHeavy({
    dur: 1.2,
    land: 0.69,
    keys: [
      [0, { armR: -0.4, eR: 0.8, armL: 0.3, eL: 0.7, armLz: -0.1, yaw: 0.2, lean: 0.34, crouch: 0.1, legL: -0.5, legR: 0.5, head: -0.2, wp: 0 }],
      [0.16, { armR: -2.2, eR: 0.5, armL: -1.7, eL: 0.5, yaw: 0.3, lean: 0.14, crouch: 0, legL: -0.85, legR: 0.55, head: -0.06, wp: -0.3 }],
      [0.36, { armR: -2.9, eR: 0.6, armL: -2.3, eL: 0.7, armLz: 0, yaw: 0.32, lean: -0.16, legL: -0.95, legR: -0.35, crouch: 0.12, head: 0.12, wp: -0.45 }],
      [0.5, { armR: -2.5, eR: 0.4, lean: 0.12, crouch: 0.02, legL: -0.62, legR: 0.12 }],
      [0.575, { armR: -0.86, eR: 0.08, armL: -0.6, eL: 0.4, yaw: -0.2, lean: 0.5, crouch: 0.26, legL: -0.62, legR: 0.55, head: -0.14, wp: 0.8 }],
      [0.74, { armR: -0.74, eR: 0.2, armL: -0.55, eL: 0.5, yaw: -0.16, lean: 0.42, crouch: 0.2, legL: -0.58, legR: 0.5, head: -0.1, wp: 0.85 }],
      [1, W_REST],
    ],
  }),
  // Worldsplitter: the same leap taken higher, everything hauled back behind the head before it comes down.
  worldsplitter: withHeavy({
    dur: 1.4,
    land: 0.875,
    keys: [
      [0, { armR: -0.3, eR: 0.7, armL: 0.4, eL: 0.6, armLz: -0.1, yaw: 0.1, lean: 0.4, crouch: 0.14, legL: -0.5, legR: 0.5, head: -0.24, wp: 0 }],
      [0.14, { armR: -2.1, eR: 0.5, armL: -2.0, eL: 0.5, yaw: 0.16, lean: 0.1, crouch: 0, legL: -0.8, legR: 0.5, head: -0.1, wp: -0.3 }],
      [0.36, { armR: -3.0, eR: 0.9, armL: -2.9, eL: 0.9, armLz: 0, yaw: 0.2, lean: -0.32, legL: -0.7, legR: 0.65, crouch: 0.1, head: 0.2, wp: -0.6 }],
      [0.52, { armR: -2.9, eR: 0.7, armL: -2.8, eL: 0.7, lean: -0.1, crouch: 0.04, legL: -0.7, legR: 0.3 }],
      [0.625, { armR: -0.8, eR: 0.06, armL: -0.74, eL: 0.12, yaw: -0.1, lean: 0.6, crouch: 0.33, legL: -0.74, legR: 0.64, head: -0.16, wp: 1.04 }],
      [0.76, { armR: -0.7, eR: 0.15, armL: -0.66, eL: 0.2, lean: 0.52, crouch: 0.28, legL: -0.7, legR: 0.6, head: -0.12, wp: 0.85 }],
      [1, W_REST],
    ],
  }),
  // Charge: head down behind the leading shoulder, one flying stride, and the shoulder put through whatever is there.
  charge: {
    dur: 0.84,
    land: 0.38,
    keys: [
      [0, { armR: -0.2, eR: 1.1, armRz: 0.1, armL: -0.9, eL: 1.6, armLz: 0.2, yaw: -0.1, lean: 0.4, crouch: 0.12, legL: 0.55, legR: -0.5, head: -0.28 }],
      [0.2, { armR: -0.1, eR: 1.05, armRz: 0.25, armL: -1.35, eL: 1.75, armLz: 0.45, yaw: -0.5, lean: 0.46, crouch: 0.04, legL: -0.75, legR: 0.6, head: -0.34 }],
      [0.452, { armR: -0.1, eR: 0.95, armRz: 0.3, armL: -1.45, eL: 1.6, armLz: 0.5, yaw: -0.72, lean: 0.36, crouch: 0.22, legL: -0.64, legR: 0.55, head: -0.2 }],
      [0.6, { armR: -0.2, eR: 0.95, armRz: 0.2, armL: -1.2, eL: 1.4, armLz: 0.35, yaw: -0.5, lean: 0.22, crouch: 0.17, legL: -0.56, legR: 0.48, head: -0.12 }],
      [1, { ...SETTLE, armLz: 0, armRz: 0 }],
    ],
  },
  // Earthquake: up onto the toes with the weapon high, and down into a deep split stance with it.
  earthquake: withHeavy({
    dur: 0.95,
    keys: [
      [0, { armR: -2.8, eR: 0.6, armL: -2.7, eL: 0.65, lean: -0.22, yaw: 0.12, hop: 0, crouch: 0.03, legL: 0, legR: 0.04, head: 0.06, wp: -0.35 }],
      [0.09, { hop: 0.11 }],
      [0.17, { armR: -0.8, eR: 0.06, armL: -0.74, eL: 0.12, lean: 0.58, yaw: -0.08, crouch: 0.31, legL: -0.7, legR: 0.62, head: -0.16, hop: 0, wp: 1.04 }],
      [0.3, { armR: -0.7, eR: 0.15, armL: -0.66, eL: 0.2, lean: 0.52, crouch: 0.27, wp: 0.85 }],
      [0.58, { armR: -0.68, eR: 0.2, armL: -0.62, eL: 0.25, lean: 0.48, crouch: 0.26, legL: -0.68, legR: 0.6, head: -0.12, wp: 0.72 }],
      [1, W_REST],
    ],
  }),
  // Shield Slam: the shield arm hauled high, then the hunter drops to a knee and drives its edge into the ground.
  shieldslam: {
    dur: 0.95,
    keys: [
      [0, { armL: -2.5, eL: 0.9, armLz: 0.05, armR: -0.5, eR: 0.9, armRz: 0.2, lean: -0.16, yaw: -0.3, crouch: 0.02, legL: 0, legR: 0.04, wide: 0, head: 0.05 }],
      [0.17, { armL: -0.95, eL: 0.5, armLz: 0.05, armR: 0, eR: 0.7, armRz: 0.5, lean: 0.46, yaw: 0.3, crouch: 0.34, legL: -0.84, legR: 0.76, wide: 0.05, head: -0.12 }],
      [0.3, { armL: -0.85, eL: 0.62, lean: 0.38, crouch: 0.3 }],
      [0.62, { armL: -0.88, eL: 0.6, armR: 0, eR: 0.75, armRz: 0.45, lean: 0.38, yaw: 0.24, crouch: 0.3, legL: -0.8, legR: 0.72, head: -0.08 }],
      [1, W_REST],
    ],
  },
  // War Cry: a breath into the crouch, then chest out, head back and the arms thrown down and wide behind the shout.
  warcry: {
    dur: 0.95,
    keys: [
      [0, { lean: 0.16, head: 0.1, armR: -0.8, eR: 1.5, armRz: 0.1, armL: -0.8, eL: 1.5, armLz: -0.1, crouch: 0.11, legL: 0, legR: 0, wide: 0 }],
      [0.15, { lean: -0.26, head: -0.42, armR: 0.1, eR: 0.95, armRz: 0.72, armL: 0.1, eL: 0.95, armLz: -0.72, crouch: 0.12, legL: -0.32, legR: 0.32, wide: 0.15 }],
      [0.36, { lean: -0.2, head: -0.34, armR: 0.02, eR: 1.1, armRz: 0.66, armL: 0.02, eL: 1.1, armLz: -0.66, crouch: 0.14 }],
      [0.6, { lean: -0.25, head: -0.4, armR: 0.12, eR: 0.98, armRz: 0.72, armL: 0.12, eL: 0.98, armLz: -0.72, crouch: 0.11, legL: -0.3, legR: 0.3, wide: 0.14 }],
      [1, W_REST],
    ],
  },
  // Avatar of Rage: bent double with the fists clenched as it takes hold, then ripped upright, roaring.
  avatarofrage: {
    dur: 1.1,
    keys: [
      [0, { lean: 0.3, head: 0.2, armR: -1.0, eR: 1.6, armRz: -0.05, armL: -1.0, eL: 1.6, armLz: 0.15, crouch: 0.16, legL: 0, legR: 0, wide: 0, yaw: 0, tilt: 0 }],
      [0.2, { lean: 0.44, head: 0.24, armR: -1.3, eR: 1.75, armRz: -0.1, armL: -1.3, eL: 1.75, armLz: 0.1, crouch: 0.27, legL: -0.18, legR: 0.18, wide: 0.12, yaw: 0.06 }],
      [0.36, { lean: -0.3, head: -0.46, armR: -0.5, eR: 1.2, armRz: 1.0, armL: -0.5, eL: 1.2, armLz: -1.0, crouch: 0.08, legL: -0.3, legR: 0.3, wide: 0.17, yaw: 0 }],
      [0.5, { lean: -0.22, head: -0.36, armR: -0.4, eR: 1.4, armRz: 0.88, armL: -0.4, eL: 1.4, armLz: -0.88, crouch: 0.13, tilt: 0.04, yaw: 0.08 }],
      [0.66, { lean: -0.29, head: -0.44, armR: -0.52, eR: 1.2, armRz: 1.0, armL: -0.52, eL: 1.2, armLz: -1.0, crouch: 0.09, legL: -0.28, legR: 0.28, wide: 0.16, tilt: -0.04, yaw: -0.08 }],
      [1, W_REST],
    ],
  },

  /* -------------------------------- ranger -------------------------------- */
  /*
   * The bow stays in the right hand through every skill: shots are drawn and loosed on it, and everything else
   * (whistles, signals, vials) is done with the free left hand.
   */
  callwolf: {
    dur: 0.85,
    keys: [
      [0, { armL: -2.25, eL: 2.4, head: -0.18, lean: -0.05 }],
      [0.3, { armL: -2.3, eL: 2.45, head: -0.22, lean: -0.08 }],
      [0.45, { armL: -1.62, eL: 0.06, yaw: 0.25, lean: 0.1, head: 0.05, legL: -0.3, legR: 0.3 }],
      [0.58, { armL: -1.75, eL: 0.5, armLz: -0.55, yaw: 0.02, lean: 0.02, crouch: 0.03 }],
      [0.74, { armL: -1.6, eL: 0.05, armLz: 0.05, yaw: 0.3, lean: 0.13, crouch: 0.02 }],
      [1, { ...SETTLE, armLz: 0 }],
    ],
  },
  packtactics: {
    dur: 0.7,
    keys: [
      [0, { armL: -1.55, eL: 0.2, yaw: -0.5, lean: 0.05, legL: 0, legR: 0 }],
      [0.3, { armL: -1.62, eL: 0.08, yaw: 0.45, lean: 0.14, legL: -0.35, legR: 0.3 }],
      [0.6, { armL: -1.5, eL: 0.12, yaw: 0.35, lean: 0.1 }],
      [1, SETTLE],
    ],
  },
  howl: {
    dur: 1.0,
    keys: [
      [0, { lean: 0.15, head: 0.2, crouch: 0.1, legL: 0, legR: 0, wide: 0, armRz: 0, armLz: 0 }],
      [0.18, { lean: -0.34, head: -0.62, armR: 0.25, eR: 0.6, armRz: 0.5, armL: 0.25, eL: 0.6, armLz: -0.5, crouch: 0.08, legL: -0.2, legR: 0.2, wide: 0.08 }],
      [0.36, { lean: -0.42, head: -0.72, headYaw: 0.14, armR: 0.4, eR: 0.45, armRz: 0.66, armL: 0.4, eL: 0.45, armLz: -0.66, crouch: 0.03 }],
      [0.54, { lean: -0.37, head: -0.68, headYaw: -0.14, armR: 0.34, eR: 0.55, armRz: 0.6, armL: 0.34, eL: 0.55, armLz: -0.6 }],
      [0.72, { lean: -0.24, head: -0.48, headYaw: 0.04, armR: 0.18, eR: 0.7, armRz: 0.42, armL: 0.18, eL: 0.7, armLz: -0.42, crouch: 0.07 }],
      [1, { ...SETTLE, armRz: 0, armLz: 0, headYaw: 0, wide: 0 }],
    ],
  },
  // Call of the Wild: a whistle through the fingers, then the bow thrown high to bring the pet in at a run.
  callofthewild: {
    dur: 0.95,
    keys: [
      [0, { armL: -2.3, eL: 2.45, head: -0.2, lean: -0.06, armR: -0.8, eR: 0.6 }],
      [0.2, { armL: -2.3, eL: 2.45, head: -0.26, lean: -0.1, crouch: 0.06 }],
      [0.29, { hop: 0 }],
      [0.36, { armR: -2.75, eR: 0.15, armRz: 0.2, armL: -0.3, eL: 0.5, armLz: -0.4, lean: -0.16, head: -0.3, crouch: 0, hop: 0.07, legL: -0.25, legR: 0.3, wp: -0.5 }],
      [0.45, { hop: 0 }],
      [0.68, { armR: -2.65, eR: 0.2, armRz: 0.2, lean: -0.12, head: -0.24, wp: -0.4 }],
      [1, { ...SETTLE, armRz: 0, armLz: 0, wp: 0, hop: 0 }],
    ],
  },
  // The Wild Hunt: head back in a long cry with the bow raised, then the whole body drives the pack forward.
  wildhunt: {
    dur: 1.15,
    keys: [
      [0, { crouch: 0.16, lean: 0.2, head: 0.2, armR: -0.6, eR: 1.2, armL: -0.6, eL: 1.2 }],
      [0.16, { crouch: 0.04, lean: -0.36, head: -0.66, armR: -2.8, eR: 0.1, armRz: 0.25, armL: 0.3, eL: 0.5, armLz: -0.6, wp: -0.6, legL: -0.3, legR: 0.3 }],
      [0.5, { lean: -0.32, head: -0.6, armR: -2.75, eR: 0.14, armRz: 0.25, armL: 0.28, eL: 0.5, armLz: -0.58, wp: -0.6, yaw: 0 }],
      [0.64, { lean: 0.3, head: 0.06, crouch: 0.14, armR: -1.0, eR: 0.5, armRz: 0, armL: -1.66, eL: 0.04, armLz: 0, yaw: 0.4, legL: -0.7, legR: 0.6, wp: 0 }],
      [0.82, { lean: 0.26, crouch: 0.12, armL: -1.6, eL: 0.08, yaw: 0.36, legL: -0.66, legR: 0.56 }],
      [1, { ...SETTLE, armRz: 0, armLz: 0, wp: 0 }],
    ],
  },
  // Snap volley: the bow canted, a short draw, gone.
  poisonvolley: shot(0.62, 0.13, { dl: 0.48, nock: { wr: 0.3 }, full: { wr: 0.38, pull: 0.9, yaw: -0.78, lean: 0.03 } }, { up: { crouch: 0.06 }, kick: 0.2 }),
  // Multi-Shot: the bow laid over flat with five shafts across it, loosed low from a wide stance.
  multishot: shot(
    0.74, 0.16,
    { dl: 0.5, nock: { wr: 0.8, crouch: 0.08 }, full: { wr: 1.3, pull: 0.95, yaw: -0.85, lean: 0.14, crouch: 0.16, legL: 0.6, legR: -0.55, tilt: 0 }, after: { lean: 0.06 } },
    { up: { crouch: 0.16, lean: 0.12, legL: 0.55, legR: -0.5, wr: 0.5 }, kick: 0.36 },
  ),
  // Aimed Shot: a full, upright draw held a breath on the anchor.
  aimedshot: shot(0.82, 0.2, { dl: 0.62, full: { lean: -0.06, legL: 0.4, legR: -0.38 } }, { up: { lean: 0.05, legL: 0.38, legR: -0.3 }, kick: 0.3 }),
  // Plague Arrow: a heavy shaft drawn from a deep lunge, the shoulders rolling through the release.
  plaguearrow: shot(
    0.8, 0.18,
    { dl: 0.6, nock: { lean: 0.1, crouch: 0.08 }, full: { lean: 0.1, crouch: 0.12, legL: 0.6, legR: -0.5, tilt: -0.1, wr: 0.14 }, after: { lean: 0.2, tilt: 0.04 } },
    { up: { lean: 0.12, crouch: 0.1, legL: 0.55, legR: -0.4 }, kick: 0.34, after: { lean: 0.16 } },
  ),
  // Snipe: down on one knee, the draw long and still.
  snipe: shot(
    1.0, 0.24,
    { dl: 0.64, nock: { crouch: 0.2, legL: -0.6, legR: 0.6 }, full: { crouch: 0.3, legL: -0.9, legR: 0.8, lean: 0.02, tilt: -0.03 }, after: { crouch: 0.3, legL: -0.9, legR: 0.8 } },
    { up: { crouch: 0.3, legL: -0.9, legR: 0.8, lean: 0.08 }, kick: 0.26, after: { crouch: 0.3, legL: -0.9, legR: 0.8 } },
  ),
  // Heartseeker: the whole back in the draw, past the anchor, and a release that rocks the archer.
  heartseeker: shot(
    1.15, 0.32,
    { dl: 0.7, nock: { lean: 0.08, crouch: 0.06, legL: 0.4, legR: -0.36 }, full: { pull: 1.06, lean: -0.14, yaw: -1.12, tilt: -0.08, crouch: 0.1, legL: 0.62, legR: -0.56, head: -0.04 }, after: { lean: -0.26, armLz: 0.8, crouch: 0.04 } },
    { up: { lean: 0.1, crouch: 0.12, legL: 0.6, legR: -0.5 }, kick: 0.5, after: { lean: -0.1 } },
  ),
  // Rain of Arrows: the bow swung up at the sky and a shaft sent over the top.
  rainofarrows: shot(
    0.9, 0.2,
    { dl: 0.6, nock: { wp: -0.5, lean: -0.08, head: -0.2 }, full: { wp: -1.0, lean: -0.26, head: -0.42, crouch: 0.06, legL: 0.45, legR: -0.4 }, after: { lean: -0.3, head: -0.46, wp: -1.0 } },
    { up: { wp: -0.95, lean: -0.24, head: -0.4, crouch: 0.06 }, kick: 0.2, after: { head: -0.44 } },
  ),
  // Disengage: both feet off the ground, legs tucked, already nocking the next arrow on the way back.
  disengage: {
    dur: 0.9, land: 0.5,
    keys: [
      [0, { ...BOW_NOCK, crouch: 0.3, lean: 0.34, legL: -0.5, legR: 0.5, yaw: -0.2, aim: 0.3, dw: 0, pull: 0, arw: 0 }],
      [0.14, { crouch: 0.02, lean: 0.4, legL: -1.1, legR: -0.7, yaw: -0.5, head: -0.1, aim: 0.75, dw: 0.6, pull: 0.05, arw: 1, armL: -1.3, eL: 1.4 }],
      [0.42, { lean: 0.26, legL: -0.9, legR: -0.4, yaw: -0.8, aim: 1, dw: 1, pull: 0.45 }],
      [0.565, { crouch: 0.26, lean: 0.14, legL: 0.75, legR: -0.6, yaw: -0.9, pull: 0.6 }],
      [0.8, { crouch: 0.16, pull: 0.3, dw: 0.8 }],
      [1, BOW_REST],
    ],
    crossbow: {
      dur: 0.9, land: 0.5,
      keys: [
        [0, { crouch: 0.3, lean: 0.34, legL: -0.5, legR: 0.5, armR: -1.0, two: 1, aim: 0.2, wp: 0.3 }],
        [0.14, { crouch: 0.02, lean: 0.4, legL: -1.1, legR: -0.7, head: -0.1, aim: 0.5, wp: 0.2, yaw: XBOW_YAW * 0.5, headYaw: -0.3 }],
        [0.42, { lean: 0.26, legL: -0.9, legR: -0.4, aim: 1, wp: 0.02, yaw: XBOW_YAW, headYaw: -0.55 }],
        [0.565, { crouch: 0.26, lean: 0.14, legL: 0.75, legR: -0.6 }],
        [0.8, { crouch: 0.16 }],
        [1, XBOW_REST],
      ],
    },
  },
  markedprey: {
    dur: 0.7,
    keys: [
      [0, { armL: -1.3, eL: 1.0, yaw: 0.2 }],
      [0.15, { armL: -1.66, eL: 0.04, yaw: 0.32, lean: 0.12, head: 0.08, headYaw: -0.15 }],
      [0.34, { armL: -1.5, eL: 0.55, yaw: 0.16, lean: 0.03, head: 0.02, crouch: 0.03 }],
      [0.5, { armL: -1.7, eL: 0.02, yaw: 0.4, lean: 0.17, head: 0.1, crouch: 0.05, legL: -0.26, legR: 0.24 }],
      [0.68, { armL: -1.6, eL: 0.1, yaw: 0.32, lean: 0.12, crouch: 0.03 }],
      [1, SETTLE],
    ],
  },
  // Toxic Cloud: a vial lobbed underarm from the free hand; the bow never leaves the other.
  toxiccloud: {
    dur: 0.72,
    keys: [
      [0, { armL: 0.7, eL: 0.35, armLz: -0.1, crouch: 0.12, lean: 0.2, yaw: -0.35, legL: 0.4, legR: -0.35, armR: -0.7, eR: 0.7 }],
      [0.15, { armL: -2.05, eL: 0.2, armLz: 0, crouch: 0.03, lean: -0.05, yaw: 0.3, legL: 0.3, legR: -0.4, head: -0.08 }],
      [0.45, { armL: -1.8, eL: 0.3, lean: 0.0, yaw: 0.22 }],
      [1, { ...SETTLE, armLz: 0 }],
    ],
  },
  // Venom Burst: the free hand reaches for the poison in them, closes, and rips it out.
  venomburst: {
    dur: 0.78,
    keys: [
      [0, { armL: -1.7, eL: 0.05, armLz: -0.2, yaw: 0.4, lean: 0.14, legL: -0.4, legR: 0.35, head: 0.06, armR: -0.7, eR: 0.7 }],
      [0.1, { armL: -1.74, eL: 0.02, armLz: -0.05, yaw: 0.46, lean: 0.18 }],
      [0.24, { armL: -1.1, eL: 1.75, armLz: 0.25, yaw: -0.4, lean: -0.12, crouch: 0.1, legL: -0.2, legR: 0.3, head: -0.06 }],
      [0.4, { armL: -1.2, eL: 1.4, armLz: 0.1, yaw: -0.2, lean: 0.02, crouch: 0.05 }],
      [0.56, { armL: -1.0, eL: 1.8, armLz: 0.28, yaw: -0.44, lean: -0.1, crouch: 0.11 }],
      [1, { ...SETTLE, armLz: 0 }],
    ],
  },
  // Blightstorm: the bow planted low, the free arm hauled up overhead and thrown down at the ground ahead.
  blightstorm: {
    dur: 1.05,
    keys: [
      [0, { crouch: 0.18, lean: 0.26, armL: 0.5, eL: 0.4, armLz: -0.3, yaw: -0.3, legL: 0.4, legR: -0.4, armR: -0.5, eR: 0.9, head: 0.14, hop: 0 }],
      [0.2, { crouch: 0.02, lean: -0.24, armL: -2.95, eL: 0.1, armLz: -0.1, yaw: 0.1, head: -0.36 }],
      [0.36, { lean: -0.26, armL: -3.0, eL: 0.06, head: -0.38, hop: 0 }],
      [0.42, { hop: 0.06 }],
      [0.48, { crouch: 0.2, lean: 0.36, armL: -1.2, eL: 0.05, armLz: 0, yaw: 0.36, head: 0.02, hop: 0, legL: 0.55, legR: -0.6 }],
      [0.74, { crouch: 0.18, lean: 0.3, armL: -1.1, eL: 0.1, yaw: 0.3 }],
      [1, { ...SETTLE, armLz: 0, hop: 0 }],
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
    // The free hand cups the heat at the chest, is driven out palm-first beside the wand as the fire leaves, and
    // stays out, fingers spread, while the body rides forward onto the front foot.
    keys: [
      [0, { armR: -2.0, eR: 1.5, armRz: 0.15, yaw: 0.45, lean: -0.1, crouch: 0.04, legL: 0.1, legR: 0, armL: -0.55, eL: 1.9, armLz: 0.35, ...CUP, lv: 0.6, wp: -1.0, head: 0.06, oR: 1, xR: -0.3, tR: -1.0 }],
      [0.13, { armR: -1.6, eR: 0.04, armRz: 0, yaw: -0.3, lean: 0.24, crouch: 0.02, legL: 0.4, legR: -0.4, armL: -1.55, eL: 0.15, armLz: 0.15, ...PALM, lv: 1, wp: 0, head: -0.12, ...PALM_R }],
      [0.24, { armR: -1.75, eR: 0.3, wp: -0.35, lean: 0.14, armL: -1.6, eL: 0.12, xL: 1.4 }],
      [0.48, { armR: -1.5, eR: 0.3, yaw: -0.2, lean: 0.12, wp: -0.2, lv: 0.8, armL: -1.4, eL: 0.3, armLz: 0.1, xL: 1.1, tL: 1.4, xR: 1.1, tR: 1.4 }],
      [1, { ...SETTLE }],
    ],
    staff: {
      dur: 0.66,
      // Draw the staff back head-high, sweep the head down onto the target, then the second hand leaves the
      // shaft and pushes on after the bolt, palm out.
      keys: [
        [0, { armR: -0.95, eR: 1.15, armRz: 0.1, yaw: 0.5, lean: -0.1, legL: 0.1, legR: 0, lv: 1, wp: -1.35, two: 1, oL: 0, head: 0.02 }],
        [0.12, { armR: -1.3, eR: 0.42, armRz: 0, yaw: -0.24, lean: 0.22, head: -0.1, crouch: 0.05, legL: 0.5, legR: -0.5, wp: -0.45, two: 1, oL: 0 }],
        [0.24, { armR: -1.22, eR: 0.55, wp: -0.58, lean: 0.14, yaw: -0.16, two: 1, oL: 0 }],
        [0.36, { two: 0, armL: -1.6, eL: 0.12, armLz: -0.12, ...PALM, yaw: -0.24, lean: 0.18 }],
        [0.5, { armR: -1.0, eR: 0.75, wp: -0.85, lean: 0.06, yaw: -0.08, legL: 0.4, legR: -0.4, two: 0, armL: -1.5, eL: 0.2, xL: 1.2 }],
        [1, { ...STAFF_SETTLE }],
      ],
    },
  },
  flamewave: {
    dur: 0.72,
    // Both hands start across the body on the wand side and fan out together, the free palm shoving the fire wide.
    keys: [
      [0, { armR: -1.3, eR: 0.5, armRz: -0.9, armL: -1.2, eL: 1.0, armLz: 0.5, ...PALM, xL: 1.0, yaw: -0.7, lean: 0.02, crouch: 0.06, lv: 1, wp: 0.05, wy: -SWEEP, ...PALM_R, legL: 0.05, legR: 0, head: 0 }],
      [0.3, { armR: -1.45, eR: 0.08, armRz: 0.7, yaw: 0.6, lean: 0.28, crouch: 0.12, legL: 0.5, legR: -0.45, head: -0.14, wy: SWEEP, armL: -1.35, eL: 0.15, armLz: -0.7, xL: 1.35 }],
      [0.55, { armR: -1.3, eR: 0.2, armRz: 0.6, yaw: 0.5, lean: 0.2, crouch: 0.1, wy: SWEEP * 0.8, armL: -1.35, eL: 0.2, armLz: -0.6, xL: 1.2 }],
      [1, { ...SETTLE, armLz: 0 }],
    ],
    staff: {
      dur: 0.8,
      // The head sweeps low across the front at waist height, the body turning behind it; the second hand comes
      // off the shaft at the end of the sweep and carries on out, palm shoving the fire wide.
      keys: [
        [0, { armR: -1.0, eR: 0.7, yaw: 0.8, lean: 0.05, crouch: 0.08, lv: 1, wp: -0.5, wy: SWEEP, two: 1, oL: 0, legL: 0.08, legR: -0.05, head: 0 }],
        [0.3, { armR: -1.15, eR: 0.45, yaw: -0.75, lean: 0.24, crouch: 0.14, wy: -SWEEP, wp: -0.3, head: -0.12, legL: 0.5, legR: -0.48, two: 1, oL: 0 }],
        [0.42, { two: 0, armL: -1.45, eL: 0.15, armLz: -0.8, ...PALM, yaw: -0.68 }],
        [0.55, { yaw: -0.6, wy: -SWEEP * 0.8, wp: -0.5, lean: 0.18, two: 0, armL: -1.35, eL: 0.2, armLz: -0.7, xL: 1.2 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  meteor: {
    dur: 1.0,
    // Both arms up to call the stone, the free palm open to the sky; then it is pulled down hard, palm pressing at
    // where the stone falls, the body dropping behind it.
    keys: [
      [0, { armR: -2.95, eR: 0.2, armL: -2.6, eL: 0.4, armLz: -0.25, ...SKY, head: -0.45, lean: -0.18, crouch: 0.04, legL: 0, legR: 0, lv: 1, wp: -1.6, ...SKY_R }],
      [0.2, { armR: -2.75, eR: 0.4, armRz: 0.45, armL: -2.5, eL: 0.6, armLz: -0.5, yaw: 0.16, tilt: 0.06, head: -0.46, wp: -1.4, wr: 0.3, crouch: 0.07 }],
      [0.4, { armR: -3.05, eR: 0.12, armRz: 0.05, armL: -2.9, eL: 0.2, armLz: -0.15, xL: 1.45, yaw: -0.06, tilt: 0, head: -0.52, lean: -0.26, crouch: 0, hop: 0, wp: -1.8, wr: 0 }],
      [0.48, { hop: 0.09 }],
      [0.55, { armR: -1.35, eR: 0.06, armRz: 0, armL: -1.0, eL: 0.3, armLz: 0, ...PRESS, lean: 0.36, crouch: 0.14, head: 0, legL: 0.5, legR: -0.4, hop: 0, wp: 0.3, ...PRESS_R }],
      [0.64, { armR: -1.0, armL: -0.7, yaw: -0.08, lean: 0.42, crouch: 0.18, wp: 0.45 }],
      [0.8, { armR: -1.25, eR: 0.2, yaw: 0, lean: 0.24, crouch: 0.08, wp: 0.1, armL: -0.95, eL: 0.45 }],
      [1, { ...SETTLE, armLz: 0 }],
    ],
    staff: {
      dur: 1.0,
      // The staff goes up overhead to call the stone down and the head is brought down onto where it lands; the
      // second hand then leaves the shaft and presses down after it.
      keys: [
        [0, { armR: -2.3, eR: 0.55, lv: 1, wp: -1.6, two: 1, oL: 0, head: -0.4, lean: -0.16, crouch: 0.05, legL: 0, legR: 0 }],
        [0.38, { armR: -2.45, eR: 0.45, wp: -1.57, head: -0.48, lean: -0.22, crouch: 0, hop: 0, two: 1, oL: 0 }],
        [0.47, { hop: 0.08 }],
        [0.55, { armR: -1.25, eR: 0.45, wp: -0.62, lean: 0.3, crouch: 0.14, head: 0, legL: 0.5, legR: -0.45, hop: 0, two: 1, oL: 0 }],
        [0.66, { two: 0, armL: -0.95, eL: 0.25, armLz: -0.15, ...PRESS }],
        [0.8, { armR: -1.15, eR: 0.5, wp: -0.7, lean: 0.26, crouch: 0.12, two: 0, armL: -0.9, eL: 0.3 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  // Summon Elemental: a circle drawn low over the ground, gathered in to the chest, then lifted up out of the earth.
  summonelemental: {
    dur: 0.95,
    keys: [
      [0, { armR: -1.0, eR: 0.5, armRz: 0.5, armL: -1.0, eL: 0.5, armLz: -0.5, ...PRESS, lean: 0.24, head: 0.12, crouch: 0.16, yaw: 0.3, legL: 0.3, legR: -0.3, lv: 1, wp: 0.3, hop: 0, ...PRESS_R }],
      [0.2, { armR: -1.15, armRz: -0.3, armL: -1.15, armLz: 0.3, yaw: -0.32, lean: 0.3, crouch: 0.22, wp: 0.45 }],
      [0.36, { armR: -0.8, eR: 1.6, armRz: 0, armL: -0.8, eL: 1.6, armLz: 0, ...CLAW, yaw: 0, lean: 0.16, crouch: 0.24, wp: -0.4 }],
      [0.52, { armR: -2.6, eR: 0.25, armRz: 0.35, armL: -2.6, eL: 0.25, armLz: -0.35, ...SKY, lean: -0.24, head: -0.36, crouch: 0, hop: 0.06, wp: -1.5, legL: 0.2, legR: -0.2, ...SKY_R }],
      [0.74, { armR: -2.45, armRz: 0.55, armL: -2.45, armLz: -0.55, lean: -0.18, head: -0.28, crouch: 0.03, hop: 0 }],
      [1, { ...SETTLE, armRz: 0, armLz: 0 }],
    ],
    staff: {
      dur: 0.95,
      // The staff's foot is struck down to open the circle, then the free hand lifts the elemental out of it.
      keys: [
        [0, { armR: -1.9, eR: 0.7, lv: 1, wp: -1.57, two: 1, oL: 0, crouch: 0.02, lean: -0.08, head: 0.05, legL: 0.05, legR: 0, hop: 0.04 }],
        [0.18, { armR: -0.85, eR: 0.6, wp: -1.55, crouch: 0.2, lean: 0.22, legL: 0.4, legR: -0.4, hop: 0, two: 1, oL: 0 }],
        [0.34, { two: 0, armL: -0.7, eL: 0.9, armLz: -0.2, ...CLAW, crouch: 0.22, lean: 0.24 }],
        [0.54, { armR: -1.2, eR: 0.6, wp: -1.57, two: 0, armL: -2.6, eL: 0.2, armLz: -0.3, ...SKY, lean: -0.18, head: -0.32, crouch: 0.02 }],
        [0.76, { two: 0, armL: -2.5, eL: 0.3, armLz: -0.45, lean: -0.14, head: -0.26 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  cataclysm: {
    dur: 1.3,
    // The free hand opens out to the side and climbs round into the raised wand as the storm gathers, both
    // overhead; then both drive down, palms pressing at the ground ahead.
    keys: [
      [0, { armR: -2.8, eR: 0.3, armRz: 0.4, armL: -1.6, eL: 0.3, armLz: -0.9, ...PALM, xL: 0.8, head: -0.35, lean: -0.15, yaw: 0.12, crouch: 0.03, legL: 0, legR: 0, lv: 1, wp: -1.3, wy: 0, ...SKY_R }],
      [0.2, { armRz: -0.4, wy: -0.5, yaw: -0.16, tilt: 0.05, crouch: 0.08, armL: -2.2, armLz: -0.4, xL: 1.1 }],
      [0.4, { armRz: 0.4, wy: 0.5, yaw: 0.16, tilt: -0.05, crouch: 0.05, armL: -2.6, armLz: 0.15, uL: 0.25 }],
      [0.52, { armR: -3.0, armRz: 0, eR: 0.1, armL: -2.9, eL: 0.2, armLz: 0, ...SKY, wy: 0, wp: -1.7, head: -0.5, lean: -0.26, yaw: 0, tilt: 0, crouch: 0, hop: 0 }],
      [0.59, { hop: 0.1 }],
      [0.66, { armR: -1.3, eR: 0.06, armL: -1.2, eL: 0.1, ...PRESS, wp: 0.3, lean: 0.38, crouch: 0.16, head: -0.02, legL: 0.55, legR: -0.5, hop: 0, ...PRESS_R }],
      [0.85, { armR: -1.25, armL: -1.15, lean: 0.32, crouch: 0.14 }],
      [1, { ...SETTLE, armLz: 0 }],
    ],
    staff: {
      dur: 1.3,
      // The head circles overhead gathering the storm and is driven down at the ground ahead; the second hand
      // then comes off the shaft and presses the blast into the ground.
      keys: [
        [0, { armR: -2.4, eR: 0.5, lv: 1, wp: -1.4, wy: 0, two: 1, oL: 0, head: -0.3, lean: -0.15, yaw: 0.12, crouch: 0.03, legL: 0, legR: 0 }],
        [0.2, { wy: -0.6, wp: -1.2, yaw: -0.18, tilt: 0.05, crouch: 0.08, two: 1, oL: 0 }],
        [0.4, { wy: 0.6, wp: -1.2, yaw: 0.18, tilt: -0.05, crouch: 0.05, two: 1, oL: 0 }],
        [0.52, { wy: 0, armR: -2.45, eR: 0.45, wp: -1.57, head: -0.45, lean: -0.22, yaw: 0, tilt: 0, crouch: 0, hop: 0, two: 1, oL: 0 }],
        [0.59, { hop: 0.09 }],
        [0.66, { armR: -1.25, eR: 0.45, wp: -0.62, lean: 0.34, crouch: 0.16, head: 0, legL: 0.55, legR: -0.5, hop: 0, two: 1, oL: 0 }],
        [0.7, { two: 0, armL: -1.0, eL: 0.25, armLz: -0.2, ...PRESS }],
        [0.84, { armR: -1.15, eR: 0.5, wp: -0.7, lean: 0.28, crouch: 0.14, two: 0, armL: -0.95, eL: 0.3 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  inferno: {
    dur: 0.95,
    // Crouched, both palms down near the ground drawing the heat up; then thrown up and out, fingers spread wide.
    keys: [
      [0, { crouch: 0.3, lean: 0.32, head: 0.25, armR: -0.5, eR: 0.9, armL: -0.55, eL: 0.6, armLz: -0.15, ...PRESS, legL: 0.5, legR: -0.5, hop: 0, lv: 1, wp: 0.6, ...PRESS_R }],
      [0.14, { crouch: 0, lean: -0.22, head: -0.4, hop: 0.1, legL: 0.2, legR: -0.2, armR: -2.7, eR: 0.15, armRz: 0.5, armL: -2.7, eL: 0.15, armLz: -0.5, ...FLARE, wp: -1.6, ...FLARE_R }],
      [0.3, { lean: -0.1, head: -0.28, hop: 0, crouch: 0.07, armR: -2.15, eR: 0.45, armRz: 0.75, armL: -2.15, eL: 0.45, armLz: -0.75, xL: 0.9, wp: -1.2 }],
      [0.58, { lean: -0.24, head: -0.42, crouch: 0.01, armR: -2.85, eR: 0.08, armRz: 0.42, armL: -2.85, eL: 0.08, armLz: -0.42, xL: 1.4, wp: -1.7 }],
      [1, { ...SETTLE, armRz: 0, armLz: 0 }],
    ],
    staff: {
      dur: 0.95,
      // The staff is raised in both hands with the spring up; then the second hand comes off and is flung wide,
      // fingers spread, as the fire stands up round the caster.
      keys: [
        [0, { armR: -0.8, eR: 0.6, lv: 1, wp: -1.45, two: 1, oL: 0, crouch: 0.3, lean: 0.3, head: 0.25, legL: 0.5, legR: -0.5, hop: 0 }],
        [0.14, { armR: -2.3, eR: 0.3, wp: -1.6, crouch: 0, lean: -0.2, head: -0.4, hop: 0.1, legL: 0.2, legR: -0.2, two: 1, oL: 0 }],
        [0.28, { hop: 0, crouch: 0.06, two: 0, armL: -2.4, eL: 0.2, armLz: -0.65, ...FLARE }],
        [0.6, { armR: -2.2, eR: 0.35, wp: -1.6, lean: -0.16, head: -0.35, crouch: 0.02, two: 0, armL: -2.35, armLz: -0.7 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  frostbolt: {
    dur: 0.62,
    // The free hand draws the cold in at the chest, fingers curled like a claw, then flings open beside the
    // flicking wand; the wrist snaps down after it.
    keys: [
      [0, { armR: -1.15, armRz: -0.95, eR: 0.55, yaw: -0.6, lean: -0.04, legL: 0.05, legR: 0, head: 0, armL: -0.9, eL: 1.5, armLz: 0.3, ...CLAW, lv: 1, wp: -0.15, wy: -0.9, oR: 1, xR: -0.5, tR: 0.6 }],
      [0.13, { armR: -1.55, armRz: 0.12, eR: 0.02, yaw: 0.22, lean: 0.16, head: -0.08, legL: 0.32, legR: -0.38, wp: 0, wy: 0, armL: -1.5, eL: 0.15, armLz: -0.25, ...PALM, xL: 1.35, ...PALM_R }],
      [0.3, { armRz: 0.3, yaw: 0.3, wy: 0.2, wp: -0.15, armL: -1.5, xL: 0.4 }],
      [0.5, { armR: -1.4, armRz: 0.2, eR: 0.25, yaw: 0.2, lean: 0.1, lv: 0.8, armL: -1.3, eL: 0.35, armLz: -0.1, xL: 0.6, tL: 1.2 }],
      [1, { ...SETTLE, armRz: 0, armLz: 0 }],
    ],
    staff: {
      dur: 0.66,
      // Wound across the body, the head flicks out onto the target and the frost leaves it; the second hand then
      // lets go and flicks open after it.
      keys: [
        [0, { armR: -1.05, eR: 0.95, armRz: -0.35, yaw: 0.75, lean: -0.05, lv: 1, wp: -1.1, wy: 0.9, two: 1, oL: 0, legL: 0.08, legR: 0, head: 0 }],
        [0.13, { armR: -1.28, eR: 0.45, armRz: 0, yaw: -0.28, lean: 0.2, wp: -0.45, wy: 0, head: -0.1, legL: 0.42, legR: -0.42, two: 1, oL: 0 }],
        [0.3, { yaw: -0.38, wy: -0.2, wp: -0.52, armR: -1.22, eR: 0.5, two: 1, oL: 0 }],
        [0.42, { two: 0, armL: -1.5, eL: 0.15, armLz: -0.25, ...PALM, xL: 1.3 }],
        [0.55, { yaw: -0.2, wy: -0.1, wp: -0.85, armR: -1.0, eR: 0.7, two: 0, armL: -1.35, eL: 0.3, xL: 0.7 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  icenova: {
    dur: 0.85,
    // Crouched with both hands crossed at the chest, then thrown wide, palms out, as the frost bursts.
    keys: [
      [0, { crouch: 0.26, armR: -1.2, eR: 2.1, armL: -1.2, eL: 2.1, armLz: 0.2, ...CLAW, lean: 0.32, head: 0.2, lv: 1, wp: -1.2, hop: 0, legL: 0, legR: 0, wide: 0, oR: 1, xR: -0.5, tR: 1.4 }],
      [0.14, { crouch: 0.04, armR: -1.95, eR: 0.08, armRz: 1.1, armL: -1.95, eL: 0.08, armLz: -1.1, ...PALM, xL: 1.35, lean: -0.16, head: -0.22, hop: 0.09, wp: -1.5, ...PALM_R }],
      [0.28, { crouch: 0.12, armR: -1.6, eR: 0.1, armRz: 1.2, armL: -1.6, eL: 0.1, armLz: -1.2, xL: 1.45, lean: 0.06, head: -0.05, hop: 0, wp: -1.25, legL: 0.24, legR: -0.24, wide: 0.12 }],
      [0.58, { crouch: 0.05, armR: -1.35, eR: 0.3, armRz: 0.85, armL: -1.35, eL: 0.3, armLz: -0.85, xL: 1.1, lean: -0.05, head: 0, wp: -1.0 }],
      [1, { ...SETTLE, armRz: 0, armLz: 0, wide: 0 }],
    ],
    staff: {
      dur: 0.9,
      // A turn with the staff swung round at chest height, then the foot struck into the ground to burst the
      // frost; the second hand leaves the shaft and spreads over the ground as the frost runs out.
      keys: [
        [0, { armR: -1.15, eR: 0.6, lv: 1, wp: -0.6, wy: 0, two: 1, oL: 0, armRz: 0.3, crouch: 0.14, lean: 0.1, yaw: -0.4, spin: 0, legL: 0.1, legR: -0.1 }],
        [0.13, { yaw: 0.05, spin: TAU * 0.27, two: 1, oL: 0 }],
        [0.33, { spin: TAU * 0.82, two: 1, oL: 0 }],
        [0.45, { spin: TAU, yaw: 0.2, crouch: 0.08, lean: 0.08, wp: -0.5, armR: -1.6, eR: 0.6, two: 1, oL: 0 }],
        [0.54, { armR: -0.75, eR: 0.55, wp: -1.55, yaw: 0, crouch: 0.24, lean: 0.2, head: -0.04, spin: TAU, legL: 0.5, legR: -0.45, two: 1, oL: 0 }],
        [0.64, { two: 0, armL: -0.75, eL: 0.2, armLz: -0.55, ...PRESS, spin: TAU }],
        [0.76, { armR: -0.75, eR: 0.55, wp: -1.55, crouch: 0.22, lean: 0.18, spin: TAU, two: 0, armL: -0.7, armLz: -0.65 }],
        [1, { ...STAFF_SETTLE, armLz: 0, spin: TAU }],
      ],
    },
  },
  absolutezero: {
    dur: 1.3,
    // Curled in, fingers clawed at the chest; up into the air with both hands spread; down onto the ground with
    // both palms pressed flat as the cold goes out.
    keys: [
      [0, { crouch: 0.22, lean: 0.24, head: 0.25, armR: -1.3, eR: 2.2, armRz: -0.3, armL: -1.3, eL: 2.2, armLz: 0.3, ...CLAW, lv: 1, wp: -1.3, legL: 0, legR: 0, wide: 0, oR: 1, xR: -0.5, tR: 1.4 }],
      [0.16, { crouch: 0, lean: -0.24, head: -0.42, legL: 0.2, legR: -0.2, armR: -2.2, eR: 0.1, armRz: 1.2, armL: -2.2, eL: 0.1, armLz: -1.2, ...FLARE, wp: -1.57, ...FLARE_R }],
      [0.4, { lean: -0.27, crouch: 0.02, armR: -2.4, armRz: 1.1, armL: -2.4, armLz: -1.1, xL: 1.3 }],
      [0.52, { crouch: 0.11, lean: -0.14, hop: 0, armR: -2.75, armRz: 0.8, armL: -2.75, armLz: -0.8 }],
      [0.6, { crouch: 0, hop: 0.15, legL: 0.3, legR: -0.25 }],
      [0.68, { hop: 0, crouch: 0.28, lean: 0.28, head: 0, armR: -0.6, eR: 0.3, armRz: 0.5, armL: -0.6, eL: 0.25, armLz: -0.5, ...PRESS, legL: 0.55, legR: -0.5, wp: -1.2, ...PRESS_R }],
      [0.85, { crouch: 0.24, lean: 0.24 }],
      [1, { ...SETTLE, armRz: 0, armLz: 0 }],
    ],
    staff: {
      dur: 1.3,
      // Up into the air with the staff raised in both hands, down with the foot struck in; the second hand then
      // leaves the shaft and presses flat on the ground beside it.
      keys: [
        [0, { armR: -1.2, eR: 0.8, lv: 1, wp: -1.45, two: 1, oL: 0, crouch: 0.2, lean: 0.2, head: 0.2, legL: 0, legR: 0 }],
        [0.16, { armR: -2.5, eR: 0.35, wp: -1.57, crouch: 0, lean: -0.2, head: -0.42, legL: 0.2, legR: -0.2, two: 1, oL: 0 }],
        [0.4, { armR: -2.6, lean: -0.24, crouch: 0.02, head: -0.45, two: 1, oL: 0 }],
        [0.52, { armR: -2.55, crouch: 0.11, lean: -0.14, hop: 0, two: 1, oL: 0 }],
        [0.6, { armR: -2.45, crouch: 0, hop: 0.14, legL: 0.3, legR: -0.25, two: 1, oL: 0 }],
        [0.68, { hop: 0, armR: -0.85, eR: 0.5, wp: -1.5, crouch: 0.28, lean: 0.28, head: 0, legL: 0.55, legR: -0.5, two: 1, oL: 0 }],
        [0.74, { two: 0, armL: -0.6, eL: 0.2, armLz: -0.45, ...PRESS }],
        [0.88, { crouch: 0.24, lean: 0.24, two: 0, armL: -0.6, armLz: -0.5 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  blizzard: {
    dur: 1.1,
    // The wand stirs the sky overhead while the free hand, raised and open, weaves against it.
    keys: [
      [0, { armR: -2.7, eR: 0.3, armRz: 0.4, armL: -2.0, eL: 0.6, armLz: -0.4, ...FLARE, xL: 1.0, head: -0.3, lean: -0.12, yaw: 0.14, crouch: 0.04, legL: 0, legR: 0, wide: 0, lv: 1, wp: -1.2, wy: 0.5, ...SKY_R }],
      [0.25, { armRz: -0.4, wy: -0.5, wp: -1.3, armLz: -0.7, xL: 1.3, uL: 0.35, tilt: 0.06, yaw: -0.16, crouch: 0.07, legL: 0.18, legR: -0.18, wide: 0.08 }],
      [0.5, { armRz: 0.4, wy: 0.5, wp: -1.2, armLz: -0.3, xL: 1.0, uL: -0.35, tilt: -0.06, yaw: 0.16, crouch: 0.04 }],
      [0.72, { yaw: 0, crouch: 0.05, armR: -2.2, armRz: 0, wy: 0, wp: -0.9, head: -0.15, armL: -1.6, armLz: -0.45, uL: 0, tilt: 0 }],
      [1, { ...SETTLE, armRz: 0, armLz: 0, tilt: 0, wide: 0 }],
    ],
    staff: {
      dur: 1.1,
      // The staff head stirs the sky in both hands, then the second hand comes off and weaves against it.
      keys: [
        [0, { armR: -1.9, eR: 0.4, lv: 1, wp: -1.0, wy: 0.5, two: 1, oL: 0, head: -0.3, lean: -0.12, yaw: 0.14, crouch: 0.04, legL: 0, legR: 0, wide: 0 }],
        [0.25, { wy: -0.5, wp: -1.2, yaw: -0.18, crouch: 0.07, legL: 0.18, legR: -0.18, wide: 0.08, two: 1, oL: 0 }],
        [0.38, { two: 0, armL: -2.2, eL: 0.45, armLz: -0.55, ...FLARE, xL: 1.15, uL: 0.35, tilt: 0.05 }],
        [0.5, { wy: 0.5, wp: -1.0, yaw: 0.16, crouch: 0.04, two: 0, armLz: -0.35, uL: -0.35, tilt: -0.05 }],
        [0.72, { yaw: 0, wy: 0, wp: -0.8, armR: -1.7, head: -0.15, two: 0, armL: -1.6, armLz: -0.45, uL: 0, tilt: 0 }],
        [1, { ...STAFF_SETTLE, armLz: 0, tilt: 0, wide: 0 }],
      ],
    },
  },
  glacier: {
    dur: 0.85,
    // Crouched, palms flat to the ground; then lifted up and forward, palms out, raising the ice ahead.
    keys: [
      [0, { crouch: 0.24, lean: 0.34, head: 0.2, armR: -0.5, eR: 0.3, armL: -0.5, eL: 0.3, ...PRESS, legL: 0.5, legR: -0.5, lv: 1, wp: 0.7, hop: 0, ...PRESS_R }],
      [0.15, { crouch: 0.04, lean: -0.1, head: -0.1, hop: 0.05, legL: 0.42, legR: -0.42, armR: -2.1, eR: 0.5, armL: -2.0, eL: 0.45, ...PALM, xL: 1.35, wp: -0.9, ...PALM_R }],
      [0.3, { armR: -1.7, eR: 0.8, armL: -1.65, eL: 0.75, crouch: 0.1, lean: 0.06, hop: 0, wp: -0.6, xL: 1.0 }],
      [0.52, { armR: -2.25, eR: 0.25, armL: -2.2, eL: 0.2, crouch: 0.02, lean: -0.14, head: -0.2, wp: -1.15, xL: 1.4 }],
      [1, { ...SETTLE }],
    ],
    staff: {
      dur: 0.85,
      // The staff lifted upright, then its foot driven into the ground to send the ice out ahead; the second hand
      // leaves the shaft and pushes on after the ice, palm out.
      keys: [
        [0, { armR: -1.75, eR: 0.7, lv: 1, wp: -1.55, two: 1, oL: 0, armRz: 0.3, crouch: 0.04, lean: -0.06, head: 0.05, legL: 0.05, legR: 0, hop: 0 }],
        [0.07, { hop: 0.04 }],
        [0.15, { armR: -0.75, eR: 0.55, wp: -1.5, crouch: 0.26, lean: 0.3, head: 0, legL: 0.5, legR: -0.5, hop: 0, two: 1, oL: 0 }],
        [0.3, { two: 0, armL: -1.4, eL: 0.15, armLz: -0.1, ...PALM }],
        [0.5, { armR: -0.8, eR: 0.55, wp: -1.45, crouch: 0.22, lean: 0.24, two: 0, armL: -1.35, eL: 0.2, xL: 1.2 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  spark: {
    dur: 0.5,
    // A quick snap: the free hand flicks open from the chest as the spark leaves, then drops.
    keys: [
      [0, { armR: -1.25, eR: 1.3, yaw: 0.3, lean: 0, legL: 0, legR: 0, armL: -0.9, eL: 1.4, armLz: 0.2, ...CLAW, lv: 1, wp: -0.7, oR: 1, xR: -0.5, tR: 1.2 }],
      [0.12, { armR: -1.6, eR: 0.04, yaw: -0.22, lean: 0.12, legL: 0.22, legR: -0.26, wp: 0, armL: -1.4, eL: 0.45, armLz: 0, ...PALM, xL: 1.1, ...PALM_R }],
      [0.4, { armR: -1.55, eR: 0.15, yaw: -0.18, lean: 0.1, wp: -0.2, armL: -1.15, eL: 0.55, xL: 0.6, tL: 1.2 }],
      [1, { ...SETTLE, armLz: 0 }],
    ],
    staff: {
      dur: 0.46,
      // A short flick of the head onto the target; the second hand lets go and flicks after it.
      keys: [
        [0, { armR: -0.95, eR: 1.05, lv: 1, wp: -1.05, two: 1, oL: 0, yaw: 0.2, lean: 0, legL: 0, legR: 0 }],
        [0.13, { armR: -1.25, eR: 0.5, wp: -0.45, lean: 0.1, yaw: -0.14, legL: 0.22, legR: -0.26, two: 1, oL: 0 }],
        [0.36, { armR: -1.15, eR: 0.6, wp: -0.6, two: 1, oL: 0 }],
        [0.54, { two: 0, armL: -1.35, eL: 0.45, armLz: -0.1, ...PALM, xL: 1.1 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  arcanemissiles: {
    dur: 0.75,
    // The wand flicks once for each missile; the free hand, held out open beside it, beats time with it, the
    // wrist snapping forward with each one.
    keys: [
      [0, { armR: -1.3, eR: 1.3, armL: -1.1, eL: 1.1, armLz: 0.15, ...PALM, xL: 0.5, yaw: 0.2, lean: 0, legL: 0, legR: 0, lv: 1, wp: -0.6, wy: 0.2, oR: 1, xR: 0.5, tR: 1.5 }],
      [0.09, { armR: -1.6, eR: 0.05, wp: 0, wy: FAN, lean: 0.1, yaw: -0.1, legL: 0.3, legR: -0.32, armL: -1.5, eL: 0.2, xL: 1.35, uL: 0.2, xR: 1.35 }],
      [0.165, { armR: -1.4, eR: 0.9, wp: -0.4, yaw: 0.06, lean: 0.06, armL: -1.4, eL: 0.4, xL: 0.6, xR: 0.6 }],
      [0.24, { armR: -1.6, eR: 0.05, wp: 0, wy: -FAN, lean: 0.12, yaw: -0.14, armL: -1.5, eL: 0.2, xL: 1.35, uL: -0.2, xR: 1.35 }],
      [0.315, { armR: -1.4, eR: 0.9, wp: -0.4, yaw: 0.04, lean: 0.07, armL: -1.4, eL: 0.4, xL: 0.6, xR: 0.6 }],
      [0.39, { armR: -1.62, eR: 0.02, wp: 0, wy: 0, lean: 0.18, yaw: -0.24, legL: 0.42, legR: -0.42, armL: -1.6, eL: 0.1, xL: 1.4, uL: 0, xR: 1.4 }],
      [0.55, { armR: -1.7, eR: 0.3, wp: -0.4, lean: 0.08, armL: -1.35, eL: 0.35, xL: 0.9, xR: 0.9 }],
      [1, { ...SETTLE, armLz: 0 }],
    ],
    staff: {
      dur: 0.75,
      // The head flicks onto the target once for each missile, fanning a little, the last one leaning in; the
      // second hand then comes off the shaft and sends the last one on, palm out.
      keys: [
        [0, { armR: -1.0, eR: 1.0, lv: 1, wp: -0.95, two: 1, oL: 0, wy: 0.2, yaw: 0.2, lean: 0, legL: 0, legR: 0 }],
        [0.09, { armR: -1.28, eR: 0.48, wp: -0.45, wy: FAN, lean: 0.12, yaw: -0.1, legL: 0.3, legR: -0.32, two: 1, oL: 0 }],
        [0.165, { armR: -1.12, eR: 0.7, wp: -0.75, yaw: 0.06, two: 1, oL: 0 }],
        [0.24, { armR: -1.28, eR: 0.48, wp: -0.45, wy: -FAN, lean: 0.14, yaw: -0.14, two: 1, oL: 0 }],
        [0.315, { armR: -1.12, eR: 0.7, wp: -0.75, yaw: 0.04, two: 1, oL: 0 }],
        [0.39, { armR: -1.32, eR: 0.42, wp: -0.42, wy: 0, lean: 0.2, yaw: -0.2, legL: 0.45, legR: -0.45, two: 1, oL: 0 }],
        [0.5, { two: 0, armL: -1.6, eL: 0.12, armLz: -0.1, ...PALM, xL: 1.35 }],
        [0.62, { armR: -1.15, eR: 0.6, wp: -0.65, lean: 0.1, two: 0, armL: -1.4, eL: 0.3, xL: 1.0 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  chainlightning: {
    dur: 0.8,
    // The wand held on the line and dragged across the targets; the free hand, clawed and crackling, drags with it.
    keys: [
      [0, { armR: -1.62, eR: 0.06, armL: -1.2, eL: 0.6, armLz: 0.35, ...CLAW, yaw: 0.62, lean: 0.12, legL: 0.4, legR: -0.3, lv: 1, wp: 0, wy: 0.5, oR: 1, xR: -0.5, tR: 1.4 }],
      [0.2, { uL: -0.25, xL: -0.35 }],
      [0.45, { armR: -1.62, eR: 0.06, yaw: -0.52, lean: 0.16, legL: 0.4, legR: -0.3, wy: -0.5, armL: -1.5, eL: 0.2, armLz: -0.3, uL: 0.3, xL: -0.6 }],
      [0.65, { armR: -1.55, eR: 0.12, yaw: -0.45, lean: 0.12, wy: -0.4, armL: -1.45, eL: 0.25, armLz: -0.25, uL: -0.15 }],
      [1, { ...SETTLE, armLz: 0 }],
    ],
    staff: {
      dur: 0.8,
      // The head held on the line and dragged across the targets as the lightning jumps between them; the second
      // hand then comes off the shaft, fingers clawed, and drags the last arc on.
      keys: [
        [0, { armR: -1.28, eR: 0.48, lv: 1, wp: -0.45, wy: 0.55, two: 1, oL: 0, yaw: 0.4, lean: 0.14, legL: 0.4, legR: -0.4, crouch: 0.06 }],
        [0.45, { wy: -0.5, yaw: -0.4, lean: 0.18, two: 1, oL: 0 }],
        [0.55, { two: 0, armL: -1.5, eL: 0.2, armLz: -0.3, ...CLAW, uL: 0.3 }],
        [0.68, { wy: -0.4, armR: -1.15, eR: 0.6, wp: -0.7, two: 0, armL: -1.45, eL: 0.25, armLz: -0.35, uL: -0.2 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  stormcall: {
    dur: 0.85,
    // The wand thrust at the sky to call the storm; the free hand presses down at the ground beside the hip,
    // palm flat, earthing it.
    keys: [
      [0, { armR: -1.4, eR: 1.4, armL: -0.6, eL: 0.8, ...CLAW, crouch: 0.12, hop: 0, legL: 0, legR: 0, wide: 0, lv: 1, wp: -1.2, oR: 1, xR: -0.5, tR: 1.4 }],
      [0.12, { armR: -3.0, eR: 0.05, armL: -0.5, eL: 0.3, armLz: -0.6, ...PRESS, head: -0.45, lean: -0.2, hop: 0.05, crouch: 0, legL: 0.2, legR: -0.2, wide: 0.06, wp: -1.57, ...SKY_R }],
      [0.27, { armR: -2.6, eR: 0.5, armRz: 0.3, yaw: 0.14, tilt: 0.05, head: -0.36, lean: -0.1, hop: 0, crouch: 0.07, armL: -0.65, eL: 0.5, armLz: -0.45, wp: -1.25, wr: 0.4 }],
      [0.42, { armR: -3.08, eR: 0.03, armRz: 0, yaw: -0.08, tilt: -0.03, head: -0.5, lean: -0.24, crouch: 0, armL: -0.4, eL: 0.2, armLz: -0.75, wp: -1.65, wr: 0 }],
      [0.62, { armR: -2.8, eR: 0.25, armRz: 0.14, yaw: 0, tilt: 0, head: -0.4, lean: -0.15, crouch: 0.03, armL: -0.5, armLz: -0.6, wp: -1.45 }],
      [1, { ...SETTLE, armLz: 0, wide: 0 }],
    ],
    staff: {
      dur: 0.85,
      // The staff thrust at the sky in both hands; then the second hand comes off and rises open beside it.
      keys: [
        [0, { armR: -1.2, eR: 0.9, lv: 1, wp: -1.3, two: 1, oL: 0, crouch: 0.12, hop: 0, legL: 0, legR: 0 }],
        [0.12, { armR: -2.5, eR: 0.25, wp: -1.57, head: -0.45, lean: -0.2, hop: 0.05, crouch: 0, legL: 0.2, legR: -0.2, two: 1, oL: 0 }],
        [0.26, { hop: 0, crouch: 0.06, two: 1, oL: 0 }],
        [0.4, { two: 0, armL: -2.7, eL: 0.3, armLz: -0.4, ...SKY }],
        [0.6, { armR: -2.45, eR: 0.3, head: -0.4, lean: -0.18, crouch: 0.02, two: 0, armL: -2.65, armLz: -0.45 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  tempest: {
    dur: 1.15,
    // Both hands raised, fingers to the sky, through the turn; arms flung out with it; down with both palms
    // pressed to the ground as the storm comes down.
    keys: [
      [0, { armR: -2.7, eR: 0.3, armL: -2.7, eL: 0.3, ...SKY, head: -0.3, lean: -0.1, yaw: -0.3, crouch: 0.12, hop: 0, spin: 0, legL: 0.1, legR: -0.1, lv: 1, wp: -1.57, ...SKY_R }],
      [0.14, { armR: -3.0, eR: 0.05, armL: -3.0, eL: 0.05, yaw: 0, crouch: 0.03, lean: -0.18, head: -0.4, spin: TAU * 0.22, hop: 0 }],
      [0.36, { spin: TAU * 0.76, hop: 0.2, armRz: 0.5, armLz: -0.5, ...FLARE, crouch: 0 }],
      [0.52, { spin: TAU }],
      [0.58, { spin: TAU, hop: 0, armR: -0.6, eR: 0.3, armRz: 0.4, armL: -0.6, eL: 0.3, armLz: -0.4, ...PRESS, crouch: 0.26, lean: 0.26, head: 0, legL: 0.55, legR: -0.5, wp: -1.2, ...PRESS_R }],
      [0.82, { spin: TAU, crouch: 0.22, lean: 0.22 }],
      [1, { ...SETTLE, spin: TAU, armRz: 0, armLz: 0 }],
    ],
    staff: {
      dur: 1.15,
      // Up and round with the staff in both hands and the foot struck down; the second hand then leaves the
      // shaft and presses flat on the ground beside it.
      keys: [
        [0, { armR: -2.5, eR: 0.25, lv: 1, wp: -1.57, two: 1, oL: 0, head: -0.4, lean: -0.1, yaw: -0.3, crouch: 0.12, hop: 0, spin: 0, legL: 0.1, legR: -0.1 }],
        [0.14, { yaw: 0, crouch: 0.03, lean: -0.18, spin: TAU * 0.22, hop: 0, two: 1, oL: 0 }],
        [0.36, { spin: TAU * 0.76, hop: 0.2, crouch: 0, armR: -2.6, two: 1, oL: 0 }],
        [0.52, { spin: TAU, two: 1, oL: 0 }],
        [0.58, { spin: TAU, hop: 0, armR: -0.9, eR: 0.5, wp: -1.5, crouch: 0.26, lean: 0.26, head: 0, legL: 0.55, legR: -0.5, two: 1, oL: 0 }],
        [0.7, { spin: TAU, two: 0, armL: -0.6, eL: 0.2, armLz: -0.45, ...PRESS }],
        [0.84, { spin: TAU, crouch: 0.22, lean: 0.22, two: 0, armL: -0.6, armLz: -0.5 }],
        [1, { ...STAFF_SETTLE, armLz: 0, spin: TAU }],
      ],
    },
  },
  thunderclap: {
    dur: 0.85,
    // Both hands high and open, palms facing; then brought down together and struck flat on the ground.
    keys: [
      [0, { armR: -2.85, eR: 0.5, armRz: -0.25, armL: -2.85, eL: 0.5, armLz: 0.25, oL: 1, xL: 0.2, tL: 0, head: -0.35, lean: -0.15, hop: 0, crouch: 0.02, legL: 0, legR: 0, lv: 1, wp: -1.5, oR: 1, xR: 0.2, tR: 0 }],
      [0.07, { hop: 0.07 }],
      [0.13, { armR: -0.55, eR: 0.15, armL: -0.55, eL: 0.15, armLz: 0, ...PRESS, crouch: 0.26, lean: 0.34, legL: -0.6, legR: 0.55, head: 0.06, hop: 0, wp: 0.12, ...PRESS_R }],
      [0.26, { armR: -0.95, eR: 0.4, armL: -0.95, eL: 0.4, armRz: 0.2, armLz: -0.25, crouch: 0.17, lean: 0.24, head: 0, wp: -0.2 }],
      [0.42, { armR: -0.5, eR: 0.12, armL: -0.5, eL: 0.12, armRz: 0.35, armLz: -0.45, crouch: 0.27, lean: 0.36, head: 0.06, wp: 0.15, legL: -0.6, legR: 0.55 }],
      [0.6, { armR: -0.6, eR: 0.25, armL: -0.6, eL: 0.25, crouch: 0.2, lean: 0.26, head: 0.1, legL: -0.5, legR: 0.45 }],
      [1, { ...SETTLE, armRz: 0, armLz: 0 }],
    ],
    staff: {
      dur: 0.85,
      // Up off the ground with the staff high, down onto it with the foot struck in; the second hand then leaves
      // the shaft and presses flat on the ground beside it.
      keys: [
        [0, { armR: -2.4, eR: 0.4, lv: 1, wp: -1.5, two: 1, oL: 0, armRz: 0.3, hop: 0, crouch: 0.03, head: -0.3, lean: -0.14, legL: 0.05, legR: -0.02 }],
        [0.075, { hop: 0.09 }],
        [0.14, { armR: -0.8, eR: 0.5, wp: -1.5, hop: 0, crouch: 0.28, lean: 0.3, legL: 0.6, legR: -0.55, head: 0, two: 1, oL: 0 }],
        [0.28, { two: 0, armL: -0.55, eL: 0.2, armLz: -0.4, ...PRESS }],
        [0.5, { armR: -0.8, eR: 0.5, crouch: 0.25, lean: 0.27, two: 0, armL: -0.55, armLz: -0.45 }],
        [1, { ...STAFF_SETTLE, armLz: 0 }],
      ],
    },
  },
  blink: {
    dur: 0.5,
    // Down and gathered, the hands swept back open behind the hips; up again as the caster reappears, the hands
    // drifting forward.
    keys: [
      [0, { crouch: 0.28, lean: 0.34, head: 0.1, legL: 0.4, legR: -0.4, armR: 0.5, eR: 0.3, armL: 0.5, eL: 0.3, oL: 1, xL: -0.65, tL: 0, lv: 1, wp: -0.6, oR: 1, xR: -0.65, tR: 0 }],
      [0.35, { crouch: 0.05, lean: 0.02, head: 0, armR: -0.5, eR: 0.5, armL: -0.3, eL: 0.4, xL: 0.5, tL: 0.5, wp: -1.0, xR: 0.5, tR: 0.5, legL: 0.2, legR: -0.2 }],
      [1, { ...SETTLE }],
    ],
    staff: {
      dur: 0.5,
      keys: [
        [0, { crouch: 0.3, lean: 0.35, armR: -0.6, eR: 1.1, lv: 1, wp: -0.9, two: 1, oL: 0, legL: 0.5, legR: -0.5, head: 0.2 }],
        [0.35, { crouch: 0.05, lean: 0.02, wp: -1.3, head: 0, two: 1, oL: 0 }],
        [1, STAFF_SETTLE],
      ],
    },
  },

  /* ------------------------------- paladin ------------------------------- */
  /*
   * The plain timeline is a one-handed weapon with the shield on the left arm; `heavy` is the same skill with a
   * two-hander gripped in both hands. Bolts and thrown hammers leave the weapon at `release` seconds, and the
   * great blows land then (skillcast.js waits the same beat).
   */
  // Lay on Hands: the weapon lowered point-down, the free hand lifted to the light.
  layhands: withHeavy({
    dur: 1.0,
    keys: [
      [0, { armR: -0.6, eR: 0.9, armL: -1.2, eL: 1.5, armLz: 0, lean: 0.1, head: 0.18, crouch: 0.06, lv: 0.6, wp: 0.6 }],
      [0.22, { armR: -0.75, eR: 0.95, armL: -2.7, eL: 0.25, armLz: -0.2, lean: -0.2, head: -0.45, crouch: 0.02, lv: 1, wp: 0.8 }],
      [0.6, { armL: -2.6, eL: 0.3, lean: -0.14, head: -0.36 }],
      [1, P_REST],
    ],
  }, {
    // A two-hander is raised upright before the face, head bowed, then lifted with the light.
    dur: 1.0,
    keys: [
      [0, { armR: -1.2, eR: 1.7, lean: 0.1, head: 0.24, crouch: 0.06, lv: 1, wp: -1.45, two: 1 }],
      [0.22, { armR: -1.3, eR: 1.8, head: 0.3, lean: 0.12 }],
      [0.45, { armR: -2.2, eR: 0.9, lean: -0.16, head: -0.4, crouch: 0.02 }],
      [0.7, { armR: -2.1, eR: 1.0, lean: -0.12, head: -0.3 }],
      [1, P_REST2],
    ],
  }),
  // Smite: light gathered on the raised weapon, then the point levelled at the foe.
  smite: withHeavy({
    dur: 0.72,
    release: 0.1,
    keys: [
      [0, { armR: -2.7, eR: 0.3, armL: -0.9, eL: 1.3, lean: -0.2, yaw: 0.3, head: -0.15, lv: 1, wp: -1.4, crouch: 0.02, legL: 0.05, legR: -0.02 }],
      [0.14, { armR: -1.55, eR: 0.05, yaw: -0.3, lean: 0.22, legL: 0.4, legR: -0.4, crouch: 0.05, head: -0.12, wp: 0 }],
      [0.26, { armR: -1.7, eR: 0.3, wp: -0.3, lean: 0.12 }],
      [0.5, { armR: -1.4, eR: 0.4, wp: -0.2, lv: 0.8, yaw: -0.2 }],
      [1, P_REST],
    ],
  }),
  // Consecration: the weapon raised, then driven point-down into the ground from one knee.
  consecration: withHeavy({
    dur: 1.0,
    keys: [
      [0, { armR: -2.45, eR: 0.6, armL: -1.2, eL: 1.3, lean: -0.12, head: -0.1, lv: 1, wp: -1.2, crouch: 0, legL: 0, legR: 0 }],
      [0.18, { armR: -0.85, eR: 0.5, armL: -0.9, eL: 1.2, crouch: 0.32, legL: -0.9, legR: 0.85, lean: 0.36, head: 0.32, wp: 1.3 }],
      [0.72, { armR: -0.85, eR: 0.5, crouch: 0.3, legL: -0.88, legR: 0.82, lean: 0.34, head: 0.3, wp: 1.3 }],
      [1, P_REST],
    ],
  }),
  // Crusader Strike: wound up behind the shield, a flat cleave across the body with the hips through it.
  crusader: withHeavy({
    dur: 0.72,
    release: 0.1,
    keys: [
      [0, { armR: -2.6, eR: 0.9, armRz: 0.5, armL: -1.1, eL: 1.3, yaw: 0.7, lean: -0.1, legL: 0.05, legR: 0, crouch: 0.05, head: 0, wp: -0.3 }],
      [0.14, { armR: -1.3, eR: 0.1, armRz: -0.5, armL: -0.6, eL: 1.0, yaw: -0.8, lean: 0.26, crouch: 0.08, legL: 0.5, legR: -0.5, head: -0.14, wp: 0.5 }],
      [0.3, { armR: -0.9, eR: 0.3, armRz: -0.8, yaw: -0.95, lean: 0.22, wp: 0.6 }],
      [0.55, { armR: -0.8, eR: 0.5, armRz: -0.4, yaw: -0.5, lean: 0.12, wp: 0.3 }],
      [1, P_REST],
    ],
  }),
  // Judgment: a leap, both feet off the ground, and the weapon brought straight down the line.
  judgment: withHeavy({
    dur: 0.85,
    release: 0.17,
    keys: [
      [0, { hop: 0, armR: -2.95, eR: 0.35, armL: -1.3, eL: 1.2, lean: -0.24, yaw: 0.2, legL: -0.1, legR: 0.1, head: -0.05, crouch: 0.03, wp: -0.35 }],
      [0.1, { hop: 0.16, legL: -0.45, legR: 0.35, crouch: 0 }],
      [0.2, { hop: 0, armR: -0.86, eR: 0.08, armL: -0.7, eL: 1.1, lean: 0.52, yaw: -0.16, crouch: 0.21, legL: -0.66, legR: 0.58, head: -0.14, wp: 0.75 }],
      [0.34, { armR: -0.74, eR: 0.16, lean: 0.46, crouch: 0.17, wp: 0.85 }],
      [0.56, { armR: -0.72, eR: 0.22, lean: 0.42, crouch: 0.17, legL: -0.62, legR: 0.55 }],
      [1, P_REST],
    ],
  }),
  // Lightbringer's Verdict: coiled low, sprung off both feet, and the whole weight dropped through the weapon.
  lightbringer: withHeavy({
    dur: 1.15,
    release: 0.3,
    keys: [
      [0, { armR: -1.0, eR: 1.2, armRz: 0.5, armL: -1.0, eL: 1.3, yaw: 0.75, lean: 0.14, crouch: 0.2, legL: -0.1, legR: 0.1, head: 0, hop: 0, wp: -0.2 }],
      [0.07, { armR: -2.4, eR: 0.7, armRz: 0.25, yaw: 0.6, lean: -0.1, crouch: 0.02, legL: -0.2, legR: 0.2, hop: 0 }],
      [0.15, { armR: -2.9, eR: 0.5, armRz: 0.1, yaw: 0.45, lean: -0.28, crouch: 0, hop: 0.19, legL: -0.45, legR: 0.35, head: 0.05, wp: -0.5 }],
      [0.2, { armR: -2.05, eR: 0.42, lean: 0.06, wp: 0.05 }],
      [0.26, { armR: -0.84, eR: 0.06, armRz: -0.1, armL: -0.5, eL: 1.0, yaw: -0.3, lean: 0.58, crouch: 0.29, hop: 0, legL: -0.72, legR: 0.64, head: -0.16, wp: 0.85 }],
      [0.38, { armR: -0.72, eR: 0.14, lean: 0.5, crouch: 0.24, wp: 0.75 }],
      [0.62, { armR: -0.7, eR: 0.2, yaw: -0.24, lean: 0.46, crouch: 0.23, legL: -0.68, legR: 0.6, head: -0.12, wp: 0.62 }],
      [1, P_REST],
    ],
  }),
  // Divine Storm: wound up tall, one sweeping turn stepped round with the weapon out at arm's length, and braced.
  divinestorm: withHeavy({
    dur: 0.82,
    keys: [
      [0, { armR: -1.6, eR: 0.9, armRz: -0.15, armL: -1.1, eL: 1.3, armLz: -0.1, crouch: 0.12, spin: 0, lean: 0.02, yaw: -0.5, legL: 0.1, legR: -0.1, wide: 0, head: 0, lv: 1, wp: -0.1, wy: -0.3 }],
      [0.18, { armR: -1.62, eR: 0.1, armRz: 0.95, armL: -1.2, eL: 1.0, armLz: -0.5, crouch: 0.08, lean: 0.04, yaw: 0.05, spin: TAU * 0.25, wide: 0.04, wy: 1.15 }],
      [0.5, { armR: -1.5, eR: 0.1, armRz: 1.0, armL: -1.2, eL: 1.0, crouch: 0.1, yaw: 0.1, spin: TAU * 0.85, wp: 0.08, wy: 1.2 }],
      [0.68, { armR: -1.2, eR: 0.3, armRz: 0.95, armL: -1.25, eL: 1.1, armLz: -0.2, crouch: 0.17, lean: 0.12, yaw: 0.4, spin: TAU, legL: -0.32, legR: 0.3, wide: 0.1, head: -0.05, wp: 0.15, wy: 1.2 }],
      [1, { ...P_REST, spin: TAU }],
    ],
  }, {
    // Both hands on the hilt, the blade held level and carried round by the body.
    dur: 0.82,
    keys: [
      [0, { armR: -1.45, eR: 0.7, armRz: 0, crouch: 0.15, spin: 0, lean: 0.08, yaw: -0.55, legL: 0.1, legR: -0.1, wide: 0, head: 0, lv: 1, wp: -0.05, wy: -0.35, two: 1 }],
      [0.18, { armR: -1.5, eR: 0.2, armRz: 0.3, crouch: 0.12, lean: 0, yaw: 0.05, spin: TAU * 0.24, wide: 0.05, wy: 0.6 }],
      [0.5, { armR: -1.45, eR: 0.2, crouch: 0.13, lean: 0, yaw: 0.1, spin: TAU * 0.84, wp: 0.05, wy: 0.7 }],
      [0.68, { armR: -1.15, eR: 0.35, crouch: 0.2, lean: 0.12, yaw: 0.38, spin: TAU, legL: -0.32, legR: 0.3, wide: 0.12, head: -0.05, wp: 0.15, wy: 0.75 }],
      [1, { ...P_REST2, spin: TAU }],
    ],
  }),
  faithshield: withHeavy({
    dur: 0.85,
    keys: [
      [0, { armL: -1.0, eL: 1.2, crouch: 0.05, armR: -0.8, eR: 0.8, lean: 0, yaw: 0 }],
      [0.16, { armL: -1.9, eL: 0.4, yaw: 0.42, lean: 0.14, crouch: 0.16, legL: -0.45, legR: 0.4, armR: -2.2, eR: 0.5, head: 0.08 }],
      [0.7, { armL: -1.85, eL: 0.45, yaw: 0.4, lean: 0.12, crouch: 0.15, armR: -2.1, eR: 0.5 }],
      [1, P_REST],
    ],
  }),
  // Avenger's Shield: thrown off the shield arm either way; a two-hander stays in the other hand for the throw.
  avengershield: {
    dur: 0.7,
    release: 0.1,
    keys: [
      [0, { armL: -1.0, eL: 1.9, armLz: 0.35, yaw: 0.72, lean: -0.05, crouch: 0.08, legL: -0.05, legR: 0.05, head: 0 }],
      [0.14, { armL: -1.62, eL: 0.06, armLz: -0.3, yaw: -0.52, lean: 0.24, head: -0.12, legL: -0.5, legR: 0.4 }],
      [0.45, { armL: -1.5, eL: 0.12, yaw: -0.42, lean: 0.18 }],
      [1, { ...SETTLE, armLz: 0 }],
    ],
  },
  // Hammer of Justice: a backhand whip from the off hip; the hammer leaves the weapon as it comes level.
  hammerofjustice: withHeavy({
    dur: 0.66,
    release: 0.12,
    keys: [
      [0, { armR: -1.0, eR: 1.7, armRz: -0.7, yaw: 0.7, lean: 0.05, crouch: 0.08, armL: -0.9, eL: 1.4, legL: 0, legR: 0, lv: 0.5, wp: -0.4, wy: -1.2 }],
      [0.18, { armR: -1.5, eR: 0.08, armRz: 0.3, yaw: -0.5, lean: 0.2, head: -0.1, legL: 0.35, legR: -0.4, lv: 1, wp: 0, wy: 0 }],
      [0.34, { armRz: 0.6, yaw: -0.62, lean: 0.14, wy: 0.5 }],
      [0.6, { armR: -1.2, eR: 0.4, armRz: 0.3, yaw: -0.3, wy: 0.2, lv: 0.6 }],
      [1, P_REST],
    ],
  }),
  // Hammer of Wrath: cocked behind the head, a long step, and an overhand hurl with the back in it.
  hammerofwrath: withHeavy({
    dur: 0.9,
    release: 0.2,
    keys: [
      [0, { armR: -2.6, eR: 1.9, yaw: 0.6, lean: -0.24, legL: -0.08, legR: 0.1, armL: -1.4, eL: 0.4, head: 0.08, crouch: 0.04, lv: 0, wp: -0.6 }],
      [0.09, { armR: -2.85, eR: 1.7, yaw: 0.75, lean: -0.32, lv: 0 }],
      [0.22, { armR: -1.35, eR: 0.05, yaw: -0.6, lean: 0.42, crouch: 0.12, legL: -0.62, legR: 0.56, armL: -0.3, eL: 0.8, head: -0.2, lv: 1, wp: 0.15 }],
      [0.36, { armR: -0.6, eR: 0.1, yaw: -0.75, lean: 0.46, wp: 0.6 }],
      [0.62, { armR: -0.7, eR: 0.3, yaw: -0.4, lean: 0.25, wp: 0.3, lv: 0.5 }],
      [1, P_REST],
    ],
  }),
  divineprotection: withHeavy({
    dur: 1.1,
    keys: [
      [0, { crouch: 0.1, armR: -1.2, eR: 1.6, armL: -1.2, eL: 1.6 }],
      [0.2, { crouch: 0.32, legL: -0.92, legR: 0.82, armR: -1.42, eR: 2.05, armRz: -0.25, armL: -1.42, eL: 2.05, armLz: 0.25, head: 0.28, lean: 0.2 }],
      [0.55, { crouch: 0.3, legL: -0.9, legR: 0.8, armR: -2.6, eR: 0.3, armL: -2.6, eL: 0.3, head: -0.3, lean: -0.12 }],
      [0.8, { crouch: 0.26, legL: -0.85, legR: 0.75, armR: -2.55, eR: 0.3, armL: -2.55, eL: 0.3, head: -0.28, lean: -0.1 }],
      [1, P_REST],
    ],
  }),
  // Holy Nova: gathered at the chest, then thrown open with the feet leaving the ground.
  holynova: withHeavy({
    dur: 0.9,
    keys: [
      [0, { armR: -1.2, eR: 2.0, armRz: -0.3, armL: -1.2, eL: 2.0, armLz: 0.3, crouch: 0.2, lean: 0.3, head: 0.3, legL: 0, legR: 0, wide: 0, hop: 0 }],
      [0.16, { armR: -1.6, eR: 0.2, armRz: 1.1, armL: -1.6, eL: 0.2, armLz: -1.1, crouch: 0, lean: -0.3, head: -0.4, hop: 0.16, legL: -0.12, legR: 0.12, wide: 0.08 }],
      [0.38, { hop: 0, crouch: 0.1 }],
      [0.5, { armR: -1.5, eR: 0.25, armRz: 1.0, armL: -1.5, eL: 0.25, armLz: -1.0, lean: -0.24, head: -0.3, crouch: 0.03 }],
      [1, P_REST],
    ],
  }),
  // Retribution Aura: the weapon upright before the face in salute, then thrust at the sky.
  retribution: withHeavy({
    dur: 0.95,
    keys: [
      [0, { armR: -1.3, eR: 1.9, armL: -1.0, eL: 1.5, lean: 0.06, head: 0.16, lv: 1, wp: -1.5, crouch: 0.04, legL: 0, legR: 0 }],
      [0.3, { armR: -1.35, eR: 1.95, head: 0.2 }],
      [0.46, { armR: -2.9, eR: 0.1, lean: -0.14, head: -0.3, legL: -0.3, legR: 0.3 }],
      [0.72, { armR: -2.85, eR: 0.15, lean: -0.1 }],
      [1, P_REST],
    ],
  }),
  // Blessing of Might: the weapon driven overhead, fist to the heart, then hauled down as the strength lands.
  blessingofmight: withHeavy({
    dur: 0.9,
    keys: [
      [0, { armR: -0.8, eR: 1.2, armL: -0.6, eL: 1.6, armLz: 0, crouch: 0.1, lean: 0.14, head: 0, hop: 0, legL: 0, legR: 0, wide: 0, lv: 0.5, wp: -0.8 }],
      [0.2, { armR: -3.0, eR: 0.05, armL: -1.1, eL: 2.3, armLz: 0.3, crouch: 0, lean: -0.2, head: -0.35, hop: 0.07, lv: 1, wp: -1.5 }],
      [0.32, { hop: 0, crouch: 0.05 }],
      [0.55, { armR: -2.9, eR: 0.1, crouch: 0.01, lean: -0.16 }],
      [0.72, { armR: -1.6, eR: 1.8, armL: -1.2, eL: 2.2, crouch: 0.12, lean: 0.1, head: 0.05, legL: -0.24, legR: 0.24, wide: 0.08, wp: -1.3 }],
      [1, P_REST],
    ],
  }),
  // Divine Ascension: drawn up off the ground as the arms open, held in the light, set down on one knee.
  divineascension: withHeavy({
    dur: 1.3,
    // Lifted by the light, not jumped.
    floats: true,
    keys: [
      [0, { crouch: 0.3, lean: 0.3, head: 0.3, armR: -0.4, eR: 0.6, armRz: 0, armL: -0.4, eL: 0.6, armLz: 0, legL: -0.6, legR: 0.6, hop: 0 }],
      [0.12, { crouch: 0.02, lean: 0, head: -0.1, armR: -0.6, eR: 0.5, armRz: 0.5, armL: -0.6, eL: 0.5, armLz: -0.5, hop: 0.02 }],
      [0.34, { crouch: 0, hop: 0.38, lean: -0.26, head: -0.46, armR: -1.2, eR: 0.25, armRz: 1.15, armL: -1.2, eL: 0.25, armLz: -1.15, legL: 0.12, legR: 0 }],
      [0.58, { hop: 0.44, lean: -0.3, head: -0.5, armR: -1.45, armRz: 1.2, armL: -1.45, armLz: -1.2, legL: 0.16, legR: 0.04 }],
      [0.76, { hop: 0, crouch: 0.24, lean: 0.2, head: -0.02, armR: -0.6, eR: 0.5, armRz: 0.3, armL: -0.6, eL: 0.5, armLz: -0.3, legL: -0.6, legR: 0.6 }],
      [1, P_REST],
    ],
  }, null, false),
  // Guardian of Light: down behind the shield with the weapon planted, then up as the wings open.
  guardianoflight: withHeavy({
    dur: 1.15,
    keys: [
      [0, { crouch: 0.1, armL: -1.2, eL: 1.2, armLz: 0, armR: -0.9, eR: 0.9, lv: 0.6, wp: 0.6, lean: 0.1, head: 0, legL: 0, legR: 0 }],
      [0.2, { crouch: 0.36, legL: -0.95, legR: 0.85, armL: -1.6, eL: 0.9, armLz: 0.2, armR: -1.25, eR: 1.3, lean: 0.24, head: 0.34, lv: 1, wp: 0.95 }],
      [0.5, { crouch: 0.34, head: 0.3, wp: 0.95, armR: -1.25, eR: 1.3 }],
      [0.68, { crouch: 0.04, legL: -0.3, legR: 0.3, armL: -1.4, eL: 1.0, armR: -2.8, eR: 0.15, lean: -0.12, head: -0.25, wp: -1.5 }],
      [0.82, { armR: -2.75 }],
      [1, P_REST],
    ],
  }, {
    // A two-hander is held upright before the bowed head on one knee, then lifted as the wings open.
    dur: 1.15,
    keys: [
      [0, { crouch: 0.1, armR: -1.1, eR: 1.5, lv: 1, wp: -1.3, lean: 0.1, head: 0, legL: 0, legR: 0, two: 1 }],
      [0.2, { crouch: 0.36, legL: -0.95, legR: 0.85, armR: -1.2, eR: 1.7, lean: 0.22, head: 0.36, wp: -1.5 }],
      [0.5, { crouch: 0.34, head: 0.32, armR: -1.2, eR: 1.7 }],
      [0.68, { crouch: 0.04, legL: -0.3, legR: 0.3, armR: -2.3, eR: 0.8, lean: -0.12, head: -0.25 }],
      [0.82, { armR: -2.25 }],
      [1, P_REST2],
    ],
  }),

  /* -------------------------------- rogue --------------------------------- */
  /*
   * One short weapon in the right hand (a dagger, a one-handed sword or a mace); the left is free, or behind a
   * shield, and balances, guards or works the trick. One timeline each: nothing a rogue fights with is held in two
   * hands. Blows land about a tenth of a second after the press, as a warrior's do, so they agree with the hit,
   * which is dealt on the press. Death Mark alone marks its foe first; its plunge lands at `release`.
   */
  // Stealth: down into a crouch, the cloak drawn across the body and the blade tucked back out of the light.
  stealth: {
    dur: 0.6,
    keys: [
      [0, { crouch: 0.04, lean: 0.02, head: -0.05, armL: -0.9, eL: 0.6, armLz: -0.7, armR: -0.5, eR: 0.5, armRz: 0.3, yaw: 0.2, legL: 0.1, legR: -0.1 }],
      [0.22, { crouch: 0.3, lean: 0.34, head: 0.3, armL: -1.7, eL: 1.2, armLz: 0.55, armR: 0.05, eR: 0.9, armRz: 0, yaw: -0.3, legL: -0.55, legR: 0.5, lv: 1, wp: 2.95 }],
      [0.68, { crouch: 0.28, lean: 0.3, head: 0.24, armL: -1.65, eL: 1.2, armLz: 0.5, armR: 0.05, eR: 0.85, yaw: -0.24, legL: -0.5, legR: 0.46, lv: 1, wp: 2.95 }],
      [1, R_REST],
    ],
  },
  // Sinister Strike: the point cocked at the hip, then a straight lunge onto the front foot.
  sinisterstrike: {
    dur: 0.6,
    keys: [
      [0, { armR: -0.15, eR: 1.4, armRz: 0.1, armL: -1.0, eL: 1.3, armLz: 0.1, yaw: 0.36, lean: 0.06, crouch: 0.1, legL: 0.05, legR: 0.02, head: 0, lv: 1, wp: 0, wy: 0 }],
      [0.17, { armR: -1.52, eR: 0.04, armRz: -0.08, armL: 0.45, eL: 0.5, armLz: -0.3, yaw: -0.58, lean: 0.32, crouch: 0.12, legL: 0.5, legR: -0.6, head: -0.16 }],
      [0.35, { armR: -1.46, eR: 0.1, yaw: -0.5, lean: 0.27, crouch: 0.11, legL: 0.46, legR: -0.55, lv: 1 }],
      [0.56, { armR: -0.8, eR: 1.1, armL: -0.3, eL: 0.6, armLz: -0.1, yaw: -0.15, lean: 0.12, crouch: 0.06, legL: 0.3, legR: -0.3, lv: 0.7 }],
      [1, R_REST],
    ],
  },
  // Gouge: the off hand, clawed, raked across at eye height; the blade waits behind.
  gouge: {
    dur: 0.6,
    keys: [
      [0, { armL: -1.9, eL: 1.9, armLz: -0.55, ...CLAW, armR: -0.2, eR: 1.0, armRz: 0.1, yaw: -0.3, lean: 0.04, crouch: 0.08, legL: -0.05, legR: 0.05, head: 0 }],
      [0.15, { armL: -1.86, eL: 0.12, armLz: 0.3, xL: -0.75, armR: 0, eR: 0.9, yaw: 0.5, lean: 0.24, crouch: 0.1, legL: -0.55, legR: 0.45, head: -0.12 }],
      [0.36, { armL: -1.6, eL: 0.5, armLz: 0.75, uL: -0.2, yaw: 0.62, lean: 0.2 }],
      [0.6, { armL: -1.0, eL: 1.0, armLz: 0.3, armR: -0.4, eR: 0.8, yaw: 0.2, lean: 0.1, crouch: 0.06, legL: -0.3, legR: 0.25 }],
      [1, R_REST],
    ],
  },
  // Ambush: the blade reversed overhead, the off hand reaching for the foe, then the whole weight plunged down.
  ambush: {
    dur: 0.75,
    keys: [
      [0, { armR: -2.9, eR: 0.75, armRz: 0.1, armL: -1.35, eL: 0.5, armLz: 0, lean: -0.2, yaw: 0.35, hop: 0, crouch: 0.02, legL: -0.02, legR: 0.05, head: 0.05, lv: 1, wp: 0.9 }],
      [0.07, { hop: 0.07 }],
      [0.14, { armR: -0.9, eR: 0.3, armRz: -0.1, armL: 0.2, eL: 0.9, lean: 0.49, yaw: -0.3, hop: 0, crouch: 0.17, legL: -0.62, legR: 0.52, head: -0.12, wp: 1.26 }],
      [0.46, { armR: -0.88, eR: 0.36, lean: 0.46, yaw: -0.24, crouch: 0.16, legL: -0.58, legR: 0.5, head: -0.1, lv: 1, wp: 1.22 }],
      [0.66, { armR: -0.8, eR: 0.8, armL: -0.3, eL: 0.7, lean: 0.2, crouch: 0.1, legL: -0.3, legR: 0.3, head: 0, lv: 0.6, wp: 0.6 }],
      [1, R_REST],
    ],
  },
  // Evasion: a sway off the line to one side and back through to the other, the arms out for balance.
  evasion: {
    dur: 0.8,
    keys: [
      [0, { tilt: 0.2, yaw: 0.3, lean: -0.06, crouch: 0.1, legL: -0.12, legR: 0.12, wide: 0.06, armR: -0.7, eR: 0.9, armRz: 0.3, armL: -0.7, eL: 0.9, armLz: -0.3, head: 0, headYaw: -0.15 }],
      [0.18, { tilt: 0.42, yaw: 0.55, lean: -0.14, crouch: 0.2, legL: -0.34, legR: 0.34, wide: 0.17, armR: -0.4, eR: 0.7, armRz: 0.7, armL: -1.2, eL: 1.2, armLz: -0.15, head: -0.06, headYaw: -0.3 }],
      [0.32, { crouch: 0.13 }],
      [0.46, { tilt: -0.4, yaw: -0.5, lean: -0.1, crouch: 0.2, legL: -0.3, legR: 0.3, wide: 0.17, armR: -1.2, eR: 1.2, armRz: 0.15, armL: -0.4, eL: 0.7, armLz: -0.7, head: -0.04, headYaw: 0.3 }],
      [0.7, { tilt: 0.14, yaw: 0.16, lean: 0, crouch: 0.1, legL: -0.2, legR: 0.2, wide: 0.08, armR: -0.7, eR: 0.8, armRz: 0.3, armL: -0.6, eL: 0.7, armLz: -0.3, headYaw: 0 }],
      [1, R_REST],
    ],
  },
  // Kidney Shot: sunk low, the weapon hooked in under the ribs from wide on the right.
  kidneyshot: {
    dur: 0.64,
    keys: [
      [0, { armR: 0.12, eR: 1.3, armRz: 0.65, armL: -1.1, eL: 1.4, armLz: 0.1, yaw: 0.45, lean: 0.1, crouch: 0.16, legL: -0.05, legR: 0.08, head: 0, lv: 1, wp: 0.1, wy: 0.3 }],
      [0.155, { armR: -1.05, eR: 1.04, armRz: -0.4, armL: -0.5, eL: 1.0, armLz: -0.2, yaw: -0.66, lean: 0.3, crouch: 0.24, legL: -0.6, legR: 0.5, head: -0.1, wp: 0.05, wy: -0.62 }],
      [0.38, { armR: -1.0, eR: 1.0, armRz: -0.45, yaw: -0.74, lean: 0.26, crouch: 0.22, lv: 1, wy: -0.68 }],
      [0.6, { armR: -0.6, eR: 0.9, armRz: -0.1, armL: -0.5, eL: 0.7, yaw: -0.3, lean: 0.12, crouch: 0.1, legL: -0.3, legR: 0.3, head: 0.04, wy: -0.3, lv: 0.6 }],
      [1, R_REST],
    ],
  },
  // Shadowstep: arriving low with the arms swept back, then out of the crouch in a long lunge at the foe's back.
  shadowstep: {
    dur: 0.55,
    keys: [
      [0, { crouch: 0.32, lean: 0.4, head: 0.22, armR: 0.5, eR: 0.5, armRz: 0.1, armL: 0.5, eL: 0.4, armLz: -0.1, yaw: 0.2, legL: -0.5, legR: 0.5, lv: 0.6, wp: 0.3 }],
      [0.32, { crouch: 0.14, lean: 0.3, head: 0.02, armR: -1.35, eR: 0.3, armRz: 0, armL: 0.7, eL: 0.3, armLz: -0.25, yaw: -0.45, legL: 0.65, legR: -0.75, lv: 1, wp: 0 }],
      [0.62, { crouch: 0.12, lean: 0.24, armR: -1.25, eR: 0.4, yaw: -0.36, legL: 0.58, legR: -0.66, lv: 1 }],
      [1, R_REST],
    ],
  },
  // Fan of Knives: both hands crossed at the chest, then flung wide through one full turn.
  fanofknives: {
    dur: 0.66,
    keys: [
      [0, { armR: -1.25, eR: 1.9, armRz: -0.4, armL: -1.25, eL: 1.9, armLz: 0.4, oL: 0, crouch: 0.16, lean: 0.14, head: 0.08, spin: 0, yaw: -0.4, hop: 0, legL: 0.08, legR: -0.08, wide: 0 }],
      [0.14, { armR: -1.5, eR: 0.08, armRz: 1.1, armL: -1.5, eL: 0.08, armLz: -1.1, ...FLARE, crouch: 0.06, lean: 0.02, head: -0.04, yaw: 0.05, spin: TAU * 0.2, hop: 0 }],
      [0.34, { spin: TAU * 0.56, hop: 0.08 }],
      [0.54, { spin: TAU * 0.92, hop: 0 }],
      [0.66, { armR: -1.4, eR: 0.15, armRz: 1.0, armL: -1.4, eL: 0.15, armLz: -1.0, crouch: 0.12, lean: 0.08, yaw: 0.15, legL: -0.2, legR: 0.2, wide: 0.1, spin: TAU }],
      [1, { ...R_REST, spin: TAU }],
    ],
  },
  // Crippling Poison: the off hand cupped at the chest, the blade drawn across it, then flicked up to look at.
  cripplingpoison: {
    dur: 0.8,
    keys: [
      [0, { armL: -1.35, eL: 1.3, armLz: 0.3, ...CUP, armR: -1.35, eR: 1.4, armRz: -0.6, lean: 0.1, head: 0.3, yaw: 0.2, crouch: 0.05, legL: 0, legR: 0, lv: 1, wp: 0.1, wy: -1.3 }],
      [0.38, { armR: -1.15, eR: 1.0, armRz: 0.5, armL: -1.35, eL: 1.3, armLz: 0.3, oL: 1, yaw: -0.25, head: 0.26, wy: -0.9, wp: 0 }],
      [0.54, { armR: -1.95, eR: 0.6, armRz: 0.2, armL: -0.7, eL: 0.9, armLz: 0, oL: 0, lean: -0.04, head: -0.08, yaw: -0.1, wy: 0, wp: -1.25 }],
      [0.72, { armR: -1.85, eR: 0.7, lv: 1, wp: -1.2 }],
      [1, R_REST],
    ],
  },
  // Sprint: coiled, then thrown forward into the run with the arms pumping. A moving hunter keeps their own legs.
  sprint: {
    dur: 0.8,
    keys: [
      [0, { crouch: 0.2, lean: 0.3, head: 0.1, armR: -0.9, eR: 1.4, armL: 0.3, eL: 1.3, yaw: 0.2, legL: -0.5, legR: 0.5 }],
      [0.2, { crouch: 0.08, lean: 0.44, head: -0.14, armR: 0.2, eR: 1.4, armL: -1.1, eL: 1.5, yaw: -0.28, legL: 0.6, legR: -0.72 }],
      [0.45, { crouch: 0.1, lean: 0.4, head: -0.12, armR: -1.1, eR: 1.5, armL: 0.3, eL: 1.4, yaw: 0.28, legL: -0.7, legR: 0.6 }],
      [0.7, { crouch: 0.08, lean: 0.32, head: -0.08, armR: 0.1, eR: 1.3, armL: -0.9, eL: 1.4, yaw: -0.2, legL: 0.5, legR: -0.55 }],
      [1, R_REST],
    ],
  },
  // Eviscerate: from low across the body, the blade ripped up and out past the far shoulder, the legs driving it.
  eviscerate: {
    dur: 0.72,
    keys: [
      [0, { armR: -0.56, eR: 0.75, armRz: -0.65, armL: -0.9, eL: 1.3, armLz: 0.1, yaw: 0.4, lean: 0.36, crouch: 0.28, legL: -0.45, legR: 0.42, head: -0.05, hop: 0, lv: 1, wp: 0.55, wy: -0.5 }],
      [0.152, { armR: -2.5, eR: 0.25, armRz: 0.4, armL: 0.3, eL: 0.6, armLz: -0.3, yaw: -0.52, lean: -0.14, crouch: 0.02, legL: -0.35, legR: 0.3, head: -0.1, hop: 0.08, wp: -1.1, wy: 0.2 }],
      [0.25, { hop: 0 }],
      [0.4, { armR: -2.7, eR: 0.35, armRz: 0.5, yaw: -0.6, lean: -0.18, crouch: 0.04, lv: 1, wp: -1.3, wy: 0.3 }],
      [0.62, { armR: -1.6, eR: 0.9, armRz: 0.2, armL: -0.4, eL: 0.7, armLz: 0, yaw: -0.25, lean: 0, head: 0, wp: -0.6, wy: 0, lv: 0.6 }],
      [1, R_REST],
    ],
  },
  // Smoke Bomb: swung underarm from behind the hip and let go at the feet, then the weapon arm thrown across the face.
  smokebomb: {
    dur: 0.72,
    keys: [
      [0, { armL: 0.7, eL: 0.35, armLz: -0.15, oL: 0, xL: 0, tL: 0.6, uL: 0, crouch: 0.14, lean: 0.2, yaw: -0.3, legL: 0.08, legR: -0.05, armR: -0.7, eR: 0.8, armRz: 0, head: 0.12 }],
      [0.15, { armL: -0.62, eL: 0.12, armLz: 0, oL: 1, xL: 0.7, tL: 1.5, crouch: 0.22, lean: 0.34, yaw: 0.3, legL: 0.42, legR: -0.42, head: 0.24 }],
      [0.36, { armL: -0.3, eL: 0.4, crouch: 0.1, lean: 0.04, yaw: 0.45, armR: -1.7, eR: 1.9, armRz: -0.35, head: 0.1, legL: 0.38, legR: -0.36 }],
      [0.66, { armR: -1.6, eR: 1.8, armRz: -0.3, yaw: 0.36, crouch: 0.08, head: 0.05 }],
      [1, R_REST],
    ],
  },
  // Blade Flurry: four cuts, forehand and backhand by turns, then the point put through the middle of them.
  bladeflurry: {
    dur: 0.9,
    keys: [
      [0, { armR: -1.9, eR: 0.9, armRz: 0.6, armL: -0.8, eL: 1.5, armLz: 0.2, yaw: 0.5, lean: 0.06, crouch: 0.1, legL: 0.05, legR: 0, head: 0, lv: 1, wp: -0.3, wy: 0.6 }],
      [0.12, { armR: -1.2, eR: 0.2, armRz: -0.6, armLz: -0.2, yaw: -0.55, lean: 0.2, crouch: 0.13, legL: 0.26, legR: -0.28, wp: 0.3, wy: -0.8 }],
      [0.24, { armR: -1.7, eR: 0.2, armRz: 0.7, armLz: 0.2, yaw: 0.5, lean: 0.12, crouch: 0.08, wp: -0.2, wy: 0.8 }],
      [0.36, { armR: -1.1, eR: 0.15, armRz: -0.65, armLz: -0.2, yaw: -0.6, lean: 0.24, crouch: 0.14, legL: 0.36, legR: -0.38, wp: 0.35, wy: -0.85 }],
      [0.48, { armR: -1.75, eR: 0.2, armRz: 0.75, armLz: 0.2, yaw: 0.55, lean: 0.12, crouch: 0.08, wp: -0.25, wy: 0.85 }],
      [0.62, { armR: -1.55, eR: 0.05, armRz: 0, armL: 0.3, eL: 0.6, armLz: -0.3, yaw: -0.45, lean: 0.3, crouch: 0.12, legL: 0.5, legR: -0.58, head: -0.14, wp: 0, wy: 0 }],
      [0.76, { armR: -1.4, eR: 0.3, yaw: -0.36, lean: 0.22, lv: 1 }],
      [1, R_REST],
    ],
  },
  // Vanish: the cloak arm swept wide and across the face, and the hunter dropped to a knee behind it.
  vanish: {
    dur: 0.6,
    keys: [
      [0, { armL: -1.6, eL: 0.4, armLz: -0.9, armR: -0.5, eR: 0.7, armRz: 0.1, yaw: -0.3, lean: -0.06, crouch: 0.02, legL: 0.1, legR: -0.1, head: -0.05 }],
      [0.2, { armL: -2.7, eL: 1.4, armLz: 0.75, yaw: 0.5, lean: 0.1, crouch: 0.12, head: 0.2, legL: -0.3, legR: 0.3 }],
      [0.42, { armL: -2.5, eL: 1.55, armLz: 0.6, armR: 0.05, eR: 0.85, yaw: 0.36, lean: 0.4, crouch: 0.36, head: 0.36, legL: -0.9, legR: 0.8 }],
      [0.7, { armL: -2.45, eL: 1.55, crouch: 0.34, lean: 0.36, head: 0.32, legL: -0.88, legR: 0.78 }],
      [1, R_REST],
    ],
  },
  // Death Mark: the blade levelled at the foe to mark it, whipped up reversed, and driven down into the mark.
  deathmark: {
    dur: 0.9,
    release: 0.17,
    keys: [
      [0, { armR: -1.6, eR: 0.05, armRz: 0, armL: 0.3, eL: 0.6, armLz: -0.2, yaw: -0.35, lean: 0.06, crouch: 0.04, legL: 0.02, legR: -0.02, head: 0, hop: 0, lv: 1, wp: 0 }],
      [0.03, { armR: -1.62, eR: 0.04, yaw: -0.38, lean: 0.08, hop: 0, wp: 0 }],
      [0.125, { armR: -2.66, eR: 1.15, armRz: 0.1, armL: -1.3, eL: 0.5, armLz: 0, yaw: 0.35, lean: -0.24, crouch: 0, legL: -0.05, legR: 0.08, head: 0.05, hop: 0.08, wp: 0.9 }],
      [0.19, { armR: -0.9, eR: 0.3, armRz: -0.1, armL: 0.2, eL: 0.9, yaw: -0.32, lean: 0.5, crouch: 0.17, legL: -0.66, legR: 0.56, head: -0.12, hop: 0, wp: 1.26 }],
      [0.52, { armR: -0.88, eR: 0.36, lean: 0.47, yaw: -0.26, crouch: 0.16, legL: -0.62, legR: 0.52, head: -0.1, lv: 1, wp: 1.22 }],
      [0.7, { armR: -0.8, eR: 0.8, armL: -0.3, eL: 0.7, lean: 0.2, crouch: 0.1, legL: -0.3, legR: 0.3, head: 0, lv: 0.6, wp: 0.6 }],
      [1, R_REST],
    ],
  },
  // A Thousand Cuts: one low turn stepped round, with the blade cutting high and low faster than the turn.
  thousandcuts: {
    dur: 0.9,
    keys: [
      [0, { armR: -2.2, eR: 0.5, armRz: 0.6, armL: -1.0, eL: 1.2, armLz: -0.5, crouch: 0.18, lean: 0.16, head: 0.04, yaw: 0.3, spin: 0, legL: 0.1, legR: -0.1, wide: 0, lv: 1, wp: -0.5, wy: 0.5 }],
      [0.1, { yaw: -0.3, spin: TAU * 0.1, armR: -0.9, eR: 0.15, armRz: -0.5, armLz: -0.8, wp: 0.4, wy: -0.7 }],
      [0.2, { yaw: 0.3, armR: -2.1, eR: 0.3, armRz: 0.8, armLz: -0.4, wp: -0.5, wy: 0.7 }],
      [0.3, { yaw: -0.3, spin: TAU * 0.42, armR: -0.85, eR: 0.15, armRz: -0.55, armLz: -0.8, crouch: 0.23, wp: 0.45, wy: -0.75 }],
      [0.4, { yaw: 0.3, armR: -2.15, eR: 0.3, armRz: 0.85, armLz: -0.4, crouch: 0.17, wp: -0.5, wy: 0.75 }],
      [0.5, { yaw: -0.3, spin: TAU * 0.8, armR: -0.9, eR: 0.15, armRz: -0.5, armLz: -0.8, wp: 0.4, wy: -0.7 }],
      [0.6, { yaw: 0.28, armR: -2.0, eR: 0.3, armRz: 0.7, armLz: -0.4, wp: -0.4, wy: 0.6 }],
      [0.7, { armR: -1.3, eR: 0.2, armRz: 0.2, armLz: -0.3, crouch: 0.2, lean: 0.2, yaw: -0.2, legL: -0.3, legR: 0.3, wide: 0.12, head: -0.08, spin: TAU, lv: 1, wp: 0, wy: 0 }],
      [1, { ...R_REST, spin: TAU }],
    ],
  },
  // Shadow Dance: one slow turn sunk in a crouch, the cloak arm carried round and the blade held low and reversed.
  shadowdance: {
    dur: 0.75,
    keys: [
      [0, { armL: -1.4, eL: 0.5, armLz: -0.9, armR: -0.6, eR: 1.0, armRz: 0.2, crouch: 0.1, lean: 0.06, head: 0, spin: 0, yaw: -0.4, legL: -0.1, legR: 0.1, lv: 0.6, wp: 0.3 }],
      [0.3, { armL: -1.3, eL: 1.5, armLz: 0.5, armR: 0.2, eR: 0.8, armRz: 0.5, crouch: 0.34, lean: 0.3, head: 0.14, yaw: 0, legL: -0.3, legR: 0.3, wide: 0.08, spin: TAU * 0.34, lv: 1, wp: 0.9 }],
      [0.56, { spin: TAU * 0.86 }],
      [0.7, { armL: -1.2, eL: 1.3, armLz: 0.3, armR: 0.1, eR: 0.9, armRz: 0.4, crouch: 0.3, lean: 0.26, head: 0.06, yaw: 0.2, legL: -0.52, legR: 0.48, wide: 0.1, spin: TAU, lv: 1, wp: 0.8 }],
      [1, { ...R_REST, spin: TAU }],
    ],
  },
};

/**
 * Disenchanting (src/systems/disenchantFx.js): the hunter goes down on one knee with the piece cupped in both
 * hands, bows over it while its magic is drawn out, then throws the hands up and open as it breaks apart. One
 * timeline for every essence grade; the grade rides in the name (disenchant1 to disenchant5) for the motes' colour.
 */
SKILL_POSES.disenchant = {
  dur: 3,
  keys: [
    [0, { crouch: 0.05, armR: -0.5, armL: -0.5, eR: 0.6, eL: 0.6, lean: 0.05, head: 0.1, legL: 0, legR: 0 }],
    [0.1, { crouch: 0.36, legL: -0.95, legR: 0.85, armR: -1.05, armL: -1.05, armRz: -0.32, armLz: 0.32, eR: 1.35, eL: 1.35, lean: 0.28, head: 0.5 }],
    [0.45, { crouch: 0.38, armR: -1.15, armL: -1.15, eR: 1.25, eL: 1.25, lean: 0.32, head: 0.55, tilt: 0.04 }],
    [0.75, { crouch: 0.36, armR: -1.3, armL: -1.3, eR: 1.05, eL: 1.05, lean: 0.24, head: 0.42, tilt: -0.04 }],
    [0.86, { crouch: 0.18, legL: -0.45, legR: 0.4, armR: -2.4, armL: -2.4, armRz: 0.35, armLz: -0.35, eR: 0.3, eL: 0.3, lean: -0.12, head: -0.3, tilt: 0 }],
    [1, SETTLE],
  ],
};
for (let g = 1; g <= 5; g++) SKILL_POSES[`disenchant${g}`] = SKILL_POSES.disenchant;

/**
 * Crafting at the hunter's own hands (src/systems/craftWork.js). These loop for as long as the work runs: `cycle` is
 * one stroke in seconds, and its first and last keys match so the stroke repeats without a seam. The weight eases in
 * when the work starts and out when it stops (sampleCycle below), not over each stroke.
 *
 * carve:  a little crouched and bent over a log stick held low in the left hand; the right hand draws the knife down
 *         along it, away from the body, and comes back for the next shaving.
 * fletch: both hands up at the chest, head bowed over an arrow; the left turns the shaft while the right lays a
 *         feather along it and presses it home.
 * string: weight on the back foot with the bow's lower limb braced, the left hand low on the grip; the right hand bends
 *         the top limb down, slips the string loop into its nock and lets the bow spring back.
 * spin:   the left hand holds the fleece high, the right draws the thread down from it and flicks the spindle round.
 * weave:  a hand loom held against the chest in the left; the right sends the shuttle across, brings it back and beats
 *         the row down.
 * tan:    a hide laced in a frame, braced against the thigh by the left hand; the right leans the scraper into it from the
 *         top and draws it down, then lifts it back.
 * sew:    the piece gathered in the left hand; the right puts the needle in and draws the thread out wide.
 */
const CARVE_BASE = { crouch: 0.05, legL: -0.18, legR: 0.14, lean: 0.15, head: 0.5, headYaw: -0.1, yaw: 0.1, tilt: 0, armL: -1.0, eL: 0.9, armLz: 0.35, armR: -0.8, eR: 1.4, armRz: -0.4 };
SKILL_POSES.carve = {
  cycle: 0.9,
  keys: [
    [0, CARVE_BASE],
    [0.18, { armR: -0.72, eR: 1.55, armRz: -0.44, yaw: 0.13 }],
    [0.42, { armR: -1.1, eR: 0.7, armRz: -0.3, yaw: 0.04, lean: 0.18, head: 0.55 }],
    [0.55, { armR: -1.12, eR: 0.66, armRz: -0.28 }],
    [1, CARVE_BASE],
  ],
};
const FLETCH_BASE = { crouch: 0.04, legL: -0.16, legR: 0.14, lean: 0.12, head: 0.45, headYaw: 0, yaw: 0, tilt: 0, armL: -1.15, eL: 1.2, armLz: 0.48, armR: -1.15, eR: 1.25, armRz: -0.5 };
SKILL_POSES.fletch = {
  cycle: 1.4,
  keys: [
    [0, FLETCH_BASE],
    [0.25, { armR: -1.22, eR: 1.1, armRz: -0.38, armLz: 0.44, tilt: 0.03 }],
    [0.5, { armR: -1.1, eR: 1.4, armRz: -0.56, armL: -1.2, armLz: 0.52, head: 0.52, tilt: -0.03 }],
    [0.7, { armR: -1.12, eR: 1.32, armRz: -0.52, armL: -1.15 }],
    [1, FLETCH_BASE],
  ],
};
const STRING_BASE = { crouch: 0.08, legL: -0.34, legR: 0.24, lean: 0.14, head: 0.4, headYaw: 0, yaw: -0.12, tilt: 0.02, armL: -0.8, eL: 0.35, armLz: 0.32, armR: -1.3, eR: 0.5, armRz: -0.4 };
SKILL_POSES.string = {
  cycle: 1.6,
  keys: [
    [0, STRING_BASE],
    [0.4, { crouch: 0.18, lean: 0.28, armR: -1.02, eR: 0.95, armRz: -0.42, head: 0.5, tilt: 0.05 }],
    [0.52, { crouch: 0.18, lean: 0.28, armR: -1.0, eR: 1.0, armRz: -0.42, head: 0.5 }],
    [0.62, { crouch: 0.06, lean: 0.12, armR: -1.42, eR: 0.42, head: 0.35, tilt: 0.01 }],
    [1, STRING_BASE],
  ],
};

const SPIN_BASE = { crouch: 0.02, legL: -0.12, legR: 0.12, lean: 0.04, head: 0.3, headYaw: 0.06, yaw: 0.06, tilt: 0, armL: -1.75, eL: 0.95, armLz: 0.3, armR: -1.2, eR: 1.25, armRz: -0.3 };
SKILL_POSES.spin = {
  cycle: 1.3,
  keys: [
    [0, SPIN_BASE],
    [0.2, { armR: -1.35, eR: 1.4, armRz: -0.26, head: 0.24 }],
    [0.55, { armR: -0.72, eR: 0.85, armRz: -0.22, armL: -1.86, head: 0.46, tilt: 0.03 }],
    [0.68, { armR: -0.7, eR: 0.95, armRz: -0.36, head: 0.46 }],
    [1, SPIN_BASE],
  ],
};
const WEAVE_BASE = { crouch: 0.04, legL: -0.16, legR: 0.14, lean: 0.1, head: 0.42, headYaw: 0, yaw: 0, tilt: 0, armL: -1.05, eL: 1.15, armLz: 0.3, armR: -1.1, eR: 1.0, armRz: -0.55 };
SKILL_POSES.weave = {
  cycle: 1.5,
  keys: [
    [0, WEAVE_BASE],
    [0.28, { armR: -1.15, eR: 1.25, armRz: 0.12, yaw: 0.08, headYaw: 0.14 }],
    [0.55, { armR: -1.1, eR: 1.0, armRz: -0.55, yaw: -0.05, headYaw: -0.08 }],
    [0.68, { armR: -1.4, eR: 1.1, armRz: -0.2, lean: 0.06 }],
    [0.78, { armR: -1.0, eR: 1.25, armRz: -0.2, lean: 0.16, head: 0.5 }],
    [1, WEAVE_BASE],
  ],
};
const TAN_BASE = { crouch: 0.1, legL: -0.3, legR: 0.22, lean: 0.2, head: 0.44, headYaw: 0, yaw: 0.06, tilt: 0, armL: -0.95, eL: 0.75, armLz: 0.42, armR: -1.5, eR: 0.75, armRz: -0.42 };
SKILL_POSES.tan = {
  cycle: 1.1,
  keys: [
    [0, TAN_BASE],
    [0.16, { armR: -1.56, eR: 0.7, armRz: -0.4, lean: 0.16 }],
    [0.56, { crouch: 0.2, lean: 0.36, armR: -0.82, eR: 0.55, armRz: -0.36, head: 0.52, yaw: -0.04, tilt: 0.03 }],
    [0.68, { crouch: 0.18, lean: 0.32, armR: -0.86, eR: 0.8, armRz: -0.44, head: 0.5 }],
    [1, TAN_BASE],
  ],
};
const SEW_BASE = { crouch: 0.03, legL: -0.14, legR: 0.12, lean: 0.1, head: 0.5, headYaw: 0.04, yaw: 0.02, tilt: 0, armL: -1.12, eL: 1.3, armLz: 0.4, armR: -1.15, eR: 1.45, armRz: -0.2 };
SKILL_POSES.sew = {
  cycle: 1.2,
  keys: [
    [0, SEW_BASE],
    [0.25, { armR: -1.05, eR: 1.6, armRz: -0.08, head: 0.56 }],
    [0.62, { armR: -1.35, eR: 0.7, armRz: -0.85, headYaw: -0.14, yaw: -0.06, tilt: -0.02 }],
    [0.76, { armR: -1.3, eR: 0.85, armRz: -0.75, headYaw: -0.08 }],
    [1, SEW_BASE],
  ],
};

const smooth = (t) => t * t * (3 - 2 * t);

/**
 * The animation of a skill for what the hunter holds. A pose may carry a `staff` timeline for a two-handed
 * war staff, a `crossbow` timeline for a shouldered crossbow, or a `heavy` one for a two-handed sword, axe or
 * hammer; anything else plays the plain one.
 */
export function skillPose(id, heldKind) {
  // A crafting pose carries what is being worked after a dash (carve-oak, fletch-iron, string-oakshortbow).
  const dash = typeof id === 'string' ? id.indexOf('-') : -1;
  const pose = SKILL_POSES[id] || (dash > 0 && SKILL_POSES[id.slice(0, dash)]?.cycle ? SKILL_POSES[id.slice(0, dash)] : null);
  if (!pose) return null;
  const held = String(heldKind || '');
  if (pose.staff && /staff/.test(held)) return pose.staff;
  if (pose.crossbow && /crossbow|gun/.test(held)) return pose.crossbow;
  if (pose.heavy && held && isTwoHandedFamily(weaponFamily({ kind: 'melee' }, held)) && !/staff|bow|gun|spear|pike|lance|glaive/.test(held)) return pose.heavy;
  return pose;
}

// A weapon aimed by a skill stays aimed until the pose hands back, even where only the first keys say so.
for (const pose of Object.values(SKILL_POSES)) {
  for (const p of [pose, pose.heavy, pose.staff, pose.crossbow]) {
    if (!p || p.cycle) continue;
    const end = p.keys.length - 1;
    const last = p.keys.findLast(([, k], i) => i < end && 'lv' in k);
    if (last && p.keys[end][1].lv === 0) p.keys[end - 1] = [p.keys[end - 1][0], { ...p.keys[end - 1][1], lv: last[1].lv }];
  }
}

// Skills that borrow another skill's look (see src/data/skills.js) borrow its body animation too.
for (const sk of Object.values(SKILLS)) if (sk.look && !SKILL_POSES[sk.id] && SKILL_POSES[sk.look[0]]) SKILL_POSES[sk.id] = SKILL_POSES[sk.look[0]];

/**
 * Sample a looping crafting pose: `t` seconds into the work, `hold` seconds of it left. The stroke repeats every
 * pose.cycle; the weight eases in over the first quarter second and out over the last.
 */
export function sampleCycle(pose, t, hold) {
  const u = ((t % pose.cycle) + pose.cycle) % pose.cycle / pose.cycle;
  const { v } = samplePose(pose, u);
  const w = smooth(Math.min(1, Math.max(0, t / 0.25))) * smooth(Math.min(1, Math.max(0, hold / 0.3)));
  return { v, w, u };
}

const BODY_CHANNELS = new Set(['lean','yaw','tilt','head','headYaw','crouch','legL','legR','wide','spin','armL','armR','armLz','armRz','eL','eR']);

/**
 * Nobody moves all at once. Between two keys the eyes, feet and hips set off first, the chest turns after them, then
 * the arm, the elbow, and the wrist and fingers last; every part still meets the key on its beat. Each value is how far
 * ahead of the arm (or behind it) that part runs in the middle of a move, as a share of the fastest shift that never
 * runs backwards.
 */
const SEQUENCE = {
  head: 0.9, headYaw: 0.9, legL: 0.9, legR: 0.9, wide: 0.9, crouch: 0.6, tilt: 0.55, yaw: 0.5, lean: 0.45,
  eL: -0.3, eR: -0.3, xL: -0.8, xR: -0.8, uL: -0.8, uR: -0.8,
};
const HIPS_LEAD = 1;
/** The same start, end and speed at both keys; ahead or behind in between. */
const shifted = (t, lead) => t + lead * 4.8 * t * t * (1 - t) * (1 - t);

/** One channel of a pose at u, its part of the body running `lead` ahead between keys. */
function channelAt(pose, n, u, lead) {
  const keys = pose.keys;
  let prev = null, next = null;
  let a = null;
  let b = null;
  for (const key of keys) {
    if (!(n in key[1])) continue;
    if (key[0] <= u) { prev = a; a = key; }
    if (key[0] >= u) {
      if (!b) b = key;
      else { next = key; break; }
    }
  }
  if (!a) a = b;
  if (!b) b = a;
  if (a === b || b[0] === a[0]) return a[1][n];
  const dt = b[0] - a[0];
  const t = shifted(Math.min(1, Math.max(0, (u - a[0]) / dt)), lead);
  const delta = b[1][n] - a[1][n];
  // Off the ground a body slows on the way up and falls faster and faster.
  if (n === 'hop' && !pose.floats) return a[1][n] + delta * (delta > 0 ? t * (2 - t) : t * t);
  let out = a[1][n] + delta * smooth(t);
  // Match velocity across consecutive body keys travelling in the same direction.
  // Keep authored stops at reversals and leave release, aim and prop channels exact.
  if (pose.cycle || !delta || !BODY_CHANNELS.has(n)) return out;
  const slope = delta / dt;
  const incoming = prev && a[0] > prev[0] ? (a[1][n]-prev[1][n]) / (a[0]-prev[0]) : 0;
  const outgoing = next && next[0] > b[0] ? (next[1][n]-b[1][n]) / (next[0]-b[0]) : 0;
  // Limiting each tangent to the smaller adjacent speed prevents overshoot.
  const m0 = slope*incoming > 0 ? Math.sign(delta)*Math.min(Math.abs(slope),Math.abs(incoming)) : 0;
  const m1 = slope*outgoing > 0 ? Math.sign(delta)*Math.min(Math.abs(slope),Math.abs(outgoing)) : 0;
  out += dt*t*(1-t)*((1-t)*m0 - t*m1);
  return out;
}

const NAMES = new WeakMap();
function channelsOf(pose) {
  let names = NAMES.get(pose.keys);
  if (!names) NAMES.set(pose.keys, (names = [...new Set(pose.keys.flatMap(([, k]) => Object.keys(k)))]));
  return names;
}

const weightAt = (u) => (u < 0.75 ? 1 : 1 - smooth((u - 0.75) / 0.25));

/**
 * Sample a pose at u in [0, 1]. Returns the keyed values and a weight that
 * stays at 1 through the action and eases to 0 over the last quarter, so the
 * hunter flows back into whatever they were doing.
 */
export function samplePose(pose, u) {
  const out = {};
  for (const n of channelsOf(pose)) out[n] = channelAt(pose, n, u, 0);
  return { v: out, w: weightAt(u) };
}

/** The pose as a body performs it: the same keys on the same beats, each part in its turn. `py` turns the hips. */
export function performPose(pose, u) {
  const out = {};
  for (const n of channelsOf(pose)) out[n] = channelAt(pose, n, u, SEQUENCE[n] || 0);
  if ('yaw' in out) out.py = channelAt(pose, 'yaw', u, HIPS_LEAD);
  return { v: out, w: weightAt(u) };
}

/** When a cast lands, in seconds from the press: its keyed release, or its first key after the start. */
export function castBeat(pose) {
  return pose.land ?? pose.release ?? (pose.keys[1]?.[0] || 0) * pose.dur;
}
