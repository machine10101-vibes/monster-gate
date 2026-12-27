/**
 * Ankharet, the Great Sphinx, in the Tomb of Riddles under the Buried Sphinx on Casindora's southern dunes
 * (CAS_DENS.riddletomb in src/data/casindoraDens.js), and the tomb's dead guard: the stone doors that shut the halls
 * and their watches, the guard's sizes and colours, and the Sphinx's attacks. Shared by the client (models, windups,
 * solo brain, the doors) and the World 1 server, which runs her.
 */
import { CAS_DENS } from './casindoraDens.js';
import { bossKit, denKit } from './areaBoss.js';

export const RIDDLETOMB = CAS_DENS.riddletomb;

/** A Jackal is sculpted in src/entities/tombJackalForm.js, an Embalmer in src/entities/embalmerForm.js, the Vizier in src/entities/sunVizierForm.js; the Sphinx has a beast's body of her own. */
export const TOMB_JACKAL_SCALE = 2.0;
export const EMBALMER_SCALE = 1.85;
export const SUN_VIZIER_SCALE = 2.7;
export const GREAT_SPHINX_SCALE = 2.5;

/** How many seconds after the last of a watch falls before they all stand again. */
export const TOMB_CREW_RESPAWN = RIDDLETOMB.delay;

/** The Sphinx keeps to the middle of her hall, clear of her dais and of the moon pool behind it. */
export const TOMB = denKit(RIDDLETOMB, 'greatsphinx', [
  [1, 'court', 'pillars', 4.0],
  [2, 'pillars', 'scales', 4.0],
  [3, 'scales', 'sanctum', 4.2],
], { room: 'sanctum', dz: 4, r: 18 });
export const TOMB_GATES = TOMB.gates;
export const GREAT_SPHINX_RING = TOMB.ring;
export const GREAT_SPHINX_ID = TOMB.bossId;
export const inRiddleTomb = TOMB.inside;
/** The dais the Sphinx lies on when nobody has come to answer her, at the north end of the hall. Local cells. */
const HALL = TOMB.room('sanctum');
export const SPHINX_DAIS = { x: HALL.x, z: HALL.z - 18, h: HALL.h };

/** Colours for the tomb's guard and their effects: gold, lapis, turquoise, sandstone, linen and the sun. */
export const SUN = {
  sun: 0xffc84a,
  sunHi: 0xfff0b0,
  sunDeep: 0xc07a18,
  white: 0xfffae0,
  gold: 0xe2a630,
  goldDeep: 0x8a5c18,
  lapis: 0x2348a8,
  lapisDeep: 0x122456,
  turquoise: 0x2ec4b4,
  carnelian: 0xc04a2a,
  sand: 0xd6b27a,
  sandDeep: 0x9a7444,
  fur: 0xd29a52,
  furDeep: 0x8a5a2c,
  linen: 0xdccfae,
  linenDeep: 0x9c8a66,
  jackal: 0x1e1c26,
  bone: 0xe8dcc0,
};

/**
 *  - pawfall:     she rears a forepaw and brings it down in front of her: a circle there (`r` round a point `off`
 *                 ahead). Behind her and under her chest is safe.
 *  - clawrend:    both forepaws rake across: a broad band across her front.
 *  - pounce:      she gathers herself and springs, in a line. Only at hunters some way off; it carries her forward
 *                 (never out of the ground she keeps to).
 *  - obeliskfall: she looks up, and an obelisk comes down out of the dark: a circle far out in front of her. Only at
 *                 hunters some way off.
 *  - sunstamp:    her wings open and the light goes out from under her in a ring from `r0` to `r`. Right beside her is
 *                 safe.
 *  - sungaze:     enraged only. Her eyes open on the sun behind them: a beam down the hall and one `spread` to
 *                 either side.
 *
 * Below half health she is enraged: windups are shorter and she barely pauses between attacks.
 */
export const GREAT_SPHINX_SKILLS = {
  pawfall: { shape: 'blast', off: 7.4, r: 5.4, dmg: 18, knock: 12, wind: 0.9, strike: 0.5, range: 11.5 },
  clawrend: { shape: 'line', w: 14.5, l: 9.6, dmg: 15, knock: 14, wind: 0.8, strike: 0.55, range: 8.8 },
  pounce: { shape: 'line', w: 6, l: 18, dmg: 18, knock: 16, wind: 1.0, strike: 0.6, range: 17, min: 9.5, lunge: 13 },
  obeliskfall: { shape: 'blast', off: 15.5, r: 5.6, dmg: 17, knock: 12, wind: 1.25, strike: 0.6, range: 20, min: 11 },
  sunstamp: { shape: 'ring', r0: 5.6, r: 13.8, dmg: 15, knock: 13, wind: 1.25, strike: 0.7, range: 13.4, min: 5 },
  sungaze: { shape: 'fan', w: 3.4, l: 21, spread: 0.5, dmg: 20, knock: 11, wind: 1.35, strike: 0.95, range: 19, rage: true },
};

/** Seconds between attacks, calm and enraged. */
export const GREAT_SPHINX_COOLDOWN = { calm: [1.4, 2.2], enraged: [0.65, 1.15] };
/** Windups are this much shorter when enraged. */
export const GREAT_SPHINX_RAGE = 1.3;

export const GREAT_SPHINX = bossKit(GREAT_SPHINX_SKILLS);
export const GREAT_SPHINX_STATES = GREAT_SPHINX.states;
export const GREAT_SPHINX_LUNGE = GREAT_SPHINX.lunge;
export const pickGreatSphinxSkill = GREAT_SPHINX.pick;
export const greatSphinxSkillHits = GREAT_SPHINX.hits;

/**
 * The Embalmer's scarab swarm and the Sun-Vizier's lance of light. World 1 runs them on the fel bolt's clock
 * (src/data/orcWarband.js), so the server's one ranged brain serves them too; these are the marks a screen draws.
 */
export const TOMB_BOLT = { markWidth: 1.4, markLength: 10 };
