import * as morrowgauntAI from './morrowgauntAI.js';
import * as gloamhoundAI from './gloamhoundAI.js';
import { animate as runHound, buildGloamhound, dead as fallHound } from './gloamhound.js';
import { animate as runStag, buildMorrowgaunt, dead as fallStag } from './morrowgaunt.js';

/** The Antlered Barrow: Morrowgaunt, the Barrow Stag, and the Gloamhounds that run the passage grave to it. */
const gloamhound = { ...gloamhoundAI, animate: runHound, dead: fallHound };
const morrowgaunt = { ...morrowgauntAI, animate: runStag, dead: fallStag };
const BY_TYPE = { morrowgaunt, gloamhound };

export const TYPES = new Set(['morrowgaunt', 'gloamhound']);
export const DEFS = {
  // Level 360: above Varkarn (hp 4800, dmg 16). Five area attacks; enraged below half health.
  morrowgaunt: { name: 'Morrowgaunt, the Barrow Stag', hp: 5200, radius: 3.4, speed: 2.8, dmg: 17, gold: [2400, 3500], aggro: 32, build: buildMorrowgaunt },
  // Level 170 pack hunters.
  gloamhound: { name: 'Gloamhound', hp: 600, radius: 1.0, speed: 5.0, dmg: 9, gold: [130, 200], aggro: 16, build: buildGloamhound },
};
export const FX = { morrowgaunt: morrowgaunt.FX, gloamhound: gloamhound.FX };

export const busy = (m) => BY_TYPE[m.type].busy(m);
export const holdsWarn = (m) => BY_TYPE[m.type].holdsWarn(m);
export const think = (m, dt, c) => BY_TYPE[m.type].think(m, dt, c);
export const animate = (m, dt, ctx) => BY_TYPE[m.type].animate(m, dt, ctx);
export const dead = (m, dt, c) => BY_TYPE[m.type].dead(m, dt, c);
export const gone = (m) => BY_TYPE[m.type].gone?.(m);
