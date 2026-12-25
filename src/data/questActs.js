/**
 * Things a hunter does that a quest can ask for with an "act" step:
 *   { kind: 'act', act: 'smelt', count: 4, only: ['iron_bar'] }
 * The game reports each one through progress.act(name, amount, detail); `only` narrows a step to certain details
 * (the bar smelted, the fish cooked, the place sailed to).
 *
 * Only things a hunter can do again and again are listed. Learning a skill, spending a talent point, attuning
 * to a waygate or taming a pet happen once each, so a quest that asked for one could never be finished by a
 * hunter who had already done it; quests ask for a level or a visit instead.
 */
export const QUEST_ACTS = {
  equip: 'put on a weapon, shield or piece of armor (detail: gear type)',
  buy: 'buy a potion from a shop (detail: potion id)',
  smelt: 'smelt bars at a furnace (amount: bars, detail: the metal, e.g. steel)',
  forge: 'forge a piece of gear at an anvil (detail: recipe id)',
  plates: 'hammer metal plates (amount: plates, detail: metal id)',
  arrowheads: 'forge arrowheads (amount: heads, detail: metal id)',
  carve: 'carve arrow shafts from logs (amount: shafts, detail: log id)',
  fletch: 'fletch arrows (amount: arrows, detail: metal id)',
  spin: 'spin fleece into wool (amount: skeins, detail: breed)',
  weave: 'weave wool into cloth (amount: bolts, detail: breed)',
  cure: 'weave pelts and wool into fur (amount: bolts, detail: the fur, e.g. tiger)',
  tailor: 'tailor a robe, hat, cape or gloves (detail: gear id)',
  tan: 'tan hides into leather (amount: leathers, detail: the hide, e.g. cow)',
  leather: 'make a piece of light armor at the Leatherworking menu (detail: gear id)',
  light: 'light a fire from logs (detail: log id)',
  cook: 'cook a fish without burning it (detail: raw fish id)',
  enchant: 'enchant a piece of gear (detail: enchant id)',
  disenchant: 'break a piece of gear down into essence (detail: gear id)',
  store: 'put something in a bank storage box',
  bounty: 'claim a finished guild bounty',
  sail: 'finish a voyage by ship (detail: destination)',
  rift: 'claim the chest at the end of a Rift run',
  'market-list': 'list something for sale at the Exchange (detail: item id)',
  'market-buy': 'buy something at the Exchange (detail: item id)',
};
