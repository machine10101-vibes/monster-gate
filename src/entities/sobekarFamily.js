import * as sobekar from './sobekarAI.js';
import * as sickleraptor from './sickleRaptorAI.js';
import { buildSobekar } from './sobekarModel.js';
import { buildSickleclaw } from './sickleRaptor.js';

/** The Primeval Basin: Sobekar, the River King, and the Sickleclaw Raptors that nest along the gorge above him. */
const BY_TYPE = { sobekar, sickleraptor };

export const TYPES = new Set(['sobekar', 'sickleraptor']);
export const DEFS = {
  // Level 120: between the Tyrant Rex (hp 1800, dmg 11) and the worst of the gates. Slow to turn, long in the reach.
  sobekar: { name: 'Sobekar, the River King', hp: 2800, radius: 3, speed: 3.0, dmg: 12, gold: [900, 1400], aggro: 32, build: buildSobekar },
  // Level 55 guards.
  sickleraptor: { name: 'Sickleclaw Raptor', hp: 420, radius: 0.9, speed: 5.0, dmg: 6, gold: [70, 120], aggro: 15, build: buildSickleclaw },
};
export const FX = { sobekar: sobekar.FX, sickleraptor: sickleraptor.FX };

export const busy = (m) => BY_TYPE[m.type].busy(m);
export const holdsWarn = (m) => BY_TYPE[m.type].holdsWarn(m);
export const think = (m, dt, c) => BY_TYPE[m.type].think(m, dt, c);
export const animate = (m, dt, ctx) => BY_TYPE[m.type].animate(m, dt, ctx);
export const dead = (m, dt, c) => BY_TYPE[m.type].dead(m, dt, c);
