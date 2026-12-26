import { PVP_BRACKETS, normalizePvpLog } from '../src/data/pvpLog.js';
import { gauntletNow, gauntletWeek } from '../src/data/gauntlet.js';
import { normalizeCup } from '../src/data/cup.js';

const KEPT_MS = 60_000;
const SHOWN = 25;
const READ = 200;
export const BOARDS = ['all', ...PVP_BRACKETS, 'cup', 'gauntlet'];

/**
 * The Colosseum's standings: every hunter who has fought there by their Combat Points, by each bracket's own, and by
 * the Cups they have won (src/data/cup.js), and by how far they have come in this week's Gauntlet
 * (src/data/gauntlet.js), the quicker of two level runs first. The
 * saved records are read at most once a minute; hunters who are in the world are counted as they stand now.
 */
export function createStandings(world, { now, send, ttl = KEPT_MS }) {
  let kept = { at: -Infinity, rows: [] };
  let reading = null;
  const read = () => {
    if (now() - kept.at < ttl) return Promise.resolve(kept.rows);
    reading ||= Promise.resolve(world.persist?.pvpStandings?.(READ, gauntletWeek(now())) || [])
      .then((rows) => { kept = { at: now(), rows: rows || [] }; })
      .catch((err) => {
        // Whoever is in the world still has a place; the rest come back when they can be read.
        console.warn('pvp standings', err?.message || err);
        kept = { at: now(), rows: kept.rows };
      })
      .then(() => { reading = null; return kept.rows; });
    return reading;
  };

  /** Everybody's standing, best first: { key, name, cls, online, points, wins, losses } for one board, { won, finals, rounds } for the Cup's, or { won, ms } for the Gauntlet's. */
  async function table(board) {
    const all = new Map();
    for (const row of await read()) all.set(row.key, { key: row.key, name: row.name, cls: row.cls || null, online: false, pvp: row.pvp || {} });
    for (const p of world.players.values()) {
      if (!p.authed || p.gone || p.guest || !p.userId) continue;
      const key = p.charId || p.userId;
      all.set(key, { key, name: p.name, cls: p.classId || all.get(key)?.cls || null, online: true, pvp: { rating: p.pvpRating, wins: p.pvpWins, losses: p.pvpLosses, log: p.pvpLog, gauntlet: p.pvpGauntlet, cup: p.pvpCup } });
    }
    const rows = [];
    if (board === 'cup') {
      for (const { pvp, ...who } of all.values()) {
        const { won, finals, rounds } = normalizeCup(pvp.cup);
        if (rounds) rows.push({ ...who, points: Number(pvp.rating) || 1000, won, finals, rounds });
      }
      return rows.sort((a, b) => b.won - a.won || b.finals - a.finals || b.rounds - a.rounds || a.name.localeCompare(b.name));
    }
    if (board === 'gauntlet') {
      const week = gauntletWeek(now());
      for (const { pvp, ...who } of all.values()) {
        const run = gauntletNow(pvp.gauntlet, week);
        if (run.won) rows.push({ ...who, points: Number(pvp.rating) || 1000, won: run.won, ms: run.ms });
      }
      return rows.sort((a, b) => b.won - a.won || a.ms - b.ms || a.name.localeCompare(b.name));
    }
    for (const { pvp, ...who } of all.values()) {
      const s = board === 'all' ? pvp : normalizePvpLog(pvp.log).brackets[board];
      const wins = s?.wins | 0;
      const losses = s?.losses | 0;
      if (wins + losses) rows.push({ ...who, points: Number(s.rating) || 1000, wins, losses });
    }
    return rows.sort((a, b) => b.points - a.points || b.wins - a.wins || a.losses - b.losses || a.name.localeCompare(b.name));
  }

  async function show(session, board) {
    const which = BOARDS.includes(board) ? board : 'all';
    const t = now();
    if (t - (session.pvpStandingsAt ?? -1000) < 250) return false;
    session.pvpStandingsAt = t;
    const rows = await table(which);
    if (session.gone) return false;
    const mine = session.charId || session.userId;
    // The key is the hunter's saved row: it stays here.
    const view = ({ key, ...row }, i) => ({ place: i + 1, ...row, ...(key === mine ? { me: true } : {}) });
    const at = rows.findIndex((r) => r.key === mine);
    send(session, 'pvp_standings', { board: which, total: rows.length, rows: rows.slice(0, SHOWN).map(view), you: at >= 0 ? view(rows[at], at) : null });
    return true;
  }
  return { show, table };
}
