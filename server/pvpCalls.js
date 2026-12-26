import { randomBytes } from 'node:crypto';
import { ProtocolError } from './protocol.js';

/** How long a hunter has to take up a challenge. */
const CHALLENGE_MS = 30_000;
/** After a no, the same hunter is not asked by the same one again for this long. */
const DECLINED_MS = 60_000;
/** Challenges one hunter may send: one in this long. */
const CHALLENGE_GAP_MS = 2_500;
/** A bracket with somebody waiting is called out when they sign up, and again this often while they wait. */
const CALL_AGAIN_MS = 180_000;
/** No bracket is called out more often than this, however often hunters come and go. */
const CALL_GAP_MS = 45_000;

/**
 * Getting a fight outside the lists: a hunter may challenge another to a friendly duel, which moves no points and no
 * record, with their own strength or on even footing (src/data/evenFooting.js), and hunters who are free are told when somebody is waiting for an opponent. What a hunter does not want to
 * hear they turn off (`pvp_prefs`).
 */
export function createPvpCalls(world, hall) {
  const { live, busy, fit, now, send, begin } = hall;
  const challenges = new Map();
  const declined = new Map();
  const called = new Map();
  /** One bracket in one tier of levels. */
  const spot = (mode, tier) => `${mode}:${tier}`;
  /** Brackets somebody has just signed up for, to be called out as soon as they may be. */
  const wanted = new Set();
  const wants = (p, what) => p.pvpPrefs?.[what] !== false;
  const level = (p) => hall.levelOf(p);

  /* ------------------------------------------------ challenges ------------------------------------------------ */

  const drop = (c, status, message) => {
    if (!challenges.delete(c.id)) return;
    const from = live(world, c.from);
    const to = live(world, c.to);
    if (from) send(from, 'pvp_challenge', { id: c.id, status, name: c.toName, ...(message ? { message } : {}) });
    if (to && status !== 'declined') send(to, 'pvp_challenged', { id: c.id, status: 'gone' });
  };
  const of = (id) => [...challenges.values()].filter((c) => c.from === id || c.to === id);
  /** Why a hunter cannot be drawn into a duel right now, or null. */
  const unfree = (p, self) => {
    const young = hall.tooYoung(p, self);
    if (young) return young;
    if (busy(p)) return self ? 'Finish what you are doing first.' : `${p.name} is in the middle of something.`;
    if (p.pvpProposalId) return self ? 'Answer the match you were offered first.' : `${p.name} is about to enter a match.`;
    if (p.pvpQueued && hall.partyQueued(p.id)) return self ? 'Your party is on the list. Leave it first.' : `${p.name} is signed up with their party.`;
    if (hall.inCup?.(p)) return self ? 'You are still in the Cup.' : `${p.name} is in the Cup.`;
    if (!fit(p)) return self ? 'Get back on your feet first.' : `${p.name} has fallen.`;
    return null;
  };

  function challenge(session, ref, { even = false } = {}) {
    if (!session.userId || session.guest) throw new ProtocolError('auth', 'Sign in to challenge another hunter.');
    const name = String(ref || '').toLowerCase();
    const target = world.players.get(String(ref || '')) || [...world.players.values()].find((p) => p.name?.toLowerCase() === name);
    if (!target || !live(world, target.id)) throw new ProtocolError('pvp_challenge', 'That hunter is not online.');
    if (target.id === session.id) throw new ProtocolError('pvp_challenge', 'You cannot challenge yourself.');
    if (target.guest || !target.userId) throw new ProtocolError('pvp_challenge', 'Guests cannot enter the Colosseum.');
    const t = now();
    if (t - (session.pvpChallengeAt ?? -CHALLENGE_GAP_MS) < CHALLENGE_GAP_MS) throw new ProtocolError('pvp_challenge', 'Wait a moment before the next challenge.');
    session.pvpChallengeAt = t;
    const why = unfree(session, true) || unfree(target, false);
    if (why) throw new ProtocolError('pvp_challenge', why);
    // A hunter who has blocked or ignored them does not hear of it, and nor is it said why.
    if (!wants(target, 'duels') || world.social.unwelcome(target.userId, session.userId)) throw new ProtocolError('pvp_challenge', `${target.name} is not taking challenges.`);
    if (t < (declined.get(`${session.id}>${target.id}`) || 0)) throw new ProtocolError('pvp_challenge', `${target.name} said not now. Give them a minute.`);
    // Whoever has just been challenged by the hunter they are challenging has the answer: yes.
    const mutual = [...challenges.values()].find((c) => c.from === target.id && c.to === session.id);
    if (mutual && mutual.even !== (even === true)) throw new ProtocolError('pvp_challenge', `${target.name} has challenged you ${mutual.even ? 'on even footing' : 'with your own strength'}. Answer that first.`);
    if (mutual) return answer(session, mutual.id, true);
    if ([...challenges.values()].some((c) => c.to === target.id)) throw new ProtocolError('pvp_challenge', `${target.name} already has a challenge to answer.`);
    for (const c of of(session.id)) if (c.from === session.id) drop(c, 'cancelled');
    const c = { id: randomBytes(9).toString('hex'), from: session.id, to: target.id, fromName: session.name, toName: target.name, even: even === true, expiresAt: now() + CHALLENGE_MS };
    challenges.set(c.id, c);
    send(session, 'pvp_challenge', { id: c.id, status: 'sent', name: target.name, even: c.even, expires_in: CHALLENGE_MS });
    send(target, 'pvp_challenged', { id: c.id, status: 'open', even: c.even, from: { id: session.id, name: session.name, level: level(session), cls: session.classId || null, rating: Number(session.pvpRating) || 1000 }, expires_in: CHALLENGE_MS });
    return true;
  }

  function answer(session, id, accept) {
    const c = challenges.get(String(id || ''));
    if (!c || c.to !== session.id || c.expiresAt <= now()) throw new ProtocolError('pvp_challenge', 'That challenge is over.');
    if (!accept) {
      declined.set(`${c.from}>${c.to}`, now() + DECLINED_MS);
      drop(c, 'declined', `${c.toName} said not now.`);
      return false;
    }
    const from = live(world, c.from);
    const why = !from ? `${c.fromName} is no longer online.` : unfree(session, true) || unfree(from, false);
    if (why) {
      drop(c, 'cancelled', 'The duel could not begin.');
      throw new ProtocolError('pvp_challenge', why);
    }
    challenges.delete(c.id);
    for (const p of [from, session]) {
      hall.unqueue(p);
      for (const other of of(p.id)) drop(other, 'cancelled', `${p.id === other.to ? other.toName : other.fromName} has gone to another duel.`);
    }
    send(from, 'pvp_challenge', { id: c.id, status: 'accepted', name: c.toName });
    send(session, 'pvp_challenged', { id: c.id, status: 'gone' });
    begin('1v1', [from], [session], { friendly: true, even: c.even });
    return true;
  }

  /** The challenger thinks better of it. */
  function withdraw(session) {
    const mine = of(session.id).filter((c) => c.from === session.id);
    for (const c of mine) drop(c, 'cancelled');
    return !!mine.length;
  }
  /** A hunter who has left the world, or gone into a match, answers nobody. */
  function clear(session, message) {
    for (const c of of(session.id)) drop(c, 'cancelled', c.to === session.id ? message || `${c.toName} is no longer free.` : undefined);
  }

  /* ------------------------------------------------ calls to arms ------------------------------------------------ */

  /** Tell every free hunter of a tier that `mode` wants fighters there. Nobody is named: who it is comes out in the coliseum. */
  function call(mode, tier) {
    const waiting = hall.waitingIn(mode, tier);
    const at = spot(mode, tier);
    const t = now();
    if (!waiting || t - (called.get(at) ?? -CALL_GAP_MS) < CALL_GAP_MS) return 0;
    called.set(at, t);
    wanted.delete(at);
    let n = 0;
    for (const p of world.players.values()) {
      if (!live(world, p.id) || p.guest || !p.userId || p.pvpQueued || p.pvpProposalId || busy(p) || !fit(p) || !wants(p, 'calls') || hall.tierOf(p) !== tier) continue;
      send(p, 'pvp_call', { mode, waiting, needed: Math.max(1, hall.sizeOf(mode) * 2 - waiting) });
      n++;
    }
    return n;
  }
  /** Somebody signed up and is still waiting. */
  function want(mode, tier) {
    wanted.add(spot(mode, tier));
    return call(mode, tier);
  }
  function prefs(session, msg) {
    session.pvpPrefs = { calls: msg?.calls !== false, duels: msg?.duels !== false, watched: msg?.watched !== false, fill: msg?.fill !== false };
    hall.changed?.(session);
    return true;
  }

  function tick() {
    const t = now();
    for (const c of [...challenges.values()]) if (c.expiresAt <= t) drop(c, 'expired', `${c.toName} did not answer.`);
    for (const [key, until] of declined) if (until <= t) declined.delete(key);
    for (const mode of hall.modes) for (const tier of hall.tiers) {
      const at = spot(mode, tier);
      if (!hall.waitingIn(mode, tier)) wanted.delete(at);
      else if (wanted.has(at) || t - (called.get(at) ?? -CALL_AGAIN_MS) >= CALL_AGAIN_MS) call(mode, tier);
    }
  }
  return { challenge, answer, withdraw, clear, want, prefs, tick, challenges };
}
