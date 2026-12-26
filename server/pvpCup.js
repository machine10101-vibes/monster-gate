import { randomBytes } from 'node:crypto';
import { ProtocolError } from './protocol.js';
import { arenaById } from '../src/data/arenas.js';
import { CHAMPIONS } from '../src/data/champions.js';
import { CUP_CALL_MS, CUP_EVERY_MS, CUP_MOST, CUP_REST_MS, CUP_TELL_MS, CUP_WAIT_MS, advance, cupAfter, cupFoe, cupSize, emptyRounds, normalizeCup, placeOrder, roundName } from '../src/data/cup.js';
import { coliseumTitles } from '../src/data/pvpTitles.js';

/** How a Cup came out is shown on the board until the next one is this close to being drawn. */
const LAST_KEPT_MS = 25 * 60_000;
/** The filled bracket stays up this long after the final. */
const SHOWN_MS = 90_000;

/**
 * The Colosseum Cup (src/data/cup.js) on World 1. Hunters put their names down whenever they like; half a minute before
 * it begins they are called, and whoever answers is drawn into a bracket with champions in the empty places. A tie begins
 * as soon as both who are in it are known and have had a rest, so nobody waits for the far side of the bracket. Each is a
 * match like any other in the Colosseum, on even footing and for no Combat Points; two champions settle theirs between
 * them. Whoever is not there when their tie is due is out.
 *
 * `hall` is the Colosseum (server/pvp.js): now, send, live, free(p), fit, admit, levelOf, random, unqueue(p),
 * tie({ a, b, cup }) begins a match between two of { hunter } or { champion, skill, health }, matchOf(id), save(p),
 * follow(match, next), wants(p).
 */
export function createCup(world, hall, { every = CUP_EVERY_MS, callMs = CUP_CALL_MS, restMs = CUP_REST_MS, waitMs = CUP_WAIT_MS } = {}) {
  const { now, send, live, free, fit } = hall;
  /** Who has put their name down for the next: { charId, name, cls, at } by id. */
  const signed = new Map();
  let nextAt = null;
  /** The call before a Cup: { until, said } with whoever has answered. */
  let call = null;
  let toldOf = 0;
  let cup = null;
  let last = null;

  const present = (p) => p && !p.gone && p.authed && !p.guest && p.userId;
  const beginsAt = () => (nextAt ??= cupAfter(now(), every));
  /** A hunter as they signed up: the same one, not another of the same account. */
  const there = (id, charId) => {
    const p = live(id);
    return p && !p.away && (p.charId || p.userId) === charId ? p : null;
  };
  /** Whether it is this hunter who has signed up, and not another of the same account. */
  const named = (p) => signed.get(p.id)?.charId === (p.charId || p.userId);
  const placeOf = (p) => (cup ? cup.places.findIndex((x) => x.id === p.id && x.charId === (p.charId || p.userId)) : -1);
  /** Whether a hunter still has a tie to fight in the Cup that is on. */
  const inCup = (p) => {
    const at = placeOf(p);
    return at >= 0 && !cup.done && !cup.places[at].out;
  };

  /* ------------------------------------------------ what is told of it ------------------------------------------------ */

  /** A place as it is told: not known yet is null, and nobody at all, where both who were due stayed away, -1. */
  const told = (at) => (at === undefined ? null : at ?? -1);
  /** The bracket as every screen draws it. A tie is [a, b, winner, ms until it begins or null, the match or null]. */
  const bracket = () => cup && {
    id: cup.id, size: cup.size, hunters: cup.hunters, places: cup.places.map(({ id, name, cls, level, champion, out }) => ({ name, cls, ...(champion ? { champion } : { id, level }), ...(out ? { out } : {}) })),
    rounds: cup.rounds.map((ties) => ties.map((x) => [told(x.a), told(x.b), told(x.w), x.dueAt && !x.match && x.w === undefined ? Math.max(0, x.dueAt - now()) : null, x.match && x.w === undefined ? x.match : null])),
  };
  const state = (p) => {
    const t = now();
    const at = placeOf(p);
    return {
      begins_in: Math.max(0, beginsAt() - t), every, signed: signed.size, names: [...signed.values()].slice(0, CUP_MOST).map((s) => s.name), in: named(p),
      ...(call && named(p) && !call.said.has(p.id) ? { call_ms: Math.max(0, call.until - t), call_span: callMs } : {}),
      record: normalizeCup(p.pvpCup), on: bracket(), ...(at >= 0 ? { you: at } : {}),
      ...(!cup && last && t - last.at < LAST_KEPT_MS ? { last: { name: last.name, cls: last.cls, champion: last.champion, ms: t - last.at, hunters: last.hunters } } : {}),
    };
  };
  const show = (p, extra = {}) => send(p, 'pvp_cup', { ...state(p), ...extra });
  /** Everybody it concerns: whoever has signed up, and whoever is or was in the bracket. */
  const tellAll = () => {
    const ids = new Set([...signed.keys(), ...(cup ? cup.places.map((x) => x.id).filter(Boolean) : [])]);
    for (const id of ids) {
      const p = live(id);
      if (present(p)) show(p);
    }
  };

  /* ------------------------------------------------ putting a name down ------------------------------------------------ */

  function enter(p) {
    if (!p.userId || p.guest) throw new ProtocolError('auth', 'Sign in to enter the Colosseum.');
    hall.admit([p], p);
    if (named(p)) return true;
    if (inCup(p)) throw new ProtocolError('pvp_cup', 'You are still in the Cup that is on.');
    if (signed.size >= CUP_MOST && !signed.has(p.id)) throw new ProtocolError('pvp_cup', `All ${CUP_MOST} places are taken. Try the next Cup.`);
    signed.set(p.id, { charId: p.charId || p.userId, name: p.name, cls: p.classId || null, at: now() });
    // Whoever signs up as it is being called need not be called.
    if (call && free(p) && fit(p)) ready(p);
    tellAll();
    return true;
  }
  /** Their name taken off, or out of the Cup that is on: the tie they were to fight goes to the other. */
  function leave(p) {
    if (signed.delete(p.id)) {
      call?.said.delete(p.id);
      tellAll();
      show(p);
      return true;
    }
    if (!inCup(p)) return false;
    if (p.pvpMatchId && hall.matchOf(p.pvpMatchId)?.cup && hall.matchOf(p.pvpMatchId).winner === undefined) throw new ProtocolError('pvp_cup', 'Finish your match, or leave it.');
    cup.places[placeOf(p)].out = true;
    tellAll();
    return true;
  }
  /** Called, and there. */
  function ready(p) {
    if (!call || !named(p)) throw new ProtocolError('pvp_cup', 'The Cup has not called you.');
    if (!fit(p)) throw new ProtocolError('pvp_cup', 'Get back on your feet first.');
    if (!free(p)) throw new ProtocolError('pvp_cup', 'Finish what you are doing first.');
    hall.unqueue(p);
    call.said.add(p.id);
    show(p);
    return true;
  }
  /** Back in the world: a hunter who has signed up, or has a place in the bracket, reads at once how it stands. */
  const back = (p) => { if (named(p) || placeOf(p) >= 0) show(p); };
  const ask = (p, what) => (what === 'enter' ? enter(p) : what === 'ready' ? ready(p) : what === 'leave' ? leave(p) : (show(p), true));

  /** Free hunters hear that a Cup is coming once somebody has put their name down for it, and only then. */
  function announce() {
    const [first] = signed.values();
    for (const p of world.players.values()) {
      if (!present(p) || signed.has(p.id) || p.pvpProposalId || !free(p) || !fit(p) || !hall.wants(p) || !hall.old(p) || inCup(p)) continue;
      send(p, 'pvp_cup_soon', { in_ms: Math.max(0, beginsAt() - now()), name: first.name, n: signed.size });
    }
  }

  /* ------------------------------------------------ the bracket ------------------------------------------------ */

  const shuffled = (list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(hall.random() * (i + 1)));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  /** Hunters are drawn as far from each other as the bracket allows: two of them meet in the final, if they both get there. */
  function draw() {
    const t = now();
    const came = [];
    const missed = [];
    for (const [id, s] of signed) {
      const p = there(id, s.charId);
      if (p) (call?.said.has(id) && free(p) && fit(p) && !p.pvpProposalId ? came : missed).push(p);
    }
    signed.clear();
    call = null;
    for (const p of missed) show(p, { missed: true });
    if (!came.length) return;
    const size = cupSize(came.length);
    const order = placeOrder(size);
    const places = Array(size);
    shuffled(came).forEach((p, i) => { places[order[i]] = { id: p.id, charId: p.charId || p.userId, name: p.name, cls: p.classId || null, level: hall.levelOf(p) }; });
    const line = shuffled(CHAMPIONS);
    order.slice(came.length).forEach((at, i) => { const c = line[i % line.length]; places[at] = { id: null, champion: c.id, name: c.name, cls: c.cls }; });
    cup = { id: randomBytes(6).toString('hex'), size, hunters: came.length, places, rounds: emptyRounds(size), at: t };
    for (const p of came) {
      hall.unqueue(p);
      p.pvpCup = normalizeCup({ ...normalizeCup(p.pvpCup), played: normalizeCup(p.pvpCup).played + 1 });
      hall.save(p);
    }
    for (const tie of cup.rounds[0]) tie.dueAt = t;
    tellAll();
  }

  const standing = (p) => ({ wins: p.pvpWins, log: p.pvpLog, gauntlet: p.pvpGauntlet, cup: p.pvpCup, lessons: p.pvpLessons });
  /** A tie has its winner, a place or null: into the next round, or home with the Cup. `fought` whether there was a fight. */
  function settle(r, i, w, fought = false) {
    const tie = cup.rounds[r][i];
    if (tie.w !== undefined) return;
    const t = now();
    for (const at of [tie.a, tie.b]) if (at !== null && at !== undefined && at !== w) cup.places[at].out = true;
    const final = r === cup.rounds.length - 1;
    const next = advance(cup.rounds, r, i, w);
    if (next && next.a !== undefined && next.b !== undefined) next.dueAt = t + restMs;
    const place = w === null ? null : cup.places[w];
    const p = place?.id ? live(place.id) : null;
    let titles = [];
    if (p && (p.charId || p.userId) === place.charId) {
      const before = coliseumTitles(standing(p));
      const rec = normalizeCup(p.pvpCup);
      p.pvpCup = normalizeCup({ ...rec, rounds: rec.rounds + (fought ? 1 : 0), finals: rec.finals + (r === cup.rounds.length - 2 ? 1 : 0), won: rec.won + (final ? 1 : 0) });
      hall.save(p);
      titles = coliseumTitles(standing(p)).filter((x, k) => x.open && !before[k].open).map((x) => x.id);
    }
    if (!final) { tellAll(); return; }
    const ids = cup.places.map((x) => x.id).filter(Boolean);
    last = { at: t, name: place?.name || null, cls: place?.cls || null, champion: place?.champion || null, hunters: cup.hunters };
    // The whole bracket is seen filled in before it is taken down.
    tellAll();
    if (p && titles.length) show(p, { titles });
    if (place) {
      for (const other of world.players.values()) {
        if (!present(other) || !(ids.includes(other.id) || (place.id && hall.wants(other)))) continue;
        send(other, 'pvp_cup_won', { name: place.name, cls: place.cls, ...(place.champion ? { champion: place.champion } : {}), hunters: cup.hunters, ...(other.id === place.id ? { you: true } : {}) });
      }
    }
    cup.done = t;
  }

  /** Try to begin a tie that is due. Whoever is missing has a little longer, and then it goes to whoever is there. */
  function begin(r, i, tie) {
    const t = now();
    const sides = [tie.a, tie.b].map((at) => (at === null ? null : cup.places[at]));
    const come = (place) => {
      if (!place || place.out) return null;
      if (place.champion) return { champion: place.champion, ...cupFoe(cup.size, r) };
      const p = there(place.id, place.charId);
      return p && free(p) && fit(p) && !p.pvpProposalId ? { hunter: p } : null;
    };
    const [a, b] = sides.map(come);
    if (a?.champion && b?.champion) { settle(r, i, hall.random() < 0.5 ? tie.a : tie.b); return; }
    if (!a || !b) {
      const awaited = [a, b].some((side, k) => !side && sides[k] && !sides[k].out);
      if (!awaited || t >= tie.dueAt + waitMs) settle(r, i, a ? tie.a : b ? tie.b : null);
      return;
    }
    const final = r === cup.rounds.length - 1;
    const crowds = [r ? cup.rounds[r - 1][i * 2] : null, r ? cup.rounds[r - 1][i * 2 + 1] : null].map((x) => x?.match && hall.matchOf(x.match)).filter(Boolean);
    const match = hall.tie({ a, b, cup: { id: cup.id, r, i, of: cup.rounds.length, round: roundName(cup.size, r), final }, arena: final ? arenaById('grand') : null });
    if (!match) return;
    tie.match = match.id;
    for (const m of crowds) hall.follow(m, match);
    tellAll();
  }

  /** A match of the Cup is over: `team` won it. */
  function over(match, team) {
    const { id, r, i } = match.cup;
    if (cup?.id !== id) return;
    const tie = cup.rounds[r][i];
    if (tie.w === undefined) settle(r, i, team === 0 ? tie.a : tie.b, true);
  }

  /** The bracket is taken down a while after the final. */
  function clear() {
    const ids = cup.places.map((x) => x.id).filter(Boolean);
    cup = null;
    for (const id of ids) {
      const p = live(id);
      if (present(p)) show(p);
    }
  }
  function tick() {
    const t = now();
    if (cup?.done) { if (t - cup.done > SHOWN_MS) clear(); }
    else cup?.rounds.forEach((ties, r) => ties.forEach((tie, i) => { if (tie.w === undefined && !tie.match && tie.dueAt && t >= tie.dueAt) begin(r, i, tie); }));
    const at = beginsAt();
    if (signed.size && (!cup || cup.done)) {
      if (toldOf !== at && t >= at - CUP_TELL_MS) { toldOf = at; announce(); }
      if (!call && t >= at - callMs) {
        call = { until: at, said: new Set() };
        tellAll();
      }
    }
    if (t < at) return;
    nextAt = cupAfter(t, every);
    if (call && (!cup || cup.done)) draw();
    // The last one is not over yet: whoever has signed up waits for the one after.
    else if (signed.size) tellAll();
  }
  return { ask, back, enter, leave, ready, state, inCup, over, tick, signed, get on() { return cup; }, get beginsAt() { return beginsAt(); }, last: () => last };
}
