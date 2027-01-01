/**
 * Per-weapon melee combo choreography for the hunter.
 *
 * Every weapon class gets its own three-step chain. A step is a short
 * keyframed pose track over normalised time (0..1 of the attack's duration):
 *
 *   guard -> anticipation (wind-up) -> strike (contact) -> follow-through -> recovery
 *
 * Strikes accelerate into contact ('in' easing) and decelerate out of it
 * ('out'), so the fast part of each swing is the moment the weapon passes the
 * target, while the wind-up and recovery read clearly. Keys only list the
 * channels that change; everything else carries over from the previous key.
 * The final key returns to the weapon's guard so chained steps flow.
 *
 * Pose channels (radians unless noted; signs follow Player.pose):
 *   aR/aL    shoulder pitch (negative raises forward/up, about -3 is overhead)
 *   aRz/aLz  shoulder roll (aRz + swings the weapon arm out, aLz - swings the off arm out)
 *   eR/eL    extra elbow bend (+ bends, - straightens)
 *   ty       torso yaw (+ draws the weapon shoulder back, - drives it through)
 *   ln       lean (+ forward), cr crouch (world units), tl side tilt
 *   lL/lR    hip pitch (lL + puts the left foot back, lR - puts the right foot forward)
 *   hp       head pitch (+ looks down)
 *   rl       0..1 blend toward an edge-leading quarter roll for flat blades
 *   wp/wy/wr extra wrist pitch / yaw / roll on the held weapon (wp + dips the tip)
 *   lv       0..1 blend that keeps the weapon aligned with the hunter's facing (thrusts, aiming)
 *   aim      0..1 blend toward the step's arm aim (bow arm / wand arm straight at the target,
 *            or the crossbow grip brought to the shoulder)
 *   two      0..1 support hand pinned to the weapon's second grip
 *   dw       0..1 draw hand pinned to the bowstring
 *   pull     0..1 how far the string is drawn
 *   arw      >0.5 shows a nocked arrow
 *   spin     whole-body turn (radians) for spinning moves
 *   oL xL tL uL  the free hand opens (oL above a half), its wrist bends back, turns palm down and tips, as in
 *            skillPoses.js; a caster's off hand gestures with the spell
 *
 * Step fields:
 *   dur     multiplier on the item's base duration
 *   hit     normalised contact time (the damage frame)
 *   side    +1 forehand / -1 backhand, drives follow-through layering
 *   lunge   [speed, from, to] forward drive during the step
 *   cancel  normalised time after which a buffered attack starts the next step
 *   window  seconds after the step in which another press continues the chain
 *   dmg/reach/knock  multipliers for this step (finishers hit harder)
 *   arc     'full' hits all around (spins); otherwise the item's arc
 *   fx      slash VFX shape: { tilt, flip, sweep, thrust, spin, heavy }
 *   leap    [height, from, to] the hunter leaves the ground between `from` and `to` (normally the
 *           hit frame): coil, spring, tuck the legs, and land with the blow
 *   ground  a blow driven into the ground: the weapon stays where it struck until this time, then is lifted
 *   whirl   [from, to, dir] one full body turn (dir * 360 degrees) wound up over that span, so the
 *           weapon comes round into the target as the turn completes
 */
import { LEGEND_SWORD_IDS } from '../data/legendSwords.js';
import { GREAT_GREATSWORDS } from '../data/greatGear.js';

const TAU = Math.PI * 2;

const EASE = {
  lin: (t) => t,
  in: (t) => t * t * t,
  in2: (t) => t * t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  out2: (t) => 1 - (1 - t) * (1 - t),
  io: (t) => t * t * (3 - 2 * t),
  hold: () => 0,
};

const CHANNELS = ['aR', 'aRz', 'aL', 'aLz', 'eR', 'eL', 'ty', 'ln', 'cr', 'tl', 'lL', 'lR', 'hp', 'rl', 'wp', 'wy', 'wr', 'lv', 'spin', 'aim', 'two', 'dw', 'pull', 'arw', 'hop', 'oL', 'xL', 'tL', 'uL'];
/** The free hand's channels (see skillPoses.js): a step that keys them works the hand as well as the arm. */
const HAND_CHANNELS = ['oL', 'xL', 'tL', 'uL'];

const ZERO = Object.fromEntries(CHANNELS.map((c) => [c, 0]));

/* ------------------------------------------------------------------ */
/* guards                                                             */
/* ------------------------------------------------------------------ */

const GUARD = {
  sword: { aR: -0.85, aRz: -0.05, aL: -0.45, aLz: 0.08, lL: 0.18, lR: -0.16, ty: 0.06 },
  greatsword: { aR: -0.6, aRz: 0.05, aL: -0.7, aLz: -0.16, lL: 0.24, lR: -0.2, ty: 0.12, ln: 0.04 },
  axe: { aR: -0.54, aRz: 0.08, aL: -0.7, aLz: -0.16, lL: 0.24, lR: -0.2, ty: 0.12, ln: 0.04 },
  hammer: { aR: -0.56, aRz: 0.04, aL: -0.66, aLz: -0.14, lL: 0.26, lR: -0.2, ty: 0.1, ln: 0.06, cr: 0.02 },
  spear: { aR: -0.75, aRz: -0.06, eR: 0.55, aL: -0.9, aLz: -0.14, lL: 0.32, lR: -0.26, ty: 0.3, ln: 0.04, lv: 1, wp: -0.4 },
  scythe: { aR: -0.66, aRz: 0.06, aL: -0.8, aLz: -0.16, lL: 0.24, lR: -0.2, ty: 0.1 },
  dual: { aR: -0.78, aRz: 0.06, aL: -0.72, aLz: -0.06, lL: 0.22, lR: -0.2, ln: 0.06, cr: 0.02 },
  claws: { aR: -0.95, aRz: 0.1, aL: -0.9, aLz: -0.1, eR: 0.5, eL: 0.5, lL: 0.28, lR: -0.24, ln: 0.12, cr: 0.05 },
  longbow: { aR: -0.4, aRz: -0.05, aL: -0.25, aLz: 0.05, lL: 0.2, lR: -0.18, ty: -0.12 },
  shortbow: { aR: -0.45, aRz: -0.05, aL: -0.3, aLz: 0.05, lL: 0.2, lR: -0.18, ty: -0.1, ln: 0.04 },
  crossbow: { aR: -0.92, aL: -0.38, aLz: -0.12, lL: 0.2, lR: -0.18, two: 1 },
  staff: { aR: -0.55, aRz: 0.02, aL: -0.2, aLz: 0.05, lL: 0.18, lR: -0.16 },
  wand: { aR: -0.62, aRz: 0.0, aL: -0.35, aLz: 0.08, lL: 0.18, lR: -0.16 },
};

/* ------------------------------------------------------------------ */
/* combos                                                             */
/* ------------------------------------------------------------------ */

const COMBOS = {
  /* One-handed sword (shield on the off arm): quick, clean fencing cuts. */
  sword: [
    {
      // 1. Forehand diagonal: high outside to low inside, shield kept up.
      dur: 1.0, hit: 0.36, side: 1, lunge: [4.6, 0.24, 0.42], cancel: 0.7, window: 0.42,
      fx: { tilt: 0.55, flip: 1 },
      keys: [
        { t: 0.22, e: 'out', aR: -2.65, aRz: 0.62, eR: 0.35, ty: 0.62, ln: -0.12, lL: 0.34, lR: -0.04, rl: 1, aL: -0.8, aLz: 0.18, hp: -0.06, wp: -0.12 },
        { t: 0.36, e: 'in', aR: -1.25, aRz: -0.18, eR: -0.08, ty: -0.5, ln: 0.22, cr: 0.06, lL: 0.56, lR: -0.52, hp: 0.06, wp: 0.12 },
        { t: 0.54, e: 'out', aR: -0.55, aRz: -0.46, ty: -0.78, ln: 0.18, wp: 0.06 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 2. Backhand return: a flat cut from across the body back out.
      dur: 0.88, hit: 0.34, side: -1, lunge: [3.8, 0.2, 0.4], cancel: 0.7, window: 0.42,
      fx: { tilt: -0.22, flip: -1 },
      keys: [
        { t: 0.2, e: 'out', aR: -0.95, aRz: -0.98, eR: 0.3, ty: -0.85, ln: 0.06, lL: 0.3, lR: -0.12, rl: 1, aL: -0.6, aLz: 0.3, wp: 0.2, wy: -0.1 },
        { t: 0.34, e: 'in', aR: -0.86, aRz: 0.24, eR: 0, ty: 0.42, ln: 0.16, cr: 0.04, lL: 0.44, lR: -0.38, wp: 0.25, wy: 0.14 },
        { t: 0.52, e: 'out', aR: -0.8, aRz: 0.86, ty: 0.78, ln: 0.12, wy: 0.06 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 3. Jumping overhead cleave: rise onto the toes, hang, drive the blade down.
      dur: 1.28, hit: 0.5, side: 1, lunge: [6.4, 0.3, 0.52], cancel: 0.86, window: 0.3,
      dmg: 1.5, reach: 1.2, knock: 1.5,
      fx: { heavy: true, tilt: 1.25 },
      keys: [
        { t: 0.28, e: 'out', aR: -3.0, aRz: 0.16, eR: 0.65, ty: 0.18, ln: -0.3, cr: 0.0, lL: 0.12, lR: 0.06, hp: -0.18, aL: -1.05, aLz: 0.22, wp: -0.25 },
        { t: 0.4, e: 'io', aR: -3.12, eR: 0.75, ln: -0.34, hp: -0.2, wp: -0.3 },
        { t: 0.5, e: 'in', aR: -1.05, aRz: 0.0, eR: -0.1, ty: 0, ln: 0.52, cr: 0.16, lL: 0.9, lR: -0.86, hp: 0.22, aL: -0.55, wp: 0.1 },
        { t: 0.64, e: 'out', aR: -0.78, ln: 0.56, cr: 0.17, wp: -0.02 },
        { t: 1, e: 'io', reset: true },
      ],
    },
  ],

  /* Two-handed greatsword: wide, committed body swings with real wind-up. */
  greatsword: [
    {
      // 1. Horizontal sweep that turns the whole torso through the target.
      dur: 1.0, hit: 0.46, side: 1, lunge: [4.2, 0.32, 0.5], cancel: 0.74, window: 0.5,
      fx: { tilt: 0.18, flip: 1 },
      keys: [
        { t: 0.3, e: 'out', aR: -1.95, aRz: 0.66, aL: -1.62, aLz: 0.36, eR: 0.35, eL: 0.3, ty: 1.02, ln: -0.08, lL: 0.42, lR: -0.08, rl: 1, cr: 0.04 },
        { t: 0.38, e: 'io', ty: 1.08, aRz: 0.7, ln: -0.1 },
        { t: 0.46, e: 'in', aR: -1.55, aRz: -0.2, aL: -1.45, aLz: -0.2, eR: 0, eL: 0, ty: -0.6, ln: 0.2, cr: 0.08, lL: 0.62, lR: -0.56 },
        { t: 0.64, e: 'out', aR: -1.2, aRz: -0.52, aL: -1.12, ty: -1.1, ln: 0.22 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 2. Rising reverse diagonal: drop the blade low and rip it upward.
      dur: 0.96, hit: 0.42, side: -1, lunge: [3.6, 0.26, 0.44], cancel: 0.74, window: 0.5,
      fx: { tilt: -0.85, flip: -1 },
      keys: [
        { t: 0.26, e: 'out', aR: -0.42, aRz: -0.5, aL: -0.32, aLz: 0.12, eR: 0.2, ty: -0.9, ln: 0.26, cr: 0.11, lL: 0.5, lR: -0.3, rl: 1, hp: 0.12 },
        { t: 0.42, e: 'in', aR: -1.95, aRz: 0.42, aL: -1.8, aLz: -0.1, eR: -0.05, ty: 0.5, ln: -0.1, cr: 0.02, lL: 0.38, lR: -0.46, hp: -0.12 },
        { t: 0.58, e: 'out', aR: -2.35, aRz: 0.5, aL: -2.2, ty: 0.85, ln: -0.16, hp: -0.16 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 3. Stepping overhead cleave from a full raise.
      dur: 1.3, hit: 0.56, side: 1, lunge: [5.6, 0.4, 0.58], cancel: 0.88, window: 0.3,
      dmg: 1.5, reach: 1.2, knock: 1.5, ground: 0.7,
      fx: { heavy: true, tilt: 1.3 },
      keys: [
        { t: 0.34, e: 'out', aR: -3.05, aRz: 0.1, aL: -2.85, aLz: -0.04, eR: 0.5, eL: 0.5, ty: 0.16, ln: -0.32, hp: -0.16, lL: 0.2, lR: -0.02, wp: -0.22 },
        { t: 0.46, e: 'io', aR: -3.16, aL: -2.95, ln: -0.36, wp: -0.28 },
        { t: 0.56, e: 'in', aR: -1.4, aRz: 0, aL: -1.4, eR: -0.05, eL: 0, ty: 0, ln: 0.58, cr: 0.18, lL: 0.96, lR: -0.9, hp: 0.26, wp: 0.12 },
        { t: 0.7, e: 'out', aR: -1.3, aL: -1.3, ln: 0.62, cr: 0.2, wp: 0.16 },
        { t: 1, e: 'io', reset: true },
      ],
    },
  ],

  /* Hammers and mauls: momentum weapons. Each swing feeds the next. */
  hammer: [
    {
      // 1. Low wide swing, hips leading the head of the hammer.
      dur: 1.0, hit: 0.5, side: 1, lunge: [3.6, 0.36, 0.54], cancel: 0.76, window: 0.55,
      fx: { tilt: 0.1, flip: 1 },
      keys: [
        { t: 0.34, e: 'out', aR: -1.5, aRz: 0.76, aL: -1.3, aLz: 0.42, eR: 0.3, eL: 0.25, ty: 1.12, ln: -0.12, cr: 0.06, lL: 0.46, lR: 0.02 },
        { t: 0.42, e: 'io', ty: 1.18, ln: -0.14 },
        { t: 0.5, e: 'in', aR: -1.42, aRz: -0.16, aL: -1.3, aLz: -0.12, eR: 0, eL: 0, ty: -0.42, ln: 0.26, cr: 0.11, lL: 0.62, lR: -0.6 },
        { t: 0.7, e: 'out', aR: -1.1, aRz: -0.58, aL: -1.0, ty: -1.2, ln: 0.3 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 2. The swing's momentum loops into a rising uppercut.
      dur: 1.02, hit: 0.44, side: -1, lunge: [3.4, 0.28, 0.46], cancel: 0.76, window: 0.55,
      fx: { tilt: -1.05, flip: -1 },
      keys: [
        { t: 0.24, e: 'out', aR: -0.18, aRz: -0.42, aL: -0.16, aLz: 0.14, eR: 0.15, ty: -1.05, ln: 0.36, cr: 0.13, lL: 0.56, lR: -0.32, hp: 0.16 },
        { t: 0.44, e: 'in', aR: -2.4, aRz: 0.22, aL: -2.2, aLz: -0.1, ty: 0.22, ln: -0.2, cr: 0.0, lL: 0.3, lR: -0.4, hp: -0.2, wp: -0.15 },
        { t: 0.6, e: 'out', aR: -2.9, aL: -2.66, ty: 0.3, ln: -0.28, hp: -0.22 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 3. Earth-splitting slam: full raise, rise on the toes, crash, hold in the ground.
      dur: 1.42, hit: 0.55, side: 1, lunge: [4.6, 0.4, 0.56], cancel: 0.9, window: 0.3,
      dmg: 1.5, reach: 1.2, knock: 1.6, ground: 0.76,
      fx: { heavy: true, tilt: 1.4 },
      keys: [
        { t: 0.36, e: 'out', aR: -3.1, aRz: 0.06, aL: -2.95, aLz: -0.04, eR: 0.55, eL: 0.55, ty: 0.08, ln: -0.36, cr: -0.0, hp: -0.22, lL: 0.12, lR: 0.04, wp: -0.3 },
        { t: 0.46, e: 'io', aR: -3.2, aL: -3.05, ln: -0.4, wp: -0.34 },
        { t: 0.55, e: 'in', aR: -1.52, aRz: 0, aL: -1.4, eR: 0.32, eL: 0, ty: 0.1, ln: 0.68, cr: 0.24, lL: 1.0, lR: -0.95, hp: 0.32, wp: 0.3 },
        { t: 0.76, e: 'out', aR: -1.46, aL: -1.34, ln: 0.72 },
        { t: 1, e: 'io', reset: true },
      ],
    },
  ],

  /* Spear: footwork and reach. Thrusts extend the arms, the body coils behind them. */
  spear: [
    {
      // 1. Quick jab: draw the haft back along the forearm, punch it out level.
      dur: 0.84, hit: 0.38, side: 1, lunge: [5.0, 0.28, 0.42], cancel: 0.66, window: 0.42,
      fx: { thrust: true },
      keys: [
        { t: 0.26, e: 'out', aR: -0.12, eR: 1.3, ty: 0.62, ln: -0.1, lL: 0.42, lR: -0.1, wp: -0.22 },
        { t: 0.38, e: 'in', aR: -1.52, eR: -0.1, ty: -0.22, ln: 0.26, cr: 0.04, lL: 0.52, lR: -0.56, wp: 0.02 },
        { t: 0.5, e: 'out', aR: -1.46, ty: -0.26, ln: 0.24 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 2. Haft sweep: pivot on the lead foot and swing the level shaft across.
      dur: 1.0, hit: 0.42, side: -1, lunge: [3.0, 0.26, 0.44], cancel: 0.72, window: 0.45,
      fx: { tilt: -0.1, flip: -1, sweep: 2.8 },
      keys: [
        { t: 0.26, e: 'out', aR: -1.05, eR: 0.45, aRz: 0.55, ty: 0.95, ln: 0.0, lL: 0.3, lR: -0.2, cr: 0.05, wp: 0.05 },
        { t: 0.42, e: 'in', aR: -1.15, aRz: -0.32, ty: -0.62, ln: 0.14, cr: 0.08, lL: 0.46, lR: -0.44, wp: 0.12 },
        { t: 0.6, e: 'out', aRz: -0.48, ty: -1.0, ln: 0.12 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 3. Charging lunge: coil low, then drive through with the whole body.
      dur: 1.22, hit: 0.48, side: 1, lunge: [9.0, 0.34, 0.52], cancel: 0.86, window: 0.3,
      dmg: 1.5, reach: 1.25, knock: 1.4,
      fx: { thrust: true, heavy: true },
      keys: [
        { t: 0.32, e: 'out', aR: -0.08, eR: 1.35, ty: 0.8, ln: -0.06, cr: 0.13, lL: 0.52, lR: 0.08, hp: 0.06, wp: -0.12 },
        { t: 0.4, e: 'io', ty: 0.86, cr: 0.15 },
        { t: 0.48, e: 'in', aR: -1.58, eR: -0.1, ty: -0.3, ln: 0.42, cr: 0.13, lL: 0.98, lR: -0.92, hp: -0.04, wp: 0.04 },
        { t: 0.66, e: 'out', ln: 0.4 },
        { t: 1, e: 'io', reset: true },
      ],
    },
  ],

  /* Scythe: hooked reaping arcs that pull through the target, then a full spin. */
  scythe: [
    {
      // 1. High reap: the blade falls from above the shoulder across the body.
      dur: 1.0, hit: 0.45, side: 1, lunge: [4.0, 0.3, 0.48], cancel: 0.72, window: 0.5,
      fx: { tilt: 0.75, flip: 1 },
      keys: [
        { t: 0.3, e: 'out', aR: -2.7, aRz: 0.36, aL: -2.1, aLz: -0.08, eR: 0.3, eL: 0.35, ty: 0.95, ln: -0.15, lL: 0.4, lR: -0.1 },
        { t: 0.45, e: 'in', aR: -1.0, aRz: -0.12, aL: -0.82, aLz: -0.2, eR: 0, eL: 0.05, ty: -0.62, ln: 0.26, cr: 0.08, lL: 0.7, lR: -0.56 },
        { t: 0.62, e: 'out', aR: -0.52, aL: -0.5, ty: -1.05, ln: 0.26 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 2. Hooking pull: reach across, then rake the blade back toward the hip.
      dur: 0.96, hit: 0.42, side: -1, lunge: [2.6, 0.24, 0.42], cancel: 0.72, window: 0.5,
      fx: { tilt: -0.3, flip: -1 },
      keys: [
        { t: 0.26, e: 'out', aR: -1.5, aRz: -0.42, aL: -1.62, aLz: 0.32, eR: -0.05, ty: -1.0, ln: 0.24, lL: 0.34, lR: -0.32 },
        { t: 0.42, e: 'in', aR: -1.4, aRz: 0.46, aL: -1.2, aLz: -0.1, eR: 0.45, eL: 0.4, ty: 0.75, ln: -0.06, cr: 0.06, lL: 0.2, lR: -0.24 },
        { t: 0.6, e: 'out', aRz: 0.62, eR: 0.6, ty: 1.12, ln: -0.08 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 3. Whirling reap: arms out, the whole body spins the blade around once.
      dur: 1.32, hit: 0.5, side: 1, lunge: [3.4, 0.32, 0.62], cancel: 0.88, window: 0.3,
      dmg: 1.45, reach: 1.15, knock: 1.4, arc: 'full',
      fx: { spin: true, heavy: true },
      keys: [
        { t: 0.3, e: 'out', aR: -1.7, aRz: 0.62, aL: -1.42, aLz: 0.34, ty: 0.82, ln: -0.04, cr: 0.12, lL: 0.44, lR: -0.12 },
        { t: 0.5, e: 'in2', aR: -1.52, aRz: 0.72, aL: -1.5, aLz: -0.24, ty: -0.2, ln: 0.12, cr: 0.08, lL: 0.4, lR: -0.4, spin: -Math.PI * 1.05 },
        { t: 0.68, e: 'out', ty: -0.5, spin: -TAU, ln: 0.18, cr: 0.1 },
        { t: 1, e: 'io', reset: true, spin: -TAU },
      ],
    },
  ],

  /* Dual swords: fast alternating hands, finished with a crossing double cut. */
  dual: [
    {
      // 1. Right-hand diagonal, left blade held forward on guard.
      dur: 0.84, hit: 0.32, side: 1, lunge: [4.6, 0.2, 0.38], cancel: 0.62, window: 0.38,
      fx: { tilt: 0.5, flip: 1 },
      keys: [
        { t: 0.2, e: 'out', aR: -2.42, aRz: 0.56, eR: 0.3, aL: -0.95, aLz: 0.06, ty: 0.52, ln: -0.08, lL: 0.32, lR: -0.08, rl: 1 },
        { t: 0.32, e: 'in', aR: -1.0, aRz: -0.36, eR: -0.08, aL: -0.62, ty: -0.46, ln: 0.18, cr: 0.04, lL: 0.42, lR: -0.38 },
        { t: 0.48, e: 'out', aR: -0.62, aRz: -0.55, ty: -0.62 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 2. Mirror cut from the left hand as the hips turn back.
      dur: 0.84, hit: 0.32, side: -1, lunge: [4.6, 0.2, 0.38], cancel: 0.62, window: 0.38,
      fx: { tilt: -0.5, flip: -1 },
      keys: [
        { t: 0.2, e: 'out', aL: -2.42, aLz: -0.56, eL: 0.3, aR: -0.95, aRz: -0.06, ty: -0.52, ln: -0.08, lL: 0.12, lR: -0.3, rl: 1 },
        { t: 0.32, e: 'in', aL: -1.0, aLz: 0.36, eL: -0.08, aR: -0.62, ty: 0.46, ln: 0.18, cr: 0.04, lL: 0.2, lR: -0.5 },
        { t: 0.48, e: 'out', aL: -0.62, aLz: 0.55, ty: 0.62 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 3. Cross-cut finisher: blades crossed overhead, torn down and outward.
      dur: 1.18, hit: 0.48, side: 1, lunge: [6.2, 0.3, 0.5], cancel: 0.84, window: 0.3,
      dmg: 1.5, reach: 1.15, knock: 1.5,
      fx: { heavy: true, tilt: 1.0, cross: true },
      keys: [
        { t: 0.3, e: 'out', aR: -2.85, aRz: -0.34, aL: -2.85, aLz: 0.34, eR: 0.35, eL: 0.35, ln: -0.22, hp: -0.12, lL: 0.12, lR: 0.0 },
        { t: 0.4, e: 'io', aR: -2.95, aL: -2.95, ln: -0.25 },
        { t: 0.48, e: 'in', aR: -0.95, aRz: 0.78, aL: -0.95, aLz: -0.78, eR: -0.05, eL: -0.05, ln: 0.36, cr: 0.13, lL: 0.82, lR: -0.78, hp: 0.16 },
        { t: 0.64, e: 'out', aR: -0.6, aRz: 0.9, aL: -0.6, aLz: -0.9, ln: 0.34, cr: 0.14 },
        { t: 1, e: 'io', reset: true },
      ],
    },
  ],

  /* Claws: a brawler's rhythm of rakes and a pouncing double strike. */
  claws: [
    {
      // 1. Straight right rake, punched from the shoulder.
      dur: 0.8, hit: 0.32, side: 1, lunge: [5.0, 0.2, 0.38], cancel: 0.6, window: 0.38,
      fx: { tilt: 0.9, flip: 1, sweep: 1.6 },
      keys: [
        { t: 0.2, e: 'out', aR: -1.2, aRz: 0.3, eR: 1.15, aL: -1.15, eL: 0.7, ty: 0.55, ln: 0.02, cr: 0.06, lL: 0.38, lR: -0.12 },
        { t: 0.32, e: 'in', aR: -1.72, aRz: -0.24, eR: -0.1, ty: -0.42, ln: 0.26, lL: 0.46, lR: -0.44 },
        { t: 0.46, e: 'out', aR: -1.3, aRz: -0.42, eR: 0.2, ty: -0.5 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 2. Left hooking rake, sweeping across at chest height.
      dur: 0.82, hit: 0.34, side: -1, lunge: [4.4, 0.22, 0.4], cancel: 0.6, window: 0.38,
      fx: { tilt: -0.3, flip: -1 },
      keys: [
        { t: 0.22, e: 'out', aL: -1.4, aLz: -0.75, eL: 0.55, aR: -1.0, eR: 0.7, ty: -0.62, ln: 0.04, cr: 0.05, lL: 0.2, lR: -0.32 },
        { t: 0.34, e: 'in', aL: -1.55, aLz: 0.52, eL: 0.25, ty: 0.55, ln: 0.2, lL: 0.32, lR: -0.46 },
        { t: 0.5, e: 'out', aLz: 0.72, ty: 0.7 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 3. Pounce: crouch, spring forward, rake both claws down together.
      dur: 1.16, hit: 0.5, side: 1, lunge: [8.0, 0.32, 0.5], cancel: 0.84, window: 0.3,
      dmg: 1.5, reach: 1.2, knock: 1.5,
      fx: { heavy: true, tilt: 1.2 },
      keys: [
        { t: 0.3, e: 'out', aR: -0.4, aL: -0.4, aRz: 0.3, aLz: -0.3, eR: 0.9, eL: 0.9, ln: 0.3, cr: 0.2, lL: 0.6, lR: -0.4, hp: -0.15 },
        { t: 0.42, e: 'out2', aR: -2.9, aL: -2.9, aRz: 0.2, aLz: -0.2, eR: 0.4, eL: 0.4, ln: -0.18, cr: 0.0, lL: 0.2, lR: 0.1, hp: -0.2 },
        { t: 0.5, e: 'in', aR: -0.7, aL: -0.7, aRz: 0.05, aLz: -0.05, eR: 0.1, eL: 0.1, ln: 0.5, cr: 0.18, lL: 0.9, lR: -0.86, hp: 0.25 },
        { t: 0.66, e: 'out', aR: -0.4, aL: -0.4, ln: 0.52, cr: 0.2 },
        { t: 1, e: 'io', reset: true },
      ],
    },
  ],
};

/* ------------------------------------------------------------------ */
/* ranged                                                             */
/* ------------------------------------------------------------------ */

/*
 * Ranged steps keep the weapon's base tempo (dur 1) and release near the old
 * 60% mark, so fire rate and damage are unchanged; only the motion is new.
 * aimMode 'dir' points the arm straight down the line of fire, 'pt' brings the
 * weapon hand to aimPt (metres from the right shoulder in body space:
 * x toward the body's left, y up, z forward).
 */

/*
 * Every shot of a chain keeps the same draw, hold and release beat (a bow's draw length, a crossbow's trigger), so
 * the three differ only in how the body gets there: feet, back, cant of the bow and where the string hand goes after.
 */
const LONGBOW_BEAT = { dur: 1, hit: 0.64, side: 1, cancel: 0.84, window: 0.5, aimMode: 'dir', drawLen: 0.62 };
const LONGBOW = [
  {
    // 1. Classic: nock, raise and open the chest, draw to the anchor, hold a breath, loose; the hand carries on past the ear.
    ...LONGBOW_BEAT,
    keys: [
      { t: 0.14, e: 'out', aR: -0.85, aL: -1.25, eL: 1.3, ty: -0.55, ln: 0.05, cr: 0.03, lL: 0.34, lR: -0.32, aim: 0.5, lv: 0.85, wp: 0.24, dw: 0.85, pull: 0.04, arw: 1, hp: 0.1 },
      { t: 0.27, e: 'io', aR: -1.45, aL: -1.5, eL: 1.7, ty: -0.8, ln: 0, aim: 1, lv: 1, wp: -0.1, dw: 1, pull: 0.3, hp: 0 },
      { t: 0.48, e: 'out', aR: -1.5, eL: 2.0, ty: -1.0, ln: -0.05, tl: -0.05, cr: 0.02, wp: 0, pull: 1 },
      { t: 0.63, e: 'io', ty: -1.04, ln: -0.06, pull: 1.05 },
      { t: 0.64, e: 'lin', pull: 0, dw: 0, arw: 0, aL: -1.6, aLz: 0.35, eL: 1.3 },
      { t: 0.73, e: 'out', aL: -1.35, aLz: 0.7, eL: 0.7, ty: -1.12, tl: -0.08, ln: -0.09, wp: 0.1 },
      { t: 0.88, e: 'io', aL: -2.5, aLz: 0.15, eL: 1.6, aim: 0.6, ty: -0.6, ln: 0, lv: 0.7, wp: 0.3, hp: 0.06 },
      { t: 1, e: 'io', reset: true },
    ],
  },
  {
    // 2. Driven: sinks into a wide stance, bow canted over a low front knee, and shoots up out of the legs.
    ...LONGBOW_BEAT, side: -1,
    keys: [
      { t: 0.15, e: 'out', aR: -0.7, aL: -1.05, eL: 1.35, ty: -0.35, ln: 0.2, cr: 0.12, lL: 0.55, lR: -0.5, aim: 0.45, lv: 0.85, wp: 0.42, wr: 0.2, dw: 0.85, pull: 0.04, arw: 1, hp: 0.14 },
      { t: 0.3, e: 'io', aR: -1.35, aL: -1.4, eL: 1.7, ty: -0.7, ln: 0.16, cr: 0.15, aim: 1, lv: 1, wp: 0.08, wr: 0.42, dw: 1, pull: 0.35, hp: 0.02 },
      { t: 0.5, e: 'out', aR: -1.5, eL: 1.95, ty: -0.95, ln: 0.1, tl: 0.06, cr: 0.13, lL: 0.6, lR: -0.54, wp: 0, wr: 0.46, pull: 1 },
      { t: 0.63, e: 'io', ty: -0.98, cr: 0.12, pull: 1.04 },
      { t: 0.64, e: 'lin', pull: 0, dw: 0, arw: 0, aL: -1.5, aLz: 0.4, eL: 1.3 },
      { t: 0.74, e: 'out', aL: -0.9, aLz: 0.75, eL: 0.5, ty: -1.05, ln: 0.02, cr: 0.05, lL: 0.42, lR: -0.4, wr: 0.15, wp: -0.06 },
      { t: 0.88, e: 'io', aL: -2.3, aLz: 0.2, eL: 1.6, aim: 0.6, ty: -0.55, lv: 0.7, cr: 0.03, wr: 0, wp: 0.28 },
      { t: 1, e: 'io', reset: true },
    ],
  },
  {
    // 3. Heavy: weight rocks onto the back foot under an overdrawn bow, then rolls through the shot as the bow swings over.
    ...LONGBOW_BEAT,
    keys: [
      { t: 0.15, e: 'out', aR: -1.2, aL: -1.4, eL: 1.3, ty: -0.6, ln: -0.04, lL: 0.4, lR: -0.2, aim: 0.6, lv: 0.9, wp: -0.35, dw: 0.88, pull: 0.06, arw: 1, hp: -0.08 },
      { t: 0.32, e: 'io', aR: -1.65, aL: -1.6, eL: 1.75, ty: -0.95, ln: -0.14, tl: -0.08, cr: 0.04, aim: 1, lv: 1, wp: -0.28, dw: 1, pull: 0.5 },
      { t: 0.52, e: 'out', aR: -1.5, aL: -1.5, eL: 2.0, ty: -1.15, ln: -0.18, tl: -0.1, cr: 0.07, lL: 0.5, lR: -0.24, wp: -0.02, pull: 1.06, hp: 0 },
      { t: 0.63, e: 'io', ty: -1.18, ln: -0.17, wp: 0, pull: 1.1 },
      { t: 0.64, e: 'lin', pull: 0, dw: 0, arw: 0, aL: -1.6, aLz: 0.4, eL: 1.3 },
      { t: 0.75, e: 'out', aL: -1.2, aLz: 0.95, eL: 0.35, ty: -1.0, ln: 0.08, tl: -0.02, cr: 0.06, lL: 0.56, lR: -0.46, aim: 0.95, wp: 0.42, wr: -0.12 },
      { t: 0.88, e: 'io', aL: -1.7, aLz: 0.4, eL: 1.2, aim: 0.6, ty: -0.55, lv: 0.7, wp: 0.34, wr: 0 },
      { t: 1, e: 'io', reset: true },
    ],
  },
];

const SHORTBOW_BEAT = { dur: 1, hit: 0.58, side: 1, cancel: 0.8, window: 0.45, aimMode: 'dir', drawLen: 0.48 };
const SHORTBOW = [
  {
    // 1. Snap shot: canted bow, quick partial draw, crisp release.
    ...SHORTBOW_BEAT,
    keys: [
      { t: 0.16, e: 'out', aR: -1.0, aL: -1.3, eL: 1.4, ty: -0.42, ln: 0.06, cr: 0.03, lL: 0.3, lR: -0.28, aim: 0.6, lv: 0.9, wp: 0.16, wr: 0.32, dw: 0.9, pull: 0.08, arw: 1 },
      { t: 0.44, e: 'out', aR: -1.5, aL: -1.5, eL: 1.85, ty: -0.72, ln: 0.02, aim: 1, lv: 1, wp: 0, wr: 0.38, dw: 1, pull: 0.9 },
      { t: 0.57, e: 'io', ty: -0.75, pull: 0.94 },
      { t: 0.58, e: 'lin', pull: 0, dw: 0, arw: 0, aL: -1.55, aLz: 0.3, eL: 1.2 },
      { t: 0.68, e: 'out', aL: -1.3, aLz: 0.62, eL: 0.5, ty: -0.82, ln: -0.03, wr: 0.2, wp: 0.06 },
      { t: 0.84, e: 'io', aL: -2.2, aLz: 0.1, eL: 1.6, ty: -0.4, aim: 0.6, lv: 0.75, wr: 0.1, wp: 0.24 },
      { t: 1, e: 'io', reset: true },
    ],
  },
  {
    // 2. Low shot: ducks to the other side with the bow canted well over, chest square to the target.
    ...SHORTBOW_BEAT, side: -1,
    keys: [
      { t: 0.16, e: 'out', aR: -0.85, aL: -1.1, eL: 1.4, ty: -0.2, ln: 0.2, tl: 0.1, cr: 0.11, lL: 0.5, lR: -0.46, aim: 0.6, lv: 0.9, wp: 0.24, wr: 0.4, dw: 0.9, pull: 0.08, arw: 1, hp: 0.04 },
      { t: 0.44, e: 'out', aR: -1.45, aL: -1.4, eL: 1.8, ty: -0.58, ln: 0.17, tl: 0.13, cr: 0.14, aim: 1, lv: 1, wp: 0, wr: 0.52, dw: 1, pull: 0.9 },
      { t: 0.57, e: 'io', ty: -0.61, pull: 0.94 },
      { t: 0.58, e: 'lin', pull: 0, dw: 0, arw: 0, aL: -1.3, aLz: 0.35, eL: 1.2 },
      { t: 0.69, e: 'out', aL: -0.8, aLz: 0.7, eL: 0.6, ty: -0.7, ln: 0.1, tl: 0.05, cr: 0.09, wr: 0.38 },
      { t: 0.84, e: 'io', aL: -2.0, aLz: 0.1, eL: 1.6, ty: -0.3, cr: 0.03, aim: 0.6, lv: 0.75, wr: 0.15, wp: 0.24 },
      { t: 1, e: 'io', reset: true },
    ],
  },
  {
    // 3. Full draw: stands up tall out of the duck, pulls to the ear and throws the string hand wide.
    ...SHORTBOW_BEAT,
    keys: [
      { t: 0.18, e: 'out', aR: -1.2, aL: -1.4, eL: 1.4, ty: -0.6, ln: -0.02, cr: 0.05, lL: 0.42, lR: -0.24, aim: 0.65, lv: 0.9, wp: -0.22, wr: 0.1, dw: 0.9, pull: 0.1, arw: 1 },
      { t: 0.46, e: 'out', aR: -1.5, aL: -1.55, eL: 1.95, ty: -1.0, ln: -0.13, tl: -0.07, cr: 0.03, lL: 0.46, lR: -0.28, aim: 1, lv: 1, wp: 0, wr: 0.16, dw: 1, pull: 1.04 },
      { t: 0.57, e: 'io', ty: -1.04, pull: 1.1 },
      { t: 0.58, e: 'lin', pull: 0, dw: 0, arw: 0, aL: -1.6, aLz: 0.4, eL: 1.2 },
      { t: 0.7, e: 'out', aL: -1.35, aLz: 0.95, eL: 0.25, ty: -0.95, ln: 0.06, tl: 0, lL: 0.52, lR: -0.42, wp: 0.3 },
      { t: 0.85, e: 'io', aL: -1.5, aLz: 0.4, eL: 1.2, ty: -0.45, aim: 0.6, lv: 0.75, wp: 0.28 },
      { t: 1, e: 'io', reset: true },
    ],
  },
];

const CROSSBOW_BEAT = { dur: 1, hit: 0.5, side: 1, cancel: 0.9, window: 0.45, aimMode: 'pt', aimPt: [0.1, 0.04, 0.3], lunge: [-1.6, 0.5, 0.62] };
const CROSSBOW = [
  {
    // 1. Shoulder, settle, trigger, recoil, then drop the nose to cock and raise again.
    ...CROSSBOW_BEAT,
    keys: [
      { t: 0.24, e: 'out', aR: -1.3, ty: -0.32, tl: 0.05, hp: 0.06, lL: 0.32, lR: -0.24, aim: 1, lv: 1, wp: 0.02 },
      { t: 0.48, e: 'io', ty: -0.36, ln: 0.05, wp: 0.0 },
      { t: 0.5, e: 'in', wp: 0.0 },
      { t: 0.58, e: 'out', wp: -0.42, ln: -0.14, ty: -0.24, hp: -0.04, aim: 0.85 },
      { t: 0.74, e: 'io', aim: 0.15, lv: 0.6, wp: 0.6, ln: 0.08, cr: 0.04, ty: -0.1, two: 0, aL: -0.75, eL: 1.25, aLz: 0.3, hp: 0.12 },
      { t: 0.84, e: 'io', aL: -0.4, eL: 1.5, aLz: 0.15 },
      { t: 0.94, e: 'io', two: 1, wp: 0.3, aim: 0.1 },
      { t: 1, e: 'io', reset: true },
    ],
  },
  {
    // 2. Down behind the stock: a low braced crouch, the kick taken in the knees, cocked with the nose at the ground.
    ...CROSSBOW_BEAT, side: -1,
    keys: [
      { t: 0.24, e: 'out', aR: -1.3, ty: -0.2, ln: 0.16, tl: 0.09, cr: 0.15, hp: 0.04, lL: 0.62, lR: -0.5, aim: 1, lv: 1, wp: 0.05 },
      { t: 0.48, e: 'io', ty: -0.26, ln: 0.19, cr: 0.17, wp: 0.0 },
      { t: 0.5, e: 'in', wp: 0.0 },
      { t: 0.58, e: 'out', wp: -0.32, ln: 0.02, ty: -0.12, cr: 0.21, hp: -0.02, aim: 0.88 },
      { t: 0.74, e: 'io', aim: 0.15, lv: 0.6, wp: 0.85, ln: 0.2, cr: 0.16, ty: 0.05, two: 0, aL: -0.95, eL: 0.9, aLz: 0.1, hp: 0.2 },
      { t: 0.84, e: 'io', aL: -0.45, eL: 1.5, aLz: 0.1, cr: 0.1 },
      { t: 0.94, e: 'io', two: 1, wp: 0.3, aim: 0.1, cr: 0.03 },
      { t: 1, e: 'io', reset: true },
    ],
  },
  {
    // 3. Off the back foot: leans hard into the stock, is rocked right back by the kick with the nose thrown up, and hauls it down.
    ...CROSSBOW_BEAT,
    keys: [
      { t: 0.22, e: 'out', aR: -1.35, ty: -0.42, ln: 0.02, cr: 0.03, lL: 0.42, lR: -0.44, aim: 1, lv: 1, wp: -0.1 },
      { t: 0.46, e: 'io', ty: -0.46, ln: 0.17, cr: 0.07, lL: 0.56, lR: -0.52, wp: 0.0 },
      { t: 0.5, e: 'in', ln: 0.18, wp: 0.0 },
      { t: 0.6, e: 'out', wp: -0.68, ln: -0.24, ty: -0.1, cr: 0.04, lL: 0.34, lR: -0.6, hp: -0.1, aim: 0.75 },
      { t: 0.76, e: 'io', aim: 0.1, lv: 0.6, wp: 0.5, ln: 0.12, cr: 0.06, ty: 0.05, two: 0, aL: -0.8, eL: 1.2, aLz: 0.35, hp: 0.14 },
      { t: 0.85, e: 'io', aL: -0.35, eL: 1.6, aLz: 0.2 },
      { t: 0.94, e: 'io', two: 1, wp: 0.28, aim: 0.1 },
      { t: 1, e: 'io', reset: true },
    ],
  },
];

const RANGED = {
  longbow: LONGBOW,
  shortbow: SHORTBOW,
  crossbow: CROSSBOW,

  /* War staff: a two-handed caster's chain of lance, sweep and invocation. */
  staff: [
    {
      // 1. Lance: the staff is drawn back over the rear foot, then the head is driven at the target and rides on a little.
      dur: 1, hit: 0.6, side: 1, cancel: 0.82, window: 0.5, lunge: [2.6, 0.48, 0.64],
      keys: [
        { t: 0.24, e: 'out', aR: -0.5, eR: 1.05, aL: -0.9, ty: 0.42, ln: -0.09, cr: 0.03, lL: 0.3, lR: -0.12, two: 1, lv: 1, wp: -0.72, hp: 0.04 },
        { t: 0.41, e: 'io', aR: -0.45, ty: 0.52, ln: -0.12, cr: 0.06, lL: 0.36, wp: -0.85 },
        { t: 0.585, e: 'in2', aR: -1.4, eR: -0.05, ty: -0.24, ln: 0.22, cr: 0.05, lL: 0.52, lR: -0.5, wp: -0.42 },
        { t: 0.7, e: 'out', aR: -1.45, ln: 0.25, ty: -0.32, cr: 0.07, wp: -0.36 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 2. Sweep: the head swings out wide across the body and comes round onto the line, the hips leading it.
      dur: 1, hit: 0.6, side: -1, cancel: 0.82, window: 0.5,
      keys: [
        { t: 0.25, e: 'out', aR: -0.95, aRz: 0.45, eR: 0.4, aL: -1.15, aLz: 0.3, ty: 0.75, ln: -0.04, tl: 0.05, cr: 0.03, lL: 0.28, lR: -0.16, two: 1, lv: 1, wp: -0.85, wr: 0.25 },
        { t: 0.41, e: 'io', ty: 0.9, cr: 0.06, wp: -0.92, wr: 0.35 },
        { t: 0.585, e: 'in2', aR: -1.3, aRz: -0.1, eR: 0.05, ty: -0.28, ln: 0.15, tl: -0.04, cr: 0.03, lL: 0.42, lR: -0.42, wp: -0.45, wr: 0 },
        { t: 0.74, e: 'out', ty: -0.5, ln: 0.12, tl: -0.07, wp: -0.5, wr: -0.18 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 3. Invocation: gathered low, the staff is thrown up in both hands off the floor, then the head comes down onto the line.
      dur: 1, hit: 0.6, side: 1, cancel: 0.84, window: 0.4, lunge: [2.2, 0.5, 0.64],
      keys: [
        { t: 0.16, e: 'out', aR: -0.75, eR: 0.7, aL: -0.9, ty: 0.12, ln: 0.12, cr: 0.12, lL: 0.2, lR: -0.12, two: 1, lv: 1, wp: -0.9, hp: 0.1 },
        { t: 0.38, e: 'io', aR: -2.15, aRz: 0.05, aL: -2.1, eR: 0.35, ty: 0.05, ln: -0.18, cr: 0, hp: -0.2, lL: 0.12, lR: -0.06, wp: -1.45 },
        { t: 0.46, e: 'io', aR: -2.25, aL: -2.2, ln: -0.21, hp: -0.22, wp: -1.55 },
        { t: 0.59, e: 'in2', aR: -1.3, aL: -1.2, eR: 0, ln: 0.25, cr: 0.08, lL: 0.62, lR: -0.6, hp: 0.06, wp: -0.4 },
        { t: 0.74, e: 'out', aR: -1.15, ln: 0.27, cr: 0.11, wp: -0.3 },
        { t: 1, e: 'io', reset: true },
      ],
    },
  ],

  /* Wand: wrist-led flicks, the free hand (and any grimoire) held forward. */
  wand: [
    {
      // 1. Cocked flick: wand back by the ear, thrown straight down the line; the wrist settles after it.
      dur: 1, hit: 0.55, side: 1, cancel: 0.78, window: 0.45, aimMode: 'dir',
      keys: [
        // The free hand gathers palm-up at the chest and is pushed out beside the wand as the bolt leaves.
        { t: 0.22, e: 'out', aR: -1.9, aRz: 0.2, eR: 1.2, aL: -0.9, aLz: 0.3, eL: 0.6, ty: 0.38, ln: -0.06, cr: 0.02, lL: 0.26, lR: -0.12, lv: 0.9, wp: -1.2, oL: 1, xL: -0.15, tL: -1.1 },
        { t: 0.37, e: 'io', aR: -2.05, eR: 1.35, ty: 0.48, ln: -0.09, cr: 0.05, wp: -1.45 },
        { t: 0.54, e: 'in2', aR: -1.5, aRz: 0, eR: 0.02, aL: -1.5, aLz: 0.12, eL: -0.1, ty: -0.24, ln: 0.13, cr: 0.03, lL: 0.42, lR: -0.38, aim: 1, lv: 1, wp: 0, xL: 1.25, tL: 1.5 },
        { t: 0.64, e: 'out', ty: -0.32, ln: 0.16, wp: 0.16 },
        { t: 0.76, e: 'io', ty: -0.28, aL: -1.35, wp: -0.06, xL: 1.0 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 2. Backhand cut: from across the body out to the target.
      dur: 1, hit: 0.55, side: -1, cancel: 0.78, window: 0.45, aimMode: 'dir',
      keys: [
        // The free hand opens low across the body and sweeps out the other way as the wand cuts out.
        { t: 0.22, e: 'out', aR: -1.15, aRz: -0.75, eR: 0.6, aL: -0.9, aLz: 0.35, ty: -0.52, ln: 0.03, cr: 0.04, lL: 0.2, lR: -0.24, lv: 0.85, wp: -0.7, wr: -0.3, oL: 1, xL: 0.6, tL: 1.5 },
        { t: 0.37, e: 'io', aRz: -0.88, ty: -0.64, cr: 0.07, wp: -0.8 },
        { t: 0.54, e: 'in2', aR: -1.5, aRz: 0.18, eR: 0, aL: -1.35, aLz: -0.55, ty: 0.18, ln: 0.1, cr: 0.02, lL: 0.32, lR: -0.38, aim: 1, lv: 1, wp: 0, wr: 0, xL: 1.25 },
        { t: 0.7, e: 'out', aRz: 0.3, ty: 0.34, aLz: -0.62, wp: -0.16, wr: 0.35, xL: 1.1, aim: 0.85 },
        { t: 1, e: 'io', reset: true },
      ],
    },
    {
      // 3. Flourish: a circle overhead, then a full-arm point with a step in.
      dur: 1, hit: 0.55, side: 1, cancel: 0.8, window: 0.4, aimMode: 'dir', lunge: [2.4, 0.45, 0.6],
      keys: [
        // The free hand rises open with the circle, fingers to the sky, and comes down to push with the point.
        { t: 0.2, e: 'out', aR: -2.3, aRz: 0.32, eR: 0.4, aL: -1.8, aLz: -0.3, ln: -0.1, hp: -0.14, cr: 0.04, lL: 0.2, lR: -0.1, lv: 0.8, wp: -1.2, oL: 1, xL: 1.3, tL: 1.5 },
        { t: 0.38, e: 'io', aR: -2.45, aRz: -0.1, ty: 0.28, aLz: -0.45, cr: 0, wp: -1.45 },
        { t: 0.54, e: 'in2', aR: -1.5, aRz: 0, eR: 0, aL: -1.5, aLz: 0.1, eL: -0.1, ty: -0.2, ln: 0.18, cr: 0.05, hp: 0.02, lL: 0.56, lR: -0.54, aim: 1, lv: 1, wp: 0, xL: 1.25 },
        { t: 0.72, e: 'out', ln: 0.21, cr: 0.08, aL: -1.4, wp: 0.1, xL: 1.1 },
        { t: 1, e: 'io', reset: true },
      ],
    },
  ],
};

/* Axe bites travel through narrower, steeper arcs than a greatsword sweep. */
COMBOS.axe = [
  [
    { t: 0.29, e: 'out', aR: -2.25, aRz: 0.56, aL: -1.8, eR: 0.48, eL: 0.35, ty: 0.72, ln: -0.15, wp: -0.16, wy: 0.12, rl: 0.28 },
    { t: 0.46, e: 'in', aR: -1.14, aRz: -0.15, aL: -1.32, eR: 0.06, eL: 0.1, ty: -0.42, ln: 0.23, wp: 0.14, wy: -0.12, lL: 0.54, lR: -0.5 },
    { t: 0.62, e: 'out', aR: -0.65, aRz: -0.36, aL: -0.92, ty: -0.73, wp: 0.21 },
  ],
  [
    { t: 0.25, e: 'out', aR: -1.22, aRz: -0.6, aL: -1.05, eR: 0.42, ty: -0.72, ln: -0.04, wp: -0.24, wy: -0.17, rl: 0.32 },
    { t: 0.42, e: 'in', aR: -1.48, aRz: 0.24, aL: -1.28, eR: 0.03, ty: 0.45, ln: 0.16, wp: 0.13, wy: 0.17, lL: 0.5, lR: -0.48 },
    { t: 0.62, e: 'out', aR: -1.02, aRz: 0.43, aL: -0.95, ty: 0.68, wp: 0.1 },
  ],
  [
    { t: 0.34, e: 'out', aR: -3.02, aRz: 0.13, aL: -2.65, eR: 0.67, eL: 0.55, ty: 0.12, ln: -0.27, wp: -0.38 },
    { t: 0.5, e: 'io', aR: -2.91, eR: 0.65, wp: -0.34 },
    { t: COMBOS.greatsword[2].hit, e: 'in', aR: -1.34, aRz: 0.03, aL: -1.34, eR: 0.07, eL: 0.11, ty: -0.1, ln: 0.5, cr: 0.12, wp: 0.24, lL: 0.67, lR: -0.62 },
    { t: 0.72, e: 'out', aR: -1.26, aL: -1.26, ln: 0.54, wp: 0.28 },
  ],
].map((keys, i) => ({
  ...COMBOS.greatsword[i],
  keys: [...keys, { t: 1, e: 'io', reset: true }],
}));

/* ------------------------------------------------------------------ */
/* resolution                                                         */
/* ------------------------------------------------------------------ */

/**
 * Heroic flair per style and step: which blows leave the ground and which come out of a full turn.
 * Kept apart from the key tables so the hand-posed arms and torso stay as authored.
 */
const FLAIR = {
  sword: [null, null, { leap: 0.22, air: 0.24 }],
  greatsword: [null, null, { leap: 0.2, air: 0.24 }],
  hammer: [null, null, { leap: 0.24, air: 0.24 }],
  spear: [null, null, { leap: 0.1, air: 0.16 }],
  dual: [null, null, { leap: 0.24, air: 0.28 }],
  claws: [null, null, { leap: 0.34, air: 0.26 }],
  axe: [null, null, { leap: 0.22, air: 0.24 }],
  staff: [null, null, { leap: 0.12, air: 0.26 }],
};

function resolve(style, steps) {
  const guard = { ...ZERO, ...GUARD[style] };
  return steps.map((step) => {
    const keys = [{ t: 0, e: 'lin', p: guard }];
    let prev = guard;
    for (const k of step.keys) {
      const { t, e, reset, ...vals } = k;
      const p = { ...(reset ? guard : prev), ...vals };
      keys.push({ t, e: e || 'io', p });
      prev = p;
    }
    const i = steps.indexOf(step);
    const flair = FLAIR[style]?.[i] || {};
    const out = { ...step, style, guard, keys, hands: step.keys.some((k) => HAND_CHANNELS.some((c) => c in k)) };
    if (flair.leap) out.leap = [flair.leap, Math.max(0.04, step.hit - (flair.air || 0.3)), step.hit];
    if (flair.whirl) out.whirl = [Math.max(0.02, step.hit - (flair.turn || 0.34)), step.hit, flair.whirl];
    return out;
  });
}

const RESOLVED = Object.fromEntries([...Object.entries(COMBOS), ...Object.entries(RANGED)].map(([k, v]) => [k, resolve(k, v)]));

/** Which shooting/casting set a ranged weapon uses. */
export function rangedStyle(item = {}, heldKind = item.held || '') {
  const held = String(heldKind || item.held || item.id || '').toLowerCase();
  const style = String(item.style || '').toLowerCase();
  if (/crossbow|gun/.test(held) || style === 'crossbow') return 'crossbow';
  if (/shortbow/.test(held) || style === 'shortbow') return 'shortbow';
  if (/bow/.test(held) || style.includes('bow')) return 'longbow';
  if (/staff/.test(held) || style === 'staff') return 'staff';
  return 'wand';
}

/** Which combo set a melee weapon uses. */
const NAMED_GREATSWORDS = new Set([...LEGEND_SWORD_IDS, ...GREAT_GREATSWORDS, 'cisternkey', 'sextonspade']);

export function comboStyle(item = {}, heldKind = item.held || '') {
  const held = String(heldKind || item.held || item.id || '').toLowerCase();
  if (NAMED_GREATSWORDS.has(held)) return 'greatsword';
  const style = String(item.style || '').toLowerCase();
  if (/scythe/.test(held)) return 'scythe';
  if (/spear|pike|lance/.test(held)) return 'spear';
  if (/claws/.test(held)) return 'claws';
  if (/dual/.test(held) || style === 'dual') return 'dual';
  if (/hammer|maul/.test(held)) return 'hammer';
  if (/axe/.test(held) || held === 'volcanumwing') return 'axe';
  if (/greatsword|cleaver/.test(held) || style === 'twohand') return 'greatsword';
  return 'sword';
}

/** The step of a weapon's combo (0, 1 or 2). */
export function comboStep(item, heldKind, combo) {
  const style = item?.kind === 'ranged' ? rangedStyle(item, heldKind) : comboStyle(item, heldKind);
  const set = RESOLVED[style] || RESOLVED.sword;
  return set[((combo % 3) + 3) % 3];
}

/** Guard pose of a combo style. */
export function comboGuard(style) {
  return (RESOLVED[style] || RESOLVED.sword)[0].guard;
}

/**
 * A person swings from the ground up: the feet and hips go first and are braced before the blow lands, the chest
 * unwinds after them, then the shoulder and elbow, and the wrist lets the weapon go last. Afterwards the weapon runs on
 * while the hips are already coming back. Each part reads the same keys a little ahead of the arm's time or behind it;
 * they all meet at the start, at contact and at the end. As fractions of the fastest shift that never runs backwards.
 */
const AHEAD = {
  lL: 0.85, lR: 0.85, cr: 0.62, tl: 0.6, ty: 0.7, ln: 0.5, hp: 0.4,
  eR: -0.22, eL: -0.22, wp: -0.42, wy: -0.42, wr: -0.42, rl: 0,
};
/** Shots and casts are aimed: only the stance and the chest run ahead, and more gently. */
const AHEAD_AIMED = { lL: 0.6, lR: 0.6, cr: 0.45, ty: 0.25, ln: 0.2 };

/** Time as one part of the body has it: `lead` ahead of (or behind) t between the start, contact and the end. */
function partTime(t, hit, lead) {
  if (t < hit) return t + (lead * hit / Math.PI) * Math.sin(Math.PI * t / hit);
  const rest = 1 - hit;
  return t + (lead * 0.8 * rest / Math.PI) * Math.sin(Math.PI * (t - hit) / rest);
}

function trackAt(keys, c, at) {
  let i = 1;
  while (i < keys.length - 1 && keys[i].t < at) i++;
  const a = keys[i - 1];
  const b = keys[i];
  const u = Math.min(1, Math.max(0, (at - a.t) / Math.max(1e-4, b.t - a.t)));
  return a.p[c] + (b.p[c] - a.p[c]) * (EASE[b.e] || EASE.io)(u);
}

const PARTS = new Map();
/** Channels grouped by how far they run ahead, so each group looks its keys up once. */
function groups(table) {
  let g = PARTS.get(table);
  if (!g) {
    const by = new Map();
    for (const c of CHANNELS) {
      const lead = table[c] || 0;
      if (!by.has(lead)) by.set(lead, []);
      by.get(lead).push(c);
    }
    PARTS.set(table, (g = [...by]));
  }
  return g;
}

/** Pose channels of a step at normalised time tt. Writes into `out`. */
export function sampleStep(step, tt, out = {}) {
  const keys = step.keys;
  const t = Math.min(1, Math.max(0, tt));
  for (const [lead, channels] of groups(step.aimMode ? AHEAD_AIMED : AHEAD)) {
    const at = lead ? partTime(t, step.hit, lead) : t;
    let i = 1;
    while (i < keys.length - 1 && keys[i].t < at) i++;
    const a = keys[i - 1];
    const b = keys[i];
    const span = Math.max(1e-4, b.t - a.t);
    const u = Math.min(1, Math.max(0, (at - a.t) / span));
    const k = (EASE[b.e] || EASE.io)(u);
    for (const c of channels) out[c] = a.p[c] + (b.p[c] - a.p[c]) * k;
  }
  // The hips turn under the chest and are already braced as it comes round.
  const hipAt = partTime(t, step.hit, step.aimMode ? 0.4 : 0.98);
  out.py = trackAt(keys, 'ty', hipAt);
  if (step.leap) {
    const [h, t0, t1] = step.leap;
    const air = stepAir(step, t);
    out.hop += h * air;
    // Legs split and tuck in the air; the knees coil before take-off and soak the landing.
    out.lL += 0.55 * air;
    out.lR -= 0.7 * air;
    out.ln -= 0.1 * air;
    if (t < t0) out.cr += 0.13 * Math.max(0, 1 - (t0 - t) / 0.14);
    else if (t > t1) out.cr += 0.09 * Math.max(0, 1 - (t - t1) / 0.2);
  }
  if (step.whirl) {
    const [t0, t1, dir] = step.whirl;
    const w = Math.min(1, Math.max(0, (t - t0) / Math.max(1e-4, t1 - t0)));
    // Slow to start, fastest as the weapon arrives.
    out.spin += dir * TAU * (w * w * (1.6 - 0.6 * w));
  }
  return out;
}

/** 0..1 height of a leaping step at normalised time tt (0 on the ground). */
export function stepAir(step, tt) {
  const l = step.leap;
  if (!l) return 0;
  const u = (tt - l[1]) / Math.max(1e-4, l[2] - l[1]);
  if (u <= 0 || u >= 1) return 0;
  // Rises quickly, hangs, then drops hard into the hit.
  return Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.85);
}

/** Forward drive of a step at normalised time tt (world units per second). */
export function stepLunge(step, tt) {
  const l = step.lunge;
  if (!l) return 0;
  const [speed, from, to] = l;
  if (tt <= from || tt >= to) return 0;
  // Bell-shaped push: the step accelerates in and plants before recovery.
  const u = (tt - from) / (to - from);
  return speed * Math.sin(Math.PI * u) * 1.25;
}

/** How much of the step's drive is still to come, from tt to its end (times the step's seconds: world units). */
export function lungeLeft(step, tt) {
  const l = step.lunge;
  if (!l || tt >= l[2] || l[0] < 0) return 0;
  const [speed, from, to] = l;
  const u = Math.max(0, (tt - from) / (to - from));
  return speed * 1.25 * (to - from) * (1 + Math.cos(Math.PI * u)) / Math.PI;
}

export { COMBOS, RANGED, GUARD };
