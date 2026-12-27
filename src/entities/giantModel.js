import * as BRASS from './grand/mobs/orreryGuard.js';
import * as BLOOD from './grand/mobs/castleGuard.js';
import { rigOf } from './giantRig.js';

/**
 * The guard of the Starfall Orrery and the household of Castle Sangrave. They stand on the swordsman's skeleton (src/entities/pirates.js), so they walk,
 * wind up and strike as fighting men do, but nothing of the swordsman is left on it: every piece is a body of its own.
 * (The dead of the Tomb of Riddles are in src/entities/tombJackal.js, embalmer.js and sunVizier.js.)
 */
export const buildBrassSentinel = rigOf('bs', BRASS.sentinelExtras, true);
export const buildStarReader = rigOf('sr', BRASS.readerExtras, true);
export const buildSpringwinder = rigOf('sw', BRASS.winderExtras, true);
export const buildPaleFootman = rigOf('pf', BLOOD.footmanExtras, true);
export const buildRedHandmaid = rigOf('rh', BLOOD.handmaidExtras, true);
export const buildCastleHalberd = rigOf('hd', BLOOD.halberdExtras, true);
