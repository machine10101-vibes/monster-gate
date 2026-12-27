/**
 * What a hunter has done with groups of the Group Finder: how many instances they cleared, and how quickly. World 1
 * writes it (server/finderRuns.js) beside the Colosseum's records, in the part of a save that no page writes: pvp.groups.
 *
 *   { n, dens: { [instance]: [n, best, fair] } }
 *
 * `n` groups that cleared it, `best` the quickest of them in milliseconds, `fair` the quickest among hunters the instance
 * is meant for, which is the one that counts for the standings. 0 where there is none.
 */

/** A time counts for the standings while nobody in the group is further above the instance's level than this. */
export const FAIR_ABOVE = 15;
/** A group that lets others wear the boss down has cleared it, but in no time worth keeping: it must have done this share itself. */
export const OWN_SHARE = 0.7;

const MOST = 100_000;
const LONGEST = 6 * 3600_000;
const whole = (v, most) => Math.max(0, Math.min(most, Math.round(Number(v)) || 0));

export function normalizeGroups(raw) {
  const dens = {};
  for (const [id, row] of Object.entries(raw?.dens && typeof raw.dens === 'object' ? raw.dens : {}).slice(0, 80)) {
    if (!/^[a-z]{2,24}$/.test(id) || !Array.isArray(row)) continue;
    const [n, best, fair] = [whole(row[0], MOST), whole(row[1], LONGEST), whole(row[2], LONGEST)];
    if (n) dens[id] = [n, best, fair];
  }
  return { n: Math.max(whole(raw?.n, MOST), ...Object.values(dens).map((d) => d[0]), 0), dens };
}

const quicker = (a, b) => (a && b ? Math.min(a, b) : a || b);
/**
 * The record after one more instance. `ms` null: cleared, but the time does not count (they came late, or others did the
 * work). Returns { groups, mark: what the hunter is told of it: { n, was, ms, first, best } }.
 */
export function groupsAfter(raw, id, { ms = null, fair = false } = {}) {
  const groups = normalizeGroups(raw);
  const [n, best, ranked] = groups.dens[id] || [0, 0, 0];
  const time = ms ? whole(ms, LONGEST) : 0;
  groups.dens[id] = [Math.min(MOST, n + 1), quicker(best, time), quicker(ranked, fair ? time : 0)];
  groups.n = Math.min(MOST, groups.n + 1);
  return { groups, mark: { n: n + 1, was: best, ms: time, first: !n, best: !!time && !!best && time < best } };
}

/** How many different instances a hunter has cleared. */
export const densCleared = (groups) => Object.keys(groups?.dens || {}).length;
