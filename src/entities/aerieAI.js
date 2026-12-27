import * as skyrend from './skyrendAI.js';
import * as fledglingAI from './stormfledglingAI.js';
import * as fledglingLook from './stormfledgling.js';
import { buildSkyrend } from './skyrendModel.js';

/** The Thunderhold Aerie: Skyrend, the Tempest Gryphon, and the Stormfledglings that roost in the chalk galleries. */
const stormfledgling = { ...fledglingAI, animate: fledglingLook.animate, dead: fledglingLook.dead };
const BY_TYPE = { skyrend, stormfledgling };

export const TYPES = new Set(['skyrend', 'stormfledgling']);
export const DEFS = {
  // Level 400: above Velthra (hp 5400, dmg 17). Heavy, but it pounces.
  skyrend: { name: 'Skyrend, the Tempest Gryphon', hp: 5600, radius: 3.2, speed: 3.0, dmg: 18, gold: [2600, 3700], aggro: 30, build: buildSkyrend },
  // Level 190 guards.
  stormfledgling: { name: 'Stormfledgling', hp: 640, radius: 0.95, speed: 4.4, dmg: 9, gold: [140, 220], aggro: 14, build: fledglingLook.buildStormfledgling },
};
export const FX = { skyrend: skyrend.FX, stormfledgling: stormfledgling.FX };

export const busy = (m) => BY_TYPE[m.type].busy(m);
export const holdsWarn = (m) => BY_TYPE[m.type].holdsWarn(m);
export const think = (m, dt, c) => BY_TYPE[m.type].think(m, dt, c);
export const animate = (m, dt, ctx) => BY_TYPE[m.type].animate(m, dt, ctx);
export const dead = (m, dt, c) => BY_TYPE[m.type].dead(m, dt, c);
export const gone = (m) => BY_TYPE[m.type].gone?.(m);
