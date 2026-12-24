/**
 * Bag icons of the weapons from Castle Hollowmere and the Loomdeep, taken from the sculpts themselves:
 *
 *   node agent-logs/great-instances/icons.mjs        writes src/ui/iconsGreat.js
 *
 * Drawn as agent-logs/pit-sphinx/icons.mjs draws its own. Run it again after changing a sculpt in forgedGreat.js.
 */
import { writeFileSync } from 'node:fs';
import { SIDE, icon } from '../pit-sphinx/icons.mjs';
const ROOT = new URL('../..', import.meta.url).pathname;
const { GREAT_WEAPONS } = await import(`${ROOT}src/data/greatGear.js`);
const rows = GREAT_WEAPONS.map(({ id }) => icon(id));
writeFileSync(`${ROOT}src/ui/iconsGreat.js`, `/**
 * Bag icons of the weapons from Castle Hollowmere and the Loomdeep, ${SIDE} dots a side. Written by
 * agent-logs/great-instances/icons.mjs from the sculpts in src/entities/forgedGreat.js; do not edit by hand.
 * The form is that of iconsPitSphinx.js.
 */
export const GREAT_ICONS = {
${rows.join('\n')}
};
`);
console.log(rows.length, 'icons');
