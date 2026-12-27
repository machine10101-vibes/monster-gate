import * as grimthreshAI from './grimthreshAI.js';
import * as grimthreshLook from './grimthresh.js';
import * as strawlingAI from './strawlingAI.js';
import * as strawlingLook from './strawling.js';

/** The Last Sheaf: Grimthresh, the Wicker Harvester, and the Strawlings that stand on the threshing floors before him. */
const grimthresh = { ...grimthreshAI, animate: grimthreshLook.animate, dead: grimthreshLook.dead };
const strawling = { ...strawlingAI, animate: strawlingLook.animate, dead: strawlingLook.dead };
const BY_TYPE = { grimthresh, strawling };

export const TYPES = new Set(['grimthresh', 'strawling']);
export const DEFS = {
  // Level 440: above Velthra (hp 5400, dmg 17). Slow, but his reach is enormous.
  grimthresh: { name: 'Grimthresh, the Wicker Harvester', hp: 6000, radius: 3.2, speed: 2.5, dmg: 19, gold: [2700, 3900], aggro: 30, build: () => grimthreshLook.buildGrimthresh() },
  // Level 210 guards.
  strawling: { name: 'Strawling', hp: 720, radius: 0.9, speed: 4.4, dmg: 9, gold: [150, 240], aggro: 14, build: () => strawlingLook.buildStrawling() },
};
export const FX = { grimthresh: grimthresh.FX, strawling: strawling.FX };

export const busy = (m) => BY_TYPE[m.type].busy(m);
export const holdsWarn = (m) => BY_TYPE[m.type].holdsWarn(m);
export const think = (m, dt, c) => BY_TYPE[m.type].think(m, dt, c);
export const animate = (m, dt, ctx) => BY_TYPE[m.type].animate(m, dt, ctx);
export const dead = (m, dt, c) => BY_TYPE[m.type].dead(m, dt, c);
export const gone = (m) => BY_TYPE[m.type].gone?.(m);
