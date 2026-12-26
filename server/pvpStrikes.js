import { ProtocolError } from './protocol.js';
import { arenaSight } from '../src/data/arenas.js';
import { BLOW_MOST } from '../src/data/arenaSkills.js';
import { GUARD, OPENING, gapOf, landsIn, nextStep, weaponWay } from '../src/data/arenaBlows.js';

/** How much sooner than its weapon allows a strike may come in: the wire is not as steady as a hand. The next waits the longer for it. */
const EARLY_MS = 60;
/** What a step on the way there may add to a weapon's reach: as the strike is asked for, and as it lands. */
const LEAN = 0.4;
const FOLLOW = 0.9;
/** World 1 looks at what is due this often (src: its tick), so on average it would be half as much late. */
const HALF_TICK_MS = 33;
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Strikes with the weapon in hand. World 1 takes the strike, tells which of the weapon's three it is, and settles it
 * when the blade gets there (src/data/arenaBlows.js): until then it can be evaded, guarded against or stepped away from,
 * and it stops with whoever swings it.
 *
 * `rules` is what the match does (server/pvp.js): now, random, tell, land, mend, judge, over, live(id), standing, teamOf,
 * skills, guard, weaponOf(session), worth(session, item, target, unseen, match) in health, chance(match, session, target),
 * check(match, session, target) which throws for the vale's camps, blow(session, target, times), dirty(session), push(target,
 * from, metres) and swung(match, session, target, ms, finish), which hears of every strike as it sets out.
 */
export function createStrikes(rules) {
  const { now, random, tell, land, mend, judge, over, live, standing, teamOf, skills, guard, weaponOf } = rules;
  const here = (match, id) => { const p = live(id); return p && p.pvpMatchId === match.id ? p : null; };

  function attack(match, session, targetId) {
    const target = here(match || {}, String(targetId || ''));
    if (!match || over(match) || !target || target.pvpTeam === session.pvpTeam) throw new ProtocolError('pvp_target', 'That opponent is not in your match.');
    const t = now();
    if (t < match.startsAt) throw new ProtocolError('pvp_wait', 'Wait for the gates to open.');
    if (session.pvpDead || target.pvpDead) throw new ProtocolError('pvp_dead', 'You cannot attack while defeated.');
    if (skills.has(match, session.id, 'stun')) throw new ProtocolError('pvp_stunned', 'You are stunned.');
    rules.check(match, session, target);
    const item = weaponOf(session);
    const way = weaponWay(item);
    const ranged = !way.hits;
    const d = far(session, target);
    if (session.zone !== target.zone || d > way.reach + LEAN || Math.abs(session.y - target.y) > 3) throw new ProtocolError('pvp_range', 'Move closer to your opponent.');
    if (skills.hiddenFrom(match, target, session)) throw new ProtocolError('pvp_target', 'You cannot see them.');
    if (!arenaSight(match.arena, session.x, session.z, target.x, target.z)) throw new ProtocolError('pvp_sight', 'Something stands in the way.');
    if (match.sightMost && d > match.sightMost) throw new ProtocolError('pvp_sight', 'You cannot see them through the snow.');
    const hurry = skills.share(match, session.id, 'swift', 'rush');
    const last = match.chains.get(session.id);
    const ready = last ? last.at + last.gap * (1 - hurry) : -Infinity;
    if (t < ready - EARLY_MS) throw new ProtocolError('pvp_cooldown', 'Your weapon is not ready yet.');
    const at = Math.max(t, ready);
    const step = ranged ? 0 : last?.way === way ? nextStep(way, last.at, last.step, at, hurry) : 0;
    const finish = step === 2;
    match.chains.set(session.id, { at, step, gap: gapOf(way, step), way });
    match.lastHit.set(session.id, t);
    session.anim = 1;
    session.move = 0;
    rules.dirty(session);
    guard.lower(match, session.id);
    match.fighters.get(session.id).strikes++;
    const unseen = !!(skills.has(match, session.id, 'hide') || skills.has(match, session.id, 'dance'));
    skills.drop(match, session.id, 'hide');
    const lands = landsIn(way, step, d) * (ranged ? 1 : 1 - hurry);
    match.swings.push({ by: session.id, to: target.id, at: t + lands - HALF_TICK_MS, item, way, step, finish, ranged, unseen, x: session.x, z: session.z });
    // Everybody sees a finisher coming, and whoever it is for is warned.
    if (finish) tell(match, 'pvp_wind', { match_id: match.id, id: session.id, target: target.id, ms: Math.round(lands) });
    rules.swung?.(match, session, target, lands, finish);
    return { step, finish, lands };
  }

  /** What their next blow is worth for an opening they made, which it uses up. */
  const opening = (match, by) => {
    const e = skills.has(match, by.id, 'edge');
    if (e) skills.drop(match, by.id, 'edge');
    return e ? 1 + e.v : 1;
  };
  /** A blow evaded or stopped dead in time: the next one hits harder. */
  const open = (match, p) => skills.put(match, p.id, 'edge', OPENING.s, { v: OPENING.more });
  /** Whoever ran into a perfect guard from close by is left staggering; one who was stunned a moment ago only stumbles. */
  const parried = (match, by) => { if (!skills.stun(match, by, GUARD.parry)) skills.put(match, by.id, 'slow', 1.2); };

  function lands(match, s) {
    const by = here(match, s.by);
    const main = here(match, s.to);
    if (!by) return;
    const from = s.ranged ? s : by;
    const { reach } = s.way;
    const reaches = (f, slack) => Math.hypot(f.x - from.x, f.z - from.z) <= reach + slack && Math.abs(by.y - f.y) <= 3;
    const seen = (f) => arenaSight(match.arena, from.x, from.z, f.x, f.z);
    const foes = [];
    const marks = { step: s.step, ...(s.ranged ? { ranged: true } : {}), ...(s.finish ? { finish: true } : {}) };
    if (main && !main.pvpDead) {
      if (!reaches(main, s.ranged ? 6 : FOLLOW)) land(match, s.by, main, 0, { ...marks, short: true });
      else if (!seen(main)) land(match, s.by, main, 0, { ...marks, blocked: true });
      else foes.push(main);
    }
    const end = (s.finish && s.way.end) || {};
    if (end.sweep) {
      const line = main ? Math.atan2(main.x - by.x, main.z - by.z) : by.yaw;
      for (const f of standing(match, 1 - teamOf(match, s.by))) {
        if (f !== main && reaches(f, 0.3) && Math.cos(Math.atan2(f.x - by.x, f.z - by.z) - line) > 0.35 && seen(f)) foes.push(f);
      }
    }
    if (!foes.length) return;
    const t = now();
    const more = opening(match, by);
    for (const f of foes) {
      if (over(match) || by.pvpDead) break;
      const theirs = match.fighters.get(f.id);
      if (f.pvpInvulnUntil > t) {
        theirs.evades++;
        land(match, s.by, f, 0, { ...marks, evaded: true });
        open(match, f);
        continue;
      }
      const share = s.ranged ? s.way.share : s.way.hits[s.step];
      const met = guard.meets(match, f, from.x, from.z, share * ((s.finish || s.ranged) && s.way.wear ? s.way.wear : 1));
      if (met?.perfect) {
        theirs.perfects++;
        land(match, s.by, f, 0, { ...marks, perfect: true });
        open(match, f);
        if (!s.ranged) parried(match, by);
        break;
      }
      let damage = 0;
      let stopped = 0;
      // A finisher does not miss of itself; and what is met by a guard is met by it.
      if (met || s.finish || random() < rules.chance(match, by, f)) {
        const whole = Math.min(Math.ceil((f.maxHp || 20) * BLOW_MOST), rules.worth(by, s.item, f, s.unseen, match) * share * more);
        damage = Math.min(f.hp, skills.weigh(match, by, f, whole * (met ? met.left : 1)));
        if (met) stopped = Math.max(0, Math.round(whole) - damage);
      }
      const mine = match.fighters.get(s.by);
      if (damage) { mine.hits++; if (s.finish) mine.finishers++; }
      if (met) { theirs.guards++; theirs.stopped += stopped; }
      land(match, s.by, f, damage, { ...marks, ...(met ? { guarded: true } : {}), ...(met?.broke ? { broke: true } : {}), ...(more > 1 && damage ? { edge: true } : {}) });
      rules.struck?.(match, by, damage);
      if (f.hp > 0 && !over(match)) {
        if (met?.broke) skills.stun(match, f, GUARD.stagger, true);
        else if (damage && !met) finisher(match, by, f, end);
      }
      if (damage && end.leech) mend(match, by, by, Math.max(1, Math.round(damage * end.leech)));
      skills.answer(match, by, f, damage, { weapon: true });
    }
    if (end.brace && !over(match)) guard.brace(match, s.by, end.brace);
    judge(match);
  }
  /** What a finisher leaves on whoever it lands on. */
  const finisher = (match, by, f, end) => {
    if (end.bleed) skills.ail(match, by, f, 'bleed', end.bleed);
    if (end.slow) skills.put(match, f.id, 'slow', end.slow);
    if (end.mark) skills.put(match, f.id, 'mark', end.mark[1], { v: end.mark[0] });
    if (end.stun) skills.stun(match, f, end.stun);
    if (end.push) rules.push(match, f, by, end.push);
  };

  function tick(match, t) {
    if (!match.swings.length) return;
    const due = match.swings.filter((s) => s.at <= t).sort((a, b) => a.at - b.at);
    if (!due.length) return;
    match.swings = match.swings.filter((s) => s.at > t);
    for (const s of due) {
      if (over(match)) return;
      // Struck down or stunned by a blow that landed a moment before, they swing at nothing. A shot is away already.
      const by = here(match, s.by);
      if (!s.ranged && (!by || by.pvpDead || skills.has(match, s.by, 'stun'))) continue;
      lands(match, s);
    }
  }
  /** A swing stops with whoever swings it: they rolled out of it, were stunned or fell. */
  const stop = (match, id) => {
    const theirs = match.swings.filter((s) => s.by === id && !s.ranged);
    if (!theirs.length) return;
    match.swings = match.swings.filter((s) => !theirs.includes(s));
    if (theirs.some((s) => s.finish)) tell(match, 'pvp_wind', { match_id: match.id, id, ms: 0 });
  };
  /** Whether a blade of theirs is still on its way. */
  const swinging = (match, id) => match.swings.some((s) => s.by === id && !s.ranged);

  return {
    attack, tick, stop, swinging, opening, open, parried,
    begin: (match) => Object.assign(match, { swings: [], chains: new Map() }),
    /** The next strike is their finisher, if what they hold has one. */
    prime: (match, session) => { const way = weaponWay(weaponOf(session)); if (way.hits) match.chains.set(session.id, { at: now() - way.gaps[1], step: 1, gap: way.gaps[1], way }); },
    /** The next strike is the first of three again. */
    unchain: (match, id) => { const c = match.chains.get(id); if (c) c.step = -1; },
  };
}
