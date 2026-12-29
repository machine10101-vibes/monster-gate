import { gearById } from '../data/catalog.js';
import { HIRELINGS, HIRE_PRICE, hireLevel, hireProgress, hireRefuses, hirelingById, lentWith, normalizeHires, slotFor } from '../data/hirelings.js';

/**
 * This hunter's own hired hunters, as World 1 last told them (server/hirelings.js): who has been hired, their levels, and
 * what they have been given. They belong to the character, so another of the same account sees five strangers.
 *
 * A piece that changes hands leaves the bag before World 1 is asked. What was asked is kept in the hunt until World 1 has
 * said how it ended (`hirePending`), so a lost connection or a closed page neither loses a piece nor doubles it.
 */
export class Hirelings {
  constructor(mmo) {
    this.mmo = mmo;
    this.available = false;
    this.hires = {};
    this.asking = false;
    this.listeners = new Set();
  }
  get game() { return this.mmo.game; }
  get data() { return this.game?.progress?.data || null; }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  changed() { for (const fn of [...this.listeners]) fn(); }

  of(id) { return this.hires[id] || null; }
  level(id) { return hireLevel(this.hires[id]); }
  progress(id) { return hireProgress(this.hires[id]); }
  /** Those this hunter has hired, as they stand in the list. */
  get hired() { return HIRELINGS.filter((h) => this.hires[h.id]); }

  onWelcome(msg) {
    this.available = msg.hirelings === true;
    this.hires = normalizeHires(msg.you?.hires);
    this.request = null;
    this.asking = false;
    if (this.available) this.settle();
    this.changed();
  }
  onDrop() { this.changed(); }
  onFrame(msg) {
    if (msg.type !== 'hire_state') return false;
    this.hires = normalizeHires(msg.hires);
    const spec = hirelingById(msg.up?.hire);
    if (spec) {
      this.game?.hud?.toast?.(`${spec.name} is level ${msg.up.level}`, 2600);
      this.game?.audio?.coin?.();
    }
    // An exchange whose answer never came has gone through once they hold what was given. That it has not is only certain
    // on the next welcome, which World 1 sends once everything asked before it is done.
    if (!this.asking && this.dealt()) this.finish(true);
    this.changed();
    return true;
  }

  say(text, ms = 2600) { this.game?.hud?.toast?.(text, ms); }
  /** Whether anything can be asked of World 1 now; says why not. */
  ready() {
    if (!this.available || !this.mmo.marketReady) return this.say(this.mmo.marketReady ? 'The tavern opens with the next update of World 1.' : 'Sign in to World 1 to hire hunters.'), false;
    if (this.asking) return false;
    if (this.game?.player?.dead) return false;
    return true;
  }
  async ask(type, body) {
    const request = { address: this.game.progress.address };
    this.request = request;
    this.asking = true;
    this.changed();
    // World 1 goes by its own purse and bag: tell it what this game has done since.
    this.mmo.flushSpend?.();
    try {
      const result = await this.mmo.send(type, body);
      // A welcome settles interrupted loans. An older reply cannot settle the new loan or unlock its buttons.
      return this.request === request && this.game.progress.address === request.address ? result : null;
    } finally {
      if (this.request === request) {
        this.request = null;
        this.asking = false;
      }
    }
  }

  async hire(id) {
    const spec = hirelingById(id);
    if (!spec || this.hires[id] || !this.ready()) return false;
    if (this.game.gold < HIRE_PRICE) return this.say(`${spec.name} asks ${HIRE_PRICE} gold`), false;
    const result = await this.ask('hire_take', { hire: id });
    if (!result) return false;
    if (result.ok && result.paid) this.game.worldGold(-result.paid);
    if (result.ok) {
      this.game.audio?.coin?.();
      this.say(`${spec.name} is yours to lead`, 3000);
    } else this.say(result.message || 'That could not be done.', 3000);
    this.changed();
    return !!result.ok;
  }

  /** What the bag holds that this one would take, the slot's best first; and what they would take at a higher level. */
  fitting(id, slot) {
    const spec = hirelingById(id);
    const p = this.game?.progress;
    if (!spec || !p || !this.hires[id]) return [];
    const level = this.level(id);
    return Object.keys(p.data.crafted || {}).filter((g) => p.crafted(g) && !p.storedGear?.(g) && g !== 'knife')
      .map(gearById).filter((g) => g && slotFor(g) === slot)
      .map((g) => ({ gear: g, why: hireRefuses(spec, g, level), worn: p.worn(g.id), up: p.data.upgrades?.[g.id] || 0 }))
      // Another kind of armor or weapon altogether is no use at any level.
      .filter((r) => !r.why || !hireRefuses(spec, r.gear, 99))
      .sort((a, b) => !!a.why - !!b.why || worth(b.gear) - worth(a.gear));
  }

  /** Give a piece from the bag (or nothing), and take back what they had there. */
  async equip(id, slot, give = null) {
    const spec = hirelingById(id);
    const mine = this.hires[id];
    const p = this.game?.progress;
    if (!spec || !mine || !p || !this.ready()) return false;
    if (p.data.hirePending) return this.say('World 1 has not yet said how the last exchange ended.'), false;
    const had = mine.gear[slot] || null;
    if ((had?.id || null) === give) return false;
    const piece = give ? gearById(give) : null;
    if (give) {
      if (!p.crafted(give) || p.storedGear?.(give)) return false;
      const why = hireRefuses(spec, piece, this.level(id));
      if (why) return this.say(why, 3000), false;
      if (HIRELINGS.some((h) => Object.values(this.hires[h.id]?.gear || {}).some((g) => g.id === give))) return this.say('One of your hired hunters has one of those already.'), false;
    }
    if (had) {
      if (p.crafted(had.id)) return this.say(`You have another ${gearById(had.id)?.name || 'one'} already. There is room for one of a kind.`, 3400), false;
      // A piece in the bag makes way for the one that comes back; a worn one does not.
      if ((!give || p.worn(give)) && !p.fitsBag(p.bagSlotsUsed() + 1)) return this.say('No room in your bag for what they give back.', 3000), false;
    }
    if (piece?.slot === 'quiver' && !p.canUnloadGear(give, had ? 1 : 0)) {
      return this.say('Make room in your bag for the arrows first.', 3000), false;
    }
    const lent = give ? lentWith({ up: p.data.upgrades?.[give], en: p.data.enchants?.[give] }) : {};
    const pending = { hire: id, slot, give: give ? { id: give, ...lent } : null, back: had ? { id: had.id, ...lentWith(had) } : null };
    if (give && p.worn(give)) pending.worn = true;
    p.data.hirePending = pending;
    if (give) this.leave(give); else p.save();
    const result = await this.ask('hire_gear', { hire: id, slot, give, ...lent });
    if (!result || this.data?.hirePending !== pending) return false;
    if (result.ok) this.finish(true);
    // Refused for certain. After a silence nobody knows, until World 1 next tells how things stand.
    else if (!['timeout', 'offline'].includes(result.code)) this.finish(false);
    if (!result.ok) this.say(result.message || 'That could not be done.', 3200);
    else this.game.audio?.equip?.() ?? this.game.audio?.select?.();
    this.changed();
    return !!result.ok;
  }

  /** How an exchange that was cut short ended, going by what they have now. */
  settle() { this.finish(this.dealt()); }
  /** Whether they hold what this hunter last set out to give them. */
  dealt() {
    const w = this.data?.hirePending;
    return !!w && (this.hires[w.hire]?.gear?.[w.slot]?.id || null) === (w.give?.id || null);
  }
  finish(done) {
    const w = this.data?.hirePending;
    if (!w) return;
    delete this.data.hirePending;
    this.come(done ? w.back : w.give);
    if (!done && w.worn && w.give) this.game.progress.restoreWorn(w.give.id);
    this.game.progress.save();
    this.game.applyGear?.();
    this.game.itemsChanged?.();
    this.game.journal?.persist?.();
  }
  /**
   * Out of the bag. World 1 is not told that it was spent: it takes the piece from its own record itself, with the
   * exchange (server/hirelings.js), and knows by that whether it goes back there.
   */
  leave(id) {
    const p = this.game.progress;
    if (p.worn(id)) p.toggleWear(id, { force: true });
    delete p.data.crafted[id];
    if (p.data.enchants) delete p.data.enchants[id];
    if (p.data.upgrades) delete p.data.upgrades[id];
    p.save();
    this.game.applyGear?.();
    this.game.itemsChanged?.();
  }
  /** Into the bag again, with the upgrade and the enchantment it left with. Never lost for want of room. */
  come(piece) {
    if (!piece || !gearById(piece.id)) return;
    const { data } = this.game.progress;
    data.crafted[piece.id] = true;
    if (piece.up) data.upgrades = { ...data.upgrades, [piece.id]: piece.up };
    if (piece.en) data.enchants = { ...data.enchants, [piece.id]: piece.en };
  }
}

/** One figure to sort pieces by: what a weapon hits for, or what armor turns aside. */
export const worth = (g) => (g.type === 'weapon' ? Number(g.item?.dmg) || 0 : Number(g.def) || 0);
