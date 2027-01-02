import splithound from './bosses/splithound.js';
import veinworm from './bosses/veinworm.js';
import prismguard from './mobs/prismguard.js';

/** Who holds the Prism Vault (src/data/gidraBosses.js): its bosses in the order they are met, then its guards. */
export const PRISM = [
  splithound, veinworm,
  prismguard,
];
