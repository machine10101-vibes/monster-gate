import { FINDER_INSTANCES, cleanInstances, cleanRoles, finderInstance, firstRole } from '../data/groupFinder.js';
import { instanceLevel } from '../data/instances.js';
import { enterCave, restoreOverworld } from '../world/cave.js';

const clock = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());
const KEPT = 'mg-group-finder';
/** An instance is within reach up to this many levels above the hunter; a group makes up for some. */
const REACH = 15;
/** However low the hunter, the gentlest few are always worth trying. */
const GENTLEST = 3;

/** Every instance, the easiest first, and whether it is within reach of a hunter of this level. */
export function ladder(level) {
  return FINDER_INSTANCES.map((i) => ({ ...i, level: instanceLevel(i.instance) }))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
    .map((i, n) => ({ ...i, suits: n < GENTLEST || i.level <= (level || 1) + REACH }));
}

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
    /** Whether the World 1 this hunter is in has a Group Finder at all. */
    this.available = false;
    this.state = { status: 'idle' };
    /** { hunters, roles, rows: Map(id -> { waiting, inside, boss, backAt }) } */
    this.board = null;
    this.notice = null;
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

  /** What the hunter chose last, on this device. Roles the class cannot fill, or instances since removed, are dropped. */
  chosen() {
    if (!this.choices) {
      let kept = null;
      try { kept = JSON.parse(localStorage.getItem(KEPT) || 'null'); } catch { /* nothing kept, or not readable */ }
      this.choices = { roles: kept?.roles || [], full: kept?.full === true, instances: kept?.instances ? cleanInstances(kept.instances) : ladder(this.level).filter((i) => i.suits).map((i) => i.id) };
    }
    const roles = cleanRoles(this.choices.roles, this.cls);
    return { ...this.choices, roles: roles.length ? roles : [firstRole(this.cls)] };
  }
  choose(change) {
    this.choices = { ...this.chosen(), ...change };
    try { localStorage.setItem(KEPT, JSON.stringify(this.choices)); } catch { /* private mode: kept until the page closes */ }
    this.changed();
  }

  send(type, data = {}) {
    if (this.mmo.ws?.readyState !== 1) {
      this.say('You are not connected to World 1.', 'out');
      return false;
    }
    return this.mmo.sendPvp(type, data);
  }
  queue() { return this.send('finder_queue', this.chosen()); }
  cancel() { return this.send('finder_cancel'); }
  answerRoles(roles) { return this.send('finder_role', roles ? { check_id: this.state.check_id, roles } : { check_id: this.state.check_id, decline: true }); }
  answer(accept) { return this.send('finder_confirm', { proposal_id: this.state.proposal_id, accept }); }
  /** The board is only sent to those who look at it. */
  watch(on) {
    this.watching = Math.max(0, this.watching + (on ? 1 : -1));
    if (this.available && this.mmo.ws?.readyState === 1) this.send('finder_watch', { on: this.watching > 0 });
  }

  say(text, tone = '') {
    this.notice = text ? { text, tone, at: clock() } : null;
    this.changed();
  }

  onWelcome(msg) {
    this.available = msg.group_finder === true && !msg.you?.guest;
    this.state = { status: 'idle' };
    if (this.watching) this.watch(false), this.watch(true);
    this.changed();
  }
  /** World 1 keeps the place in the queue for a while; the state comes again with the next welcome. */
  onDrop() {
    this.state = { status: 'idle' };
    this.board = null;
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
    } else if (msg.type === 'finder_enter') this.enter(msg);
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
      lockUntil: t + (msg.lock_ms || 0),
    };
    const fresh = msg.status !== was.status || (msg.proposal_id && msg.proposal_id !== was.proposal_id);
    if (msg.notice) {
      this.notice = { text: msg.notice, tone: msg.tone || '', at: t };
      this.game?.hud?.toast?.(msg.notice, 3600);
    } else if (fresh && msg.status !== 'idle') this.notice = null;
    if (fresh && msg.status === 'ready') this.game?.audio?.horn?.();
    else if (fresh && msg.status === 'roles' && !msg.roles?.length) this.game?.audio?.quest?.();
    this.changed();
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
    const role = { tank: 'the tank', healer: 'the healer', dps: 'a damage dealer' }[msg.role] || 'one of them';
    const others = (msg.group || []).filter((m) => !m.you).map((m) => m.name);
    if (!msg.there) {
      const den = g.world.dens.find((d) => d.contains(msg.x, msg.z));
      if (!den) return;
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
    }
    g.hud?.toast?.(`You are ${role}. With you: ${others.join(', ')}.`, 5200);
  }
}
