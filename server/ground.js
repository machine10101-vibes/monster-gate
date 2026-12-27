import { randomUUID } from 'node:crypto';
import { createBucket } from './limits.js';
import { inAoi, sameCopy } from './protocol.js';
import { vaultOf } from './market.js';
import { tradeable } from '../src/data/market.js';
import { GROUND, cleanGroundDrop, groundPrivate } from '../src/data/groundItems.js';
import { GROUND_REWARD_PREFIX, REWARD_GEAR } from './persistence/rewardGear.js';

/**
 * Items dropped from a hunter's bag onto World 1's ground.
 *
 * World 1 keeps one list of them. A drop is checked against World 1's own record of what the hunter holds (the same
 * record trades and the Exchange use): what the record holds leaves it at once, in the same step as any Exchange
 * write of that hunter (market.serial), so an item is either on the ground or in a bag, never both. Such a stack is
 * shared: any hunter may pick it up, and the pick-up pays it into their record through grant_world_reward with a
 * reward id of its own, the way World 1 loot is paid, so it can be taken once only, by one hunter.
 *
 * What World 1's record does not hold (a potion, a starter blade, goods earned before the hunter came online) cannot
 * be checked, so it can never reach anyone else: everyone nearby still sees it lying there, but only the hunter who
 * dropped it can pick it back up. Whatever part of it the record did hold is paid back to them when they do.
 *
 * Every hunter in view is told of every stack (ground_item) and of its going (ground_gone), late arrivals included.
 *
 * A gather that a full bag cannot take spills (spill()): the overflow lands under the hunter, seen by them alone for
 * GROUND.spillPrivateMs, then by every hunter nearby for GROUND.spillPublicMs (any of them may take it), then it goes.
 * World 1's record never held it, so whoever picks it up is paid the whole stack, once.
 */
export class WorldGround {
  constructor(world) {
    this.world = world;
    /** id -> stack */
    this.items = new Map();
    this.buckets = new WeakMap();
  }

  /** Gear World 1 may pay out to another hunter (the ground_items migration lets it pay any gear). */
  gearPayable(id) {
    if (REWARD_GEAR.has(id)) return true;
    const env = this.world.env || {};
    return this.world.persist?.adapter?.kind === 'memory' || env.GROUND_GEAR_GRANTS === '1';
  }

  ownerKey(session) {
    return session.guest || !session.userId ? 'guest:' + session.id : String(session.charId || session.userId);
  }

  allow(session) {
    let b = this.buckets.get(session);
    if (!b) {
      b = createBucket(3, 8, this.world.now);
      this.buckets.set(session, b);
    }
    return b.take(1);
  }

  reply(session, msg, ok, extra = {}) {
    this.world.sendTo(session, 'social_result', { request_id: String(msg?.request_id || ''), ok, ...extra });
  }

  /** Whether this hunter is shown the stack: a gather spill is its finder's alone until it goes public. */
  visibleTo(item, p) {
    return !groundPrivate(item, this.world.now()) || this.ownerKey(p) === item.owner;
  }

  /** Whether hunters other than the owner may take the stack now. */
  sharedNow(item) {
    return item.shared && !groundPrivate(item, this.world.now());
  }

  /** A stack as one observer is told of it. */
  view(item, observer) {
    const now = this.world.now();
    return {
      id: item.id,
      kind: item.kind,
      item: item.item,
      qty: item.qty,
      x: item.x, y: item.y, z: item.z,
      fx: item.fx, fz: item.fz,
      age: Math.max(0, now - item.at),
      ttl: Math.max(0, item.expiresAt - now),
      shared: this.sharedNow(item),
      mine: !!observer && this.ownerKey(observer) === item.owner,
      by: item.byName,
      ...(item.spill ? { spill: true, public_in: Math.max(0, item.privateUntil - now) } : {}),
    };
  }

  /**
   * What a full bag could not take from a gather lands under the hunter (World 1's own record of where they stand).
   * A spill of the same item still lying there, and still theirs alone, takes the new ones on top. Returns false when
   * nothing can be laid down (too much of theirs lies about already), and the caller pays the item to the record instead.
   */
  spill(session, kind, id, qty) {
    const w = this.world;
    qty = Math.min(GROUND.maxQty, Math.floor(Number(qty) || 0));
    if (!(qty >= 1) || session.guest || !session.userId) return false;
    const owner = this.ownerKey(session);
    const now = w.now();
    const x = Math.round((Number(session.x) || 0) * 100) / 100;
    const z = Math.round((Number(session.z) || 0) * 100) / 100;
    for (const it of this.items.values()) {
      if (!it.spill || it.owner !== owner || it.item !== id || it.kind !== kind || it.taking) continue;
      if (!groundPrivate(it, now) || it.zone !== session.zone || !sameCopy(it, session) || Math.hypot(it.x - x, it.z - z) > 1.2) continue;
      if (it.qty + qty > GROUND.maxQty) continue;
      it.qty += qty;
      it.spent = it.qty;
      for (const p of w.players.values()) if (p.groundSeen?.has(it.id) && !p.gone) w.sendTo(p, 'ground_item', this.view(it, p));
      return true;
    }
    let mine = 0;
    for (const it of this.items.values()) if (it.owner === owner) mine++;
    if (mine >= GROUND.perHunter || this.items.size >= GROUND.world) return false;
    const item = {
      id: 'g' + randomUUID().replace(/-/g, '').slice(0, 20),
      kind, item: id, qty,
      x, y: Math.round((Number(session.y) || 0) * 100) / 100, z,
      fx: x, fz: z,
      zone: session.zone,
      riftRunId: session.zone === 'rift' ? (session.riftRunId || null) : null,
      denCopy: session.denCopy || null,
      owner,
      ownerRecord: String(session.charId || session.userId),
      byName: String(session.name || '').slice(0, 24),
      // Never in the record: the owner is paid the whole stack when they pick it up, like anyone else.
      spent: qty,
      shared: !!tradeable(kind, id),
      spill: true,
      at: now,
      privateUntil: now + GROUND.spillPrivateMs,
      expiresAt: now + GROUND.spillPrivateMs + GROUND.spillPublicMs,
      taking: false,
    };
    this.items.set(item.id, item);
    this.showAll();
    return true;
  }

  async drop(session, msg) {
    const w = this.world;
    if (!session.authed || session.gone || w.players.get(session.id) !== session) return;
    if (!this.allow(session)) return this.reply(session, msg, false, { code: 'ground_busy', message: 'Slow down.' });
    if (session.pvpDead || session.hp <= 0) return this.reply(session, msg, false, { code: 'ground_dead', message: 'You cannot drop things now.' });
    const want = cleanGroundDrop(msg);
    if (!want) return this.reply(session, msg, false, { code: 'ground_invalid', message: 'That cannot be dropped.' });
    const owner = this.ownerKey(session);
    let mine = 0;
    for (const it of this.items.values()) if (it.owner === owner) mine++;
    if (mine >= GROUND.perHunter || this.items.size >= GROUND.world) {
      return this.reply(session, msg, false, { code: 'ground_full', message: 'Too much of yours lies about already.' });
    }
    // Where it lands: a step in front of the hunter, by World 1's own record of where they stand.
    const yaw = Number(session.yaw) || 0;
    const item = {
      id: 'g' + randomUUID().replace(/-/g, '').slice(0, 20),
      kind: want.kind, item: want.id, qty: want.qty,
      x: Math.round((session.x + Math.sin(yaw) * 1.4) * 100) / 100,
      y: Math.round((Number(session.y) || 0) * 100) / 100,
      z: Math.round((session.z + Math.cos(yaw) * 1.4) * 100) / 100,
      fx: Math.round(session.x * 100) / 100,
      fz: Math.round(session.z * 100) / 100,
      zone: session.zone,
      riftRunId: session.zone === 'rift' ? (session.riftRunId || null) : null,
      denCopy: session.denCopy || null,
      owner,
      ownerRecord: session.guest || !session.userId ? null : String(session.charId || session.userId),
      byName: String(session.name || '').slice(0, 24),
      shared: false,
      spent: 0,
      at: w.now(),
      expiresAt: w.now() + GROUND.ttlMs,
      taking: false,
    };
    const store = w.persist?.market;
    if (item.ownerRecord && store?.spend && want.kind !== 'held') {
      try {
        // One write at a time with the Exchange, spend reports and trade swaps (trade.js runs its swaps on the same
        // chain), so nothing can leave the record between the look and the take.
        await w.market.serial(async () => {
          const row = await w.persist.loadCharacter(item.ownerRecord);
          const vault = vaultOf(row?.state);
          const bag = want.kind === 'good' ? vault.goods : want.kind === 'material' ? vault.materials : null;
          if (want.kind === 'gear') {
            // Gear is owned or not: a piece the record holds leaves it, and only then is it anyone's to take.
            if (!vault.gear.includes(want.id) || !this.gearPayable(want.id)) return;
            await store.spend({ userId: item.ownerRecord, gear: [want.id] });
            item.shared = true;
            item.spent = 1;
            return;
          }
          const have = Math.max(0, Math.floor(Number(bag?.[want.id]) || 0));
          const take = Math.min(have, want.qty);
          if (take > 0) await store.spend({ userId: item.ownerRecord, [want.kind === 'good' ? 'goods' : 'materials']: { [want.id]: take } });
          item.spent = take;
          item.shared = take >= want.qty && !!tradeable(want.kind, want.id);
        });
      } catch (err) {
        console.warn('ground drop', err?.message || err);
        return this.reply(session, msg, false, { code: 'ground_failed', message: 'World 1 could not take that from your bag. Try again.' });
      }
    }
    this.items.set(item.id, item);
    this.reply(session, msg, true, { ground_id: item.id, shared: item.shared });
    this.showAll();
  }

  async take(session, msg) {
    const w = this.world;
    if (!session.authed || session.gone || w.players.get(session.id) !== session) return;
    if (!this.allow(session)) return this.reply(session, msg, false, { code: 'ground_busy', message: 'Slow down.' });
    const item = this.items.get(String(msg?.ground_id || ''));
    const now = w.now();
    if (!item || now >= item.expiresAt) return this.reply(session, msg, false, { code: 'ground_gone', message: 'That is gone.' });
    if (item.taking) return this.reply(session, msg, false, { code: 'ground_taking', message: 'Someone is already picking that up.' });
    if (session.pvpDead || session.hp <= 0) {
      return this.reply(session, msg, false, { code: 'ground_dead', message: 'You cannot pick that up while defeated.' });
    }
    if (!inAoi(session, item, GROUND.serverTakeRange)) {
      return this.reply(session, msg, false, { code: 'ground_far', message: 'Move closer to pick that up.' });
    }
    const owner = this.ownerKey(session) === item.owner;
    if (!owner && now - item.at < GROUND.sitMs) return this.reply(session, msg, false, { code: 'ground_wait', message: 'It has only just landed.' });
    if (!owner && !this.sharedNow(item)) return this.reply(session, msg, false, { code: 'ground_not_yours', message: `Only ${item.byName || 'the hunter who dropped it'} can pick that up.` });
    if (!owner && (session.guest || !session.userId)) return this.reply(session, msg, false, { code: 'ground_sign_in', message: 'Sign in to pick up what others drop.' });
    item.taking = true;
    try {
      // What World 1's record gave up for this stack goes into the taker's record, once (the reward id is the stack's).
      const record = String(session.charId || session.userId || '');
      const pay = owner ? item.spent : item.qty;
      if (pay > 0 && record && !(session.guest)) {
        if (typeof w.persist?.grantOnce !== 'function') throw new Error('World 1 cannot pay that out right now.');
        const result = await w.persist.grantOnce({ rewardId: GROUND_REWARD_PREFIX + item.id, userId: record, kind: item.kind, id: item.item, amount: pay });
        if (!result?.granted) {
          // Already paid once: the stack is spent.
          this.remove(item, session);
          return this.reply(session, msg, false, { code: 'ground_gone', message: 'That is gone.' });
        }
      }
    } catch (err) {
      item.taking = false;
      console.warn('ground take', err?.message || err);
      return this.reply(session, msg, false, { code: 'ground_failed', message: 'Could not pick that up. Try again.' });
    }
    this.remove(item, session);
    w.sendTo(session, 'ground_taken', { id: item.id, kind: item.kind, item: item.item, qty: item.qty });
    this.reply(session, msg, true, { ground_id: item.id });
  }

  /** Whether anything lies in a copy of an instance (server/denCopies.js). */
  liesIn(copy, inst) {
    return [...this.items.values()].some((it) => it.zone === 'cave' && (it.denCopy || null) === copy && inst.contains(it.x, it.z));
  }

  /** The stack leaves the world: everyone who saw it is told (and who took it, for the burst at their feet). */
  remove(item, taker = null) {
    if (!this.items.delete(item.id)) return;
    for (const p of this.world.players.values()) {
      if (!p.groundSeen?.has(item.id)) continue;
      p.groundSeen.delete(item.id);
      this.world.sendTo(p, 'ground_gone', { id: item.id, ...(taker ? { taker: taker.id } : {}) });
    }
  }

  /** Every hunter is told of the stacks that come into view and of those that leave it. */
  showAll() {
    for (const p of this.world.players.values()) this.show(p);
  }

  show(p) {
    if (p.gone || !p.ws) return;
    if (!p.groundSeen) p.groundSeen = new Set();
    for (const item of this.items.values()) {
      const near = inAoi(p, item, this.world.aoi) && this.visibleTo(item, p);
      if (near && !p.groundSeen.has(item.id)) {
        p.groundSeen.add(item.id);
        this.world.sendTo(p, 'ground_item', this.view(item, p));
      } else if (!near && p.groundSeen.has(item.id)) {
        p.groundSeen.delete(item.id);
        this.world.sendTo(p, 'ground_gone', { id: item.id, away: true });
      }
    }
  }

  tick(t) {
    for (const item of [...this.items.values()]) if (t >= item.expiresAt && !item.taking) this.remove(item);
    if (this.items.size && this.world.tickCount % 3 === 0) this.showAll();
  }
}
