import { ProtocolError } from './protocol.js';
import { ARENA_CENTRE } from '../src/data/arenas.js';
import { CHAMPIONS } from '../src/data/champions.js';
import { GEAR, isToolGear } from '../src/data/catalog.js';
import { xpForLevel } from '../src/data/gathering.js';
import { drawChampions, measureOf } from './pvpChampions.js';

/** The most hunters who may watch one match. */
const WATCHERS_MOST = 40;
/** One hunter does not go from match to match faster than this. */
const WATCH_GAP_MS = 800;
const CHEER_GAP_MS = 2_500;
/** Hunters are told that a match has begun no more often than this. */
const TELL_GAP_MS = 45_000;
/** The champions fight each other as hunters of this level would, whoever is watching: everybody sees the same bout. */
export const SHOW_LEVEL = 40;
/** What the champions' bouts are: mostly duels, which are the easiest to follow. */
const SHOW_MODES = ['1v1', '2v2', '1v1', '3v3'];
const KINDS = ['ranked', 'duel', 'gauntlet', 'practice', 'show'];

let showMeasure = null;
/** What a hunter of SHOW_LEVEL usually brings: health by level, a sword and armour near the best they may wear. */
function measureOfShow() {
  if (showMeasure) return showMeasure;
  const p = { maxHp: 20 + 10 * (SHOW_LEVEL - 1), combatArmor: {} };
  for (const s of ['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit']) p[`${s}Xp`] = xpForLevel(SHOW_LEVEL, s);
  const may = (g) => ['reqStrength', 'reqAttack', 'reqDefense', 'reqLevel'].every((k) => (g[k] || 0) <= SHOW_LEVEL);
  const swords = GEAR.filter((g) => g.type === 'weapon' && g.item && g.wtype === 'onesword' && !isToolGear(g) && may(g)).sort((a, b) => a.item.dmg - b.item.dmg);
  p.combatWeapon = swords[Math.floor(swords.length * 0.75)]?.id || null;
  const best = {};
  for (const g of GEAR) {
    if (g.type !== 'armor' || !['helm', 'chest', 'legs', 'arms', 'boots'].includes(g.slot) || !may(g) || g.reqAgility || g.reqSpirit || g.reqStrength) continue;
    if (!best[g.slot] || (g.def || 0) > best[g.slot].def) best[g.slot] = g;
  }
  p.combatArmor = Object.fromEntries(Object.entries(best).map(([slot, g]) => [slot, g.id]));
  return (showMeasure = measureOf([p]));
}

/**
 * Watching a match. Whoever watches is in the match's own zone with it, so World 1 tells their screen what it tells the
 * fighters'; but they are none of its fighters, nobody sees them (`inAoi`, server/protocol.js), and like a fallen hunter
 * they can neither move nor act. They come from wherever they stood and go back there after, as they were. Watching asks
 * no level of anybody. When nobody is fighting the champions will, against each other, for as long as somebody watches.
 *
 * `hall` is the Colosseum (server/pvp.js): matches, live, send, tell, now, random, over, busy, fit, startFrame(match, p),
 * show(match, id), exhibit(...), sendHome(match, p, reason) and settle(match).
 */
export function createWatch(world, hall) {
  const { matches, live, send, tell, now, over } = hall;
  let toldAt = -Infinity;
  let shows = 0;

  const kindOf = (match) => (match.show ? 'show' : match.gauntlet ? 'gauntlet' : match.practice ? 'practice' : match.friendly ? 'duel' : 'ranked');
  const watchersOf = (match) => [...match.watchers].map((id) => live(world, id)).filter((p) => p && p.pvpWatching && p.pvpMatchId === match.id);
  /** Whether everybody fighting lets this hunter look on. */
  const welcome = (match, p) => match.hunters.every((id) => {
    const f = live(world, id);
    return !f || (f.pvpPrefs?.watched !== false && !world.social.unwelcome(f.userId, p.userId));
  });
  const open = (match, p) => !match.field && !over(match) && !match.hunters.includes(p.id) && welcome(match, p);

  /** The matches a hunter could watch now, those between hunters first. */
  function list(p) {
    const t = now();
    return [...matches.values()].filter((m) => open(m, p)).sort((a, b) => KINDS.indexOf(kindOf(a)) - KINDS.indexOf(kindOf(b)) || a.startsAt - b.startsAt).slice(0, 20).map((m) => ({
      id: m.id, mode: m.mode, kind: kindOf(m), arena: m.arena.id, ms: t - m.startsAt, watchers: m.watchers.size,
      ...(m.gauntlet ? { bout: m.gauntlet.n, of: m.gauntlet.of } : {}),
      teams: m.teams.map((ids) => ids.map((id) => {
        const { name, level, cls, champion } = m.fighters.get(id);
        const f = live(world, id);
        return { name, level, cls, ...(champion ? { champion } : {}), hp: f && f.pvpMatchId === m.id && !f.pvpDead ? Math.round((f.hp / (f.maxHp || 20)) * 100) : 0 };
      })),
    }));
  }

  /** Everybody there hears how many are watching. */
  const count = (match) => tell(match, 'pvp_watchers', { match_id: match.id, n: match.watchers.size });

  /** Up into the stands. */
  function seat(match, p) {
    p.pvpReturnPose = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, zone: p.zone };
    p.pvpReturnHp = p.hp;
    Object.assign(p, { pvpMatchId: match.id, pvpWatching: true, pvpTeam: null, pvpDead: true, pvpPlacedAt: now(), zone: `colosseum:${match.id}`, x: ARENA_CENTRE.x, y: ARENA_CENTRE.y, z: ARENA_CENTRE.z, yaw: 0, move: 0, anim: 0 });
    match.watchers.add(p.id);
    world.dirty.add(p.id);
    world.sendSnapshot(p);
    world.social.onZone(p, p.pvpReturnPose.zone);
    send(p, 'pvp_match_start', { ...hall.startFrame(match, p), watching: true, kind: kindOf(match), watchers: match.watchers.size, ran_for: Math.max(0, now() - match.startsAt) });
    hall.show(match, p.id);
    count(match);
  }

  /** `ref`: { id } a match on the list, or { show: true } the champions' own bout, which begins if none is on. */
  function watch(p, ref = {}) {
    if (!p.userId || p.guest) throw new ProtocolError('auth', 'Sign in to watch the Colosseum.');
    const t = now();
    if (t - (p.pvpWatchAt ?? -WATCH_GAP_MS) < WATCH_GAP_MS) throw new ProtocolError('pvp_watch', 'Wait a moment before the next match.');
    if (p.pvpProposalId) throw new ProtocolError('pvp_watch', 'Answer the match you were offered first.');
    const from = matches.get(p.pvpMatchId);
    if (from && !p.pvpWatching) throw new ProtocolError('pvp_state', 'Finish what you are doing first.');
    if (!from && hall.busy(p)) throw new ProtocolError('pvp_state', 'Finish what you are doing first.');
    if (!hall.fit(p)) throw new ProtocolError('pvp_state', 'Get back on your feet first.');
    p.pvpWatchAt = t;
    const match = ref.show === true ? [...matches.values()].find((m) => m.show && !over(m)) || show() : matches.get(String(ref.id || ''));
    if (match && match === from) return true;
    if (!match || !open(match, p)) throw new ProtocolError('pvp_watch', 'That match is over.');
    if (match.watchers.size >= WATCHERS_MOST) throw new ProtocolError('pvp_watch', 'The stands are full.');
    if (from) hall.sendHome(from, p, 'moved');
    seat(match, p);
    return true;
  }
  /** The champions fight each other. */
  function show() {
    const mode = SHOW_MODES[shows % SHOW_MODES.length];
    const size = Number(mode[0]);
    const drawn = drawChampions(Math.min(CHAMPIONS.length, size * 2), hall.random);
    const match = hall.exhibit(mode, [drawn.slice(0, size), drawn.slice(size)], measureOfShow(), 'hard');
    match.show = true;
    shows++;
    return match;
  }

  /** Somebody who was watching has gone home (sendHome, server/pvp.js). The champions stop when nobody is left to see it. */
  function gone(match, p) {
    match.watchers.delete(p.id);
    if (!match.finished) count(match);
    if (match.show && !match.watchers.size && !over(match)) {
      match.winner = 0;
      match.reason = 'over';
      match.endedAt = now();
    }
  }
  /** Those who watched one match are taken to the next the same hunters fight. */
  function follow(crowd, next) {
    for (const p of crowd) {
      if (!open(next, p)) continue;
      const from = matches.get(p.pvpMatchId);
      if (from && from !== next && p.pvpWatching) hall.sendHome(from, p, 'moved');
      if (!p.pvpMatchId) seat(next, p);
    }
  }

  /** A match between hunters has begun: those who are free may come and see it. */
  function announce(match) {
    const t = now();
    if (match.practice || match.field || t - toldAt < TELL_GAP_MS) return 0;
    let n = 0;
    for (const p of world.players.values()) {
      if (!live(world, p.id) || p.guest || !p.userId || p.pvpProposalId || p.pvpMatchId || hall.busy(p) || !hall.fit(p) || p.pvpPrefs?.calls === false || !open(match, p)) continue;
      send(p, 'pvp_on', { match_id: match.id, mode: match.mode, kind: kindOf(match), names: match.teams.map((ids) => ids.map((id) => match.fighters.get(id).name)) });
      n++;
    }
    if (n) toldAt = t;
    return n;
  }

  /** A cheer for one of the teams: everybody there hears it. */
  function cheer(p, team) {
    const match = matches.get(p.pvpMatchId);
    if (!match || !p.pvpWatching) throw new ProtocolError('pvp_watch', 'You are not watching a match.');
    const t = now();
    if (t - (p.pvpCheerAt ?? -CHEER_GAP_MS) < CHEER_GAP_MS) return false;
    p.pvpCheerAt = t;
    tell(match, 'pvp_cheer', { match_id: match.id, team: Number(team) === 1 ? 1 : 0, id: p.id, name: p.name });
    return true;
  }

  return { list, watch, gone, follow, announce, cheer, watchersOf };
}
