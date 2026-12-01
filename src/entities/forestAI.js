import { buildTimberWolf, buildGiantSnowWolf } from './wolfModel.js';
import * as timberwolf from './wolfAI.js';

/**
 * Wolves: the Timberfang Wolf, a pack hunter of the six forest tiles north of the Arctic, and the Giant
 * Snow Wolf that guards the Yeti King's ice cave. Both run the same pack brain.
 */
const BY_TYPE = { timberwolf, giantsnowwolf: timberwolf };

export const TYPES = new Set(['timberwolf', 'giantsnowwolf']);
export const DEFS = {
  // Level 8: between the jungle beasts (6) and the Snow Yeti (9). Fragile alone, dangerous as a pack.
  timberwolf: { name: 'Timberfang Wolf', hp: 80, radius: 0.75, speed: 5.0, dmg: 4, gold: [18, 32], aggro: 16, build: buildTimberWolf },
  // Level 150 (see the catalog): the Frozen Throne's guards, the size of a horse.
  giantsnowwolf: { name: 'Giant Snow Wolf', hp: 480, radius: 1.3, speed: 4.6, dmg: 7, gold: [120, 200], aggro: 16, build: buildGiantSnowWolf },
};
export const FX = {
  timberwolf: timberwolf.FX,
  giantsnowwolf: {
    ...timberwolf.FX,
    spark: [0xe6f9ff, 0xbfeaff, 0xffffff],
    burst: [0xf8fbff, 0xd6e6f4, 0x7fd0ff],
    death: [0xf8fbff, 0xd6e6f4, 0x7d93ab, 0x7fd0ff],
    tele: 0x7fd0ff,
    knock: 4.2,
    plateY: 3.2,
    deathDur: 1.8,
    rageText: 'Frost Fury!',
  },
};

export const busy = (m) => BY_TYPE[m.type].busy(m);
export const holdsWarn = (m) => BY_TYPE[m.type].holdsWarn(m);
export const think = (m, dt, c) => BY_TYPE[m.type].think(m, dt, c);
export const animate = (m, dt, ctx) => BY_TYPE[m.type].animate(m, dt, ctx);
export const dead = (m, dt, ctx) => BY_TYPE[m.type].dead(m, dt, ctx);
