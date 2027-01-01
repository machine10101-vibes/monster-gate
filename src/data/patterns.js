import { blueprintById, blueprintGold, isLeatherGear } from './leather.js';
import { isWovenGear, patternById, patternGold } from './weaving.js';

/**
 * What a hunter learns from a trainer to make a set of clothes: a weaver's pattern (src/data/weaving.js) or a
 * leatherworker's blueprint (src/data/leather.js). Both are kept in the save's `patternsKnown`, so their ids must
 * never clash (tests/leatherworking.test.js holds them to it).
 */
export const learnable = (id) => patternById(id) || blueprintById(id);
/** The skill that opens a pattern or blueprint. */
export const learnSkill = (p) => p?.skill || 'weaving';
export const learnCost = (p) => (learnSkill(p) === 'leatherworking' ? blueprintGold(p) : patternGold(p));
/** Gear that takes a learned pattern or blueprint to make. */
export const isPatternGear = (g) => isWovenGear(g) || isLeatherGear(g);

export function normalizePatterns(raw) {
  const out = {};
  if (raw && typeof raw === 'object') for (const id of Object.keys(raw)) if (raw[id] && learnable(id)) out[id] = true;
  return out;
}
