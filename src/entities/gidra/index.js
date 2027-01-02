import splithound from './bosses/splithound.js';
import veinworm from './bosses/veinworm.js';
import prismguard from './mobs/prismguard.js';

/** The bosses and the guards of Gidra's three raids, as src/entities/mobFamilies.js takes them. All of them go about by src/entities/gidra/puppet.js. */
export const GIDRA_FAMILIES = [
  splithound, veinworm,
  prismguard,
];
