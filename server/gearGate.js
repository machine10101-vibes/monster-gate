import { gearById } from '../src/data/catalog.js';
import { levelForXp } from '../src/data/gathering.js';
import { unmetReqs } from '../src/data/gearReq.js';

/**
 * Gear level requirements on World 1. A piece of gear counts in a fight only when the hunter meets every level it
 * asks for (Attack, Strength, Defense, Agility, Spirit; src/data/gearReq.js). The guild master can raise or lower
 * any of them from the admin Balance tab, so a piece a hunter wore yesterday can ask for more today: World 1 then
 * fights as if it were not worn (a bare-handed blow, no armor from that piece), whatever the hunter's game claims.
 *
 * Levels come from the XP World 1 holds for the hunter: the character record at join, the account save, and what
 * World 1 paid since (session.strengthXp, session.attackXp, …).
 */
export const GEAR_REQ_STATS = ['strength', 'attack', 'defense', 'agility', 'spirit'];

export const statLevel = (player, stat) => levelForXp(Number(player?.[stat + 'Xp']) || 0, stat);

/** True when the hunter meets every requirement on the piece (an unknown or missing piece asks for nothing). */
export function meetsGear(player, gear) {
  if (!gear) return true;
  return unmetReqs(gear, (stat) => statLevel(player, stat)).length === 0;
}

/** The worn armor that counts: pieces whose requirements the hunter does not meet are left out. */
export function usableArmor(player, armor = player?.combatArmor ?? player?.armor) {
  const out = {};
  for (const [slot, id] of Object.entries(armor || {})) {
    if (id && meetsGear(player, gearById(id))) out[slot] = id;
  }
  return out;
}
