import { CHAIN_MS, GUARD, gapOf, nextStep, SHOT_MS, weaponWay } from '../data/arenaBlows.js';

const clock = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());

/** A World 1 from before blows had weight took one strike in so long, from so far, whatever the weapon. */
const PLAIN = { melee: { gap: 650, reach: 4.5 }, ranged: { gap: 950, reach: 13 } };
/** Asked this much later than a weapon is ready, so World 1's own clock agrees. */
const SURE_MS = 15;
/** A press this close to the weapon being ready is kept, and struck the moment it is; and it is kept no longer than so. */
const EARLY_PRESS_MS = 320;
const PRESS_KEPT_MS = 420;
/** The guard is not raised again faster than this, however fast the key is beaten. */
const RAISE_GAP_MS = 140;
/** A guard that goes up this long after its key went down was not timed to the blow. */
const FRESH_KEY_MS = 200;
/** Somebody this near is faced behind a raised guard. */
const FACE_WITHIN = 9;
/** What a shove of a metre is worth as speed (Player.knock dies away by 9 in a second). */
const SHOVE = 9;
/** What World 1 says to a strike it turns down (server/pvpStrikes.js), and how long after it a refusal can still be its. */
const STRIKE_NO = new Set(['pvp_cooldown', 'pvp_range', 'pvp_sight', 'pvp_target', 'pvp_state', 'pvp_stunned', 'pvp_dead', 'pvp_wait']);
const REFUSED_WITHIN_MS = 1200;
/** A strike World 1 has said nothing of in this long came to nothing. */
const FORGET_MS = 2500;

/**
 * This hunter's side of how weapons meet (src/data/arenaBlows.js): which of the weapon's three comes next and when, the
 * guard they hold, and what they see of everybody else's guards and finishers. World 1 settles all of it
 * (server/pvpStrikes.js, server/pvpGuard.js); this is so the hunter's own screen does not have to wait to be told.
 */
export class ArenaCombat {
  constructor(coliseum) {
    this.coliseum = coliseum;
    this.begin();
  }

  get game() { return this.coliseum.game; }
  get me() { return this.coliseum.me; }

  begin() {
    /** The last strike: { at, step, way, was: the one before it }. */
    this.chain = null;
    /** Strikes World 1 has not told the end of: [{ at, step, target }]. */
    this.sent = [];
    this.airAt = -Infinity;
    this.airN = 0;
    this.press = null;
    /** Everybody's guard as last told: id to { up, meter, at, restTill, brokenTill, span }. */
    this.guards = new Map();
    /** Finishers on their way: id to { target, at, until }. */
    this.winds = new Map();
    this.holding = false;
    this.raisedAt = -Infinity;
    this.keyAt = null;
  }

  /** Whether the World 1 this match is on settles blows as they land, and knows a guard. */
  get on() { return !!this.coliseum.match?.craft; }
  get item() { return this.game?.items?.[this.game.sel] || null; }
  /** How the weapon in hand fights: null with nothing to fight with. */
  way(item = this.item) { return item?.kind === 'melee' || item?.kind === 'ranged' ? weaponWay(item) : null; }

  /* ------------------------------------------------ striking ------------------------------------------------ */

  reach(item = this.item) {
    if (this.on) return this.way(item)?.reach ?? PLAIN.melee.reach;
    return (item?.kind === 'ranged' ? PLAIN.ranged : PLAIN.melee).reach;
  }
  /** ms from the last strike until the weapon in hand may strike again. */
  gap(item = this.item) {
    const plain = this.on && this.chain ? gapOf(this.chain.way, this.chain.step) : (item?.kind === 'ranged' ? PLAIN.ranged : PLAIN.melee).gap;
    return plain * (1 - this.coliseum.skills.hurry) + SURE_MS;
  }
  /** ms until it is ready: 0 or less when it is. */
  wait(item = this.item) {
    const t = clock();
    const way = this.on ? this.way(item) : null;
    const air = this.airAt + (way ? gapOf(way, 0) : PLAIN.melee.gap) - t;
    return Math.max(air, this.chain ? this.chain.at + this.gap(item) - t : -Infinity);
  }
  ready(item = this.item) { return this.wait(item) <= 0; }

  /** Which of the weapon's three a strike now would be. */
  next(item = this.item) {
    const way = this.on ? this.way(item) : null;
    return way?.hits && this.chain?.way === way ? nextStep(way, this.chain.at, this.chain.step, clock(), this.coliseum.skills.hurry) : 0;
  }
  /** How far along the three are, for the pips: 0 to 2 struck, and 3 while the finisher itself is on its way or just landed. */
  get steps() {
    const c = this.chain;
    if (!this.on || !c?.way.hits || c.step < 0 || clock() - c.at > c.way.gaps[c.step] + CHAIN_MS) return 0;
    return c.step + 1;
  }
  /** What is left of the time to follow on, 0 to 1. */
  get follow() {
    const c = this.chain;
    if (!this.steps || c.step === 2) return 0;
    return Math.max(0, Math.min(1, 1 - (clock() - c.at - c.way.gaps[c.step]) / CHAIN_MS));
  }

  /** A strike at an opponent has gone out. */
  struck(target = null, item = this.item) {
    const t = clock();
    const way = this.way(item) || weaponWay(null);
    const step = this.next(item);
    const last = this.chain;
    this.chain = { at: t, step, way, was: last && { at: last.at, step: last.step, way: last.way, was: null } };
    if (way.hits) this.sent.push({ at: t, step, target });
    this.press = null;
    return step;
  }
  /** A blade swung at nothing: never the finisher, and it does not count. */
  swungAir() {
    this.airAt = clock();
    this.press = null;
    this.airN = (this.airN + 1) % 2;
    return this.airN;
  }
  /** Pressed too soon: kept if the weapon is nearly there. */
  early(item) {
    if (this.on && this.wait(item) <= EARLY_PRESS_MS) this.press = { item, at: clock() };
  }
  /** The strike that was pressed too soon, now that it may go out. */
  due() {
    const p = this.press;
    if (!p) return null;
    if (clock() - p.at > PRESS_KEPT_MS || p.item !== this.item) this.press = null;
    else if (this.ready(p.item)) { this.press = null; return p.item; }
    return null;
  }

  /** Seconds a strike of this step takes on the figure, so that the blade is there when World 1 says it is. `hit` is its contact, 0 to 1. */
  swingFor(item, step, hit) {
    const way = this.on ? this.way(item) : null;
    if (!way || !(hit > 0)) return 0;
    return (way.hits ? way.lands[step] * (1 - this.coliseum.skills.hurry) : SHOT_MS.release) / 1000 / hit;
  }

  /** World 1 turned the last strike down: it counts for nothing here either. */
  refused(code) {
    const last = this.sent.at(-1);
    if (!this.on || !STRIKE_NO.has(code) || !last || last.at !== this.chain?.at || clock() - last.at > REFUSED_WITHIN_MS) return;
    this.sent.pop();
    // The strike before it is still the last one struck, so this one may be asked for again at once.
    this.chain = this.chain.was;
  }
  /** A stun, or a fall: the next strike is the first of three. */
  unchain() {
    if (this.chain) this.chain.step = -1;
    this.sent = [];
    this.press = null;
  }
  /** Rolled out of a swing: it will not land. */
  rolled() {
    this.sent = [];
    this.press = null;
  }

  /** World 1 has told how a blow of a weapon ended: if this hunter's count of three is off, it is put right. */
  settled(msg) {
    this.winds.delete(msg.attacker);
    if (msg.attacker !== this.me || msg.ranged) return;
    const t = clock();
    this.sent = this.sent.filter((s) => t - s.at < FORGET_MS);
    if (this.sent[0]?.target !== msg.target) return;
    this.sent.shift();
    if (!this.sent.length && this.chain && this.chain.step >= 0 && this.chain.step !== msg.step) this.chain.step = msg.step | 0;
  }

  /* ------------------------------------------------ the guard ------------------------------------------------ */

  /** Somebody's guard as it stands now: { up, meter 0 to 100, broken: ms, span }. */
  guard(id) {
    const g = this.guards.get(id);
    if (!g) return { up: false, meter: GUARD.full, broken: 0, span: 1 };
    const t = clock();
    if (g.brokenTill > t) return { up: false, meter: 0, broken: g.brokenTill - t, span: g.span };
    const base = g.brokenTill ? GUARD.mended : g.meter;
    const from = Math.max(g.at, g.restTill, g.brokenTill ? g.brokenTill + GUARD.restMs : 0);
    return { up: g.up, meter: g.up ? base : Math.min(GUARD.full, base + (GUARD.back * Math.max(0, t - from)) / 1000), broken: 0, span: 1 };
  }
  /** Whether this hunter has a guard to raise. */
  mayGuard() {
    if (!this.coliseum.fighting) return false;
    const g = this.guard(this.me);
    return g.up || (!g.broken && g.meter >= GUARD.least);
  }
  /** Told every frame whether the guard's key is down: when it went down says whether a guard was timed, or only held on to. */
  key(down) {
    if (!down) this.keyAt = null;
    else this.keyAt ??= clock();
  }
  /** Told every frame whether the hunter means to hold it: World 1 hears when that changes. */
  hold(on, yaw = 0) {
    if (!this.on || on === this.holding) return;
    const t = clock();
    if (on) {
      if (t - this.raisedAt < RAISE_GAP_MS) return;
      this.raisedAt = t;
      this.press = null;
    }
    this.holding = on;
    this.coliseum.mmo.sendPvp('pvp_guard', on ? { on: true, yaw, ...(this.keyAt !== null && t - this.keyAt > FRESH_KEY_MS ? { held: true } : {}) } : { on: false });
  }
  /** Whom to face behind it: whoever has a finisher coming at this hunter, else the marked opponent, else the nearest. */
  facing() {
    const p = this.game?.player?.pos;
    if (!p) return null;
    const near = (id) => {
      const at = id && !this.coliseum.skills.hidden(id) && !this.coliseum.fighter(id)?.out ? this.coliseum.whereIs(id) : null;
      return at && Math.hypot(at.x - p.x, at.z - p.z) < FACE_WITHIN * (this.winds.has(id) ? 2 : 1) ? at : null;
    };
    const wound = [...this.winds].find(([id, w]) => w.target === this.me && near(id))?.[0];
    const at = near(wound) || near(this.coliseum.picked) || this.coliseum.foe(FACE_WITHIN, { sight: false });
    return at ? Math.atan2(at.x - p.x, at.z - p.z) : null;
  }

  onGuard(msg) {
    const t = clock();
    // Down by World 1's word (a skill was cast, or it broke): held still, it is asked for again.
    if (msg.id === this.me && !msg.up) this.holding = false;
    const brokenTill = msg.broken_ms > 0 ? t + msg.broken_ms : 0;
    this.guards.set(msg.id, { up: !!msg.up, meter: Number(msg.meter) || 0, at: t, restTill: t + (Number(msg.rest_ms) || 0), brokenTill, span: brokenTill ? GUARD.brokenMs : 1 });
  }

  /* ------------------------------------------------ what is coming ------------------------------------------------ */

  /** A finisher sets out, or (ms 0) comes to nothing. */
  onWind(msg) {
    if (!(msg.ms > 0)) { this.winds.delete(msg.id); return; }
    const t = clock();
    this.winds.set(msg.id, { target: msg.target, at: t, until: t + msg.ms });
    const at = this.coliseum.whereIs(msg.id);
    const g = this.game;
    if (!at || this.coliseum.skills.hidden(msg.id)) return;
    // The steel catches the light, on every screen there.
    g?.fx?.burst?.(at.x, at.y + 1.95, at.z, [0xffffff, 0xffe27a, 0xffb347], 9, 1.9, 0.07, 0.34, 0.6, 1);
    if (msg.target === this.me) g?.audio?.windUp?.();
  }
  /** The finishers coming at somebody: [{ id, k: 0 to 1 on its way, left: ms }]. */
  coming(id = this.me) {
    const t = clock();
    const out = [];
    for (const [by, w] of this.winds) {
      if (t > w.until + 120) this.winds.delete(by);
      else if (w.target === id) out.push({ id: by, left: Math.max(0, w.until - t), k: Math.min(1, (t - w.at) / Math.max(1, w.until - w.at)) });
    }
    return out;
  }

  /** Driven back by a blow. */
  onPush(msg) {
    const p = this.game?.player;
    if (!p?.knock || p.dead) return;
    p.knock.set((Number(msg.x) || 0) * SHOVE, 0, (Number(msg.z) || 0) * SHOVE);
  }
}
