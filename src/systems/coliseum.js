import * as THREE from 'three';
import { TEAM_COLORS, TEAM_NAMES, arenaById, arenaSight } from '../data/arenas.js';
import { seededRng } from '../world/ambientClock.js';
import { textSeed } from '../engine/sparkDice.js';

const REMOTE = 'wv:';
const clock = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());

/** The coliseum is named and both teams are shown until this long before the gates open; then the fighters see the sand. */
export const REVEAL_LEAVES_MS = 3600;
/** World 1 refuses a strike sooner than this after the last (server/pvp.js), so none is sent. */
const STRIKE_GAP_MS = 665;
const SHOT_GAP_MS = 965;
/** How long a fallen hunter lies there before the camera goes to a teammate still fighting. */
const FALL_MS = 2200;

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
    this.ui = null;
    this.rings = new Map();
    this.pending = [];
    this.struckAt = 0;
  }

  get game() { return this.mmo.game; }
  get me() { return this.mmo.you?.id; }

  changed() { this.ui?.paint(); }

  /* ------------------------------------------------ signing up ------------------------------------------------ */

  onQueue(msg) {
    if (msg.status === 'queued') {
      this.queue = { mode: msg.mode, size: msg.party_size || 1, since: clock() - (msg.waited_ms || 0), waiting: this.queue?.waiting || 0, needed: Number(msg.mode?.[0]) * 2 || 2, note: msg.message || '' };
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
    if (this.queue?.mode === msg.mode) Object.assign(this.queue, { waiting: msg.waiting | 0, needed: msg.needed | 0 });
    this.changed();
  }

  onStatus(msg) {
    this.traffic = { waiting: msg.waiting || {}, fighting: msg.fighting || {} };
    this.changed();
  }

  onFound(msg) {
    const span = Number(msg.expires_in) || 20000;
    this.offer = { id: msg.proposal_id, mode: msg.mode, required: msg.required || Number(msg.mode?.[0]) * 2 || 2, accepted: 0, answered: false, until: clock() + span, span };
    this.game?.audio?.horn?.();
    this.changed();
  }

  onConfirmation(msg) {
    if (this.offer?.id !== msg.proposal_id) return;
    this.offer.accepted = msg.accepted;
    this.offer.required = msg.required;
    this.changed();
  }

  refused(message) {
    this.notice = message || '';
    this.changed();
  }

  /* ------------------------------------------------ the match ------------------------------------------------ */

  onStart(msg) {
    const t = clock();
    this.queue = null;
    this.offer = null;
    this.notice = '';
    this.resultsHidden = false;
    const fighters = new Map();
    for (const f of msg.fighters || []) fighters.set(f.id, { ...f, maxHp: f.max_hp, out: false, left: false });
    this.match = {
      id: msg.match_id, mode: msg.mode, team: msg.team, arena: msg.arena, name: msg.arena_name || arenaById(msg.arena).name, plan: arenaById(msg.arena), fighters,
      startsAt: t + (Number(msg.starts_in) || 0), suddenAt: t + (Number(msg.sudden_in) || 240000), begun: false, sudden: false, count: 0, feed: [], fellAt: 0, result: null,
    };
    this.pending = [];
    this.struckAt = 0;
    this.game?.enterPvpArenaFromServer?.(msg);
    this.placeRings();
    this.changed();
  }

  /** Held at the gate until it opens, or reading how the battle went: the hunter does not move or strike. */
  get blocking() {
    const m = this.match;
    return !!m && (clock() < m.startsAt || (!!m.result && !this.resultsHidden));
  }
  get fighting() {
    const m = this.match;
    return !!m && m.begun && !m.result;
  }
  fighter(id) { return this.match?.fighters.get(id) || null; }

  /** Where a fighter stands as this screen shows them: { x, y, z }, or null. */
  whereIs(id) {
    const g = this.game;
    if (id === this.me) return g?.player?.pos || null;
    const r = g?.remotes?.get?.(REMOTE + id);
    if (r?.ready) return r;
    return this.mmo.nearby.get(id) || null;
  }

  /** The opponent a blow should go to: the one the hunter has picked, else the nearest, if they can be struck from here. */
  foe(reach) {
    const mmo = this.mmo;
    const p = mmo.game?.player?.pos;
    if (!p || !mmo.pvpMatchId) return null;
    const plan = this.match?.plan;
    const picked = mmo.game.targeting?.hunter?.id;
    let best = null;
    for (const row of mmo.nearby.values()) {
      if (row.zone !== `colosseum:${mmo.pvpMatchId}` || row.pvp_team === mmo.pvpTeam || row.pvp_dead || this.fighter(row.id)?.out) continue;
      const d = Math.hypot(row.x - p.x, row.z - p.z);
      if (d > reach || (plan && !arenaSight(plan, p.x, p.z, row.x, row.z))) continue;
      const rank = picked === REMOTE + row.id ? -1 : d;
      if (!best || rank < best.rank) best = { id: row.id, x: row.x, z: row.z, distance: d, rank };
    }
    return best;
  }

  /** Whether the weapon is ready again by World 1's count. */
  ready(ranged) { return clock() - this.struckAt >= (ranged ? SHOT_GAP_MS : STRIKE_GAP_MS); }
  struck() { this.struckAt = clock(); }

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
      if (target.id === this.me) m.fellAt = clock();
      this.note({ kind: 'kill', by: attacker ? { name: attacker.name, team: attacker.team } : null, who: { name: target.name, team: target.team }, ranged: !!msg.ranged });
    }
    if (msg.sudden && !m.sudden) m.sudden = true;
    // The blow is shown when it is seen to land: at the cut, or when the shot gets there.
    const from = attacker && this.whereIs(attacker.id);
    const to = this.whereIs(target.id);
    const wait = !attacker || !from || !to ? 0 : msg.ranged ? 160 + Math.hypot(from.x - to.x, from.z - to.z) * 48 : 150;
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
    if (msg.damage > 0) {
      g.hud.floatText(...spot, `-${Math.round(msg.damage)}`, mine ? 'hurt' : by ? 'crit' : 'col-team' + target.team);
      if (mine) {
        g.hud.hurtFlash?.();
        g.shake?.(0.22);
      } else if (by) {
        g.hitstop?.(0.05);
        g.shake?.(0.16);
        g.punch?.(0.16);
      }
      if (mine) g.audio?.hurt?.();
      else if (by || !attacker) g.audio?.hit?.();
      g.world?.colosseum?.roar?.(msg.defeated ? 1 : 0.35);
    } else if (msg.evaded) g.hud.floatText(...spot, 'Evaded', 'miss');
    else g.hud.floatText(...spot, 'Missed', 'miss');
    if (msg.defeated) {
      g.audio?.crowd?.(1);
      const c = TEAM_COLORS[target.team];
      g.fx?.ring?.(at.x, at.y + 0.2, at.z, c, 26, 4.5, 0.1, 0.7);
    }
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
    m.result = { ...msg, won: msg.winner === m.team && !mine?.left, mine, at: clock(), exitAt: clock() + (Number(msg.exit_in) || 90000) };
    this.resultsHidden = false;
    this.fireworks(msg.winner);
    const g = this.game;
    this.later(500, () => {
      g?.audio?.crowd?.(1);
      if (m.result.won) g?.audio?.victory?.();
      else g?.audio?.defeat?.();
    });
    this.changed();
  }

  /** The hunter is home again (or was sent there because the connection went). */
  onEnd() {
    this.match = null;
    this.pending = [];
    this.resultsHidden = false;
    this.clearRings();
    this.changed();
  }

  /** The connection dropped: World 1 has already sent the hunter home and called the match for the other side. */
  onDrop() {
    this.queue = null;
    this.offer = null;
    if (!this.match) { this.changed(); return; }
    const g = this.game;
    g?.leavePvpArenaFromServer?.({ return_pose: g.pvpHome || null, hp: g.player?.hp });
    this.mmo.pvpMatchId = null;
    this.mmo.pvpTeam = null;
    this.mmo.pvpMode = null;
    this.onEnd();
    g?.hud?.toast?.('The connection was lost, and the match with it.', 3200);
  }

  note(row) {
    const m = this.match;
    m.feed.push({ ...row, at: clock() });
    if (m.feed.length > 5) m.feed.shift();
  }

  /** Whom a fallen hunter's camera is with: a teammate still fighting. */
  watching() {
    const m = this.match;
    if (!m || m.result || !m.fellAt || clock() - m.fellAt < FALL_MS) return null;
    for (const f of m.fighters.values()) {
      if (f.team !== m.team || f.out || f.id === this.me) continue;
      const r = this.game?.remotes?.get?.(REMOTE + f.id);
      if (r?.ready) return r;
    }
    return null;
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
  frame() {
    const m = this.match;
    const t = clock();
    if (this.pending.length) {
      const due = this.pending.filter((p) => p.at <= t);
      this.pending = this.pending.filter((p) => p.at > t);
      for (const p of due) p.fn();
    }
    if (!m) return;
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
      this.game.audio?.crowd?.(0.9);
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
      ring.visible = !!p && !f?.out;
      if (p) ring.position.set(p.x, p.y + 0.045, p.z);
      ring.rotation.z = (id === this.me ? 1 : -0.4) * (t / 1000);
    }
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
      const mat = new THREE.MeshBasicMaterial({ color: TEAM_COLORS[f.team], transparent: true, opacity: mine ? 0.95 : 0.8, depthWrite: false, side: THREE.DoubleSide });
      const back = new THREE.MeshBasicMaterial({ color: 0x05060a, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
      for (let k = 0; k < parts; k++) {
        const arc = (Math.PI * 2) / parts;
        const len = mine ? arc : arc * 0.78;
        const rim = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.72, 30, 1, k * arc, len), mat);
        const dark = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.76, 30, 1, k * arc, len), back);
        dark.position.z = -0.01;
        rim.renderOrder = 2;
        dark.renderOrder = 1;
        group.add(dark, rim);
      }
      const flat = new THREE.Group();
      flat.name = 'coliseum-ring';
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
  clearRings() { for (const id of [...this.rings.keys()]) this.dropRing(id); }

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
