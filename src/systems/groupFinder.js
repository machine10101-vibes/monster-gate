import { normalizeGroups } from '../data/finderRecord.js';
import { FINDER_ROLE_LABEL, FINDER_SIZE, ROLE_SKILLS, leastOf, cleanInstances, cleanRoles, finderInstance, firstRole, ladder } from '../data/groupFinder.js';
import { keyLabel } from '../engine/keybinds.js';
import { playFinderSkill } from './finderFx.js';
import { onceInside } from '../ui/entering.js';
import { enterCave, goThrough, restoreOverworld } from '../world/cave.js';

const clock = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());
const KEPT = 'mg-group-finder';
/** '0' for a hunter who does not want to be told that others are looking for a group. */
const CALLS = 'mg-finder-calls';
/** How long the notice that somebody is looking for a group stays up. */
export const CALL_SHOWN_MS = 15_000;

/** The kinds of group there are to queue for, and what World 1 is asked for with each. */
const KINDS = { champions: { full: false, fill: true }, quick: { full: false, fill: false }, full: { full: true, fill: false } };

const suited = (level) => ladder(level).filter((i) => i.suits).map((i) => i.id);
/** Whether these are just what a hunter of some level was offered: pages of before kept that as if it had been picked. */
const offered = (ids) => Array.from({ length: 99 }, (_, i) => suited(i + 1)).some((all) => all.length === ids.length && all.every((id) => ids.includes(id)));

/** A step to one side of the others, who all arrive by the same gate, where the den has room for it. */
export function arrival(den, { x, z, group = [] }) {
  const n = group.findIndex((m) => m.you);
  const [dx, dz] = [[-0.8, 0], [0.8, 0], [-0.8, 1.5], [0.8, 1.5]][n] || [0, 0];
  const clear = [0.5, 1].every((k) => den.walkable(x + dx * k, z + dz * k));
  return clear ? { x: x + dx, z: z + dz } : { x, z };
}

/**
 * A hunter's side of the Group Finder: their choices, and the queue as World 1 last told it (server/groupFinder.js).
 * The panel and the ready check are drawn from this (src/ui/groupFinder.js).
 */
export class GroupFinder {
  constructor(mmo) {
    this.mmo = mmo;
    /** Whether the World 1 this hunter is in has a Group Finder at all, and whether it has champions to fill groups with. */
    this.available = false;
    this.champions = false;
    /** Whether it keeps what hunters clear, tells of an instance, and lets a group go on together (server/finderBoard.js). */
    this.keeps = false;
    /** Whether it lets a group mark a foe for everybody. */
    this.marks = false;
    /** Whether it has a skill for each role, and hunters who help each other up; and when this hunter's own is ready again. */
    this.skills = false;
    this.skillAt = 0;
    /** What this hunter has cleared with groups (src/data/finderRecord.js); the instance last asked about, and the board, as World 1 told them. */
    this.groups = normalizeGroups(null);
    this.requestedInstance = this.about = this.records = null;
    /** The group this hunter is in an instance with, as World 1 last told it (server/finderRuns.js), or null. */
    this.run = null;
    /** What everybody did, once the work is done, until the hunter has read it. */
    this.report = null;
    this.state = { status: 'idle' };
    /** { hunters, roles, rows: Map(id -> { waiting, inside, boss, backAt }) } */
    this.board = null;
    this.notice = null;
    /** Hunters this one could join, while the notice is up: { id, instances, full, waiting, needed, roles, party, until } */
    this.call = null;
    this.watching = 0;
    this.listeners = new Set();
    this.choices = null;
  }

  get game() { return this.mmo.game; }
  get cls() { return this.game?.progress?.classId || null; }
  get level() { return this.game?.progress?.hunterLevel || 1; }
  get party() { return this.game?.social?.snapshot?.()?.party || null; }
  /** Somebody else leads this hunter's party, so somebody else queues it. */
  get follows() {
    const { party } = this;
    return !!party && party.members?.length > 1 && !!party.leader && party.leader !== this.mmo.you?.id;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  changed() { for (const fn of this.listeners) fn(); }

  /** Where this hunter's choices are kept: each account on a device has its own. */
  get keptAt() {
    const who = this.game?.progress?.address;
    return who ? `${KEPT}:${who}` : KEPT;
  }
  /**
   * What the hunter chose last, on this device. Roles the class cannot fill, or instances since removed, are dropped. Whoever
   * has picked no instances is offered those that suit their level, and more of them as they rise.
   */
  chosen() {
    if (!this.choices || this.choicesOf !== this.keptAt) {
      let kept = null;
      try { kept = JSON.parse(localStorage.getItem(this.keptAt) || localStorage.getItem(KEPT) || 'null'); } catch { /* nothing kept, or not readable */ }
      const picked = Array.isArray(kept?.instances) ? cleanInstances(kept.instances) : null;
      this.choicesOf = this.keptAt;
      this.choices = { roles: kept?.roles || [], hires: Array.isArray(kept?.hires) ? kept.hires : [], kind: KINDS[kept?.kind] ? kept.kind : kept?.full === true ? 'full' : 'champions', instances: picked && !(kept.v >= 2) && offered(picked) ? null : picked };
    }
    const roles = cleanRoles(this.choices.roles, this.cls);
    const instances = this.choices.instances || suited(this.level);
    // A World 1 of before knows no champions: the group that comes nearest is a quick one.
    const kind = this.choices.kind === 'champions' && !this.champions ? 'quick' : this.choices.kind;
    return { roles: roles.length ? roles : [firstRole(this.cls)], kind, instances, hires: this.bringable(this.choices.hires) };
  }
  /** The places a party leaves for hunters its leader has hired. */
  get spare() {
    const { instances } = this.choices;
    return Math.max(0, (instances?.length ? leastOf(instances) : FINDER_SIZE) - Math.max(1, this.party?.members?.length || 1));
  }
  /** Of these, those this hunter has hired, as many as there is room for. */
  bringable(ids) {
    const book = this.mmo.hirelings;
    return !book?.available || this.follows ? [] : book.hired.map((h) => h.id).filter((id) => ids?.includes(id)).slice(0, this.spare);
  }
  /** Bring one of the hired along the next time, or leave them at the tavern. Says so when there is no place left. */
  bring(id) {
    const { hires } = this.chosen();
    if (hires.includes(id)) this.choose({ hires: hires.filter((h) => h !== id) });
    else if (hires.length >= this.spare) this.say(this.spare ? `There is room for ${this.spare} of them.` : 'Your party is full.', 'out');
    else this.choose({ hires: [...hires, id] });
  }
  choose(change) {
    this.choices = { ...this.chosen(), kind: this.choices.kind, instances: this.choices.instances, ...change };
    try { localStorage.setItem(this.keptAt, JSON.stringify({ v: 2, ...this.choices })); } catch { /* private mode: kept until the page closes */ }
    this.changed();
  }

  send(type, data = {}) {
    if (this.mmo.ws?.readyState === 1 && this.mmo.sendPvp(type, data)) return true;
    this.say('You are not connected to World 1.', 'out');
    return false;
  }
  queue() {
    const { roles, instances, kind, hires } = this.chosen();
    return this.send('finder_queue', { roles, instances, ...KINDS[kind], ...(hires.length ? { hires } : {}) });
  }
  /** For one instance alone, at its gate. What is chosen in the panel stays as it was. */
  queueFor(id) {
    const { roles, kind, hires } = this.chosen();
    return !!finderInstance(id) && this.send('finder_queue', { roles, instances: [id], ...KINDS[kind], ...(hires.length ? { hires } : {}) });
  }
  cancel() { return this.send('finder_cancel'); }
  answerRoles(roles) { return this.send('finder_role', roles ? { check_id: this.state.check_id, roles } : { check_id: this.state.check_id, decline: true }); }
  answer(accept) { return this.send('finder_confirm', { proposal_id: this.state.proposal_id, accept }); }
  /** In a group: out of it, what its champions are to do, and back in to it. */
  leaveRun() { return this.send('finder_leave'); }
  order(orders) { return this.send('finder_orders', { orders }); }
  goBack() { return this.send('finder_return'); }
  /** Where the hunter wants to go on to with the group; a hunter the group should do without; champions for the empty places. */
  goOn(id) { return this.send('finder_next', { instance: id }); }
  sendOut(id) { return this.send('finder_out', { id }); }
  /** The foe this hunter has targeted becomes the whole group's; the same one again, and it is nobody's. */
  markTarget() {
    const id = this.game?.targeting?.monster?.serverId;
    return !!id && this.send('finder_mark', { monster_id: String(id) });
  }
  /** Where the skill of a role is, in a few words, with its name unless that has just been said. */
  skillHint(role, named = true) {
    const input = this.game?.input;
    const key = keyLabel(input?.binds?.keysFor?.('role')?.[0] || '');
    const name = named ? (ROLE_SKILLS[role] || ROLE_SKILLS.dps).name : 'it';
    if (input?.touch) return `Tap the button with your role's mark for ${name}.`;
    return key ? `Press ${key} for ${name}.` : named ? `${name} is beside your skills.` : 'It is beside your skills.';
  }
  /** What this hunter does in the group they are in, or null. */
  get role() { return (this.skills && this.run && !this.run.done && this.run.members.find((m) => m.you)?.role) || null; }
  /** The skill of that role (ROLE_SKILLS): a damage dealer's is for the foe they have targeted. */
  useRole() {
    if (!this.role || this.game?.player?.dead || clock() < this.skillAt) return false;
    const id = this.game?.targeting?.monster?.serverId;
    return this.send('finder_role_skill', id ? { monster_id: String(id) } : {});
  }
  /** A hunter or a champion on this screen, by the id World 1 has for them. */
  figure(id) {
    if (id === this.mmo.you?.id) { const p = this.game?.player; return p ? { x: p.pos.x, y: p.pos.y, z: p.pos.z } : null; }
    return this.game?.remotes?.get?.(`wv:${id}`) || null;
  }
  /** Whom a healer's prayer goes to when they have targeted nobody: whoever of the group in reach is worst off, or null when that is the healer. */
  worstOff(reach) {
    const p = this.game?.player;
    if (this.role !== 'healer' || !p) return null;
    let least = Math.min(0.95, p.hp / (p.maxHp || 1));
    let who = null;
    for (const m of this.run.members) {
      const figure = !m.you && m.hp > 0 && this.figure(m.id);
      const hp = m.hp / (m.max_hp || 1);
      if (figure && hp < least && Math.hypot(figure.x - p.pos.x, figure.z - p.pos.z) <= reach) { least = hp; who = figure; }
    }
    return who;
  }
  /** Whether others of the group are on their feet in there, who could help this hunter up; and who is at it: { by, done }. */
  get helpers() { return this.skills && !!this.run && !this.run.done && this.run.members.some((m) => !m.you && m.hp > 0 && m.here && !m.away); }
  get rescue() { return (this.skills && this.run?.members.find((m) => m.you)?.help) || null; }
  /** Somebody has got this hunter up. World 1 has them standing once their own screen says that they do. */
  onUp(msg) {
    const p = this.game?.player;
    if (!p?.dead) return;
    this.game.helpedUp(Math.max(1, Math.min(p.maxHp, Number(msg.hp) || 1)));
    this.send('finder_stand');
    this.game.hud?.toast?.(`${String(msg.by || 'Your group').slice(0, 24)} got you back on your feet`, 2200);
  }
  callChampions() { return this.send('finder_champions'); }
  askAbout(id) {
    this.requestedInstance = id;
    if (this.about?.instance !== id) this.about = null;
    return this.keeps && this.send('finder_about', { instance: id });
  }
  askRecords() { return this.keeps && this.send('finder_records'); }
  /**
   * A hunter who fell in the instance their group is still in stands up again where the group last rested (on a World 1 of
   * before, inside the gate), not in the village: { name, x, z }, or null.
   */
  get wakesAt() {
    const place = this.run && !this.run.done && finderInstance(this.run.instance);
    const p = this.game?.player?.pos;
    return place && p && this.game.world?.realm === 'cave' && place.instance.contains(p.x, p.z) ? { name: place.name, x: this.run.camp?.[0] ?? place.x, z: this.run.camp?.[1] ?? place.z } : null;
  }
  /** The report has been read. */
  read() {
    this.report = null;
    this.changed();
  }
  /** Whether World 1 has this hunter down as one of the group's champions. */
  isChampion(id) { return typeof id === 'string' && id.startsWith('c_'); }

  /** The board is only sent to those who look at it. */
  watch(on) {
    this.watching = Math.max(0, this.watching + (on ? 1 : -1));
    if (this.available && this.mmo.ws?.readyState === 1) this.send('finder_watch', { on: this.watching > 0 });
  }

  /** Whether this hunter wants to be told when others are looking for a group. Kept in this browser; World 1 is told. */
  get hears() {
    if (this.muted == null) {
      try { this.muted = localStorage.getItem(CALLS) === '0'; } catch { this.muted = false; }
    }
    return !this.muted;
  }
  hear(on) {
    this.muted = !on;
    try {
      if (on) localStorage.removeItem(CALLS);
      else localStorage.setItem(CALLS, '0');
    } catch { /* private mode: kept until the page closes */ }
    if (!on) this.call = null;
    this.send('finder_calls', { on: !!on });
    this.changed();
  }
  onCall(msg) {
    if (msg.over) {
      if (this.call?.id === msg.call_id) this.dropCall();
      return;
    }
    const { coliseum } = this.mmo;
    const instances = cleanInstances(msg.instances);
    // Nor to a hunter in the Colosseum, or still being shown how to walk.
    if (!instances.length || !this.hears || this.state.status !== 'idle' || (coliseum?.match && !coliseum.match.practice) || coliseum?.offer || this.game?.firstRun?.active) return;
    // The first is the one worth naming, so World 1's order is kept.
    this.call = { id: msg.call_id, instances: msg.instances.filter((id) => instances.includes(id)), full: msg.full === true, waiting: Math.max(1, msg.waiting | 0), needed: Math.max(1, msg.needed | 0), roles: msg.roles || [], party: msg.party === true, until: clock() + CALL_SHOWN_MS };
    this.game?.audio?.quest?.();
    this.changed();
  }
  dropCall() {
    this.call = null;
    this.changed();
  }
  /** Queue for just what was called out. What the hunter had chosen in the panel stays as it was. */
  joinCall() {
    const { call } = this;
    if (!call) return false;
    this.dropCall();
    const mine = this.chosen().roles.filter((r) => call.roles.includes(r));
    return this.send('finder_queue', { roles: mine.length ? mine : call.roles, instances: call.instances, full: call.full, fill: !call.full && this.champions });
  }

  say(text, tone = '') {
    this.notice = text ? { text, tone, at: clock() } : null;
    this.changed();
  }

  onWelcome(msg) {
    this.available = msg.group_finder === true && !msg.you?.guest;
    this.champions = this.available && msg.finder_runs === true;
    this.keeps = this.available && msg.finder_records === true;
    this.marks = this.available && msg.finder_marks === true;
    this.skills = this.available && msg.finder_roles === true;
    this.skillAt = 0;
    this.groups = normalizeGroups(msg.you?.finder_groups);
    this.report = this.notice = this.board = null;
    this.requestedInstance = this.about = this.records = null;
    this.run = null;
    this.state = { status: 'idle' };
    this.call = null;
    if (this.available) this.send('finder_calls', { on: this.hears });
    if (this.available && this.watching) this.send('finder_watch', { on: true });
    this.changed();
  }
  /** World 1 keeps the place in the queue for a while; the state comes again with the next welcome. */
  onDrop() {
    this.state = { status: 'idle' };
    this.board = this.call = this.run = null;
    this.changed();
  }

  /** Takes a frame from World 1. True when it was one of the finder's. */
  onFrame(msg) {
    if (msg.type === 'finder_state') this.take(msg);
    else if (msg.type === 'finder_board') {
      const t = clock();
      this.board = {
        hunters: msg.hunters | 0, roles: msg.roles || {},
        rows: new Map((msg.rows || []).map(([id, waiting, inside, up, backIn]) => [id, { waiting, inside, boss: up < 0 ? null : up === 1, backAt: backIn ? t + backIn : 0 }])),
      };
      this.changed();
    } else if (msg.type === 'finder_call') this.onCall(msg);
    else if (msg.type === 'finder_enter') this.enter(msg);
    else if (msg.type === 'finder_run') this.onRun(msg);
    else if (msg.type === 'finder_up') this.onUp(msg);
    else if (msg.type === 'finder_skill') playFinderSkill(this.game, msg, (id) => this.figure(id));
    else if (msg.type === 'finder_about' || msg.type === 'finder_records') {
      if (msg.type === 'finder_about' && this.requestedInstance && msg.instance !== this.requestedInstance) return true;
      this[msg.type.slice(7)] = msg;
      this.changed();
    }
    else return false;
    return true;
  }

  take(msg) {
    const t = clock();
    const was = this.state;
    this.state = {
      ...msg,
      since: t - (msg.waited || 0),
      until: t + (msg.expires_in || 0),
      quickAt: msg.quick_in == null ? null : t + msg.quick_in,
      fillAt: msg.fill_in == null ? null : t + msg.fill_in,
      lockUntil: t + (msg.lock_ms || 0),
    };
    if (msg.status !== 'idle') this.call = null;
    const fresh = msg.status !== was.status || (msg.proposal_id && msg.proposal_id !== was.proposal_id);
    if (msg.notice) {
      this.notice = { text: msg.notice, tone: msg.tone || '', at: t };
      this.game?.hud?.toast?.(msg.notice, 3600);
    } else if (fresh && msg.status !== 'idle') this.notice = null;
    if (fresh && msg.status === 'ready') this.game?.audio?.horn?.();
    else if (fresh && msg.status === 'roles' && !msg.roles?.length) this.game?.audio?.quest?.();
    this.changed();
  }
  /** How the group stands. `over`: this hunter is out of it. */
  onRun(msg) {
    const t = clock();
    const was = this.run;
    if (msg.notice) this.game?.hud?.toast?.(msg.notice, 3000);
    if (msg.over) this.run = null;
    else {
      this.run = { ...msg, startedAt: t - (msg.elapsed || 0), bossAt: msg.boss_in == null ? 0 : t + msg.boss_in, onwardAt: msg.onward_in == null ? 0 : t + msg.onward_in };
      this.skillAt = msg.skill_in ? t + msg.skill_in : 0;
      if (was?.run_id !== msg.run_id) this.report = null;
      else this.hearVotes(was, msg);
      if (msg.done && (was?.run_id !== msg.run_id || !was.done)) {
        this.report = { run_id: msg.run_id, instance: msg.instance, took: msg.took, sheet: msg.sheet || [], felled: msg.felled, mark: msg.mark || null, at: t };
        this.credit(msg);
        this.game?.audio?.quest?.();
      } else if (msg.done && this.report?.run_id === msg.run_id) this.report.sheet = msg.sheet || [];
    }
    this.changed();
  }
  /** What World 1 has just put on this hunter's record. */
  credit({ instance, mark }) {
    if (!mark) return;
    const [count = 0, best = 0, fair = 0] = this.groups.dens[instance] || [];
    // Welcome already includes this clear if the group reconnects at the results screen.
    if (!(mark.n > count)) return;
    this.groups = normalizeGroups({ n: this.groups.n + 1, dens: { ...this.groups.dens, [instance]: [mark.n, best && mark.ms ? Math.min(best, mark.ms) : best || mark.ms, fair] } });
  }
  /** Somebody wants to do without one of the group: the others are asked, and the one it is about is not told. */
  hearVotes(was, msg) {
    for (const m of msg.members) {
      const before = was.members.find((o) => o.id === m.id)?.out || 0;
      if (!m.you && (m.out || 0) > before && !m.out_you) this.game?.hud?.toast?.(`Somebody wants to send ${m.name} out of the group. Vote in the Group Finder.`, 4200);
    }
  }
  refused(message) {
    this.say(message || 'The Group Finder turned that down.', 'out');
    this.game?.hud?.toast?.(this.notice.text, 2800);
  }

  /** Everybody is ready: into the den, just inside its gate. */
  enter(msg) {
    const g = this.game;
    const place = finderInstance(msg.instance);
    if (!g?.player || !place) return;
    g.hud?.closePanel?.();
    const others = (msg.group || []).filter((m) => !m.you).map((m) => m.name);
    const say = () => {
      if (msg.again) g.hud?.toast?.('Back with your group.', 2400);
      else g.hud?.toast?.(`${place.name}. You are ${{ tank: 'the tank', healer: 'the healer' }[msg.role] || `on ${FINDER_ROLE_LABEL.dps.toLowerCase()}`}. ${others.length ? `With you: ${others.join(', ')}.` : ''}${this.skills ? ` ${this.skillHint(msg.role)}` : ''}`, 6400);
    };
    if (msg.there) {
      say();
      return;
    }
    const den = g.world.dens.find((d) => d.contains(msg.x, msg.z));
    if (!den) return;
    const step = () => {
      g.gather?.cancel?.();
      if (g.world.realm !== 'over') restoreOverworld(g);
      enterCave(g, den);
      const p = g.player;
      const at = arrival(den, msg);
      p.pos.set(at.x, den.heightAt(at.x, at.z), at.z);
      p.vel?.set(0, 0, 0);
      p.knock?.set(0, 0, 0);
      p.setState?.('idle');
      p.invuln = Math.max(p.invuln || 0, 2);
      p.syncObj?.();
      g.snapCamera?.();
      g.audio?.portal?.();
      // The arrival flash, which the others see too (src/net/hunterAct.js).
      p.warpAt = Date.now();
      p.warpSeq = (p.warpSeq || 0) + 1;
      p.arriveFx?.();
      onceInside(say);
    };
    // World 1 has them inside already, so they go in whatever this screen last showed.
    goThrough(g, den, undefined, undefined, step, () => true);
  }
}
