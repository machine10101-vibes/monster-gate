/**
 * The lords of the two throne instances (src/data/throneHalls.js) and the knights sworn to them: how large each
 * stands, their colours, the bolts their casters throw and the lords' attacks. Shared by the client (models, windups,
 * the solo brain) and the World 1 server, which runs them.
 *
 *   The Holy Juggernaut   leader of the Holy Knights, before the Dawn Throne in Dawnspire
 *   The Shadow King       leader of the Demon Knights, before the Shadow Throne in Hellspire
 */
import { bossKit } from './areaBoss.js';
import { DAWN_THRONE, HELL_THRONE } from './throneHalls.js';

/** The holy side's knights and the demon side's. The Keep Warden (src/data/knights.js) belongs to neither. */
export const DAWN_GUARDS = ['holythroneguard', 'holylightbearer', 'dawnmarshal'];
export const HELL_GUARDS = ['demonthroneguard', 'demonhellcaster', 'hellmarshal'];
export const THRONE_GUARDS = [...DAWN_GUARDS, ...HELL_GUARDS];
/** Those who stand off and throw a bolt down a marked line, on the fel bolt's clock (src/data/orcWarband.js). */
export const THRONE_CASTERS = ['holylightbearer', 'demonhellcaster'];
export const THRONE_LORDS = ['holyjuggernaut', 'shadowking'];

/** How large each stands beside the knights of the keeps' own watch (1). */
export const THRONE_SCALE = {
  holythroneguard: 1.06, holylightbearer: 1.0, dawnmarshal: 1.3, holyjuggernaut: 1.9,
  demonthroneguard: 1.06, demonhellcaster: 1.0, hellmarshal: 1.3, shadowking: 1.9,
};

/** The mark a screen draws for each caster's bolt. */
export const LIGHT_BOLT = { markWidth: 1.4, markLength: 10 };
export const HELL_BOLT = { markWidth: 1.4, markLength: 10 };

/** The light of the Dawn Throne: white-gold fire and the blue of Dawnspire's glass. */
export const DAWN = {
  white: 0xfffef2,
  gold: 0xffd66a,
  goldDeep: 0xe0962a,
  blue: 0x6fb8ff,
  blueDeep: 0x2a6ae0,
  marble: 0xe4e6ea,
  marbleLo: 0xa8aeba,
  dust: 0xd8d2c2,
};

/** The Shadow King's: living shadow lit violet from within, and the red of Hellspire's lava. */
export const SHADE = {
  violet: 0xa04aff,
  violetHi: 0xe0b8ff,
  violetDeep: 0x4a1a96,
  red: 0xff3a1a,
  shadow: 0x16101e,
  shadowHi: 0x3a2c4e,
  shadowDeep: 0x07050c,
  dust: 0x4c4458,
};

/**
 * The Holy Juggernaut's attacks (shapes in src/data/areaBoss.js):
 *  - judgment:   the maul comes over his head and down in front of him in a blast of light. Behind him is safe.
 *  - dawnsweep:  the maul goes round in a flat arc: a broad band across his front.
 *  - crusade:    he lowers his shoulder and runs a line down the basilica. Only at hunters some way off.
 *  - smite:      he lifts the maul and a pillar of light falls far out in front of him. Only at hunters some way off.
 *  - consecrate: he drives the maul's foot into the floor and holy fire runs out in a ring. Right beside him is safe.
 *  - dawnfall:   enraged only. Three beams of the dawn run out from him, one ahead and one `spread` to either side.
 */
export const HOLY_JUGGERNAUT_SKILLS = {
  judgment: { shape: 'blast', off: 5.4, r: 4.6, dmg: 11, knock: 12, wind: 0.95, strike: 0.55, range: 9 },
  dawnsweep: { shape: 'line', w: 12.5, l: 7.6, dmg: 9, knock: 14, wind: 0.85, strike: 0.6, range: 7 },
  crusade: { shape: 'line', w: 4.8, l: 15, dmg: 10, knock: 15, wind: 1.0, strike: 0.6, range: 14, min: 8, lunge: 10 },
  smite: { shape: 'blast', off: 13, r: 4.8, dmg: 10, knock: 9, wind: 1.2, strike: 0.6, range: 18, min: 9 },
  consecrate: { shape: 'ring', r0: 4.6, r: 11.5, dmg: 9, knock: 11, wind: 1.2, strike: 0.7, range: 11, min: 4 },
  dawnfall: { shape: 'fan', w: 3.2, l: 19, spread: 0.52, dmg: 12, knock: 10, wind: 1.35, strike: 0.9, range: 17, rage: true },
};

/**
 * The Shadow King's:
 *  - reaping:    the greatsword goes round in a flat arc: a broad band across his front.
 *  - execution:  the sword comes straight down and the floor splits along a narrow line ahead of him.
 *  - shadowstep: he comes apart into shadow and goes down the hall in a line. Only at hunters some way off.
 *  - grasp:      claws of shadow come up out of the floor far in front of him. Only at hunters some way off.
 *  - dread:      a wave of shadow runs out from him in a ring. Right beside him is safe.
 *  - eclipse:    the light goes out all round him, and what stands there is struck. Step away from him.
 *  - nightfall:  enraged only. Three rifts of shadow run out from him, one ahead and one `spread` to either side.
 */
export const SHADOW_KING_SKILLS = {
  reaping: { shape: 'line', w: 13, l: 7.8, dmg: 10, knock: 13, wind: 0.8, strike: 0.6, range: 7 },
  execution: { shape: 'line', w: 3.8, l: 11.5, dmg: 13, knock: 10, wind: 0.95, strike: 0.55, range: 10 },
  shadowstep: { shape: 'line', w: 4.6, l: 16, dmg: 11, knock: 12, wind: 0.95, strike: 0.55, range: 15, min: 8, lunge: 11 },
  grasp: { shape: 'blast', off: 13, r: 5, dmg: 11, knock: 6, wind: 1.15, strike: 0.6, range: 18, min: 9 },
  dread: { shape: 'ring', r0: 4.6, r: 12, dmg: 10, knock: 12, wind: 1.2, strike: 0.7, range: 11.5, min: 4 },
  eclipse: { shape: 'blast', off: 0, r: 7.5, dmg: 11, knock: 15, wind: 1.35, strike: 0.6, range: 6.5 },
  nightfall: { shape: 'fan', w: 3.4, l: 20, spread: 0.5, dmg: 13, knock: 10, wind: 1.35, strike: 0.9, range: 18, rage: true },
};

/** Seconds between attacks, calm and enraged, and how much shorter an enraged windup is. */
export const THRONE_COOLDOWN = { calm: [1.5, 2.3], enraged: [0.7, 1.2] };
export const THRONE_RAGE = 1.3;

export const HOLY_JUGGERNAUT = bossKit(HOLY_JUGGERNAUT_SKILLS);
export const SHADOW_KING = bossKit(SHADOW_KING_SKILLS);

/** What the World 1 server needs to run each lord (server/world.js tickAreaBoss), by monster type. */
export const THRONE_KITS = {
  holyjuggernaut: { skills: HOLY_JUGGERNAUT_SKILLS, cooldown: THRONE_COOLDOWN, rage: THRONE_RAGE, hits: HOLY_JUGGERNAUT.hits, pick: HOLY_JUGGERNAUT.pick, ring: DAWN_THRONE.ring, speed: 3.1, lunge: HOLY_JUGGERNAUT.lunge },
  shadowking: { skills: SHADOW_KING_SKILLS, cooldown: THRONE_COOLDOWN, rage: THRONE_RAGE, hits: SHADOW_KING.hits, pick: SHADOW_KING.pick, ring: HELL_THRONE.ring, speed: 3.4, lunge: SHADOW_KING.lunge },
};
/** Every server state the two lords' attacks use. */
export const THRONE_STATES = new Set([...HOLY_JUGGERNAUT.states, ...SHADOW_KING.states]);
