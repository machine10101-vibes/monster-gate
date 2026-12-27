import * as quagmaw from './quagmawAI.js';
import * as boglingAI from './boglingAI.js';
import * as boglingLook from './bogling.js';
import { buildQuagmaw } from './quagmawModel.js';

/** The Drowned Fen: Quagmaw, the Mire Hydra, and the Boglings that lie in the reeds along the boardwalk to her. */
const bogling = { ...boglingAI, animate: boglingLook.animate, dead: boglingLook.dead };
const BY_TYPE = { quagmaw, bogling };

export const TYPES = new Set(['quagmaw', 'bogling']);
export const DEFS = {
  // Level 420: above Velthra (hp 5400, dmg 17). Slow on her short legs, but her necks reach far and she swims.
  quagmaw: { name: 'Quagmaw, the Mire Hydra', hp: 5800, radius: 3.3, speed: 2.6, dmg: 18, gold: [2600, 3800], aggro: 32, build: buildQuagmaw },
  // Level 200 guards.
  bogling: { name: 'Bogling', hp: 680, radius: 0.95, speed: 3.8, dmg: 9, gold: [140, 230], aggro: 15, build: boglingLook.buildBogling },
};
export const FX = { quagmaw: quagmaw.FX, bogling: bogling.FX };

export const busy = (m) => BY_TYPE[m.type].busy(m);
export const holdsWarn = (m) => BY_TYPE[m.type].holdsWarn(m);
export const think = (m, dt, c) => BY_TYPE[m.type].think(m, dt, c);
export const animate = (m, dt, ctx) => BY_TYPE[m.type].animate(m, dt, ctx);
export const dead = (m, dt, c) => BY_TYPE[m.type].dead(m, dt, c);
export const gone = (m) => BY_TYPE[m.type].gone?.(m);
