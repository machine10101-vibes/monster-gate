import { gearById } from './catalog.js';

/**
 * How weapons meet in the coliseums and in Glassfall Vale. World 1 settles it (server/pvp.js, server/pvpGuard.js) and
 * every screen reads the same table, so a swing looks as long as it takes and a hunter is told what World 1 will do.
 *
 * A blow lands when the blade does, not when it is asked for: whoever it is meant for can evade it, guard against it or
 * step away while it is on its way, and a swing stops with the hunter who is stunned or rolls out of it.
 *
 * Every melee weapon strikes in threes. The third, the finisher, takes longer to come, hits hardest and never misses
 * of itself, and does what that kind of weapon does best.
 *
 *   hits    what each of the three is worth, in blows (src/data/arenaSkills.js)
 *   lands   ms from the swing to the blow, for each;  gaps  ms until the next may be asked for
 *   reach   metres;  guard  the share of a blow it stops when it is held up against one
 *   wear    how much harder its finisher is on a guard than another blow of its weight
 *   end     what the finisher does besides: { sweep: everybody in front, bleed [blows, s], slow s, stun s,
 *           mark [share, s], push metres, leech share, brace (guard given back) }
 *
 * A shot or a bolt has one beat: `share` of a plain shot, and it lands when it has flown there, so many metres a second
 * (`flies`, as Player.shotOf looses it).
 */
export const WEAPON_WAYS = {
  onesword: { name: 'One-handed sword', hits: [0.94, 0.94, 1.65], lands: [170, 170, 460], gaps: [640, 640, 1000], reach: 4.4, guard: 0.6, end: { brace: 30 }, finisher: 'Its finisher gives back some of your guard' },
  dagger: { name: 'Dagger', hits: [0.8, 0.8, 1.46], lands: [120, 120, 380], gaps: [470, 470, 860], reach: 3.9, guard: 0.5, end: { bleed: [0.4, 3] }, finisher: 'Its finisher leaves them bleeding' },
  dual: { name: 'Paired blades', hits: [0.82, 0.82, 1.5], lands: [130, 130, 400], gaps: [520, 520, 880], reach: 4.1, guard: 0.55, end: { bleed: [0.35, 3] }, finisher: 'Its finisher leaves them bleeding' },
  hammer: { name: 'One-handed hammer', hits: [1.06, 1.06, 1.88], lands: [200, 200, 520], gaps: [700, 700, 1060], reach: 4.3, guard: 0.6, wear: 1.7, end: { slow: 1.5 }, finisher: 'Its finisher slows them and batters a guard' },
  twosword: { name: 'Greatsword', hits: [1.22, 1.22, 2.05], lands: [240, 240, 600], gaps: [820, 820, 1240], reach: 4.9, guard: 0.6, wear: 1.3, end: { sweep: true }, finisher: 'Its finisher strikes everybody in front of you' },
  twoaxe: { name: 'Greataxe', hits: [1.21, 1.21, 1.96], lands: [260, 260, 620], gaps: [860, 860, 1280], reach: 4.8, guard: 0.55, wear: 1.4, end: { sweep: true, mark: [0.12, 3] }, finisher: 'Its finisher strikes everybody in front of you and opens their armor' },
  twohammer: { name: 'Great hammer', hits: [1.33, 1.33, 2.1], lands: [290, 290, 680], gaps: [920, 920, 1360], reach: 4.6, guard: 0.6, wear: 2.2, end: { stun: 0.6 }, finisher: 'Its finisher stuns, and crushes a guard' },
  spear: { name: 'Spear', hits: [0.99, 0.99, 1.62], lands: [200, 200, 480], gaps: [680, 680, 1040], reach: 5.4, guard: 0.55, end: { push: 2.2 }, finisher: 'Its finisher drives them back' },
  scythe: { name: 'Scythe', hits: [1.1, 1.1, 1.8], lands: [240, 240, 580], gaps: [780, 780, 1200], reach: 5, guard: 0.5, end: { sweep: true, leech: 0.3 }, finisher: 'Its finisher strikes everybody in front of you and mends you' },
  longbow: { name: 'Longbow', share: 0.87, gap: 950, reach: 13, flies: 20, guard: 0.45, finisher: 'It reaches farthest' },
  shortbow: { name: 'Shortbow', share: 0.76, gap: 750, reach: 11.5, flies: 20, guard: 0.45, finisher: 'It is quick to loose again' },
  crossbow: { name: 'Crossbow', share: 1.12, gap: 1220, reach: 12.5, flies: 26, guard: 0.45, wear: 1.7, finisher: 'It hits hard and batters a guard' },
  staff: { name: 'Staff', share: 1, gap: 950, reach: 13, flies: 17, guard: 0.5, finisher: 'It reaches farthest' },
  wand: { name: 'Wand', share: 0.8, gap: 750, reach: 12, flies: 17, guard: 0.45, finisher: 'It is quick to cast again' },
};

const KINDS = new Map();
/** Which way a weapon in hand fights: by the kind of weapon it is, or by how it is held when nothing else is known. */
export function weaponWay(item) {
  if (!item) return WEAPON_WAYS.onesword;
  const key = `${item.id}|${item.kind}|${item.style || ''}`;
  let kind = KINDS.get(key);
  if (!kind) {
    kind = gearById(item.id)?.wtype;
    // A bow is a bow whatever its card says: what World 1 lets it reach goes by how it is used.
    if (!WEAPON_WAYS[kind] || !!WEAPON_WAYS[kind].share !== (item.kind === 'ranged')) kind = item.kind === 'ranged' ? (WEAPON_WAYS[item.style]?.share ? item.style : item.spell ? 'staff' : 'longbow') : 'onesword';
    KINDS.set(key, kind);
  }
  return WEAPON_WAYS[kind];
}

/** Which of a weapon's three a strike is: the next one, if it follows soon enough on the last. */
export const CHAIN_MS = 900;
export const nextStep = (way, last, step, t, hurry = 0) => (way.hits && step >= 0 && t - last <= way.gaps[step] * (1 - hurry) + CHAIN_MS ? (step + 1) % 3 : 0);
/** ms until a weapon may strike again after a strike of `step`, and until that strike lands. A shot flies there. */
export const gapOf = (way, step) => (way.hits ? way.gaps[Math.max(0, step)] : way.gap);
export const SHOT_MS = { release: 220 };
/** Metres of the way a shot does not fly: it leaves from the end of the weapon, and stops at the body, not at the middle of it. */
const SHORT_OF = 2;
export const landsIn = (way, step, metres = 0) => (way.hits ? way.lands[Math.max(0, step)] : SHOT_MS.release + (Math.max(0, metres - SHORT_OF) * 1000) / way.flies);

/* ------------------------------------------------ the guard ------------------------------------------------ */

/**
 * A guard stops most of any blow that comes from in front, whoever holds it and whatever they hold: more with a shield
 * on the arm. Each blow wears it by what the blow is worth, it comes back while it is down, and one that is worn right
 * through breaks: the hunter is left staggering, and has no guard for a while. Nothing that comes from the ground or the
 * sky is guarded against, nor what already burns or bleeds.
 *
 * Raised at the last moment it is a perfect guard: nothing gets through, it costs nothing, and whoever struck from close
 * by staggers.
 */
export const GUARD = {
  full: 100,
  shield: 0.15,
  /** What a whole blow takes out of it, and the least it must have to be raised. */
  wear: 20, least: 8,
  /** It comes back so much a second, once it has been down and let alone for `restMs`. */
  back: 17, restMs: 900,
  /** ms after it is raised in which it is perfect; and how long since the last time for that to count again. */
  perfectMs: 250, perfectGap: 1000,
  /** Broken: s of staggering, ms without a guard, and what it has when it is back. */
  stagger: 1.1, brokenMs: 4500, mended: 45,
  /** s that whoever ran into a perfect guard staggers. */
  parry: 0.9,
  /** How far to either side still counts as in front (cosine), and what is left of a hunter's pace behind it. */
  front: 0.2, pace: 0.5,
};
/** Whether whatever comes from (fx, fz) comes from in front of somebody at (x, z) who faces `yaw`. */
export function fromFront(x, z, yaw, fx, fz) {
  const d = Math.hypot(fx - x, fz - z);
  return d < 0.05 || ((fx - x) * Math.sin(yaw) + (fz - z) * Math.cos(yaw)) / d > GUARD.front;
}

/* ------------------------------------------------ openings ------------------------------------------------ */

/** What a blow well evaded or perfectly guarded leaves open: the next blow within so many seconds hits so much harder. */
export const OPENING = { s: 2.5, more: 0.4 };
