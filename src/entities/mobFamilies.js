import { ratFamily } from './giantRat.js';
import * as beasts from './beastAI.js';
import * as pirates from './pirateAI.js';
import * as desert from './desertAI.js';
import * as forest from './forestAI.js';
import * as farm from './farmAI.js';
import * as grandiose from './grandioseAI.js';
import * as hollow from './hollowAI.js';
import * as barrow from './barrowAI.js';
import * as belfry from './belfryAI.js';
import * as briar from './briarAI.js';
import * as aerie from './aerieAI.js';
import * as fen from './quagmawFenAI.js';
import * as sheaf from './grimthreshFamily.js';
import * as basin from './sobekarFamily.js';
import * as cove from './pirateKingAI.js';
import * as court from './darkPrinceAI.js';
import * as delve from './blackRockAI.js';
import * as fold from './cyclopsKingAI.js';
import * as emberdeep from './magmaLordAI.js';
import * as hellmaw from './pitTyrantAI.js';
import * as tomb from './greatSphinxAI.js';
import * as demons from './demonAI.js';
import * as thrones from './throneAI.js';
import * as lords from './throneLordAI.js';
import * as great from './greatBossAI.js';
import { GRAND_FAMILIES } from './grand/index.js';

/**
 * Jungle and shipyard monsters live in their own modules. Each family exports:
 *   TYPES        Set of monster type ids
 *   DEFS         { type: { name, hp, radius, speed, dmg, gold: [lo, hi], aggro, build } }
 *   FX           { type: { spark, burst, death, tele, accel, knock, stun, plateY, deathDur, heavy, rage, rageText, slowmo, lift } }
 *   busy(m)      true while a hit must not stagger it
 *   holdsWarn(m) true while its telegraph should stay on screen
 *   think(m, dt, c) -> [mvx, mvz]
 *   animate(m, dt, ctx) -> { rootY, rootX }
 *   dead(m, dt, ctx)
 */
export const FAMILIES = [ratFamily, beasts, pirates, desert, forest, farm, grandiose, hollow, barrow, belfry, briar, aerie, fen, sheaf, demons, basin, cove, court, delve, fold, emberdeep, thrones, lords, hellmaw, tomb, great, ...GRAND_FAMILIES];

export const FAMILY_BY_TYPE = new Map();
export const FAMILY_DEFS = {};
for (const f of FAMILIES) {
  for (const t of f.TYPES) FAMILY_BY_TYPE.set(t, f);
  Object.assign(FAMILY_DEFS, f.DEFS);
}

export const familyOf = (type) => FAMILY_BY_TYPE.get(type) || null;
export const familyFx = (type) => FAMILY_BY_TYPE.get(type)?.FX[type] || null;
