import { GEAR } from '../data/catalog.js';
import { QUEST_TOOLS, TOOLS } from '../data/gathering.js';

/** Potions are the only carried kit the storage box takes (their counts are saved). */
export const STORABLE_HELD = new Set(['potion', 'manapotion']);

const FORGED = new Set(GEAR.map((g) => g.id));

/**
 * The hotbar kit the bag lists under "Bag": every carried item with a model in hand,
 * except forged gear (listed under Gear). `index` is the item's hotbar slot.
 */
export function carriedKit(items) {
  const out = [];
  (items || []).forEach((it, index) => {
    if (!it || it.id === 'empty' || !it.held || FORGED.has(it.id)) return;
    out.push({ item: it, index });
  });
  return out;
}

/**
 * The bag's Tools tab, in order: the Teleportation Tome (every hunter starts with it), then the carving knife,
 * fishing pole, nets, reels and tinderbox once a quest has handed them over. The pickaxe is on the hotbar.
 */
export function bagTools(game) {
  const list = [{ id: 'tome', name: 'Teleportation Tome', icon: 'warp' }];
  if (game.journal?.hasTool?.('knife')) list.push({ id: 'knife', name: 'Carving knife', held: 'knife' });
  for (const t of TOOLS) {
    if (t.id === 'pickaxe') continue;
    if (QUEST_TOOLS.includes(t.id) && !game.journal?.hasTool?.(t.id)) continue;
    list.push({ id: t.id, name: t.name, held: t.held, tool: t });
  }
  return list;
}

/**
 * What the bag shows that the storage box cannot take: hotbar kit (weapons, tools, torches,
 * throwing stones) and the Tools tab. Torch and stone counts refill each session and are not
 * saved, so storing them would lose them. One entry per item, with its carried count.
 */
export function keptInBag(game) {
  const out = [];
  for (const { item } of carriedKit(game.baseItems || game.items)) {
    if (STORABLE_HELD.has(item.id)) continue;
    out.push({ id: item.id, name: item.name, held: item.held, n: item.count !== undefined ? item.count | 0 : 1 });
  }
  for (const t of bagTools(game)) out.push({ id: t.id, name: t.name, held: t.held, icon: t.icon, n: 1 });
  return out;
}
