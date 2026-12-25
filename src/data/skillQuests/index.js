/** The skill lines: one chain of quests for each gathering and crafting skill. */
import { MINING } from './mining.js';
import { SMITHING } from './smithing.js';
import { FISHING } from './fishing.js';
import { COOKING } from './cooking.js';
import { WOODCUTTING } from './woodcutting.js';
import { FIREMAKING } from './firemaking.js';
import { FLETCHING } from './fletching.js';
import { ENCHANTING } from './enchanting.js';
import { WEAVING } from './weaving.js';
import { LEATHERWORKING } from './leatherworking.js';

export const SKILL_QUESTS = [
  ...MINING,
  ...SMITHING,
  ...FISHING,
  ...COOKING,
  ...WOODCUTTING,
  ...FIREMAKING,
  ...FLETCHING,
  ...ENCHANTING,
  ...WEAVING,
  ...LEATHERWORKING,
].map((q) => ({ ...q, line: 'skill' }));
