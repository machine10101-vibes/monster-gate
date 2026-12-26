import * as bellwarden from './bellwardenAI.js';
import * as scuttlerAI from './shellscuttlerAI.js';
import * as scuttler from './shellscuttler.js';
import { buildBellwarden } from './bellwardenModel.js';

/** The Sunken Belfry: Bellwarden, the Drowned Belfry, and the Shellscuttlers that line the way to it. */
const shellscuttler = { ...scuttlerAI, animate: scuttler.animate, dead: scuttler.dead };
const BY_TYPE = { bellwarden, shellscuttler };

export const TYPES = new Set(['bellwarden', 'shellscuttler']);
export const DEFS = {
  // Level 380: above Varkarn (hp 4800, dmg 16). Heavy and slow on its feet, but it lunges and its toll reaches far.
  bellwarden: { name: 'Bellwarden, the Drowned Belfry', hp: 5400, radius: 3.6, speed: 2.4, dmg: 17, gold: [2400, 3500], aggro: 30, build: () => buildBellwarden() },
  // Level 180 guards.
  shellscuttler: { name: 'Shellscuttler', hp: 600, radius: 1, speed: 4.2, dmg: 9, gold: [130, 200], aggro: 13, build: () => scuttler.buildShellscuttler() },
};
export const FX = { bellwarden: bellwarden.FX, shellscuttler: shellscuttler.FX };

export const busy = (m) => BY_TYPE[m.type].busy(m);
export const holdsWarn = (m) => BY_TYPE[m.type].holdsWarn(m);
export const think = (m, dt, c) => BY_TYPE[m.type].think(m, dt, c);
export const animate = (m, dt, ctx) => BY_TYPE[m.type].animate(m, dt, ctx);
export const dead = (m, dt, c) => BY_TYPE[m.type].dead(m, dt, c);
