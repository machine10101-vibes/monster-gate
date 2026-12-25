/**
 * The Gauntlet: ten bouts in a row against the Colosseum's champions (src/data/champions.js), alone, at the hunter's
 * own level. Every week draws one card, the same champions in the same coliseums in the same order for everybody, so
 * hunters measure themselves against each other without having to be about at the same hour. World 1 runs it
 * (server/pvpGauntlet.js); it moves no Combat Points.
 */
import { ARENAS } from './arenas.js';
import { CHAMPIONS, championSkill } from './champions.js';
import { weekKey } from './pvpLog.js';

/**
 * The ten bouts, first to last: how well whoever comes out fights, and their share of the hunter's health. Weighed with
 * server/scripts/gauntlet-climb.mjs, which sends World 1's own fighters up it.
 */
export const BOUTS = [
  { skill: 'easy', health: 0.7 },
  { skill: 'easy', health: 0.85 },
  { skill: 'easy', health: 1 },
  { skill: 'even', health: 0.75 },
  { skill: 'even', health: 0.85 },
  { skill: 'even', health: 0.95 },
  { skill: 'even', health: 1.05 },
  { skill: 'hard', health: 0.85 },
  { skill: 'hard', health: 0.95 },
  { skill: 'hard', health: 1.1 },
];
export const GAUNTLET_BOUTS = BOUTS.length;
/** A run is kept this long between two bouts: time for a real match, or a kettle. */
export const RUN_KEPT_MS = 30 * 60_000;
const DAY_MS = 86_400_000;
const MOST_MS = 3_600_000;

/** Dice of the week's own: the same throws on every screen. */
function dice(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The week's card: ten rows { n, champion, arena, skill, health }, every champion once and no coliseum twice running. */
export function gauntletCard(week) {
  const roll = dice(`gauntlet ${week}`);
  const line = CHAMPIONS.map((c) => c.id);
  for (let i = line.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1));
    [line[i], line[j]] = [line[j], line[i]];
  }
  let last = '';
  return BOUTS.map((bout, i) => {
    const left = ARENAS.filter((a) => a.id !== last);
    last = left[Math.floor(roll() * left.length)].id;
    return { n: i + 1, champion: line[i % line.length], arena: last, skill: championSkill(bout.skill).id, health: bout.health };
  });
}

/** The week a moment falls in, and how long is left of it. Weeks turn on Monday, 00:00 UTC, everywhere at once. */
export const gauntletWeek = weekKey;
export function weekLeft(ms) {
  const day = Math.floor(ms / DAY_MS);
  const sinceMonday = (new Date(ms).getUTCDay() + 6) % 7;
  return (day - sinceMonday + 7) * DAY_MS - ms;
}

/**
 * Whether one run beats another: more bouts won, or the same in less time. Only bouts that were won count towards the
 * time, so nobody is worse off for having tried one more.
 */
export const betterRun = (a, b) => a.won > b.won || (a.won === b.won && a.won > 0 && (a.ms < b.ms || !b.ms));

/**
 * A hunter's record there, as it is saved (state.pvp.gauntlet), with anything missing or out of range put right:
 *   week, won, ms, tries   this week's best run, and how many were begun
 *   top, topMs             the best run of any week;  clears  the weeks in which all ten were beaten
 *   title                  the Colosseum title worn (src/data/pvpTitles.js), or null
 */
export function normalizeGauntlet(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const n = (v, most) => Math.min(most, Math.max(0, Math.floor(Number(v) || 0)));
  const week = typeof src.week === 'string' && /^\d{4}-W\d{2}$/.test(src.week) ? src.week : '';
  const won = week ? n(src.won, GAUNTLET_BOUTS) : 0;
  const top = Math.max(won, n(src.top, GAUNTLET_BOUTS));
  return {
    week, won, ms: won ? n(src.ms, MOST_MS) : 0, tries: week ? n(src.tries, 9999) : 0,
    top, topMs: top ? n(src.topMs, MOST_MS) : 0, clears: n(src.clears, 9999), cleared: typeof src.cleared === 'string' && /^\d{4}-W\d{2}$/.test(src.cleared) ? src.cleared : '',
    title: typeof src.title === 'string' && /^[a-z]{1,24}$/.test(src.title) ? src.title : null,
  };
}

/** What the record says of this week: an older week's run is over, and reads as none. */
export function gauntletNow(raw, week) {
  const rec = normalizeGauntlet(raw);
  return rec.week === week ? rec : { ...rec, week, won: 0, ms: 0, tries: 0 };
}

/**
 * Write a bout into a record: `run` is { week, won, ms } as it stands after it, `n` the bout just fought and `won`
 * whether it was won. Returns { record, best: whether this is the week's best so far }.
 */
export function recordBout(raw, run, n, won) {
  const rec = gauntletNow(raw, run.week);
  if (n === 1) rec.tries = Math.min(9999, rec.tries + 1);
  const best = won && betterRun(run, rec);
  if (best) {
    rec.won = run.won;
    rec.ms = run.ms;
    if (betterRun(run, { won: rec.top, ms: rec.topMs })) {
      rec.top = run.won;
      rec.topMs = run.ms;
    }
  }
  if (won && run.won >= GAUNTLET_BOUTS && rec.cleared !== run.week) {
    rec.clears = Math.min(9999, rec.clears + 1);
    rec.cleared = run.week;
  }
  return { record: rec, best };
}
