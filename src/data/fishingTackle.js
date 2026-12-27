import { FISH } from './gathering.js';

/**
 * Windward Haven's fishing supplies stall (src/world/fishingVillage.js): every tool a fish in the game needs, for gold.
 * Shared by the shop window and World 1, which takes the price and records the tool (server/world.js tackleBuy).
 * The quests still hand the same tools over for free; a hunter who buys one first loses nothing by it.
 */
export const TACKLE_SHOP = {
  npc: 'windwardTackle',
  keeper: 'Marlo Finch',
  /** Where the seller stands, and how near a hunter must be for World 1 to sell. */
  x: 662.6,
  z: -484.3,
  reach: 6,
};

/** Gold for each tool. Dearer the higher the level of the first fish it lands. */
export const TACKLE_PRICE = {
  fishnet: 15,
  fishrod: 30,
  ocean_reel: 250,
  large_reel: 300,
  lobster_pot: 400,
  crab_pot: 550,
  large_net: 700,
};

/** The tool a fish is caught with. */
export const toolForFish = (fish) => fish?.requiredTool || (fish?.tool === 'net' ? 'fishnet' : fish?.tool === 'rod' ? 'fishrod' : null);

/** The stock in the order it is needed: [{ id, price, level, fish: [{ name, level }] }], `level` the first fish's. */
export const TACKLE = Object.keys(TACKLE_PRICE).map((id) => {
  const fish = Object.values(FISH).filter((f) => toolForFish(f) === id).map((f) => ({ name: f.name, level: f.level })).sort((a, b) => a.level - b.level);
  return { id, price: TACKLE_PRICE[id], level: fish[0]?.level ?? 1, fish };
}).sort((a, b) => a.level - b.level);

export const tacklePrice = (id) => (Object.prototype.hasOwnProperty.call(TACKLE_PRICE, id) ? TACKLE_PRICE[id] : null);
