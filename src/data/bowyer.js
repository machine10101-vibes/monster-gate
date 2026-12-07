/**
 * Bows are made at the Fletching menu, not the forge: short bows and long bows, of metal or of monster parts, are
 * gated on the hunter's Fletching level and pay Fletching experience. Their `reqSmith` field (kept under that name
 * so the guild master's Balance tool and saved overrides still find it) is the Fletching level a bow needs.
 * Crossbows, with their metal locks and stocks, stay at the forge.
 */
export const BOW_KINDS = ['shortbow', 'longbow'];

/** Whether a piece of gear is a bow made by fletching. */
export const isFletchedBow = (g) => !!g && g.type === 'weapon' && BOW_KINDS.includes(g.wtype);

/** The skill that makes a piece: 'fletching' for bows, 'smithing' for everything else. */
export const craftSkillOf = (g) => (isFletchedBow(g) ? 'fletching' : 'smithing');

/** How the level a piece needs reads: "Fletching 30" or "Smithing 30". */
export const craftSkillLabel = (g) => (isFletchedBow(g) ? 'Fletching' : 'Smithing');

/** Fletching experience for making a bow: its own figure if it has one, else more for a higher-level bow. */
export const bowXp = (g) => (g.forgeXp > 0 ? g.forgeXp : 10 + 2 * (g.reqSmith | 0));
