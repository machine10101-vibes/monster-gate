import { buildTimberWolf } from './wolfModel.js';
import * as timberwolf from './wolfAI.js';

/** Northern Forest beasts: the Timberfang Wolf, a pack hunter of the six forest tiles north of the Arctic. */
const BY_TYPE = { timberwolf };

export const TYPES = new Set(['timberwolf']);
export const DEFS = {
  // Level 8: between the jungle beasts (6) and the Snow Yeti (9). Fragile alone, dangerous as a pack.
  timberwolf: { name: 'Timberfang Wolf', hp: 80, radius: 0.75, speed: 5.0, dmg: 4, gold: [18, 32], aggro: 16, build: buildTimberWolf },
};
export const FX = { timberwolf: timberwolf.FX };

export const busy = (m) => BY_TYPE[m.type].busy(m);
export const holdsWarn = (m) => BY_TYPE[m.type].holdsWarn(m);
export const think = (m, dt, c) => BY_TYPE[m.type].think(m, dt, c);
export const animate = (m, dt, ctx) => BY_TYPE[m.type].animate(m, dt, ctx);
export const dead = (m, dt, ctx) => BY_TYPE[m.type].dead(m, dt, ctx);
