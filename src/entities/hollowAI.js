import * as varkarnAI from './varkarnAI.js';
import * as boss from './varkarn.js';
import * as beetleAI from './tuskbeetleAI.js';
import * as beetle from './tuskBeetle.js';

/** The Ironhide Hollow: Varkarn the Unbreakable and the Tusk Beetles that guard the way to it. Each thinks in one file and moves in another. */
const varkarn = { ...varkarnAI, animate: boss.animate, dead: boss.dead };
const tuskbeetle = { ...beetleAI, animate: beetle.animate, dead: beetle.dead };
const BY_TYPE = { varkarn, tuskbeetle };

export const TYPES = new Set(['varkarn', 'tuskbeetle']);
export const DEFS = {
  // Level 340: above Grandiose (hp 4200, dmg 17). Slow, huge, and its plates regrow if it is left alone.
  varkarn: { name: 'Varkarn the Unbreakable', hp: 4800, radius: 3.4, speed: 2.6, dmg: 16, gold: [2200, 3200], aggro: 30, build: boss.buildVarkarn },
  // Level 160 guards.
  tuskbeetle: { name: 'Tusk Beetle', hp: 560, radius: 1.1, speed: 4.0, dmg: 8, gold: [120, 190], aggro: 14, build: beetle.buildTuskBeetle },
};
export const FX = { varkarn: varkarn.FX, tuskbeetle: tuskbeetle.FX };

export const busy = (m) => BY_TYPE[m.type].busy(m);
export const holdsWarn = (m) => BY_TYPE[m.type].holdsWarn(m);
export const think = (m, dt, c) => BY_TYPE[m.type].think(m, dt, c);
export const animate = (m, dt, ctx) => BY_TYPE[m.type].animate(m, dt, ctx);
export const dead = (m, dt, c) => BY_TYPE[m.type].dead(m, dt, c);
