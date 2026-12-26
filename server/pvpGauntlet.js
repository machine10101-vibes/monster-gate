import { ProtocolError } from './protocol.js';
import { championById } from '../src/data/champions.js';
import { arenaById } from '../src/data/arenas.js';
import { GAUNTLET_BOUTS, RUN_KEPT_MS, gauntletCard, gauntletNow, gauntletWeek, normalizeGauntlet, recordBout, weekLeft } from '../src/data/gauntlet.js';
import { coliseumTitle, coliseumTitles, titleEarned } from '../src/data/pvpTitles.js';

/**
 * The Gauntlet (src/data/gauntlet.js) on World 1: one hunter against the week's ten champions, one bout after another.
 * Each bout is a match like any other in the Colosseum, for no Combat Points; what is kept is how far they came and in
 * what time. A run ends with the first bout lost or walked out of. Between bouts, or when a real match calls the
 * hunter away in the middle of one, it waits for them.
 *
 * `hall`: now, matchOf(session), spar(session, bout), save(session) and send.
 */
export function createGauntlet(world, hall) {
  const { now, send } = hall;
  /** Runs under way, by the hunter's saved row: { week, won, ms, at }. */
  const runs = new Map();
  const keyOf = (p) => p.charId || p.userId;
  const runOf = (p) => {
    const run = runs.get(keyOf(p));
    if (!run) return null;
    if (run.week === gauntletWeek(now()) && now() - run.at <= RUN_KEPT_MS) return run;
    runs.delete(keyOf(p));
    return null;
  };
  const boutOf = (week, n) => gauntletCard(week)[n - 1] || null;

  /** Into the next bout of the hunter's run, or the first of a new one. `fresh` drops the run they are on. */
  function enter(session, { fresh = false } = {}) {
    if (fresh) runs.delete(keyOf(session));
    const week = gauntletWeek(now());
    const run = runOf(session) || { week, won: 0, ms: 0, at: now() };
    const bout = boutOf(run.week, run.won + 1);
    const match = hall.spar(session, bout, { n: bout.n, of: GAUNTLET_BOUTS, run });
    run.at = now();
    runs.set(keyOf(session), run);
    return match;
  }

  /** A bout is over: `p` is the hunter in it, who may be away from their screen. What the results say of the run. */
  function settle(match, p, won) {
    const { n, run } = match.gauntlet;
    if (won) {
      run.won = n;
      run.ms += Math.max(0, match.endedAt - match.startsAt);
    }
    run.at = now();
    const before = coliseumTitles(standing(p));
    const { record, best } = recordBout(p.pvpGauntlet, run, n, won);
    p.pvpGauntlet = record;
    hall.save(p);
    // A week that turned while they fought has a card of its own: there is no next bout on the old one.
    const over = !won || n >= GAUNTLET_BOUTS || run.week !== gauntletWeek(now());
    if (over) runs.delete(keyOf(p));
    const next = over ? null : boutOf(run.week, n + 1);
    const titles = coliseumTitles(standing(p)).filter((t, i) => t.open && !before[i].open).map((t) => t.id);
    match.gauntlet.told = {
      n, of: GAUNTLET_BOUTS, won: run.won, ms: run.ms, over, best, record, titles,
      ...(next ? { next: { n: next.n, champion: next.champion, name: championById(next.champion).name, title: championById(next.champion).title, arena: next.arena, arena_name: arenaById(next.arena).name, skill: next.skill } } : {}),
    };
    return match.gauntlet.told;
  }
  /** Out of a bout before it was settled. Being called to a real match costs nothing; walking out ends the run. */
  function left(match, p, reason) {
    if (reason !== 'called') runs.delete(keyOf(p));
  }

  const standing = (p) => ({ wins: p.pvpWins, log: p.pvpLog, gauntlet: p.pvpGauntlet, cup: p.pvpCup, lessons: p.pvpLessons });
  /** What the Gauntlet's page shows a hunter: the week, how long is left of it, their record and the run they are on. */
  const state = (session) => {
    const week = gauntletWeek(now());
    const run = runOf(session);
    return {
      week, ends_in: weekLeft(now()), record: gauntletNow(session.pvpGauntlet, week),
      run: run && run.won ? { won: run.won, ms: run.ms, kept_ms: Math.max(0, RUN_KEPT_MS - (now() - run.at)) } : null,
    };
  };

  /** Wear one of the Colosseum's titles, or none. A title from the vale comes off for it, and the other way round. */
  function wear(session, id) {
    if (id && !coliseumTitle(id)) throw new ProtocolError('pvp_state', 'There is no such title.');
    if (id && !titleEarned(id, standing(session))) throw new ProtocolError('pvp_state', 'You have not earned that title.');
    session.pvpGauntlet = { ...normalizeGauntlet(session.pvpGauntlet), title: id || null };
    session.pvpTitle = id || null;
    const off = !!id && !!session.pvpField?.title;
    if (off) session.pvpField = { ...session.pvpField, title: null };
    hall.save(session, off ? { field: session.pvpField } : {});
    world.dirty.add(session.id);
    if (off) send(session, 'bf_record', { record: session.pvpField });
    send(session, 'pvp_gauntlet', state(session));
    return true;
  }

  return { enter, settle, left, state, wear, runs };
}
