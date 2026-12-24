/**
 * Bag icons of the weapons from Castle Hollowmere and the Loomdeep, taken from the sculpts themselves:
 *
 *   node agent-logs/great-instances/icons.mjs        writes src/ui/iconsGrand.js
 *
 * Drawn as agent-logs/pit-sphinx/icons.mjs draws its own. Run it again after changing a sculpt in forgedGrand.js.
 */
import { writeFileSync } from 'node:fs';
import { SIDE, icon } from '../pit-sphinx/icons.mjs';
const ROOT = new URL('../..', import.meta.url).pathname;
const { GRAND_WEAPONS } = await import(`${ROOT}src/data/grandGear.js`);
const rows = GRAND_WEAPONS.map(({ id }) => icon(id));
writeFileSync(`${ROOT}src/ui/iconsGrand.js`, `/**
 * Bag icons of the weapons from Castle Hollowmere and the Loomdeep, ${SIDE} dots a side. Written by
 * agent-logs/great-instances/icons.mjs from the sculpts in src/entities/forgedGrand.js; do not edit by hand.
 * The form is that of iconsPitSphinx.js.
 */
export const GRAND_ICONS = {
${rows.join('\n')}
};
`);
console.log(rows.length, 'icons');
