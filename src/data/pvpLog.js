/**
 * The Colosseum record behind the character screen's PvP tab. World 1 keeps it with the hunter's rating:
 * lifetime arena kills, today's and yesterday's kills / wins / losses, and each bracket's own rating, lifetime and
 * this-week record. Days and weeks are UTC so every player sees the same reset.
 */
export const PVP_BRACKETS = ['1v1', '2v2', '3v3'];

const DAY_MS = 86_400_000;
/** Every bracket's own rating starts here and stays inside the same bounds as the hunter rating. */
export const BRACKET_RATING = 1000;
const ratingOf = (n) => (Number.isFinite(Number(n)) && n !== null && n !== '' ? Math.max(100, Math.min(3000, Math.round(Number(n)))) : BRACKET_RATING);
const CAP = 100_000;

const int = (n) => Math.max(0, Math.min(CAP, Math.round(Number(n) || 0)));
const dayStr = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '');
const weekStr = (s) => (typeof s === 'string' && /^\d{4}-W\d{2}$/.test(s) ? s : '');

/** UTC calendar day, e.g. 2026-12-08. */
export function dayKey(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** ISO week (Monday start, UTC), e.g. 2026-W50. */
export function weekKey(ms) {
  const d = new Date(Math.floor(ms / DAY_MS) * DAY_MS);
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow + 3);
  const year = d.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((d - jan4) / DAY_MS - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

const emptyDay = () => ({ kills: 0, wins: 0, losses: 0 });
const cleanDay = (raw) => ({ kills: int(raw?.kills), wins: int(raw?.wins), losses: int(raw?.losses) });

/** A saved record, made safe: unknown keys dropped and every count bounded. */
export function normalizePvpLog(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const brackets = {};
  for (const mode of PVP_BRACKETS) {
    const b = src.brackets?.[mode] || {};
    brackets[mode] = { rating: ratingOf(b.rating), wins: int(b.wins), losses: int(b.losses), week: weekStr(b.week), weekWins: int(b.weekWins), weekLosses: int(b.weekLosses) };
  }
  return {
    kills: int(src.kills),
    day: dayStr(src.day),
    today: cleanDay(src.today),
    prevDay: dayStr(src.prevDay),
    prev: cleanDay(src.prev),
    brackets,
  };
}

/** Move the day counters on to `ms`'s day before counting something new. */
function rollDay(log, ms) {
  const today = dayKey(ms);
  if (log.day === today) return log.today;
  const yesterday = dayKey(ms - DAY_MS);
  log.prevDay = yesterday;
  log.prev = log.day === yesterday ? log.today : emptyDay();
  log.day = today;
  log.today = emptyDay();
  return log.today;
}

/** One opponent defeated in the arena. Returns the same (normalized) record. */
export function recordPvpKill(raw, ms) {
  const log = normalizePvpLog(raw);
  log.kills = int(log.kills + 1);
  const day = rollDay(log, ms);
  day.kills = int(day.kills + 1);
  return log;
}

/** A bracket's own rating in a saved record. */
export function bracketRating(raw, mode) {
  return normalizePvpLog(raw).brackets[mode]?.rating ?? BRACKET_RATING;
}

/** One rated match finished in `mode`; `delta` moves that bracket's own rating. */
export function recordPvpResult(raw, mode, won, ms, delta = 0) {
  const log = normalizePvpLog(raw);
  const day = rollDay(log, ms);
  day[won ? 'wins' : 'losses'] = int(day[won ? 'wins' : 'losses'] + 1);
  const b = log.brackets[mode];
  if (b) {
    const week = weekKey(ms);
    if (b.week !== week) Object.assign(b, { week, weekWins: 0, weekLosses: 0 });
    b.rating = ratingOf(b.rating + (Number(delta) || 0));
    if (won) { b.wins = int(b.wins + 1); b.weekWins = int(b.weekWins + 1); } else { b.losses = int(b.losses + 1); b.weekLosses = int(b.weekLosses + 1); }
  }
  return log;
}

/** What the PvP tab shows at `ms`: stale days and weeks read as zero, never as the old numbers. */
export function pvpView(raw, ms) {
  const log = normalizePvpLog(raw);
  const today = dayKey(ms);
  const yesterday = dayKey(ms - DAY_MS);
  const week = weekKey(ms);
  const pick = (d) => (log.day === d ? log.today : log.prevDay === d ? log.prev : emptyDay());
  const brackets = {};
  for (const mode of PVP_BRACKETS) {
    const b = log.brackets[mode];
    const current = b.week === week;
    brackets[mode] = { rating: b.rating, wins: b.wins, losses: b.losses, weekWins: current ? b.weekWins : 0, weekLosses: current ? b.weekLosses : 0 };
  }
  return { kills: log.kills, today: pick(today), yesterday: pick(yesterday), brackets };
}
