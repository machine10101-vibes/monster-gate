import { GUARD, fromFront, weaponWay } from '../src/data/arenaBlows.js';

/**
 * Guards held up against what comes, in the coliseums and in the vale (src/data/arenaBlows.js says what they are worth).
 * A hunter's screen says when theirs goes up and comes down; what it stops, how worn it is and when it breaks is
 * World 1's to say, and everybody in the match is told.
 *
 * `rules` has: now, tell(match, type, data, only), skills() (server/pvpSkills.js), weaponOf(session), shielded(session)
 * busy(match, session): whether they are in the middle of a swing or a roll, and live(id).
 */
/** Asked for in the middle of a swing, it goes up as the swing ends, and that soon after it still counts as raised in time. */
const ASKED_MS = 150;
export function createGuard(rules) {
  const { now, tell, skills, weaponOf, shielded, busy, live } = rules;

  /** A fighter's guard as it stands now: what has come back since it was last looked at is counted in. */
  const sheet = (match, id) => {
    const t = now();
    let g = match.guards.get(id);
    if (!g) match.guards.set(id, (g = { up: false, raisedAt: -Infinity, fresh: false, meter: GUARD.full, seen: t, restTill: 0, brokenTill: 0, asked: null }));
    if (g.brokenTill) {
      if (t < g.brokenTill) return g;
      Object.assign(g, { meter: GUARD.mended, seen: g.brokenTill, restTill: g.brokenTill, brokenTill: 0 });
    }
    const from = Math.max(g.seen, g.restTill);
    if (!g.up && t > from) g.meter = Math.min(GUARD.full, g.meter + (GUARD.back * (t - from)) / 1000);
    g.seen = t;
    return g;
  };
  const show = (match, id, only = null) => {
    const g = sheet(match, id);
    const rest = g.restTill - now();
    tell(match, 'pvp_guard', { match_id: match.id, id, up: g.up, meter: Math.round(g.meter), ...(rest > 0 ? { rest_ms: rest } : {}), ...(g.brokenTill ? { broken_ms: Math.max(0, g.brokenTill - now()) } : {}) }, only);
  };

  /** Up it goes, if they have one to raise. Told only when something changes. `plain`: it is not meant for the last moment. */
  function raise(match, session, yaw, plain = false) {
    const t = now();
    if (session.pvpDead || t < match.startsAt) return false;
    const g = sheet(match, session.id);
    if (Number.isFinite(yaw)) session.yaw = yaw;
    if (g.up) return true;
    if (g.brokenTill || g.meter < GUARD.least || skills().has(match, session.id, 'stun') || busy(match, session)) {
      g.asked ||= { at: t, plain };
      return false;
    }
    g.asked = null;
    // Raised over and over, it is only a guard: the last moment is for whoever waited for it.
    g.fresh = !plain && t - g.raisedAt >= GUARD.perfectGap;
    g.raisedAt = t;
    g.up = true;
    session.block = true;
    show(match, session.id);
    return true;
  }
  function lower(match, id) {
    const g = match.guards.get(id);
    if (g) g.asked = null;
    if (!g?.up) return false;
    sheet(match, id);
    g.up = false;
    const p = live(id);
    if (p) p.block = false;
    g.restTill = now() + GUARD.restMs;
    show(match, id);
    return true;
  }
  const up = (match, id) => !!match.guards.get(id)?.up;
  /** Whoever still holds theirs, and could not raise it when they asked, has it up as soon as they can. */
  function tick(match) {
    const t = now();
    for (const [id, g] of match.guards) {
      if (!g.asked) continue;
      const p = live(id);
      if (!p || p.pvpMatchId !== match.id || p.pvpDead) g.asked = null;
      else raise(match, p, undefined, g.asked.plain || t - g.asked.at > ASKED_MS);
    }
  }

  /** The share of a blow that somebody's guard stops. */
  const stops = (session) => weaponWay(weaponOf(session)).guard + (shielded(session) ? GUARD.shield : 0);

  /**
   * A blow from (x, z), worth so many blows, comes at somebody. Returns null when no guard is in its way, { perfect }
   * when it stops dead, or { left, broke }: the share of it that gets through, and whether the guard broke with it.
   */
  function meets(match, target, x, z, times = 1) {
    if (!up(match, target.id) || !fromFront(target.x, target.z, target.yaw, x, z)) return null;
    const t = now();
    const g = sheet(match, target.id);
    if (g.fresh && t - g.raisedAt <= GUARD.perfectMs) return { perfect: true };
    g.meter = Math.max(0, g.meter - GUARD.wear * times);
    g.restTill = t + GUARD.restMs;
    const broke = g.meter <= 0;
    if (broke) {
      g.up = false;
      target.block = false;
      g.brokenTill = t + GUARD.brokenMs;
    }
    show(match, target.id);
    return { left: 1 - stops(target), broke };
  }

  /** Some of it given back at once (a sword's finisher). */
  function brace(match, id, some) {
    const g = sheet(match, id);
    if (g.brokenTill || g.meter >= GUARD.full) return;
    g.meter = Math.min(GUARD.full, g.meter + some);
    show(match, id);
  }

  return {
    brace, raise, lower, tick, meets, up, stops, sheet,
    begin: (match) => { match.guards = new Map(); },
    /** For a screen that has just come to the match: every guard that is not whole and at rest. */
    show: (match, to) => { for (const id of match.guards.keys()) show(match, id, to); },
    /** Whoever rises again has a whole one. */
    clear: (match, id) => { if (match.guards?.delete(id)) show(match, id); },
  };
}
