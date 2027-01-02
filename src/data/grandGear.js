/**
 * Everything the two grand instances give up, joined: the Starfall Orrery's (src/data/orreryGear.js) and Castle
 * Sangrave's (src/data/sangraveGear.js); and with them what Noreldin's two for younger hunters do (src/data/lowGear.js) and the two
 * between, the Midnight Carnival and the Unwritten Tale (src/data/midCasGear.js); and Gidra's three raids (src/data/gidraGear.js),
 * which keep a rule of their own.
 *
 * The rule for the twenty bosses (tests/grand-gear.test.js holds it): every one of them can leave something to use, a
 * weapon, armour and a trinket. One who is a person leaves whole pieces, a suit of five and two weapons made in their own
 * likeness, and never a part to make armour from. One that is a beast or an engine leaves the parts, which make a full
 * suit or a full rack of weapons at the forge, and now and then one finished piece that was its own.
 *
 * src/data/catalog.js turns the rows into gear, src/data/knights.js adds GRAND_GEAR_DROPS to GEAR_DROPS, and
 * server/persistence/rewardGear.js lists the ids World 1 may grant.
 */
import {
  ORRERY_PARTS, ORRERY_FLASKS, ORRERY_WEAPONS, ORRERY_SUITS, ORRERY_SHIELDS, ORRERY_TRINKETS, ORRERY_FORGED_SUITS, ORRERY_FORGED_WEAPONS, ORRERY_DROPS,
} from './orreryGear.js';
import {
  SANGRAVE_PARTS, SANGRAVE_FLASKS, SANGRAVE_WEAPONS, SANGRAVE_SUITS, SANGRAVE_SHIELDS, SANGRAVE_TRINKETS, SANGRAVE_FORGED_SUITS, SANGRAVE_FORGED_WEAPONS, SANGRAVE_DROPS,
} from './sangraveGear.js';
import { RIMEWAKE_DEN, CISTERN_DEN } from './lowDens.js';
import { UNDERCAP_DEN, SQUIBWORKS_DEN } from './lowCasDens.js';
import { CARNIVAL_DEN, STORYBOOK_DEN } from './midCasDens.js';
import { LOW_BOSSES } from './lowBosses.js';
import { MID_BOSSES } from './midCasBosses.js';
import { LOW_PARTS, LOW_FLASKS, LOW_WEAPONS, LOW_SUITS, LOW_SHIELDS, LOW_TRINKETS, LOW_FORGED_WEAPONS, LOW_DROPS } from './lowGear.js';
import {
  MID_PARTS, MID_FLASKS, MID_WEAPONS, MID_SUITS, MID_SHIELDS, MID_TRINKETS, MID_FORGED_SUITS, MID_FORGED_WEAPONS, MID_DROPS,
} from './midCasGear.js';
import { GIDRA_FLASKS, GIDRA_WEAPONS, GIDRA_SUITS, GIDRA_SHIELDS, GIDRA_TRINKETS, GIDRA_DROPS } from './gidraGear.js';
import { GIDRA_BOSSES } from './gidraBosses.js';

/** Parts for the forge, for MATERIALS. */
export const GRAND_PARTS = { ...ORRERY_PARTS, ...SANGRAVE_PARTS, ...LOW_PARTS, ...MID_PARTS };
/** What the bosses who are people had on them to drink, for GOODS. */
export const GRAND_FLASKS = { ...ORRERY_FLASKS, ...SANGRAVE_FLASKS, ...LOW_FLASKS, ...MID_FLASKS, ...GIDRA_FLASKS };
/** What every kill may leave for the pack, for DROPS. */
export const GRAND_DROPS = { ...ORRERY_DROPS, ...SANGRAVE_DROPS, ...LOW_DROPS, ...MID_DROPS, ...GIDRA_DROPS };

/** Whole weapons, whole suits, whole shields and trinkets: found, never forged. */
export const GRAND_WEAPONS = [...ORRERY_WEAPONS, ...SANGRAVE_WEAPONS, ...LOW_WEAPONS, ...MID_WEAPONS, ...GIDRA_WEAPONS];
export const GRAND_FOUND_SUITS = [...ORRERY_SUITS, ...SANGRAVE_SUITS, ...LOW_SUITS, ...MID_SUITS, ...GIDRA_SUITS];
export const GRAND_SHIELDS = [...ORRERY_SHIELDS, ...SANGRAVE_SHIELDS, ...LOW_SHIELDS, ...MID_SHIELDS, ...GIDRA_SHIELDS];
export const GRAND_TRINKETS = [...ORRERY_TRINKETS, ...SANGRAVE_TRINKETS, ...LOW_TRINKETS, ...MID_TRINKETS, ...GIDRA_TRINKETS];
/** What the forge makes of the beasts' parts. */
export const GRAND_FORGED_WEAPONS = [...ORRERY_FORGED_WEAPONS, ...SANGRAVE_FORGED_WEAPONS, ...LOW_FORGED_WEAPONS, ...MID_FORGED_WEAPONS];
export const GRAND_FORGED_SUITS = [...ORRERY_FORGED_SUITS, ...SANGRAVE_FORGED_SUITS, ...MID_FORGED_SUITS];
export const GRAND_SUITS = [...GRAND_FOUND_SUITS, ...GRAND_FORGED_SUITS];

/** Every whole piece of armour and every trinket, as the catalogue lists them. */
export const GRAND_FOUND_ARMOR = [
  ...GRAND_FOUND_SUITS.flatMap((s) => [
    ...s.pieces.map(([slot, id, name, def, desc]) => ({ id, type: 'armor', slot, name, monster: s.monster, set: s.id, def, ...s.req, desc, recipe: {}, found: true })),
    ...(s.shield ? [s.shield].map(([id, name, def, desc, req]) => ({ id, type: 'armor', slot: 'shield', name, monster: s.monster, set: s.id, def, ...req, desc, recipe: {}, found: true })) : []),
  ]),
  // A shield that is nobody's suit is drawn under its own name.
  ...GRAND_SHIELDS.map(({ id, name, monster, def, req, bonus, desc }) => ({ id, type: 'armor', slot: 'shield', name, monster, set: id, found: true, recipe: {}, def, ...req, bonus, desc })),
  ...GRAND_TRINKETS.map(({ id, slot, name, monster, def, req, bonus, desc }) => ({ id, type: 'armor', slot, name, monster, found: true, recipe: {}, def, ...req, bonus, desc })),
];

/**
 * The chance of each whole piece on a kill. The nine of an instance come back only every quarter of an hour, so a piece
 * of theirs falls one kill in twenty-five; the two masters keep to the one in fifty of the other great bosses. A
 * trinket is half as likely as the rest.
 */
export const NINE_PIECE_CHANCE = 0.04;
export const MASTER_PIECE_CHANCE = 0.02;
const MASTERS = new Set(['sunwyrm', 'undyinglord']);
/** Noreldin's two for younger hunters: a hunter of twenty has not long to wear a thing before the next. */
export const LOW_PIECE_CHANCE = 0.06;
/** The Midnight Carnival's and the Unwritten Tale's, between the two. */
export const MID_PIECE_CHANCE = 0.05;

/**
 * Gidra's raids: ten hunters have to be got together for each kill, so what they came for is likelier than anywhere else, and
 * one with the master's name on it twice as rare as the rest.
 */
export const RAID_PIECE_CHANCE = 0.08;

export const GRAND_GEAR_DROPS = {};
for (const g of [...GRAND_FOUND_ARMOR, ...GRAND_WEAPONS]) {
  const base = GIDRA_BOSSES[g.monster] ? (GIDRA_BOSSES[g.monster].main ? RAID_PIECE_CHANCE / 2 : RAID_PIECE_CHANCE) : LOW_BOSSES[g.monster] ? LOW_PIECE_CHANCE : MID_BOSSES[g.monster] ? MID_PIECE_CHANCE : MASTERS.has(g.monster) ? MASTER_PIECE_CHANCE : NINE_PIECE_CHANCE;
  const trinket = ['neck', 'ring', 'cape'].includes(g.slot);
  (GRAND_GEAR_DROPS[g.monster] ||= []).push({ id: g.id, chance: trinket ? base / 2 : base });
}

/** Every whole piece's id, for the server's list and the database's. */
export const GRAND_GEAR_IDS = Object.values(GRAND_GEAR_DROPS).flatMap((drops) => drops.map((d) => d.id));

/** The held kinds of the weapons of these types (src/entities/weaponModels.js); a forged hammer has a two-handed twin. */
export const grandHeld = (...types) => [...GRAND_WEAPONS, ...GRAND_FORGED_WEAPONS].filter((w) => types.includes(w.wtype)).flatMap((w) => (w.wtype === 'hammer' && w.recipe ? [w.id, `${w.id}_twohand`] : [w.id]));

/** The Smithing level each beast's gear starts from (MONSTER_SMITH in src/data/catalog.js). */
export const GRAND_SMITH = {
  brassbull: 94, tidecrab: 94, midnightsting: 95, clockworklion: 94, sunwyrm: 96,
  moonbound: 95, larderthing: 95, chandelierwidow: 94, belfryfiend: 95,
  brineback: RIMEWAKE_DEN.level, urnback: CISTERN_DEN.level, puffgut: UNDERCAP_DEN.level, kegtusk: SQUIBWORKS_DEN.level,
  // A suit's later pieces ask for up to eight levels more than its first, and the last may not ask for more than the den does.
  dapplegrin: CARNIVAL_DEN.level - 8, inkblot: STORYBOOK_DEN.level, cranewyrm: STORYBOOK_DEN.level - 8,
};
