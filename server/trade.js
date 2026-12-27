import { randomBytes } from 'node:crypto';
import { createBucket } from './limits.js';
import { sameCopy } from './protocol.js';
import { vaultOf } from './market.js';
import { marketCodeOf } from './persistence/market.js';
import { TRADE, cleanOffer, emptyOffer, offerForStore, offerProblem } from '../src/data/trade.js';

/**
 * Hunter-to-hunter trading on World 1.
 *
 * A hunter asks a nearby hunter to trade; if they accept, both see a window with two offers (gold and items).
 * Changing an offer clears both acceptances. When both accept, a confirm screen lists exactly what changes hands;
 * when both accept that too, the persistence layer swaps the two offers in one transaction (all or nothing).
 * Every offer is checked against World 1's own record of what each hunter holds, so nobody can offer what they
 * do not have. Walking apart, dying out of range, a Colosseum match, or leaving cancels the trade.
 */

export const TRADE_TYPES = new Set(['trade_request', 'trade_respond', 'trade_offer', 'trade_accept', 'trade_cancel']);

const sideOf = (t, session) => (t.a === session ? 'a' : t.b === session ? 'b' : null);

export class WorldTrade {
  constructor(world) {
    this.world = world;
    this.buckets = new WeakMap();
    this.chain = Promise.resolve();
    /** id -> trade */
    this.trades = new Map();
    /** target session id -> { from, to, expiresAt } */
    this.requests = new Map();
  }

  get store() {
    return this.world.persist?.market || null;
  }

  isTradeType(type) {
    return TRADE_TYPES.has(type);
  }

  serial(fn) {
    // Swaps share the Exchange's chain, so a bag drop (server/ground.js) never reads a record a swap is changing.
    if (this.world.market?.serial) return this.world.market.serial(fn);
    const run = this.chain.then(fn, fn);
    this.chain = run.catch(() => {});
    return run;
  }

  allow(session) {
    let b = this.buckets.get(session);
    if (!b) {
      b = createBucket(4, 10, this.world.now);
      this.buckets.set(session, b);
    }
    return b.take(1);
  }

  charId(session) {
    return session.charId || session.userId;
  }

  error(session, code, extra = {}) {
    this.world.sendTo(session, 'trade_error', { code, ...extra });
  }

  distance(a, b) {
    return Math.hypot((Number(a.x) || 0) - (Number(b.x) || 0), (Number(a.z) || 0) - (Number(b.z) || 0));
  }

  /**
   * Open country is one ground, so a tile name (Oakhollow beside Brookside) is not a wall.
   * A den, the Rift, and an arena match only trade with someone in that same place.
   */
  sharesPlace(a, b) {
    const isolated = (zone) => {
      const name = String(zone || '').toLowerCase();
      return name === 'cave' || name === 'rift' || name.startsWith('colosseum');
    };
    if (isolated(a?.zone) || isolated(b?.zone)) {
      if (a?.zone !== b?.zone) return false;
      if (String(a?.zone) === 'rift') return !!a.riftRunId && a.riftRunId === b.riftRunId;
      return sameCopy(a, b);
    }
    return true;
  }

  busy(session) {
    return !!session.tradeId || session.pvpMatchId || [...this.requests.values()].some((r) => r.from === session || r.to === session);
  }

  async handle(session, msg) {
    try {
      if (!session.authed || session.gone || !session.userId || session.guest) {
        this.error(session, 'trade_offline');
        return;
      }
      if (!this.store) {
        this.error(session, 'trade_offline');
        return;
      }
      if (!this.allow(session)) {
        this.error(session, 'trade_rate');
        return;
      }
      if (msg.type === 'trade_request') this.request(session, msg);
      else if (msg.type === 'trade_respond') this.respond(session, msg);
      else if (msg.type === 'trade_offer') await this.offer(session, msg);
      else if (msg.type === 'trade_accept') await this.accept(session, msg);
      else if (msg.type === 'trade_cancel') this.cancelFor(session, 'trade_left');
    } catch (err) {
      console.warn('trade', msg?.type, err?.message || err);
      this.error(session, 'trade_failed');
    }
  }

  request(session, msg) {
    const target = this.world.players.get(String(msg.target_id || ''));
    if (!target || target.gone || target.guest || !target.authed) return this.error(session, 'trade_gone');
    if (target === session) return this.error(session, 'trade_self');
    if (session.hp <= 0 || target.hp <= 0) return this.error(session, 'trade_dead');
    if (this.distance(session, target) > TRADE.reach || !this.sharesPlace(session, target)) return this.error(session, 'trade_far');
    if (this.busy(session) || this.busy(target)) return this.error(session, 'trade_busy');
    const expiresAt = this.world.now() + TRADE.requestMs;
    this.requests.set(target.id, { from: session, to: target, expiresAt });
    this.world.sendTo(target, 'trade_request', { from_id: session.id, from_name: session.name, expires_at: expiresAt });
    this.world.sendTo(session, 'trade_pending', { to_id: target.id, to_name: target.name });
  }

  respond(session, msg) {
    const req = this.requests.get(session.id);
    if (!req || req.from.id !== String(msg.from_id || '')) return;
    this.requests.delete(session.id);
    const from = req.from;
    if (from.gone || session.gone) return;
    if (msg.accept !== true) {
      this.world.sendTo(from, 'trade_cancel', { reason: 'trade_declined' });
      return;
    }
    if (session.hp <= 0 || from.hp <= 0) {
      this.error(session, 'trade_dead');
      this.world.sendTo(from, 'trade_cancel', { reason: 'trade_dead' });
      return;
    }
    if (this.distance(from, session) > TRADE.reach || !this.sharesPlace(from, session)) {
      this.error(session, 'trade_far');
      this.world.sendTo(from, 'trade_cancel', { reason: 'trade_far' });
      return;
    }
    if (session.tradeId || from.tradeId || session.pvpMatchId || from.pvpMatchId) {
      this.world.sendTo(from, 'trade_cancel', { reason: 'trade_busy' });
      return;
    }
    const id = randomBytes(8).toString('hex');
    const t = {
      id,
      a: from,
      b: session,
      stage: 1,
      offer: { a: emptyOffer(), b: emptyOffer() },
      free: { a: 28, b: 28 },
      accepted: { a: false, b: false },
      busy: false,
    };
    this.trades.set(id, t);
    from.tradeId = id;
    session.tradeId = id;
    this.world.sendTo(from, 'trade_open', { trade_id: id, partner: { id: session.id, name: session.name } });
    this.world.sendTo(session, 'trade_open', { trade_id: id, partner: { id: from.id, name: from.name } });
    this.push(t);
  }

  tradeOf(session, msg) {
    const t = this.trades.get(session.tradeId);
    if (!t || t.id !== String(msg.trade_id || '') || !sideOf(t, session)) return null;
    return t;
  }

  /** Sends each side its own view of the trade. */
  push(t) {
    for (const side of ['a', 'b']) {
      const me = t[side];
      const other = t[side === 'a' ? 'b' : 'a'];
      const o = side === 'a' ? 'b' : 'a';
      this.world.sendTo(me, 'trade_state', {
        trade_id: t.id,
        stage: t.stage,
        mine: { ...t.offer[side], accepted: t.accepted[side] },
        theirs: { ...t.offer[o], accepted: t.accepted[o], free: t.free[o] },
        partner: { id: other.id, name: other.name },
      });
    }
  }

  async offer(session, msg) {
    const t = this.tradeOf(session, msg);
    if (!t || t.busy) return;
    const side = sideOf(t, session);
    const offer = cleanOffer(msg.offer);
    const row = await this.world.persist.loadCharacter(this.charId(session));
    const problem = offerProblem(offer, vaultOf(row?.state));
    if (problem) {
      this.error(session, problem);
      this.push(t);
      return;
    }
    t.offer[side] = offer;
    t.free[side] = Math.max(0, Math.min(99, Math.floor(Number(msg.free)))) || 0;
    // Any change sends both back to the first screen with nothing accepted.
    t.stage = 1;
    t.accepted = { a: false, b: false };
    this.push(t);
  }

  async accept(session, msg) {
    const t = this.tradeOf(session, msg);
    if (!t || t.busy) return;
    const side = sideOf(t, session);
    const other = side === 'a' ? 'b' : 'a';
    // The accept has to match the screen the hunter was looking at.
    if (Number(msg.stage) !== t.stage) return;
    // Room: the other hunter reports how many free bag slots they have; refuse an offer that cannot fit.
    if (t.stage === 1 && t.offer[side].items.length > t.free[other]) {
      this.error(session, 'trade_room');
      return;
    }
    t.accepted[side] = true;
    if (t.accepted.a && t.accepted.b) {
      if (t.stage === 1) {
        t.stage = 2;
        t.accepted = { a: false, b: false };
        this.push(t);
        return;
      }
      await this.complete(t);
      return;
    }
    this.push(t);
  }

  async complete(t) {
    t.busy = true;
    try {
      // The offers are checked once more against World 1's records, then swapped in one transaction.
      const [ra, rb] = await Promise.all([
        this.world.persist.loadCharacter(this.charId(t.a)),
        this.world.persist.loadCharacter(this.charId(t.b)),
      ]);
      const pa = offerProblem(t.offer.a, vaultOf(ra?.state));
      const pb = offerProblem(t.offer.b, vaultOf(rb?.state));
      if (pa || pb) {
        this.end(t, pa || pb);
        return;
      }
      await this.serial(() => this.store.trade({
        aId: this.charId(t.a),
        bId: this.charId(t.b),
        aOffer: offerForStore(t.offer.a),
        bOffer: offerForStore(t.offer.b),
      }));
      const done = (me, mine, theirs) => this.world.sendTo(me, 'trade_done', { trade_id: t.id, gave: mine, got: theirs });
      done(t.a, t.offer.a, t.offer.b);
      done(t.b, t.offer.b, t.offer.a);
      this.finish(t);
    } catch (err) {
      const code = marketCodeOf(err);
      const map = { market_gold: 'trade_gold', market_not_owned: 'trade_not_owned', market_full: 'trade_full', market_have_gear: 'trade_have_gear' };
      if (!code) console.warn('trade swap', err?.message || err);
      this.end(t, map[code] || 'trade_failed');
    }
  }

  finish(t) {
    this.trades.delete(t.id);
    if (t.a.tradeId === t.id) t.a.tradeId = null;
    if (t.b.tradeId === t.id) t.b.tradeId = null;
  }

  /** Ends a trade with a reason both hunters see. Nothing changes hands. */
  end(t, reason) {
    if (!this.trades.has(t.id)) return;
    this.world.sendTo(t.a, 'trade_cancel', { trade_id: t.id, reason });
    this.world.sendTo(t.b, 'trade_cancel', { trade_id: t.id, reason });
    this.finish(t);
  }

  cancelFor(session, reason) {
    for (const [id, r] of [...this.requests]) {
      if (r.from === session || r.to === session) {
        this.requests.delete(id);
        const other = r.from === session ? r.to : r.from;
        this.world.sendTo(other, 'trade_cancel', { reason });
      }
    }
    const t = this.trades.get(session.tradeId);
    if (t && !t.busy) this.end(t, reason);
  }

  /** A hunter dropped: any request or trade they were in is cancelled. */
  leave(session) {
    this.cancelFor(session, 'trade_left');
  }

  /** Every tick: expire requests, and cancel trades whose hunters drifted apart or entered a match. */
  tick() {
    const now = this.world.now();
    for (const [id, r] of [...this.requests]) {
      if (r.from.gone || r.to.gone) this.requests.delete(id);
      else if (now > r.expiresAt) {
        this.requests.delete(id);
        this.world.sendTo(r.from, 'trade_cancel', { reason: 'trade_expired' });
        this.world.sendTo(r.to, 'trade_cancel', { reason: 'trade_expired' });
      }
    }
    for (const t of [...this.trades.values()]) {
      if (t.busy) continue;
      if (t.a.gone || t.b.gone) this.end(t, 'trade_left');
      else if (t.a.hp <= 0 || t.b.hp <= 0) this.end(t, 'trade_dead');
      else if (this.distance(t.a, t.b) > TRADE.stay || !this.sharesPlace(t.a, t.b)) this.end(t, 'trade_away');
      else if (t.a.pvpMatchId || t.b.pvpMatchId) this.end(t, 'trade_busy');
    }
  }
}
