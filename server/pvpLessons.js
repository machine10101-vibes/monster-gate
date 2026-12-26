import { ProtocolError } from './protocol.js';
import { arenaSkill } from '../src/data/arenaSkills.js';
import { AFAR, LESSONS, LESSON_IDS, learned, lessonFor, lessonPlan, normalizeLessons, yieldsAt } from '../src/data/lessons.js';
import { coliseumTitles } from '../src/data/pvpTitles.js';

/** Between two lessons, and before the first blow of one: time to read what it is about. */
const PAUSE_MS = 3_600;
/** The first waits a little longer, for the gates to open and the two to come together. */
const FIRST_MS = 1_500;
/** Whoever was brought to their knees in the last one gets their breath back for this long. */
const DOWN_MS = 2_600;
/** Below this share of their health somebody is mended in a lesson, whenever it is not a bout. */
const LOW = 0.4;
/** A step or a roll out of a finisher's way counts for this long after the roll. */
const ROLLED_MS = 1_000;

/**
 * The lessons on World 1 (src/data/lessons.js). They are given in a practice match against one champion, whom the brain
 * (server/pvpBrain.js) puts through the drill of the lesson that is on. What counts is what World 1 settled anyway:
 * blows as they landed, guards as they met them, shrines as they were taken. Each lesson is kept as it is learned, so
 * whoever leaves halfway has lost nothing.
 *
 * `hall`: now, send, spar(session, lesson) which begins the match, finish(match, winner, reason), mend(match, by, target,
 * amount), shrine(match, on), record(session) in the words of src/data/pvpTitles.js, and save(session).
 */
export function createLessons(world, hall) {
  const { now, send } = hall;

  const pupilOf = (match) => hall.live(match.hunters[0]);
  const masterOf = (match) => hall.live(match.players.find((id) => id !== match.hunters[0]));

  /** What a screen is told of the lesson that is on. */
  const word = (match) => {
    const s = match.lesson;
    const l = s.on;
    return { match_id: match.id, id: l.id, afar: !!l.afar, n: s.at + 1, of: s.plan.length, so: s.so, goal: l.goal, state: s.state, in_ms: Number.isFinite(s.restTill) ? Math.max(0, s.restTill - now()) : 0, done: s.done };
  };
  const tell = (match, more = {}) => { const p = pupilOf(match); if (p) send(p, 'pvp_lesson', { ...word(match), ...more }); };

  function whole(match) {
    for (const p of [pupilOf(match), masterOf(match)]) if (p && p.hp < p.maxHp) hall.mend(match, p, p, p.maxHp);
  }
  /** On to the next lesson of the plan, or to the end of them. */
  function next(match, ms = PAUSE_MS) {
    const s = match.lesson;
    const p = pupilOf(match);
    s.at++;
    hall.shrine(match, false);
    whole(match);
    if (s.at >= s.plan.length) { hall.finish(match, match.teams[0].includes(p.id) ? 0 : 1, 'lessons'); return; }
    s.on = lessonFor(s.plan[s.at], hall.ranged(p));
    Object.assign(s, { so: 0, state: 'on', restTill: now() + ms });
    if (s.on.id === 'shrine') hall.shrine(match, true);
    tell(match);
  }

  /** It came off once more. */
  function count(match) {
    const s = match.lesson;
    const p = pupilOf(match);
    s.so++;
    if (s.so < s.on.goal) { tell(match, { count: true }); return; }
    const { id } = s.on;
    const before = normalizeLessons(p.pvpLessons).done;
    if (!before.includes(id)) {
      const had = coliseumTitles(hall.record(p));
      p.pvpLessons = learned(p.pvpLessons, id);
      s.titles.push(...coliseumTitles(hall.record(p)).filter((t, i) => t.open && !had[i].open).map((t) => t.id));
      hall.save(p);
    }
    if (!s.learned.includes(id)) s.learned.push(id);
    s.done = p.pvpLessons.done;
    s.state = 'done';
    s.nextAt = now() + 1_900;
    s.restTill = s.nextAt;
    tell(match);
  }
  /** It did not, and why, if that can be told: too early or too late. No more than one word on each finisher. */
  const miss = (match, why) => { match.lesson.missed = now(); tell(match, { miss: why }); };

  /** Every blow that lands on somebody, or on nobody, as the match tells it (`land`, server/pvp.js). */
  function heard(match, f) {
    const s = match.lesson;
    if (s.state !== 'on' || match.winner !== undefined) return;
    const p = pupilOf(match);
    const c = masterOf(match);
    if (!p || !c) return;
    const mine = f.attacker === p.id && f.target === c.id;
    const theirs = f.attacker === c.id && f.target === p.id;
    const rolled = now() - (p.pvpRollAt || -Infinity) < ROLLED_MS;
    switch (s.on.id) {
      case 'threes':
        if (!mine || !f.damage) break;
        if (s.on.afar ? f.ranged && Math.hypot(p.x - c.x, p.z - c.z) >= AFAR : f.finish) count(match);
        else if (s.on.afar && f.ranged) miss(match, 'near');
        break;
      case 'guard':
        if (!theirs) break;
        if (f.perfect || (f.guarded && !f.broke)) count(match);
        else if (f.broke) miss(match, 'broke');
        else if (f.damage) miss(match, 'open');
        break;
      case 'evade':
        if (!theirs || !f.finish) break;
        // Rolled out of its reach altogether is as good as rolled under it.
        if (f.evaded || (f.short && rolled)) count(match);
        else if (f.damage) miss(match, rolled ? 'early' : 'late');
        break;
      case 'perfect':
        if (!theirs || !f.finish) break;
        if (f.perfect) count(match);
        else if (f.guarded || f.broke) miss(match, 'early');
        else if (f.damage) miss(match, 'late');
        break;
      case 'opening':
        if (mine && f.edge && f.damage) count(match);
        else if (theirs && f.damage) miss(match, 'late');
        break;
      case 'skills':
        if (mine && f.skill && f.damage) count(match);
        break;
      case 'bout':
        if (mine && c.hp <= c.maxHp * yieldsAt(s.downs)) count(match);
        else if (p.hp <= 1) {
          s.downs = (s.downs || 0) + 1;
          miss(match, 'down');
          whole(match);
          s.restTill = now() + DOWN_MS;
        }
        break;
      default:
    }
  }
  /** Somebody has taken a shrine. */
  function took(match, session) {
    if (match.lesson.state === 'on' && match.lesson.on.id === 'shrine' && !session.champion) count(match);
  }

  function tick(match, t) {
    const s = match.lesson;
    if (s.state === 'done' && t >= s.nextAt) { next(match); return; }
    if (s.on.drill === 'bout' && s.state === 'on') return;
    for (const p of [pupilOf(match), masterOf(match)]) if (p && !p.pvpDead && p.hp < p.maxHp * LOW) hall.mend(match, p, p, p.maxHp);
  }

  /** Nobody learns skills they have none of. */
  const without = (session) => (Object.keys(session.skillsLearned || {}).some((id) => session.skillsLearned[id] && arenaSkill(id)?.hit > 0) ? [] : ['skills']);

  /** Out on the sand: from the lesson asked for, or from the first still to learn. */
  function start(session, from = null) {
    if (from && !LESSON_IDS.includes(from)) throw new ProtocolError('pvp_state', 'There is no such lesson.');
    const plan = lessonPlan(session.pvpLessons, from, without(session));
    const lesson = { plan, at: 0, on: lessonFor(plan[0], hall.ranged(session)), so: 0, state: 'on', restTill: Infinity, nextAt: 0, learned: [], titles: [], done: normalizeLessons(session.pvpLessons).done };
    const match = hall.spar(session, lesson);
    lesson.restTill = match.startsAt + FIRST_MS;
    if (lesson.on.id === 'shrine') hall.shrine(match, true);
    tell(match);
    return match;
  }
  /** `do`: 'start' (from the lesson `id`), or 'next' for whoever would rather go on than have this one come off. */
  function ask(session, msg = {}) {
    if (msg.do !== 'next') return start(session, msg.id ? String(msg.id) : null);
    const match = hall.matchOf(session);
    if (!match?.lesson || match.winner !== undefined) throw new ProtocolError('pvp_state', 'You are not in a lesson.');
    next(match, 1_600);
    return match;
  }

  return {
    ask, start, heard, took, tick,
    /** For the start of the match, or a screen that is back in it. */
    word: (match) => word(match),
    /** For the results: what was learned this time, what is learned in all, and the titles it brought. */
    summary: (match) => ({ learned: match.lesson.learned, done: match.lesson.done, of: LESSONS.length, titles: match.lesson.titles }),
  };
}
