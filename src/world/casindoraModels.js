import { buildCairn, buildMinerTent, buildStoneBridge, buildWaymark } from './casindoraWay.js';
import { dwarfBrazier as buildBrazier, dwarfHouse as buildDwarfHouse, dwarfKing as buildDwarfKing, dwarfPillar as buildPillar, gateOfDurnhal as buildHoldGate, greatForge as buildGreatForge, runeStone as buildRuneStone } from './dwarfHold.js';
import { derrick as buildCrane, mineCart as buildMineCart, mineEntrance as buildMineEntrance, mineRails as buildRails, oreVein as buildOreVein, scaffold as buildScaffold, spoilHeap as buildOrePile, stack as buildStack } from './mineKit.js';

/**
 * The models of Casindora: the dwarf hold of Durnhal (dwarfHold.js: the great gate carved into the mountain, the stone
 * kings that guard it, the squat stone houses, the great forge, rune stones and braziers), the mines (mineKit.js: adits,
 * rails, carts, cranes, scaffolds, ore piles and veins), and what stands along the roads (casindoraWay.js: stone bridges
 * sized to each crossing, camps and waymarks). Everything faces +z unless noted.
 */

/** The rock each canyon is cut in: its colour, and its ore's. */
const ROCKS = { granite: [0x77736e, 0xb8c0d0, 0], basalt: [0x45434a, 0x8a4ad8, 1], red: [0xa8603c, 0xe08a3a, 2], ice: [0x8fa9bd, 0x9ae8ff, 3] };

/** Every Casindora model, made once on first use. */
let cache = null;
export function casindoraModels() {
  if (cache) return cache;
  cache = {
    holdGate: buildHoldGate(),
    dwarfKing: buildDwarfKing(1),
    dwarfHouses: [0, 1, 2, 3, 4].map((v) => buildDwarfHouse(v)),
    greatForge: buildGreatForge(),
    runeStones: [1, 2, 3].map((s) => buildRuneStone(s)),
    brazier: buildBrazier(),
    pillar: buildPillar(9),
    mineEntrance: buildMineEntrance(),
    /** The adits, veins and spoil of each canyon, in its own rock. */
    mines: Object.fromEntries(Object.entries(ROCKS).map(([rock, [color, ore, ci]]) => [rock, { entrance: buildMineEntrance(color, ci + 2), pile: buildOrePile(ore, ci + 1, color), veins: [ci + 1, ci + 2].map((s) => buildOreVein(ore, s, color)), gold: buildOreVein(0xf0c040, ci + 4, color) }])),
    rails: buildRails(8),
    carts: [0xd08a3a, 0x6ad0ff, 0x2a2a30, 0xd8d8e0].map((c) => buildMineCart(c)),
    crane: buildCrane(),
    scaffold: buildScaffold(8, 6),
    orePiles: [0xd08a3a, 0x6ad0ff, 0x8a3ad0, 0xd8d8e0].map((c, i) => buildOrePile(c, i + 1)),
    oreVeins: { copper: buildOreVein(0xe08a3a, 1), ice: buildOreVein(0x9ae8ff, 2), obsidian: buildOreVein(0x8a4ad8, 3), gold: buildOreVein(0xf0c040, 4), iron: buildOreVein(0xb8c0d0, 5) },
    waymark: buildWaymark(),
    cairns: [1, 2].map((s) => buildCairn(s)),
    tents: [0xc8b48a, 0x8a6a4a, 0xa8b8c8].map((c) => buildMinerTent(c)),
    timber: buildStack(false),
    blocks: buildStack(true),
  };
  return cache;
}

export { buildBrazier, buildCairn, buildCrane, buildDwarfHouse, buildDwarfKing, buildGreatForge, buildHoldGate, buildMineCart, buildMineEntrance, buildMinerTent, buildOrePile, buildOreVein, buildPillar, buildRails, buildRuneStone, buildScaffold, buildStack, buildStoneBridge, buildWaymark };
