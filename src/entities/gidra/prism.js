import candelabrum from './bosses/candelabrum.js';
import geodeback from './bosses/geodeback.js';
import glasswing from './bosses/glasswing.js';
import hollowecho from './bosses/hollowecho.js';
import lensbearer from './bosses/lensbearer.js';
import splithound from './bosses/splithound.js';
import vaelith from './bosses/vaelith.js';
import veinworm from './bosses/veinworm.js';
import geodon from './mobs/geodon.js';
import lightcaller from './mobs/lightcaller.js';
import prismguard from './mobs/prismguard.js';
import shardling from './mobs/shardling.js';

/** Who holds the Prism Vault (src/data/gidraBosses.js): its bosses in the order they are met, then its guards. */
export const PRISM = [
  splithound, geodeback, lensbearer, glasswing, hollowecho, veinworm, candelabrum, vaelith,
  prismguard, lightcaller, shardling, geodon,
];
