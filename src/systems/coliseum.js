import * as THREE from 'three';
import { ARENA_CENTRE, TEAM_COLORS, TEAM_NAMES, arenaById, arenaSight } from '../data/arenas.js';
import { seededRng } from '../world/ambientClock.js';
import { textSeed } from '../engine/sparkDice.js';
import { SHRINE_POWERS, arenaSkill } from '../data/arenaSkills.js';
import { ArenaCaster } from './arenaCast.js';
import { ArenaCombat } from './arenaCombat.js';
import { FIELD } from '../data/battlefield.js';
import { RUN_KEPT_MS } from '../data/gauntlet.js';
import { ValeBattle } from './valeBattle.js';
import { roundName } from '../data/cup.js';
import { maySkill } from '../data/evenFooting.js';

const REMOTE = 'wv:';
const clock = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());

/** The coliseum is named and both teams are shown until this long before the gates open; then the fighters see the sand. */
export const REVEAL_LEAVES_MS = 3600;
/** World 1 lets a hunter evade again after 1.2 s; asked any sooner the roll would shield them from nothing. */
export const EVADE_GAP_MS = 1300;
/** How long a fallen hunter lies there before the camera goes to a teammate still fighting. */
const FALL_MS = 2200;
/** For somebody watching: the picture draws back as the fighters spread, from this far apart, and never more than so much. */
const FRAME_FROM = 9;
const FRAME_MOST = 1.55;
/** A call to arms stays up this long. */
const CALL_SHOWN_MS = 15_000;
/** Falls this close together are one streak. */
const STREAK_MS = 10_000;
/** World 1 hears one cheer from a hunter in this long (server/pvpWatch.js). */
const CHEER_GAP_MS = 2600;
const STREAKS = { 2: 'Double kill', 3: 'Triple kill' };
/** Marks the opponent a blow would go to. */
const AIM_COLOR = 0xffc81f;
const RING_STEPS = 30;

/** What a blow was, for the line that tells of a fall: a skill's name, or what was left burning. */
const hitName = (msg) => arenaSkill(msg.skill)?.name || (msg.dot === 'burn' ? 'Flames' : msg.dot === 'poison' ? 'Poison' : msg.dot === 'bleed' ? 'Bleeding' : msg.pet ? 'Companion' : msg.thorns ? 'Thorns' : msg.sudden ? 'Sudden death' : '');

/** When champions step in for a hunter on a list, on this page's clock; null when they are not to, or World 1 does not say. */
const fillAt = (msg) => (Number.isFinite(msg.fill_in) ? clock() + msg.fill_in : null);

/**
 * A hunter's side of the Colosseum: the sign-up list, the ready check and the match, as World 1 tells them
 * (server/pvp.js), and what those look like in the world. The panels are drawn from this by src/ui/coliseum.js.
 */
export class Coliseum {
  constructor(mmo) {
    this.mmo = mmo;
    /** Signed up and waiting: { mode, size, since, waiting, needed, note }. */
    this.queue = null;
    /** A match offered: { id, mode, required, accepted, answered, until, span }. */
    this.offer = null;
    this.match = null;
    /** How busy each bracket is: { waiting: { mode: n }, fighting: { mode: n } }. */
    this.traffic = null;
    /** The last thing World 1 said about signing up. */
    this.notice = '';
    this.resultsHidden = false;
    /** Somebody is waiting for an opponent: { mode, waiting, needed, until }. */
    this.call = null;
    /** The matches a hunter may watch now, as World 1 last told them (server/pvpWatch.js), and one that has just begun: { id, names, mode, kind, until }. */
    this.live = [];
    this.begun = null;
    /** A duel this hunter is asked to: { id, from, until, span }, and the one they have asked for: { id, name, until }. */
    this.challenged = null;
    this.challenging = null;
    /** The standings as last read, by board. */
    this.standings = {};
    /** The Gauntlet as World 1 last told it: { week, endsAt, record, run: { won, ms, until } | null } (src/data/gauntlet.js). */
    this.gauntlet = null;
    /** The Cup as World 1 last told it (server/pvpCup.js), with its clocks as times of this page; a word that one is coming: { name, n, until }; and what the last word brought: titles earned, a call missed. */
    this.cup = null;
    this.cupSoon = null;
    /** Somebody this hunter is about to challenge, until they have said on what terms: { id, name }. */
    this.duelAsk = null;
    /** The connection went in the middle of a match: { until }, for as long as World 1 keeps the hunter's place. */
    this.lost = null;
    this.ui = null;
    this.rings = new Map();
    this.pending = [];
    this.evadedAt = -Infinity;
    this.aim = null;
    this.aimAt = 0;
    this.mark = null;
    /** Skills on the sand, and what everybody is under (src/systems/arenaCast.js). */
    this.skills = new ArenaCaster(this);
    /** Strikes in threes, the guard, and what is coming (src/systems/arenaCombat.js). */
    this.combat = new ArenaCombat(this);
    /** Glassfall Vale, the battlefield: its muster, and what a battle there adds to a match (src/systems/valeBattle.js). */
    this.vale = new ValeBattle(this);
  }

  get game() { return this.mmo.game; }
  /** This hunter, and through a lost connection whoever they were in the match. */
  get me() { return this.mmo.you?.id || this.match?.me; }

  /** The hunter's own level, which opens the Colosseum and sets their tier (src/data/pvpTiers.js). */
  get level() { return this.game?.progress?.hunterLevel; }

  changed() { this.ui?.paint(); }

  /* ------------------------------------------------ signing up ------------------------------------------------ */

  onQueue(msg) {
    if (msg.status === 'queued') {
      this.queue = { mode: msg.mode, tier: msg.tier ?? null, size: msg.party_size || 1, since: clock() - (msg.waited_ms || 0), waiting: this.queue?.waiting || 0, needed: Number(msg.mode?.[0]) * 2 || 2, note: msg.message || '', fillAt: fillAt(msg) };
      this.notice = '';
      this.offer = null;
    } else {
      this.queue = null;
      this.offer = null;
      if (msg.status === 'cancelled') this.notice = msg.message || 'You are off the list.';
    }
    this.changed();
  }

  onWaiting(msg) {
    if (this.queue?.mode === msg.mode) Object.assign(this.queue, { waiting: msg.waiting | 0, needed: msg.needed | 0, fillAt: fillAt(msg) });
    this.changed();
  }

  onStatus(msg) {
    this.traffic = { waiting: msg.waiting || {}, fighting: msg.fighting || {} };
    if (msg.gauntlet) this.keepGauntlet(msg.gauntlet);
    if (msg.cup) this.keepCup(msg.cup);
    this.live = msg.live || [];
    this.changed();
  }

  /* ------------------------------------------------ the Gauntlet ------------------------------------------------ */

  keepGauntlet(g) {
    const t = clock();
    if (this.mmo.you && g.record) this.mmo.you.pvp_gauntlet = g.record;
    this.gauntlet = { week: g.week, endsAt: t + (Number(g.ends_in) || 0), record: g.record, run: g.run ? { won: g.run.won | 0, ms: g.run.ms | 0, until: t + (Number(g.run.kept_ms) || 0) } : null };
  }
  onGauntlet(msg) {
    this.keepGauntlet(msg);
    this.game?.syncPvpRank?.();
    this.changed();
  }
  /** Into the next bout, or the first of a new run. */
  enterGauntlet(fresh = false) {
    if (this.game?.voyage) { this.game.hud?.toast?.('Finish your crossing first', 1800); return false; }
    return this.mmo.sendPvp('pvp_gauntlet', fresh ? { fresh: true } : {});
  }
  /* ------------------------------------------------ the Cup ------------------------------------------------ */

  keepCup(c) {
    const t = clock();
    const was = this.cup;
    if (this.mmo.you && c.record) this.mmo.you.pvp_cup = c.record;
    this.cup = {
      beginsAt: t + (Number(c.begins_in) || 0), every: Number(c.every) || 0, signed: c.signed | 0, names: c.names || [], in: !!c.in, record: c.record || null, last: c.last || null,
      call: c.call_ms ? { until: t + c.call_ms, span: Number(c.call_span) || c.call_ms } : null, you: c.you ?? null,
      on: c.on ? { ...c.on, rounds: (c.on.rounds || []).map((ties) => ties.map(([a, b, w, ms, match]) => ({ a, b, w, at: ms === null || ms === undefined ? null : t + ms, match }))) } : null,
    };
    if (this.cup.call && !was?.call) this.game?.audio?.horn?.();
    if (this.cup.in || this.cup.on) this.cupSoon = null;
  }
  onCup(msg) {
    this.keepCup(msg);
    // The titles a won Cup brought are worn from its results. World 1's word of them comes just before the results do.
    const m = this.match?.cup ? this.match : null;
    if (msg.titles?.length && m) (m.result || m).titles = msg.titles;
    if (msg.missed) this.game?.hud?.toast?.('The Cup began without you. You did not answer the call.', 3600);
    this.game?.syncPvpRank?.();
    this.changed();
  }
  onCupSoon(msg) {
    if ((this.match && !this.match.practice) || this.offer || this.challenged || this.game?.firstRun?.active) return;
    this.cupSoon = { name: msg.name || 'A hunter', n: msg.n | 0, until: clock() + Math.min(CALL_SHOWN_MS * 2, Number(msg.in_ms) || CALL_SHOWN_MS), beginsAt: clock() + (Number(msg.in_ms) || 0) };
    this.game?.audio?.drum?.(2);
    this.changed();
  }
  dropCupSoon() { this.cupSoon = null; this.changed(); }
  /** Everybody hears who won it. Whoever is in the final reads it in the results. */
  onCupWon(msg) {
    if (msg.you || this.match) return;
    this.game?.hud?.toast?.(`${msg.name} has won the Colosseum Cup.`, 3600);
  }
  /** Put this hunter's name down for the next Cup, or answer its call, or take the name off again. */
  enterCup() {
    this.dropCupSoon();
    return this.mmo.sendPvp('pvp_cup', { do: 'enter' });
  }
  readyCup() {
    if (this.game?.voyage) { this.game.hud?.toast?.('Finish your crossing first', 1800); return false; }
    return this.mmo.sendPvp('pvp_cup', { do: 'ready' });
  }
  leaveCup() { return this.mmo.sendPvp('pvp_cup', { do: 'leave' }); }
  /** This hunter's own way through the bracket: { place, tie, round, foe, out } with the tie they are in or wait for. */
  cupPath() {
    const c = this.cup;
    if (!c?.on || c.you === null) return null;
    const { places, rounds, size } = c.on;
    const mine = (x) => x.a === c.you || x.b === c.you;
    for (let r = rounds.length - 1; r >= 0; r--) {
      const tie = rounds[r].find(mine);
      if (!tie) continue;
      const foe = tie.a === c.you ? tie.b : tie.a;
      const won = tie.w === c.you;
      return { tie, r, round: roundName(size, r), foe: (foe >= 0 && foe !== null && places[foe]) || null, won, out: !!places[c.you].out, champion: won && r === rounds.length - 1 };
    }
    return null;
  }

  /* ------------------------------------------------ asking for a duel ------------------------------------------------ */

  /** Challenge a hunter: on what terms is asked first, if this World 1 knows any but one. */
  askDuel(id, name) {
    if (!this.mmo.pvpCup) return this.mmo.challengePvp(id);
    this.duelAsk = { id, name: name || 'this hunter' };
    this.mmo.mountPvpBoard?.();
    this.changed();
    return true;
  }
  /** Even footing, their own strength, or (null) not at all. */
  sendDuel(even) {
    const to = this.duelAsk;
    this.duelAsk = null;
    this.changed();
    return !!to && even !== null && this.mmo.challengePvp(to.id, even);
  }

  wearTitle(id) { return this.mmo.sendPvp('pvp_title', { title: id || null }); }

  onFound(msg) {
    const span = Number(msg.expires_in) || 20000;
    this.offer = { id: msg.proposal_id, mode: msg.mode, practice: msg.practice || null, champions: msg.champions | 0, required: msg.required || Number(msg.mode?.[0]) * 2 || 2, accepted: 0, answered: !!msg.answered, until: clock() + span, span };
    this.game?.audio?.horn?.();
    this.changed();
  }

  onConfirmation(msg) {
    if (this.offer?.id !== msg.proposal_id) return;
    this.offer.accepted = msg.accepted;
    this.offer.required = msg.required;
    this.changed();
  }

  /* ------------------------------------------------ calls and challenges ------------------------------------------------ */

  onCall(msg) {
    // Nor to a hunter still being shown how to walk.
    if ((this.match && !this.match.practice) || this.queue || this.offer || this.challenged || this.game?.firstRun?.active) return;
    this.call = { mode: msg.mode, waiting: msg.waiting | 0, needed: Math.max(1, msg.needed | 0), until: clock() + CALL_SHOWN_MS };
    this.game?.audio?.drum?.(2);
    this.changed();
  }
  dropCall() {
    this.call = null;
    this.changed();
  }

  onChallenged(msg) {
    if (msg.status === 'open') {
      const span = Number(msg.expires_in) || 30000;
      this.challenged = { id: msg.id, from: msg.from || {}, even: !!msg.even, until: clock() + span, span };
      this.call = null;
      this.game?.audio?.horn?.();
    } else if (this.challenged?.id === msg.id) this.challenged = null;
    this.changed();
  }
  answerChallenge(accept) {
    const c = this.challenged;
    if (!c) return false;
    if (accept && this.game?.voyage) { this.game.hud?.toast?.('Finish your crossing first', 1800); return false; }
    this.challenged = null;
    this.changed();
    return this.mmo.sendPvp('pvp_challenge_answer', { id: c.id, accept: !!accept });
  }

  /* ------------------------------------------------ watching a match ------------------------------------------------ */

  /** Whether this hunter only watches the match they are in: none of its fighters, seen by nobody, with nothing to do but look and cheer. */
  get spectating() { return !!this.match?.watching; }

  /** A match between hunters has begun, for those who are free to see it. */
  onBegun(msg) {
    if (this.match || this.offer) return;
    this.begun = { id: msg.match_id, mode: msg.mode, kind: msg.kind, names: msg.names || [[], []], until: clock() + CALL_SHOWN_MS };
    this.changed();
  }
  dropBegun() { this.begun = null; this.changed(); }

  /** Go and watch: a match on the list, or with no id the champions' own bout. */
  spectate(id = null) {
    this.begun = null;
    if (this.game?.voyage) { this.game.hud?.toast?.('Finish your crossing first', 1800); return false; }
    return this.mmo.sendPvp('pvp_watch', id ? { id } : { show: true });
  }

  onWatchers(msg) {
    if (!this.match || msg.match_id !== this.match.id) return;
    this.match.watchers = msg.n | 0;
    this.changed();
  }

  /** From the stands, for one of the teams. World 1 lets a hunter cheer every few seconds. */
  cheer(team) {
    if (!this.spectating || !this.cheerReady()) return false;
    this.cheeredAt = clock();
    return this.mmo.sendPvp('pvp_cheer', { team });
  }
  cheerReady() { return clock() - (this.cheeredAt ?? -Infinity) >= CHEER_GAP_MS; }
  onCheer(msg) {
    const m = this.match;
    if (!m || msg.match_id !== m.id) return;
    const team = msg.team === 1 ? 1 : 0;
    // One line for all the cheering, so it never pushes a fall off the screen.
    m.feed = m.feed.filter((r) => r.kind !== 'cheer');
    this.note({ kind: 'cheer', who: { name: msg.name || 'A hunter', team } });
    const g = this.game;
    g?.audio?.crowd?.(0.7);
    g?.world?.colosseum?.roar?.(0.75);
    // Their colours go up over that team's gate, on every screen there.
    const c = g?.world?.colosseum?.arena;
    if (c && g.fx?.burst) for (const k of [-1, 0, 1]) this.later((k + 1) * 130, () => g.fx.burst(c.x + k * 7, 8.6 + (k ? 0 : 1.4), c.z + (team ? -21 : 21), [TEAM_COLORS[team], TEAM_COLORS[team], 0xffffff], 22, 4.4, 0.12, 1.1, 3, 1));
    this.changed();
  }

  onChallenge(msg) {
    if (msg.status === 'sent') this.challenging = { id: msg.id, name: msg.name || 'Hunter', until: clock() + (Number(msg.expires_in) || 30000) };
    else if (this.challenging?.id === msg.id) {
      this.challenging = null;
      if (msg.message) this.game?.hud?.toast?.(msg.message, 2600);
    }
    this.changed();
  }

  /** After a duel: who has asked for another, or that the other has gone home. */
  onAgain(msg) {
    const r = this.match?.result;
    if (!r || (msg.match_id && msg.match_id !== this.match.id)) return;
    r.again = msg.gone ? { gone: true, ids: [] } : { ids: msg.ids || [] };
    this.changed();
  }

  onStandings(msg) {
    this.standings[msg.board] = { rows: msg.rows || [], you: msg.you || null, total: msg.total | 0, at: clock() };
    this.changed();
  }

  refused(message) {
    this.notice = message || '';
    this.changed();
  }

  /* ------------------------------------------------ the match ------------------------------------------------ */

  onStart(msg) {
    const t = clock();
    // Back in the match this screen was cut off from: what stands on it stays, and World 1 says how it has gone since.
    const held = !!msg.rejoin && this.match?.id === msg.match_id;
    this.lost = null;
    // A hunter keeps their place on a list while they practise, or watch.
    if (!msg.practice && !msg.watching) this.queue = null;
    this.offer = null;
    this.begun = null;
    this.call = null;
    this.challenged = null;
    this.challenging = null;
    this.duelAsk = null;
    this.cupSoon = null;
    this.notice = '';
    this.resultsHidden = false;
    this.evadedAt = -Infinity;
    const fighters = new Map();
    for (const f of msg.fighters || []) fighters.set(f.id, { ...f, maxHp: f.max_hp, out: !!f.out, left: !!f.left, awayUntil: f.away_for ? t + f.away_for : 0 });
    const plan = msg.arena === FIELD.id ? FIELD : arenaById(msg.arena);
    this.match = {
      me: this.mmo.you?.id, id: msg.match_id, mode: msg.mode, team: msg.team, arena: msg.arena, name: msg.arena_name || plan.name, plan, fighters,
      // A battle in the vale is a match with five works to hold: nobody is out of it for good, and no sudden death ends it.
      field: msg.field ? this.vale.begin(msg) : null,
      startsAt: t + (Number(msg.starts_in) || 0) - (Number(msg.ran_for) || 0), suddenAt: msg.field || msg.lesson ? Infinity : t + (Number(msg.sudden_in) || 240000), begun: false, sudden: false, count: 0, feed: [], fellAt: 0, result: null,
      friendly: !!msg.friendly, practice: msg.practice || null, gauntlet: msg.gauntlet || null, skills: !!msg.skills,
      // World 1 settles a blow when it lands, and knows a guard: one from before that does not say so.
      craft: !!msg.craft,
      // Levels and gear set aside, with the level skills are taken up to; and the round of the Cup it is, if any.
      lesson: msg.lesson ? this.lessonOf(msg.lesson) : null,
      even: !!msg.even, cap: msg.even ? msg.skill_cap || null : null, cup: msg.cup || null, falls: 0, streaks: new Map(), shout: null, watch: null, shrine: null,
      // Only looking on: `team` is null, and `watch` whom the picture stays with (null for all of them).
      watching: !!msg.watching, kind: msg.kind || null, watchers: msg.watchers | 0,
    };
    this.pending = [];
    this.combat.begin();
    this.game?.enterPvpArenaFromServer?.(msg);
    if (held) this.skills.states.clear();
    else this.skills.begin();
    this.game?.world?.colosseum?.shrine?.();
    if (msg.watching) this.match.begun = this.match.startsAt <= t;
    if (msg.rejoin) {
      const m = this.match;
      // The gate opened a while ago, and nobody is told so twice.
      m.begun = m.startsAt <= t;
      if (this.fighter(this.me)?.out) {
        m.fellAt = t - FALL_MS;
        const p = this.game?.player;
        if (p) { p.hp = 0; p.dead = true; p.setState?.('dead', 1); }
      }
      this.game?.hud?.toast?.('You are back in the match.', 2400);
    }
    this.placeRings();
    this.changed();
  }

  /** Held at the gate until it opens, reading how the battle went, or only watching it: the hunter does not move or strike. */
  get blocking() {
    const m = this.match;
    return !!m && (m.watching || !!this.lost || clock() < m.startsAt || (!!m.result && !this.resultsHidden));
  }
  get fighting() {
    const m = this.match;
    return !!m && m.begun && !m.result && !m.watching;
  }
  /** From the gate to the result, for as long as the hunter stands. */
  get inBattle() { return !!this.match && !this.match.watching && !this.match.result && !this.fighter(this.me)?.out; }
  fighter(id) { return this.match?.fighters.get(id) || null; }

  /** Whether a skill is above what the match's even footing allows (src/data/evenFooting.js). */
  overCap(skill) {
    const a = this.match?.cap ? arenaSkill(skill) : null;
    return !!a && !maySkill(a, this.match.cap);
  }

  /** Where a fighter stands as this screen shows them: { x, y, z }, or null. */
  whereIs(id) {
    const g = this.game;
    if (id === this.me) return g?.player?.pos || null;
    const r = g?.remotes?.get?.(REMOTE + id);
    if (r?.ready) return r;
    return this.mmo.nearby.get(id) || null;
  }

  /**
   * The opponent a blow should go to: the one the hunter has picked, else the nearest, if they can be struck from here.
   * `sight` false asks for one a hunter could step to, whatever stands between.
   */
  foe(reach, { sight = true } = {}) {
    const mmo = this.mmo;
    const p = mmo.game?.player?.pos;
    if (!p || !mmo.pvpMatchId || this.spectating) return null;
    const plan = this.match?.plan;
    const picked = mmo.game.targeting?.hunter?.id;
    let best = null;
    for (const row of mmo.nearby.values()) {
      if (row.zone !== `colosseum:${mmo.pvpMatchId}` || row.pvp_team === mmo.pvpTeam || row.pvp_dead || this.fighter(row.id)?.out || this.skills.hidden(row.id)) continue;
      const d = Math.hypot(row.x - p.x, row.z - p.z);
      if (d > reach || (sight && plan && !arenaSight(plan, p.x, p.z, row.x, row.z))) continue;
      if (this.vale.sight && d > this.vale.sight) continue;
      const rank = picked === REMOTE + row.id ? -1 : d;
      if (!best || rank < best.rank) best = { id: row.id, x: row.x, z: row.z, distance: d, rank };
    }
    return best;
  }

  /** Whether World 1 would shield the hunter if they evaded now, and how far on they are to it (0-1). */
  evadeReady() { return clock() - this.evadedAt >= EVADE_GAP_MS; }
  evaded() { this.evadedAt = clock(); this.combat.rolled(); }
  evadeShare() { return Math.max(0, Math.min(1, (clock() - this.evadedAt) / EVADE_GAP_MS)); }

  /** Pick an opponent to strike before any other in reach. */
  pick(id) {
    const f = this.fighter(id);
    const ref = this.game?.remotes?.get?.(REMOTE + id);
    if (!f || f.out || this.spectating || f.team === this.match.team || !ref) return false;
    this.game.targeting?.select?.('hunter', ref);
    this.aimAt = 0;
    this.changed();
    return true;
  }
  get picked() {
    const id = String(this.game?.targeting?.hunter?.id || '').replace(/^wv:/, '');
    const f = id && this.fighter(id);
    return f && !f.out && !this.spectating && f.team !== this.match.team && !this.skills.hidden(id) ? id : null;
  }

  /** Whether another hunter is on this hunter's side: 0 or 1 for their team, null outside a match. */
  teamOf(id) { return this.fighter(id)?.team ?? null; }

  onHit(msg) {
    const m = this.match;
    const target = this.fighter(msg.target);
    if (!m || !target || (msg.match_id && msg.match_id !== m.id)) return;
    const attacker = this.fighter(msg.attacker);
    target.hp = msg.hp;
    if (msg.max_hp) target.maxHp = msg.max_hp;
    if (msg.defeated && !target.out) {
      target.out = true;
      target.fellAt = clock();
      if (target.id === this.me) m.fellAt = clock();
      this.note({ kind: 'kill', by: attacker ? { name: attacker.name, team: attacker.team } : null, who: { name: target.name, team: target.team }, ranged: !!msg.ranged, how: hitName(msg) });
      this.callOut(attacker, target);
    }
    if (msg.sudden && !m.sudden) m.sudden = true;
    // The blow is shown when it is seen to land: at the cut, or when the shot gets there.
    const from = attacker && this.whereIs(attacker.id);
    const to = this.whereIs(target.id);
    this.skills.onHit(msg);
    const weapon = !(msg.skill || msg.dot || msg.pet || msg.thorns || msg.sudden);
    if (weapon) this.combat.settled(msg);
    // World 1 tells of a blow as it lands. One from before that told of a weapon's as it was swung.
    const wait = m.craft || !weapon || !attacker || !from || !to ? 0 : msg.ranged ? 160 + Math.hypot(from.x - to.x, from.z - to.z) * 48 : 150;
    this.later(wait, () => this.showHit(msg, attacker, target));
    this.changed();
  }

  showHit(msg, attacker, target) {
    const g = this.game;
    const at = this.whereIs(target.id);
    if (!g?.hud?.floatText || !at || this.match?.result?.closed) return;
    const mine = target.id === this.me;
    const by = attacker?.id === this.me;
    const spot = g.screenOf(at.x, at.y + 2.2, at.z);
    if (msg.perfect || msg.guarded) this.showGuard(msg, at, spot, { mine, by, from: attacker && this.whereIs(attacker.id) });
    else if (msg.damage > 0 && msg.dot) {
      // A burn or a poison ticks on quietly.
      g.hud.floatText(...spot, `-${Math.round(msg.damage)}`, `col-dot ${msg.dot}`);
      if (mine) g.shake?.(0.05);
    } else if (msg.damage > 0) {
      // A finisher, or a blow through an opening, is worth seeing.
      const big = msg.finish || msg.edge;
      g.hud.floatText(...spot, `-${Math.round(msg.damage)}`, `${mine ? 'hurt' : by ? 'crit' : 'col-team' + target.team}${big ? ' col-big' : ''}`);
      if (msg.edge && (by || mine)) g.hud.floatText(spot[0], spot[1] - 26, 'Opening!', 'col-word');
      if (msg.finish) {
        g.fx?.ring?.(at.x, at.y + 1, at.z, attacker ? TEAM_COLORS[attacker.team] : 0xffd23f, 18, 5, 0.09, 0.4);
        g.fx?.burst?.(at.x, at.y + 1.1, at.z, [0xffffff, 0xffe27a, 0xffb347], 14, 4, 0.09, 0.45);
      }
      if (mine) {
        g.hud.hurtFlash?.();
        g.shake?.(big ? 0.34 : 0.22);
      } else if (by) {
        g.hitstop?.(big ? 0.09 : 0.05);
        g.shake?.(big ? 0.28 : 0.16);
        g.punch?.(big ? 0.28 : 0.16);
      }
      if (mine) g.audio?.hurt?.();
      else if (by || !attacker) g.audio?.hit?.();
      g.world?.colosseum?.roar?.(msg.defeated ? 1 : 0.35);
    } else if (msg.evaded) g.hud.floatText(...spot, 'Evaded', 'miss');
    else if (msg.blocked) g.hud.floatText(...spot, 'Behind cover', 'miss');
    // Nobody else needs telling that somebody swung short.
    else if (msg.short) { if (by || mine) g.hud.floatText(...spot, 'Out of reach', 'miss'); }
    else g.hud.floatText(...spot, 'Missed', 'miss');
    if (msg.defeated) {
      g.audio?.crowd?.(1);
      const c = TEAM_COLORS[target.team];
      g.fx?.ring?.(at.x, at.y + 0.2, at.z, c, 26, 4.5, 0.1, 0.7);
    }
  }

  /** A blow met by a raised guard: most of it stopped, all of it stopped dead, or the last the guard could bear. */
  showGuard(msg, at, spot, { mine, by, from }) {
    const g = this.game;
    const d = from ? Math.hypot(from.x - at.x, from.z - at.z) || 1 : 1;
    const way = from ? { x: (from.x - at.x) / d, z: (from.z - at.z) / d } : { x: 0, z: 1 };
    const edge = [at.x + way.x * 0.65, at.y + 1.15, at.z + way.z * 0.65];
    if (msg.perfect) {
      g.hud.floatText(...spot, mine || by ? 'Perfect guard!' : 'Guarded', 'col-word col-perfect');
      g.fx?.ring?.(...edge, 0xffffff, 22, 6, 0.09, 0.38);
      g.fx?.ring?.(at.x, at.y + 0.2, at.z, 0xffe27a, 26, 4.4, 0.1, 0.5);
      g.fx?.burst?.(...edge, [0xffffff, 0xfff2b0, 0x9fd8ff], 26, 5.2, 0.09, 0.5, 5, 1.4);
      g.audio?.parry?.();
      if (mine || by) { g.hitstop?.(0.1); g.shake?.(0.2); g.punch?.(mine ? 0.3 : 0.1); }
      g.world?.colosseum?.roar?.(0.6);
      return;
    }
    g.hud.floatText(...spot, msg.damage > 0 ? `-${Math.round(msg.damage)}` : 'Blocked', 'col-guarded');
    g.fx?.burst?.(...edge, [0xffffff, 0xffe27a, 0x9fd8ff], msg.finish ? 16 : 9, 3.4, 0.07, 0.34, 7, 1.2);
    if (msg.broke) {
      g.hud.floatText(spot[0], spot[1] - 28, 'Guard broken!', 'col-word col-broke');
      g.fx?.burst?.(...edge, [0xcfd6e4, 0x8fa0bc, 0xffffff, 0xff8a5c], 34, 5.4, 0.13, 0.8, 11, 2);
      g.audio?.shatter?.();
      if (mine) { g.shake?.(0.4); g.hud.hurtFlash?.(); }
      g.world?.colosseum?.roar?.(0.7);
    } else g.audio?.block?.();
    if (by) { g.hitstop?.(0.04); g.shake?.(0.1); }
    else if (mine) g.punch?.(0.12);
  }

  /* ------------------------------------------------ skills and shrines ------------------------------------------------ */

  onCast(msg) {
    if (!this.match || msg.match_id !== this.match.id) return;
    this.skills.onCast(msg);
  }

  onState(msg) {
    if (!this.match || msg.match_id !== this.match.id || !this.fighter(msg.id)) return;
    this.skills.onState(msg);
    this.changed();
  }

  /** A guard goes up, comes down, is worn or breaks: { id, up, meter, broken_ms }. */
  onGuard(msg) {
    if (!this.match || msg.match_id !== this.match.id || !this.fighter(msg.id)) return;
    this.combat.onGuard(msg);
    // Their pose follows with their next step, some moments later: a guard raised in time has to be seen in time.
    const r = msg.id !== this.me && this.game?.remotes?.get?.(REMOTE + msg.id);
    if (r) r.guardTold = { up: !!msg.up, left: 0.32 };
    this.changed();
  }
  /** A finisher sets out: { id, target, ms }. */
  onWind(msg) {
    if (this.match && msg.match_id === this.match.id && this.fighter(msg.id)) this.combat.onWind(msg);
  }
  /** The lesson that is on (src/data/lessons.js), as World 1 tells it: { id, n, of, so, goal, state, count, miss }. */
  lessonOf(msg, was = null) {
    return { id: msg.id, afar: !!msg.afar, n: msg.n | 0, of: msg.of | 0, so: msg.so | 0, goal: msg.goal | 0, state: msg.state || 'on', miss: msg.miss || (msg.count || !was || was.id !== msg.id ? null : was.miss), missAt: msg.miss ? clock() : was?.missAt || 0 };
  }
  onLesson(msg) {
    const m = this.match;
    if (this.mmo.you && Array.isArray(msg.done)) this.mmo.you.pvp_lessons = { done: msg.done };
    if (!m || msg.match_id !== m.id) return;
    m.lesson = this.lessonOf(msg, m.lesson);
    const audio = this.game?.audio;
    if (msg.state === 'done') { audio?.tone?.(660, 0.16, 'triangle', 0.13); audio?.tone?.(880, 0.16, 'triangle', 0.13, 0, 0.12); audio?.tone?.(1320, 0.34, 'triangle', 0.13, 0, 0.24); this.game?.world?.colosseum?.roar?.(0.6); }
    else if (msg.count) audio?.tone?.(880, 0.14, 'triangle', 0.12, 60);
    this.changed();
  }
  onPush(msg) {
    if (this.match && msg.match_id === this.match.id) this.combat.onPush(msg);
  }

  onMend(msg) {
    const f = this.fighter(msg.target);
    if (!f || msg.match_id !== this.match.id) return;
    f.hp = msg.hp;
    if (msg.max_hp) f.maxHp = msg.max_hp;
    const at = this.whereIs(f.id);
    if (at && !this.skills.hidden(f.id)) this.game?.hud?.floatText?.(...this.game.screenOf(at.x, at.y + 2.2, at.z), `+${Math.round(msg.amount)}`, 'heal');
    this.changed();
  }

  /** A shrine stirs, wakes, goes cold or is taken: { at, power, state, in_ms, by }. */
  onShrine(msg) {
    const m = this.match;
    if (!m || msg.match_id !== m.id) return;
    const was = m.shrine;
    const t = clock();
    const power = SHRINE_POWERS[msg.power];
    m.shrine = { at: msg.at === 1 ? 1 : 0, power: power ? msg.power : null, state: msg.state, since: t, until: t + (Number(msg.in_ms) || 0), span: Math.max(1, Number(msg.in_ms) || 1), by: msg.by || null };
    const g = this.game;
    const hall = g?.world?.colosseum;
    hall?.shrine?.(m.shrine.at, msg.power, msg.state, (Number(msg.in_ms) || 0) / 1000);
    if (msg.state === 'wake') g?.audio?.tone?.(196, 0.9, 'sine', 0.09, 60);
    if (msg.state === 'lit') {
      g?.audio?.horn?.();
      hall?.roar?.(0.4);
    }
    if (msg.state === 'taken' && power) {
      const f = this.fighter(msg.by);
      if (f) {
        this.note({ kind: 'shrine', who: { name: f.name, team: f.team }, power: msg.power });
        m.shout = { title: power.name, line: f.id === this.me ? power.line : `${f.name} takes it`, team: f.team, at: t, power: msg.power };
      }
      if (msg.by === this.me) g?.audio?.victory?.();
      else g?.audio?.crowd?.(0.6);
      hall?.roar?.(0.6);
    } else if (msg.state === 'out' && !was) m.shrine = null;
    this.changed();
  }
  /** Where the shrine that is awake stands: { x, y, z, power, state }, or null. */
  shrineAt() {
    const s = this.match?.shrine;
    if (!s?.power || (s.state !== 'wake' && s.state !== 'lit') || this.match.result) return null;
    const c = this.game?.world?.colosseum?.arena;
    const at = this.match.plan.shrines[s.at];
    return c ? { x: c.x + at.x, y: ARENA_CENTRE.y, z: c.z + at.z, power: s.power, state: s.state, left: Math.max(0, s.until - clock()), span: s.span } : null;
  }

  onOut(msg) {
    const f = this.fighter(msg.id);
    if (!f || f.out) return;
    f.out = true;
    f.left = true;
    this.dropRing(f.id);
    this.note({ kind: 'left', who: { name: f.name, team: f.team } });
    this.changed();
  }

  onResult(msg) {
    const m = this.match;
    if (!m || (msg.match_id && msg.match_id !== m.id)) return;
    const mine = msg.fighters?.find((f) => f.id === this.me) || null;
    // How the run stands now (the Gauntlet): the board knows it before the hunter is home.
    const run = msg.gauntlet;
    if (run && this.mmo.you) this.mmo.you.pvp_gauntlet = run.record;
    if (run && this.gauntlet) Object.assign(this.gauntlet, { record: run.record, run: run.over ? null : { won: run.won, ms: run.ms, until: clock() + RUN_KEPT_MS } });
    m.result = { ...(m.titles ? { titles: m.titles } : {}), ...msg, won: m.watching ? null : msg.winner === m.team && !mine?.left, mine, at: clock(), exitAt: clock() + (Number(msg.exit_in) || 90000) };
    this.resultsHidden = false;
    this.fireworks(msg.winner);
    const g = this.game;
    this.later(500, () => {
      g?.audio?.crowd?.(1);
      if (m.result.won || m.watching) g?.audio?.victory?.();
      else g?.audio?.defeat?.();
    });
    this.changed();
  }

  /** The hunter is home again (or was sent there because the connection went). */
  onEnd() {
    this.match = null;
    this.lost = null;
    this.pending = [];
    this.resultsHidden = false;
    this.skills.end();
    this.clearRings();
    this.changed();
  }

  /**
   * The connection dropped. World 1 keeps a fighter's place for a while with somebody standing in it, so the match stays
   * on the screen until the hunter is back in it or their time is up. `back`: whether this page is going to try.
   */
  onDrop(back = false) {
    this.queue = null;
    this.offer = null;
    this.call = null;
    this.challenged = null;
    this.challenging = null;
    this.duelAsk = null;
    this.cupSoon = null;
    // World 1 says again how the Cup stands when they are back.
    this.cup = null;
    if (!this.match) { this.changed(); return; }
    // Nobody keeps a place in the stands.
    if (back && this.mmo.pvpSeatMs && !this.match.result && !this.match.watching) {
      this.lost ||= { until: clock() + this.mmo.pvpSeatMs };
      this.changed();
      return;
    }
    const over = !!this.match.result || this.match.watching;
    this.goHome();
    this.game?.hud?.toast?.(over ? 'The connection was lost.' : 'The connection was lost, and the match with it.', 3200);
  }
  /**
   * World 1 has let this hunter in again: `seat` is the match they are still in, or null. Returns whether the match on
   * this screen is that one: it goes on with the pvp_match_start that follows.
   */
  onWelcome(seat, msg = {}) {
    if (!this.match) return false;
    if (seat && seat === this.match.id) return true;
    this.goHome(msg.pose, msg.you?.hp);
    return false;
  }
  /** How long the place in the match is still kept, in ms: 0 when nothing is lost. The hunt is held meanwhile (src/net/worldHold.js). */
  get seatLeft() { return this.lost ? Math.max(0, this.lost.until - clock()) : 0; }
  /** Out of time: the match is over for this hunter, whatever became of it. Called while the hunt is held, when no frame runs. */
  lapse() {
    if (!this.lost || this.seatLeft > 0) return;
    this.goHome();
    this.game?.hud?.toast?.('You were away too long, and the match is over for you.', 3600);
  }
  /** Back in the world without a word from World 1 about the match: to where it has them, or where they came from. */
  goHome(pose = null, hp = null) {
    const g = this.game;
    g?.leavePvpArenaFromServer?.({ return_pose: pose || g.pvpHome || null, hp: hp ?? g.player?.hp });
    this.mmo.pvpMatchId = null;
    this.mmo.pvpTeam = null;
    this.mmo.pvpMode = null;
    this.onEnd();
  }

  /** Another fighter's connection went, or they are back: { id, for_ms }. */
  onAway(msg) {
    const f = this.fighter(msg.id);
    if (!f || msg.match_id !== this.match.id) return;
    const away = msg.type === 'pvp_away';
    if (!away && !f.awayUntil) return;
    f.awayUntil = away ? clock() + (Number(msg.for_ms) || 0) : 0;
    this.note({ kind: away ? 'away' : 'back', who: { name: f.name, team: f.team } });
    this.changed();
  }

  note(row) {
    const m = this.match;
    m.feed.push({ ...row, at: clock() });
    if (m.feed.length > 5) m.feed.shift();
  }

  /**
   * A fall worth calling out: { title, line, team, at }. Told from World 1's own order of blows, so every fighter
   * hears the same; only the hunter who is left alone is told so, and only while there is still something to fight for.
   */
  callOut(attacker, target) {
    const m = this.match;
    m.falls++;
    const up = [this.standing(0), this.standing(1)];
    if (attacker) {
      const s = m.streaks.get(attacker.id);
      m.streaks.set(attacker.id, { n: s && clock() - s.at < STREAK_MS ? s.n + 1 : 1, at: clock() });
    }
    if (!up[0] || !up[1]) return;
    const streak = attacker ? STREAKS[m.streaks.get(attacker.id).n] : '';
    const line = attacker ? `${attacker.name} fells ${target.name}` : `${target.name} falls`;
    // In the vale the fallen rise again: only a run of fells is worth calling out.
    if (m.field) { if (streak) m.shout = { title: streak, line, team: attacker.team, at: clock() }; return; }
    const size = Number(m.mode?.[0]) || 1;
    const alone = up[m.team] === 1 && target.team === m.team && !this.fighter(this.me)?.out;
    const lone = m.watching && size > 1 && up[target.team] === 1 && up[1 - target.team] > 1;
    const title = lone ? `${TEAM_NAMES[target.team]} is down to one` : m.watching ? streak || (m.falls === 1 ? 'First blood' : '') : alone ? `You are the last of ${TEAM_NAMES[m.team]}` : streak || (m.falls === 1 ? 'First blood' : up[1 - m.team] === 1 && target.team !== m.team && size > 1 ? 'One opponent left' : '');
    if (title) m.shout = { title, line, team: alone || lone ? target.team : attacker ? attacker.team : target.team, at: clock() };
    if (alone) this.game?.audio?.horn?.();
  }

  /** Whom there is to watch: for a fallen hunter their teammates still fighting, from the stands every fighter still up. */
  mates() {
    const m = this.match;
    if (!m) return [];
    if (m.watching) return [...m.fighters.values()].filter((f) => !f.left && (!f.out || m.result || clock() - (f.fellAt ?? -Infinity) < FALL_MS) && this.game?.remotes?.get?.(REMOTE + f.id)?.ready);
    return [...m.fighters.values()].filter((f) => f.team === m.team && !f.out && f.id !== this.me && this.game?.remotes?.get?.(REMOTE + f.id)?.ready);
  }
  /** Whom a fallen hunter's camera is with: the teammate they chose, or the first still fighting. */
  watching() {
    const m = this.match;
    if (m?.watching) return m.eye || this.picture();
    if (!m || m.result || !m.fellAt || clock() - m.fellAt < FALL_MS) return null;
    const mates = this.mates();
    const f = mates.find((x) => x.id === m.watch) || mates[0];
    return f ? this.game.remotes.get(REMOTE + f.id) : null;
  }
  /**
   * What the picture should be of, from the stands: the fighter it stays with, or the middle of all of them, drawn back
   * as far as they are apart. A fighter lost to sight is not given away by it: it goes to whoever is left to see.
   */
  picture() {
    const m = this.match;
    const seen = this.mates().filter((f) => !this.skills.hidden(f.id));
    const one = m.watch && (seen.find((f) => f.id === m.watch) || (this.mates().some((f) => f.id === m.watch) ? null : seen.find((f) => f.team === m.fighters.get(m.watch)?.team)));
    if (one) {
      const r = this.game.remotes.get(REMOTE + one.id);
      return { id: r.id, name: one.name, x: r.x, y: r.y, z: r.z, yaw: r.yaw, wide: 1 };
    }
    if (!seen.length) return m.eye || null;
    const at = seen.map((f) => this.game.remotes.get(REMOTE + f.id));
    const [x0, x1] = [Math.min(...at.map((p) => p.x)), Math.max(...at.map((p) => p.x))];
    const [z0, z1] = [Math.min(...at.map((p) => p.z)), Math.max(...at.map((p) => p.z))];
    return { id: null, name: '', x: (x0 + x1) / 2, y: Math.min(...at.map((p) => p.y)), z: (z0 + z1) / 2, yaw: 0, wide: Math.min(FRAME_MOST, Math.max(1, Math.hypot(x1 - x0, z1 - z0) / FRAME_FROM)) };
  }
  /** The eye goes over to a new picture instead of jumping there. */
  frameEye(dt) {
    const m = this.match;
    const to = this.picture();
    if (!to) return;
    const k = m.eye ? Math.min(1, dt * 5) : 1;
    const from = m.eye || to;
    m.eye = { ...to };
    for (const a of ['x', 'y', 'z', 'wide']) m.eye[a] = from[a] + (to[a] - from[a]) * k;
  }
  /** How much further back the camera stands than it would behind one hunter (src/main.js). */
  get draw() { return this.match?.watching && this.match.eye ? this.match.eye.wide : 1; }
  /** Watch another fighter: a given one, or the next (1) or last (-1) along. From the stands, all of them comes round too. */
  watch(id, step = 0) {
    const m = this.match;
    const mates = this.mates();
    if (m?.watching) {
      const all = [null, ...mates.filter((f) => !f.out).map((f) => f.id)];
      const to = step ? all[(Math.max(0, all.indexOf(m.watch)) + step + all.length) % all.length] : id;
      if (!all.includes(to)) return false;
      // The bar pressed again, and the picture is of everybody again.
      m.watch = !step && to === m.watch ? null : to;
      this.changed();
      return true;
    }
    if (!m?.fellAt || !mates.length) return false;
    const now = Math.max(0, mates.findIndex((x) => x.id === m.watch));
    const f = step ? mates[(now + step + mates.length) % mates.length] : mates.find((x) => x.id === id);
    if (!f) return false;
    m.watch = f.id;
    this.changed();
    return true;
  }

  standing(team) {
    return [...(this.match?.fighters.values() || [])].filter((f) => f.team === team && !f.out).length;
  }

  hideResults(on = true) {
    this.resultsHidden = on;
    this.changed();
  }

  /* ------------------------------------------------ in the world ------------------------------------------------ */

  later(ms, fn) { this.pending.push({ at: clock() + ms, fn }); }

  /** Every frame of a match (src/main.js): the countdown, blows due to be seen, and each fighter's ring. */
  frame(dt = 0) {
    const m = this.match;
    const t = clock();
    this.frameAim(t);
    this.ui?.frame?.();
    if (this.pending.length) {
      const due = this.pending.filter((p) => p.at <= t);
      this.pending = this.pending.filter((p) => p.at > t);
      for (const p of due) p.fn();
    }
    if (!m) return;
    if (m.watching) this.frameEye(dt);
    this.skills.frame(dt);
    const left = Math.ceil((m.startsAt - t) / 1000);
    if (left > 0 && left <= 3 && m.count !== left) {
      m.count = left;
      this.game.audio?.drum?.(left);
      this.changed();
    }
    if (!m.begun && t >= m.startsAt) {
      m.begun = true;
      m.count = 0;
      this.game.audio?.gong?.();
      if (m.field) this.game.audio?.horn?.();
      else this.game.audio?.crowd?.(0.9);
      this.game.world?.colosseum?.roar?.(0.9);
      this.changed();
    }
    if (!m.sudden && !m.result && t >= m.suddenAt) {
      m.sudden = true;
      this.game.audio?.horn?.();
      this.changed();
    }
    for (const [id, ring] of this.rings) {
      const p = this.whereIs(id);
      const f = m.fighters.get(id);
      ring.visible = !!p && !f?.out && !this.skills.hidden(id);
      if (p) ring.position.set(p.x, p.y + 0.045, p.z);
      ring.rotation.z = (id === this.me ? 1 : -0.4) * (t / 1000);
      // The hunter's own ring is whole when they can evade, and fills again after they have.
      if (id === this.me) for (const part of ring.userData.fill) part.setDrawRange(0, Math.ceil(this.evadeShare() * RING_STEPS) * 6);
    }
  }

  /** Who the next blow goes to, looked up a few times a second, with a mark at their feet: bright in reach, dim out of it. */
  frameAim(t) {
    const m = this.match;
    const on = !!m && m.begun && !m.result && !m.watching && !this.fighter(this.me)?.out;
    if (on && t - this.aimAt > 110) {
      this.aimAt = t;
      const near = this.foe(this.combat.reach())?.id || null;
      const id = near || this.picked;
      this.aim = id ? { id, near: !!near } : null;
    }
    if (!on) this.aim = null;
    const p = this.aim && this.whereIs(this.aim.id);
    if (!p) { if (this.mark) this.mark.visible = false; return; }
    const mark = this.mark ||= this.buildMark();
    if (!mark) return;
    mark.visible = true;
    mark.position.set(p.x, p.y + 0.06, p.z);
    mark.rotation.y = t / 900;
    const beat = this.aim.near ? 1 + Math.sin(t / 130) * 0.06 : 1.16;
    mark.scale.set(beat, 1, beat);
    mark.userData.mat.opacity = this.aim.near ? 1 : 0.45;
    mark.userData.rim.opacity = this.aim.near ? 0.85 : 0.35;
  }
  /** Four arrowheads that point in at a hunter's feet, rimmed dark so they show on sand and snow as on basalt. */
  buildMark() {
    const scene = this.game?.scene;
    if (!scene) return null;
    const head = (pts) => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
    const paint = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const parts = [
      [head([[0, 0.8], [0.34, 1.33], [0, 1.2], [-0.34, 1.33]]), paint(0x1a0c04), 2],
      [head([[0, 0.89], [0.24, 1.25], [0, 1.13], [-0.24, 1.25]]), paint(AIM_COLOR), 3],
    ];
    const mark = new THREE.Group();
    mark.name = 'coliseum-mark';
    Object.assign(mark.userData, { rim: parts[0][1], mat: parts[1][1] });
    for (let k = 0; k < 4; k++) {
      for (const [geo, mat, order] of parts) {
        const arrow = new THREE.Mesh(geo, mat);
        arrow.rotation.set(-Math.PI / 2, 0, (k * Math.PI) / 2);
        arrow.renderOrder = order;
        mark.add(arrow);
      }
    }
    scene.add(mark);
    return mark;
  }
  clearMark() {
    if (!this.mark) return;
    this.mark.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.mark.removeFromParent();
    this.mark = null;
    this.aim = null;
  }

  /** A ring of the team's colour under each fighter, so nobody mistakes a friend for a foe. The hunter's own is whole. */
  placeRings() {
    this.clearRings();
    const scene = this.game?.scene;
    if (!scene) return;
    for (const f of this.match.fighters.values()) {
      const mine = f.id === this.me;
      const parts = mine ? 1 : 3;
      const group = new THREE.Group();
      const fill = [];
      const mat = new THREE.MeshBasicMaterial({ color: TEAM_COLORS[f.team], transparent: true, opacity: mine ? 0.95 : 0.8, depthWrite: false, side: THREE.DoubleSide });
      const back = new THREE.MeshBasicMaterial({ color: 0x05060a, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
      for (let k = 0; k < parts; k++) {
        const arc = (Math.PI * 2) / parts;
        const len = mine ? arc : arc * 0.78;
        const rim = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.72, RING_STEPS, 1, k * arc, len), mat);
        const dark = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.76, RING_STEPS, 1, k * arc, len), back);
        dark.position.z = -0.01;
        rim.renderOrder = 2;
        dark.renderOrder = 1;
        group.add(dark, rim);
        if (mine) fill.push(rim.geometry);
      }
      const flat = new THREE.Group();
      flat.name = 'coliseum-ring';
      flat.userData.fill = fill;
      flat.add(group);
      flat.rotation.x = -Math.PI / 2;
      scene.add(flat);
      this.rings.set(f.id, flat);
    }
  }

  dropRing(id) {
    const ring = this.rings.get(id);
    if (!ring) return;
    ring.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    ring.removeFromParent();
    this.rings.delete(id);
  }
  clearRings() {
    for (const id of [...this.rings.keys()]) this.dropRing(id);
    this.clearMark();
  }

  /** The winners' colours over the stands. Dealt from the match's own number, so every fighter sees the same ones. */
  fireworks(team) {
    const g = this.game;
    const m = this.match;
    const c = g?.world?.colosseum?.arena;
    if (!g?.fx?.burst || !c) return;
    const R = seededRng(textSeed(m.id), 7);
    const color = TEAM_COLORS[team] ?? 0xffd23f;
    const name = TEAM_NAMES[team];
    for (let i = 0; i < 16; i++) {
      const a = R() * Math.PI * 2;
      const r = 6 + R() * 11;
      const y = 7 + R() * 5;
      const tint = R() < 0.35 ? 0xffd23f : color;
      this.later(350 + i * 330 + R() * 160, () => {
        if (this.match !== m || !name) return;
        g.fx.burst(c.x + Math.cos(a) * r, 2.2 + y, c.z + Math.sin(a) * r, [tint, tint, 0xffffff], 34, 5.5, 0.13, 1.3, 3.2, 1);
        g.world.colosseum.roar(0.8);
      });
    }
  }
}
