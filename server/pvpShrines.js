import { ARENA_CENTRE } from '../src/data/arenas.js';
import { SHRINE_BURNS_MS, SHRINE_FIRST_MS, SHRINE_IDS, SHRINE_POWERS, SHRINE_REACH, SHRINE_REST_MS, SHRINE_WAKE_MS } from '../src/data/arenaSkills.js';

/**
 * The two power shrines of a coliseum. One at a time wakes, in sight of everybody, burns, and gives its power to
 * whoever reaches it first; the next to wake is always the one on the other side, so nobody can sit on either. Sudden
 * death puts them out.
 *
 * `rules`: now, random, over(match), fighters(match) (those still standing), give(match, session, power) and tell.
 */
export function createShrines({ now, random, over, fighters, give, tell }) {
  const say = (match, state, more = {}, only = null) => {
    const s = match.shrine;
    tell(match, 'pvp_shrine', { match_id: match.id, at: s.side, power: s.power, state, in_ms: Math.max(0, Math.round(s.until - now())), ...more }, only);
  };
  const rest = (match, ms) => {
    const s = match.shrine;
    s.state = 'dark';
    s.until = now() + ms;
    s.side = 1 - s.side;
  };
  return {
    /** For a hunter who is back in the match: the shrine that is awake, if one is. */
    show(match, id) {
      if (match.shrine?.state === 'wake' || match.shrine?.state === 'lit') say(match, match.shrine.state, {}, id);
    },
    begin(match) {
      match.shrine = { side: random() < 0.5 ? 0 : 1, power: null, state: 'dark', until: match.startsAt + SHRINE_FIRST_MS };
    },
    /** In a lesson (server/pvpLessons.js) one wakes at once, when it is wanted, and none does before. */
    call(match, on) {
      const s = match.shrine;
      if (!s || s.state === 'out') return;
      if (!on && (s.state === 'wake' || s.state === 'lit')) say(match, 'cold');
      s.state = 'dark';
      s.until = on ? now() : Infinity;
    },
    tick(match, t) {
      const s = match.shrine;
      if (!s || s.state === 'out' || over(match)) return;
      if (t >= match.suddenAt) {
        s.state = 'out';
        s.until = t;
        say(match, 'out');
        return;
      }
      if (s.state === 'lit') {
        const c = match.arena.shrines[s.side];
        const near = fighters(match)
          .map((p) => ({ p, d: Math.hypot(p.x - ARENA_CENTRE.x - c.x, p.z - ARENA_CENTRE.z - c.z) }))
          .filter((x) => x.d <= SHRINE_REACH)
          .sort((a, b) => a.d - b.d)[0]?.p;
        if (near) {
          say(match, 'taken', { by: near.id });
          match.fighters.get(near.id).shrines++;
          give(match, near, SHRINE_POWERS[s.power]);
          rest(match, SHRINE_REST_MS);
          return;
        }
      }
      if (t < s.until) return;
      if (s.state === 'dark') {
        // Never the same power twice running.
        const left = SHRINE_IDS.filter((id) => id !== s.power);
        s.power = left[Math.min(left.length - 1, Math.floor(random() * left.length))];
        s.state = 'wake';
        s.until = t + SHRINE_WAKE_MS;
        say(match, 'wake');
      } else if (s.state === 'wake') {
        s.state = 'lit';
        s.until = t + SHRINE_BURNS_MS;
        say(match, 'lit');
      } else {
        say(match, 'cold');
        rest(match, SHRINE_REST_MS);
      }
    },
  };
}
