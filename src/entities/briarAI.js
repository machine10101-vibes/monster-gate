import * as velthraAI from './velthraAI.js';
import * as thornlingAI from './thornlingAI.js';
import * as thornlingLook from './thornling.js';
import * as velthraLook from './velthra.js';

/** The Briarheart Hollow: Velthra, the Briar Queen, and the Thornlings that nest along the root tunnel to her. */
const velthra = { ...velthraAI, animate: velthraLook.animate, dead: velthraLook.dead };
const thornling = { ...thornlingAI, animate: thornlingLook.animate, dead: thornlingLook.dead };
const BY_TYPE = { velthra, thornling };

export const TYPES = new Set(['velthra', 'thornling']);
export const DEFS = {
  // Level 380: above Varkarn (hp 4800, dmg 16). Quick for her size, and she leaps.
  velthra: { name: 'Velthra, the Briar Queen', hp: 5400, radius: 3.0, speed: 2.8, dmg: 17, gold: [2400, 3500], aggro: 30, build: velthraLook.buildVelthra },
  // Level 180 guards.
  thornling: { name: 'Thornling', hp: 600, radius: 0.9, speed: 4.2, dmg: 8, gold: [130, 210], aggro: 14, build: () => thornlingLook.buildThornling() },
};
export const FX = { velthra: velthra.FX, thornling: thornling.FX };

export const busy = (m) => BY_TYPE[m.type].busy(m);
export const holdsWarn = (m) => BY_TYPE[m.type].holdsWarn(m);
export const think = (m, dt, c) => BY_TYPE[m.type].think(m, dt, c);
export const animate = (m, dt, ctx) => BY_TYPE[m.type].animate(m, dt, ctx);
export const dead = (m, dt, c) => BY_TYPE[m.type].dead(m, dt, c);
