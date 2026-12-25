/**
 * Metal plates: a bar hammered flat at the forge, drilled at the corners and ready to be stitched onto leather. The
 * light armor of rangers and rogues takes them where heavy armor takes whole bars (src/data/leather.js, and the monster
 * sets in src/data/catalog.js). Hammering one pays no Smithing experience of its own, as with arrowheads: the work it
 * goes into pays, at the leatherworker's bench.
 */
import { METALS } from './metals.js';

/** Plates one bar is hammered into. */
export const PLATES_PER_BAR = 1;

export const plateIdFor = (metalId) => `${metalId}_plate`;
export const PLATE_IDS = METALS.map((m) => plateIdFor(m.id));

/** The best metal a hunter of this level can work: the plates a piece made at that level takes. */
export const plateFor = (level) => plateIdFor(([...METALS].reverse().find((m) => m.smith <= (Number(level) || 1)) || METALS[0]).id);

/** Every plate, for the goods table (src/data/gathering.js GOODS). */
export function plateGoods() {
  return Object.fromEntries(METALS.map((m) => [plateIdFor(m.id), {
    id: plateIdFor(m.id), name: `${m.name} plate`, kind: 'plate', metal: m.id,
    desc: `A ${m.name.toLowerCase()} bar hammered flat at a forge. Stitched onto leather at the Leatherworking menu, it turns a blade without weighing down a bow arm.`,
    price: m.barPrice,
  }]));
}
