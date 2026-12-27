import { densCleared, normalizeGroups } from '../src/data/finderRecord.js';
import { finderInstance } from '../src/data/groupFinder.js';

const KEPT_MS = 60_000;
const READ = 300;
/** The quickest of one instance, and the hunters who have cleared the most. */
const QUICKEST = 5;
const SHOWN = 25;

/**
 * What World 1 can tell of an instance before a hunter goes in (`finder_about`: who lives there, and the quickest groups),
 * and who has cleared the most (`finder_records`). Like the Colosseum's standings (server/pvpStandings.js), the saved
 * records are read at most once a minute, and hunters who are in the world count as they stand now.
 */
export function createFinderBoard({ now, send, saved, everyone, monsters, ttl = KEPT_MS }) {
  let kept = { at: -Infinity, rows: [] };
  let reading = null;
  const keyOf = (s) => s.charId || s.userId;
  const read = () => {
    if (now() - kept.at < ttl) return Promise.resolve(kept.rows);
    reading ||= Promise.resolve().then(() => saved(READ))
      .then((rows) => { kept = { at: now(), rows: rows || [] }; })
      .catch((err) => {
        console.warn('finder records', err?.message || err);
        kept = { at: now(), rows: kept.rows };
      })
      .then(() => { reading = null; return kept.rows; });
    return reading;
  };
  async function all() {
    const out = new Map();
    for (const r of await read()) out.set(r.key, { key: r.key, name: r.name, cls: r.cls || null, online: false, groups: normalizeGroups(r.groups) });
    for (const p of everyone()) {
      if (!p.authed || p.gone || p.guest || !p.userId) continue;
      out.set(keyOf(p), { key: keyOf(p), name: p.name, cls: p.classId || null, online: true, groups: normalizeGroups(p.finderGroups) });
    }
    return [...out.values()];
  }
  /** The rows of a board as one hunter is shown them: the first few, and their own wherever it stands. The key is a saved row's: it stays here. */
  function shown(rows, session, most) {
    const mine = keyOf(session);
    const view = ({ key, ...row }, i) => ({ place: i + 1, ...row, ...(key === mine ? { me: true } : {}) });
    const at = rows.findIndex((r) => r.key === mine);
    return { rows: rows.slice(0, most).map(view), you: at >= 0 ? view(rows[at], at) : null, total: rows.length };
  }

  /** Who lives in an instance, the most of a kind last, so that the boss comes first. */
  function foesOf(place) {
    const count = new Map();
    for (const m of monsters()) if (!m.passive && place.instance.contains(m.homeX ?? m.x, m.homeZ ?? m.z)) count.set(m.type, (count.get(m.type) || 0) + 1);
    return [...count].sort((a, b) => (b[0] === place.boss) - (a[0] === place.boss) || a[1] - b[1]);
  }

  async function about(session, id) {
    const place = finderInstance(id);
    if (!place) return false;
    const rows = (await all()).flatMap(({ groups, ...who }) => (groups.dens[id]?.[2] ? [{ ...who, ms: groups.dens[id][2] }] : []))
      .sort((a, b) => a.ms - b.ms || a.name.localeCompare(b.name));
    if (session.gone) return false;
    send(session, 'finder_about', { instance: id, foes: foesOf(place), ...shown(rows, session, QUICKEST) });
    return true;
  }
  async function records(session) {
    const rows = (await all()).flatMap(({ groups, ...who }) => (groups.n ? [{ ...who, dens: densCleared(groups), n: groups.n }] : []))
      .sort((a, b) => b.dens - a.dens || b.n - a.n || a.name.localeCompare(b.name));
    if (session.gone) return false;
    send(session, 'finder_records', shown(rows, session, SHOWN));
    return true;
  }
  return { about, records };
}
