import { SKILLS } from './skills.js';

/**
 * What every class skill does to another hunter. World 1 settles it (server/pvpSkills.js) and each hunter's screen
 * reads the same table to know whom a skill can reach (src/systems/arenaCast.js), so both sides agree.
 *
 * Against monsters a skill's power is measured in health a hunter does not have, so in the coliseums everything is
 * measured in blows instead: 1 is what a full blow of the hunter's own weapon does to whoever it falls on, and a
 * mending of 1 gives back what such a blow would have taken. A better weapon makes every skill hit harder, for every
 * class alike. Talents stay outside: the arena is the same for all. The numbers are weighed by having champions of every
 * class fight each other (server/scripts/arena-balance.mjs): weigh them again after a change.
 * Reach, radius, breadth and how long a skill lasts are the skill's own (src/data/skills.js) unless given here.
 *
 *   on      who is struck:  front   everybody in a cone ahead
 *                           around  everybody around the hunter
 *                           shot    the opponent aimed at, when the shot gets there (`speed` metres a second)
 *                           near    up to `count` opponents, nearest first
 *                           spot    everybody round the place the opponent stood
 *                           zone    everybody in it, every `every` ms while it lasts
 *                           foe     the opponent aimed at, at once
 *                           self    nobody
 *   hit     blows dealt; `fall` what is left of it for each opponent after the first
 *   lands   ms from the cast to the blow (the leap, the meteor's fall)
 *   jump    how near the next opponent of `near` must stand to the last; stagger  ms between one spot's blow and the next's
 *   fan     a shot that also strikes others this near its line (cosine), `pierce` those behind the first
 *   splash  blows to anybody else within `radius` of whoever a shot strikes
 *   stun, slow, mark [share more damage taken, s], burn / poison [blows in all, s]
 *   low     [share of health, times as hard below it];  back: times as hard from behind or out of hiding
 *   leech   share of the blow that mends the hunter
 *   self    { guard, might, swift [share, s], haste (s), hide (s), dance (s), thorns, drink [blows, s], iron [blows, s],
 *             venom [blows in all, s, how long it stays on the blade], mend (blows) };  team: metres in which
 *             teammates get it too;  ally: it may be given to a teammate instead
 *   move    leap, back, blink or behind: World 1 lets that one step pass
 *   pet     seconds a companion fights at the hunter's side;  calm: ms since the last blow taken before it can be cast
 */
export const ARENA_SKILLS = {
  /* ---- Warrior ---- */
  shieldbash: { on: 'front', hit: 1.65, stun: 0.9 },
  whirlwind: { on: 'around', hit: 2.2 },
  leap: { on: 'around', hit: 1.9, lands: 700, move: 'leap' },
  bulwark: { on: 'self', self: { guard: [0.5, 5] } },
  execute: { on: 'front', hit: 1.65, low: [0.4, 2.2] },
  warcry: { on: 'around', stun: 0.6, self: { might: [0.25, 5] } },
  ironcitadel: { on: 'self', self: { iron: [3, 6] } },
  charge: { on: 'around', radius: 2.2, hit: 1.5, stun: 0.8, lands: 400, move: 'leap' },
  bloodstorm: { on: 'around', radius: 3.4, hit: 2.2 },
  earthquake: { on: 'around', radius: 3.6, hit: 1.8, stun: 0.5 },
  shieldslam: { on: 'around', hit: 1.6, stun: 0.9, self: { guard: [0.33, 3] } },
  cleave: { on: 'front', hit: 2.2 },
  hurlaxe: { on: 'shot', hit: 1.8, speed: 19, pierce: true },
  rallyingcry: { on: 'self', self: { mend: 3 }, team: 6 },
  titansguard: { on: 'around', hit: 1.5, stun: 1.2, self: { guard: [0.5, 8] } },
  avatarofrage: { on: 'self', self: { might: [0.4, 8] } },
  worldsplitter: { on: 'around', hit: 2.6, stun: 1.2, lands: 880, move: 'leap' },

  /* ---- Ranger ---- */
  callwolf: { on: 'self', pet: 30 },
  poisonvolley: { on: 'shot', hit: 0.8, speed: 18, fan: 0.96, poison: [0.8, 4] },
  aimedshot: { on: 'shot', hit: 1.4, speed: 28, pierce: true },
  packtactics: { on: 'self', self: { might: [0.25, 5] } },
  toxiccloud: { on: 'zone', ahead: 3, hit: 0.4, every: 900, slow: 1.2 },
  markedprey: { on: 'foe', mark: [0.25, 6] },
  disengage: { on: 'around', slow: 3, move: 'back' },
  howl: { on: 'around', radius: 4.5, hit: 1.2 },
  plaguearrow: { on: 'shot', hit: 0.9, speed: 22, pierce: true, poison: [1.5, 6] },
  snipe: { on: 'shot', hit: 1.7, speed: 32, pierce: true, mark: [0.2, 5] },
  callofthewild: { on: 'around', slow: 3, pet: 30 },
  venomburst: { on: 'near', count: 6, hit: 2.1, needs: 'poison' },
  rainofarrows: { on: 'zone', hit: 0.5, every: 600 },
  multishot: { on: 'shot', hit: 1.3, speed: 22, fan: 0.9 },
  wildhunt: { on: 'around', hit: 1.6, slow: 3, pet: 60 },
  blightstorm: { on: 'zone', hit: 0.55, every: 900, slow: 1.2 },
  heartseeker: { on: 'shot', hit: 2.6, speed: 36, pierce: true, mark: [0.25, 6] },

  /* ---- Mage ---- */
  fireball: { on: 'shot', hit: 1.7, speed: 16, splash: 0.7, burn: [0.4, 4] },
  frostbolt: { on: 'shot', hit: 1.2, speed: 18, slow: 2 },
  spark: { on: 'shot', hit: 0.9, speed: 26 },
  flamewave: { on: 'front', hit: 1.9, burn: [0.8, 4] },
  icenova: { on: 'around', hit: 1.4, slow: 3, freeze: 1 },
  summonelemental: { on: 'self', pet: 30 },
  chainlightning: { on: 'near', count: 4, range: 12, jump: 5.5, hit: 1.8, fall: 0.8 },
  blink: { on: 'around', radius: 2.6, slow: 2.5, move: 'blink' },
  meteor: { on: 'spot', radius: 3.1, range: 13, hit: 2.6, lands: 870, burn: [0.9, 4] },
  glacier: { on: 'front', reach: 4.2, dot: 0.15, hit: 1.7, slow: 3 },
  thunderclap: { on: 'around', radius: 3.4, hit: 1.6, stun: 0.35 },
  inferno: { on: 'around', hit: 2, burn: [1, 5] },
  blizzard: { on: 'zone', hit: 0.5, every: 900, slow: 1.2 },
  stormcall: { on: 'near', count: 5, hit: 1.6, stun: 0.35 },
  arcanemissiles: { on: 'shot', hit: 1.6, speed: 18, range: 13 },
  cataclysm: { on: 'spot', count: 5, hit: 2.6, lands: 870, stagger: 160, burn: [1, 5] },
  absolutezero: { on: 'around', hit: 2, stun: 1.5, slow: 5 },
  tempest: { on: 'near', count: 8, hit: 2.6, stun: 0.5 },

  /* ---- Paladin ---- */
  layhands: { on: 'self', self: { mend: 2.1 }, ally: true },
  crusader: { on: 'front', hit: 1.5, lands: 160 },
  faithshield: { on: 'self', self: { guard: [0.28, 4], mend: 1 } },
  smite: { on: 'shot', hit: 1.5, speed: 18, leech: 0.4 },
  judgment: { on: 'front', hit: 2.2, lands: 200 },
  avengershield: { on: 'shot', hit: 1.2, speed: 16, stun: 0.8 },
  hammerofjustice: { on: 'shot', hit: 0.9, speed: 18, stun: 1.5 },
  consecration: { on: 'zone', ahead: 0, hit: 0.45, every: 900, mend: 0.35 },
  divinestorm: { on: 'around', hit: 1.7 },
  divineprotection: { on: 'self', self: { guard: [0.35, 6], drink: [0.25, 6] } },
  holynova: { on: 'around', hit: 1.3, self: { mend: 1.6 }, team: 3.6 },
  hammerofwrath: { on: 'shot', hit: 1.6, speed: 20, low: [0.35, 2] },
  retribution: { on: 'self', self: { thorns: [0.5, 8] } },
  blessingofmight: { on: 'self', self: { might: [0.2, 10] } },
  divineascension: { on: 'around', hit: 2, self: { mend: 4, might: [0.3, 8] } },
  lightbringer: { on: 'front', hit: 2.6, lands: 340, low: [0.35, 1.8] },
  guardianoflight: { on: 'self', self: { guard: [0.5, 8], thorns: [0.5, 8] } },

  /* ---- Rogue ---- */
  stealth: { on: 'self', self: { hide: 6 }, calm: 1500 },
  sinisterstrike: { on: 'front', hit: 1.9, back: 1.5 },
  gouge: { on: 'front', hit: 0.7, stun: 1.3 },
  ambush: { on: 'front', hit: 2.2, back: 1.9 },
  evasion: { on: 'self', self: { guard: [0.55, 5] } },
  kidneyshot: { on: 'front', hit: 1.2, stun: 1.5 },
  shadowstep: { on: 'foe', move: 'behind', self: { might: [0.3, 3] } },
  fanofknives: { on: 'around', hit: 2.1 },
  cripplingpoison: { on: 'self', self: { venom: [0.5, 4, 10] } },
  sprint: { on: 'self', self: { haste: 5 } },
  eviscerate: { on: 'front', hit: 2.3, low: [0.35, 1.8], back: 1.3 },
  smokebomb: { on: 'zone', ahead: 0, every: 600, slow: 1, hides: true },
  bladeflurry: { on: 'self', self: { swift: [0.25, 6] } },
  vanish: { on: 'self', self: { hide: 5 } },
  deathmark: { on: 'foe', hit: 2.4, mark: [0.25, 8], move: 'behind' },
  thousandcuts: { on: 'zone', follow: true, hit: 0.55, every: 500, self: { guard: [0.5, 3] } },
  shadowdance: { on: 'self', self: { dance: 8 } },
};

/** The most of a hunter's full health that one blow of a skill takes, whatever stands behind it: nobody falls to one from whole. */
export const BLOW_MOST = 0.6;
/** The beat between two skills. World 1 holds everybody to it (a little short of what screens wait, for the wire). */
export const CAST_GAP_MS = 700;
/** No stun lasts longer than this against a hunter, and once it is over nothing stuns them again for a while. */
export const STUN_MOST_S = 1.5;
export const STUN_SAFE_MS = 3000;
/**
 * What skills are paid with fills in a match by what happens in it: fury from half full, by blows given and taken, and
 * spirit from full, by the second. The same for a hunter (src/systems/arenaCast.js) and a champion (server/pvpBrain.js).
 */
export const ARENA_FURY = { start: 50, blow: 9, skill: 5, hurt: 6 };
export const ARENA_SPIRIT_PER_S = 10;
/** How far a shot or a call from the sky carries when the skill does not say. */
export const SHOT_RANGE = 13;
/** From the press to the shot leaving the hand. */
export const RELEASE_MS = 170;
/** A companion's bites: the least time between two, what each is worth, and its one heavy blow. */
export const PET_BITE = { gap: 1000, hit: 0.2 };
export const PET_POUNCE = { gap: 5000, hit: 0.9, stun: 0.6 };
/** A hidden hunter can be made out, and struck, from this near. */
export const SEEN_WITHIN = 3;

/** A hunter's body: how much nearer than its middle a blow already touches it. */
export const BODY = 0.55;

const FULL = new Map();
/** A skill's whole arena sheet: the table's line with the skill's own reach, radius, breadth, range and length. */
export function arenaSkill(id) {
  if (FULL.has(id)) return FULL.get(id);
  const s = SKILLS[id];
  const a = Object.prototype.hasOwnProperty.call(ARENA_SKILLS, id) ? ARENA_SKILLS[id] : null;
  const sheet = s && a && s.kind !== 'passive' ? {
    id, name: s.name, cls: s.classId, level: s.level || 0, capstone: !!s.capstone, cd: (s.cd || 1) * 1000,
    reach: s.reach || 0, dot: s.dot ?? 0, radius: s.radius || 0, range: s.range || SHOT_RANGE, dur: s.dur || 0,
    hit: 0, lands: 0, ...a,
  } : null;
  FULL.set(id, sheet);
  return sheet;
}

/** How far ahead of the hunter a skill comes down when nobody is there to call it on. */
export const AHEAD = 6;
/** Where each of a cataclysm's meteors falls that has no opponent to fall on: fanned out ahead of the hunter. */
export function strayMeteor(i, x, z, yaw) {
  const a = yaw + (i - 2) * 0.5;
  const d = 5 + (i % 2) * 2;
  return { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d };
}

/** How many seconds a skill's good to its own hunter lasts here, which is seldom as long as in the open world. */
export function lasts(a) {
  const each = Object.entries(a.self || {}).filter(([k]) => k !== 'mend').map(([, v]) => (Array.isArray(v) ? v.at(-1) : v));
  return Math.max(0, a.on === 'zone' ? a.dur : 0, ...each);
}

/** Skills that need an opponent within reach and sight to be cast at all. */
export const needsFoe = (a) => a.on === 'shot' || a.on === 'foe' || a.on === 'near';

/** Whether the point (x, z) lies in a cone from (ox, oz) facing `yaw`. */
export function inFront(a, ox, oz, yaw, x, z) {
  const dx = x - ox;
  const dz = z - oz;
  const d = Math.hypot(dx, dz);
  if (d > a.reach + BODY) return false;
  return d < 0.6 || (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d >= a.dot;
}

/* ------------------------------------------------ shrines ------------------------------------------------ */

/**
 * What a shrine gives whoever reaches it first. Which one wakes is World 1's to say; where they stand is each
 * coliseum's (src/data/arenas.js), as far from one gate as from the other.
 */
export const SHRINE_POWERS = {
  might: { name: 'Shrine of Might', line: 'You strike 30% harder', self: { might: [0.3, 12] }, color: 0xff5a3a },
  ward: { name: 'Shrine of Warding', line: 'You take 35% less damage', self: { guard: [0.35, 12] }, color: 0x5ab8ff },
  haste: { name: 'Shrine of Haste', line: 'You run and strike faster, and skills return sooner', self: { rush: [0.3, 12] }, color: 0xffd23f },
  mend: { name: 'Shrine of Renewal', line: 'Your wounds close', self: { renew: [0.24, 6] }, color: 0x5fe08a },
};
export const SHRINE_IDS = Object.keys(SHRINE_POWERS);
/** How near a hunter must come to take a shrine's power. */
export const SHRINE_REACH = 1.7;
/**
 * The first shrine stirs a while after the gates open. It takes a few seconds to wake, in sight of everybody, and
 * then burns until somebody takes it or it goes cold; the next is always the one on the other side.
 */
export const SHRINE_FIRST_MS = 10_000;
export const SHRINE_WAKE_MS = 5_000;
export const SHRINE_BURNS_MS = 22_000;
export const SHRINE_REST_MS = 13_000;

/* ------------------------------------------------ what a hunter is under ------------------------------------------------ */

/**
 * What can be on a fighter, as World 1 tells it (pvp_state): the words for it, and whether it is good to have. The
 * order is the order they are shown in.
 */
export const ARENA_STATES = {
  stun: { name: 'Stunned', good: false },
  slow: { name: 'Slowed', good: false },
  mark: { name: 'Marked', good: false },
  burn: { name: 'Burning', good: false },
  poison: { name: 'Poisoned', good: false },
  bleed: { name: 'Bleeding', good: false },
  edge: { name: 'Opening', good: true },
  might: { name: 'Might', good: true },
  guard: { name: 'Warded', good: true },
  rush: { name: 'Haste', good: true },
  renew: { name: 'Renewal', good: true },
  iron: { name: 'Iron', good: true },
  hide: { name: 'Hidden', good: true },
  dance: { name: 'Hidden', good: true },
  swift: { name: 'Flurry', good: true },
  haste: { name: 'Sprint', good: true },
  thorns: { name: 'Thorns', good: true },
  drink: { name: 'Mending', good: true },
  venom: { name: 'Venom', good: true },
};
