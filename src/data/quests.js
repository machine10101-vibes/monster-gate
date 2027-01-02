/**
 * Every quest in the game, in the order the journal lists them:
 *   the story (100 quests in ten acts, plus the Far Milestones, src/data/story and src/data/roadQuests.js),
 *   the skill lines (one per gathering and crafting skill, src/data/skillQuests),
 *   the class lines (one per class, src/data/classQuests.js),
 *   the Barrow Gates (six late Monster Gates with their bosses, src/data/gateQuests.js),
 *   the Sunless Duke and the Loom-Mother (the two great instances, five quests each, src/data/greatQuests.js),
 *   the Long Row and the Dry Season (Noreldin's two instances for younger hunters, two each, src/data/lowQuests.js),
 *   Market Day and Short Fuses (Casindora's two of the same kind, src/data/lowCasQuests.js),
 *   One Night Only and To Be Continued (the Midnight Carnival and the Unwritten Tale, three each, src/data/midCasQuests.js),
 *   the Colour of Nothing, A Visitor and Fifth Voice (Gidra's three raids, three each, src/data/gidraQuests.js),
 *   and first of all the Hunter's Kit (the starting tools from folk in Oakhollow, src/data/kitQuests.js).
 * Steps run in order. The journal keeps the pages. What a quest pays comes from its level and size
 * (src/data/questRewards.js).
 */
import { STORY } from './story/index.js';
import { SKILL_QUESTS } from './skillQuests/index.js';
import { CLASS_QUESTS } from './classQuests.js';
import { GATE_QUESTS } from './gateQuests.js';
import { GREAT_QUESTS } from './greatQuests.js';
import { LOW_QUESTS } from './lowQuests.js';
import { MID_QUESTS } from './midCasQuests.js';
import { GIDRA_QUESTS } from './gidraQuests.js';
import { KIT_QUESTS } from './kitQuests.js';
import { ROAD_QUESTS } from './roadQuests.js';
import { rewardFor } from './questRewards.js';

/** Display-name → NPC def id. Used when a quest lists a giver but no giverNpc. */
export const QUEST_GIVER_NPC = {
  Mira: 'guild',
  Bram: 'smith',
  Lira: 'alchemist',
  'Old Tobin': 'farmer',
  Pip: 'child',
  'Grimbold Ironfist': 'grimbold',
  'Ragnar Stonebeard': 'ragnar',
  'Elara Moonwhisper': 'elara',
  'Lyra Swiftfoot': 'lyra',
  'Marcellus Valerius': 'marcellus',
  'Gwyneth Earthsong': 'gwyneth',
  'Captain Merrow': 'merrow-shore',
  Dalla: 'dalla',
};

const finish = (q) => {
  const giverNpc = q.giverNpc || QUEST_GIVER_NPC[q.giver] || q.steps.find((s) => s.kind === 'talk')?.npc || '';
  // The story asks for most of a quest's level before it opens, so no hunter is sent somewhere they cannot survive.
  const minLevel = q.minLevel ?? (q.line === 'story' && q.level >= 10 ? Math.floor(q.level * 0.8) : undefined);
  return { ...q, giverNpc, ...(minLevel ? { minLevel } : {}), reward: rewardFor(q) };
};

export const QUESTS = [
  ...KIT_QUESTS,
  ...STORY,
  ...ROAD_QUESTS.map((q) => ({ ...q, line: 'story' })),
  ...SKILL_QUESTS,
  ...CLASS_QUESTS,
  ...GATE_QUESTS,
  ...GREAT_QUESTS,
  ...LOW_QUESTS,
  ...MID_QUESTS,
  ...GIDRA_QUESTS,
].map(finish);

export const STORY_QUESTS = QUESTS.filter((q) => q.line === 'story');

export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

export const QUEST_POINTS_TOTAL = QUESTS.reduce((n, q) => n + q.points, 0);

export const QUEST_MARK_OFFER = 'offer';
export const QUEST_MARK_STEP = 'step';

export function questById(id) {
  return QUEST_BY_ID[id] || null;
}

/** NPC id the gold ! sits on while this quest is available / first talk. */
export function questGiverNpc(q) {
  if (!q) return '';
  if (q.giverNpc) return q.giverNpc;
  if (q.giver && QUEST_GIVER_NPC[q.giver]) return QUEST_GIVER_NPC[q.giver];
  const talk = (q.steps || []).find((s) => s.kind === 'talk');
  return talk?.npc || '';
}
