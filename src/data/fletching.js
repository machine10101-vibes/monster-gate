import { METALS } from './metals.js';

/**
 * Fletching: an arrowhead of one metal, a carved shaft of any wood and a feather make one arrow of that metal.
 * Every metal has its own arrowhead and arrow. Iron keeps the original ids (`arrowhead`, `iron_arrow`) so saves
 * made before other metals existed still hold them.
 */

/** The arrowhead good forged from a metal's bar. */
export const headIdFor = (metalId) => (metalId === 'iron' ? 'arrowhead' : `${metalId}_arrowhead`);

/** The arrow good made from a metal's arrowhead. */
export const arrowIdFor = (metalId) => (metalId === 'iron' ? 'iron_arrow' : `${metalId}_arrow`);

export const HEAD_IDS = METALS.map((m) => headIdFor(m.id));
export const ARROW_IDS = METALS.map((m) => arrowIdFor(m.id));

/** Fletching experience for one arrow: higher metals pay more (2 for copper up to 20 for platinum). */
export const arrowXp = (metal) => 2 + metal.rank * 3;

/** Fletching needs the same level as the metal's smithing, so each metal's arrows unlock with its forge. */
export const arrowLevel = (metal) => metal.smith;

/** The highest metal the given Fletching level can make arrows from. */
export function topArrowMetal(level) {
  let top = METALS[0];
  for (const m of METALS) if (m.smith <= level) top = m;
  return top;
}

/** Goods for every arrowhead and arrow, priced by metal rank. */
export function fletchingGoods() {
  const out = {};
  for (const m of METALS) {
    const head = headIdFor(m.id);
    const arrow = arrowIdFor(m.id);
    out[head] = {
      id: head,
      name: `${m.name} arrowhead`,
      desc: `Forged from a ${m.name.toLowerCase()} bar. One bar makes fifteen. Fletch it with a shaft and a feather at the Fletching menu.`,
      price: 2 + m.rank * 2,
      kind: 'part',
    };
    out[arrow] = {
      id: arrow,
      name: `${m.name} arrow`,
      desc: `A ${m.name.toLowerCase()} head on a wooden shaft. A quiver holds 99.`,
      price: 3 + m.rank * 2,
      kind: 'arrow',
    };
  }
  return out;
}
