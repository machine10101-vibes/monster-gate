/**
 * The story: one hundred quests in ten acts, from a name on Oakhollow's board to the closing of the Monster Gate.
 * Each act file holds its new quests; the first quests the game shipped with (legacy.js) are placed in the act
 * they belong to. Inside an act, quests are listed by level.
 */
import { LEGACY } from './legacy.js';
import { ACT_01 } from './act01.js';
import { ACT_02 } from './act02.js';
import { ACT_03 } from './act03.js';
import { ACT_04 } from './act04.js';
import { ACT_05 } from './act05.js';
import { ACT_06 } from './act06.js';
import { ACT_07 } from './act07.js';
import { ACT_08 } from './act08.js';
import { ACT_09 } from './act09.js';
import { ACT_10 } from './act10.js';

const ACTS = [ACT_01, ACT_02, ACT_03, ACT_04, ACT_05, ACT_06, ACT_07, ACT_08, ACT_09, ACT_10];

/** Which act each of the first quests belongs to. */
const LEGACY_ACT = {
  restless: 1, board: 1, pit: 1, lira: 1, fence: 1, shiny: 1, mark: 1, deepdig: 1, burntpan: 1,
  'gilan-pick': 2, 'gilan-bowl': 2, 'gilan-roots': 2, 'gilan-timber': 2, 'gilan-reed': 2,
  keepassault: 3, budgenest: 3,
  ironhide: 10,
};

export const ACT_NAMES = [
  'The Restless Gate', 'The Walled City', 'The Eternal War', 'The Green North', 'Salt and Sand',
  'The Long Cold', 'The Crossing', 'Under the Mountain', 'The Three Peoples', 'The Closing',
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export const STORY = ACT_NAMES.flatMap((_, i) => {
  const act = i + 1;
  const mine = [
    ...LEGACY.filter((q) => LEGACY_ACT[q.id] === act),
    ...(ACTS[i] || []),
  ].map((q, n) => ({ ...q, line: 'story', act, series: `${ROMAN[i]}. ${ACT_NAMES[i]}`, n }));
  return mine.sort((a, b) => a.level - b.level || a.n - b.n).map(({ n, ...q }) => q);
});
