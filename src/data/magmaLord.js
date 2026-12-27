/**
 * Kharzul, the Magma Lord, in the Emberdeep under the caldera at Cindereye Camp (CAS_DENS.emberdeep in
 * src/data/casindoraDens.js), and his cinderkin: the deep's curtains of fire and hosts, the cinderkin's sizes and
 * colours, and the Magma Lord's attacks. Shared by the client (models, windups, solo brain, the curtains) and the
 * World 1 server, which runs him.
 */
import { CAS_DENS } from './casindoraDens.js';
import { bossKit, denKit } from './areaBoss.js';

export const EMBERDEEP = CAS_DENS.emberdeep;

/** How large each of the cinderkin stands (their bodies are src/entities/cinderThrallForm.js and the rest of that kin). */
export const CINDER_THRALL_SCALE = 2.0;
export const EMBER_CASTER_SCALE = 1.85;
export const FURNACE_WARDEN_SCALE = 2.9;
export const FLAMECALLER_SCALE = 2.6;
export const MAGMA_LORD_SCALE = 4.4;

/** How many seconds after the last of a host falls before they all stand again. */
export const EMBER_CREW_RESPAWN = EMBERDEEP.delay;

/** The Magma Lord keeps to the middle of his hall, clear of his altar and of the burning sea behind it. */
export const DEEP = denKit(EMBERDEEP, 'magmalord', [
  [1, 'gallery', 'falls', 4.0],
  [2, 'falls', 'vault', 4.0],
  [3, 'vault', 'heart', 4.2],
], { room: 'heart', dz: 4, r: 19 });
export const EMBER_GATES = DEEP.gates;
export const MAGMA_LORD_RING = DEEP.ring;
export const MAGMA_LORD_ID = DEEP.bossId;
export const inEmberdeep = DEEP.inside;
/** The Crucible, a ring of standing basalt with the mountain's fire welling in it, at the north end of the hall. Local cells. */
const HEART = DEEP.room('heart');
export const CRUCIBLE = { x: HEART.x, z: HEART.z - 20, h: HEART.h };

/** Colours for the cinderkin and their effects: molten rock, the black crust over it, and ash. */
export const MAGMA = {
  fire: 0xff6a12,
  fireHi: 0xffd66a,
  fireDeep: 0xc42a06,
  white: 0xfff4c8,
  crust: 0x2a2224,
  crustHi: 0x54474a,
  crustDeep: 0x120e10,
  ash: 0x6a6266,
  gold: 0xe8a020,
  smoke: 0x1c1618,
};

/**
 *  - maulfall:  the maul comes over his head and down on the ground two strides in front of him: a circle there
 *               (`r` round a point `off` ahead). Behind him and at his very feet is safe.
 *  - lavasweep: the maul goes round in a flat arc before him, trailing fire: a broad band across his front.
 *  - surge:     he goes down the hall like a flow of lava, in a line. Only at hunters some way off; it carries him
 *               forward (never out of the ground he keeps to).
 *  - meteor:    he scoops a ball of molten rock out of the floor and throws it: a circle far out in front of him.
 *               Only at hunters some way off.
 *  - eruption:  he strikes the floor and fire bursts up in a ring from `r0` to `r`. Right beside him is safe.
 *  - firestorm: enraged only. Three rivers of fire run out from him, one straight ahead and one `spread` to
 *               either side.
 *
 * Below half health he is enraged: windups are shorter and he barely pauses between attacks.
 */
export const MAGMA_LORD_SKILLS = {
  maulfall: { shape: 'blast', off: 6.6, r: 5.4, dmg: 18, knock: 13, wind: 0.95, strike: 0.55, range: 11 },
  lavasweep: { shape: 'line', w: 14.5, l: 8.8, dmg: 15, knock: 15, wind: 0.85, strike: 0.6, range: 8 },
  surge: { shape: 'line', w: 5.2, l: 17, dmg: 17, knock: 16, wind: 1.0, strike: 0.6, range: 16, min: 9, lunge: 12 },
  meteor: { shape: 'blast', off: 15.5, r: 5.6, dmg: 16, knock: 12, wind: 1.2, strike: 0.6, range: 20, min: 11 },
  eruption: { shape: 'ring', r0: 5.2, r: 13.5, dmg: 15, knock: 13, wind: 1.25, strike: 0.7, range: 13, min: 4.6 },
  firestorm: { shape: 'fan', w: 3.4, l: 21, spread: 0.5, dmg: 20, knock: 12, wind: 1.35, strike: 0.9, range: 19, rage: true },
};

/** Seconds between attacks, calm and enraged. */
export const MAGMA_LORD_COOLDOWN = { calm: [1.4, 2.2], enraged: [0.65, 1.15] };
/** Windups are this much shorter when enraged. */
export const MAGMA_LORD_RAGE = 1.3;

export const MAGMA_LORD = bossKit(MAGMA_LORD_SKILLS);
export const MAGMA_LORD_STATES = MAGMA_LORD.states;
export const MAGMA_LORD_LUNGE = MAGMA_LORD.lunge;
export const pickMagmaLordSkill = MAGMA_LORD.pick;
export const magmaLordSkillHits = MAGMA_LORD.hits;

/**
 * The Ember Caster's bolt of fire and the Flamecaller's. World 1 runs them on the fel bolt's clock
 * (src/data/orcWarband.js), so the server's one ranged brain serves them too; these are the marks a screen draws.
 */
export const EMBER_BOLT = { markWidth: 1.4, markLength: 10 };
