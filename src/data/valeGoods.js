import { COMPANIES, STANDINGS, standingOf } from './battlefield.js';

/**
 * What the two companies' quartermasters sell to a hunter who has fought under their colours (src/data/battlefield.js
 * has the vale and what a day in it pays). Everything is paid for in Vale Marks; the companies' arms also ask Laurels,
 * which only a Skirmish won pays. World 1 does the selling (server/pvpField.js `buy`): it checks the standing and the
 * price, takes the marks and grants the piece, once.
 *
 *   id        the gear's id in the catalogue (src/data/valeGear.js)
 *   company   0 the Cinderguard, 1 the Stormwake
 *   standing  the least standing with that company (an index into STANDINGS)
 */
export const VALE_QUARTERMASTERS = [
  { company: 0, name: 'Hesk Ironbrand', role: 'Quartermaster of the Cinderguard', line: 'Marks on the table, hunter. The Cinderguard arms whoever bleeds for it, and nobody else.' },
  { company: 1, name: 'Maren Tidewell', role: 'Quartermaster of the Stormwake', line: 'You fought under our colours, so you may wear them. The price is the price.' },
];

const good = (company, id, standing, marks, laurels = 0) => ({ id, company, standing, marks, laurels });
const [KNOWN, TRUSTED, SWORN, KIN] = [1, 2, 3, 4];

export const VALE_GOODS = [
  // The Cinderguard: forge-black plate edged in ember, and arms with gateglass burnt into the steel.
  good(0, 'cinderboots', KNOWN, 40), good(0, 'cindergloves', KNOWN, 40), good(0, 'cinderlegs', TRUSTED, 70), good(0, 'cinderhelm', TRUSTED, 70), good(0, 'cinderchest', SWORN, 110),
  good(0, 'cinderblade', SWORN, 140, 12), good(0, 'cinderbow', SWORN, 140, 12), good(0, 'cinderstaff', SWORN, 140, 12),
  good(0, 'cinderstandard', KIN, 180),
  // The Stormwake: sea-steel and storm blue, and arms with gateglass set like a wave's edge.
  good(1, 'stormboots', KNOWN, 40), good(1, 'stormgloves', KNOWN, 40), good(1, 'stormlegs', TRUSTED, 70), good(1, 'stormhelm', TRUSTED, 70), good(1, 'stormchest', SWORN, 110),
  good(1, 'stormblade', SWORN, 140, 12), good(1, 'stormbow', SWORN, 140, 12), good(1, 'stormstaff', SWORN, 140, 12),
  good(1, 'stormstandard', KIN, 180),
];
export const valeGood = (id) => VALE_GOODS.find((g) => g.id === id) || null;
export const VALE_GEAR_IDS = VALE_GOODS.map((g) => g.id);

/**
 * Whether a hunter may buy something now: { ok, why }. `rec` is their record in the vale (normalizeFieldRecord) and
 * `owned` whether they have the piece already.
 */
export function goodState(item, rec, owned = false) {
  if (!item) return { ok: false, why: 'The quartermaster has no such thing.' };
  if (owned) return { ok: false, why: 'You have this already.' };
  const standing = standingOf(rec?.renown?.[item.company]);
  if (standing.index < item.standing) return { ok: false, why: `Stand as ${STANDINGS[item.standing].name} with ${COMPANIES[item.company].name} first.` };
  if ((rec?.marks | 0) < item.marks) return { ok: false, why: `You need ${item.marks - (rec?.marks | 0)} more Vale Marks.` };
  if ((rec?.laurels | 0) < item.laurels) return { ok: false, why: `You need ${item.laurels - (rec?.laurels | 0)} more Laurels.` };
  return { ok: true, why: '' };
}
