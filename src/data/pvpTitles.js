/**
 * Titles won in the coliseums, worn under the name like those of Glassfall Vale (src/data/battlefield.js). One is worn
 * at a time, of either kind. Each is read off what World 1 already keeps, so nothing has to be handed out: a hunter
 * who has done it has it.
 */
import { GAUNTLET_BOUTS, normalizeGauntlet } from './gauntlet.js';
import { normalizeCup } from './cup.js';
import { LESSONS, normalizeLessons } from './lessons.js';
import { normalizePvpLog } from './pvpLog.js';
import { FIELD_TITLES, titleById as fieldTitle } from './battlefield.js';

const HALF = GAUNTLET_BOUTS / 2;

/** `so` is how far along they are and `of` how far it is, from { gauntlet, log, cup, lessons, wins }. */
export const COLISEUM_TITLES = [
  { id: 'wellschooled', name: 'the Well-Schooled', line: "Learn all of Ulfgar's lessons.", of: LESSONS.length, so: (r) => r.lessons.done.length },
  { id: 'sandtested', name: 'the Sand-Tested', line: 'Win five bouts of the Gauntlet in one run.', of: HALF, so: (r) => r.gauntlet.top },
  { id: 'gauntletbreaker', name: 'Gauntlet-Breaker', line: 'Beat all ten champions in one run.', of: 1, so: (r) => r.gauntlet.clears },
  { id: 'unrelenting', name: 'the Unrelenting', line: 'Beat all ten in three different weeks.', of: 3, so: (r) => r.gauntlet.clears },
  { id: 'cupbearer', name: 'the Cupbearer', line: 'Win the Colosseum Cup.', of: 1, so: (r) => r.cup.won },
  { id: 'cupkeeper', name: 'Keeper of the Cup', line: 'Win the Colosseum Cup five times.', of: 5, so: (r) => r.cup.won },
  { id: 'duelist', name: 'the Duelist', line: 'Win ten 1v1 matches for Combat Points.', of: 10, so: (r) => r.log.brackets['1v1'].wins },
  { id: 'lastonestanding', name: 'Last One Standing', line: 'Win twenty-five matches for Combat Points, of any size.', of: 25, so: (r) => r.wins },
];
export const coliseumTitle = (id) => COLISEUM_TITLES.find((t) => t.id === id) || null;
/** A title of either kind. */
export const pvpTitle = (id) => fieldTitle(id) || coliseumTitle(id);

/** What titles are read off, from a saved PvP record ({ wins, log, gauntlet, cup, lessons }). */
export const titleRecord = (pvp) => ({ gauntlet: normalizeGauntlet(pvp?.gauntlet), log: normalizePvpLog(pvp?.log), cup: normalizeCup(pvp?.cup), lessons: normalizeLessons(pvp?.lessons), wins: Math.max(0, Number(pvp?.wins) || 0) });
/** How a hunter stands with every Colosseum title: [{ id, name, line, so, of, open }]. */
export const coliseumTitles = (pvp) => {
  const r = titleRecord(pvp);
  return COLISEUM_TITLES.map((t) => {
    const so = Math.min(t.of, t.so(r));
    return { id: t.id, name: t.name, line: t.line, so, of: t.of, open: so >= t.of };
  });
};
export const titleEarned = (id, pvp) => coliseumTitles(pvp).some((t) => t.id === id && t.open);

/** The title a hunter wears, of whichever kind: an id, or null. A Colosseum title that is not theirs is not shown. */
export function titleWorn(field, pvp) {
  if (field?.title) return field.title;
  const id = pvp?.gauntlet?.title;
  return id && titleEarned(id, pvp) ? id : null;
}
export { FIELD_TITLES };
