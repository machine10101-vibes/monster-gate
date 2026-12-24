/**
 * Malzagoth, the Pit Tyrant, in the Hellmaw under the Broken Seal in Casindora's ash country (CAS_DENS.hellmaw in
 * src/data/casindoraDens.js), and his host: the jaws that shut the halls and their hosts, the demons' sizes and
 * colours, and the Tyrant's attacks. Shared by the client (models, windups, solo brain, the jaws) and the World 1
 * server, which runs him.
 */
import { CAS_DENS } from './casindoraDens.js';
import { bossKit, denKit } from './areaBoss.js';

export const HELLMAW = CAS_DENS.hellmaw;

/** The demons are sculpted on the swordsman's skeleton (src/entities/hellModel.js); each stands this large. */
export const HELL_BRUTE_SCALE = 2.15;
export const HELL_CALLER_SCALE = 1.9;
export const CHAIN_WARDEN_SCALE = 3.0;
export const PIT_TYRANT_SCALE = 4.9;

/** How many seconds after the last of a host falls before they all stand again. */
export const HELL_CREW_RESPAWN = HELLMAW.delay;

/** The Tyrant keeps to the middle of his hall, clear of the throne and of the burning mere behind it. */
export const PIT = denKit(HELLMAW, 'pittyrant', [
  [1, 'chains', 'nave', 4.0],
  [2, 'nave', 'gaol', 4.0],
  [3, 'gaol', 'throne', 4.2],
], { room: 'throne', dz: 4, r: 19 });
export const HELL_GATES = PIT.gates;
export const PIT_TYRANT_RING = PIT.ring;
export const PIT_TYRANT_ID = PIT.bossId;
export const inHellmaw = PIT.inside;
/** The Pit Throne, black iron and bone, at the north end of the hall. Local cells. */
const HALL = PIT.room('throne');
export const PIT_THRONE = { x: HALL.x, z: HALL.z - 20, h: HALL.h };

/** Colours for the demons and their effects: hellfire the red of blood, black horn, iron, bone and hide. */
export const HELL = {
  fire: 0xff2a3c,
  fireHi: 0xffa08a,
  fireDeep: 0x9a0a1c,
  white: 0xffe4d4,
  hide: 0x7c1a20,
  hideHi: 0xb23a34,
  hideDeep: 0x360a10,
  horn: 0x1c1618,
  hornHi: 0x5a4c4a,
  iron: 0x2a282e,
  ironHi: 0x5c5a66,
  bone: 0xd8c8a4,
  boneDeep: 0x8a7452,
  gold: 0xc08a34,
  ash: 0x4a3a3e,
  smoke: 0x1a1014,
};

/**
 *  - hellcleave: the great sword comes over his head and down two strides in front of him: a circle there (`r` round a
 *                point `off` ahead). Behind him and at his very feet is safe.
 *  - reaping:    the sword goes round in a flat arc before him: a broad band across his front.
 *  - wingrush:   his wings open and he comes down the hall behind his horns, in a line. Only at hunters some way off;
 *                it carries him forward (never out of the ground he keeps to).
 *  - doomfall:   he draws a ball of brimstone out of the air over his hand and throws it: a circle far out in front of
 *                him. Only at hunters some way off.
 *  - hoofquake:  a hoof comes down and hellfire goes out from it in a ring from `r0` to `r`. Right beside him is safe.
 *  - hellbreath: enraged only. He breathes down the hall: three tongues of hellfire, one straight ahead and one
 *                `spread` to either side.
 *
 * Below half health he is enraged: windups are shorter and he barely pauses between attacks.
 */
export const PIT_TYRANT_SKILLS = {
  hellcleave: { shape: 'blast', off: 7.0, r: 5.6, dmg: 19, knock: 13, wind: 0.95, strike: 0.55, range: 11.5 },
  reaping: { shape: 'line', w: 15, l: 9.2, dmg: 16, knock: 15, wind: 0.85, strike: 0.6, range: 8.4 },
  wingrush: { shape: 'line', w: 5.4, l: 18, dmg: 18, knock: 17, wind: 1.0, strike: 0.6, range: 17, min: 9, lunge: 13 },
  doomfall: { shape: 'blast', off: 15.5, r: 5.8, dmg: 17, knock: 12, wind: 1.2, strike: 0.6, range: 20, min: 11 },
  hoofquake: { shape: 'ring', r0: 5.4, r: 14, dmg: 16, knock: 14, wind: 1.25, strike: 0.7, range: 13.5, min: 4.8 },
  hellbreath: { shape: 'fan', w: 3.8, l: 21, spread: 0.46, dmg: 21, knock: 12, wind: 1.35, strike: 0.95, range: 19, rage: true },
};

/** Seconds between attacks, calm and enraged. */
export const PIT_TYRANT_COOLDOWN = { calm: [1.35, 2.15], enraged: [0.6, 1.1] };
/** Windups are this much shorter when enraged. */
export const PIT_TYRANT_RAGE = 1.3;

export const PIT_TYRANT = bossKit(PIT_TYRANT_SKILLS);
export const PIT_TYRANT_STATES = PIT_TYRANT.states;
export const PIT_TYRANT_LUNGE = PIT_TYRANT.lunge;
export const pickPitTyrantSkill = PIT_TYRANT.pick;
export const pitTyrantSkillHits = PIT_TYRANT.hits;

/**
 * The Hellcaller's burning skull. World 1 runs it on the fel bolt's clock (src/data/orcWarband.js), so the server's
 * one ranged brain serves them too; these are the marks a screen draws.
 */
export const HELL_BOLT = { markWidth: 1.5, markLength: 10 };
