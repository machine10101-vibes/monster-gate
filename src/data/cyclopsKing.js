/**
 * Urgoth, the Cyclops King, in the Titan's Fold under Oneye Mesa (CAS_DENS.titanfold in
 * src/data/casindoraDens.js), and his herd of one-eyed giants: the fold's rolled stones and herds, the giants'
 * sizes and colours, and the King's attacks. Shared by the client (models, windups, solo brain, the stones) and
 * the World 1 server, which runs him.
 */
import { CAS_DENS } from './casindoraDens.js';
import { bossKit, denKit } from './areaBoss.js';

export const TITAN_FOLD = CAS_DENS.titanfold;

/** A giant is sculpted on the swordsman's skeleton (src/entities/giantModel.js); each stands this large. */
export const CYCLOPS_BRUTE_SCALE = 2.3;
export const CYCLOPS_HURLER_SCALE = 2.15;
export const HERDMASTER_SCALE = 3.0;
export const STONESEER_SCALE = 2.9;
export const CYCLOPS_KING_SCALE = 4.2;

/** How many seconds after the last of a herd falls before they all stand again. */
export const FOLD_CREW_RESPAWN = TITAN_FOLD.delay;

/** The King keeps to the middle of his cave, clear of his seat and of the tarn behind it. */
export const FOLD = denKit(TITAN_FOLD, 'cyclopsking', [
  [1, 'fold', 'larder', 4.0],
  [2, 'larder', 'rockery', 4.0],
  [3, 'rockery', 'hearth', 4.2],
], { room: 'hearth', dz: 4, r: 19 });
export const FOLD_GATES = FOLD.gates;
export const CYCLOPS_KING_RING = FOLD.ring;
export const CYCLOPS_KING_ID = FOLD.bossId;
export const inTitanFold = FOLD.inside;
/** The King's seat stands at the north end of his cave, facing the way in, with the great hearth before it. Local cells. */
const HEARTH = FOLD.room('hearth');
export const KING_SEAT = { x: HEARTH.x, z: HEARTH.z - 20, h: HEARTH.h };

/** Colours for the giants and their effects: sun-browned hide, bone, the stone of the mesa and the King's eye. */
export const OGRE = {
  skin: 0xb98a5e,
  skinHi: 0xd6a878,
  skinDeep: 0x8a6240,
  hide: 0x5a4028,
  bone: 0xe6dcc2,
  rock: 0x7c6a56,
  rockHi: 0xb09a80,
  rockDeep: 0x4a3c30,
  dust: 0xc8b08a,
  eye: 0xffc83a,
  eyeHi: 0xfff2b0,
  eyeDeep: 0xd8741a,
  blood: 0x8a1c14,
};

/**
 *  - clubfall:  the tree he carries comes over his head and down on the ground two strides in front of him: a
 *               circle there (`r` round a point `off` ahead). Behind him and at his very feet is safe.
 *  - clubsweep: the tree goes round in a flat arc before him: a broad band across his front. Behind him is safe.
 *  - charge:    he puts his head down and runs a line. Only at hunters some way off; it carries him forward
 *               (never out of the ground he keeps to).
 *  - rockthrow: he tears a boulder out of the floor and throws it: a circle far out in front of him. Only at
 *               hunters some way off.
 *  - stomp:     he stamps, and the floor heaves in a ring from `r0` to `r`. Right beside him is safe.
 *  - gaze:      enraged only. His eye burns, and a beam of it goes down the cave in one long line.
 *
 * Below half health he is enraged: windups are shorter and he barely pauses between attacks.
 */
export const CYCLOPS_KING_SKILLS = {
  clubfall: { shape: 'blast', off: 6.4, r: 5.2, dmg: 17, knock: 13, wind: 0.95, strike: 0.55, range: 10.5 },
  clubsweep: { shape: 'line', w: 14, l: 8.4, dmg: 14, knock: 15, wind: 0.85, strike: 0.6, range: 7.6 },
  charge: { shape: 'line', w: 5, l: 17, dmg: 16, knock: 17, wind: 1.0, strike: 0.6, range: 16, min: 9, lunge: 12 },
  rockthrow: { shape: 'blast', off: 15, r: 5.4, dmg: 15, knock: 12, wind: 1.2, strike: 0.6, range: 19.5, min: 11 },
  stomp: { shape: 'ring', r0: 5, r: 13, dmg: 14, knock: 13, wind: 1.25, strike: 0.7, range: 12.5, min: 4.5 },
  gaze: { shape: 'line', w: 4.4, l: 26, dmg: 19, knock: 10, wind: 1.35, strike: 0.9, range: 24, rage: true },
};

/** Seconds between attacks, calm and enraged. */
export const CYCLOPS_KING_COOLDOWN = { calm: [1.5, 2.3], enraged: [0.7, 1.2] };
/** Windups are this much shorter when enraged. */
export const CYCLOPS_KING_RAGE = 1.3;

export const CYCLOPS_KING = bossKit(CYCLOPS_KING_SKILLS);
export const CYCLOPS_KING_STATES = CYCLOPS_KING.states;
export const CYCLOPS_KING_LUNGE = CYCLOPS_KING.lunge;
export const pickCyclopsKingSkill = CYCLOPS_KING.pick;
export const cyclopsKingSkillHits = CYCLOPS_KING.hits;

/**
 * The One-Eyed Hurler's boulder and the Stone-Seer's. World 1 runs them on the fel bolt's clock
 * (src/data/orcWarband.js), so the server's one ranged brain serves them too; these are the marks a screen draws.
 */
export const HURLED_ROCK = { markWidth: 1.8, markLength: 10 };
