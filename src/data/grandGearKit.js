/** What the two grand instances' gear tables are written with (src/data/orreryGear.js, src/data/sangraveGear.js). */

export const melee = (style, dmg, reach, arc, dur, hit, stam, knock, blurb) => ({ kind: 'melee', style, dmg, reach, arc, dur, hit, stam, knock, blurb });
export const shot = (style, dmg, dur, stam, blurb, extra = {}) => ({ kind: 'ranged', style, dmg, dur, stam, blurb, ...extra });
export const spell = (style, dmg, dur, stam, proj, shotLabel, blurb) => shot(style, dmg, dur, stam, blurb, { spell: true, proj, shotLabel });

/** A drop table from rows of [what, how often, fewest, most]. */
export const leaves = (...rows) => rows.map(([id, chance, a, b]) => ({ id, chance, qty: [a, b], rate: chance >= 0.7 ? 'Common' : chance >= 0.25 ? 'Uncommon' : 'Rare' }));
