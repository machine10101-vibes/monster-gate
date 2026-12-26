import { maySkill } from '../data/evenFooting.js';
import { arenaResolve, arenaSight } from '../data/arenas.js';
import { AHEAD, ARENA_FURY, ARENA_SPIRIT_PER_S, ARENA_STATES, CAST_GAP_MS, SEEN_WITHIN, arenaSkill, lasts } from '../data/arenaSkills.js';
import { SKILLS } from '../data/skills.js';
import { BUFFS } from '../net/hunterAct.js';
import { canPay, castSkillVisual, clearSkillWorld, pay, poorToast } from './skillcast.js';
import { boonFx, statusFx } from './skillfx.js';

const REMOTE = 'wv:';
const NOOP = () => {};
const clock = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());
/** A press this soon before the hunter can cast again is kept, and cast when they can. */
const EARLY_MS = 380;
/** How near an opponent must be for a hunter to turn to them when a skill does not aim at anybody. */
const TURN_WITHIN = 9;
/** The hunter's flight in a leap (Player.update), and how far short of an opponent it comes down. */
const LEAP_SPEED = 13;
const LEAP_SHORT = 1.1;
const SELF_TIMERS = [...new Set(Object.values(BUFFS)), 'revealT'];

/**
 * A hunter's skills in a coliseum. The very effects of the open world play (src/systems/skillcast.js), on every
 * screen alike, but whom they reach is World 1's to say (server/pvpSkills.js): here an opponent is a figure to aim at
 * that nothing on this screen can hurt. What a fighter is under is drawn as World 1 tells it, for all to see.
 */
export class ArenaCaster {
  constructor(coliseum) {
    this.coliseum = coliseum;
    this.figures = new Map();
    this.states = new Map();
    this.stash = null;
    this.prey = null;
    this.castAt = -Infinity;
    this.next = null;
    this.paid = new Map();
    this.view = null;
    this.seek = null;
  }

  get game() { return this.coliseum.game; }
  get me() { return this.coliseum.me; }

  /* ------------------------------------------------ in and out ------------------------------------------------ */

  /** Down to the sand with nothing begun: what was running before is put by, and comes back after with the time taken off. */
  begin() {
    const p = this.game?.player;
    this.figures.clear();
    this.states.clear();
    this.paid.clear();
    this.prey = null;
    this.next = null;
    this.castAt = -Infinity;
    this.view = null;
    if (!p?.cds) return;
    // One match straight after another (fight again) keeps what was put by at the first.
    this.stash ||= { at: clock(), cds: { ...p.cds }, buffs: Object.fromEntries(SELF_TIMERS.map((k) => [k, p[k] || 0])), fury: p.fury, mana: p.mana };
    this.clear(p);
    p.fury = ARENA_FURY.start;
    p.mana = p.maxMana;
    p.stamina = p.maxStamina;
    this.view = arenaView(this.game, this);
  }

  end() {
    const p = this.game?.player;
    this.figures.clear();
    this.states.clear();
    this.next = null;
    this.view = null;
    const was = this.stash;
    this.stash = null;
    if (!was || !p?.cds) return;
    this.clear(p);
    const gone = (clock() - was.at) / 1000;
    for (const [k, v] of Object.entries(was.cds)) if (v > gone) p.cds[k] = v - gone;
    for (const [k, v] of Object.entries(was.buffs)) if (k !== 'ironHits') p[k] = Math.max(0, v - gone);
    if (p.ironT > 0) p.ironHits = was.buffs.ironHits;
    p.fury = was.fury;
    p.mana = was.mana;
  }

  clear(p) {
    p.cds = {};
    for (const k of SELF_TIMERS) p[k] = 0;
    Object.assign(p, { faithDr: 0, faithHeal: 0, deathMark: null, sureCrit: false, stealthBreak: false, chillT: 0, attackedBy: null, leapArm: false, leapT: 0, leapLand: false });
    clearSkillWorld(this.game);
  }

  /* ------------------------------------------------ what a fighter is under ------------------------------------------------ */

  /** Whether something is on a fighter now, and for how many more seconds. */
  left(id, kind) { return Math.max(0, ((this.states.get(id)?.get(kind)?.until || 0) - clock()) / 1000); }
  has(id, ...kinds) { return kinds.some((k) => this.left(id, k) > 0); }
  /** All of it, in the order it is shown: [{ kind, left, span, n }]. */
  under(id) {
    const s = this.states.get(id);
    if (!s) return [];
    return Object.keys(ARENA_STATES).filter((k) => this.left(id, k) > 0).map((kind) => ({ kind, left: this.left(id, kind), span: s.get(kind).span, n: s.get(kind).n || 0 }));
  }
  /** Lost to sight for the other side: not to be aimed at or pointed out unless they stand close by. */
  hidden(id) {
    const f = this.coliseum.fighter(id);
    if (!f || f.team === this.coliseum.match.team || !this.has(id, 'hide', 'dance')) return false;
    // From the stands nobody is near enough to see through it.
    if (this.coliseum.spectating) return true;
    const at = this.coliseum.whereIs(id);
    const p = this.game?.player?.pos;
    return !!at && !!p && Math.hypot(at.x - p.x, at.z - p.z) > SEEN_WITHIN;
  }
  /** How much faster this hunter's weapon is ready than its plain beat (0 to 1). */
  get hurry() { return this.has(this.me, 'rush') ? 0.3 : this.has(this.me, 'swift') ? 0.25 : 0; }
  get rush() { return this.has(this.me, 'rush') ? 0.3 : 0; }

  onState(msg) {
    const t = clock();
    const was = this.states.get(msg.id);
    const now = new Map();
    for (const [kind, ms, n] of msg.on || []) {
      const old = was?.get(kind);
      const until = t + (Number(ms) || 0);
      now.set(kind, { until, n: n || 0, span: Math.max(Number(ms) || 0, old && Math.abs(old.until - until) < 250 ? old.span : 0) });
    }
    this.states.set(msg.id, now);
    if (msg.id === this.me) this.feel(was, now);
  }

  /** What World 1 says is on this hunter acts on them here: a stun holds, frost slows, and what is over is over. */
  feel(was, now) {
    const p = this.game?.player;
    if (!p) return;
    const live = (s, k) => (s?.get(k)?.until || 0) > clock();
    if (now.has('stun') && !live(was, 'stun') && !p.dead) {
      this.coliseum.combat.unchain();
      p.leapArm = false;
      p.leapT = 0;
      p.castT = 0;
      this.next = null;
      p.setState?.('stagger', this.left(this.me, 'stun'));
      this.game.shake?.(0.2);
      this.say(p.pos, 'Stunned', 'hurt');
    }
    if (now.has('slow')) p.chillT = Math.max(p.chillT || 0, this.left(this.me, 'slow'));
    p.ironHits = now.get('iron')?.n || 0;
    if (!now.has('iron')) p.ironT = 0;
    if (live(was, 'hide') && !now.has('hide')) p.endStealth?.();
  }

  say(at, text, kind) { this.game.hud?.floatText?.(...this.game.screenOf(at.x, at.y + 2.35, at.z), text, kind); }

  /* ------------------------------------------------ whom a skill sees ------------------------------------------------ */

  /** A fighter as the skill effects know a foe: where they stand, and nothing that can be done to them from here. */
  figure(id) {
    let f = this.figures.get(id);
    if (!f) {
      f = { fighterId: id, netId: `f:${id}`, radius: 0.45, tall: 1.75, hover: 0, def: { aggro: 1, dmg: 1 }, afflict: NOOP, endAffliction: NOOP, showAffliction: NOOP, x: 0, y: 0, z: 0, yaw: 0, hp: 1, maxHp: 1, dead: false };
      this.figures.set(id, f);
    }
    const row = this.coliseum.fighter(id);
    const at = this.coliseum.whereIs(id);
    if (at) {
      f.x = at.x;
      f.y = at.y;
      f.z = at.z;
      f.yaw = id === this.me ? this.game.player.yaw : at.yaw || 0;
    }
    f.dead = !row || row.out || !at;
    f.hp = row?.hp || 0;
    f.maxHp = row?.maxHp || 20;
    f.def.aggro = this.hidden(id) ? 0 : 1;
    f.stun = this.left(id, 'stun');
    f.slowT = this.left(id, 'slow');
    f.markT = this.left(id, 'mark');
    f.burnT = this.left(id, 'burn');
    f.poisonT = this.left(id, 'poison');
    f.bleedT = this.left(id, 'bleed');
    return f;
  }
  /** Everybody still up against a team, but those lost to sight. */
  against(team) {
    const m = this.coliseum.match;
    if (!m) return [];
    return [...m.fighters.values()].filter((f) => f.team !== team && !f.out).map((f) => this.figure(f.id)).filter((f) => !f.dead && f.def.aggro);
  }
  /** Opponents a skill could go to from here, nearest first. */
  inReach(range) {
    const p = this.game.player.pos;
    const plan = this.coliseum.match.plan;
    const d = (f) => Math.hypot(f.x - p.x, f.z - p.z);
    return this.against(this.coliseum.match.team).filter((f) => d(f) <= range && arenaSight(plan, p.x, p.z, f.x, f.z)).sort((a, b) => d(a) - d(b));
  }
  /** A place on the ground, for the skills that come down on a foe when there is none. */
  spot(x, z) { return { spot: true, x, y: this.game.world.heightAt(x, z), z, yaw: 0, radius: 0.45, hover: 0, hp: 1, maxHp: 1, dead: false, def: { aggro: 1, dmg: 1 }, afflict: NOOP, endAffliction: NOOP }; }

  /* ------------------------------------------------ casting ------------------------------------------------ */

  no(text) {
    const t = clock();
    if (text !== this.saidNo || t - (this.saidAt || 0) > 900) this.game.hud?.toast?.(text, 1300);
    this.saidNo = text;
    this.saidAt = t;
    return false;
  }

  cast(id) {
    const c = this.coliseum;
    const g = this.game;
    const p = g?.player;
    const m = c.match;
    const a = arenaSkill(id);
    const s = SKILLS[id];
    if (!a || !p || !m || !this.view || m.result || !m.begun || !g.progress.hasSkill(id)) return false;
    // A World 1 from before skills were let into the arena settles none.
    if (!m.skills) return this.no('Skills are disabled in the Colosseum');
    if (!maySkill(a, m.cap)) return this.no(`Even footing: no skills above level ${m.cap}`);
    if (p.dead || p.state === 'roll' || p.state === 'stagger') return false;
    const wait = Math.max((p.cds[id] || 0) * 1000, this.castAt + CAST_GAP_MS - clock(), 0);
    if (wait > 0) {
      if (wait > EARLY_MS) return (p.cds[id] || 0) > 0 ? this.no('Not ready.') : false;
      this.next = { id, at: clock() + wait };
      return true;
    }
    if (!canPay(g, s)) { poorToast(g, s); return false; }
    if (a.calm && p.attackedBy && (6 - p.attackedBy.t) * 1000 < a.calm) return this.no('Too close to a blow. Break away first.');

    const aimed = this.aim(a);
    if (aimed === false) return false;
    this.turn(a, aimed);
    const ground = a.on === 'spot' || (a.on === 'zone' && a.ahead === undefined && !a.follow);
    if (a.on === 'near') this.prey = this.inReach(a.range + 0.5).filter((f) => !a.needs || this.has(f.fighterId, a.needs)).slice(0, a.count);
    else if (a.on === 'shot' || a.on === 'foe') this.prey = [aimed];
    else if (ground) {
      const f = p.facing;
      const at = aimed || this.spot(p.pos.x + f.x * AHEAD, p.pos.z + f.z * AHEAD);
      this.prey = a.count > 1 ? (aimed ? [aimed, ...this.inReach(a.range).filter((x) => x !== aimed)] : []) : [at];
    } else this.prey = null;
    const at = ground && this.prey[0] ? [this.prey[0].x, this.prey[0].z] : null;

    p.fxSeq = ((p.fxSeq | 0) + 1) & 0xffff;
    this.seek = a.on === 'shot' ? { id: aimed.fighterId, skill: id, fan: !!a.fan } : null;
    // A step behind somebody is over once the skill has played; World 1 hears of the skill first, and of the step after.
    const from = { x: p.pos.x, z: p.pos.z };
    const ran = SELF_TIMERS.map((k) => p[k] || 0);
    let ok = false;
    try {
      ok = castSkillVisual(this.view, id);
    } finally {
      this.prey = null;
    }
    if (!ok) return false;
    // What it leaves on the hunter goes when World 1 has it go, not when it would in the open world.
    SELF_TIMERS.forEach((k, i) => { if (k !== 'ironHits' && p[k] > ran[i]) p[k] = Math.max(ran[i], Math.min(p[k], lasts(a))); });
    if (a.move === 'leap' && aimed) p.leapT = Math.max(0.12, Math.min(p.leapT, (Math.hypot(aimed.x - from.x, aimed.z - from.z) - LEAP_SHORT) / LEAP_SPEED));
    const ally = a.ally ? this.ally() : null;
    c.mmo.sendPvp('pvp_cast', { skill: id, yaw: p.yaw, n: p.fxSeq, ...(aimed?.fighterId ? { target_id: aimed.fighterId } : {}), ...(ally ? { ally_id: ally } : {}), ...(at ? { at } : {}) });
    if (a.move === 'blink' || a.move === 'behind') c.mmo.sendStep?.();
    const before = [p.fury, p.mana, p.stamina];
    pay(g, s);
    this.paid.set(id, [before[0] - p.fury, before[1] - p.mana, before[2] - p.stamina]);
    p.cds[id] = (a.cd / 1000) * (1 - this.rush);
    this.castAt = clock();
    this.next = null;
    g.hud?.floatText?.(...g.screenOf(p.pos.x, p.pos.y + 2.15, p.pos.z), s.name, 'gold');
    return true;
  }

  /** The opponent a skill goes to: a figure, null when it needs none, or false when it does and there is nobody. */
  aim(a) {
    const c = this.coliseum;
    if (a.on === 'self' && !a.move) return null;
    if (a.on === 'near') {
      const near = this.inReach(a.range + 0.5);
      if (!near.length) return this.no('No opponent in reach and in sight');
      if (a.needs && !near.some((f) => this.has(f.fighterId, a.needs))) return this.no('No poisoned opponent in reach');
      return near[0];
    }
    const must = a.on === 'shot' || a.on === 'foe';
    const range = must || a.on === 'spot' || a.on === 'zone' ? a.range : TURN_WITHIN;
    const id = c.foe(range, { sight: a.move !== 'behind' })?.id;
    if (id) return this.figure(id);
    return must ? this.no(a.move === 'behind' ? 'No opponent near enough' : 'No opponent in reach and in sight') : null;
  }

  /** Face whoever the skill is for. A blink goes the way the hunter is looking, and nowhere near them if they can help it. */
  turn(a, aimed) {
    const g = this.game;
    const p = g.player;
    if (a.move === 'blink') {
      if (g.input && !g.input.touch && p.aimDir && g.input.aim?.has) p.yaw = Math.atan2(p.aimDir.x, p.aimDir.z);
      return;
    }
    if (aimed) p.yaw = Math.atan2(aimed.x - p.pos.x, aimed.z - p.pos.z);
  }

  /** The teammate a mending skill goes to: the one picked, or the worst hurt near by when the hunter is whole. */
  ally() {
    const c = this.coliseum;
    const p = this.game.player.pos;
    const near = [...c.match.fighters.values()].filter((f) => f.id !== this.me && f.team === c.match.team && !f.out && f.hp < f.maxHp).filter((f) => {
      const at = c.whereIs(f.id);
      return at && Math.hypot(at.x - p.x, at.z - p.z) < 13;
    });
    const picked = String(this.game.targeting?.hunter?.id || '').replace(REMOTE, '');
    const own = c.fighter(this.me);
    const mine = own ? own.hp / own.maxHp : 1;
    const worst = near.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    return near.find((f) => f.id === picked)?.id || (worst && worst.hp / worst.maxHp < mine ? worst.id : null);
  }

  /* ------------------------------------------------ as World 1 tells it ------------------------------------------------ */

  /** Somebody's skill, let through by World 1: everybody else's screen plays it, on the opponents it went to. */
  onCast(msg) {
    const g = this.game;
    const by = this.coliseum.fighter(msg.id);
    if (!by || !g) return;
    if (msg.id === this.me) {
      if (Number.isFinite(msg.cd) && g.player?.cds) g.player.cds[msg.skill] = msg.cd / 1000;
      return;
    }
    const r = g.remotes?.get?.(REMOTE + msg.id);
    const a = arenaSkill(msg.skill);
    if (!r || !a) return;
    const told = (msg.targets || []).filter((id) => this.coliseum.fighter(id)).map((id) => this.figure(id)).filter((f) => !f.dead);
    const [target] = told;
    if (a.on === 'spot' || (a.on === 'zone' && Array.isArray(msg.at))) r.arenaPrey = a.count > 1 ? told : [this.spot(msg.at[0], msg.at[1])];
    else if (a.on === 'shot' || a.on === 'near' || a.on === 'foe') r.arenaPrey = told;
    r.arenaSeek = a.on === 'shot' && target ? { id: target.fighterId, skill: msg.skill, fan: !!a.fan } : null;
    try {
      g.worldView?.playRemoteSkill?.({ caster_id: msg.id, skill: msg.skill, yaw: msg.yaw, n: msg.n, x: msg.x, y: msg.y, z: msg.z });
    } finally {
      r.arenaPrey = null;
    }
  }

  /** World 1 would not have it: the hunter gets back what it cost. */
  onRefused(msg) {
    const p = this.game?.player;
    const paid = this.paid.get(msg.skill);
    if (!p || !paid) return;
    this.paid.delete(msg.skill);
    p.fury = Math.min(100, p.fury + paid[0]);
    p.mana = Math.min(p.maxMana, p.mana + paid[1]);
    p.stamina = Math.min(p.maxStamina, p.stamina + paid[2]);
    if (msg.ready_in > 0) p.cds[msg.skill] = msg.ready_in / 1000;
    else delete p.cds[msg.skill];
    if (!/^(Not ready|You are down|You are stunned|Wait)/.test(msg.message || '')) this.no(msg.message);
  }

  /** A blow told by World 1, for the hunter's fury: given by those they land and those they take. */
  onHit(msg) {
    const p = this.game?.player;
    if (!p || !(msg.damage > 0)) return;
    if (msg.attacker === this.me && msg.target !== this.me && !msg.dot && !msg.pet) p.fury = Math.min(100, p.fury + (msg.skill ? ARENA_FURY.skill : ARENA_FURY.blow));
    if (msg.target === this.me) {
      p.fury = Math.min(100, p.fury + ARENA_FURY.hurt);
      const at = msg.attacker !== this.me && this.coliseum.whereIs(msg.attacker);
      // A companion told to defend goes for whoever this was.
      if (at && !msg.dot) p.attackedBy = { x: at.x, z: at.z, t: 6 };
    }
  }

  /** The companion's teeth met: World 1 says what it comes to. */
  bite(figure, big = false) {
    if (figure?.fighterId) this.coliseum.mmo.sendPvp('pvp_pet', { target_id: figure.fighterId, ...(big ? { big: true } : {}) });
  }

  /* ------------------------------------------------ every frame ------------------------------------------------ */

  frame(dt) {
    const m = this.coliseum.match;
    const g = this.game;
    const p = g?.player;
    if (!m || !p || !this.view) return;
    for (const f of m.fighters.values()) if (!f.out) {
      const figure = this.figure(f.id);
      if (figure.dead || !g.vfx) continue;
      statusFx(g, figure, dt);
      if (!this.hidden(f.id)) boonFx(g, figure, { might: this.left(f.id, 'might'), guard: this.left(f.id, 'guard'), rush: this.left(f.id, 'rush'), renew: this.left(f.id, 'renew') });
    }
    if (m.begun && !m.result && !p.dead) p.mana = Math.min(p.maxMana, p.mana + ARENA_SPIRIT_PER_S * dt);
    // Held for as long as World 1 says, whatever else would have moved them on.
    if (this.has(this.me, 'stun') && !p.dead && p.state !== 'stagger') p.setState?.('stagger', this.left(this.me, 'stun'));
    if (this.next && clock() >= this.next.at) {
      const { id } = this.next;
      this.next = null;
      if (!g.uiBlocking) this.cast(id);
    }
  }
}

/**
 * The game as a skill cast in a coliseum sees it: all of it real, but that its monsters are the hunter's opponents, whom
 * nothing here can hurt, and that talents count for nothing, so a skill is as large as World 1 has it for everybody.
 */
export function arenaView(game, caster) {
  const quiet = new Proxy({}, { get: (_, k) => (k === 'pvpMatchId' ? game.mmo?.pvpMatchId : k === 'you' ? game.mmo?.you : NOOP) });
  const progress = new Proxy({}, {
    get(_, k) {
      const pr = game.progress;
      if (k === 'hasSkill') return (id) => SKILLS[id]?.kind !== 'passive' && !!pr.hasSkill(id);
      if (k === 'talentRank') return () => 0;
      const v = pr[k];
      return typeof v === 'function' ? v.bind(pr) : v;
    },
  });
  const over = {
    mmo: () => quiet,
    progress: () => progress,
    targeting: () => null,
    monsters: () => caster.prey || caster.against(caster.coliseum.match?.team),
    strikeMonster: () => NOOP,
    retaliate: () => NOOP,
    petStruck: () => (m, big) => caster.bite(m, big),
    keepClear: () => (at) => caster.coliseum.match && arenaResolve(caster.coliseum.match.plan, at, 0.35),
    spawnProjectile: () => (o) => game.spawnProjectile({ ...o, dmg: 0, splash: o.splash ? 1 : 0, cosmetic: true, homing: 0, seek: seekOf(caster.seek, o) }),
  };
  return new Proxy(game, {
    get(target, k) { return Object.prototype.hasOwnProperty.call(over, k) ? over[k]() : target[k]; },
    set(target, k, v) { target[k] = v; return true; },
  });
}

/** Whom a shot bends to as it flies: the opponent World 1 has it going to. Of a fan, only the shot down the middle. */
export function seekOf(seek, o) {
  if (!seek || seek.skill !== o.skill) return null;
  if (!seek.fan) return seek.id;
  return o.mid ? seek.id : null;
}
