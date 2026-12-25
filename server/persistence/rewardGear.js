// The gear World 1's grant_world_reward may hand out (supabase/migrations/..._world_reward_*.sql): the rare boss
// drops. A piece picked up off the ground (a reward id starting `ground:`) may be any gear in the catalog once
// supabase/migrations/20261205123126_world_reward_ground_items.sql is applied; see server/ground.js.

import { RELIC_GEAR } from '../../src/data/instanceRelics.js';
import { GREAT_FOUND_IDS } from '../../src/data/greatGear.js';
import { GRAND_GEAR_IDS } from '../../src/data/grandGear.js';
import { VALE_GEAR_IDS } from '../../src/data/valeGoods.js';

export const REWARD_GEAR = new Set([
  ...RELIC_GEAR.map(g => g.id),
  // The Starfall Orrery and Castle Sangrave: whole suits, weapons, shields and trinkets.
  ...GRAND_GEAR_IDS,
  'demonhelm', 'demonchest', 'demonarms', 'demonlegs', 'demonboots', 'demonsword', 'demonshield',
  'holyhelm', 'holychest', 'holyarms', 'holylegs', 'holyboots', 'holyhammer', 'ashenbrand',
  'yetikingaxe', 'volcanumwing', 'volcanumheart', 'grandiosestaff', 'grandiosering',
  'holyhammer_twohand', 'varkarnhammer', 'varkarncape',
  'morrowgauntscythe', 'morrowgauntring',
  'velthrascythe', 'velthrabloom',
  'bellwardenclaw', 'bellwardenknell',
  'skyrendglaive', 'skyrendeye',
  'quagmawspear', 'quagmawlantern',
  'grimthreshscythe', 'grimthreshlantern',
  'sobekaraegis', 'sobekarfang', 'sobekarbow', 'sobekarquiver',
  'orcgreataxe', 'felskullstaff',
  'urgothmaul', 'urgotheye', 'urgothmantle', 'brakkscythe', 'mograstaff',
  'kharzulmaul', 'mountainheart', 'kharzulring', 'skorrshield', 'asharawand',
  'vaelsaber', 'vaelgreatsword', 'vaelshortbow', 'vaelwand', 'vaeldagger',
  'noctyrdual', 'noctyrgreatsword', 'noctyrbow', 'noctyrstaff', 'noctyrblade',
  'noctyrhelm', 'noctyrchest', 'noctyrarms', 'noctyrlegs', 'noctyrboots',
  'gorrimaxe', 'gorrimhammer', 'gorrimcrossbow', 'gorrimwand', 'gorrimdagger',
  'blackrockaxe', 'blackrockmaul', 'blackrockbow', 'blackrockstaff', 'blackrockhammer',
  'blackrockhelm', 'blackrockchest', 'blackrockarms', 'blackrocklegs', 'blackrockboots',
  'ankharetgreatsword', 'ankharetmaul', 'ankharetbow', 'ankharetstaff', 'ankharetdagger',
  'malzagothgreatsword', 'malzagothmaul', 'malzagothbow', 'malzagothstaff', 'malzagothdagger',
  'juggernautmaul', 'dawnspiremantle', 'oathstar', 'juggernautring', 'aurelionstaff',
  'shadowkinggreatsword', 'shadowkingshroud', 'eclipseheart', 'shadowkingring', 'malgrathdagger',
  ...GREAT_FOUND_IDS,
  // What the quartermasters of Glassfall Vale sell for Vale Marks (server/pvpField.js).
  ...VALE_GEAR_IDS,
]);

export const GROUND_REWARD_PREFIX = 'ground:';
